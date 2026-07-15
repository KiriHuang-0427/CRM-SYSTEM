const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');

const isolatedModules = [
  '../config/index.js',
  '../database.js',
  '../db/migrate.js',
  '../services/memoryService.js',
  '../services/customerBattleMemoryPreview.js',
  '../services/customerBattleRoomService.js',
  '../routes/customers.js',
];

function resetModules() {
  for (const modulePath of isolatedModules) {
    try {
      delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
    } catch {
      // The RED run starts before the preview service exists.
    }
  }
}

function loadCustomerModules(dbPath) {
  process.env.DB_PATH = dbPath;
  resetModules();
  return {
    db: require('../database'),
    router: require('../routes/customers'),
  };
}

async function startCustomerApp(router) {
  const app = express();
  app.use(express.json());
  app.use('/api/customers', router);
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}/api/customers`,
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
  };
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const text = await response.text();
  return {
    response,
    body: response.headers.get('content-type')?.includes('application/json') && text ? JSON.parse(text) : {},
  };
}

test('battle memory preview is read-only, exact, stale-guarded, and idempotent', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-battle-memory-preview-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, router } = loadCustomerModules(dbPath);
  const app = await startCustomerApp(router);

  try {
    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-preview', '验收测试-客户', 'gray', 'acceptance')").run();
    const noteId = db.prepare(`
      INSERT INTO customer_battle_notes (
        customer_id, note_type, raw_content, structured_summary, ai_draft, updated_at
      ) VALUES ('cust-preview', 'status', '验收测试-原始作战事实', '验收测试-结构化内容', '验收测试-AI 草稿', '2026-07-16T10:00:00.000Z')
    `).run().lastInsertRowid;
    const beforePreviewMemoryCount = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;

    const preview = await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/memory-preview`);
    const afterPreviewMemoryCount = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
    assert.equal(preview.response.status, 200);
    assert.equal(afterPreviewMemoryCount, beforePreviewMemoryCount);
    assert.deepEqual(preview.body.candidates[0], {
      domain: 'customer',
      layer: 'L2',
      memoryType: 'meeting',
      title: '验收测试-客户｜作战记录',
      content: '验收测试-原始作战事实',
      customerId: 'cust-preview',
      sourceKind: 'battle_note_confirmed',
      sourceTable: 'customer_battle_notes',
      sourceId: String(noteId),
    });

    const previewWithoutAiDraft = await requestJson(
      `${app.baseUrl}/cust-preview/battle-notes/${noteId}/memory-preview?includeAiDraft=false`,
    );
    assert.equal(previewWithoutAiDraft.response.status, 200);
    assert.notEqual(previewWithoutAiDraft.body.version, preview.body.version);
    const memoryCountBeforeOptionMismatch = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
    const optionMismatchConfirm = await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ includeAiDraft: true, expectedVersion: previewWithoutAiDraft.body.version }),
    });
    assert.equal(optionMismatchConfirm.response.status, 409);
    assert.equal(
      db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count,
      memoryCountBeforeOptionMismatch,
    );

    await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/ai-draft`, {
      method: 'PATCH',
      body: JSON.stringify({ aiDraft: '验收测试-更新后的 AI 草稿' }),
    });
    const memoryCountBeforeStale = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
    const staleConfirm = await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ includeAiDraft: true, expectedVersion: preview.body.version }),
    });
    const memoryCountAfterStale = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
    assert.equal(staleConfirm.response.status, 409);
    assert.equal(memoryCountAfterStale, memoryCountBeforeStale);

    const freshPreview = await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/memory-preview`);
    assert.equal(freshPreview.response.status, 200);
    const confirmed = await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ includeAiDraft: true, expectedVersion: freshPreview.body.version }),
    });
    assert.equal(confirmed.response.status, 200);
    assert.equal(confirmed.body.confirmedMemoryIds.length, freshPreview.body.candidates.length);

    const confirmedRows = db.prepare(`
      SELECT memory_type, title, content, customer_id, source_kind, source_table, source_id
      FROM ai_memories WHERE source_table = 'customer_battle_notes' AND source_id = ?
      ORDER BY id ASC
    `).all(String(noteId));
    assert.deepEqual(confirmedRows, freshPreview.body.candidates.map((candidate) => ({
      memory_type: candidate.memoryType,
      title: candidate.title,
      content: candidate.content,
      customer_id: candidate.customerId,
      source_kind: candidate.sourceKind,
      source_table: candidate.sourceTable,
      source_id: candidate.sourceId,
    })));

    const repeatedConfirm = await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ includeAiDraft: true, expectedVersion: freshPreview.body.version }),
    });
    assert.equal(repeatedConfirm.response.status, 200);
    assert.equal(
      db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count,
      beforePreviewMemoryCount + freshPreview.body.candidates.length,
    );
  } finally {
    await app.close();
    db.close();
    if (previousDbPath === undefined) delete process.env.DB_PATH;
    else process.env.DB_PATH = previousDbPath;
    resetModules();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('battle memory confirmation rejects a preview after the customer name changes', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-battle-memory-customer-name-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, router } = loadCustomerModules(dbPath);
  const app = await startCustomerApp(router);

  try {
    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-name', '验收测试-预览名称', 'gray', 'acceptance')").run();
    const noteId = db.prepare(`
      INSERT INTO customer_battle_notes (customer_id, note_type, raw_content, updated_at)
      VALUES ('cust-name', 'status', '验收测试-客户名称版本回归', '2026-07-16T10:00:00.000Z')
    `).run().lastInsertRowid;
    const preview = await requestJson(`${app.baseUrl}/cust-name/battle-notes/${noteId}/memory-preview`);
    assert.equal(preview.response.status, 200);

    db.prepare("UPDATE customers SET name = '验收测试-重命名客户' WHERE id = 'cust-name'").run();
    const memoryCountBeforeStale = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
    const staleConfirm = await requestJson(`${app.baseUrl}/cust-name/battle-notes/${noteId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ includeAiDraft: true, expectedVersion: preview.body.version }),
    });

    assert.equal(staleConfirm.response.status, 409);
    assert.equal(
      db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count,
      memoryCountBeforeStale,
    );
  } finally {
    await app.close();
    db.close();
    if (previousDbPath === undefined) delete process.env.DB_PATH;
    else process.env.DB_PATH = previousDbPath;
    resetModules();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('battle memory confirmation rejects a preview after structured summary or timestamp changes', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-battle-memory-version-inputs-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, router } = loadCustomerModules(dbPath);
  const app = await startCustomerApp(router);

  try {
    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-version', '验收测试-版本客户', 'gray', 'acceptance')").run();
    const noteId = db.prepare(`
      INSERT INTO customer_battle_notes (
        customer_id, note_type, raw_content, structured_summary, ai_draft, updated_at
      ) VALUES ('cust-version', 'status', '验收测试-版本原始事实', '验收测试-版本结构化一', '', '2026-07-16T10:00:00.000Z')
    `).run().lastInsertRowid;

    const structuredPreview = await requestJson(`${app.baseUrl}/cust-version/battle-notes/${noteId}/memory-preview`);
    assert.equal(structuredPreview.response.status, 200);
    db.prepare(`
      UPDATE customer_battle_notes
      SET structured_summary = '验收测试-版本结构化二'
      WHERE id = ?
    `).run(noteId);
    const memoryCountBeforeStructuredStale = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
    const structuredStale = await requestJson(`${app.baseUrl}/cust-version/battle-notes/${noteId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ includeAiDraft: true, expectedVersion: structuredPreview.body.version }),
    });
    assert.equal(structuredStale.response.status, 409);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count, memoryCountBeforeStructuredStale);

    const timestampPreview = await requestJson(`${app.baseUrl}/cust-version/battle-notes/${noteId}/memory-preview`);
    assert.equal(timestampPreview.response.status, 200);
    db.prepare(`
      UPDATE customer_battle_notes
      SET updated_at = '2026-07-16T11:00:00.000Z'
      WHERE id = ?
    `).run(noteId);
    const memoryCountBeforeTimestampStale = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
    const timestampStale = await requestJson(`${app.baseUrl}/cust-version/battle-notes/${noteId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ includeAiDraft: true, expectedVersion: timestampPreview.body.version }),
    });
    assert.equal(timestampStale.response.status, 409);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count, memoryCountBeforeTimestampStale);
  } finally {
    await app.close();
    db.close();
    if (previousDbPath === undefined) delete process.env.DB_PATH;
    else process.env.DB_PATH = previousDbPath;
    resetModules();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
