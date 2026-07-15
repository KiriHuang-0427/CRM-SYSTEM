const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');

function loadRouters(dbPath) {
  process.env.DB_PATH = dbPath;
  for (const modulePath of [
    '../config/index.js',
    '../database.js',
    '../db/migrate.js',
    '../services/memoryLogger.js',
    '../routes/notes.js',
    '../routes/customers.js',
    '../routes/investItems.js',
  ]) {
    delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
  }
  return {
    db: require('../database'),
    notesRouter: require('../routes/notes'),
    customersRouter: require('../routes/customers'),
    investItemsRouter: require('../routes/investItems'),
  };
}

async function startApp(routers) {
  const app = express();
  app.use(express.json());
  app.use('/api/notes', routers.notesRouter);
  app.use('/api/customers', routers.customersRouter);
  app.use('/api/invest-items', routers.investItemsRouter);
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}/api`,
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

test('quick note memory records the originating note id', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-note-source-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const routers = loadRouters(dbPath);
  const app = await startApp(routers);

  try {
    routers.db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-note', '验收测试-速记客户', 'gray', 'acceptance')").run();
    const created = await requestJson(`${app.baseUrl}/notes`, {
      method: 'POST',
      body: JSON.stringify({ customerId: 'cust-note', content: '验收测试-速记来源证据' }),
    });
    assert.equal(created.response.status, 201);

    const memory = routers.db.prepare(`
      SELECT source_table, source_id
      FROM ai_memories
      WHERE source_table = 'notes' AND content LIKE '验收测试-速记来源证据%'
      ORDER BY id DESC LIMIT 1
    `).get();
    assert.equal(memory.source_table, 'notes');
    assert.equal(memory.source_id, String(created.body.data.id));
  } finally {
    await app.close();
    routers.db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('archiving a customer also archives and hides linked investment items', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-customer-invest-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const routers = loadRouters(dbPath);
  const app = await startApp(routers);

  try {
    routers.db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-invest', '验收测试-投资客户', 'gray', 'acceptance')").run();
    const itemId = routers.db.prepare("INSERT INTO invest_items (key, name, customer_id) VALUES ('acceptance-invest', '验收测试-投资项', 'cust-invest')").run().lastInsertRowid;

    const archived = await requestJson(`${app.baseUrl}/customers/cust-invest`, { method: 'DELETE' });
    assert.equal(archived.response.status, 200);
    const row = routers.db.prepare('SELECT is_archived, archive_reason FROM invest_items WHERE id = ?').get(itemId);
    assert.equal(row.is_archived, 1);
    assert.ok(row.archive_reason);

    const listed = await requestJson(`${app.baseUrl}/invest-items`);
    assert.equal(listed.response.status, 200);
    assert.equal(listed.body.data.some((item) => item.id === itemId), false);
  } finally {
    await app.close();
    routers.db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
