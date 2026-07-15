const express = require('express');
const router = express.Router();
const db = require('../database');
const validate = require('../middleware/validate');
const { todo: logTodo } = require('../services/memoryLogger');

const DEFAULT_TODO_CATEGORY = 'customer_followup';
const TODO_CATEGORIES = new Set([
  DEFAULT_TODO_CATEGORY,
  'internal',
  'personal_review',
]);

function validateTodoCategory(category) {
  if (category !== undefined && !TODO_CATEGORIES.has(category)) {
    const error = new Error('Invalid todo category');
    error.status = 400;
    throw error;
  }
}

function safelyLogTodo(...args) {
  try {
    logTodo(...args);
  } catch {
    // Todo mutations must succeed even when best-effort memory logging fails.
  }
}

function mapTodo(todo) {
  return {
    id: todo.id,
    text: todo.text,
    customerId: todo.customer_id || undefined,
    opportunityId: todo.opportunity_id || undefined,
    category: todo.category,
    deadline: todo.deadline || undefined,
    completed: !!todo.completed,
    completedAt: todo.completed_at || undefined,
    createdAt: todo.created_at,
  };
}

function resolveTodoAssociation(customerId, opportunityId) {
  if (opportunityId === undefined || opportunityId === null || opportunityId === '') {
    return { customerId: customerId || '', opportunityId: null };
  }

  const opportunity = db.prepare(`
    SELECT id, customer_id
    FROM opportunities
    WHERE id = ? AND is_archived = 0
  `).get(opportunityId);
  if (!opportunity) {
    const error = new Error('Opportunity not found');
    error.status = 400;
    throw error;
  }
  if (customerId && customerId !== opportunity.customer_id) {
    const error = new Error('Todo customerId must match the opportunity customer');
    error.status = 400;
    throw error;
  }

  return { customerId: opportunity.customer_id, opportunityId: opportunity.id };
}

// ─── GET /api/todos ──────────────────────────────────────────
// List todos, optionally filtered by status
router.get('/', (req, res) => {
  try {
    const { status, customerId, opportunityId, category } = req.query;
    validateTodoCategory(category);

    let query = 'SELECT * FROM todos';
    const conditions = ['is_archived = 0'];
    const params = [];

    if (status === 'pending') {
      conditions.push('completed = 0');
    } else if (status === 'completed') {
      conditions.push('completed = 1');
    }

    if (customerId) {
      conditions.push('customer_id = ?');
      params.push(customerId);
    }

    if (opportunityId) {
      conditions.push('opportunity_id = ?');
      params.push(opportunityId);
    }

    if (category !== undefined) {
      conditions.push('category = ?');
      params.push(category);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    // Sorting: pending → created_at DESC, completed → completed_at DESC
    if (status === 'pending') {
      query += ' ORDER BY created_at DESC';
    } else if (status === 'completed') {
      query += ' ORDER BY completed_at DESC';
    } else {
      // all: pending first, then completed, each group sorted by its own date
      query += ' ORDER BY completed ASC, CASE WHEN completed = 0 THEN created_at ELSE completed_at END DESC';
    }

    const todos = db.prepare(query).all(...params);

    const result = todos.map(mapTodo);

    res.json({ data: result });
  } catch (err) {
    console.error('[todos] GET error:', err.message);
    res.status(err.status || 500).json({ error: err.message });
  }
});

// ─── POST /api/todos ─────────────────────────────────────────
// Create a new todo
router.post('/', validate({ text: { required: true, maxLength: 500 } }), (req, res) => {
  try {
    const { text, customerId, opportunityId, category, deadline } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: '待办内容不能为空' });
    }

    validateTodoCategory(category);
    const association = resolveTodoAssociation(customerId, opportunityId);
    const result = db.prepare(
      'INSERT INTO todos (text, customer_id, opportunity_id, category, deadline, sort_order) VALUES (?, ?, ?, ?, ?, COALESCE((SELECT MAX(sort_order) + 1 FROM todos), 1))'
    ).run(
      text.trim(),
      association.customerId,
      association.opportunityId,
      category === undefined ? DEFAULT_TODO_CATEGORY : category,
      deadline || '',
    );

    const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(result.lastInsertRowid);
    safelyLogTodo('create', todo.customer_id || '', '', todo.text, todo.id);

    res.status(201).json({
      data: mapTodo(todo),
    });
  } catch (err) {
    console.error('[todos] POST error:', err.message);
    res.status(err.status || 500).json({ error: err.message });
  }
});

// ─── PUT /api/todos/:id ──────────────────────────────────────
// Toggle todo completed status or update text/deadline
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM todos WHERE id = ? AND is_archived = 0').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Todo not found' });
    }

    const { completed, text, deadline, customerId, opportunityId, category } = req.body;

    validateTodoCategory(category);

    if (typeof completed === 'boolean') {
      db.prepare(
        `UPDATE todos SET completed = ?, completed_at = ? WHERE id = ?`
      ).run(completed ? 1 : 0, completed ? new Date().toISOString() : '', id);
    }

    if (text !== undefined) {
      db.prepare('UPDATE todos SET text = ? WHERE id = ?').run(text, id);
    }

    if (deadline !== undefined) {
      db.prepare('UPDATE todos SET deadline = ? WHERE id = ?').run(deadline, id);
    }

    if (category !== undefined) {
      db.prepare('UPDATE todos SET category = ? WHERE id = ?').run(category, id);
    }

    if (customerId !== undefined || opportunityId !== undefined) {
      const association = resolveTodoAssociation(
        customerId !== undefined ? customerId : existing.customer_id,
        opportunityId !== undefined ? opportunityId : existing.opportunity_id,
      );
      db.prepare('UPDATE todos SET customer_id = ?, opportunity_id = ? WHERE id = ?')
        .run(association.customerId, association.opportunityId, id);
    }

    const todo = db.prepare('SELECT * FROM todos WHERE id = ? AND is_archived = 0').get(id);
    if (completed === true && !existing.completed) {
      safelyLogTodo('complete', todo.customer_id || '', '', todo.text, todo.id);
    }

    res.json({
      data: mapTodo(todo),
    });
  } catch (err) {
    console.error('[todos] PUT error:', err.message);
    res.status(err.status || 500).json({ error: err.message });
  }
});

// ─── DELETE /api/todos/:id ───────────────────────────────────
// Archive a todo
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM todos WHERE id = ? AND is_archived = 0').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Todo not found' });
    }

    db.prepare("UPDATE todos SET is_archived = 1, archived_at = datetime('now'), archive_reason = ? WHERE id = ?").run('archived via todo delete endpoint', id);
    const todo = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
    safelyLogTodo('delete', todo.customer_id || '', '', todo.text, todo.id);
    res.json({ success: true, archived: true });
  } catch (err) {
    console.error('[todos] DELETE error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
