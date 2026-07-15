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
    '../services/memoryService.js',
    '../routes/memories.js',
    '../routes/ai.js',
  ]) {
    delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
  }
  return {
    db: require('../database'),
    memoriesRouter: require('../routes/memories'),
    aiRouter: require('../routes/ai'),
  };
}

async function startApp(memoriesRouter, aiRouter) {
  const app = express();
  app.use(express.json());
  app.use('/api/memories', memoriesRouter);
  app.use('/api/ai', aiRouter);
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

test('legacy AI memory routes delegate to the canonical memories service', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-compat-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, memoriesRouter, aiRouter } = loadRouters(dbPath);
  const app = await startApp(memoriesRouter, aiRouter);

  try {
    const created = await requestJson(`${app.baseUrl}/ai/memory`, {
      method: 'POST',
      body: JSON.stringify({
        memoryType: 'learning',
        title: 'Compatibility memory',
        content: 'Canonical service content',
        importance: 4,
      }),
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.body.data.memoryType, 'learning');
    const id = created.body.data.id;

    const canonical = await requestJson(`${app.baseUrl}/memories?keyword=Compatibility%20memory&domain=growth`);
    const legacy = await requestJson(`${app.baseUrl}/ai/memory-pool?limit=20&domain=growth`);
    assert.deepEqual(canonical.body.data.map((memory) => memory.id), [id]);
    assert.deepEqual(legacy.body.data, canonical.body.data);
    assert.equal(legacy.body.total, canonical.body.total);

    const archived = await requestJson(`${app.baseUrl}/ai/memory/${id}`, { method: 'DELETE' });
    assert.equal(archived.response.status, 200);
    assert.deepEqual(archived.body, { success: true, archived: 1, deleted: 0, failed: 0 });
    const archivedRow = db.prepare(`
      SELECT is_archived, review_status, review_note, reviewed_at
      FROM ai_memories WHERE id = ?
    `).get(id);
    assert.equal(archivedRow.is_archived, 1);
    assert.equal(archivedRow.review_status, 'archived');
    assert.ok(archivedRow.review_note);
    assert.ok(archivedRow.reviewed_at);

    const updatedArchived = await requestJson(`${app.baseUrl}/memories/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ title: 'Updated archived title', isArchived: false }),
    });
    assert.equal(updatedArchived.response.status, 400);
    const stillArchived = db.prepare(`
      SELECT title, is_archived, review_status, review_note, reviewed_at
      FROM ai_memories WHERE id = ?
    `).get(id);
    assert.equal(stillArchived.title, 'Compatibility memory');
    assert.equal(stillArchived.is_archived, 1);
    assert.equal(stillArchived.review_status, 'archived');
    assert.ok(stillArchived.review_note);
    assert.ok(stillArchived.reviewed_at);

    const first = db.prepare("INSERT INTO ai_memories (memory_type, title, content, source_kind) VALUES ('learning', 'Batch one', 'One', 'manual')").run().lastInsertRowid;
    const second = db.prepare("INSERT INTO ai_memories (memory_type, title, content, source_kind) VALUES ('learning', 'Batch two', 'Two', 'manual')").run().lastInsertRowid;
    const batch = await requestJson(`${app.baseUrl}/ai/memory-pool/batch`, {
      method: 'DELETE',
      body: JSON.stringify({ ids: [first, second, 999999] }),
    });
    assert.equal(batch.response.status, 200);
    assert.deepEqual(batch.body, { success: true, archived: 2, deleted: 0, failed: 1 });

    const canonicalOne = db.prepare("INSERT INTO ai_memories (memory_type, title, content, source_kind) VALUES ('learning', 'Canonical batch one', 'One', 'manual')").run().lastInsertRowid;
    const canonicalTwo = db.prepare("INSERT INTO ai_memories (memory_type, title, content, source_kind) VALUES ('learning', 'Canonical batch two', 'Two', 'manual')").run().lastInsertRowid;
    const canonicalBatch = await requestJson(`${app.baseUrl}/memories/batch`, {
      method: 'DELETE',
      body: JSON.stringify({ ids: [canonicalOne, canonicalTwo] }),
    });
    assert.equal(canonicalBatch.response.status, 200);
    assert.deepEqual(canonicalBatch.body, { success: true, archived: 2, deleted: 0, failed: 0 });
  } finally {
    await app.close();
    db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
