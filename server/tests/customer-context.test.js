const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

function loadIsolatedContextBuilder(dbPath) {
  process.env.DB_PATH = dbPath;

  const modulesToReset = [
    '../config/index.js',
    '../database.js',
    '../db/migrate.js',
    '../services/memoryRouter.js',
    '../services/contextBuilder.js',
  ];

  for (const mod of modulesToReset) {
    const resolved = require.resolve(mod, { paths: [__dirname] });
    delete require.cache[resolved];
  }

  const db = require('../database');
  const { buildContextQuery, buildCustomerContext } = require('../services/contextBuilder');
  return { db, buildContextQuery, buildCustomerContext };
}

test('customer context reads opportunities instead of pipeline_stages', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-context-'));
  const dbPath = path.join(dir, 'crm.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, buildCustomerContext } = loadIsolatedContextBuilder(dbPath);

  try {
    db.prepare(`
      INSERT INTO customers (id, name, color, industry)
      VALUES (?, ?, 'green', 'automation')
    `).run('cust-ctx-1', 'Context Customer');

    db.prepare(`
      INSERT INTO opportunities (
        customer_id, name, stage, amount, pipe_stage, note,
        expected_close_date, status_description
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'cust-ctx-1',
      'Migration Deal',
      'proposal',
      '1200',
      4,
      'context test',
      '2026-08-01',
      'ready for review'
    );

    const legacyTable = db.prepare(`
      SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'pipeline_stages'
    `).get();
    assert.equal(legacyTable, undefined);

    const context = buildCustomerContext('cust-ctx-1');
    assert.ok(context);
    assert.equal(context.data.customer.id, 'cust-ctx-1');
    assert.equal(context.data.pipeline.active.length, 1);
    assert.equal(context.data.pipeline.active[0].name, 'Migration Deal');
    assert.equal(context.data.pipeline.active[0].pipeStage, 4);
  } finally {
    process.env.DB_PATH = previousDbPath;
    const modulesToReset = [
      '../config/index.js',
      '../database.js',
      '../db/migrate.js',
      '../services/contextBuilder.js',
    ];
    for (const mod of modulesToReset) {
      const resolved = require.resolve(mod, { paths: [__dirname] });
      delete require.cache[resolved];
    }
  }
});

test('AI context excludes low-confidence, wrong, and corrected memories by default', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-context-filter-'));
  const dbPath = path.join(dir, 'crm.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, buildContextQuery } = loadIsolatedContextBuilder(dbPath);

  try {
    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-filter', '验收测试-上下文客户', 'green', 'automation')").run();
    const insert = db.prepare(`
      INSERT INTO ai_memories (
        customer_id, memory_type, title, content, confidence,
        source_kind, review_status, is_archived
      ) VALUES (?, ?, ?, ?, ?, 'manual', ?, 0)
    `);
    insert.run('cust-filter', 'risk', '验收测试-正常L2', '验收测试-正常L2内容', 0.9, 'linked');
    insert.run('cust-filter', 'risk', '验收测试-低可信L2', '验收测试-低可信L2内容', 0.2, 'linked');
    insert.run('cust-filter', 'insight', '验收测试-正常L3', '验收测试-正常L3内容', 0.9, 'linked');
    insert.run('cust-filter', 'insight', '验收测试-错误L3', '验收测试-错误L3内容', 0.9, 'wrong');
    insert.run(null, 'strategy_plan', '验收测试-正常L4', '验收测试-正常L4内容', 0.9, 'linked');
    insert.run(null, 'strategy_plan', '验收测试-已纠正L4', '验收测试-已纠正L4内容', 0.9, 'corrected');

    const context = buildContextQuery({ customerId: 'cust-filter', query: '风险策略学习', topK: 100 });
    const titles = [
      ...context.memories.map((memory) => memory.title),
      ...context.insights.map((memory) => memory.title),
      ...context.strategy.map((memory) => memory.title),
    ];
    assert.ok(titles.includes('验收测试-正常L2'));
    assert.ok(titles.includes('验收测试-正常L3'));
    assert.ok(titles.includes('验收测试-正常L4'));
    assert.ok(!titles.includes('验收测试-低可信L2'));
    assert.ok(!titles.includes('验收测试-错误L3'));
    assert.ok(!titles.includes('验收测试-已纠正L4'));
  } finally {
    db.close();
    process.env.DB_PATH = previousDbPath;
  }
});

test('AI context excludes memories whose customer and source opportunity are archived', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-context-archive-boundary-'));
  const dbPath = path.join(dir, 'crm.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, buildContextQuery } = loadIsolatedContextBuilder(dbPath);

  try {
    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-archived-context', '验收测试-归档上下文客户', 'green', 'automation')").run();
    const opportunityId = db.prepare(`
      INSERT INTO opportunities (customer_id, name, pipe_stage, is_archived)
      VALUES ('cust-archived-context', '验收测试-归档上下文商机', 3, 0)
    `).lastInsertRowid;
    db.prepare(`
      INSERT INTO ai_memories (
        customer_id, memory_type, title, content, confidence,
        source_kind, source_table, source_id, review_status, is_archived
      ) VALUES ('cust-archived-context', 'project', '验收测试-归档派生记忆', '验收测试-归档派生内容', 1, 'auto', 'opportunities', ?, 'linked', 0)
    `).run(String(opportunityId));

    db.prepare("UPDATE customers SET is_archived = 1 WHERE id = 'cust-archived-context'").run();
    db.prepare('UPDATE opportunities SET is_archived = 1 WHERE id = ?').run(opportunityId);

    const context = buildContextQuery({ query: '验收测试-归档上下文客户', topK: 100 });
    const returned = [
      ...context.memories,
      ...context.insights,
      ...context.strategy,
    ];

    assert.equal(context.meta.customerId, null);
    assert.equal(returned.some((memory) => memory.title === '验收测试-归档派生记忆'), false);
  } finally {
    db.close();
    process.env.DB_PATH = previousDbPath;
  }
});
