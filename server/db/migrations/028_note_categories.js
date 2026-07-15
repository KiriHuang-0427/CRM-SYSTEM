// V26.07.03: classify quick notes without changing their memory semantics.
module.exports = {
  up(db) {
    const hasCategory = db.prepare('PRAGMA table_info(notes)').all()
      .some((column) => column.name === 'category');
    if (hasCategory) return;

    db.exec(`
      CREATE TABLE notes_with_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id TEXT,
        content TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'customer_followup'
          CHECK (category IN ('customer_followup', 'internal', 'personal_review')),
        created_at TEXT DEFAULT (datetime('now')),
        is_archived INTEGER DEFAULT 0,
        archived_at TEXT DEFAULT '',
        archive_reason TEXT DEFAULT '',
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
      );

      INSERT INTO notes_with_categories (
        id, customer_id, content, category, created_at, is_archived, archived_at, archive_reason
      )
      SELECT id, customer_id, content, 'customer_followup', created_at, is_archived, archived_at, archive_reason
      FROM notes;

      DROP TABLE notes;
      ALTER TABLE notes_with_categories RENAME TO notes;
      CREATE INDEX IF NOT EXISTS idx_notes_is_archived
        ON notes(is_archived);
      CREATE INDEX IF NOT EXISTS idx_notes_customer_active
        ON notes(customer_id, is_archived, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_notes_category_active
        ON notes(category, is_archived, created_at DESC);
    `);
  },
};
