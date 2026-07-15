const express = require('express');
const router = express.Router();
const db = require('../database');
const validate = require('../middleware/validate');
const { note: logNote } = require('../services/memoryLogger');

const NOTE_CATEGORIES = new Set(['customer_followup', 'internal', 'personal_review']);
const DEFAULT_NOTE_CATEGORY = 'customer_followup';

function isValidNoteCategory(category) {
  return typeof category === 'string' && NOTE_CATEGORIES.has(category);
}

function getNote(id) {
  return db.prepare(`
    SELECT n.id, n.customer_id as customerId, n.content, n.category, n.created_at as createdAt,
           c.name as customerName
    FROM notes n
    LEFT JOIN customers c ON c.id = n.customer_id
    WHERE n.id = ? AND n.is_archived = 0
  `).get(id);
}

// ─── GET /api/notes ───────────────────────────────────────────

router.get('/', (req, res) => {
  const { customerId, category } = req.query;
  if (category !== undefined && !isValidNoteCategory(category)) {
    return res.status(400).json({ error: 'Invalid note category' });
  }
  try {
    let notes;
    if (customerId) {
      notes = db.prepare(`
        SELECT n.id, n.customer_id as customerId, n.content, n.category, n.created_at as createdAt,
               c.name as customerName
        FROM notes n LEFT JOIN customers c ON c.id = n.customer_id
        WHERE n.customer_id = ? AND n.is_archived = 0${category ? ' AND n.category = ?' : ''} ORDER BY n.created_at DESC
      `).all(...(category ? [customerId, category] : [customerId]));
    } else {
      notes = db.prepare(`
        SELECT n.id, n.customer_id as customerId, n.content, n.category, n.created_at as createdAt,
               c.name as customerName
        FROM notes n LEFT JOIN customers c ON c.id = n.customer_id
        WHERE n.is_archived = 0${category ? ' AND n.category = ?' : ''}
        ORDER BY n.created_at DESC LIMIT 50
      `).all(...(category ? [category] : []));
    }
    res.json({ data: notes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/notes ──────────────────────────────────────────

router.post('/', validate({ content: { required: true } }), (req, res) => {
  const { customerId, content, category = DEFAULT_NOTE_CATEGORY } = req.body;
  if (!isValidNoteCategory(category)) {
    return res.status(400).json({ error: 'Invalid note category' });
  }
  try {
    const normalizedCustomerId = customerId ? String(customerId).trim() : null;
    let customerName = '';
    if (normalizedCustomerId) {
      const customer = db.prepare('SELECT name FROM customers WHERE id = ? AND is_archived = 0').get(normalizedCustomerId);
      if (!customer) return res.status(404).json({ error: 'Customer not found' });
      customerName = customer.name;
    }
    const result = db.prepare(
      'INSERT INTO notes (customer_id, content, category) VALUES (?, ?, ?)'
    ).run(normalizedCustomerId, content, category);
    const note = getNote(result.lastInsertRowid);
    logNote('add', normalizedCustomerId, customerName, content, note.id);
    res.status(201).json({ data: note });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  const { content, category } = req.body;
  if (category !== undefined && !isValidNoteCategory(category)) {
    return res.status(400).json({ error: 'Invalid note category' });
  }
  if (content !== undefined && (typeof content !== 'string' || !content.trim())) {
    return res.status(400).json({ error: 'Note content cannot be empty' });
  }
  if (content === undefined && category === undefined) {
    return res.status(400).json({ error: 'No note updates provided' });
  }

  try {
    const existing = db.prepare('SELECT id FROM notes WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Note not found' });

    const fields = [];
    const values = [];
    if (content !== undefined) {
      fields.push('content = ?');
      values.push(content.trim());
    }
    if (category !== undefined) {
      fields.push('category = ?');
      values.push(category);
    }
    values.push(existing.id);
    db.prepare(`UPDATE notes SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    res.json({ data: getNote(existing.id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── PUT /api/notes/:id/link-customer ────────────────────────

router.put('/:id/link-customer', validate({ customerId: { required: true, maxLength: 100 } }), (req, res) => {
  try {
    const note = db.prepare('SELECT * FROM notes WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!note) return res.status(404).json({ error: 'Note not found' });

    const customer = db.prepare('SELECT id, name FROM customers WHERE id = ? AND is_archived = 0').get(req.body.customerId);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    if (note.customer_id && note.customer_id !== customer.id) {
      return res.status(409).json({ error: 'Note is already linked to another customer' });
    }

    db.transaction(() => {
      db.prepare('UPDATE notes SET customer_id = ? WHERE id = ?').run(customer.id, note.id);
      const memories = db.prepare(`
        SELECT id
        FROM ai_memories
        WHERE source_table = 'notes' AND source_id = ? AND is_archived = 0
      `).all(String(note.id));
      const updateMemory = db.prepare(`
        UPDATE ai_memories
        SET customer_id = ?, title = ?, review_status = 'linked',
            review_note = 'Linked from originating quick note',
            reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);
      const insertLink = db.prepare(`
        INSERT OR IGNORE INTO ai_memory_links (memory_id, entity_type, entity_id, relation_type)
        VALUES (?, 'customer', ?, 'source_note_link')
      `);
      for (const memory of memories) {
        updateMemory.run(customer.id, `${customer.name}: 新增速记`, memory.id);
        insertLink.run(memory.id, customer.id);
      }
    })();

    res.json({ data: getNote(note.id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── DELETE /api/notes/:id ────────────────────────────────────

router.delete('/:id', (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM notes WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Note not found' });

    db.prepare("UPDATE notes SET is_archived = 1, archived_at = datetime('now'), archive_reason = ? WHERE id = ?").run('archived via note delete endpoint', req.params.id);
    res.json({ success: true, archived: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
