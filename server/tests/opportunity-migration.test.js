const test = require('node:test');
const assert = require('node:assert/strict');
const Database = require('better-sqlite3');

function createLegacyDatabase() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE customers (id TEXT PRIMARY KEY);
    INSERT INTO customers (id) VALUES ('customer-1');

    CREATE TABLE pipeline_stages (
      id INTEGER PRIMARY KEY,
      customer_id TEXT NOT NULL,
      name TEXT NOT NULL,
      stage TEXT DEFAULT '',
      amount TEXT DEFAULT '',
      pipe_stage INTEGER DEFAULT 1,
      note TEXT DEFAULT '',
      lost INTEGER DEFAULT 0,
      lost_reason TEXT DEFAULT '',
      lost_at TEXT DEFAULT '',
      won INTEGER DEFAULT 0,
      won_at TEXT DEFAULT '',
      expected_close_date TEXT DEFAULT '',
      status_description TEXT DEFAULT '',
      is_archived INTEGER DEFAULT 0,
      archived_at TEXT DEFAULT '',
      archive_reason TEXT DEFAULT '',
      created_at TEXT DEFAULT '',
      updated_at TEXT DEFAULT ''
    );
    INSERT INTO pipeline_stages (
      id, customer_id, name, stage, amount, pipe_stage, note,
      lost, lost_reason, lost_at, won, won_at,
      expected_close_date, status_description,
      is_archived, archived_at, archive_reason, created_at, updated_at
    ) VALUES (
      7, 'customer-1', 'Legacy opportunity', 'proposal', '125.5', 3, 'Keep this note',
      0, '', '', 0, '', '2099-01-31', 'Decision pending',
      0, '', '', '2099-01-01 09:00:00', '2099-01-02 10:00:00'
    );
  `);
  return db;
}

test('opportunity cutover verifies every migrated field before dropping the legacy table', () => {
  const db = createLegacyDatabase();
  const migration = require('../db/migrations/020_opportunities_cutover');

  db.exec(`
    CREATE TABLE opportunities (
      id INTEGER PRIMARY KEY,
      customer_id TEXT NOT NULL,
      name TEXT NOT NULL,
      stage TEXT DEFAULT '', amount TEXT DEFAULT '', pipe_stage INTEGER DEFAULT 1,
      note TEXT DEFAULT '', lost INTEGER DEFAULT 0, lost_reason TEXT DEFAULT '', lost_at TEXT DEFAULT '',
      won INTEGER DEFAULT 0, won_at TEXT DEFAULT '', expected_close_date TEXT DEFAULT '',
      status_description TEXT DEFAULT '', is_archived INTEGER DEFAULT 0, archived_at TEXT DEFAULT '',
      archive_reason TEXT DEFAULT '', created_at TEXT DEFAULT '', updated_at TEXT DEFAULT ''
    );
    CREATE TRIGGER tamper_migrated_amount
    AFTER INSERT ON opportunities
    BEGIN
      UPDATE opportunities SET amount = 'tampered' WHERE id = NEW.id;
    END;
  `);

  const run = db.transaction(() => migration.up(db));
  assert.throws(run, /verification failed/i);
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'pipeline_stages'").get());
  assert.equal(db.prepare('SELECT amount FROM pipeline_stages WHERE id = 7').get().amount, '125.5');
  db.close();
});

test('opportunity cutover drops the legacy table only after exact verification succeeds', () => {
  const db = createLegacyDatabase();
  const migration = require('../db/migrations/020_opportunities_cutover');

  db.transaction(() => migration.up(db))();

  assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'pipeline_stages'").get(), undefined);
  const row = db.prepare('SELECT * FROM opportunities WHERE id = 7').get();
  assert.equal(row.name, 'Legacy opportunity');
  assert.equal(row.amount, '125.5');
  assert.equal(row.pipe_stage, 3);
  assert.equal(row.expected_close_date, '2099-01-31');
  db.close();
});

test('opportunity cutover aborts instead of replacing existing canonical rows', () => {
  const db = createLegacyDatabase();
  const migration = require('../db/migrations/020_opportunities_cutover');

  db.exec(`
    CREATE TABLE opportunities (
      id INTEGER PRIMARY KEY,
      customer_id TEXT NOT NULL,
      name TEXT NOT NULL,
      stage TEXT DEFAULT '', amount TEXT DEFAULT '', pipe_stage INTEGER DEFAULT 1,
      note TEXT DEFAULT '', lost INTEGER DEFAULT 0, lost_reason TEXT DEFAULT '', lost_at TEXT DEFAULT '',
      won INTEGER DEFAULT 0, won_at TEXT DEFAULT '', expected_close_date TEXT DEFAULT '',
      status_description TEXT DEFAULT '', is_archived INTEGER DEFAULT 0, archived_at TEXT DEFAULT '',
      archive_reason TEXT DEFAULT '', created_at TEXT DEFAULT '', updated_at TEXT DEFAULT ''
    );
    INSERT INTO opportunities (id, customer_id, name) VALUES (7, 'customer-1', 'Canonical opportunity');
  `);

  const run = db.transaction(() => migration.up(db));
  assert.throws(run, /canonical opportunities.*not empty|conflict/i);
  assert.equal(db.prepare('SELECT name FROM opportunities WHERE id = 7').get().name, 'Canonical opportunity');
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'pipeline_stages'").get());
  db.close();
});
