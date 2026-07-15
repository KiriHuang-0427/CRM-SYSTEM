// V26.07.03: allow quick notes to be captured before a customer is known.
module.exports = {
  up(db) {
    const customerColumn = db.prepare('PRAGMA table_info(notes)').all()
      .find((column) => column.name === 'customer_id');
    if (customerColumn && customerColumn.notnull === 0) return;

    db.exec(`
      CREATE TABLE notes_optional_customer (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id TEXT,
        content TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        is_archived INTEGER DEFAULT 0,
        archived_at TEXT DEFAULT '',
        archive_reason TEXT DEFAULT '',
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
      );

      INSERT INTO notes_optional_customer (
        id, customer_id, content, created_at, is_archived, archived_at, archive_reason
      )
      SELECT id, customer_id, content, created_at, is_archived, archived_at, archive_reason
      FROM notes;

      DROP TABLE notes;
      ALTER TABLE notes_optional_customer RENAME TO notes;
      CREATE INDEX IF NOT EXISTS idx_notes_is_archived
        ON notes(is_archived);
      CREATE INDEX IF NOT EXISTS idx_notes_customer_active
        ON notes(customer_id, is_archived, created_at DESC);
    `);
  },
};
