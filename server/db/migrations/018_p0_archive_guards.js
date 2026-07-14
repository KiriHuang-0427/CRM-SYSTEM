// V26.07.02: P0 soft archive guards for core CRM history
module.exports = {
  up(db) {
    const tables = ['customers', 'contacts', 'pipeline_stages', 'todos', 'notes', 'invest_items'];

    for (const table of tables) {
      const exists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").get(table);
      if (!exists) continue;

      const cols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
      if (!cols.includes('is_archived')) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN is_archived INTEGER DEFAULT 0`);
      }
      if (!cols.includes('archived_at')) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN archived_at TEXT DEFAULT ''`);
      }
      if (!cols.includes('archive_reason')) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN archive_reason TEXT DEFAULT ''`);
      }

      db.exec(`CREATE INDEX IF NOT EXISTS idx_${table}_is_archived ON ${table}(is_archived)`);
    }

    console.log('[DB] P0 archive guards ready');
  }
};
