// server/scripts/seed-test-week.js
// 为 SOP 测试准备独立的测试周数据
// 创建一个隔离的测试周（默认 2099-W01），包含完整的周报数据
//
// 用法：
//   node server/scripts/seed-test-week.js [--db <path>] [--week <weekId>]
//
// 示例：
//   node server/scripts/seed-test-week.js                              # 默认 data/crm.db, 2099-W01
//   node server/scripts/seed-test-week.js --db .tmp/test.db            # 指定数据库
//   node server/scripts/seed-test-week.js --week 2099-W02 --db .tmp/t.db  # 指定周次

const path = require('path');
const Database = require('better-sqlite3');

const args = process.argv.slice(2);
const dbIndex = args.indexOf('--db');
const weekIndex = args.indexOf('--week');
const dbPath = dbIndex !== -1 && args[dbIndex + 1]
  ? path.resolve(args[dbIndex + 1])
  : path.resolve(__dirname, '../../data/crm.db');
const weekId = weekIndex !== -1 && args[weekIndex + 1]
  ? args[weekIndex + 1]
  : '2099-W01';

console.log(`[seed-test-week] 数据库: ${dbPath}`);
console.log(`[seed-test-week] 测试周: ${weekId}`);

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

// ─── 确保核心表存在 ───────────────────────────────────────
// 通常由 migrate.js 创建，但这里做防御性检查
const tableExists = (name) => {
  const row = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name);
  return !!row;
};

if (!tableExists('weekly_reports')) {
  console.error('[seed-test-week] 错误：weekly_reports 表不存在，请先运行 migrate.js');
  process.exit(1);
}

// ─── 清理旧测试数据（幂等） ──────────────────────────────
const cleanup = db.transaction(() => {
  db.prepare('DELETE FROM weekly_reports WHERE week_id = ?').run(weekId);
  if (tableExists('weekly_focuses')) {
    db.prepare('DELETE FROM weekly_focuses WHERE week_id = ?').run(weekId);
  }
  if (tableExists('weekly_actions')) {
    db.prepare('DELETE FROM weekly_actions WHERE week_id = ?').run(weekId);
  }
  if (tableExists('weekly_daily_notes')) {
    db.prepare('DELETE FROM weekly_daily_notes WHERE week_id = ?').run(weekId);
  }
});
cleanup();

// ─── 插入测试周报 ──────────────────────────────────────
const seed = db.transaction(() => {
  // 周报主记录
  db.prepare(`
    INSERT INTO weekly_reports (week_id, label, is_current, created_at)
    VALUES (?, ?, 0, datetime('now'))
  `).run(weekId, `SOP测试周 ${weekId}`);

  // 本周重点（2条）
  if (tableExists('weekly_focuses')) {
    const insertFocus = db.prepare(`
      INSERT INTO weekly_focuses (week_id, text, completed, sort_order)
      VALUES (?, ?, ?, ?)
    `);
    insertFocus.run(weekId, 'SOP-测试重点：跟进华章物流样机交付', 0, 1);
    insertFocus.run(weekId, 'SOP-测试重点：完成音飞年框价格方案', 1, 2);
  }

  // 下周计划（2条）
  if (tableExists('weekly_actions')) {
    const insertAction = db.prepare(`
      INSERT INTO weekly_actions (week_id, text, completed, sort_order)
      VALUES (?, ?, ?, ?)
    `);
    insertAction.run(weekId, 'SOP-测试计划：安排客户现场拜访', 0, 1);
    insertAction.run(weekId, 'SOP-测试计划：准备竞品对比方案', 0, 2);
  }

  // 每日记录（周一至周五）
  if (tableExists('weekly_daily_notes')) {
    const insertDaily = db.prepare(`
      INSERT INTO weekly_daily_notes (week_id, day_key, content)
      VALUES (?, ?, ?)
    `);
    insertDaily.run(weekId, 'mon', 'SOP-测试日记周一：拜访华章物流，确认SIMOTICS E发货进度');
    insertDaily.run(weekId, 'tue', 'SOP-测试日记周二：与音飞储存沟通年框续签条件');
    insertDaily.run(weekId, 'wed', 'SOP-测试日记周三：内部培训，准备数字化方案宣讲材料');
    insertDaily.run(weekId, 'thu', 'SOP-测试日记周四：新客户南京创彩出智首次拜访');
    insertDaily.run(weekId, 'fri', 'SOP-测试日记周五：整理本周拜访记录，更新商机状态');
  }

  // 创建测试客户（如不存在）
  const testCustomerId = 'sop-test-customer-001';
  const existing = db.prepare('SELECT id FROM customers WHERE id = ?').get(testCustomerId);
  if (!existing) {
    db.prepare(`
      INSERT INTO customers (id, name, color, industry, created_at)
      VALUES (?, ?, ?, ?, datetime('now'))
    `).run(testCustomerId, 'SOP-测试客户-华章物流', 'blue', '物流');
  }

  // 创建测试商机（如不存在）
  if (tableExists('opportunities')) {
    const oppExists = db.prepare("SELECT id FROM opportunities WHERE name = 'SOP-测试商机-样机项目'").get();
    if (!oppExists) {
      db.prepare(`
        INSERT INTO opportunities (customer_id, name, stage, pipe_stage, amount, created_at)
        VALUES (?, ?, ?, ?, ?, datetime('now'))
      `).run(testCustomerId, 'SOP-测试商机-样机项目', '方案确认', 3, '50000');
    }
  }

  // 创建测试待办（2条）
  if (tableExists('todos')) {
    const todoExists = db.prepare("SELECT id FROM todos WHERE text LIKE 'SOP-测试待办%' AND completed = 0").get();
    if (!todoExists) {
      const insertTodo = db.prepare(`
        INSERT INTO todos (text, customer_id, category, completed, created_at)
        VALUES (?, ?, ?, 0, datetime('now'))
      `);
      insertTodo.run('SOP-测试待办：确认样机交付时间', testCustomerId, 'customer_followup');
      insertTodo.run('SOP-测试待办：整理周报', null, 'internal');
    }
  }
});
seed();

// ─── 验证 ────────────────────────────────────────────────
const report = db.prepare('SELECT * FROM weekly_reports WHERE week_id = ?').get(weekId);
const focusCount = tableExists('weekly_focuses')
  ? db.prepare('SELECT COUNT(*) as c FROM weekly_focuses WHERE week_id = ?').get(weekId).c
  : 0;
const actionCount = tableExists('weekly_actions')
  ? db.prepare('SELECT COUNT(*) as c FROM weekly_actions WHERE week_id = ?').get(weekId).c
  : 0;
const dailyCount = tableExists('weekly_daily_notes')
  ? db.prepare('SELECT COUNT(*) as c FROM weekly_daily_notes WHERE week_id = ?').get(weekId).c
  : 0;

console.log('');
console.log('[seed-test-week] ✓ 测试数据已创建:');
console.log(`  周报: ${report.label} (id=${report.id})`);
console.log(`  本周重点: ${focusCount} 条`);
console.log(`  下周计划: ${actionCount} 条`);
console.log(`  每日记录: ${dailyCount} 条`);
console.log(`  测试客户: sop-test-customer-001`);
console.log('');
console.log('[seed-test-week] 使用方法:');
console.log(`  1. 启动后端: DB_PATH=${dbPath} node server/index.js`);
console.log(`  2. 打开周报页面，找到 "${report.label}" 周次`);
console.log(`  3. 执行 WEEK-001 至 WEEK-007 SOP 步骤`);
console.log(`  4. 测试完成后可重新运行本脚本重置数据`);

db.close();
console.log('[seed-test-week] 完成');
