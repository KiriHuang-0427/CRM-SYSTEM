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
  '../services/memoryLogger.js',
  '../services/customerBattleRoomService.js',
  '../routes/customers.js',
];

function resetModules() {
  for (const modulePath of isolatedModules) {
    try {
      delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
    } catch {
      // The RED run intentionally starts before the battle-room modules exist.
    }
  }
}

function loadCustomerModules(dbPath) {
  process.env.DB_PATH = dbPath;
  resetModules();
  return {
    db: require('../database'),
    service: require('../services/customerBattleRoomService'),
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

function seedBattleRoomData(db) {
  db.prepare(`
    INSERT INTO customers (id, name, color, industry, risk)
    VALUES (?, ?, 'red', 'acceptance', ?)
  `).run('cust-battle-room', '验收测试-客户作战室', '验收测试-客户基础风险');
  db.prepare(`
    INSERT INTO customers (id, name, color, industry, is_archived)
    VALUES (?, ?, 'gray', 'acceptance', 1)
  `).run('cust-archived', '验收测试-已归档客户');

  db.prepare(`
    INSERT INTO contacts (customer_id, name, role, stars, is_archived)
    VALUES (?, ?, '采购', ?, ?)
  `).run('cust-battle-room', '验收测试-普通联系人', 3, 0);
  db.prepare(`
    INSERT INTO contacts (customer_id, name, role, stars, is_archived)
    VALUES (?, ?, '决策', ?, ?)
  `).run('cust-battle-room', '验收测试-五星联系人', 5, 0);
  db.prepare(`
    INSERT INTO contacts (customer_id, name, role, stars, is_archived)
    VALUES (?, ?, '归档', ?, ?)
  `).run('cust-battle-room', '验收测试-归档联系人', 5, 1);

  db.prepare(`
    INSERT INTO opportunities (
      customer_id, name, amount, pipe_stage, lost, won, is_archived, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)
  `).run('cust-battle-room', '验收测试-普通商机', '120', 2, '2026-07-10T09:00:00.000Z', '2026-07-10T09:00:00.000Z');
  const largestOpportunity = db.prepare(`
    INSERT INTO opportunities (
      customer_id, name, amount, pipe_stage, lost, won, is_archived, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)
  `).run('cust-battle-room', '验收测试-最大商机', '980', 4, '2026-07-11T09:00:00.000Z', '2026-07-11T09:00:00.000Z');
  const archivedOpportunity = db.prepare(`
    INSERT INTO opportunities (
      customer_id, name, amount, pipe_stage, lost, won, is_archived, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 0, 0, 1, ?, ?)
  `).run('cust-battle-room', '验收测试-归档商机', '9999', 5, '2026-07-12T09:00:00.000Z', '2026-07-12T09:00:00.000Z');

  db.prepare(`
    INSERT INTO customer_battle_notes (
      customer_id, note_type, battle_status, raw_content, structured_summary,
      risk_signal, next_action, is_archived, created_at, updated_at
    ) VALUES (?, 'status', 'steady', ?, ?, ?, ?, 0, ?, ?)
  `).run(
    'cust-battle-room',
    '验收测试-较早作战记录',
    '验收测试-较早摘要',
    '验收测试-较早风险',
    '验收测试-较早作战动作',
    '2026-07-12T09:00:00.000Z',
    '2026-07-12T09:00:00.000Z',
  );
  db.prepare(`
    INSERT INTO customer_battle_notes (
      customer_id, note_type, battle_status, raw_content, structured_summary,
      risk_signal, next_action, is_archived, created_at, updated_at
    ) VALUES (?, 'status', 'risk', ?, ?, ?, ?, 0, ?, ?)
  `).run(
    'cust-battle-room',
    '验收测试-最新作战记录',
    '验收测试-最新摘要',
    '验收测试-最新风险',
    '验收测试-最新作战动作',
    '2026-07-14T09:00:00.000Z',
    '2026-07-14T09:00:00.000Z',
  );
  db.prepare(`
    INSERT INTO customer_battle_notes (
      customer_id, note_type, battle_status, raw_content, is_archived, created_at, updated_at
    ) VALUES (?, 'status', 'risk', ?, 1, ?, ?)
  `).run('cust-battle-room', '验收测试-归档作战记录', '2026-07-15T09:00:00.000Z', '2026-07-15T09:00:00.000Z');

  db.prepare(`
    INSERT INTO notes (customer_id, content, category, is_archived, created_at)
    VALUES (?, ?, 'customer_followup', 0, ?)
  `).run('cust-battle-room', '验收测试-客户速记', '2026-07-13T09:00:00.000Z');
  db.prepare(`
    INSERT INTO notes (customer_id, content, category, is_archived, created_at)
    VALUES (?, ?, 'customer_followup', 1, ?)
  `).run('cust-battle-room', '验收测试-归档速记', '2026-07-15T09:00:00.000Z');

  db.prepare(`
    INSERT INTO todos (
      text, customer_id, opportunity_id, category, deadline, completed, is_archived, created_at
    ) VALUES (?, ?, ?, 'customer_followup', ?, 0, 0, ?)
  `).run('验收测试-真实待办', 'cust-battle-room', largestOpportunity.lastInsertRowid, '2026-07-20', '2026-07-13T08:00:00.000Z');
  db.prepare(`
    INSERT INTO todos (text, customer_id, category, completed, is_archived, created_at)
    VALUES (?, ?, 'customer_followup', 0, 1, ?)
  `).run('验收测试-归档待办', 'cust-battle-room', '2026-07-15T08:00:00.000Z');
  db.prepare(`
    INSERT INTO todos (text, customer_id, category, completed, completed_at, is_archived, created_at)
    VALUES (?, ?, 'customer_followup', 1, ?, 0, ?)
  `).run('验收测试-已完成待办', 'cust-battle-room', '2026-07-13T10:00:00.000Z', '2026-07-12T08:00:00.000Z');

  db.prepare(`
    INSERT INTO opportunity_activities (
      opportunity_id, customer_id, activity_type, detail, metadata_json, created_at
    ) VALUES (?, ?, 'note', ?, '{}', ?)
  `).run(largestOpportunity.lastInsertRowid, 'cust-battle-room', '验收测试-商机推进记录', '2026-07-16T09:00:00.000Z');
  db.prepare(`
    INSERT INTO opportunity_activities (
      opportunity_id, customer_id, activity_type, detail, metadata_json, created_at
    ) VALUES (?, ?, 'note', ?, '{}', ?)
  `).run(archivedOpportunity.lastInsertRowid, 'cust-battle-room', '验收测试-归档商机活动', '2026-07-17T09:00:00.000Z');
}

test('customer battle room applies priority rules, excludes archived data, and exposes the read route', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-customer-battle-room-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const modules = loadCustomerModules(dbPath);
  const app = await startCustomerApp(modules.router);

  try {
    seedBattleRoomData(modules.db);

    const room = modules.service.getCustomerBattleRoom('cust-battle-room');
    assert.equal(room.summary.largestOpportunity.name, '验收测试-最大商机');
    assert.equal(room.summary.keyContact.name, '验收测试-五星联系人');
    assert.equal(room.summary.risk, '验收测试-最新风险');
    assert.equal(room.summary.nextAction, '验收测试-最新作战动作');
    assert.deepEqual(room.todos.pending.map((todo) => todo.text), ['验收测试-真实待办']);
    assert.equal(room.recentActivities.some((item) => item.summary === '验收测试-归档作战记录'), false);
    assert.equal(room.recentActivities.some((item) => item.summary === '验收测试-归档速记'), false);
    assert.equal(room.recentActivities.some((item) => item.summary === '验收测试-归档商机活动'), false);
    assert.deepEqual(
      room.recentActivities.map((item) => item.occurredAt),
      [...room.recentActivities.map((item) => item.occurredAt)].sort().reverse(),
    );

    const response = await fetch(`${app.baseUrl}/cust-battle-room/battle-room`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.data.summary.largestOpportunity.name, '验收测试-最大商机');

    const missingResponse = await fetch(`${app.baseUrl}/missing-customer/battle-room`);
    assert.equal(missingResponse.status, 404);
  } finally {
    await app.close();
    modules.db.close();
    if (previousDbPath === undefined) delete process.env.DB_PATH;
    else process.env.DB_PATH = previousDbPath;
    resetModules();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('customer battle room keeps available data when an optional source fails', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-customer-battle-room-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const modules = loadCustomerModules(dbPath);

  try {
    seedBattleRoomData(modules.db);
    modules.db.exec('DROP TABLE notes');

    const room = modules.service.getCustomerBattleRoom('cust-battle-room');
    assert.equal(room.summary.largestOpportunity.name, '验收测试-最大商机');
    assert.equal(room.todos.pending[0].text, '验收测试-真实待办');
    assert.equal(room.sourceErrors.some((error) => error.source === 'notes'), true);
  } finally {
    modules.db.close();
    if (previousDbPath === undefined) delete process.env.DB_PATH;
    else process.env.DB_PATH = previousDbPath;
    resetModules();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('contact creation writes a customer and contact name into the audit memory', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-customer-contact-memory-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const modules = loadCustomerModules(dbPath);
  const app = await startCustomerApp(modules.router);

  try {
    seedBattleRoomData(modules.db);
    const response = await fetch(`${app.baseUrl}/cust-battle-room/contacts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: '验收测试-SOP联系人', role: '采购负责人' }),
    });
    assert.equal(response.status, 201);

    const contact = await response.json();
    const memory = modules.db.prepare(`
      SELECT content, source_table, source_id
      FROM ai_memories
      WHERE source_table = 'contacts' AND source_id = ?
      ORDER BY id DESC LIMIT 1
    `).get(String(contact.data.id));

    assert.match(memory.content, /验收测试-客户作战室/);
    assert.match(memory.content, /验收测试-SOP联系人/);
    assert.equal(memory.source_table, 'contacts');
    assert.equal(memory.source_id, String(contact.data.id));
  } finally {
    await app.close();
    modules.db.close();
    if (previousDbPath === undefined) delete process.env.DB_PATH;
    else process.env.DB_PATH = previousDbPath;
    resetModules();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
