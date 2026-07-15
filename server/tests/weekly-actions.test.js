const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');

function loadWeeklyRouter(dbPath) {
  process.env.DB_PATH = dbPath;
  for (const modulePath of [
    '../config/index.js',
    '../database.js',
    '../db/migrate.js',
    '../services/memoryLogger.js',
    '../routes/weekly.js',
  ]) {
    delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
  }
  return {
    db: require('../database'),
    router: require('../routes/weekly'),
  };
}

async function startWeeklyApp(router) {
  const app = express();
  app.use(express.json());
  app.use('/api/weekly', router);
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}/api/weekly`,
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

test('weekly actions stay scoped to their week and preserve manual next-week focuses', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-weekly-actions-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, router } = loadWeeklyRouter(dbPath);
  const app = await startWeeklyApp(router);

  try {
    db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)').run('2099-W01', 'Week 1');
    db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)').run('2099-W02', 'Week 2');
    db.prepare('INSERT INTO weekly_focuses (week_id, text, sort_order) VALUES (?, ?, ?)').run('2099-W02', 'Manual next-week focus', 0);
    const action = db.prepare('INSERT INTO weekly_actions (week_id, text, sort_order) VALUES (?, ?, ?)')
      .run('2099-W01', 'Source action', 0);

    const wrongWeek = await requestJson(`${app.baseUrl}/2099-W02/actions/${action.lastInsertRowid}`, {
      method: 'PUT',
      body: JSON.stringify({ text: 'Cross-week overwrite' }),
    });
    assert.equal(wrongWeek.response.status, 404);
    assert.equal(
      db.prepare('SELECT text FROM weekly_actions WHERE id = ?').get(action.lastInsertRowid).text,
      'Source action',
    );

    const correctWeek = await requestJson(`${app.baseUrl}/2099-W01/actions/${action.lastInsertRowid}`, {
      method: 'PUT',
      body: JSON.stringify({ text: 'Updated source action' }),
    });
    assert.equal(correctWeek.response.status, 200);

    const focuses = db.prepare(`
      SELECT text, source_action_id AS sourceActionId
      FROM weekly_focuses
      WHERE week_id = '2099-W02'
      ORDER BY id
    `).all();
    assert.deepEqual(focuses, [
      { text: 'Manual next-week focus', sourceActionId: null },
      { text: 'Updated source action', sourceActionId: Number(action.lastInsertRowid) },
    ]);

    const replaced = await requestJson(`${app.baseUrl}/2099-W02/focuses`, {
      method: 'PUT',
      body: JSON.stringify({ focuses: ['Manual next-week focus', 'Updated source action', 'Second manual focus'] }),
    });
    assert.equal(replaced.response.status, 200);
    await requestJson(`${app.baseUrl}/2099-W01/actions/${action.lastInsertRowid}`, {
      method: 'PUT',
      body: JSON.stringify({ text: 'Updated again' }),
    });
    assert.deepEqual(db.prepare(`
      SELECT text, source_action_id AS sourceActionId
      FROM weekly_focuses WHERE week_id = '2099-W02' ORDER BY sort_order, id
    `).all(), [
      { text: 'Manual next-week focus', sourceActionId: null },
      { text: 'Second manual focus', sourceActionId: null },
      { text: 'Updated again', sourceActionId: Number(action.lastInsertRowid) },
    ]);

    const deleted = await requestJson(`${app.baseUrl}/2099-W01/actions/${action.lastInsertRowid}`, { method: 'DELETE' });
    assert.equal(deleted.response.status, 200);
    assert.deepEqual(
      db.prepare("SELECT text FROM weekly_focuses WHERE week_id = '2099-W02' ORDER BY id").all(),
      [{ text: 'Manual next-week focus' }, { text: 'Second manual focus' }],
    );
  } finally {
    await app.close();
    db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('weekly focus source migration backfills legacy action-synced rows without duplication', () => {
  const Database = require('better-sqlite3');
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE weekly_reports (week_id TEXT PRIMARY KEY);
    CREATE TABLE weekly_actions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      week_id TEXT NOT NULL,
      text TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0
    );
    CREATE TABLE weekly_focuses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      week_id TEXT NOT NULL,
      text TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0
    );
    INSERT INTO weekly_reports (week_id) VALUES ('2099-W01'), ('2099-W02');
    INSERT INTO weekly_actions (week_id, text, sort_order) VALUES ('2099-W01', 'Legacy carried action', 0);
    INSERT INTO weekly_focuses (week_id, text, sort_order) VALUES ('2099-W02', 'Legacy carried action', 0);
  `);

  require('../db/migrations/026_weekly_focus_action_source').up(db);
  const action = db.prepare('SELECT id FROM weekly_actions').get();
  const focus = db.prepare('SELECT source_action_id AS sourceActionId FROM weekly_focuses').get();
  assert.equal(focus.sourceActionId, action.id);
  db.close();
});
