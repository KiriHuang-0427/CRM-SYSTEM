const express = require('express');
const router = express.Router();
const db = require('../database');
const validate = require('../middleware/validate');
const { weekly: logWeekly } = require('../services/memoryLogger');
const { getIsoWeekId, getNextIsoWeekId } = require('../services/weekRange');

// Helper: get ISO week ID (YYYY-WNN) from a date
function getISOWeekId(date) {
  return getIsoWeekId(date);
}

// Helper: get human label for a week (year-aware at boundaries)
function getWeekLabel(weekId) {
  // Parse YYYY-WNN
  const [yearStr, wStr] = weekId.split('-W');
  const year = parseInt(yearStr);
  const week = parseInt(wStr);
  // Calculate Monday of this ISO week
  const jan4 = new Date(year, 0, 4);
  const mondayOffset = -((jan4.getDay() + 6) % 7);
  const monday = new Date(year, 0, 4 + mondayOffset + (week - 1) * 7);
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);

  const currentYear = new Date().getFullYear();
  const monYear = monday.getFullYear();
  const friYear = friday.getFullYear();

  // 跨年周：月份前加年份标识，如 12/29 - '27/1/2
  if (monYear !== friYear) {
    return `${monYear === currentYear ? '' : `'${String(monYear).slice(2)}/`}${monday.getMonth() + 1}/${monday.getDate()} - '${String(friYear).slice(2)}/${friday.getMonth() + 1}/${friday.getDate()}`;
  }
  // 非当年：前缀年份，如 '25/6/22 - 6/26
  if (monYear !== currentYear) {
    return `'${String(monYear).slice(2)}/${monday.getMonth() + 1}/${monday.getDate()} - ${friday.getMonth() + 1}/${friday.getDate()}`;
  }
  // 当年常规：纯日期
  return `${monday.getMonth() + 1}/${monday.getDate()} - ${friday.getMonth() + 1}/${friday.getDate()}`;
}

// Helper: get next week's ID from current weekId
function getNextWeekId(weekId) {
  return getNextIsoWeekId(weekId);
}

// Helper: ensure next week's report exists, return its weekId
function ensureNextWeek(weekId) {
  const nextId = getNextWeekId(weekId);
  const exists = db.prepare('SELECT id FROM weekly_reports WHERE week_id = ?').get(nextId);
  if (!exists) {
    const label = getWeekLabel(nextId);
    try {
      db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)').run(nextId, label);
    } catch (e) {
      // Ignore UNIQUE constraint error (already exists)
    }
  }
  return nextId;
}

// Helper: sync current week's actions → next week's focuses
function syncActionsToNextWeekFocuses(weekId) {
  const nextId = ensureNextWeek(weekId);
  const actions = db.prepare('SELECT id, text FROM weekly_actions WHERE week_id = ? ORDER BY sort_order ASC').all(weekId);
  const txn = db.transaction(() => {
    const actionIds = actions.map((action) => action.id);
    if (actionIds.length > 0) {
      const placeholders = actionIds.map(() => '?').join(', ');
      db.prepare(`
        DELETE FROM weekly_focuses
        WHERE week_id = ? AND source_action_id IS NOT NULL
          AND source_action_id NOT IN (${placeholders})
      `).run(nextId, ...actionIds);
    } else {
      db.prepare('DELETE FROM weekly_focuses WHERE week_id = ? AND source_action_id IS NOT NULL').run(nextId);
    }

    const manualMax = db.prepare(`
      SELECT COALESCE(MAX(sort_order), -1) AS maxSort
      FROM weekly_focuses
      WHERE week_id = ? AND source_action_id IS NULL
    `).get(nextId).maxSort;
    const upsert = db.prepare(`
      INSERT INTO weekly_focuses (week_id, text, sort_order, source_action_id)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(source_action_id) DO UPDATE SET
        week_id = excluded.week_id,
        text = excluded.text,
        sort_order = excluded.sort_order
    `);
    actions.forEach((action, index) => upsert.run(nextId, action.text, manualMax + index + 1, action.id));
  });
  txn();
}

// ─── GET /api/weekly — list all weekly reports (newest first) ─────

router.get('/', (req, res) => {
  try {
    // Ensure current week is up-to-date on every request
    ensureCurrentWeek();

    const reports = db.prepare(
      'SELECT id, week_id as weekId, label, is_current as isCurrent, created_at as createdAt FROM weekly_reports ORDER BY week_id DESC'
    ).all();

    // Attach nested data for each report
    const result = reports.map(r => {
      const focuses = db.prepare(
        'SELECT id, text, completed, sort_order as sortOrder, source_action_id as sourceActionId FROM weekly_focuses WHERE week_id = ? ORDER BY sort_order ASC'
      ).all(r.weekId);
      const actions = db.prepare(
        'SELECT id, text, completed, sort_order as sortOrder FROM weekly_actions WHERE week_id = ? ORDER BY sort_order ASC'
      ).all(r.weekId);
      const dailyNotes = db.prepare(
        'SELECT id, day_key as dayKey, content FROM weekly_daily_notes WHERE week_id = ?'
      ).all(r.weekId);
      return { ...r, focuses, actions, dailyNotes };
    });

    res.json({ data: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/weekly — create a new weekly report ──────────────

router.post('/', validate({ weekId: { required: true, maxLength: 20 } }), (req, res) => {
  const { weekId, label } = req.body;
  if (!weekId) {
    return res.status(400).json({ error: 'weekId is required' });
  }
  try {
    const finalLabel = label || getWeekLabel(weekId);
    const result = db.prepare(
      'INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)'
    ).run(weekId, finalLabel);
    const report = db.prepare(
      'SELECT id, week_id as weekId, label, is_current as isCurrent, created_at as createdAt FROM weekly_reports WHERE id = ?'
    ).get(result.lastInsertRowid);
    logWeekly('create', weekId, label);
    res.status(201).json({ data: report });
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Week report already exists' });
    }
    res.status(500).json({ error: err.message });
  }
});

// ─── PUT /api/weekly/:weekId/focuses — replace focuses array ─────

router.put('/:weekId/focuses', (req, res) => {
  const { weekId } = req.params;
  const { focuses } = req.body; // array of strings
  if (!Array.isArray(focuses)) {
    return res.status(400).json({ error: 'focuses must be an array' });
  }
  try {
    const txn = db.transaction(() => {
      const synced = db.prepare(`
        SELECT id, text, source_action_id
        FROM weekly_focuses
        WHERE week_id = ? AND source_action_id IS NOT NULL
        ORDER BY sort_order, id
      `).all(weekId);
      const usedSyncedIds = new Set();
      db.prepare('DELETE FROM weekly_focuses WHERE week_id = ? AND source_action_id IS NULL').run(weekId);
      const insert = db.prepare('INSERT INTO weekly_focuses (week_id, text, sort_order) VALUES (?, ?, ?)');
      const reorderSynced = db.prepare('UPDATE weekly_focuses SET sort_order = ? WHERE id = ?');
      focuses.forEach((text, index) => {
        const syncedMatch = synced.find((focus) => focus.text === text && !usedSyncedIds.has(focus.id));
        if (syncedMatch) {
          usedSyncedIds.add(syncedMatch.id);
          reorderSynced.run(index, syncedMatch.id);
        } else {
          insert.run(weekId, text, index);
        }
      });
      let appendIndex = focuses.length;
      for (const focus of synced) {
        if (!usedSyncedIds.has(focus.id)) {
          reorderSynced.run(appendIndex, focus.id);
          appendIndex += 1;
        }
      }
    });
    txn();
    const result = db.prepare(
      'SELECT id, text, completed, sort_order as sortOrder, source_action_id as sourceActionId FROM weekly_focuses WHERE week_id = ? ORDER BY sort_order ASC'
    ).all(weekId);
    res.json({ data: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── PUT /api/weekly/:weekId/focuses/:id — toggle/edit focus ──

router.put('/:weekId/focuses/:id', (req, res) => {
  const { weekId, id } = req.params;
  const { completed, text } = req.body;
  try {
    const existing = db.prepare('SELECT id FROM weekly_focuses WHERE id = ? AND week_id = ?').get(id, weekId);
    if (!existing) {
      return res.status(404).json({ error: 'Focus not found' });
    }
    if (completed !== undefined) {
      db.prepare('UPDATE weekly_focuses SET completed = ? WHERE id = ? AND week_id = ?').run(completed ? 1 : 0, id, weekId);
    }
    if (text !== undefined) {
      db.prepare('UPDATE weekly_focuses SET text = ? WHERE id = ? AND week_id = ?').run(text, id, weekId);
    }
    const focus = db.prepare(
      'SELECT id, text, completed, sort_order as sortOrder FROM weekly_focuses WHERE id = ? AND week_id = ?'
    ).get(id, weekId);
    res.json({ data: focus });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── PUT /api/weekly/:weekId/daily-notes — upsert daily note ─────

router.put('/:weekId/daily-notes', (req, res) => {
  const { weekId } = req.params;
  const { dayKey, content } = req.body;
  if (!dayKey) {
    return res.status(400).json({ error: 'dayKey is required' });
  }
  try {
    const existing = db.prepare(
      'SELECT id FROM weekly_daily_notes WHERE week_id = ? AND day_key = ?'
    ).get(weekId, dayKey);

    if (existing) {
      db.prepare('UPDATE weekly_daily_notes SET content = ? WHERE id = ?').run(content || '', existing.id);
    } else {
      db.prepare('INSERT INTO weekly_daily_notes (week_id, day_key, content) VALUES (?, ?, ?)').run(weekId, dayKey, content || '');
    }

    const note = db.prepare(
      'SELECT id, day_key as dayKey, content FROM weekly_daily_notes WHERE week_id = ? AND day_key = ?'
    ).get(weekId, dayKey);
    res.json({ data: note });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/weekly/:weekId/actions — add action item ─────────

router.post('/:weekId/actions', validate({ text: { required: true, maxLength: 500 } }), (req, res) => {
  const { weekId } = req.params;
  const { text } = req.body;
  if (!text || !text.trim()) {
    return res.status(400).json({ error: 'text is required' });
  }
  try {
    // Get max sort_order
    const max = db.prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM weekly_actions WHERE week_id = ?').get(weekId);
    const result = db.prepare(
      'INSERT INTO weekly_actions (week_id, text, sort_order) VALUES (?, ?, ?)'
    ).run(weekId, text.trim(), max.m + 1);
    const action = db.prepare(
      'SELECT id, text, completed, sort_order as sortOrder FROM weekly_actions WHERE id = ?'
    ).get(result.lastInsertRowid);
    // Sync to next week's focuses
    syncActionsToNextWeekFocuses(weekId);
    res.status(201).json({ data: action });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── PUT /api/weekly/:weekId/actions/:id — toggle/edit action ────

router.put('/:weekId/actions/:id', (req, res) => {
  const { weekId, id } = req.params;
  const { completed, text } = req.body;
  try {
    const existing = db.prepare('SELECT id FROM weekly_actions WHERE id = ? AND week_id = ?').get(id, weekId);
    if (!existing) {
      return res.status(404).json({ error: 'Action not found' });
    }
    if (completed !== undefined) {
      db.prepare('UPDATE weekly_actions SET completed = ? WHERE id = ? AND week_id = ?').run(completed ? 1 : 0, id, weekId);
    }
    if (text !== undefined) {
      db.prepare('UPDATE weekly_actions SET text = ? WHERE id = ? AND week_id = ?').run(text, id, weekId);
    }
    const action = db.prepare(
      'SELECT id, text, completed, sort_order as sortOrder FROM weekly_actions WHERE id = ? AND week_id = ?'
    ).get(id, weekId);
    // Sync to next week's focuses
    syncActionsToNextWeekFocuses(weekId);
    res.json({ data: action });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── DELETE /api/weekly/:weekId/actions/:id — delete action ──────

router.delete('/:weekId/actions/:id', (req, res) => {
  const { weekId, id } = req.params;
  try {
    const result = db.prepare('DELETE FROM weekly_actions WHERE id = ? AND week_id = ?').run(id, weekId);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Action not found' });
    }
    // Sync to next week's focuses
    syncActionsToNextWeekFocuses(weekId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── PUT /api/weekly/:weekId/label — update report label ────────

router.put('/:weekId/label', (req, res) => {
  const { weekId } = req.params;
  const { label } = req.body;
  if (!label) {
    return res.status(400).json({ error: 'label is required' });
  }
  try {
    db.prepare('UPDATE weekly_reports SET label = ? WHERE week_id = ?').run(label, weekId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── ensureCurrentWeek — auto-create current week if missing ─────

function ensureCurrentWeek() {
  const weekId = getISOWeekId(new Date());
  const existing = db.prepare('SELECT id FROM weekly_reports WHERE week_id = ?').get(weekId);
  if (!existing) {
    const label = getWeekLabel(weekId);
    db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 1)').run(weekId, label);
    console.log(`[Weekly] Auto-created current week report: ${weekId} (${label})`);
  } else {
    // Ensure is_current flag is set for this week
    db.prepare('UPDATE weekly_reports SET is_current = 0').run();
    db.prepare('UPDATE weekly_reports SET is_current = 1 WHERE week_id = ?').run(weekId);
  }
  // Auto-create next week's report (for 下周计划 sync)
  ensureNextWeek(weekId);
}

module.exports = router;
module.exports.ensureCurrentWeek = ensureCurrentWeek;
