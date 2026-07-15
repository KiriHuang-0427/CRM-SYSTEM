const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const Database = require('better-sqlite3');
const { runMigrations } = require('../db/migrate');

function loadNotesRouter(dbPath) {
  process.env.DB_PATH = dbPath;
  for (const modulePath of [
    '../config/index.js',
    '../database.js',
    '../db/migrate.js',
    '../services/memoryLogger.js',
    '../routes/notes.js',
  ]) {
    delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
  }
  return {
    db: require('../database'),
    router: require('../routes/notes'),
  };
}

async function startApp(router) {
  const app = express();
  app.use(express.json());
  app.use('/api/notes', router);
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}/api/notes`,
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
  };
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  return { response, body: await response.json() };
}

test('migration 027 preserves populated notes and restores archive indexes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-notes-migration-'));
  const dbPath = path.join(dir, 'schema-26.db');
  const db = new Database(dbPath);

  try {
    db.pragma('foreign_keys = ON');
    db.exec(`
      CREATE TABLE schema_versions (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT DEFAULT (datetime('now'))
      );
      INSERT INTO schema_versions (version, name) VALUES (26, '026_weekly_focus_action_source.js');

      CREATE TABLE customers (id TEXT PRIMARY KEY);
      INSERT INTO customers (id) VALUES ('cust-active'), ('cust-archived-note');

      CREATE TABLE notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        is_archived INTEGER DEFAULT 0,
        archived_at TEXT DEFAULT '',
        archive_reason TEXT DEFAULT '',
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      );
      CREATE INDEX idx_notes_is_archived ON notes(is_archived);
      INSERT INTO notes (
        id, customer_id, content, created_at, is_archived, archived_at, archive_reason
      ) VALUES
        (7, 'cust-active', '验收测试-迁移保全-活跃', '2026-07-01 08:00:00', 0, '', ''),
        (12, 'cust-archived-note', '验收测试-迁移保全-归档', '2026-07-02 09:30:00', 1, '2026-07-03 10:00:00', '验收测试-历史归档');
    `);

    const before = db.prepare(`
      SELECT id, customer_id, content, created_at, is_archived, archived_at, archive_reason
      FROM notes ORDER BY id
    `).all();

    runMigrations(db);

    const after = db.prepare(`
      SELECT id, customer_id, content, created_at, is_archived, archived_at, archive_reason
      FROM notes ORDER BY id
    `).all();
    assert.deepEqual(after, before);
    assert.equal(db.prepare('SELECT MAX(version) AS version FROM schema_versions').get().version, 28);
    assert.equal(db.prepare("PRAGMA table_info(notes)").all().find(column => column.name === 'customer_id').notnull, 0);
    assert.equal(db.prepare("PRAGMA foreign_key_list(notes)").all().find(key => key.from === 'customer_id').on_delete, 'SET NULL');

    const indexes = db.prepare("PRAGMA index_list(notes)").all().map(index => index.name);
    assert.ok(indexes.includes('idx_notes_is_archived'));
    assert.ok(indexes.includes('idx_notes_customer_active'));
    assert.ok(indexes.includes('idx_notes_category_active'));
    assert.deepEqual(
      db.prepare('SELECT category FROM notes ORDER BY id').all().map((note) => note.category),
      ['customer_followup', 'customer_followup'],
    );

    const inserted = db.prepare('INSERT INTO notes (customer_id, content) VALUES (NULL, ?)')
      .run('验收测试-迁移后未关联');
    assert.equal(Number(inserted.lastInsertRowid), 13);

    db.prepare("DELETE FROM customers WHERE id = 'cust-active'").run();
    assert.equal(db.prepare('SELECT customer_id FROM notes WHERE id = 7').get().customer_id, null);
    assert.equal(db.pragma('integrity_check', { simple: true }), 'ok');
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('quick notes can be created unlinked and linked to a customer later', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-notes-link-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const modules = loadNotesRouter(dbPath);
  const app = await startApp(modules.router);

  try {
    modules.db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-link', '验收测试-补关联客户', 'gray', 'acceptance')").run();

    const created = await requestJson(app.baseUrl, {
      method: 'POST',
      body: JSON.stringify({ content: '验收测试-先记录后关联' }),
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.body.data.customerId, null);

    const memoryBefore = modules.db.prepare(`
      SELECT customer_id, title, source_id
      FROM ai_memories
      WHERE source_table = 'notes' AND source_id = ?
    `).get(String(created.body.data.id));
    assert.equal(memoryBefore.customer_id, null);
    assert.equal(memoryBefore.title, '未关联客户: 新增速记');

    const linked = await requestJson(`${app.baseUrl}/${created.body.data.id}/link-customer`, {
      method: 'PUT',
      body: JSON.stringify({ customerId: 'cust-link' }),
    });
    assert.equal(linked.response.status, 200);
    assert.equal(linked.body.data.customerId, 'cust-link');
    assert.equal(linked.body.data.customerName, '验收测试-补关联客户');

    const memoryAfter = modules.db.prepare(`
      SELECT id, customer_id, title, review_status
      FROM ai_memories
      WHERE source_table = 'notes' AND source_id = ?
    `).get(String(created.body.data.id));
    assert.equal(memoryAfter.customer_id, 'cust-link');
    assert.equal(memoryAfter.title, '验收测试-补关联客户: 新增速记');
    assert.equal(memoryAfter.review_status, 'linked');

    const sourceLink = modules.db.prepare(`
      SELECT entity_type, entity_id, relation_type
      FROM ai_memory_links
      WHERE memory_id = ?
    `).get(memoryAfter.id);
    assert.deepEqual(sourceLink, {
      entity_type: 'customer',
      entity_id: 'cust-link',
      relation_type: 'source_note_link',
    });
  } finally {
    await app.close();
    modules.db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('quick note categories are validated, filtered, updated, and retained when linked', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-note-categories-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const modules = loadNotesRouter(dbPath);
  const app = await startApp(modules.router);

  try {
    modules.db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-category', 'Category Customer', 'gray', 'acceptance')").run();

    const internal = await requestJson(app.baseUrl, {
      method: 'POST',
      body: JSON.stringify({ content: 'acceptance-internal', category: 'internal' }),
    });
    const personal = await requestJson(app.baseUrl, {
      method: 'POST',
      body: JSON.stringify({ content: 'acceptance-personal', category: 'personal_review' }),
    });
    const customerFollowup = await requestJson(app.baseUrl, {
      method: 'POST',
      body: JSON.stringify({ content: 'acceptance-followup', category: 'customer_followup' }),
    });

    assert.equal(internal.response.status, 201);
    assert.equal(internal.body.data.category, 'internal');
    assert.equal(personal.body.data.category, 'personal_review');
    assert.equal(customerFollowup.body.data.category, 'customer_followup');

    const filtered = await requestJson(`${app.baseUrl}?category=personal_review`);
    assert.equal(filtered.response.status, 200);
    assert.equal(filtered.body.data.every((note) => note.category === 'personal_review'), true);

    const invalidCreate = await requestJson(app.baseUrl, {
      method: 'POST',
      body: JSON.stringify({ content: 'acceptance-invalid-create', category: 'unknown' }),
    });
    const invalidUpdate = await requestJson(`${app.baseUrl}/${internal.body.data.id}`, {
      method: 'PUT',
      body: JSON.stringify({ category: 'unknown' }),
    });
    const invalidFilter = await requestJson(`${app.baseUrl}?category=unknown`);
    assert.equal(invalidCreate.response.status, 400);
    assert.equal(invalidUpdate.response.status, 400);
    assert.equal(invalidFilter.response.status, 400);

    const updated = await requestJson(`${app.baseUrl}/${internal.body.data.id}`, {
      method: 'PUT',
      body: JSON.stringify({ content: 'acceptance-updated', category: 'personal_review' }),
    });
    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.data.content, 'acceptance-updated');
    assert.equal(updated.body.data.category, 'personal_review');

    const linked = await requestJson(`${app.baseUrl}/${customerFollowup.body.data.id}/link-customer`, {
      method: 'PUT',
      body: JSON.stringify({ customerId: 'cust-category' }),
    });
    assert.equal(linked.response.status, 200);
    assert.equal(linked.body.data.category, 'customer_followup');
  } finally {
    await app.close();
    modules.db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
