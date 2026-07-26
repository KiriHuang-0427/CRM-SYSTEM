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
  '../services/battleOverviewService.js',
  '../routes/dashboard.js',
];

function todayMinus(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

function resetModules() {
  for (const modulePath of isolatedModules) {
    try {
      delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
    } catch {
      // The RED run intentionally starts before the dashboard modules exist.
    }
  }
}

function loadDashboardModules(dbPath) {
  process.env.DB_PATH = dbPath;
  resetModules();
  return {
    db: require('../database'),
    service: require('../services/battleOverviewService'),
    router: require('../routes/dashboard'),
  };
}

async function startDashboardApp(router) {
  const app = express();
  app.use('/api/dashboard', router);
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}/api/dashboard`,
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
  };
}

function seedBattleData(db) {
  db.exec(`
    DELETE FROM opportunity_activities;
    DELETE FROM opportunities;
    DELETE FROM todos;
    DELETE FROM notes;
    DELETE FROM customer_battle_notes;
    DELETE FROM customers;
  `);
  const customers = [
    { id: 'cust-overdue', name: '验收测试-逾期待办客户', risk: '', last_visit: todayMinus(3), priority: 'normal' },
    { id: 'cust-risk', name: '验收测试-风险客户', risk: '验收测试-付款风险', last_visit: todayMinus(5), priority: 'normal' },
    { id: 'cust-cold', name: '验收测试-冷淡客户', risk: '', last_visit: todayMinus(45), priority: 'normal' },
    { id: 'cust-opp', name: '验收测试-商机动作客户', risk: '', last_visit: todayMinus(1), priority: 'normal' },
  ];

  const insertCustomer = db.prepare(`
    INSERT INTO customers (id, name, color, industry, risk, last_visit)
    VALUES (?, ?, 'gray', 'acceptance', ?, ?)
  `);
  for (const customer of customers) {
    insertCustomer.run(customer.id, customer.name, customer.risk, customer.last_visit);
  }
  db.prepare('UPDATE customers SET sales_cy_ytd = 7500 WHERE id = ?').run('cust-overdue');

  db.prepare(`
    INSERT INTO todos (text, customer_id, category, deadline, completed)
    VALUES ('验收测试-逾期回访', 'cust-overdue', 'customer_followup', ?, 0)
  `).run(todayMinus(1));
  db.prepare(`
    INSERT INTO todos (text, customer_id, category, deadline, completed)
    VALUES ('验收测试-内部事务', '', 'internal', ?, 0)
  `).run(todayMinus(1));
  db.prepare(`
    INSERT INTO notes (customer_id, content)
    VALUES (NULL, '验收测试-未关联速记')
  `).run();
  db.prepare(`
    INSERT INTO opportunities (customer_id, name, next_action, expected_close_date, lost, won, is_archived)
    VALUES ('cust-opp', '验收测试-报价商机', '验收测试-推进报价', ?, 0, 0, 0)
  `).run(todayMinus(-7));
}

test('battle overview ranks deterministic customer actions and preserves unlinked work', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-battle-overview-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const previousAiProvider = process.env.AI_PROVIDER;
  const modules = loadDashboardModules(dbPath);
  const app = await startDashboardApp(modules.router);

  try {
    process.env.AI_PROVIDER = 'disabled';
    seedBattleData(modules.db);

    const result = modules.service.getBattleOverview();

    assert.deepEqual(result.battleQueue.map(item => item.customerName), [
      '验收测试-逾期待办客户',
      '验收测试-风险客户',
      '验收测试-冷淡客户',
      '验收测试-商机动作客户',
    ]);
    assert.equal(result.battleQueue[0].signal, 'overdue_todo');
    assert.equal(result.battleQueue[0].nextAction, '验收测试-逾期回访');
    assert.equal(result.actionFallback.some(item => item.kind === 'todo' && item.category === 'internal'), true);
    assert.equal(result.actionFallback.some(item => item.kind === 'note' && !item.customerId), true);
    assert.equal(result.kpis.activeCustomers >= 4, true);
    assert.equal(result.kpis.activeOpportunities >= 1, true);
    assert.equal(result.kpis.fiscalYearProgress, 50);
    assert.equal(result.battleQueue.length > 0, true);

    const response = await fetch(`${app.baseUrl}/battle-overview`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.deepEqual(body.data.battleQueue.map(item => item.customerName), result.battleQueue.map(item => item.customerName));
  } finally {
    await app.close();
    modules.db.close();
    if (previousDbPath === undefined) delete process.env.DB_PATH;
    else process.env.DB_PATH = previousDbPath;
    if (previousAiProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = previousAiProvider;
    resetModules();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('battle overview includes active internal and personal-review todos without requiring a due date', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-battle-overview-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const modules = loadDashboardModules(dbPath);

  try {
    modules.db.exec('DELETE FROM todos; DELETE FROM notes;');
    modules.db.prepare(`
      INSERT INTO todos (text, customer_id, category, deadline, completed)
      VALUES ('验收测试-未排期内部事务', '', 'internal', '', 0)
    `).run();
    modules.db.prepare(`
      INSERT INTO todos (text, customer_id, category, deadline, completed)
      VALUES ('验收测试-未来个人复盘', '', 'personal_review', ?, 0)
    `).run(todayMinus(-1));
    modules.db.prepare(`
      INSERT INTO todos (text, customer_id, category, deadline, completed)
      VALUES ('验收测试-逾期内部事务', '', 'internal', ?, 0)
    `).run(todayMinus(1));

    const fallbackTodos = modules.service.getBattleOverview().actionFallback
      .filter((item) => item.kind === 'todo');

    assert.deepEqual(fallbackTodos.map((item) => item.text), [
      '验收测试-逾期内部事务',
      '验收测试-未来个人复盘',
      '验收测试-未排期内部事务',
    ]);
    assert.equal(fallbackTodos.find((item) => item.text === '验收测试-逾期内部事务').overdue, true);
    assert.equal(fallbackTodos.find((item) => item.text === '验收测试-未来个人复盘').overdue, false);
    assert.equal(fallbackTodos.find((item) => item.text === '验收测试-未排期内部事务').overdue, false);
  } finally {
    modules.db.close();
    if (previousDbPath === undefined) delete process.env.DB_PATH;
    else process.env.DB_PATH = previousDbPath;
    resetModules();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('battle overview keeps an undated customer-followup todo visible in the action fallback', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-battle-overview-followup-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const modules = loadDashboardModules(dbPath);

  try {
    modules.db.exec('DELETE FROM todos; DELETE FROM notes;');
    modules.db.prepare(`
      INSERT INTO customers (id, name, color, industry)
      VALUES ('cust-followup', '验收测试-客户跟进', 'gray', 'acceptance')
    `).run();
    modules.db.prepare(`
      INSERT INTO todos (text, customer_id, category, deadline, completed)
      VALUES ('验收测试-无截止客户跟进', 'cust-followup', 'customer_followup', '', 0)
    `).run();

    const result = modules.service.getBattleOverview();
    const followup = result.actionFallback.find((item) => item.text === '验收测试-无截止客户跟进');

    assert.ok(followup);
    assert.equal(followup.category, 'customer_followup');
    assert.equal(followup.customerId, 'cust-followup');
    assert.equal(followup.customerName, '验收测试-客户跟进');
  } finally {
    modules.db.close();
    if (previousDbPath === undefined) delete process.env.DB_PATH;
    else process.env.DB_PATH = previousDbPath;
    resetModules();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('action fallback keeps internal and personal-review work visible when customer followups fill the limit', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-battle-overview-mixed-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const modules = loadDashboardModules(dbPath);

  try {
    modules.db.exec('DELETE FROM todos; DELETE FROM notes;');
    const insertTodo = modules.db.prepare(`
      INSERT INTO todos (text, customer_id, category, deadline, completed)
      VALUES (?, '', ?, '', 0)
    `);

    for (let index = 1; index <= 13; index += 1) {
      insertTodo.run(`验收测试-客户跟进-${index}`, 'customer_followup');
    }
    insertTodo.run('验收测试-内部事务-必须可见', 'internal');
    insertTodo.run('验收测试-个人复盘-必须可见', 'personal_review');

    const visibleItems = modules.service.getBattleOverview().actionFallback;
    const visibleTexts = visibleItems.map((item) => item.text);

    assert.equal(visibleItems.length, 12);
    assert.equal(visibleTexts.includes('验收测试-内部事务-必须可见'), true);
    assert.equal(visibleTexts.includes('验收测试-个人复盘-必须可见'), true);
  } finally {
    modules.db.close();
    if (previousDbPath === undefined) delete process.env.DB_PATH;
    else process.env.DB_PATH = previousDbPath;
    resetModules();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
