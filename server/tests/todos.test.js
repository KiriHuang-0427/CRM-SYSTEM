const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Database = require('better-sqlite3');
const express = require('express');

const initCoreTables = require('../db/migrations/001_init_core_tables');
const pipelineLostWon = require('../db/migrations/003_pipeline_lost_won');
const archiveGuards = require('../db/migrations/018_p0_archive_guards');
const migrateOpportunities = require('../db/migrations/020_opportunities_cutover');
const opportunityBattleFields = require('../db/migrations/021_opportunity_battle_fields');
const todoOpportunityLink = require('../db/migrations/022_todo_opportunity_link');
const todoCategories = require('../db/migrations/023_todo_categories');

const isolatedModules = [
  '../config/index.js',
  '../database.js',
  '../db/migrate.js',
  '../services/memoryLogger.js',
  '../routes/todos.js',
];

function resetIsolatedModules() {
  for (const modulePath of isolatedModules) {
    const resolved = require.resolve(modulePath, { paths: [__dirname] });
    delete require.cache[resolved];
  }
}

function loadIsolatedTodos(dbPath) {
  process.env.DB_PATH = dbPath;
  resetIsolatedModules();

  const db = require('../database');
  const memoryLogger = require('../services/memoryLogger');
  const router = require('../routes/todos');
  return { db, memoryLogger, router };
}

async function startTodosApp(router) {
  const app = express();
  app.use(express.json());
  app.use('/api/todos', router);

  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}/api/todos`,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    }),
  };
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  return { response, body: await response.json() };
}

function makeDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-todos-'));
  const db = new Database(path.join(dir, 'test.db'));
  db.pragma('foreign_keys = ON');
  return db;
}

test('todos can retain an explicit opportunity association', () => {
  const db = makeDb();
  initCoreTables.up(db);
  pipelineLostWon.up(db);
  archiveGuards.up(db);
  migrateOpportunities.up(db);
  opportunityBattleFields.up(db);
  todoOpportunityLink.up(db);

  db.prepare(`
    INSERT INTO customers (id, name, color, industry)
    VALUES ('cust-todo', '验收测试-Todo Customer', 'gray', 'acceptance')
  `).run();
  const opportunity = db.prepare(`
    INSERT INTO opportunities (customer_id, name)
    VALUES ('cust-todo', '验收测试-Todo Opportunity')
  `).run();
  const todo = db.prepare(`
    INSERT INTO todos (text, customer_id, opportunity_id)
    VALUES ('验收测试-商机跟进', 'cust-todo', ?)
  `).run(opportunity.lastInsertRowid);

  const row = db.prepare('SELECT customer_id, opportunity_id FROM todos WHERE id = ?').get(todo.lastInsertRowid);
  assert.equal(row.customer_id, 'cust-todo');
  assert.equal(row.opportunity_id, opportunity.lastInsertRowid);
});

test('todos accept the three supported categories and reject unsupported values', () => {
  const db = makeDb();
  initCoreTables.up(db);
  pipelineLostWon.up(db);
  archiveGuards.up(db);
  migrateOpportunities.up(db);
  opportunityBattleFields.up(db);
  todoOpportunityLink.up(db);

  const legacyTodo = db.prepare(`
    INSERT INTO todos (text)
    VALUES ('验收测试-已有待办')
  `).run();
  todoCategories.up(db);

  for (const category of ['customer_followup', 'internal', 'personal_review']) {
    assert.doesNotThrow(() => db.prepare(`
      INSERT INTO todos (text, category)
      VALUES (?, ?)
    `).run(`验收测试-${category}`, category));
  }

  const legacyRow = db.prepare('SELECT category FROM todos WHERE id = ?').get(legacyTodo.lastInsertRowid);
  assert.equal(legacyRow.category, 'customer_followup');

  assert.throws(
    () => db.prepare(`
      INSERT INTO todos (text, category)
      VALUES ('验收测试-非法分类', 'unsupported')
    `).run(),
    /CHECK constraint failed/,
  );

  const categoryIndex = db.prepare(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'index' AND name = 'idx_todos_category_status'
  `).get();
  assert.ok(categoryIndex);
});

test('todo routes filter and map categories, validate writes, and log real todo ids', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-todos-route-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, memoryLogger, router } = loadIsolatedTodos(dbPath);
  const app = await startTodosApp(router);

  try {
    db.prepare(`
      INSERT INTO customers (id, name, color, industry)
      VALUES ('cust-route', '验收测试-Route Customer', 'gray', 'acceptance')
    `).run();
    const opportunity = db.prepare(`
      INSERT INTO opportunities (customer_id, name)
      VALUES ('cust-route', '验收测试-Route Opportunity')
    `).run();
    const initialMemoryId = db.prepare('SELECT COALESCE(MAX(id), 0) AS id FROM ai_memories').get().id;

    const createdTodos = [];
    for (const category of ['customer_followup', 'internal', 'personal_review']) {
      const payload = {
        text: `验收测试-${category}`,
        category,
        ...(category === 'customer_followup'
          ? { opportunityId: Number(opportunity.lastInsertRowid) }
          : {}),
      };
      const { response, body } = await requestJson(app.baseUrl, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      assert.equal(response.status, 201);
      assert.equal(body.data.category, category);
      createdTodos.push(body.data);
    }

    assert.equal(createdTodos[0].customerId, 'cust-route');
    assert.equal(createdTodos[0].opportunityId, opportunity.lastInsertRowid);

    const filtered = await requestJson(`${app.baseUrl}?category=internal`);
    assert.equal(filtered.response.status, 200);
    assert.deepEqual(filtered.body.data.map((todo) => todo.id), [createdTodos[1].id]);
    assert.equal(filtered.body.data[0].category, 'internal');

    const invalidFilter = await requestJson(`${app.baseUrl}?category=unsupported`);
    assert.equal(invalidFilter.response.status, 400);

    const invalidCreate = await requestJson(app.baseUrl, {
      method: 'POST',
      body: JSON.stringify({ text: '验收测试-非法创建', category: 'unsupported' }),
    });
    assert.equal(invalidCreate.response.status, 400);

    const updated = await requestJson(`${app.baseUrl}/${createdTodos[1].id}`, {
      method: 'PUT',
      body: JSON.stringify({ category: 'personal_review' }),
    });
    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.data.category, 'personal_review');

    const invalidUpdate = await requestJson(`${app.baseUrl}/${createdTodos[1].id}`, {
      method: 'PUT',
      body: JSON.stringify({ category: 'unsupported' }),
    });
    assert.equal(invalidUpdate.response.status, 400);

    const completed = await requestJson(`${app.baseUrl}/${createdTodos[0].id}`, {
      method: 'PUT',
      body: JSON.stringify({ completed: true }),
    });
    assert.equal(completed.response.status, 200);
    assert.equal(completed.body.data.completed, true);

    const archived = await requestJson(`${app.baseUrl}/${createdTodos[0].id}`, { method: 'DELETE' });
    assert.equal(archived.response.status, 200);
    assert.equal(archived.body.archived, true);

    const logs = db.prepare(`
      SELECT title, source_id
      FROM ai_memories
      WHERE source_table = 'todos' AND id > ?
      ORDER BY id ASC
    `).all(initialMemoryId);
    assert.deepEqual(
      logs.map((log) => log.title),
      ['新增待办', '新增待办', '新增待办', '完成待办', '删除待办'],
    );
    assert.deepEqual(
      logs.map((log) => log.source_id),
      [
        String(createdTodos[0].id),
        String(createdTodos[1].id),
        String(createdTodos[2].id),
        String(createdTodos[0].id),
        String(createdTodos[0].id),
      ],
    );

    await app.close();
    memoryLogger.todo = () => {
      throw new Error('forced logger failure');
    };
    delete require.cache[require.resolve('../routes/todos')];
    const failingLoggerApp = await startTodosApp(require('../routes/todos'));
    try {
      const result = await requestJson(failingLoggerApp.baseUrl, {
        method: 'POST',
        body: JSON.stringify({ text: '验收测试-日志失败不阻断', category: 'internal' }),
      });
      assert.equal(result.response.status, 201);
      assert.equal(result.body.data.category, 'internal');
    } finally {
      await failingLoggerApp.close();
    }
  } finally {
    if (app) {
      await app.close().catch(() => {});
    }
    db.close();
    process.env.DB_PATH = previousDbPath;
    resetIsolatedModules();
  }
});
