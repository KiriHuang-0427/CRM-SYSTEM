const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Database = require('better-sqlite3');
const { runMigrations } = require('../db/migrate');

test('migration 028 adds default categories while preserving schema-27 notes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-note-category-migration-'));
  const dbPath = path.join(dir, 'schema-27.db');
  const db = new Database(dbPath);

  try {
    db.pragma('foreign_keys = ON');
    db.exec(`
      CREATE TABLE schema_versions (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT DEFAULT (datetime('now'))
      );
      INSERT INTO schema_versions (version, name) VALUES (27, '027_optional_note_customer.js');

      CREATE TABLE customers (id TEXT PRIMARY KEY);
      INSERT INTO customers (id) VALUES ('cust-active'), ('cust-archived-note');

      CREATE TABLE notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id TEXT,
        content TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        is_archived INTEGER DEFAULT 0,
        archived_at TEXT DEFAULT '',
        archive_reason TEXT DEFAULT '',
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
      );
      CREATE INDEX idx_notes_is_archived ON notes(is_archived);
      CREATE INDEX idx_notes_customer_active ON notes(customer_id, is_archived, created_at DESC);
      INSERT INTO notes (
        id, customer_id, content, created_at, is_archived, archived_at, archive_reason
      ) VALUES
        (7, 'cust-active', 'acceptance-migration-active-linked', '2026-07-01 08:00:00', 0, '', ''),
        (9, NULL, 'acceptance-migration-active-unlinked', '2026-07-01 09:00:00', 0, '', ''),
        (12, 'cust-archived-note', 'acceptance-migration-archived-linked', '2026-07-02 09:30:00', 1, '2026-07-03 10:00:00', 'acceptance-history-archive');
    `);

    const beforeRows = db.prepare(`
      SELECT id, customer_id, content, created_at, is_archived, archived_at, archive_reason
      FROM notes ORDER BY id
    `).all();

    runMigrations(db);

    const schemaVersion = db.prepare('SELECT MAX(version) AS version FROM schema_versions').get().version;
    const afterRows = db.prepare(`
      SELECT id, customer_id, content, created_at, is_archived, archived_at, archive_reason, category
      FROM notes ORDER BY id
    `).all();
    const nextInsertId = Number(db.prepare('INSERT INTO notes (customer_id, content) VALUES (NULL, ?)')
      .run('acceptance-migration-next-id').lastInsertRowid);
    const customerForeignKey = db.prepare('PRAGMA foreign_key_list(notes)').all()
      .find((key) => key.from === 'customer_id');
    const indexNames = db.prepare('PRAGMA index_list(notes)').all().map((index) => index.name);
    const insert = db.prepare('INSERT INTO notes (customer_id, content, category) VALUES (?, ?, ?)');

    assert.equal(schemaVersion, 28);
    assert.deepEqual(afterRows, beforeRows.map((row) => ({ ...row, category: 'customer_followup' })));
    assert.equal(nextInsertId, 13);
    assert.equal(customerForeignKey.on_delete, 'SET NULL');
    assert.ok(indexNames.includes('idx_notes_customer_active'));
    assert.ok(indexNames.includes('idx_notes_category_active'));
    assert.equal(db.pragma('integrity_check', { simple: true }), 'ok');
    assert.throws(() => insert.run(null, 'bad', 'unknown'), /CHECK constraint/);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
