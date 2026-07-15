const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Database = require('better-sqlite3');

test('weekly reflection phase machine advances by non-empty user turns', () => {
  const { getReflectionPhase } = require('../services/ai/weeklyReflectionPhase');

  assert.equal(getReflectionPhase([]), 'divergent_scan');
  assert.equal(getReflectionPhase([{ role: 'user', content: '我先谈A客户' }]), 'focused_deepening');
  assert.equal(getReflectionPhase([
    { role: 'user', content: '我先谈A客户' },
    { role: 'assistant', content: '你判断的依据是什么？' },
    { role: 'user', content: '采购窗口决定节奏' },
  ]), 'convergent_action');
  assert.equal(getReflectionPhase([{ role: 'user', content: '   ' }]), 'divergent_scan');
});

test('weekly reflection deepening prompt stays on the selected topic', () => {
  const { getReflectionPromptInstructions } = require('../services/ai/weeklyReflectionPhase');
  const instructions = getReflectionPromptInstructions('focused_deepening');

  assert.match(instructions, /围绕用户刚才选择的同一主题继续追问/);
  assert.doesNotMatch(instructions, /换一个全新的角度/);
});

function loadReflectionService(dbPath) {
  process.env.DB_PATH = dbPath;
  for (const modulePath of [
    '../config/index.js',
    '../database.js',
    '../db/migrate.js',
    '../services/ai/weeklyReflectionService.js',
  ]) {
    delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
  }
  const db = require('../database');
  const service = require('../services/ai/weeklyReflectionService');
  return { db, service };
}

test('weekly reflection context includes four source types with auditable identity', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-weekly-reflection-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, service } = loadReflectionService(dbPath);
  const weekId = '2099-W01';

  try {
    db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)')
      .run(weekId, '验收测试周报');
    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-weekly', '验收测试-周报客户', 'gray', 'acceptance')").run();
    const opportunity = db.prepare(`
      INSERT INTO opportunities (customer_id, name, stage, pipe_stage)
      VALUES ('cust-weekly', '验收测试-周报商机', 'proposal', 3)
    `).run();
    const todo = db.prepare(`
      INSERT INTO todos (text, customer_id, category, completed, completed_at)
      VALUES ('验收测试-完成待办', 'cust-weekly', 'customer_followup', 1, '2098-12-30 09:00:00')
    `).run();
    const note = db.prepare(`
      INSERT INTO notes (customer_id, content, created_at)
      VALUES ('cust-weekly', '验收测试-客户速记', '2098-12-31 09:00:00')
    `).run();
    const battleNote = db.prepare(`
      INSERT INTO customer_battle_notes (customer_id, note_type, raw_content, structured_summary, created_at)
      VALUES ('cust-weekly', 'status', '验收测试-作战笔记', '验收测试-作战摘要', '2099-01-01 09:00:00')
    `).run();
    const activity = db.prepare(`
      INSERT INTO opportunity_activities (opportunity_id, customer_id, activity_type, detail, created_at)
      VALUES (?, 'cust-weekly', 'note', '验收测试-商机时间线', '2099-01-02 09:00:00')
    `).run(opportunity.lastInsertRowid);

    const context = service.getWeekContext(weekId);
    assert.ok(context);
    const acceptanceSources = context.weeklySources.filter((source) => source.content.includes('验收测试-'));
    assert.equal(acceptanceSources.length, 4);

    const sourceKinds = acceptanceSources.map((source) => source.sourceKind).sort();
    assert.deepEqual(sourceKinds, [
      'completed_todo',
      'customer_battle_note',
      'opportunity_activity',
      'quick_note',
    ]);

    const todoSource = acceptanceSources.find((source) => source.sourceKind === 'completed_todo');
    assert.equal(String(todoSource.sourceId), String(todo.lastInsertRowid));
    assert.equal(todoSource.customerName, '验收测试-周报客户');
    assert.match(todoSource.content, /完成待办/);

    const noteSource = acceptanceSources.find((source) => source.sourceKind === 'quick_note');
    assert.equal(String(noteSource.sourceId), String(note.lastInsertRowid));
    assert.equal(noteSource.customerName, '验收测试-周报客户');
    assert.equal(noteSource.category, 'customer_followup');

    const battleSource = acceptanceSources.find((source) => source.sourceKind === 'customer_battle_note');
    assert.equal(String(battleSource.sourceId), String(battleNote.lastInsertRowid));
    assert.equal(battleSource.customerName, '验收测试-周报客户');
    assert.match(battleSource.content, /作战摘要/);

    const activitySource = acceptanceSources.find((source) => source.sourceKind === 'opportunity_activity');
    assert.equal(String(activitySource.sourceId), String(activity.lastInsertRowid));
    assert.equal(activitySource.customerName, '验收测试-周报客户');
    assert.equal(activitySource.opportunityName, '验收测试-周报商机');
    assert.match(activitySource.content, /商机时间线/);
  } finally {
    db.close();
    process.env.DB_PATH = previousDbPath;
  }
});

test('weekly reflection uses the selected ISO week and excludes archived sources', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-weekly-boundary-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, service } = loadReflectionService(dbPath);
  const weekId = '2099-W01';

  try {
    db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)')
      .run(weekId, '2099 第一周');
    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-boundary', '验收测试-周界客户', 'gray', 'acceptance')").run();
    const opportunity = db.prepare(`
      INSERT INTO opportunities (customer_id, name, stage, pipe_stage)
      VALUES ('cust-boundary', '验收测试-周界商机', 'proposal', 3)
    `).run();

    db.prepare(`
      INSERT INTO todos (text, customer_id, category, completed, completed_at)
      VALUES ('验收测试-IN-待办', 'cust-boundary', 'customer_followup', 1, '2098-12-30 09:00:00')
    `).run();
    db.prepare(`
      INSERT INTO todos (text, customer_id, category, completed, completed_at)
      VALUES ('验收测试-IN-北京时间周一', 'cust-boundary', 'customer_followup', 1, '2098-12-28 16:30:00')
    `).run();
    db.prepare(`
      INSERT INTO todos (text, customer_id, category, completed, completed_at)
      VALUES ('验收测试-OUT-待办', 'cust-boundary', 'customer_followup', 1, '2099-01-08 09:00:00')
    `).run();
    db.prepare(`
      INSERT INTO todos (text, customer_id, category, completed, completed_at)
      VALUES ('验收测试-OUT-下周一', 'cust-boundary', 'customer_followup', 1, '2099-01-04 16:30:00')
    `).run();
    db.prepare(`
      INSERT INTO todos (text, customer_id, category, completed, completed_at, is_archived)
      VALUES ('验收测试-ARCHIVED-待办', 'cust-boundary', 'customer_followup', 1, '2098-12-30 10:00:00', 1)
    `).run();

    db.prepare(`
      INSERT INTO notes (customer_id, content, created_at)
      VALUES ('cust-boundary', '验收测试-IN-速记', '2098-12-31 09:00:00')
    `).run();
    db.prepare(`
      INSERT INTO notes (customer_id, content, created_at, is_archived)
      VALUES ('cust-boundary', '验收测试-ARCHIVED-速记', '2098-12-31 10:00:00', 1)
    `).run();
    db.prepare(`
      INSERT INTO customer_battle_notes (customer_id, note_type, raw_content, created_at)
      VALUES ('cust-boundary', 'status', '验收测试-IN-作战笔记', '2099-01-01 09:00:00')
    `).run();
    db.prepare(`
      INSERT INTO opportunity_activities (opportunity_id, customer_id, activity_type, detail, created_at)
      VALUES (?, 'cust-boundary', 'note', '验收测试-IN-商机时间线', '2099-01-02 09:00:00')
    `).run(opportunity.lastInsertRowid);

    const context = service.getWeekContext(weekId);
    const sourceText = context.weeklySources.map((source) => source.content).join('|');
    assert.match(sourceText, /IN-待办/);
    assert.match(sourceText, /IN-北京时间周一/);
    assert.match(sourceText, /IN-速记/);
    assert.match(sourceText, /IN-作战笔记/);
    assert.match(sourceText, /IN-商机时间线/);
    assert.doesNotMatch(sourceText, /OUT-/);
    assert.doesNotMatch(sourceText, /ARCHIVED-/);
  } finally {
    db.close();
    process.env.DB_PATH = previousDbPath;
  }
});

test('weekly reflection keeps usable sources when one source table fails', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-weekly-source-failure-'));
  const dbPath = path.join(dir, 'test.db');
  const previousDbPath = process.env.DB_PATH;
  const { db, service } = loadReflectionService(dbPath);
  const weekId = '2099-W01';

  try {
    db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)').run(weekId, 'Failure isolation');
    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-source-failure', 'Source failure customer', 'gray', 'acceptance')").run();
    db.prepare(`
      INSERT INTO todos (text, customer_id, category, completed, completed_at)
      VALUES ('Source failure surviving todo', 'cust-source-failure', 'customer_followup', 1, '2098-12-30 09:00:00')
    `).run();
    db.exec('DROP TABLE notes');

    const context = service.getWeekContext(weekId);
    assert.ok(context.weeklySources.some((source) => source.content === 'Source failure surviving todo'));
    assert.ok(context.sourceErrors.some((sourceError) => sourceError.sourceKind === 'quick_note'));
  } finally {
    db.close();
    process.env.DB_PATH = previousDbPath;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
