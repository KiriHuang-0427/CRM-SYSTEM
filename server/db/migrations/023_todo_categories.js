// Classify todos without changing the behavior of existing records.
module.exports = {
  up(db) {
    const columns = new Set(
      db.prepare('PRAGMA table_info(todos)').all().map((column) => column.name),
    );

    if (!columns.has('category')) {
      db.exec(`
        ALTER TABLE todos
        ADD COLUMN category TEXT NOT NULL DEFAULT 'customer_followup'
          CHECK (category IN ('customer_followup', 'internal', 'personal_review'))
      `);
    }

    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_todos_category_status
        ON todos(category, is_archived, completed)
    `);
  },
};
