const express = require('express');
const router = express.Router();
const db = require('../database');
const validate = require('../middleware/validate');
const { customer: logCust, contact: logContact } = require('../services/memoryLogger');
const memoryService = require('../services/memoryService');
const { getCustomerBattleRoom } = require('../services/customerBattleRoomService');
const { buildBattleMemoryPreview } = require('../services/customerBattleMemoryPreview');

const BATTLE_NOTE_TYPES = new Set(['status', 'strategy', 'insight', 'communication', 'review']);
const BATTLE_STATUSES = new Set(['', 'focus', 'steady', 'risk', 'wake', 'paused']);

function mapBattleNote(row) {
  return {
    id: row.id,
    customerId: row.customer_id,
    noteType: row.note_type,
    battleStatus: row.battle_status || '',
    rawContent: row.raw_content,
    structuredSummary: row.structured_summary || '',
    riskSignal: row.risk_signal || '',
    nextAction: row.next_action || '',
    nextActionDeadline: row.next_action_deadline || '',
    aiDraft: row.ai_draft || '',
    memoryWriteStatus: row.memory_write_status || 'not_requested',
    confirmedMemoryIds: row.confirmed_memory_ids ? JSON.parse(row.confirmed_memory_ids) : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ─── GET /api/customers ──────────────────────────────────────
// List all customers with optional search and sort
router.get('/', (req, res) => {
  try {
    const { search, sort } = req.query;

    let query = `
      SELECT c.*,
        (SELECT json_group_array(json_object(
          'id', ct.id, 'name', ct.name, 'role', ct.role, 'tag', ct.tag, 'stars', ct.stars, 'phone', ct.phone, 'email', ct.email
        )) FROM contacts ct WHERE ct.customer_id = c.id AND ct.is_archived = 0) as contacts_json,
        (SELECT json_group_array(json_object(
          'id', p.id, 'name', p.name, 'stage', p.stage, 'amount', p.amount,
          'pipeStage', p.pipe_stage, 'note', p.note
        )) FROM opportunities p WHERE p.customer_id = c.id AND p.is_archived = 0) as pipeline_json,
        (SELECT json_group_array(json_object(
          'id', tp.id, 'title', tp.title, 'color', tp.color, 'bg', tp.bg, 'text', tp.text
        )) FROM talk_points tp WHERE tp.customer_id = c.id) as talk_points_json,
        (SELECT json_group_array(json_object(
          'id', sc.id, 'name', sc.name, 'tag', sc.tag
        )) FROM sub_customers sc WHERE sc.parent_id = c.id) as sub_customers_json
      FROM customers c
      WHERE c.is_archived = 0
    `;

    const params = [];

    if (search) {
      query += ` AND (c.name LIKE ? OR c.industry LIKE ? OR c.comp LIKE ?)`;
      const s = `%${search}%`;
      params.push(s, s, s);
    }

    // Sort
    const colorOrder = { red: 0, orange: 1, green: 2, gray: 3 };
    if (sort === 'revenue') {
      query += ` ORDER BY c.sales_cy_ytd DESC`;
    } else if (sort === 'industry') {
      query += ` ORDER BY c.industry ASC`;
    } else if (sort === 'lastVisit') {
      query += ` ORDER BY c.last_visit DESC`;
    } else {
      // Default: priority sort
      query += ` ORDER BY
        CASE c.color WHEN 'red' THEN 0 WHEN 'orange' THEN 1 WHEN 'green' THEN 2 ELSE 3 END ASC,
        c.sales_cy_ytd DESC`;
    }

    const rows = db.prepare(query).all(...params);

    // Parse JSON fields
    const customers = rows.map(row => ({
      id: row.id,
      name: row.name,
      color: row.color,
      industry: row.industry,
      revenue: row.revenue,
      nextYear: row.next_year || undefined,
      comp: row.comp || undefined,
      lastVisit: row.last_visit || undefined,
      salesData: {
        PY: row.sales_py || undefined,
        PY_YTD: row.sales_py_ytd || undefined,
        CY_YTD: row.sales_cy_ytd || undefined,
        CY_P8: row.sales_cy_p8 || undefined,
      },
      keyPersons: row.contacts_json ? JSON.parse(row.contacts_json).filter(Boolean) : [],
      pipeline: row.pipeline_json ? JSON.parse(row.pipeline_json).filter(Boolean) : [],
      talkPoints: row.talk_points_json ? JSON.parse(row.talk_points_json).filter(Boolean) : [],
      subCustomers: row.sub_customers_json ? JSON.parse(row.sub_customers_json).filter(Boolean) : undefined,
      isGroup: !!row.is_group,
      risk: row.risk || undefined,
      talkStrategy: row.talk_strategy || undefined,
      aiCoach: row.ai_coach || undefined,
    }));

    res.json({ data: customers });
  } catch (err) {
    console.error('[customers] GET error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/customers/:id/context ─────────────────────────────
// Aggregated customer context for future AI access (V26.06.06)
router.get('/:id/battle-room', (req, res) => {
  try {
    const room = getCustomerBattleRoom(req.params.id);
    if (!room) return res.status(404).json({ error: 'Customer not found' });
    return res.json({ data: room });
  } catch (err) {
    console.error('[customers] GET :id/battle-room error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

router.get('/:id/context', (req, res) => {
  try {
    const { buildCustomerContext } = require('../services/contextBuilder');
    const context = buildCustomerContext(req.params.id);
    if (!context) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    res.json(context);
  } catch (err) {
    console.error('[customers] GET :id/context error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/customers/:id/battle-notes ─────────────────────
router.get('/:id/battle-notes', (req, res) => {
  try {
    const { id } = req.params;
    const customer = db.prepare('SELECT id FROM customers WHERE id = ? AND is_archived = 0').get(id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const notes = db.prepare(`
      SELECT *
      FROM customer_battle_notes
      WHERE customer_id = ? AND is_archived = 0
      ORDER BY created_at DESC, id DESC
    `).all(id).map(mapBattleNote);

    res.json({ data: notes });
  } catch (err) {
    console.error('[customers] GET :id/battle-notes error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/customers/:id/battle-notes ────────────────────
router.post('/:id/battle-notes', (req, res) => {
  try {
    const { id } = req.params;
    const customer = db.prepare('SELECT id FROM customers WHERE id = ? AND is_archived = 0').get(id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const {
      noteType = 'status',
      battleStatus = '',
      rawContent,
      structuredSummary = '',
      riskSignal = '',
      nextAction = '',
      nextActionDeadline = '',
    } = req.body;

    const normalizedNoteType = BATTLE_NOTE_TYPES.has(noteType) ? noteType : 'status';
    const normalizedBattleStatus = BATTLE_STATUSES.has(battleStatus) ? battleStatus : '';
    const content = String(rawContent || '').trim();
    if (!content) return res.status(400).json({ error: 'rawContent is required' });

    const result = db.prepare(`
      INSERT INTO customer_battle_notes (
        customer_id, note_type, battle_status, raw_content, structured_summary,
        risk_signal, next_action, next_action_deadline
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      normalizedNoteType,
      normalizedBattleStatus,
      content,
      String(structuredSummary || '').trim(),
      String(riskSignal || '').trim(),
      String(nextAction || '').trim(),
      String(nextActionDeadline || '').trim()
    );

    const note = db.prepare('SELECT * FROM customer_battle_notes WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ data: mapBattleNote(note) });
  } catch (err) {
    console.error('[customers] POST :id/battle-notes error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── PATCH /api/customers/:id/battle-notes/:noteId/ai-draft ──
router.patch('/:id/battle-notes/:noteId/ai-draft', (req, res) => {
  try {
    const { id, noteId } = req.params;
    const { aiDraft = '' } = req.body;
    const existing = db.prepare(`
      SELECT *
      FROM customer_battle_notes
      WHERE id = ? AND customer_id = ? AND is_archived = 0
    `).get(noteId, id);
    if (!existing) return res.status(404).json({ error: 'Battle note not found' });

    db.prepare(`
      UPDATE customer_battle_notes
      SET ai_draft = ?, updated_at = datetime('now')
      WHERE id = ? AND customer_id = ?
    `).run(String(aiDraft || '').trim(), noteId, id);

    const note = db.prepare('SELECT * FROM customer_battle_notes WHERE id = ?').get(noteId);
    res.json({ data: mapBattleNote(note) });
  } catch (err) {
    console.error('[customers] PATCH :id/battle-notes/:noteId/ai-draft error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/customers/:id/battle-notes/:noteId/confirm ────
router.get('/:id/battle-notes/:noteId/memory-preview', (req, res) => {
  try {
    const { id, noteId } = req.params;
    const customer = db.prepare('SELECT id, name FROM customers WHERE id = ? AND is_archived = 0').get(id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    const note = db.prepare(`
      SELECT * FROM customer_battle_notes
      WHERE id = ? AND customer_id = ? AND is_archived = 0
    `).get(noteId, id);
    if (!note) return res.status(404).json({ error: 'Battle note not found' });
    return res.json(buildBattleMemoryPreview(customer, note, {
      includeAiDraft: req.query.includeAiDraft !== 'false',
    }));
  } catch (err) {
    console.error('[customers] GET :id/battle-notes/:noteId/memory-preview error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

router.post('/:id/battle-notes/:noteId/confirm', (req, res) => {
  try {
    const { id, noteId } = req.params;
    const { includeAiDraft = true, expectedVersion } = req.body || {};
    if (typeof expectedVersion !== 'string' || !expectedVersion) {
      return res.status(400).json({ error: 'expectedVersion is required' });
    }
    const customer = db.prepare('SELECT id, name FROM customers WHERE id = ? AND is_archived = 0').get(id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const writeTransaction = db.transaction(() => {
      const current = db.prepare(`
        SELECT * FROM customer_battle_notes
        WHERE id = ? AND customer_id = ? AND is_archived = 0
      `).get(noteId, id);
      if (!current) return { conflict: 'missing' };
      if (current.memory_write_status === 'confirmed') {
        return {
          conflict: 'confirmed',
          note: current,
          confirmedMemoryIds: current.confirmed_memory_ids ? JSON.parse(current.confirmed_memory_ids) : [],
        };
      }
      if (current.memory_write_status === 'rejected') return { conflict: 'rejected', note: current };
      if (current.memory_write_status === 'confirming' || current.memory_write_status === 'rejecting') {
        return { conflict: 'busy', note: current };
      }
      const preview = buildBattleMemoryPreview(customer, current, { includeAiDraft });
      if (preview.version !== expectedVersion) return { conflict: 'stale' };

      const lockResult = db.prepare(`
        UPDATE customer_battle_notes
        SET memory_write_status = 'confirming',
            updated_at = datetime('now')
        WHERE id = ? AND customer_id = ? AND is_archived = 0
          AND memory_write_status NOT IN ('confirmed', 'rejected', 'confirming', 'rejecting')
      `).run(noteId, id);

      if (lockResult.changes === 0) {
        const current = db.prepare(`
          SELECT *
          FROM customer_battle_notes
          WHERE id = ? AND customer_id = ? AND is_archived = 0
        `).get(noteId, id);
        if (!current) return { conflict: 'missing' };
        if (current.memory_write_status === 'confirmed') {
          return {
            conflict: 'confirmed',
            note: current,
            confirmedMemoryIds: current.confirmed_memory_ids ? JSON.parse(current.confirmed_memory_ids) : [],
          };
        }
        if (current.memory_write_status === 'rejected') {
          return { conflict: 'rejected', note: current };
        }
        return { conflict: 'busy', note: current };
      }

      const note = db.prepare(`
        SELECT *
        FROM customer_battle_notes
        WHERE id = ? AND customer_id = ? AND is_archived = 0
      `).get(noteId, id);
      if (!note) return { conflict: 'missing' };

      const memoryIds = preview.candidates.map((candidate) => memoryService.createMemory(candidate).id);
      db.prepare(`
        UPDATE customer_battle_notes
        SET memory_write_status = 'confirmed',
            confirmed_memory_ids = ?,
            updated_at = datetime('now')
        WHERE id = ? AND customer_id = ?
      `).run(JSON.stringify(memoryIds), noteId, id);
      return memoryIds;
    });

    const result = writeTransaction();
    if (result?.conflict === 'confirmed') {
      return res.json({
        success: true,
        data: mapBattleNote(result.note),
        confirmedMemoryIds: result.confirmedMemoryIds || [],
      });
    }
    if (result?.conflict === 'rejected') {
      return res.status(409).json({ error: 'Battle note already rejected' });
    }
    if (result?.conflict === 'busy') {
      return res.status(409).json({ error: 'Battle note is being processed' });
    }
    if (result?.conflict === 'stale') {
      return res.status(409).json({ error: 'Battle note has changed; refresh the memory preview' });
    }
    if (result?.conflict === 'missing') {
      return res.status(404).json({ error: 'Battle note not found' });
    }

    const confirmedMemoryIds = result;
    const updated = db.prepare('SELECT * FROM customer_battle_notes WHERE id = ?').get(noteId);
    res.json({
      success: true,
      data: mapBattleNote(updated),
      confirmedMemoryIds,
    });
  } catch (err) {
    console.error('[customers] POST :id/battle-notes/:noteId/confirm error:', err.message);
    try {
      db.prepare(`
        UPDATE customer_battle_notes
        SET memory_write_status = 'failed',
            updated_at = datetime('now')
        WHERE id = ? AND customer_id = ? AND is_archived = 0
      `).run(req.params.noteId, req.params.id);
    } catch (innerErr) {
      console.error('[customers] confirm failure cleanup error:', innerErr.message);
    }
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/customers/:id/battle-notes/:noteId/reject ────
router.post('/:id/battle-notes/:noteId/reject', (req, res) => {
  try {
    const { id, noteId } = req.params;
    const { reason = '' } = req.body || {};

    const rejectTransaction = db.transaction(() => {
      const lockResult = db.prepare(`
        UPDATE customer_battle_notes
        SET memory_write_status = 'rejecting',
            updated_at = datetime('now')
        WHERE id = ? AND customer_id = ? AND is_archived = 0
          AND memory_write_status NOT IN ('confirmed', 'rejected', 'confirming', 'rejecting')
      `).run(noteId, id);

      if (lockResult.changes === 0) {
        const current = db.prepare(`
          SELECT *
          FROM customer_battle_notes
          WHERE id = ? AND customer_id = ? AND is_archived = 0
        `).get(noteId, id);
        if (!current) return { conflict: 'missing' };
        if (current.memory_write_status === 'confirmed') {
          return { conflict: 'confirmed', note: current };
        }
        if (current.memory_write_status === 'rejected') {
          return { conflict: 'rejected', note: current };
        }
        return { conflict: 'busy', note: current };
      }

      db.prepare(`
        UPDATE customer_battle_notes
        SET memory_write_status = 'rejected',
            ai_draft = COALESCE(ai_draft, ''),
            updated_at = datetime('now')
        WHERE id = ? AND customer_id = ?
      `).run(noteId, id);

      const updated = db.prepare('SELECT * FROM customer_battle_notes WHERE id = ?').get(noteId);
      return { conflict: null, note: updated };
    });

    const result = rejectTransaction();
    if (result?.conflict === 'confirmed') {
      return res.status(409).json({ error: 'Battle note already confirmed' });
    }
    if (result?.conflict === 'rejected') {
      return res.json({ success: true, data: mapBattleNote(result.note), reason: String(reason || '').trim() });
    }
    if (result?.conflict === 'busy') {
      return res.status(409).json({ error: 'Battle note is being processed' });
    }
    if (result?.conflict === 'missing') {
      return res.status(404).json({ error: 'Battle note not found' });
    }

    const updated = result.note;
    res.json({ success: true, data: mapBattleNote(updated), reason: String(reason || '').trim() });
  } catch (err) {
    console.error('[customers] POST :id/battle-notes/:noteId/reject error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/customers/:id ──────────────────────────────────
// Get single customer detail
router.get('/:id', (req, res) => {
  try {
    const row = db.prepare(`
      SELECT c.*,
        (SELECT json_group_array(json_object(
          'id', ct.id, 'name', ct.name, 'role', ct.role, 'tag', ct.tag, 'stars', ct.stars, 'phone', ct.phone, 'email', ct.email
        )) FROM contacts ct WHERE ct.customer_id = c.id AND ct.is_archived = 0) as contacts_json,
        (SELECT json_group_array(json_object(
          'id', p.id, 'name', p.name, 'stage', p.stage, 'amount', p.amount,
          'pipeStage', p.pipe_stage, 'note', p.note
        )) FROM opportunities p WHERE p.customer_id = c.id AND p.is_archived = 0) as pipeline_json,
        (SELECT json_group_array(json_object(
          'id', tp.id, 'title', tp.title, 'color', tp.color, 'bg', tp.bg, 'text', tp.text
        )) FROM talk_points tp WHERE tp.customer_id = c.id) as talk_points_json,
        (SELECT json_group_array(json_object(
          'id', sc.id, 'name', sc.name, 'tag', sc.tag
        )) FROM sub_customers sc WHERE sc.parent_id = c.id) as sub_customers_json
      FROM customers c
      WHERE c.id = ? AND c.is_archived = 0
    `).get(req.params.id);

    if (!row) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const customer = {
      id: row.id,
      name: row.name,
      color: row.color,
      industry: row.industry,
      revenue: row.revenue,
      nextYear: row.next_year || undefined,
      comp: row.comp || undefined,
      lastVisit: row.last_visit || undefined,
      salesData: {
        PY: row.sales_py || undefined,
        PY_YTD: row.sales_py_ytd || undefined,
        CY_YTD: row.sales_cy_ytd || undefined,
        CY_P8: row.sales_cy_p8 || undefined,
      },
      keyPersons: row.contacts_json ? JSON.parse(row.contacts_json).filter(Boolean) : [],
      pipeline: row.pipeline_json ? JSON.parse(row.pipeline_json).filter(Boolean) : [],
      talkPoints: row.talk_points_json ? JSON.parse(row.talk_points_json).filter(Boolean) : [],
      subCustomers: row.sub_customers_json ? JSON.parse(row.sub_customers_json).filter(Boolean) : undefined,
      isGroup: !!row.is_group,
      risk: row.risk || undefined,
      talkStrategy: row.talk_strategy || undefined,
      aiCoach: row.ai_coach || undefined,
    };

    res.json({ data: customer });
  } catch (err) {
    console.error('[customers] GET :id error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/customers ─────────────────────────────────────
// Create new customer
router.post('/', validate({ name: { required: true, maxLength: 200 } }), (req, res) => {
  try {
    const {
      name, color = 'gray', industry = '', revenue = '0', nextYear = '',
      comp = '', lastVisit = '', aiCoach = '', risk = '', talkStrategy = '',
    } = req.body;

    if (!name) {
      return res.status(400).json({ error: '客户名称不能为空' });
    }

    // Check for duplicate name
    const existing = db.prepare('SELECT id FROM customers WHERE name = ? AND is_archived = 0').get(name);
    if (existing) {
      return res.status(409).json({ error: '已存在同名客户: ' + name });
    }

    // Generate ID from name
    const id = name.toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]/g, '')
      .slice(0, 20) + '_' + Date.now().toString(36);

    const result = db.prepare(`
      INSERT INTO customers (id, name, color, industry, revenue, next_year, comp, last_visit,
        ai_coach, risk, talk_strategy)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name, color, industry, revenue, nextYear, comp, lastVisit, aiCoach, risk, talkStrategy);

    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
    logCust('create', id, name);
    res.status(201).json({ data: customer });
  } catch (err) {
    console.error('[customers] POST error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── PUT /api/customers/:id ──────────────────────────────────
// Update customer
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM customers WHERE id = ? AND is_archived = 0').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const {
      name, color, industry, revenue, nextYear, comp, lastVisit,
      aiCoach, risk, talkStrategy,
    } = req.body;

    db.prepare(`
      UPDATE customers SET
        name = COALESCE(?, name),
        color = COALESCE(?, color),
        industry = COALESCE(?, industry),
        revenue = COALESCE(?, revenue),
        next_year = COALESCE(?, next_year),
        comp = COALESCE(?, comp),
        last_visit = COALESCE(?, last_visit),
        ai_coach = COALESCE(?, ai_coach),
        risk = COALESCE(?, risk),
        talk_strategy = COALESCE(?, talk_strategy),
        updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name ?? null, color ?? null, industry ?? null, revenue ?? null,
      nextYear ?? null, comp ?? null, lastVisit ?? null,
      aiCoach ?? null, risk ?? null, talkStrategy ?? null,
      id
    );

    const customer = db.prepare('SELECT * FROM customers WHERE id = ? AND is_archived = 0').get(id);
    logCust('update', id, customer.name);
    res.json({ data: customer });
  } catch (err) {
    console.error('[customers] PUT error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── DELETE /api/customers/:id ───────────────────────────────
// Archive customer and related core records.
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM customers WHERE id = ? AND is_archived = 0').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const archive = db.transaction(() => {
      const reason = 'archived via customer delete endpoint';
      db.prepare("UPDATE customers SET is_archived = 1, archived_at = datetime('now'), archive_reason = ?, updated_at = datetime('now') WHERE id = ?").run(reason, id);
      db.prepare("UPDATE contacts SET is_archived = 1, archived_at = datetime('now'), archive_reason = ? WHERE customer_id = ? AND is_archived = 0").run(reason, id);
      db.prepare("UPDATE opportunities SET is_archived = 1, archived_at = datetime('now'), archive_reason = ?, updated_at = datetime('now') WHERE customer_id = ? AND is_archived = 0").run(reason, id);
      db.prepare("UPDATE todos SET is_archived = 1, archived_at = datetime('now'), archive_reason = ? WHERE customer_id = ? AND is_archived = 0").run(reason, id);
      db.prepare("UPDATE notes SET is_archived = 1, archived_at = datetime('now'), archive_reason = ? WHERE customer_id = ? AND is_archived = 0").run(reason, id);
      db.prepare("UPDATE customer_battle_notes SET is_archived = 1, archived_at = datetime('now'), archive_reason = ?, updated_at = datetime('now') WHERE customer_id = ? AND is_archived = 0").run(reason, id);
      db.prepare("UPDATE invest_items SET is_archived = 1, archived_at = datetime('now'), archive_reason = ? WHERE customer_id = ? AND is_archived = 0").run(reason, id);
    });
    archive();
    res.json({ success: true, archived: true, message: `已归档客户: ${existing.name}` });
  } catch (err) {
    console.error('[customers] DELETE error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/customers/:id/contacts ─────────────────────────
// Add a contact to a customer
router.post('/:id/contacts', validate({ name: { required: true, maxLength: 100 } }), (req, res) => {
  try {
    const { id } = req.params;
    const customer = db.prepare('SELECT id, name FROM customers WHERE id = ? AND is_archived = 0').get(id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const { name, role = '', tag = '', stars = 3, phone = '', email = '' } = req.body;
    if (!name) return res.status(400).json({ error: '联系人姓名不能为空' });

    const result = db.prepare(`
      INSERT INTO contacts (customer_id, name, role, tag, stars, phone, email)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, name, role, tag, stars, phone, email);

    const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(result.lastInsertRowid);
    logContact('add', customer.id, customer.name, contact.name, contact.id);
    res.status(201).json({ data: contact });
  } catch (err) {
    console.error('[contacts] POST error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── PUT /api/customers/:id/contacts/:contactId ──────────────
// Update a contact
router.put('/:id/contacts/:contactId', (req, res) => {
  try {
    const { contactId } = req.params;
    const existing = db.prepare('SELECT * FROM contacts WHERE id = ? AND is_archived = 0').get(contactId);
    if (!existing) return res.status(404).json({ error: 'Contact not found' });
    const customer = db.prepare('SELECT id, name FROM customers WHERE id = ? AND is_archived = 0').get(req.params.id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const { name, role, tag, stars, phone, email } = req.body;

    db.prepare(`
      UPDATE contacts SET
        name = COALESCE(?, name),
        role = COALESCE(?, role),
        tag = COALESCE(?, tag),
        stars = COALESCE(?, stars),
        phone = COALESCE(?, phone),
        email = COALESCE(?, email)
      WHERE id = ?
    `).run(name ?? null, role ?? null, tag ?? null, stars ?? null, phone ?? null, email ?? null, contactId);

    const contact = db.prepare('SELECT * FROM contacts WHERE id = ? AND is_archived = 0').get(contactId);
    logContact('update', customer.id, customer.name, contact.name, contact.id);
    res.json({ data: contact });
  } catch (err) {
    console.error('[contacts] PUT error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── DELETE /api/customers/:id/contacts/:contactId ───────────
// Archive a contact
router.delete('/:id/contacts/:contactId', (req, res) => {
  try {
    const { contactId } = req.params;
    const existing = db.prepare('SELECT * FROM contacts WHERE id = ? AND is_archived = 0').get(contactId);
    if (!existing) return res.status(404).json({ error: 'Contact not found' });

    db.prepare("UPDATE contacts SET is_archived = 1, archived_at = datetime('now'), archive_reason = ? WHERE id = ?").run('archived via contact delete endpoint', contactId);
    res.json({ success: true, archived: true });
  } catch (err) {
    console.error('[contacts] DELETE error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
