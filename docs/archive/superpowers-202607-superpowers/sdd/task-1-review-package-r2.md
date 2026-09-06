# Review Package Task 1 R2

Base: f92f7fd
Head: 6633856

## Commits

6633856 fix: retain undated dashboard actions
b497b67 feat: make dashboard a battle overview

## Diff Stat

 .superpowers/sdd/task-1-report.md             |  72 +++++
 server/index.js                               |   2 +
 server/routes/dashboard.js                    |  15 +
 server/services/battleOverviewService.js      | 241 +++++++++++++++
 server/tests/battle-overview.test.js          | 181 +++++++++++
 src/features/dashboard/DashboardPage.test.tsx |  93 ++++++
 src/features/dashboard/DashboardPage.tsx      | 428 +++++++++++---------------
 src/features/query-errors.test.tsx            |  13 +-
 src/hooks/useCrmQueries.ts                    |  20 +-
 src/lib/api.ts                                |  45 +++
 10 files changed, 852 insertions(+), 258 deletions(-)

## Full Diff

diff --git a/.superpowers/sdd/task-1-report.md b/.superpowers/sdd/task-1-report.md
new file mode 100644
index 0000000..ee09325
--- /dev/null
+++ b/.superpowers/sdd/task-1-report.md
@@ -0,0 +1,72 @@
+# Task 1 Report: Battle Overview Dashboard
+
+## Status
+
+DONE
+
+## Scope Delivered
+
+- Added `GET /api/dashboard/battle-overview` as a read-only route without AI-memory writes or admin-token requirements.
+- Added deterministic `getBattleOverview()` aggregation for KPI values, ranked battle queue, action fallback, analytics, and optional-source errors.
+- Refactored the dashboard into battle-first order: KPI strip, today battle queue, action fallback, then detailed analytics.
+- Preserved todo create, edit, complete, and delete operations in the action fallback.
+- Added typed frontend API contracts and a React Query battle-overview hook.
+
+## Queue Rules
+
+The backend ranks and deduplicates customer actions in this order:
+
+1. Overdue customer follow-up todos.
+2. Today customer follow-up todos.
+3. Customer risk field or the latest battle-note risk signal.
+4. Customers not visited for more than 30 days.
+5. Active opportunities with a next action or an expected close date within 14 days.
+6. High-priority customers only when an existing `customers.priority` column is present.
+
+The queue is capped at 8 items and the action fallback at 12. Core customer and todo query failures are allowed to propagate as HTTP 500 errors. Notes, opportunities, and analytics failures are retained in `sourceErrors` while usable queue and fallback data continue to render.
+
+## TDD Evidence
+
+RED:
+
+- `npm.cmd run test:backend -- server/tests/battle-overview.test.js` failed because `server/services/battleOverviewService.js` did not exist.
+- `npm.cmd run test:frontend -- src/features/dashboard/DashboardPage.test.tsx` failed because the old dashboard did not render the battle overview heading, queue, or fallback.
+
+GREEN:
+
+- The backend ranking test now seeds an isolated database, verifies the required queue order, fallback records, KPI counts, AI-disabled deterministic output, and route response.
+- A separate RED/GREEN assertion verifies that `7,500K` current-year revenue produces the existing `50%` fiscal-year progress against the `15,000K` target.
+- The frontend test now verifies battle-first content, customer navigation, partial analytics warning behavior, and action fallback visibility when the queue is empty.
+
+## Verification
+
+All commands exited 0:
+
+- `npm.cmd run test:backend -- server/tests/battle-overview.test.js` (46 backend tests passed; the script's glob runs the full backend suite).
+- `npm.cmd run test:frontend -- src/features/dashboard/DashboardPage.test.tsx` (3 tests passed).
+- `npm.cmd run test:frontend -- src/features/dashboard/DashboardPage.test.tsx src/features/query-errors.test.tsx` (5 tests passed).
+- `npm.cmd run build`.
+- `npm.cmd run lint`.
+- `git diff --check`.
+
+## Runtime
+
+The Vite application is available at `http://127.0.0.1:5173` through the existing local development server.
+
+## Notes
+
+- The production build emits the pre-existing advisory that the main JavaScript chunk exceeds 500 kB after minification; this does not affect the build exit status.
+- Unrelated `.cursor/**` and `V26.06.*.html` deletions remain untouched and unstaged.
+
+## Review Fix: Action Fallback Deadline Coverage
+
+- Fixed `getBattleOverview()` so active `internal` and `personal_review` todos always appear in `actionFallback`, including todos with no deadline and future deadlines.
+- `overdue` is now true only when a todo has a deadline that is before today. Customer follow-up todo rules for `battleQueue` remain unchanged.
+- Added a TDD regression test covering undated internal, future personal-review, and overdue internal action todos. The test failed RED before the predicate was changed, then passed GREEN after the narrow service fix.
+
+### Review Fix Verification
+
+- `npm.cmd run test:backend -- server/tests/battle-overview.test.js`: PASS (47 backend tests, 0 failures).
+- `npm.cmd run lint`: PASS.
+- `git diff --check`: PASS.
+- Frontend files were not changed because the defect was entirely in the server response eligibility predicate.
diff --git a/server/index.js b/server/index.js
index ce3f491..1e9f309 100644
--- a/server/index.js
+++ b/server/index.js
@@ -18,31 +18,33 @@ app.use('/api', require('./middleware/writeProtection')(config));
 const customersRouter = require('./routes/customers');
 const opportunitiesRouter = require('./routes/opportunities');
 const pipelineRouter = require('./routes/pipeline');
 const todosRouter = require('./routes/todos');
 const weeklyRouter = require('./routes/weekly');
 const memoriesRouter = require('./routes/memories');
 const importsRouter = require('./routes/imports');
 const notesRouter = require('./routes/notes');
 const investItemsRouter = require('./routes/investItems');
 const contextRouter = require('./routes/context');
+const dashboardRouter = require('./routes/dashboard');
 
 app.use('/api/customers', customersRouter);
 app.use('/api/opportunities', opportunitiesRouter);
 app.use('/api/pipeline', pipelineRouter);
 app.use('/api/todos', todosRouter);
 app.use('/api/weekly', weeklyRouter);
 app.use('/api/memories', memoriesRouter);
 app.use('/api/imports', importsRouter);
 app.use('/api/notes', notesRouter);
 app.use('/api/invest-items', investItemsRouter);
 app.use('/api/context', contextRouter);
+app.use('/api/dashboard', dashboardRouter);
 app.use('/api/ai', require('./routes/ai'));
 
 // ─── Error Handler ───────────────────────────────────────────
 
 const errorHandler = require('./middleware/errorHandler');
 app.use(errorHandler);
 
 // ─── Health Check ────────────────────────────────────────────
 
 const serverStartTime = config.UPTIME_START;
diff --git a/server/routes/dashboard.js b/server/routes/dashboard.js
new file mode 100644
index 0000000..afd6d8b
--- /dev/null
+++ b/server/routes/dashboard.js
@@ -0,0 +1,15 @@
+const express = require('express');
+const { getBattleOverview } = require('../services/battleOverviewService');
+
+const router = express.Router();
+
+router.get('/battle-overview', (req, res) => {
+  try {
+    res.json({ success: true, data: getBattleOverview() });
+  } catch (error) {
+    console.error('[dashboard] GET /battle-overview error:', error.message);
+    res.status(500).json({ error: error.message });
+  }
+});
+
+module.exports = router;
diff --git a/server/services/battleOverviewService.js b/server/services/battleOverviewService.js
new file mode 100644
index 0000000..64ea6cd
--- /dev/null
+++ b/server/services/battleOverviewService.js
@@ -0,0 +1,241 @@
+const db = require('../database');
+
+const DAY_MS = 24 * 60 * 60 * 1000;
+const FISCAL_YEAR_TARGET = 15000;
+
+function dateKey(date = new Date()) {
+  return date.toISOString().slice(0, 10);
+}
+
+function plusDays(days) {
+  return dateKey(new Date(Date.now() + days * DAY_MS));
+}
+
+function addQueueItem(items, item) {
+  const existingIndex = items.findIndex((entry) => entry.customerId === item.customerId);
+  if (existingIndex === -1) {
+    items.push(item);
+    return;
+  }
+
+  const existing = items[existingIndex];
+  if (!existing.opportunityId && item.opportunityId) {
+    existing.opportunityId = item.opportunityId;
+    existing.opportunityName = item.opportunityName;
+  }
+}
+
+function getBattleOverview() {
+  const today = dateKey();
+  const coldBefore = plusDays(-30);
+  const opportunityDueBefore = plusDays(14);
+  const customers = db.prepare(`
+    SELECT id, name, risk, last_visit, sales_cy_ytd
+    FROM customers
+    WHERE is_archived = 0 AND is_group = 0
+    ORDER BY name ASC
+  `).all();
+  const todos = db.prepare(`
+    SELECT t.id, t.text, t.customer_id, t.category, t.deadline, c.name AS customer_name
+    FROM todos t
+    LEFT JOIN customers c ON c.id = t.customer_id AND c.is_archived = 0
+    WHERE t.is_archived = 0 AND t.completed = 0
+    ORDER BY CASE WHEN t.deadline = '' THEN 1 ELSE 0 END, t.deadline ASC, t.id ASC
+  `).all();
+  const customerById = new Map(customers.map((customer) => [customer.id, customer]));
+  const totalCurrentYearRevenue = customers.reduce((total, customer) => total + Number(customer.sales_cy_ytd || 0), 0);
+  const queue = [];
+
+  for (const todo of todos.filter((item) => item.category === 'customer_followup' && item.customer_id && item.deadline && item.deadline < today)) {
+    const customer = customerById.get(todo.customer_id);
+    if (!customer) continue;
+    addQueueItem(queue, {
+      customerId: customer.id,
+      customerName: customer.name,
+      reason: '逾期客户跟进',
+      nextAction: todo.text,
+      dueAt: todo.deadline,
+      signal: 'overdue_todo',
+    });
+  }
+
+  for (const todo of todos.filter((item) => item.category === 'customer_followup' && item.customer_id && item.deadline === today)) {
+    const customer = customerById.get(todo.customer_id);
+    if (!customer) continue;
+    addQueueItem(queue, {
+      customerId: customer.id,
+      customerName: customer.name,
+      reason: '今日客户跟进',
+      nextAction: todo.text,
+      dueAt: todo.deadline,
+      signal: 'today_todo',
+    });
+  }
+
+  const latestRiskByCustomer = new Map();
+  try {
+    const riskNotes = db.prepare(`
+      SELECT customer_id, risk_signal
+      FROM customer_battle_notes
+      WHERE is_archived = 0 AND TRIM(risk_signal) <> ''
+      ORDER BY created_at DESC, id DESC
+    `).all();
+    for (const note of riskNotes) {
+      if (!latestRiskByCustomer.has(note.customer_id)) latestRiskByCustomer.set(note.customer_id, note.risk_signal);
+    }
+  } catch {
+    // Battle notes are optional enrichment and never block core queue generation.
+  }
+
+  for (const customer of customers) {
+    const risk = customer.risk || latestRiskByCustomer.get(customer.id);
+    if (!risk) continue;
+    addQueueItem(queue, {
+      customerId: customer.id,
+      customerName: customer.name,
+      reason: '风险信号',
+      nextAction: risk,
+      signal: 'risk',
+    });
+  }
+
+  for (const customer of customers) {
+    if (!customer.last_visit || customer.last_visit >= coldBefore) continue;
+    addQueueItem(queue, {
+      customerId: customer.id,
+      customerName: customer.name,
+      reason: '超过30天未拜访',
+      nextAction: '安排客户回访',
+      dueAt: customer.last_visit,
+      signal: 'cold',
+    });
+  }
+
+  const sourceErrors = [];
+  let opportunities = [];
+  try {
+    opportunities = db.prepare(`
+      SELECT o.id, o.customer_id, o.name, o.next_action, o.expected_close_date, c.name AS customer_name
+      FROM opportunities o
+      INNER JOIN customers c ON c.id = o.customer_id AND c.is_archived = 0
+      WHERE o.is_archived = 0 AND o.lost = 0 AND o.won = 0
+      ORDER BY o.expected_close_date ASC, o.id ASC
+    `).all();
+
+    for (const opportunity of opportunities) {
+      const hasAction = Boolean(opportunity.next_action && opportunity.next_action.trim());
+      const closesSoon = Boolean(
+        opportunity.expected_close_date
+        && opportunity.expected_close_date >= today
+        && opportunity.expected_close_date <= opportunityDueBefore,
+      );
+      if (!hasAction && !closesSoon) continue;
+      addQueueItem(queue, {
+        customerId: opportunity.customer_id,
+        customerName: opportunity.customer_name,
+        reason: hasAction ? '商机推进' : '商机临近预计成交',
+        nextAction: hasAction ? opportunity.next_action : '确认预计成交计划',
+        dueAt: opportunity.expected_close_date || undefined,
+        signal: 'opportunity',
+        opportunityId: opportunity.id,
+        opportunityName: opportunity.name,
+      });
+    }
+  } catch (error) {
+    sourceErrors.push(`opportunities: ${error.message}`);
+  }
+
+  const customerColumns = new Set(db.prepare('PRAGMA table_info(customers)').all().map((column) => column.name));
+  if (customerColumns.has('priority')) {
+    const highPriorityCustomers = db.prepare(`
+      SELECT id, name
+      FROM customers
+      WHERE is_archived = 0 AND is_group = 0 AND priority = ?
+      ORDER BY name ASC
+    `).all('high');
+    for (const customer of highPriorityCustomers) {
+      addQueueItem(queue, {
+        customerId: customer.id,
+        customerName: customer.name,
+        reason: '高优先级客户',
+        nextAction: '确认本周客户推进动作',
+        signal: 'priority',
+      });
+    }
+  }
+
+  const actionFallback = [];
+  for (const todo of todos) {
+    const isFallbackTodo = todo.category === 'internal' || todo.category === 'personal_review';
+    if (!isFallbackTodo) continue;
+    actionFallback.push({
+      id: todo.id,
+      kind: 'todo',
+      text: todo.text,
+      category: todo.category,
+      customerId: todo.customer_id || undefined,
+      customerName: todo.customer_name || undefined,
+      dueAt: todo.deadline || undefined,
+      overdue: Boolean(todo.deadline && todo.deadline < today),
+    });
+  }
+
+  try {
+    const notes = db.prepare(`
+      SELECT id, content, created_at
+      FROM notes
+      WHERE is_archived = 0 AND customer_id IS NULL
+      ORDER BY created_at DESC, id DESC
+      LIMIT 12
+    `).all();
+    for (const note of notes) {
+      actionFallback.push({ id: `note-${note.id}`, kind: 'note', text: note.content, dueAt: note.created_at });
+    }
+  } catch (error) {
+    sourceErrors.push(`notes: ${error.message}`);
+  }
+
+  let analytics = {
+    revenueByYear: [],
+    opportunityStages: [],
+    riskCustomers: [],
+    coldCustomers: [],
+  };
+  try {
+    analytics = {
+      revenueByYear: db.prepare(`
+        SELECT name, sales_py_ytd AS py, sales_cy_ytd AS cy
+        FROM customers
+        WHERE is_archived = 0 AND is_group = 0 AND (sales_py_ytd <> 0 OR sales_cy_ytd <> 0)
+        ORDER BY sales_cy_ytd DESC, name ASC
+      `).all(),
+      opportunityStages: db.prepare(`
+        SELECT pipe_stage AS stage, COUNT(*) AS count
+        FROM opportunities
+        WHERE is_archived = 0 AND lost = 0 AND won = 0
+        GROUP BY pipe_stage
+        ORDER BY pipe_stage ASC
+      `).all(),
+      riskCustomers: customers.filter((customer) => customer.risk || latestRiskByCustomer.has(customer.id)),
+      coldCustomers: customers.filter((customer) => customer.last_visit && customer.last_visit < coldBefore),
+    };
+  } catch (error) {
+    sourceErrors.push(`analytics: ${error.message}`);
+  }
+
+  return {
+    kpis: {
+      fiscalYearProgress: Math.min(100, Math.round(totalCurrentYearRevenue / FISCAL_YEAR_TARGET * 100)),
+      activeCustomers: customers.length,
+      activeOpportunities: opportunities.length,
+      pendingTodos: todos.length,
+      riskSignals: analytics.riskCustomers.length,
+    },
+    battleQueue: queue.slice(0, 8),
+    actionFallback: actionFallback.slice(0, 12),
+    analytics,
+    sourceErrors,
+  };
+}
+
+module.exports = { getBattleOverview };
diff --git a/server/tests/battle-overview.test.js b/server/tests/battle-overview.test.js
new file mode 100644
index 0000000..0ed4af9
--- /dev/null
+++ b/server/tests/battle-overview.test.js
@@ -0,0 +1,181 @@
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const os = require('os');
+const path = require('path');
+const express = require('express');
+
+const isolatedModules = [
+  '../config/index.js',
+  '../database.js',
+  '../db/migrate.js',
+  '../services/battleOverviewService.js',
+  '../routes/dashboard.js',
+];
+
+function todayMinus(days) {
+  const date = new Date();
+  date.setDate(date.getDate() - days);
+  return date.toISOString().slice(0, 10);
+}
+
+function resetModules() {
+  for (const modulePath of isolatedModules) {
+    try {
+      delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
+    } catch {
+      // The RED run intentionally starts before the dashboard modules exist.
+    }
+  }
+}
+
+function loadDashboardModules(dbPath) {
+  process.env.DB_PATH = dbPath;
+  resetModules();
+  return {
+    db: require('../database'),
+    service: require('../services/battleOverviewService'),
+    router: require('../routes/dashboard'),
+  };
+}
+
+async function startDashboardApp(router) {
+  const app = express();
+  app.use('/api/dashboard', router);
+  const server = await new Promise((resolve) => {
+    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
+  });
+  return {
+    baseUrl: `http://127.0.0.1:${server.address().port}/api/dashboard`,
+    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
+  };
+}
+
+function seedBattleData(db) {
+  db.exec(`
+    DELETE FROM opportunity_activities;
+    DELETE FROM opportunities;
+    DELETE FROM todos;
+    DELETE FROM notes;
+    DELETE FROM customer_battle_notes;
+    DELETE FROM customers;
+  `);
+  const customers = [
+    { id: 'cust-overdue', name: '验收测试-逾期待办客户', risk: '', last_visit: todayMinus(3), priority: 'normal' },
+    { id: 'cust-risk', name: '验收测试-风险客户', risk: '验收测试-付款风险', last_visit: todayMinus(5), priority: 'normal' },
+    { id: 'cust-cold', name: '验收测试-冷淡客户', risk: '', last_visit: todayMinus(45), priority: 'normal' },
+    { id: 'cust-opp', name: '验收测试-商机动作客户', risk: '', last_visit: todayMinus(1), priority: 'normal' },
+  ];
+
+  const insertCustomer = db.prepare(`
+    INSERT INTO customers (id, name, color, industry, risk, last_visit)
+    VALUES (?, ?, 'gray', 'acceptance', ?, ?)
+  `);
+  for (const customer of customers) {
+    insertCustomer.run(customer.id, customer.name, customer.risk, customer.last_visit);
+  }
+  db.prepare('UPDATE customers SET sales_cy_ytd = 7500 WHERE id = ?').run('cust-overdue');
+
+  db.prepare(`
+    INSERT INTO todos (text, customer_id, category, deadline, completed)
+    VALUES ('验收测试-逾期回访', 'cust-overdue', 'customer_followup', ?, 0)
+  `).run(todayMinus(1));
+  db.prepare(`
+    INSERT INTO todos (text, customer_id, category, deadline, completed)
+    VALUES ('验收测试-内部事务', '', 'internal', ?, 0)
+  `).run(todayMinus(1));
+  db.prepare(`
+    INSERT INTO notes (customer_id, content)
+    VALUES (NULL, '验收测试-未关联速记')
+  `).run();
+  db.prepare(`
+    INSERT INTO opportunities (customer_id, name, next_action, expected_close_date, lost, won, is_archived)
+    VALUES ('cust-opp', '验收测试-报价商机', '验收测试-推进报价', ?, 0, 0, 0)
+  `).run(todayMinus(-7));
+}
+
+test('battle overview ranks deterministic customer actions and preserves unlinked work', async () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-battle-overview-'));
+  const dbPath = path.join(dir, 'test.db');
+  const previousDbPath = process.env.DB_PATH;
+  const previousAiProvider = process.env.AI_PROVIDER;
+  const modules = loadDashboardModules(dbPath);
+  const app = await startDashboardApp(modules.router);
+
+  try {
+    process.env.AI_PROVIDER = 'disabled';
+    seedBattleData(modules.db);
+
+    const result = modules.service.getBattleOverview();
+
+    assert.deepEqual(result.battleQueue.map(item => item.customerName), [
+      '验收测试-逾期待办客户',
+      '验收测试-风险客户',
+      '验收测试-冷淡客户',
+      '验收测试-商机动作客户',
+    ]);
+    assert.equal(result.battleQueue[0].signal, 'overdue_todo');
+    assert.equal(result.battleQueue[0].nextAction, '验收测试-逾期回访');
+    assert.equal(result.actionFallback.some(item => item.kind === 'todo' && item.category === 'internal'), true);
+    assert.equal(result.actionFallback.some(item => item.kind === 'note' && !item.customerId), true);
+    assert.equal(result.kpis.activeCustomers >= 4, true);
+    assert.equal(result.kpis.activeOpportunities >= 1, true);
+    assert.equal(result.kpis.fiscalYearProgress, 50);
+    assert.equal(result.battleQueue.length > 0, true);
+
+    const response = await fetch(`${app.baseUrl}/battle-overview`);
+    const body = await response.json();
+    assert.equal(response.status, 200);
+    assert.equal(body.success, true);
+    assert.deepEqual(body.data.battleQueue.map(item => item.customerName), result.battleQueue.map(item => item.customerName));
+  } finally {
+    await app.close();
+    modules.db.close();
+    if (previousDbPath === undefined) delete process.env.DB_PATH;
+    else process.env.DB_PATH = previousDbPath;
+    if (previousAiProvider === undefined) delete process.env.AI_PROVIDER;
+    else process.env.AI_PROVIDER = previousAiProvider;
+    resetModules();
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
+
+test('battle overview includes active internal and personal-review todos without requiring a due date', () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-battle-overview-'));
+  const dbPath = path.join(dir, 'test.db');
+  const previousDbPath = process.env.DB_PATH;
+  const modules = loadDashboardModules(dbPath);
+
+  try {
+    modules.db.prepare(`
+      INSERT INTO todos (text, customer_id, category, deadline, completed)
+      VALUES ('验收测试-未排期内部事务', '', 'internal', '', 0)
+    `).run();
+    modules.db.prepare(`
+      INSERT INTO todos (text, customer_id, category, deadline, completed)
+      VALUES ('验收测试-未来个人复盘', '', 'personal_review', ?, 0)
+    `).run(todayMinus(-1));
+    modules.db.prepare(`
+      INSERT INTO todos (text, customer_id, category, deadline, completed)
+      VALUES ('验收测试-逾期内部事务', '', 'internal', ?, 0)
+    `).run(todayMinus(1));
+
+    const fallbackTodos = modules.service.getBattleOverview().actionFallback
+      .filter((item) => item.kind === 'todo');
+
+    assert.deepEqual(fallbackTodos.map((item) => item.text), [
+      '验收测试-逾期内部事务',
+      '验收测试-未来个人复盘',
+      '验收测试-未排期内部事务',
+    ]);
+    assert.equal(fallbackTodos.find((item) => item.text === '验收测试-逾期内部事务').overdue, true);
+    assert.equal(fallbackTodos.find((item) => item.text === '验收测试-未来个人复盘').overdue, false);
+    assert.equal(fallbackTodos.find((item) => item.text === '验收测试-未排期内部事务').overdue, false);
+  } finally {
+    modules.db.close();
+    if (previousDbPath === undefined) delete process.env.DB_PATH;
+    else process.env.DB_PATH = previousDbPath;
+    resetModules();
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
diff --git a/src/features/dashboard/DashboardPage.test.tsx b/src/features/dashboard/DashboardPage.test.tsx
new file mode 100644
index 0000000..89e51c1
--- /dev/null
+++ b/src/features/dashboard/DashboardPage.test.tsx
@@ -0,0 +1,93 @@
+import { fireEvent, render, screen } from '@testing-library/react'
+import type { ReactNode } from 'react'
+import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
+import { describe, expect, it, vi } from 'vitest'
+import * as api from '@/lib/api'
+import { DashboardPage } from './DashboardPage'
+
+vi.mock('recharts', () => ({
+  BarChart: ({ children }: { children?: ReactNode }) => <>{children}</>,
+  Bar: () => null,
+  CartesianGrid: () => null,
+  ResponsiveContainer: ({ children }: { children?: ReactNode }) => <>{children}</>,
+  Tooltip: () => null,
+  XAxis: () => null,
+  YAxis: () => null,
+}))
+
+vi.mock('@/lib/api', async importOriginal => ({
+  ...await importOriginal<typeof import('@/lib/api')>(),
+  getBattleOverview: vi.fn(),
+}))
+
+const overview: api.BattleOverview = {
+  kpis: { fiscalYearProgress: 56, activeCustomers: 4, activeOpportunities: 1, pendingTodos: 2, riskSignals: 1 },
+  battleQueue: [{
+    customerId: 'cust-overdue',
+    customerName: '验收测试-逾期待办客户',
+    reason: '逾期客户跟进',
+    nextAction: '验收测试-逾期回访',
+    signal: 'overdue_todo',
+  }],
+  actionFallback: [{ id: 7, kind: 'todo', text: '验收测试-内部事务', category: 'internal', overdue: true }],
+  analytics: { revenueByYear: [], opportunityStages: [], riskCustomers: [], coldCustomers: [] },
+  sourceErrors: [],
+}
+
+function renderPage(onCustClick = vi.fn()) {
+  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
+  return render(
+    <QueryClientProvider client={queryClient}>
+      <DashboardPage
+      customers={[]}
+      custLoading={false}
+      custError={null}
+      onRetry={vi.fn()}
+      todos={[]}
+      todoData={{ todos: [], loading: false, error: null, reload: vi.fn(), setTodos: vi.fn() } as never}
+      onCustClick={onCustClick}
+      pipeStages={[]}
+      />
+    </QueryClientProvider>,
+  )
+}
+
+describe('DashboardPage battle overview', () => {
+  it('renders the battle queue, action fallback, and lower analytics first', async () => {
+    vi.mocked(api.getBattleOverview).mockResolvedValue({ success: true, data: overview })
+    const onCustClick = vi.fn()
+    renderPage(onCustClick)
+
+    expect(await screen.findByRole('heading', { name: '战情总览' })).toBeInTheDocument()
+    expect(screen.getByText('验收测试-逾期待办客户')).toBeInTheDocument()
+    expect(screen.getByText('验收测试-逾期回访')).toBeInTheDocument()
+    expect(screen.getByText('行动清单')).toBeInTheDocument()
+    expect(screen.getByText('验收测试-内部事务')).toBeInTheDocument()
+    expect(screen.getByText('详细统计')).toBeInTheDocument()
+
+    fireEvent.click(screen.getByText('验收测试-逾期待办客户'))
+    expect(onCustClick).toHaveBeenCalledWith('cust-overdue')
+  })
+
+  it('retains the queue and shows a local warning when analytics fail', async () => {
+    vi.mocked(api.getBattleOverview).mockResolvedValue({
+      success: true,
+      data: { ...overview, sourceErrors: ['analytics unavailable'] },
+    })
+    renderPage()
+
+    expect(await screen.findByText('验收测试-逾期待办客户')).toBeInTheDocument()
+    expect(screen.getByText(/analytics unavailable/)).toBeInTheDocument()
+  })
+
+  it('keeps the action fallback visible when the battle queue is empty', async () => {
+    vi.mocked(api.getBattleOverview).mockResolvedValue({
+      success: true,
+      data: { ...overview, battleQueue: [] },
+    })
+    renderPage()
+
+    expect(await screen.findByText('验收测试-内部事务')).toBeInTheDocument()
+    expect(screen.getByText('行动清单')).toBeInTheDocument()
+  })
+})
diff --git a/src/features/dashboard/DashboardPage.tsx b/src/features/dashboard/DashboardPage.tsx
index e9b6c53..542a65d 100644
--- a/src/features/dashboard/DashboardPage.tsx
+++ b/src/features/dashboard/DashboardPage.tsx
@@ -1,322 +1,240 @@
-import { useState, type CSSProperties, type Dispatch, type KeyboardEvent, type SetStateAction } from 'react'
-import { AlertTriangle, BarChart3, CheckSquare, Clock, GitBranch, Trash2 } from 'lucide-react'
-import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, ResponsiveContainer } from 'recharts'
-import { FY_TARGET, PIPE_STAGES } from '@/lib/data'
+import { useState, type Dispatch, type KeyboardEvent, type SetStateAction } from 'react'
+import { AlertTriangle, BarChart3, CheckSquare, Clock, Edit3, GitBranch, StickyNote, Trash2 } from 'lucide-react'
+import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
 import * as api from '@/lib/api'
-import type { Customer, PipelineStageSummary, Todo as TodoItem, TodoCategory } from '@/lib/api'
-import { daysSince, fmtK } from '@/lib/utils'
+import { useBattleOverview } from '@/hooks/useCrmQueries'
+import type { BattleActionItem, Customer, PipelineStageSummary, Todo as TodoItem, TodoCategory } from '@/lib/api'
 import { Button } from '@/components/ui/button'
-import { DataState, EmptyState, LoadError } from '@/components/common/AppStates'
+import { EmptyState, LoadError } from '@/components/common/AppStates'
 
 type DashboardTodoData = {
   todos: TodoItem[]
   loading: boolean
   error: string | null
   reload: () => void
   setTodos: Dispatch<SetStateAction<TodoItem[]>>
 }
 
+type DashboardProps = {
+  customers: Customer[]
+  custLoading: boolean
+  custError: string | null
+  onRetry: () => void
+  todos: TodoItem[]
+  todoData: DashboardTodoData
+  onCustClick: (id: string) => void
+  pipeStages: PipelineStageSummary[]
+}
+
 const TODO_CATEGORY_LABELS: Record<TodoCategory, string> = {
   customer_followup: '客户跟进',
   internal: '内部事务',
   personal_review: '个人复盘',
 }
 
-/* ═══════════════════════ PAGE 1: DASHBOARD ═════════════════════ */
-export function DashboardPage({ customers, custLoading, custError, onRetry, todos, todoData, onCustClick, pipeStages }: {
-  customers: Customer[]; custLoading: boolean; custError: string | null; onRetry: () => void;
-  todos: TodoItem[]; todoData: DashboardTodoData;
-  onCustClick: (id: string) => void; pipeStages: PipelineStageSummary[];
-}) {
+function localFallback(todos: TodoItem[]): BattleActionItem[] {
+  return todos
+    .filter(todo => !todo.completed && (todo.category === 'internal' || todo.category === 'personal_review'))
+    .map(todo => ({
+      id: todo.id,
+      kind: 'todo' as const,
+      text: todo.text,
+      category: todo.category,
+      customerId: todo.customerId,
+      dueAt: todo.deadline,
+    }))
+}
+
+export function DashboardPage({ customers, custLoading, custError, onRetry, todos, todoData, onCustClick, pipeStages }: DashboardProps) {
+  const { overview, loading: overviewLoading, error: overviewError, reload: reloadOverview } = useBattleOverview()
   const [newTodoText, setNewTodoText] = useState('')
+  const [newTodoCategory, setNewTodoCategory] = useState<TodoCategory>('internal')
   const [editingTodoId, setEditingTodoId] = useState<number | null>(null)
   const [editTodoText, setEditTodoText] = useState('')
-  const [todoFilter, setTodoFilter] = useState<'pending' | 'completed'>('pending')
-  const [newTodoCategory, setNewTodoCategory] = useState<TodoCategory>('customer_followup')
 
-  const activeCusts = customers.filter(c => !c.isGroup)
-  const totalCY = activeCusts.reduce((s, c) => s + (c.salesData?.CY_YTD || 0), 0)
-  const activeCount = activeCusts.filter(c => (c.salesData?.CY_YTD || 0) > 0).length
-  const pipeCount = activeCusts.reduce((s, c) => s + (c.pipeline?.length || 0), 0)
-  const fyPct = Math.min(100, Math.round(totalCY / FY_TARGET * 100))
-
-  // Pending todos
-  const pendingTodos = todos.filter(t => !t.completed)
-
-  // Revenue chart data — use full customer names
-  const chartData = activeCusts
-    .filter(c => (c.salesData?.CY_YTD || 0) > 0 || (c.salesData?.PY || 0) > 0)
-    .map(c => ({
-      name: c.name,
-      cy: c.salesData?.CY_YTD || 0,
-      py: c.salesData?.PY_YTD || c.salesData?.PY || 0,
-    }))
-    .sort((a, b) => b.cy - a.cy)
+  const fallback = overview?.actionFallback?.length ? overview.actionFallback : localFallback(todos)
+  const analytics = overview?.analytics
+  const revenueByYear = (analytics?.revenueByYear ?? []).map(row => row as { name: string; cy: number; py: number })
+  const opportunityStages = (analytics?.opportunityStages ?? []).map(row => row as { stage: number; count: number })
+  const riskCustomers = (analytics?.riskCustomers ?? []).map(row => row as { id: string; name: string; risk?: string })
+  const coldCustomers = (analytics?.coldCustomers ?? []).map(row => row as { id: string; name: string; last_visit?: string })
+  const kpis = overview?.kpis ?? {
+    fiscalYearProgress: 0,
+    activeCustomers: customers.filter(customer => !customer.isGroup).length,
+    activeOpportunities: pipeStages.reduce((count, stage) => count + stage.count, 0),
+    pendingTodos: todos.filter(todo => !todo.completed).length,
+    riskSignals: customers.filter(customer => customer.risk).length,
+  }
 
-  // Risk alerts
-  const riskCusts = activeCusts.filter(c => c.risk)
-  const coldCusts = activeCusts.filter(c => c.lastVisit && daysSince(c.lastVisit) > 14)
+  const refreshOverview = () => {
+    reloadOverview()
+    onRetry()
+  }
 
-  // Add todo (optimistic)
-  const handleAddTodo = async (e: KeyboardEvent) => {
-    if (e.key === 'Enter' && newTodoText.trim()) {
-      const tempId = Date.now()
-      const optimistic: TodoItem = {
-        id: tempId,
-        text: newTodoText.trim(),
-        category: newTodoCategory,
-        completed: false,
-        createdAt: new Date().toISOString(),
-      }
-      setNewTodoText('')
-      todoData.setTodos(prev => [optimistic, ...prev])
-      try {
-        const res = await api.createTodo({ text: optimistic.text, category: optimistic.category })
-        todoData.setTodos(prev => prev.map(t => t.id === tempId ? res.data : t))
-      } catch (err) {
-        console.error('Failed to add todo:', err)
-        todoData.setTodos(prev => prev.filter(t => t.id !== tempId))
-      }
+  const handleAddTodo = async (event: KeyboardEvent<HTMLInputElement>) => {
+    if (event.key !== 'Enter' || !newTodoText.trim()) return
+    const tempId = Date.now()
+    const optimistic: TodoItem = {
+      id: tempId,
+      text: newTodoText.trim(),
+      category: newTodoCategory,
+      completed: false,
+      createdAt: new Date().toISOString(),
+    }
+    setNewTodoText('')
+    todoData.setTodos(current => [optimistic, ...current])
+    try {
+      const result = await api.createTodo({ text: optimistic.text, category: optimistic.category })
+      todoData.setTodos(current => current.map(todo => todo.id === tempId ? result.data : todo))
+      reloadOverview()
+    } catch (error) {
+      console.error('Failed to add todo:', error)
+      todoData.setTodos(current => current.filter(todo => todo.id !== tempId))
     }
   }
 
-  // Toggle todo (optimistic)
   const handleToggleTodo = async (todo: TodoItem) => {
-    todoData.setTodos(prev => prev.map(t => t.id === todo.id ? { ...t, completed: !t.completed, completedAt: !t.completed ? new Date().toISOString() : undefined } : t))
+    todoData.setTodos(current => current.map(item => item.id === todo.id ? { ...item, completed: !todo.completed } : item))
     try {
       await api.updateTodo(todo.id, { completed: !todo.completed })
-    } catch (err) {
-      console.error('Failed to toggle todo:', err)
-      todoData.setTodos(prev => prev.map(t => t.id === todo.id ? { ...t, completed: todo.completed } : t))
+      reloadOverview()
+    } catch (error) {
+      console.error('Failed to toggle todo:', error)
+      todoData.setTodos(current => current.map(item => item.id === todo.id ? { ...item, completed: todo.completed } : item))
     }
   }
 
-  // Delete todo (optimistic)
   const handleDeleteTodo = async (id: number) => {
     const backup = todoData.todos
-    todoData.setTodos(prev => prev.filter(t => t.id !== id))
+    todoData.setTodos(current => current.filter(todo => todo.id !== id))
     try {
       await api.deleteTodo(id)
-    } catch (err) {
-      console.error('Failed to delete todo:', err)
+      reloadOverview()
+    } catch (error) {
+      console.error('Failed to delete todo:', error)
       todoData.setTodos(backup)
     }
   }
 
-  // Edit todo text (optimistic)
   const handleEditTodo = async (todo: TodoItem) => {
-    if (editTodoText.trim() && editTodoText.trim() !== todo.text) {
-      const oldText = todo.text
-      todoData.setTodos(prev => prev.map(t => t.id === todo.id ? { ...t, text: editTodoText.trim() } : t))
-      setEditingTodoId(null)
-      setEditTodoText('')
-      try {
-        await api.updateTodo(todo.id, { text: editTodoText.trim() })
-      } catch (err) {
-        console.error('Failed to edit todo:', err)
-        todoData.setTodos(prev => prev.map(t => t.id === todo.id ? { ...t, text: oldText } : t))
-      }
-    } else {
-      setEditingTodoId(null)
-      setEditTodoText('')
+    const text = editTodoText.trim()
+    setEditingTodoId(null)
+    setEditTodoText('')
+    if (!text || text === todo.text) return
+    todoData.setTodos(current => current.map(item => item.id === todo.id ? { ...item, text } : item))
+    try {
+      await api.updateTodo(todo.id, { text })
+      reloadOverview()
+    } catch (error) {
+      console.error('Failed to edit todo:', error)
+      todoData.setTodos(current => current.map(item => item.id === todo.id ? { ...item, text: todo.text } : item))
     }
   }
 
   return (
     <>
-      <div className="page-header" data-qoder-id="qel-page-header-ce493f65" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-header-ce493f65&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;page-header&quot;,&quot;loc&quot;:{&quot;line&quot;:305,&quot;column&quot;:7}}">
-        <h1 className="page-title" data-qoder-id="qel-page-title-b9db0547" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-title-b9db0547&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;page-title&quot;,&quot;loc&quot;:{&quot;line&quot;:306,&quot;column&quot;:9}}">仪表盘</h1>
-        <p className="page-subtitle" data-qoder-id="qel-page-subtitle-c00438e1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-subtitle-c00438e1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;page-subtitle&quot;,&quot;loc&quot;:{&quot;line&quot;:307,&quot;column&quot;:9}}">年度目标 {fyPct}% · {fmtK(totalCY)} / {FY_TARGET.toLocaleString()}K · {activeCount} 个活跃客户 · {pipeCount} 个商机</p>
+      <div className="page-header">
+        <h1 className="page-title">{overviewLoading ? '加载战情' : '战情总览'}</h1>
+        <p className="page-subtitle">聚焦今天必须推进的客户战役与待处理行动。</p>
       </div>
 
-      <DataState loading={custLoading} error={custError} onRetry={onRetry} data-qoder-id="qel-datastate-4ccfac55" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-datastate-4ccfac55&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;datastate&quot;,&quot;loc&quot;:{&quot;line&quot;:310,&quot;column&quot;:7}}">
-      <div className="page-body" data-qoder-id="qel-page-body-b6a94011" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-body-b6a94011&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;page-body&quot;,&quot;loc&quot;:{&quot;line&quot;:311,&quot;column&quot;:7}}">
-        {/* KPI Cards */}
-        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, marginBottom: 32 }} data-qoder-id="qel-div-35f47543" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-35f47543&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:313,&quot;column&quot;:9}}">
+      <div className="page-body">
+        {(overviewError || custError) && (
+          <div className="card" role="alert" style={{ marginBottom: 16, borderColor: 'var(--status-warning)' }}>
+            <AlertTriangle size={16} style={{ color: 'var(--status-warning)', verticalAlign: 'text-bottom', marginRight: 8 }} />
+            {overviewError || custError}
+            <Button variant="ghost" size="sm" onClick={refreshOverview} style={{ marginLeft: 8 }}>重试</Button>
+          </div>
+        )}
+        {overview?.sourceErrors.map(error => (
+          <div key={error} className="card" role="alert" style={{ marginBottom: 12, borderColor: 'var(--status-warning)', fontSize: 13 }}>
+            <AlertTriangle size={14} style={{ color: 'var(--status-warning)', verticalAlign: 'text-bottom', marginRight: 8 }} />
+            {error}
+          </div>
+        ))}
+
+        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12, marginBottom: 20 }}>
           {[
-            { label: '年度订单', value: fmtK(totalCY), sub: `完成 ${fyPct}%`, color: 'var(--accent)' },
-            { label: '活跃客户', value: String(activeCount), sub: '有 YTD 订单', color: 'var(--status-success)' },
-            { label: '活跃商机', value: String(pipeCount), sub: 'Pipeline 项目', color: 'var(--status-warning)' },
-            { label: '待办事项', value: String(pendingTodos.length), sub: `共 ${todos.length} 项`, color: 'var(--status-info)' },
+            { label: '年度进度', value: `${kpis.fiscalYearProgress}%`, color: 'var(--accent)' },
+            { label: '活跃客户', value: String(kpis.activeCustomers), color: 'var(--status-success)' },
+            { label: '活跃商机', value: String(kpis.activeOpportunities), color: 'var(--status-warning)' },
+            { label: '待办事项', value: String(kpis.pendingTodos), color: 'var(--status-info)' },
+            { label: '风险信号', value: String(kpis.riskSignals), color: 'var(--status-danger)' },
           ].map(kpi => (
-            <div key={kpi.label} className="kpi-card" style={{ '--kpi-color': kpi.color } as CSSProperties} data-qoder-id="qel-kpi-card-67a64216" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-kpi-card-67a64216&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;kpi-card&quot;,&quot;loc&quot;:{&quot;line&quot;:320,&quot;column&quot;:13}}">
-              <div className="kpi-label" data-qoder-id="qel-kpi-label-7bb8ecef" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-kpi-label-7bb8ecef&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;kpi-label&quot;,&quot;loc&quot;:{&quot;line&quot;:321,&quot;column&quot;:15}}">{kpi.label}</div>
-              <div className="kpi-value" data-qoder-id="qel-kpi-value-19611869" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-kpi-value-19611869&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;kpi-value&quot;,&quot;loc&quot;:{&quot;line&quot;:322,&quot;column&quot;:15}}">{kpi.value}</div>
-              <div className="kpi-sub" data-qoder-id="qel-kpi-sub-5d403d7d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-kpi-sub-5d403d7d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;kpi-sub&quot;,&quot;loc&quot;:{&quot;line&quot;:323,&quot;column&quot;:15}}">{kpi.sub}</div>
+            <div key={kpi.label} className="kpi-card" style={{ '--kpi-color': kpi.color } as React.CSSProperties}>
+              <div className="kpi-label">{kpi.label}</div>
+              <div className="kpi-value">{kpi.value}</div>
             </div>
           ))}
         </div>
 
-        {/* Todos + Revenue Chart */}
-        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 32 }} data-qoder-id="qel-div-38f479fc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-38f479fc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:329,&quot;column&quot;:9}}">
-          {/* Todo List with add/delete/complete/edit */}
-          <div className="card" data-qoder-id="qel-card-3de2cf5c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-3de2cf5c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:331,&quot;column&quot;:11}}">
-            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }} data-qoder-id="qel-div-3ef4836e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-3ef4836e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:332,&quot;column&quot;:13}}">
-              <CheckSquare size={16} style={{ color: 'var(--accent)' }}  data-qoder-id="qel-checksquare-018732da" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-checksquare-018732da&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;checksquare&quot;,&quot;loc&quot;:{&quot;line&quot;:333,&quot;column&quot;:15}}"/>
-              <span style={{ fontSize: 15, fontWeight: 600 }} data-qoder-id="qel-span-e6b3768d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-e6b3768d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:334,&quot;column&quot;:15}}">待办事项</span>
-              <div style={{ display: 'flex', gap: 4, marginLeft: 4 }} data-qoder-id="qel-div-3ef4836e-2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-3ef4836e-2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:353,&quot;column&quot;:15}}">
-                <Button variant={todoFilter === 'pending' ? 'default' : 'ghost'} size="sm"
-                  onClick={() => setTodoFilter('pending')} style={{ fontSize: 12, padding: '2px 10px' }} data-qoder-id="qel-button-40990bba" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-40990bba&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:354,&quot;column&quot;:17}}">当前</Button>
-                <Button variant={todoFilter === 'completed' ? 'default' : 'ghost'} size="sm"
-                  onClick={() => setTodoFilter('completed')} style={{ fontSize: 12, padding: '2px 10px' }} data-qoder-id="qel-button-41990d4d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-41990d4d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:356,&quot;column&quot;:17}}">已完成</Button>
-              </div>
-              <span className="badge badge-teal" style={{ marginLeft: 'auto' }} data-qoder-id="qel-badge-a08bce3d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-badge-a08bce3d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;badge&quot;,&quot;loc&quot;:{&quot;line&quot;:335,&quot;column&quot;:15}}">{pendingTodos.length}/{todos.length}</span>
+        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20, marginBottom: 28 }}>
+          <section className="card" aria-labelledby="battle-queue-title">
+            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
+              <GitBranch size={17} style={{ color: 'var(--accent)' }} />
+              <h2 id="battle-queue-title" style={{ fontSize: 16, margin: 0 }}>今日作战队列</h2>
             </div>
-            {/* Add todo input */}
-            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }} data-qoder-id="qel-div-4514e08b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-4514e08b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:338,&quot;column&quot;:13}}">
-              <select
-                className="search-input"
-                style={{ width: 112, flexShrink: 0 }}
-                value={newTodoCategory}
-                onChange={e => setNewTodoCategory(e.target.value as TodoCategory)}
-                aria-label="待办分类"
-              >
-                {(Object.keys(TODO_CATEGORY_LABELS) as TodoCategory[]).map(category => (
-                  <option key={category} value={category}>{TODO_CATEGORY_LABELS[category]}</option>
+            {overviewLoading || custLoading ? <div className="muted">正在加载战情...</div> : overview?.battleQueue.length ? (
+              <div style={{ display: 'grid', gap: 8 }}>
+                {overview.battleQueue.map(item => (
+                  <button key={item.customerId} type="button" className="action-row" onClick={() => onCustClick(item.customerId)} style={{ cursor: 'pointer', textAlign: 'left', width: '100%', background: 'transparent', border: 0 }}>
+                    <span className={`dot ${item.signal === 'risk' || item.signal === 'overdue_todo' ? 'dot-red' : 'dot-orange'}`} />
+                    <span className="action-row-label">{item.customerName}</span>
+                    <span className="action-row-meta">{item.reason}</span>
+                    <span style={{ display: 'block', gridColumn: '2 / -1', fontSize: 13, color: 'var(--text-secondary)' }}>{item.nextAction}</span>
+                  </button>
                 ))}
-              </select>
-              <input
-                className="search-input"
-                style={{ flex: 1 }}
-                placeholder="输入待办事项，按回车添加..."
-                value={newTodoText}
-                onChange={e => setNewTodoText(e.target.value)}
-                onKeyDown={handleAddTodo}
-               data-qoder-id="qel-search-input-61ee22b5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-search-input-61ee22b5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;search-input&quot;,&quot;loc&quot;:{&quot;line&quot;:339,&quot;column&quot;:15}}"/>
-            </div>
-            <LoadError error={todoData.error} onRetry={todoData.reload} compact={todos.length > 0} />
-            {(() => {
-              const filteredTodos = todoFilter === 'pending'
-                ? todos.filter(t => !t.completed)
-                : todos.filter(t => t.completed)
-              return (
-              <>
-            {filteredTodos.length === 0 && !todoData.loading && (
-              <EmptyState icon={<CheckSquare size={20} />} message={todoFilter === 'pending' ? '暂无待办事项' : '暂无已完成事项'} hint={todoFilter === 'pending' ? '在上方输入框添加待办' : '完成待办后将在此显示'}  data-qoder-id="qel-emptystate-2097824d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-emptystate-2097824d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;emptystate&quot;,&quot;loc&quot;:{&quot;line&quot;:379,&quot;column&quot;:15}}"/>
+              </div>
+            ) : (
+              <EmptyState icon={<GitBranch size={20} />} message="暂无客户战役" hint="行动清单仍可处理未关联事项。" />
             )}
-            {/* Scrollable todo list */}
-            <div style={{ maxHeight: 320, overflowY: 'auto', paddingRight: 4 }} data-qoder-id="qel-div-4814e544" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-4814e544&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:382,&quot;column&quot;:13}}">
-              {filteredTodos.map(t => (
-                <div key={t.id} className="action-row" style={{ gap: 8 }} data-qoder-id="qel-action-row-1391186e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-1391186e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row&quot;,&quot;loc&quot;:{&quot;line&quot;:352,&quot;column&quot;:15}}">
-                  <button
-                    onClick={() => handleToggleTodo(t)}
-                    style={{ width: 18, height: 18, borderRadius: 'var(--radius-xs)', border: `2px solid ${t.completed ? 'var(--status-success)' : 'var(--accent)'}`, background: t.completed ? 'var(--status-success)' : 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
-                   data-qoder-id="qel-button-2a721bbb" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-2a721bbb&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:353,&quot;column&quot;:17}}">
-                    {t.completed && <CheckSquare size={12} style={{ color: 'white' }}  data-qoder-id="qel-checksquare-f9872642" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-checksquare-f9872642&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;checksquare&quot;,&quot;loc&quot;:{&quot;line&quot;:357,&quot;column&quot;:35}}"/>}
-                  </button>
-                  {editingTodoId === t.id ? (
-                    <input
-                      className="search-input"
-                      style={{ flex: 1, padding: '2px 6px', fontSize: 13 }}
-                      value={editTodoText}
-                      onChange={e => setEditTodoText(e.target.value)}
-                      onBlur={() => handleEditTodo(t)}
-                      onKeyDown={e => { if (e.key === 'Enter') handleEditTodo(t); if (e.key === 'Escape') { setEditingTodoId(null); setEditTodoText('') } }}
-                      autoFocus
-                     data-qoder-id="qel-search-input-57ebd460" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-search-input-57ebd460&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;search-input&quot;,&quot;loc&quot;:{&quot;line&quot;:392,&quot;column&quot;:21}}"/>
-                  ) : (
-                    <span
-                      className="action-row-label"
-                      style={{ textDecoration: t.completed ? 'line-through' : 'none', opacity: t.completed ? 0.5 : 1, cursor: 'pointer' }}
-                      onDoubleClick={() => { setEditingTodoId(t.id); setEditTodoText(t.text) }}
-                      data-qoder-id="qel-action-row-label-1ba3c7c9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-label-1ba3c7c9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row-label&quot;,&quot;loc&quot;:{&quot;line&quot;:359,&quot;column&quot;:17}}"
-                    >{t.text}</span>
-                  )}
-                  {t.deadline && <span className={t.deadline === '已过期' ? 'action-row-urgent' : 'action-row-meta'} data-qoder-id="qel-span-4bb65423" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-4bb65423&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:360,&quot;column&quot;:32}}">{t.deadline}</span>}
-                  <span className="action-row-meta">{TODO_CATEGORY_LABELS[t.category]}</span>
-                  {t.createdAt && <span className="action-row-meta" style={{ fontSize: 11 }} data-qoder-id="qel-action-row-meta-fbc8455f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-meta-fbc8455f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row-meta&quot;,&quot;loc&quot;:{&quot;line&quot;:410,&quot;column&quot;:35}}">{t.createdAt.slice(0, 10)}</span>}
-                  <button onClick={() => handleDeleteTodo(t.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-muted)', padding: 2, flexShrink: 0 }} data-qoder-id="qel-button-147437b0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-147437b0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:361,&quot;column&quot;:17}}">
-                    <Trash2 size={12}  data-qoder-id="qel-trash2-bd321cc9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-trash2-bd321cc9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;trash2&quot;,&quot;loc&quot;:{&quot;line&quot;:362,&quot;column&quot;:19}}"/>
-                  </button>
-                </div>
-              ))}
-            </div>
-              </>
-              )
-            })()}
-          </div>
-          <div className="card" data-qoder-id="qel-card-c8f121b7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-c8f121b7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:369,&quot;column&quot;:11}}">
-            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }} data-qoder-id="qel-div-481723db" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-481723db&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:370,&quot;column&quot;:13}}">
-              <BarChart3 size={16} style={{ color: 'var(--accent)' }}  data-qoder-id="qel-barchart3-120405fc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-barchart3-120405fc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;barchart3&quot;,&quot;loc&quot;:{&quot;line&quot;:371,&quot;column&quot;:15}}"/>
-              <span style={{ fontSize: 15, fontWeight: 600 }} data-qoder-id="qel-span-51b65d95" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-51b65d95&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:372,&quot;column&quot;:15}}">客户营收对比</span>
-            </div>
-            <div style={{ maxHeight: 500, overflowY: 'auto' }} data-qoder-id="qel-div-8890c29d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-8890c29d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:426,&quot;column&quot;:13}}">
-            <div style={{ width: '100%', height: Math.max(200, chartData.length * 32) }} data-qoder-id="qel-div-4917256e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-4917256e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:374,&quot;column&quot;:13}}">
-              <ResponsiveContainer width="100%" height="100%" data-qoder-id="qel-responsivecontainer-cf2e17ab" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-responsivecontainer-cf2e17ab&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;responsivecontainer&quot;,&quot;loc&quot;:{&quot;line&quot;:375,&quot;column&quot;:15}}">
-                <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} data-qoder-id="qel-barchart-e711f76e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-barchart-e711f76e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;barchart&quot;,&quot;loc&quot;:{&quot;line&quot;:376,&quot;column&quot;:17}}">
-                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)"  data-qoder-id="qel-cartesiangrid-27a234f5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-cartesiangrid-27a234f5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;cartesiangrid&quot;,&quot;loc&quot;:{&quot;line&quot;:377,&quot;column&quot;:19}}"/>
-                  <XAxis type="number" tickFormatter={(v: number) => `${Math.round(v / 1000)}K`} tick={{ fontSize: 11, fill: 'var(--fg-tertiary)' }}  data-qoder-id="qel-xaxis-f3eafece" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-xaxis-f3eafece&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;xaxis&quot;,&quot;loc&quot;:{&quot;line&quot;:378,&quot;column&quot;:19}}"/>
-                  <YAxis type="category" dataKey="name" width={200} tick={{ fontSize: 11, fill: 'var(--fg-secondary)' }} tickFormatter={(v: string) => v.length > 18 ? v.slice(0, 18) + '…' : v}  data-qoder-id="qel-yaxis-583835d3" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-yaxis-583835d3&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;yaxis&quot;,&quot;loc&quot;:{&quot;line&quot;:379,&quot;column&quot;:19}}"/>
-                  <ReTooltip
-                    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
-                    formatter={(value: unknown, name: unknown) => [fmtK(Number(value)), name === 'cy' ? 'CY YTD' : 'PY YTD']}
-                   data-qoder-id="qel-retooltip-87e99638" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-retooltip-87e99638&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;retooltip&quot;,&quot;loc&quot;:{&quot;line&quot;:380,&quot;column&quot;:19}}"/>
-                  <Bar dataKey="py" fill="var(--border-strong)" radius={[0, 3, 3, 0]} barSize={10} name="py"  data-qoder-id="qel-bar-3ee7b2a5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-bar-3ee7b2a5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;bar&quot;,&quot;loc&quot;:{&quot;line&quot;:384,&quot;column&quot;:19}}"/>
-                  <Bar dataKey="cy" fill="var(--accent)" radius={[0, 3, 3, 0]} barSize={10} name="cy"  data-qoder-id="qel-bar-3de7b112" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-bar-3de7b112&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;bar&quot;,&quot;loc&quot;:{&quot;line&quot;:385,&quot;column&quot;:19}}"/>
-                </BarChart>
-              </ResponsiveContainer>
+          </section>
+
+          <section className="card" aria-labelledby="action-fallback-title">
+            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
+              <CheckSquare size={17} style={{ color: 'var(--accent)' }} />
+              <h2 id="action-fallback-title" style={{ fontSize: 16, margin: 0 }}>行动清单</h2>
             </div>
+            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
+              <select className="search-input" aria-label="待办分类" value={newTodoCategory} onChange={event => setNewTodoCategory(event.target.value as TodoCategory)} style={{ width: 112 }}>
+                {(Object.keys(TODO_CATEGORY_LABELS) as TodoCategory[]).map(category => <option key={category} value={category}>{TODO_CATEGORY_LABELS[category]}</option>)}
+              </select>
+              <input className="search-input" value={newTodoText} onChange={event => setNewTodoText(event.target.value)} onKeyDown={handleAddTodo} placeholder="输入待办事项" />
             </div>
-          </div>
-        </div>
-
-        {/* Pipeline Summary */}
-        <div className="card" style={{ marginBottom: 32 }} data-qoder-id="qel-card-ebb42a3c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-ebb42a3c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:393,&quot;column&quot;:9}}">
-          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }} data-qoder-id="qel-div-8190b798" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-8190b798&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:394,&quot;column&quot;:11}}">
-            <GitBranch size={16} style={{ color: 'var(--accent)' }}  data-qoder-id="qel-gitbranch-7b233ab9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-gitbranch-7b233ab9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;gitbranch&quot;,&quot;loc&quot;:{&quot;line&quot;:395,&quot;column&quot;:13}}"/>
-            <span style={{ fontSize: 15, fontWeight: 600 }} data-qoder-id="qel-span-e2324986" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-e2324986&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:396,&quot;column&quot;:13}}">Pipeline 概览</span>
-          </div>
-          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 12 }} data-qoder-id="qel-div-828e7a94" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-828e7a94&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:398,&quot;column&quot;:11}}">
-            {PIPE_STAGES.map(stage => {
-              const stageData = pipeStages.find(s => s.num === stage.num)
-              const count = stageData?.count || 0
-              return (
-                <div key={stage.num} style={{ textAlign: 'center' }} data-qoder-id="qel-div-838e7c27" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-838e7c27&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:403,&quot;column&quot;:17}}">
-                  <div style={{ fontSize: 28, fontWeight: 700, color: stage.color, marginBottom: 4 }} data-qoder-id="qel-div-848e7dba" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-848e7dba&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:404,&quot;column&quot;:19}}">{count}</div>
-                  <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--fg-tertiary)' }} data-qoder-id="qel-div-858e7f4d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-858e7f4d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:405,&quot;column&quot;:19}}">{stage.name}</div>
+            <LoadError error={todoData.error} onRetry={todoData.reload} compact={fallback.length > 0} />
+            {fallback.length ? <div style={{ display: 'grid', gap: 6 }}>
+              {fallback.map(item => {
+                if (item.kind === 'note') {
+                  return <div key={item.id} className="action-row"><StickyNote size={15} /><span className="action-row-label">{item.text}</span><span className="action-row-meta">未关联速记</span></div>
+                }
+                const todo = todos.find(candidate => candidate.id === item.id) ?? {
+                  id: Number(item.id), text: item.text, category: item.category ?? 'internal', completed: false, createdAt: '', customerId: item.customerId,
+                }
+                return <div key={item.id} className="action-row" style={{ gap: 8 }}>
+                  <button type="button" aria-label={`完成 ${todo.text}`} onClick={() => handleToggleTodo(todo)} style={{ width: 18, height: 18, padding: 0, border: '2px solid var(--accent)', background: 'transparent', cursor: 'pointer' }} />
+                  {editingTodoId === todo.id ? <input className="search-input" autoFocus value={editTodoText} onChange={event => setEditTodoText(event.target.value)} onBlur={() => handleEditTodo(todo)} onKeyDown={event => { if (event.key === 'Enter') handleEditTodo(todo); if (event.key === 'Escape') setEditingTodoId(null) }} /> : <span className="action-row-label">{todo.text}</span>}
+                  <span className="action-row-meta">{TODO_CATEGORY_LABELS[todo.category]}{item.overdue ? ' · 已逾期' : ''}</span>
+                  <button type="button" aria-label={`编辑 ${todo.text}`} onClick={() => { setEditingTodoId(todo.id); setEditTodoText(todo.text) }} style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 2 }}><Edit3 size={15} /></button>
+                  <button type="button" aria-label={`删除 ${todo.text}`} onClick={() => handleDeleteTodo(todo.id)} style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 2, color: 'var(--status-danger)' }}><Trash2 size={15} /></button>
                 </div>
-              )
-            })}
-          </div>
+              })}
+            </div> : <EmptyState icon={<CheckSquare size={20} />} message="暂无行动事项" hint="可在上方新增内部事务或个人复盘。" />}
+          </section>
         </div>
 
-        {/* Alerts */}
-        {(riskCusts.length > 0 || coldCusts.length > 0) && (
-          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }} data-qoder-id="qel-div-7e8e7448" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-7e8e7448&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:414,&quot;column&quot;:11}}">
-            {riskCusts.length > 0 && (
-              <div className="card" data-qoder-id="qel-card-eab66740" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-eab66740&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:416,&quot;column&quot;:15}}">
-                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }} data-qoder-id="qel-div-808e776e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-808e776e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:417,&quot;column&quot;:17}}">
-                  <AlertTriangle size={16} style={{ color: 'var(--status-danger)' }}  data-qoder-id="qel-alerttriangle-07dfc849" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-alerttriangle-07dfc849&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;alerttriangle&quot;,&quot;loc&quot;:{&quot;line&quot;:418,&quot;column&quot;:19}}"/>
-                  <span style={{ fontSize: 15, fontWeight: 600 }} data-qoder-id="qel-span-dd300310" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-dd300310&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:419,&quot;column&quot;:19}}">风险提醒</span>
-                </div>
-                {riskCusts.map(c => (
-                  <div key={c.id} className="action-row" style={{ cursor: 'pointer' }} onClick={() => onCustClick(c.id)} data-qoder-id="qel-action-row-70d7b1b1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-70d7b1b1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row&quot;,&quot;loc&quot;:{&quot;line&quot;:422,&quot;column&quot;:19}}">
-                    <div className="dot dot-red"  data-qoder-id="qel-dot-8b23a9e7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-dot-8b23a9e7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;dot&quot;,&quot;loc&quot;:{&quot;line&quot;:423,&quot;column&quot;:21}}"/>
-                    <span className="action-row-label" data-qoder-id="qel-action-row-label-f89affac" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-label-f89affac&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row-label&quot;,&quot;loc&quot;:{&quot;line&quot;:424,&quot;column&quot;:21}}">{c.name}</span>
-                    <span style={{ fontSize: 12, color: 'var(--status-danger)' }} data-qoder-id="qel-span-59378209" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-59378209&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:425,&quot;column&quot;:21}}">{c.risk}</span>
-                  </div>
-                ))}
-              </div>
-            )}
-            {coldCusts.length > 0 && (
-              <div className="card" data-qoder-id="qel-card-80af049d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-80af049d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:431,&quot;column&quot;:15}}">
-                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }} data-qoder-id="qel-div-f095e383" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-f095e383&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:432,&quot;column&quot;:17}}">
-                  <Clock size={16} style={{ color: 'var(--status-warning)' }}  data-qoder-id="qel-clock-6367e138" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-clock-6367e138&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;clock&quot;,&quot;loc&quot;:{&quot;line&quot;:433,&quot;column&quot;:19}}"/>
-                  <span style={{ fontSize: 15, fontWeight: 600 }} data-qoder-id="qel-span-5d378855" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-5d378855&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:434,&quot;column&quot;:19}}">冷淡预警</span>
-                </div>
-                {coldCusts.sort((a, b) => daysSince(b.lastVisit!) - daysSince(a.lastVisit!)).slice(0, 5).map(c => (
-                  <div key={c.id} className="action-row" style={{ cursor: 'pointer' }} onClick={() => onCustClick(c.id)} data-qoder-id="qel-action-row-fad4b958" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-fad4b958&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row&quot;,&quot;loc&quot;:{&quot;line&quot;:437,&quot;column&quot;:19}}">
-                    <div className="dot dot-orange"  data-qoder-id="qel-dot-83239d4f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-dot-83239d4f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;dot&quot;,&quot;loc&quot;:{&quot;line&quot;:438,&quot;column&quot;:21}}"/>
-                    <span className="action-row-label" data-qoder-id="qel-action-row-label-009b0c44" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-label-009b0c44&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row-label&quot;,&quot;loc&quot;:{&quot;line&quot;:439,&quot;column&quot;:21}}">{c.name}</span>
-                    <span className="action-row-meta" data-qoder-id="qel-action-row-meta-236901d5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-meta-236901d5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row-meta&quot;,&quot;loc&quot;:{&quot;line&quot;:440,&quot;column&quot;:21}}">{daysSince(c.lastVisit!)}天</span>
-                  </div>
-                ))}
-              </div>
-            )}
+        <section aria-labelledby="analytics-title">
+          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
+            <BarChart3 size={18} style={{ color: 'var(--accent)' }} />
+            <h2 id="analytics-title" style={{ fontSize: 17, margin: 0 }}>详细统计</h2>
           </div>
-        )}
+          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20 }}>
+            <div className="card"><h3 style={{ fontSize: 15, marginTop: 0 }}>年度收入</h3><div style={{ height: 220 }}><ResponsiveContainer><BarChart data={revenueByYear}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" hide /><YAxis /><Tooltip /><Bar dataKey="cy" fill="var(--accent)" /><Bar dataKey="py" fill="var(--status-info)" /></BarChart></ResponsiveContainer></div></div>
+            <div className="card"><h3 style={{ fontSize: 15, marginTop: 0 }}>商机阶段</h3>{opportunityStages.length ? opportunityStages.map(stage => <div key={stage.stage} className="action-row"><span className="action-row-label">阶段 {stage.stage}</span><span className="action-row-meta">{stage.count}</span></div>) : <EmptyState icon={<GitBranch size={20} />} message="暂无活跃商机" />}</div>
+            <div className="card"><h3 style={{ fontSize: 15, marginTop: 0 }}>风险客户</h3>{riskCustomers.length ? riskCustomers.map(customer => <button key={customer.id} type="button" className="action-row" onClick={() => onCustClick(customer.id)} style={{ background: 'transparent', border: 0, width: '100%', cursor: 'pointer', textAlign: 'left' }}><span className="dot dot-red" /><span className="action-row-label">{customer.name}</span><span className="action-row-meta">{customer.risk || '风险信号'}</span></button>) : <EmptyState icon={<AlertTriangle size={20} />} message="暂无风险客户" />}</div>
+            <div className="card"><h3 style={{ fontSize: 15, marginTop: 0 }}>冷淡客户</h3>{coldCustomers.length ? coldCustomers.map(customer => <button key={customer.id} type="button" className="action-row" onClick={() => onCustClick(customer.id)} style={{ background: 'transparent', border: 0, width: '100%', cursor: 'pointer', textAlign: 'left' }}><Clock size={15} /><span className="action-row-label">{customer.name}</span><span className="action-row-meta">{customer.last_visit}</span></button>) : <EmptyState icon={<Clock size={20} />} message="暂无冷淡客户" />}</div>
+          </div>
+        </section>
       </div>
-      </DataState>
     </>
   )
 }
diff --git a/src/features/query-errors.test.tsx b/src/features/query-errors.test.tsx
index 38811b0..6116e73 100644
--- a/src/features/query-errors.test.tsx
+++ b/src/features/query-errors.test.tsx
@@ -1,18 +1,26 @@
 import type { ReactNode } from 'react'
 import { fireEvent, render, screen } from '@testing-library/react'
 import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
 import { describe, expect, it, vi } from 'vitest'
 import type { PipelineStageSummary, Todo } from '@/lib/api'
 import { DashboardPage } from './dashboard/DashboardPage'
 import { PipelinePage } from './pipeline/PipelinePage'
 
+vi.mock('@/lib/api', async importOriginal => ({
+  ...await importOriginal<typeof import('@/lib/api')>(),
+  getBattleOverview: vi.fn().mockResolvedValue({ success: true, data: {
+    kpis: { fiscalYearProgress: 0, activeCustomers: 0, activeOpportunities: 0, pendingTodos: 0, riskSignals: 0 },
+    battleQueue: [], actionFallback: [], analytics: { revenueByYear: [], opportunityStages: [], riskCustomers: [], coldCustomers: [] }, sourceErrors: [],
+  } }),
+}))
+
 vi.mock('recharts', () => ({
   BarChart: ({ children }: { children?: ReactNode }) => <>{children}</>,
   Bar: () => null,
   XAxis: () => null,
   YAxis: () => null,
   CartesianGrid: () => null,
   Tooltip: () => null,
   ResponsiveContainer: ({ children }: { children?: ReactNode }) => <>{children}</>,
 }))
 
@@ -20,30 +28,31 @@ describe('query error surfaces', () => {
   it('keeps stale todos visible with a retryable error', () => {
     const reload = vi.fn()
     const todo: Todo = {
       id: 1,
       text: 'retained todo',
       completed: false,
       category: 'internal',
       createdAt: '2026-07-15T00:00:00.000Z',
     }
 
-    render(<DashboardPage
+    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
+    render(<QueryClientProvider client={queryClient}><DashboardPage
       customers={[]}
       custLoading={false}
       custError={null}
       onRetry={vi.fn()}
       todos={[todo]}
       todoData={{ todos: [todo], loading: false, error: 'todo unavailable', reload, setTodos: vi.fn() } as never}
       onCustClick={vi.fn()}
       pipeStages={[]}
-    />)
+    /></QueryClientProvider>)
 
     expect(screen.getByText(/todo unavailable/)).toBeInTheDocument()
     expect(screen.getByText('retained todo')).toBeInTheDocument()
     fireEvent.click(screen.getByRole('button', { name: /retry/i }))
     expect(reload).toHaveBeenCalledOnce()
   })
 
   it('keeps stale pipeline stages visible with a retryable error', () => {
     const reload = vi.fn()
     const stages: PipelineStageSummary[] = [{
diff --git a/src/hooks/useCrmQueries.ts b/src/hooks/useCrmQueries.ts
index c28548e..0b555ee 100644
--- a/src/hooks/useCrmQueries.ts
+++ b/src/hooks/useCrmQueries.ts
@@ -1,18 +1,19 @@
 import type { SetStateAction } from 'react'
 import { useQuery, useQueryClient } from '@tanstack/react-query'
 import * as api from '@/lib/api'
-import type { Customer, OpportunityActivity, PipelineItem, PipelineStageSummary, Todo as TodoItem } from '@/lib/api'
+import type { BattleOverview, Customer, OpportunityActivity, PipelineItem, PipelineStageSummary, Todo as TodoItem } from '@/lib/api'
 
 const customerQueryKey = ['customers'] as const
 const todoQueryKey = ['todos', 'all'] as const
 const pipelineQueryKey = ['opportunities', 'summary'] as const
+const battleOverviewQueryKey = ['dashboard', 'battle-overview'] as const
 
 export const opportunityQueryKey = (id: number) => ['opportunity', id] as const
 export const opportunityActivitiesQueryKey = (id: number) => ['opportunity', id, 'activities'] as const
 
 function errorMessage(error: unknown) {
   return error instanceof Error ? error.message : error ? String(error) : null
 }
 
 function applyState<T>(current: T, action: SetStateAction<T>) {
   return typeof action === 'function'
@@ -78,20 +79,37 @@ export function usePipeline() {
     error: errorMessage(query.error),
     reload: async () => {
       await Promise.all([
         queryClient.invalidateQueries({ queryKey: ['opportunities'] }),
         queryClient.invalidateQueries({ queryKey: customerQueryKey }),
       ])
     },
   }
 }
 
+export function useBattleOverview() {
+  const query = useQuery({
+    queryKey: battleOverviewQueryKey,
+    queryFn: async () => {
+      const res = await api.getBattleOverview()
+      return res.data
+    },
+  })
+
+  return {
+    overview: (query.data ?? null) as BattleOverview | null,
+    loading: query.isLoading,
+    error: errorMessage(query.error),
+    reload: () => { void query.refetch() },
+  }
+}
+
 export function useOpportunity(id: number | null) {
   const query = useQuery({
     queryKey: id === null ? ['opportunity', 'none'] : opportunityQueryKey(id),
     queryFn: async () => {
       const res = await api.getOpportunity(id as number)
       return res.data
     },
     enabled: id !== null,
   })
 
diff --git a/src/lib/api.ts b/src/lib/api.ts
index 184f7f6..7c2126d 100644
--- a/src/lib/api.ts
+++ b/src/lib/api.ts
@@ -152,20 +152,61 @@ export interface PipelineStageSummary {
   color: string;
   count: number;
   items: PipelineItem[];
 }
 
 export interface ApiResponse<T> {
   data: T;
   error?: string;
 }
 
+export interface BattleQueueItem {
+  customerId: string;
+  customerName: string;
+  reason: string;
+  nextAction: string;
+  dueAt?: string;
+  signal: 'overdue_todo' | 'today_todo' | 'risk' | 'cold' | 'opportunity' | 'priority';
+  opportunityId?: number;
+  opportunityName?: string;
+}
+
+export interface BattleActionItem {
+  id: number | string;
+  kind: 'todo' | 'note';
+  text: string;
+  category?: 'customer_followup' | 'internal' | 'personal_review';
+  customerId?: string;
+  customerName?: string;
+  dueAt?: string;
+  overdue?: boolean;
+}
+
+export interface BattleOverview {
+  kpis: {
+    fiscalYearProgress: number;
+    activeCustomers: number;
+    activeOpportunities: number;
+    pendingTodos: number;
+    riskSignals: number;
+  };
+  battleQueue: BattleQueueItem[];
+  actionFallback: BattleActionItem[];
+  analytics: {
+    revenueByYear: unknown[];
+    opportunityStages: unknown[];
+    riskCustomers: unknown[];
+    coldCustomers: unknown[];
+  };
+  sourceErrors: string[];
+}
+
 // ─── Fetch Helper ────────────────────────────────────────────
 
 async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
   const method = (options?.method || 'GET').toUpperCase();
   const isWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
   const headers = new Headers(options?.headers);
   if (!headers.has('Content-Type')) {
     headers.set('Content-Type', 'application/json');
   }
 
@@ -194,20 +235,24 @@ async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
 // ─── Customers API ───────────────────────────────────────────
 
 export async function getCustomers(params?: { search?: string; sort?: string }) {
   const qs = new URLSearchParams();
   if (params?.search) qs.set('search', params.search);
   if (params?.sort) qs.set('sort', params.sort);
   const query = qs.toString();
   return fetchApi<ApiResponse<Customer[]>>(`/customers${query ? `?${query}` : ''}`);
 }
 
+export async function getBattleOverview() {
+  return fetchApi<{ success: boolean; data: BattleOverview }>('/dashboard/battle-overview');
+}
+
 export async function getCustomer(id: string) {
   return fetchApi<ApiResponse<Customer>>(`/customers/${id}`);
 }
 
 export async function createCustomer(data: Partial<Customer>) {
   return fetchApi<ApiResponse<Customer>>('/customers', {
     method: 'POST',
     body: JSON.stringify(data),
   });
 }
