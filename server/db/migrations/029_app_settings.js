// Key-value settings table for app-level configuration (e.g. fiscal year target).
module.exports = {
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL DEFAULT '',
        updated_at TEXT DEFAULT (datetime('now'))
      )
    `);

    // Seed the fiscal year target (unit: K) if it does not exist yet.
    const existing = db.prepare('SELECT 1 FROM app_settings WHERE key = ?').get('fiscal_year_target');
    if (!existing) {
      db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?)').run('fiscal_year_target', '15000');
    }
  },
};
