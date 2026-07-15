// Preserve manual next-week focuses while keeping action-synced focuses traceable.
const { getNextIsoWeekId } = require('../../services/weekRange');

module.exports = {
  up(db) {
    const columns = db.prepare('PRAGMA table_info(weekly_focuses)').all().map((column) => column.name);
    if (!columns.includes('source_action_id')) {
      db.exec('ALTER TABLE weekly_focuses ADD COLUMN source_action_id INTEGER');
    }
    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_weekly_focuses_source_action
      ON weekly_focuses(source_action_id)
    `);

    const actions = db.prepare(`
      SELECT id, week_id, text, sort_order
      FROM weekly_actions
      ORDER BY week_id, sort_order, id
    `).all();
    const findLegacyFocus = db.prepare(`
      SELECT id
      FROM weekly_focuses
      WHERE week_id = ? AND text = ? AND sort_order = ? AND source_action_id IS NULL
      ORDER BY id
      LIMIT 1
    `);
    const backfill = db.prepare('UPDATE weekly_focuses SET source_action_id = ? WHERE id = ?');
    for (const action of actions) {
      let nextWeekId;
      try {
        nextWeekId = getNextIsoWeekId(action.week_id);
      } catch {
        continue;
      }
      const focus = findLegacyFocus.get(nextWeekId, action.text, action.sort_order);
      if (focus) backfill.run(action.id, focus.id);
    }
  },
};
