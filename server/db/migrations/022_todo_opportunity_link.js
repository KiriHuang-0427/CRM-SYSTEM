// Link customer follow-up todos to the opportunity that produced them.
module.exports = {
  up(db) {
    const columns = new Set(
      db.prepare('PRAGMA table_info(todos)').all().map((column) => column.name),
    );
    if (!columns.has('opportunity_id')) {
      db.exec(`
        ALTER TABLE todos
        ADD COLUMN opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE SET NULL
      `);
    }
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_todos_opportunity_id
        ON todos(opportunity_id, is_archived, completed)
    `);
  },
};
