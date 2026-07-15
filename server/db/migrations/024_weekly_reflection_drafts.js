// V26.07.15: Persist weekly reflection previews before confirmed memory writes.
module.exports = {
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS weekly_reflection_drafts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        week_id TEXT NOT NULL,
        draft_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'confirmed')),
        confirmed_json TEXT DEFAULT '',
        confirmed_at TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_weekly_reflection_drafts_status
        ON weekly_reflection_drafts(status, updated_at);
      CREATE INDEX IF NOT EXISTS idx_weekly_reflection_drafts_week
        ON weekly_reflection_drafts(week_id, created_at);
    `);
  },
};
