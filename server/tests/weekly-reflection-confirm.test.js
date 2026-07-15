const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');

function loadAiRouter(dbPath) {
  process.env.DB_PATH = dbPath;
  for (const modulePath of [
    '../config/index.js',
    '../database.js',
    '../db/migrate.js',
    '../services/ai/aiProvider.js',
    '../services/ai/openaiProvider.js',
    '../services/ai/disabledProvider.js',
    '../services/ai/weeklyReflectionService.js',
    '../routes/ai.js',
  ]) {
    delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
  }
  const db = require('../database');
  const reflectionService = require('../services/ai/weeklyReflectionService');
  const router = require('../routes/ai');
  return { db, reflectionService, router };
}

function setAiConfig(db) {
  const upsert = db.prepare(`
    INSERT INTO ai_system_state (key, value, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `);
  upsert.run('ai_apiKey', 'sk-验收测试-weekly-reflection');
  upsert.run('ai_baseUrl', 'https://example.invalid/v1');
  upsert.run('ai_model', '验收测试-model');
}

async function startAiApp(router) {
  const app = express();
  app.use(express.json());
  app.use('/api/ai', router);
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}/api/ai`,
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

test('weekly reflection requires confirmation before writing memories and confirm is idempotent', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-weekly-confirm-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, reflectionService, router } = loadAiRouter(dbPath);
  const app = await startAiApp(router);

  try {
    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-confirm', '验收测试-确认客户', 'gray', 'acceptance')").run();
    const weekId = '验收测试-2099-W02';
    db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)').run(weekId, '验收测试确认周报');
    reflectionService.concludeReflection = async () => ({
      salesEntries: [
        { customerName: '验收测试-确认客户', content: '验收测试-客户本周完成方案评审' },
        { customerName: '验收测试-待创建客户', content: '验收测试-新客户首次沟通' },
      ],
      insights: ['验收测试-我需要更早确认采购窗口'],
      feeling: '验收测试-有进展但节奏偏慢',
      summary: '验收测试-本周总结',
      nextWeekSuggestions: ['验收测试-下周行动'],
      newCustomers: [{ name: '验收测试-待创建客户', industry: '', revenue: '', comp: '', risk: '', context: '验收测试-首次沟通' }],
      fullReportText: '本周重点与结果\n验收测试完整周报',
    });

    const before = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
    const concluded = await requestJson(`${app.baseUrl}/weekly-reflection/conclude`, {
      method: 'POST',
      body: JSON.stringify({ weekId, conversation: [] }),
    });
    assert.equal(concluded.response.status, 200);
    assert.equal(concluded.body.data.status, 'pending');
    assert.ok(concluded.body.data.draftId);
    assert.match(concluded.body.data.fullReportText, /本周重点与结果/);
    const draft = db.prepare('SELECT draft_json FROM weekly_reflection_drafts WHERE id = ?').get(concluded.body.data.draftId);
    assert.equal(JSON.parse(draft.draft_json).fullReportText, '本周重点与结果\n验收测试完整周报');
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count, before);

    const confirmed = await requestJson(`${app.baseUrl}/weekly-reflection/confirm`, {
      method: 'POST',
      body: JSON.stringify({ draftId: concluded.body.data.draftId }),
    });
    assert.equal(confirmed.response.status, 200);
    assert.equal(confirmed.body.data.status, 'confirmed');
    const confirmedDraft = db.prepare('SELECT confirmed_json FROM weekly_reflection_drafts WHERE id = ?').get(concluded.body.data.draftId);
    assert.equal(JSON.parse(confirmedDraft.confirmed_json).fullReportText, '本周重点与结果\n验收测试完整周报');
    assert.equal(confirmed.body.data.writeSteps.filter((step) => step.status === 'done').length, 2);
    assert.equal(confirmed.body.data.writeSteps.filter((step) => step.status === 'needs_customer').length, 1);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count, before + 2);

    const written = db.prepare(`
      SELECT customer_id, memory_type, source_kind, source_table, source_id, metadata_json
      FROM ai_memories
      WHERE source_kind = 'system_reflection_confirmed' AND source_id = ?
      ORDER BY id
    `).all(weekId);
    assert.deepEqual(written.map((row) => [row.customer_id, row.memory_type]), [
      ['cust-confirm', 'weekly'],
      [null, 'insight'],
    ]);
    assert.ok(written.every((row) => row.source_table === 'weekly_reports'));
    assert.ok(written.every((row) => row.metadata_json.includes(String(concluded.body.data.draftId))));

    const confirmedAgain = await requestJson(`${app.baseUrl}/weekly-reflection/confirm`, {
      method: 'POST',
      body: JSON.stringify({ draftId: concluded.body.data.draftId }),
    });
    assert.equal(confirmedAgain.response.status, 200);
    assert.equal(confirmedAgain.body.data.status, 'confirmed');
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count, before + 2);

    const readback = await requestJson(`${app.baseUrl}/weekly-reflection/confirmed?weekId=${encodeURIComponent(weekId)}`);
    assert.equal(readback.response.status, 200);
    assert.equal(readback.body.data.fullReportText, '本周重点与结果\n验收测试完整周报');
  } finally {
    await app.close();
    db.close();
    process.env.DB_PATH = previousDbPath;
  }
});

test('weekly reflection builds a deterministic complete report when AI omits it', () => {
  const { buildCompleteReport } = require('../services/ai/weeklyReflectionService');
  const result = buildCompleteReport({
    summary: '本周完成客户方案评审。',
    insights: ['采购窗口决定推进节奏。'],
    nextWeekSuggestions: ['周三前确认采购窗口。'],
  }, {
    focuses: ['推进A客户方案'],
    weeklySources: [{ customerName: 'A客户', content: '完成方案评审' }],
  });

  assert.match(result.fullReportText, /本周重点与结果/);
  assert.match(result.fullReportText, /本周完成客户方案评审/);
  assert.notEqual(result.fullReportText, '');
  assert.deepEqual(result.insights, ['采购窗口决定推进节奏。']);
  assert.deepEqual(result.nextWeekSuggestions, ['周三前确认采购窗口。']);
});

test('weekly reflection AI-disabled failure leaves drafts and memories unchanged', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-weekly-disabled-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, router } = loadAiRouter(dbPath);
  const app = await startAiApp(router);

  try {
    const weekId = '验收测试-2099-W03';
    db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)').run(weekId, '验收测试禁用AI周报');
    const beforeMemories = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
    const beforeDrafts = db.prepare('SELECT COUNT(*) AS count FROM weekly_reflection_drafts').get().count;

    const concluded = await requestJson(`${app.baseUrl}/weekly-reflection/conclude`, {
      method: 'POST',
      body: JSON.stringify({ weekId, conversation: [] }),
    });
    assert.equal(concluded.response.status, 500);
    assert.match(concluded.body.error, /API Key/);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count, beforeMemories);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM weekly_reflection_drafts').get().count, beforeDrafts);
  } finally {
    await app.close();
    db.close();
    process.env.DB_PATH = previousDbPath;
  }
});

test('weekly reflection confirmation does not write sales memory to an archived customer', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-weekly-archived-customer-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, reflectionService, router } = loadAiRouter(dbPath);
  const app = await startAiApp(router);

  try {
    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-archived', '验收测试-归档客户', 'gray', 'acceptance')").run();
    const weekId = '验收测试-2099-W04';
    db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)').run(weekId, '验收测试归档客户周报');
    reflectionService.concludeReflection = async () => ({
      salesEntries: [{ customerName: '验收测试-归档客户', content: '验收测试-归档前形成的周报草稿' }],
      insights: [],
      newCustomers: [],
    });

    const concluded = await requestJson(`${app.baseUrl}/weekly-reflection/conclude`, {
      method: 'POST',
      body: JSON.stringify({ weekId, conversation: [] }),
    });
    assert.equal(concluded.response.status, 200);

    db.prepare("UPDATE customers SET is_archived = 1, archived_at = datetime('now') WHERE id = 'cust-archived'").run();
    const confirmed = await requestJson(`${app.baseUrl}/weekly-reflection/confirm`, {
      method: 'POST',
      body: JSON.stringify({ draftId: concluded.body.data.draftId }),
    });

    assert.equal(confirmed.response.status, 200);
    assert.equal(confirmed.body.data.salesWritten.length, 0);
    assert.equal(confirmed.body.data.writeSteps.filter((step) => step.status === 'needs_customer').length, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM ai_memories WHERE customer_id = 'cust-archived' AND source_kind = 'system_reflection_confirmed'").get().count, 0);
  } finally {
    await app.close();
    db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('weekly reflection preserves AI supplied full report text', () => {
  const { buildCompleteReport } = require('../services/ai/weeklyReflectionService');
  const result = buildCompleteReport({
    summary: '验收测试-本周总结',
    insights: ['验收测试-洞察'],
    nextWeekSuggestions: ['验收测试-下周建议'],
    fullReportText: '验收测试-AI完整周报原文',
  }, {
    focuses: ['验收测试-重点'],
    weeklySources: [{ customerName: '验收测试-客户', content: '验收测试-素材' }],
  });

  assert.equal(result.fullReportText, '验收测试-AI完整周报原文');
});

test('weekly reflection conclusion preserves provider full report text', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-weekly-provider-full-report-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, reflectionService } = loadAiRouter(dbPath);
  const OpenAIProvider = require('../services/ai/openaiProvider');
  const originalGenerate = OpenAIProvider.prototype.generate;

  try {
    setAiConfig(db);
    const weekId = '2099-W05';
    db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)').run(weekId, '验收测试 Provider 周报');
    OpenAIProvider.prototype.generate = async () => ({
      content: JSON.stringify({
        salesEntries: [],
        insights: ['验收测试-洞察'],
        feeling: '验收测试-感受',
        summary: '验收测试-总结',
        nextWeekSuggestions: ['验收测试-建议'],
        newCustomers: [],
        fullReportText: '验收测试-Provider完整周报原文',
      }),
    });

    const result = await reflectionService.concludeReflection(weekId, []);
    assert.equal(result.fullReportText, '验收测试-Provider完整周报原文');
  } finally {
    OpenAIProvider.prototype.generate = originalGenerate;
    db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
