const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');

function loadMemoryModules(dbPath) {
  process.env.DB_PATH = dbPath;
  for (const modulePath of [
    '../config/index.js',
    '../database.js',
    '../db/migrate.js',
    '../services/ai/memoryAudit.js',
    '../services/memoryService.js',
    '../services/memoryLogger.js',
    '../routes/memories.js',
  ]) {
    delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
  }
  const db = require('../database');
  const memoryAudit = require('../services/ai/memoryAudit');
  const memoryService = require('../services/memoryService');
  const memoryLogger = require('../services/memoryLogger');
  const router = require('../routes/memories');
  return { db, memoryAudit, memoryService, memoryLogger, router };
}

async function startMemoryApp(router) {
  const app = express();
  app.use(express.json());
  app.use('/api/memories', router);
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}/api/memories`,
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

test('memory audit exposes health deltas and queue kinds with a 400 whitelist boundary', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-audit-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, memoryAudit, memoryService, router } = loadMemoryModules(dbPath);
  const app = await startMemoryApp(router);

  try {
    const baseline = memoryAudit.audit();
    const insert = db.prepare(`
      INSERT INTO ai_memories (
        customer_id, memory_type, title, content, confidence,
        source_kind, source_table, source_id, source_file, review_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const unlinked = insert.run(null, 'risk', '验收测试-审计-未关联客户', '验收测试-审计-未关联客户内容', 1, 'manual', null, null, null, 'linked').lastInsertRowid;
    const lowConfidence = insert.run(null, 'insight', '验收测试-审计-低可信', '验收测试-审计-低可信内容', 0.2, 'manual', null, null, null, 'linked').lastInsertRowid;
    const invalidType = insert.run(null, 'legacy_invalid', '验收测试-审计-非法类型', '验收测试-审计-非法类型内容', 1, 'manual', null, null, null, 'linked').lastInsertRowid;
    const pending = insert.run(null, 'learning', '验收测试-审计-待审核', '验收测试-审计-待审核内容', 1, 'manual', null, null, null, 'pending').lastInsertRowid;
    const missingSource = insert.run(null, 'decision', '验收测试-审计-缺来源', '验收测试-审计-缺来源内容', 1, null, null, null, null, 'linked').lastInsertRowid;

    const audited = memoryAudit.audit();
    assert.equal(audited.unlinkedCustomerMemories, baseline.unlinkedCustomerMemories + 1);
    assert.equal(audited.lowConfidence, baseline.lowConfidence + 1);
    assert.equal(audited.invalidTypes, baseline.invalidTypes + 1);
    assert.equal(audited.pendingReview, baseline.pendingReview + 1);
    assert.equal(audited.missingSourceEvidence, baseline.missingSourceEvidence + 1);

    const expectations = {
      unlinked_customer: Number(unlinked),
      low_confidence: Number(lowConfidence),
      invalid_type: Number(invalidType),
      pending_review: Number(pending),
      missing_source: Number(missingSource),
    };
    for (const [kind, id] of Object.entries(expectations)) {
      const queue = memoryService.getMemoryAuditQueue({ kind, keyword: '验收测试-审计', limit: 20 });
      assert.deepEqual(queue.data.map((memory) => memory.id), [id]);

      const response = await requestJson(`${app.baseUrl}/audit-queue?kind=${kind}&keyword=${encodeURIComponent('验收测试-审计')}`);
      assert.equal(response.response.status, 200);
      assert.deepEqual(response.body.data.map((memory) => memory.id), [id]);
    }

    assert.throws(
      () => memoryService.getMemoryAuditQueue({ kind: 'unsupported' }),
      /Invalid memory audit queue kind/,
    );
    const invalid = await requestJson(`${app.baseUrl}/audit-queue?kind=unsupported`);
    assert.equal(invalid.response.status, 400);
  } finally {
    await app.close();
    db.close();
    process.env.DB_PATH = previousDbPath;
  }
});

test('memory audit reports seven-day AI feedback adoption metrics', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-feedback-audit-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, memoryAudit } = loadMemoryModules(dbPath);

  try {
    const insert = db.prepare(`
      INSERT INTO ai_memories (
        memory_type, title, content, importance, source_kind, created_at, is_archived
      ) VALUES (?, ?, ?, ?, ?, datetime('now', ?), ?)
    `);
    insert.run('coach', '验收测试-feedback-accepted-coach', '验收测试-feedback-accepted-coach-content', 5, 'system_feedback', '-1 day', 0);
    insert.run('insight', '验收测试-feedback-accepted-insight', '验收测试-feedback-accepted-insight-content', 4, 'system_feedback', '-2 days', 0);
    insert.run('coach', '验收测试-feedback-rejected-coach', '验收测试-feedback-rejected-coach-content', 2, 'system_feedback', '-3 days', 0);
    insert.run('coach', '验收测试-feedback-archived', '验收测试-feedback-archived-content', 5, 'system_feedback', '-1 day', 1);
    insert.run('coach', '验收测试-feedback-stale', '验收测试-feedback-stale-content', 5, 'system_feedback', '-8 days', 0);
    insert.run('learning', '验收测试-feedback-unrelated-type', '验收测试-feedback-unrelated-type-content', 5, 'system_feedback', '-1 day', 0);
    insert.run('coach', '验收测试-feedback-unrelated-source', '验收测试-feedback-unrelated-source-content', 5, 'manual', '-1 day', 0);

    assert.deepEqual(memoryAudit.audit().feedback, {
      total: 3,
      accepted: 2,
      rejected: 1,
      positive: 2,
      negative: 1,
      adoptionRate: 67,
      windowDays: 7,
    });
  } finally {
    db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('memory audit returns null adoption rate when there is no recent AI feedback', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-feedback-empty-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, memoryAudit } = loadMemoryModules(dbPath);

  try {
    db.prepare(`
      INSERT INTO ai_memories (
        memory_type, title, content, importance, source_kind, created_at, is_archived
      ) VALUES ('coach', '验收测试-feedback-old', '验收测试-feedback-old-content', 5, 'system_feedback', datetime('now', '-8 days'), 0)
    `).run();

    assert.equal(memoryAudit.audit().feedback.total, 0);
    assert.equal(memoryAudit.audit().feedback.adoptionRate, null);
  } finally {
    db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('memory correction archives the original and creates an auditable linked replacement', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-correct-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, memoryService, router } = loadMemoryModules(dbPath);
  const app = await startMemoryApp(router);

  try {
    const original = memoryService.createMemory({
      memory_type: 'insight',
      title: '验收测试-纠错原记忆',
      content: '验收测试-错误内容',
      confidence: 0.4,
      source_kind: 'manual',
    });

    const corrected = await requestJson(`${app.baseUrl}/${original.id}/correct`, {
      method: 'POST',
      body: JSON.stringify({
        memoryType: 'learning',
        title: '验收测试-纠错修正版',
        content: '验收测试-正确内容',
        reason: '验收测试-事实修正',
      }),
    });
    assert.equal(corrected.response.status, 201);
    const replacement = corrected.body.data.correctedMemory;
    assert.equal(replacement.memoryType, 'learning');
    assert.equal(replacement.sourceKind, 'correction');
    assert.equal(replacement.sourceTable, 'ai_memories');
    assert.equal(replacement.sourceId, String(original.id));

    const archivedOriginal = db.prepare('SELECT is_archived, review_status, review_note FROM ai_memories WHERE id = ?').get(original.id);
    assert.equal(archivedOriginal.is_archived, 1);
    assert.equal(archivedOriginal.review_status, 'corrected');
    assert.match(archivedOriginal.review_note, /事实修正/);

    const links = db.prepare(`
      SELECT memory_id, entity_type, entity_id, relation_type
      FROM ai_memory_links
      WHERE memory_id IN (?, ?)
      ORDER BY memory_id, relation_type
    `).all(original.id, replacement.id);
    assert.deepEqual(links.map((link) => [link.memory_id, link.entity_type, link.entity_id, link.relation_type]), [
      [original.id, 'memory', String(replacement.id), 'corrected_by'],
      [replacement.id, 'memory', String(original.id), 'corrects'],
    ]);

    const duplicate = await requestJson(`${app.baseUrl}/${original.id}/correct`, {
      method: 'POST',
      body: JSON.stringify({ memoryType: 'learning', content: '验收测试-重复纠错' }),
    });
    assert.equal(duplicate.response.status, 409);

    const invalidOriginal = memoryService.createMemory({
      memory_type: 'insight',
      title: '验收测试-非法纠错原记忆',
      content: '验收测试-非法纠错内容',
      source_kind: 'manual',
    });
    const invalid = await requestJson(`${app.baseUrl}/${invalidOriginal.id}/correct`, {
      method: 'POST',
      body: JSON.stringify({
        memoryType: 'legacy_invalid',
        content: '验收测试-非法类型',
        reason: '验收测试-非法类型校验',
      }),
    });
    assert.equal(invalid.response.status, 400);
    assert.match(invalid.body.error, /Invalid memory_type/);
    assert.equal(db.prepare('SELECT is_archived FROM ai_memories WHERE id = ?').get(invalidOriginal.id).is_archived, 0);
  } finally {
    await app.close();
    db.close();
    process.env.DB_PATH = previousDbPath;
  }
});

test('memory routes accept the public camelCase contract and archive with review metadata', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-routes-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, router } = loadMemoryModules(dbPath);
  const app = await startMemoryApp(router);

  try {
    const created = await requestJson(app.baseUrl, {
      method: 'POST',
      body: JSON.stringify({
        memoryType: 'learning',
        title: '验收测试-通用记忆创建',
        content: '验收测试-通用记忆内容',
        sourceKind: 'manual',
      }),
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.body.data.memoryType, 'learning');
    assert.equal(created.body.data.sourceKind, 'manual');

    const archived = await requestJson(`${app.baseUrl}/${created.body.data.id}`, {
      method: 'DELETE',
    });
    assert.equal(archived.response.status, 200);

    const row = db.prepare(`
      SELECT is_archived, review_status, review_note, reviewed_at
      FROM ai_memories WHERE id = ?
    `).get(created.body.data.id);
    assert.equal(row.is_archived, 1);
    assert.equal(row.review_status, 'archived');
    assert.match(row.review_note, /archive/i);
    assert.ok(row.reviewed_at);
  } finally {
    await app.close();
    db.close();
    process.env.DB_PATH = previousDbPath;
  }
});

test('marking a memory as no-customer rejects already linked records', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-no-customer-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, memoryService, router } = loadMemoryModules(dbPath);
  const app = await startMemoryApp(router);

  try {
    const customerId = db.prepare('SELECT id FROM customers WHERE is_archived = 0 LIMIT 1').get().id;
    const linked = memoryService.createMemory({
      customer_id: customerId,
      memory_type: 'learning',
      title: 'Linked memory',
      content: 'Must keep its customer relationship',
      source_kind: 'manual',
    });

    const rejected = await requestJson(`${app.baseUrl}/${linked.id}/mark-unlinked-reviewed`, {
      method: 'PUT',
      body: JSON.stringify({ reason: 'No customer needed' }),
    });
    assert.equal(rejected.response.status, 409);
    assert.match(rejected.body.error, /already linked/i);
    const linkedRow = db.prepare('SELECT customer_id, review_status FROM ai_memories WHERE id = ?').get(linked.id);
    assert.equal(linkedRow.customer_id, customerId);
    assert.notEqual(linkedRow.review_status, 'no_customer');

    const unlinked = memoryService.createMemory({
      memory_type: 'learning',
      title: 'Unlinked memory',
      content: 'May be marked as global',
      source_kind: 'manual',
    });
    const accepted = await requestJson(`${app.baseUrl}/${unlinked.id}/mark-unlinked-reviewed`, {
      method: 'PUT',
      body: JSON.stringify({ reason: 'Global learning' }),
    });
    assert.equal(accepted.response.status, 200);
    assert.equal(accepted.body.data.reviewStatus, 'no_customer');
    assert.equal(accepted.body.data.customerId, null);
  } finally {
    await app.close();
    db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('automatic memories without a record anchor enter the missing-source audit queue', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-source-audit-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, memoryAudit, memoryService } = loadMemoryModules(dbPath);

  try {
    const baseline = memoryAudit.audit().missingSourceEvidence;
    const id = db.prepare(`
      INSERT INTO ai_memories (
        memory_type, title, content, confidence,
        source_kind, source_table, source_id, review_status
      ) VALUES ('project', ?, ?, 1, 'auto', 'opportunities', NULL, 'linked')
    `).run('验收测试-自动缺来源', '验收测试-自动缺来源内容').lastInsertRowid;

    assert.equal(memoryAudit.audit().missingSourceEvidence, baseline + 1);
    const queue = memoryService.getMemoryAuditQueue({
      kind: 'missing_source',
      keyword: '验收测试-自动缺来源',
    });
    assert.deepEqual(queue.data.map((memory) => memory.id), [Number(id)]);
  } finally {
    db.close();
    process.env.DB_PATH = previousDbPath;
  }
});

test('opportunity memory logs keep the originating opportunity id', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-logger-source-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, memoryLogger } = loadMemoryModules(dbPath);

  try {
    const customer = db.prepare('SELECT id, name FROM customers WHERE is_archived = 0 LIMIT 1').get();
    memoryLogger.pipeline(
      'create',
      customer.id,
      customer.name,
      '验收测试-来源商机',
      '',
      4242,
    );
    const memory = db.prepare(`
      SELECT source_table, source_id
      FROM ai_memories
      WHERE title = '新建商机'
      ORDER BY id DESC LIMIT 1
    `).get();
    assert.equal(memory.source_table, 'opportunities');
    assert.equal(memory.source_id, '4242');
  } finally {
    db.close();
    process.env.DB_PATH = previousDbPath;
  }
});

test('contact memory logs keep the customer, contact name, and originating contact id', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-logger-contact-source-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, memoryLogger } = loadMemoryModules(dbPath);

  try {
    const customer = db.prepare('SELECT id, name FROM customers WHERE is_archived = 0 LIMIT 1').get();
    memoryLogger.contact('add', customer.id, customer.name, '验收测试-来源联系人', 4243);

    const memory = db.prepare(`
      SELECT content, source_table, source_id
      FROM ai_memories
      WHERE title = '添加联系人'
      ORDER BY id DESC LIMIT 1
    `).get();
    assert.match(memory.content, new RegExp(customer.name));
    assert.match(memory.content, /验收测试-来源联系人/);
    assert.equal(memory.source_table, 'contacts');
    assert.equal(memory.source_id, '4243');
  } finally {
    db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('no-customer review decisions leave the audit trail but exit the unlinked queue', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-memory-no-customer-queue-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, memoryAudit, memoryService } = loadMemoryModules(dbPath);

  try {
    const memory = memoryService.createMemory({
      memory_type: 'learning',
      title: '验收测试-无需客户队列',
      content: '验收测试-无需客户内容',
      source_kind: 'manual',
    });
    const baseline = memoryAudit.audit().unlinkedCustomerMemories;
    memoryService.markUnlinkedReviewed(memory.id, '全局学习，不归属客户');

    const queue = memoryService.getMemoryAuditQueue({
      kind: 'unlinked_customer',
      keyword: '验收测试-无需客户队列',
    });
    const unlinked = memoryService.getUnlinkedMemories({ keyword: '验收测试-无需客户队列' });
    const row = db.prepare('SELECT review_status, review_note FROM ai_memories WHERE id = ?').get(memory.id);

    assert.deepEqual(queue.data, []);
    assert.deepEqual(unlinked.data, []);
    assert.equal(row.review_status, 'no_customer');
    assert.equal(row.review_note, '全局学习，不归属客户');
    assert.equal(memoryAudit.audit().unlinkedCustomerMemories, baseline);
  } finally {
    db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
