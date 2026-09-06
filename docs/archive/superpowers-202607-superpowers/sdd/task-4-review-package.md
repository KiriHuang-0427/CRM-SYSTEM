# Review Package Task 4

Base: d793f05
Head: 3ef0f63

## Commits

3ef0f63 feat: add customer battle room summary and timeline

## Diff Stat

 .superpowers/sdd/task-4-report.md                  |  26 +++
 server/routes/customers.js                         |  12 ++
 server/services/customerBattleRoomService.js       | 139 +++++++++++++
 server/tests/customer-battle-room.test.js          | 219 +++++++++++++++++++++
 .../customers/CustomerDetailModal.test.tsx         |  59 +++++-
 src/features/customers/CustomerDetailModal.tsx     |  52 +++++
 src/lib/api.ts                                     |  50 +++++
 7 files changed, 554 insertions(+), 3 deletions(-)

## Full Diff

diff --git a/.superpowers/sdd/task-4-report.md b/.superpowers/sdd/task-4-report.md
new file mode 100644
index 0000000..d7710ed
--- /dev/null
+++ b/.superpowers/sdd/task-4-report.md
@@ -0,0 +1,26 @@
+# Task 4 Report: Customer Battle Room
+
+## Delivered
+
+- Added `GET /api/customers/:id/battle-room` as a read-only aggregate endpoint.
+- Added a focused service that validates the active customer first, aggregates active contacts, opportunities, battle notes, real todos, notes, and opportunity activity, and returns `sourceErrors` for independently failing optional sources.
+- Added parameterized SQL, archived-record filtering, source and final timeline limits, ISO timestamp normalization, and descending activity ordering.
+- Added typed frontend API support and a TanStack Query customer first-screen summary with real pending todos, unified activity, and a partial-source warning.
+- Preserved existing contacts, sales, quick notes, battle notes, and memory panels below the new first-screen aggregate.
+
+## TDD Evidence
+
+- Backend RED: `npm.cmd run test:backend -- server/tests/customer-battle-room.test.js` failed because `customerBattleRoomService` did not exist.
+- Frontend RED: `npm.cmd run test:frontend -- src/features/customers/CustomerDetailModal.test.tsx` failed because the battle-room summary content was absent.
+- Both focused test suites passed after implementation.
+
+## Verification
+
+- `npm.cmd run test:backend -- server/tests/customer-battle-room.test.js` passed: 51 tests, 0 failures.
+- `npm.cmd run test:frontend -- src/features/customers/CustomerDetailModal.test.tsx` passed: 3 tests, 0 failures.
+- `npm.cmd run build` passed.
+- `npm.cmd run lint` passed.
+
+## Concern
+
+- The production build retains an existing Vite warning for a JavaScript chunk over 500 kB. The build exits successfully; this task does not add a code-splitting change.
diff --git a/server/routes/customers.js b/server/routes/customers.js
index e80c24d..a93c4c5 100644
--- a/server/routes/customers.js
+++ b/server/routes/customers.js
@@ -1,16 +1,17 @@
 const express = require('express');
 const router = express.Router();
 const db = require('../database');
 const validate = require('../middleware/validate');
 const { customer: logCust, contact: logContact } = require('../services/memoryLogger');
 const { createMemory } = require('../services/memoryService');
+const { getCustomerBattleRoom } = require('../services/customerBattleRoomService');
 
 const BATTLE_NOTE_TYPES = new Set(['status', 'strategy', 'insight', 'communication', 'review']);
 const BATTLE_STATUSES = new Set(['', 'focus', 'steady', 'risk', 'wake', 'paused']);
 
 function mapBattleNote(row) {
   return {
     id: row.id,
     customerId: row.customer_id,
     noteType: row.note_type,
     battleStatus: row.battle_status || '',
@@ -127,20 +128,31 @@ router.get('/', (req, res) => {
 
     res.json({ data: customers });
   } catch (err) {
     console.error('[customers] GET error:', err.message);
     res.status(500).json({ error: err.message });
   }
 });
 
 // ─── GET /api/customers/:id/context ─────────────────────────────
 // Aggregated customer context for future AI access (V26.06.06)
+router.get('/:id/battle-room', (req, res) => {
+  try {
+    const room = getCustomerBattleRoom(req.params.id);
+    if (!room) return res.status(404).json({ error: 'Customer not found' });
+    return res.json({ data: room });
+  } catch (err) {
+    console.error('[customers] GET :id/battle-room error:', err.message);
+    return res.status(500).json({ error: err.message });
+  }
+});
+
 router.get('/:id/context', (req, res) => {
   try {
     const { buildCustomerContext } = require('../services/contextBuilder');
     const context = buildCustomerContext(req.params.id);
     if (!context) {
       return res.status(404).json({ error: 'Customer not found' });
     }
     res.json(context);
   } catch (err) {
     console.error('[customers] GET :id/context error:', err.message);
diff --git a/server/services/customerBattleRoomService.js b/server/services/customerBattleRoomService.js
new file mode 100644
index 0000000..26302ff
--- /dev/null
+++ b/server/services/customerBattleRoomService.js
@@ -0,0 +1,139 @@
+const db = require('../database');
+
+const SOURCE_LIMIT = 20;
+const TIMELINE_LIMIT = 30;
+
+function toIsoTimestamp(value) {
+  if (!value) return '';
+  const text = String(value);
+  const date = new Date(/[zZ]$|[+-]\d\d:\d\d$/.test(text) ? text : `${text.replace(' ', 'T')}Z`);
+  return Number.isNaN(date.getTime()) ? text : date.toISOString();
+}
+
+function getOptionalSource(sourceErrors, source, query) {
+  try {
+    return query();
+  } catch (error) {
+    sourceErrors.push({ source, message: error.message });
+    return [];
+  }
+}
+
+function mapTodo(row) {
+  return {
+    id: row.id,
+    text: row.text,
+    customerId: row.customer_id,
+    opportunityId: row.opportunity_id || undefined,
+    opportunityName: row.opportunity_name || undefined,
+    category: row.category,
+    deadline: row.deadline || undefined,
+    completed: !!row.completed,
+    completedAt: toIsoTimestamp(row.completed_at),
+    createdAt: toIsoTimestamp(row.created_at),
+  };
+}
+
+function getCustomerBattleRoom(customerId) {
+  const customer = db.prepare(`
+    SELECT id, name
+    FROM customers
+    WHERE id = ? AND is_archived = 0
+  `).get(customerId);
+  if (!customer) return null;
+
+  const sourceErrors = [];
+  const contacts = getOptionalSource(sourceErrors, 'contacts', () => db.prepare(`
+    SELECT id, name, role, tag, stars
+    FROM contacts
+    WHERE customer_id = ? AND is_archived = 0
+    ORDER BY stars DESC, id DESC
+    LIMIT ?
+  `).all(customer.id, SOURCE_LIMIT));
+  const opportunities = getOptionalSource(sourceErrors, 'opportunities', () => db.prepare(`
+    SELECT id, name, amount, stage, pipe_stage, probability, next_action, blocker, expected_close_date
+    FROM opportunities
+    WHERE customer_id = ? AND is_archived = 0 AND lost = 0 AND won = 0
+    ORDER BY CAST(amount AS REAL) DESC, updated_at DESC, id DESC
+    LIMIT ?
+  `).all(customer.id, SOURCE_LIMIT));
+  const battleNotes = getOptionalSource(sourceErrors, 'battleNotes', () => db.prepare(`
+    SELECT id, battle_status, raw_content, structured_summary, risk_signal, next_action, created_at
+    FROM customer_battle_notes
+    WHERE customer_id = ? AND is_archived = 0
+    ORDER BY created_at DESC, id DESC
+    LIMIT ?
+  `).all(customer.id, SOURCE_LIMIT));
+  const todos = getOptionalSource(sourceErrors, 'todos', () => db.prepare(`
+    SELECT t.id, t.text, t.customer_id, t.opportunity_id, t.category, t.deadline,
+           t.completed, t.completed_at, t.created_at, o.name AS opportunity_name
+    FROM todos t
+    LEFT JOIN opportunities o ON o.id = t.opportunity_id AND o.is_archived = 0
+    WHERE t.customer_id = ? AND t.is_archived = 0
+    ORDER BY t.completed ASC,
+             CASE WHEN t.completed = 0 THEN t.deadline ELSE t.completed_at END DESC,
+             t.id DESC
+    LIMIT ?
+  `).all(customer.id, SOURCE_LIMIT * 2));
+  const notes = getOptionalSource(sourceErrors, 'notes', () => db.prepare(`
+    SELECT id, content, created_at
+    FROM notes
+    WHERE customer_id = ? AND is_archived = 0
+    ORDER BY created_at DESC, id DESC
+    LIMIT ?
+  `).all(customer.id, SOURCE_LIMIT));
+  const opportunityActivities = getOptionalSource(sourceErrors, 'opportunityActivities', () => db.prepare(`
+    SELECT a.id, a.opportunity_id, a.detail, a.created_at, o.name AS opportunity_name
+    FROM opportunity_activities a
+    INNER JOIN opportunities o ON o.id = a.opportunity_id
+      AND o.customer_id = ? AND o.is_archived = 0
+    WHERE a.customer_id = ?
+    ORDER BY a.created_at DESC, a.id DESC
+    LIMIT ?
+  `).all(customer.id, customer.id, SOURCE_LIMIT));
+
+  const recentActivities = [
+    ...battleNotes.map((note) => ({
+      sourceKind: 'battle_note', sourceId: note.id, occurredAt: toIsoTimestamp(note.created_at),
+      summary: note.structured_summary || note.raw_content,
+    })),
+    ...notes.map((note) => ({
+      sourceKind: 'note', sourceId: note.id, occurredAt: toIsoTimestamp(note.created_at), summary: note.content,
+    })),
+    ...opportunityActivities.map((activity) => ({
+      sourceKind: 'opportunity_activity', sourceId: activity.id, occurredAt: toIsoTimestamp(activity.created_at),
+      summary: activity.detail, opportunityId: activity.opportunity_id, opportunityName: activity.opportunity_name,
+    })),
+  ].sort((left, right) => right.occurredAt.localeCompare(left.occurredAt)).slice(0, TIMELINE_LIMIT);
+
+  const latestRisk = battleNotes.find((note) => note.risk_signal?.trim());
+  const latestNextAction = battleNotes.find((note) => note.next_action?.trim());
+  const latestStatus = battleNotes.find((note) => note.battle_status?.trim());
+
+  return {
+    summary: {
+      status: latestStatus?.battle_status || '',
+      largestOpportunity: opportunities[0] ? {
+        id: opportunities[0].id, name: opportunities[0].name, amount: opportunities[0].amount,
+        stage: opportunities[0].stage, pipeStage: opportunities[0].pipe_stage,
+        probability: opportunities[0].probability, nextAction: opportunities[0].next_action,
+        blocker: opportunities[0].blocker, expectedCloseDate: opportunities[0].expected_close_date,
+      } : null,
+      risk: latestRisk?.risk_signal || '',
+      keyContact: contacts[0] ? {
+        id: contacts[0].id, name: contacts[0].name, role: contacts[0].role,
+        tag: contacts[0].tag, stars: contacts[0].stars,
+      } : null,
+      nextAction: latestNextAction?.next_action || '',
+      recentAction: recentActivities[0]?.summary || '',
+    },
+    todos: {
+      pending: todos.filter((todo) => !todo.completed).map(mapTodo),
+      completedRecent: todos.filter((todo) => todo.completed).slice(0, SOURCE_LIMIT).map(mapTodo),
+    },
+    recentActivities,
+    sourceErrors,
+  };
+}
+
+module.exports = { getCustomerBattleRoom };
diff --git a/server/tests/customer-battle-room.test.js b/server/tests/customer-battle-room.test.js
new file mode 100644
index 0000000..a7f44ca
--- /dev/null
+++ b/server/tests/customer-battle-room.test.js
@@ -0,0 +1,219 @@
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
+  '../services/customerBattleRoomService.js',
+  '../routes/customers.js',
+];
+
+function resetModules() {
+  for (const modulePath of isolatedModules) {
+    try {
+      delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
+    } catch {
+      // The RED run intentionally starts before the battle-room modules exist.
+    }
+  }
+}
+
+function loadCustomerModules(dbPath) {
+  process.env.DB_PATH = dbPath;
+  resetModules();
+  return {
+    db: require('../database'),
+    service: require('../services/customerBattleRoomService'),
+    router: require('../routes/customers'),
+  };
+}
+
+async function startCustomerApp(router) {
+  const app = express();
+  app.use(express.json());
+  app.use('/api/customers', router);
+  const server = await new Promise((resolve) => {
+    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
+  });
+  return {
+    baseUrl: `http://127.0.0.1:${server.address().port}/api/customers`,
+    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
+  };
+}
+
+function seedBattleRoomData(db) {
+  db.prepare(`
+    INSERT INTO customers (id, name, color, industry, risk)
+    VALUES (?, ?, 'red', 'acceptance', ?)
+  `).run('cust-battle-room', '验收测试-客户作战室', '验收测试-客户基础风险');
+  db.prepare(`
+    INSERT INTO customers (id, name, color, industry, is_archived)
+    VALUES (?, ?, 'gray', 'acceptance', 1)
+  `).run('cust-archived', '验收测试-已归档客户');
+
+  db.prepare(`
+    INSERT INTO contacts (customer_id, name, role, stars, is_archived)
+    VALUES (?, ?, '采购', ?, ?)
+  `).run('cust-battle-room', '验收测试-普通联系人', 3, 0);
+  db.prepare(`
+    INSERT INTO contacts (customer_id, name, role, stars, is_archived)
+    VALUES (?, ?, '决策', ?, ?)
+  `).run('cust-battle-room', '验收测试-五星联系人', 5, 0);
+  db.prepare(`
+    INSERT INTO contacts (customer_id, name, role, stars, is_archived)
+    VALUES (?, ?, '归档', ?, ?)
+  `).run('cust-battle-room', '验收测试-归档联系人', 5, 1);
+
+  db.prepare(`
+    INSERT INTO opportunities (
+      customer_id, name, amount, pipe_stage, lost, won, is_archived, created_at, updated_at
+    ) VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)
+  `).run('cust-battle-room', '验收测试-普通商机', '120', 2, '2026-07-10T09:00:00.000Z', '2026-07-10T09:00:00.000Z');
+  const largestOpportunity = db.prepare(`
+    INSERT INTO opportunities (
+      customer_id, name, amount, pipe_stage, lost, won, is_archived, created_at, updated_at
+    ) VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)
+  `).run('cust-battle-room', '验收测试-最大商机', '980', 4, '2026-07-11T09:00:00.000Z', '2026-07-11T09:00:00.000Z');
+  const archivedOpportunity = db.prepare(`
+    INSERT INTO opportunities (
+      customer_id, name, amount, pipe_stage, lost, won, is_archived, created_at, updated_at
+    ) VALUES (?, ?, ?, ?, 0, 0, 1, ?, ?)
+  `).run('cust-battle-room', '验收测试-归档商机', '9999', 5, '2026-07-12T09:00:00.000Z', '2026-07-12T09:00:00.000Z');
+
+  db.prepare(`
+    INSERT INTO customer_battle_notes (
+      customer_id, note_type, battle_status, raw_content, structured_summary,
+      risk_signal, next_action, is_archived, created_at, updated_at
+    ) VALUES (?, 'status', 'steady', ?, ?, ?, ?, 0, ?, ?)
+  `).run(
+    'cust-battle-room',
+    '验收测试-较早作战记录',
+    '验收测试-较早摘要',
+    '验收测试-较早风险',
+    '验收测试-较早作战动作',
+    '2026-07-12T09:00:00.000Z',
+    '2026-07-12T09:00:00.000Z',
+  );
+  db.prepare(`
+    INSERT INTO customer_battle_notes (
+      customer_id, note_type, battle_status, raw_content, structured_summary,
+      risk_signal, next_action, is_archived, created_at, updated_at
+    ) VALUES (?, 'status', 'risk', ?, ?, ?, ?, 0, ?, ?)
+  `).run(
+    'cust-battle-room',
+    '验收测试-最新作战记录',
+    '验收测试-最新摘要',
+    '验收测试-最新风险',
+    '验收测试-最新作战动作',
+    '2026-07-14T09:00:00.000Z',
+    '2026-07-14T09:00:00.000Z',
+  );
+  db.prepare(`
+    INSERT INTO customer_battle_notes (
+      customer_id, note_type, battle_status, raw_content, is_archived, created_at, updated_at
+    ) VALUES (?, 'status', 'risk', ?, 1, ?, ?)
+  `).run('cust-battle-room', '验收测试-归档作战记录', '2026-07-15T09:00:00.000Z', '2026-07-15T09:00:00.000Z');
+
+  db.prepare(`
+    INSERT INTO notes (customer_id, content, category, is_archived, created_at)
+    VALUES (?, ?, 'customer_followup', 0, ?)
+  `).run('cust-battle-room', '验收测试-客户速记', '2026-07-13T09:00:00.000Z');
+  db.prepare(`
+    INSERT INTO notes (customer_id, content, category, is_archived, created_at)
+    VALUES (?, ?, 'customer_followup', 1, ?)
+  `).run('cust-battle-room', '验收测试-归档速记', '2026-07-15T09:00:00.000Z');
+
+  db.prepare(`
+    INSERT INTO todos (
+      text, customer_id, opportunity_id, category, deadline, completed, is_archived, created_at
+    ) VALUES (?, ?, ?, 'customer_followup', ?, 0, 0, ?)
+  `).run('验收测试-真实待办', 'cust-battle-room', largestOpportunity.lastInsertRowid, '2026-07-20', '2026-07-13T08:00:00.000Z');
+  db.prepare(`
+    INSERT INTO todos (text, customer_id, category, completed, is_archived, created_at)
+    VALUES (?, ?, 'customer_followup', 0, 1, ?)
+  `).run('验收测试-归档待办', 'cust-battle-room', '2026-07-15T08:00:00.000Z');
+  db.prepare(`
+    INSERT INTO todos (text, customer_id, category, completed, completed_at, is_archived, created_at)
+    VALUES (?, ?, 'customer_followup', 1, ?, 0, ?)
+  `).run('验收测试-已完成待办', 'cust-battle-room', '2026-07-13T10:00:00.000Z', '2026-07-12T08:00:00.000Z');
+
+  db.prepare(`
+    INSERT INTO opportunity_activities (
+      opportunity_id, customer_id, activity_type, detail, metadata_json, created_at
+    ) VALUES (?, ?, 'note', ?, '{}', ?)
+  `).run(largestOpportunity.lastInsertRowid, 'cust-battle-room', '验收测试-商机推进记录', '2026-07-16T09:00:00.000Z');
+  db.prepare(`
+    INSERT INTO opportunity_activities (
+      opportunity_id, customer_id, activity_type, detail, metadata_json, created_at
+    ) VALUES (?, ?, 'note', ?, '{}', ?)
+  `).run(archivedOpportunity.lastInsertRowid, 'cust-battle-room', '验收测试-归档商机活动', '2026-07-17T09:00:00.000Z');
+}
+
+test('customer battle room applies priority rules, excludes archived data, and exposes the read route', async () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-customer-battle-room-'));
+  const dbPath = path.join(dir, 'test.db');
+  const previousDbPath = process.env.DB_PATH;
+  const modules = loadCustomerModules(dbPath);
+  const app = await startCustomerApp(modules.router);
+
+  try {
+    seedBattleRoomData(modules.db);
+
+    const room = modules.service.getCustomerBattleRoom('cust-battle-room');
+    assert.equal(room.summary.largestOpportunity.name, '验收测试-最大商机');
+    assert.equal(room.summary.keyContact.name, '验收测试-五星联系人');
+    assert.equal(room.summary.risk, '验收测试-最新风险');
+    assert.equal(room.summary.nextAction, '验收测试-最新作战动作');
+    assert.deepEqual(room.todos.pending.map((todo) => todo.text), ['验收测试-真实待办']);
+    assert.equal(room.recentActivities.some((item) => item.summary === '验收测试-归档作战记录'), false);
+    assert.equal(room.recentActivities.some((item) => item.summary === '验收测试-归档速记'), false);
+    assert.equal(room.recentActivities.some((item) => item.summary === '验收测试-归档商机活动'), false);
+    assert.deepEqual(
+      room.recentActivities.map((item) => item.occurredAt),
+      [...room.recentActivities.map((item) => item.occurredAt)].sort().reverse(),
+    );
+
+    const response = await fetch(`${app.baseUrl}/cust-battle-room/battle-room`);
+    const body = await response.json();
+    assert.equal(response.status, 200);
+    assert.equal(body.data.summary.largestOpportunity.name, '验收测试-最大商机');
+
+    const missingResponse = await fetch(`${app.baseUrl}/missing-customer/battle-room`);
+    assert.equal(missingResponse.status, 404);
+  } finally {
+    await app.close();
+    modules.db.close();
+    if (previousDbPath === undefined) delete process.env.DB_PATH;
+    else process.env.DB_PATH = previousDbPath;
+    resetModules();
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
+
+test('customer battle room keeps available data when an optional source fails', () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-customer-battle-room-'));
+  const dbPath = path.join(dir, 'test.db');
+  const previousDbPath = process.env.DB_PATH;
+  const modules = loadCustomerModules(dbPath);
+
+  try {
+    seedBattleRoomData(modules.db);
+    modules.db.exec('DROP TABLE notes');
+
+    const room = modules.service.getCustomerBattleRoom('cust-battle-room');
+    assert.equal(room.summary.largestOpportunity.name, '验收测试-最大商机');
+    assert.equal(room.todos.pending[0].text, '验收测试-真实待办');
+    assert.equal(room.sourceErrors.some((error) => error.source === 'notes'), true);
+  } finally {
+    modules.db.close();
+    if (previousDbPath === undefined) delete process.env.DB_PATH;
+    else process.env.DB_PATH = previousDbPath;
+    resetModules();
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
diff --git a/src/features/customers/CustomerDetailModal.test.tsx b/src/features/customers/CustomerDetailModal.test.tsx
index a6904a2..6eddeee 100644
--- a/src/features/customers/CustomerDetailModal.test.tsx
+++ b/src/features/customers/CustomerDetailModal.test.tsx
@@ -1,28 +1,41 @@
-import { fireEvent, render, screen, waitFor } from '@testing-library/react'
+import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
+import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
 import { beforeEach, describe, expect, it, vi } from 'vitest'
 import * as api from '@/lib/api'
 import { CustomerDetailModal } from './CustomerDetailModal'
 
+const { mockGetCustomerBattleRoom } = vi.hoisted(() => ({ mockGetCustomerBattleRoom: vi.fn() }))
+
 vi.mock('@/lib/api', async importOriginal => {
   const actual = await importOriginal<typeof import('@/lib/api')>()
   return {
     ...actual,
+    getCustomerBattleRoom: mockGetCustomerBattleRoom,
     getCustomerBattleNotes: vi.fn(),
     getNotes: vi.fn(),
     getMemories: vi.fn(),
     updateCustomerBattleNoteAiDraft: vi.fn(),
     confirmCustomerBattleNote: vi.fn(),
     createTodo: vi.fn(),
   }
 })
 
+function renderCustomerModal() {
+  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
+  return render(
+    <QueryClientProvider client={queryClient}>
+      <CustomerDetailModal id={customer.id} customers={[customer]} onClose={() => undefined} onReload={() => undefined} />
+    </QueryClientProvider>,
+  )
+}
+
 const customer: api.Customer = {
   id: 'cust-battle',
   name: '验收测试-客户作战',
   color: 'gray',
   industry: 'acceptance',
   revenue: '0',
   salesData: {},
   keyPersons: [],
   pipeline: [],
   nextActions: [],
@@ -62,40 +75,80 @@ describe('CustomerDetailModal battle actions', () => {
     vi.mocked(api.createTodo).mockResolvedValue({
       data: {
         id: 88,
         text: battleNote.rawContent,
         customerId: customer.id,
         category: 'customer_followup',
         completed: false,
         createdAt: '2026-07-15T10:01:00.000Z',
       },
     })
+    mockGetCustomerBattleRoom.mockResolvedValue({
+      data: {
+        summary: {
+          status: 'risk',
+          largestOpportunity: { id: 31, name: '验收测试-最大商机', amount: '980', pipeStage: 4 },
+          risk: '验收测试-最新风险',
+          keyContact: { id: 12, name: '验收测试-五星联系人', role: '决策', stars: 5 },
+          nextAction: '验收测试-最新作战动作',
+          recentAction: '验收测试-商机推进记录',
+        },
+        todos: {
+          pending: [{ id: 88, text: '验收测试-真实待办', customerId: customer.id, category: 'customer_followup', completed: false, createdAt: '2026-07-15T10:01:00.000Z' }],
+          completedRecent: [],
+        },
+        recentActivities: [
+          { sourceKind: 'opportunity_activity', sourceId: 21, occurredAt: '2026-07-16T09:00:00.000Z', summary: '验收测试-商机推进记录', opportunityId: 31, opportunityName: '验收测试-最大商机' },
+          { sourceKind: 'battle_note', sourceId: 7, occurredAt: '2026-07-15T10:00:00.000Z', summary: '验收测试-最新作战记录' },
+        ],
+        sourceErrors: [{ source: 'notes', message: 'no such table: notes' }],
+      },
+    })
   })
 
   it('saves an edited AI draft before confirming memory writes', async () => {
-    render(<CustomerDetailModal id={customer.id} customers={[customer]} onClose={() => undefined} onReload={() => undefined} />)
+    renderCustomerModal()
 
     const draft = await screen.findByDisplayValue('原始 AI 草稿')
     fireEvent.change(draft, { target: { value: '编辑后的 AI 草稿' } })
     fireEvent.click(screen.getByRole('button', { name: '确认写入' }))
 
     await waitFor(() => {
       expect(api.updateCustomerBattleNoteAiDraft).toHaveBeenCalledWith(customer.id, battleNote.id, '编辑后的 AI 草稿')
       expect(api.confirmCustomerBattleNote).toHaveBeenCalledWith(customer.id, battleNote.id)
     })
   })
 
   it('creates a customer follow-up todo from a battle note', async () => {
-    render(<CustomerDetailModal id={customer.id} customers={[customer]} onClose={() => undefined} onReload={() => undefined} />)
+    renderCustomerModal()
 
     fireEvent.click(await screen.findByRole('button', { name: '生成客户跟进待办' }))
 
     await waitFor(() => {
       expect(api.createTodo).toHaveBeenCalledWith({
         text: battleNote.rawContent,
         customerId: customer.id,
         category: 'customer_followup',
         deadline: undefined,
       })
     })
   })
+
+  it('shows the battle-room first screen while retaining usable data after an optional source fails', async () => {
+    renderCustomerModal()
+
+    expect(await screen.findByText('验收测试-最大商机')).toBeInTheDocument()
+    expect(screen.getByText('验收测试-五星联系人')).toBeInTheDocument()
+    expect(screen.getByText('验收测试-最新风险')).toBeInTheDocument()
+    expect(screen.getByText('验收测试-最新作战动作')).toBeInTheDocument()
+    expect(screen.getByText('验收测试-商机推进记录')).toBeInTheDocument()
+    expect(screen.getByText('验收测试-真实待办')).toBeInTheDocument()
+    const battleSummary = screen.getByRole('region', { name: '客户作战摘要' })
+    expect(within(battleSummary).getByText('作战状态')).toBeInTheDocument()
+    expect(within(battleSummary).getByText('最大商机')).toBeInTheDocument()
+    expect(within(battleSummary).getByText('风险')).toBeInTheDocument()
+    expect(within(battleSummary).getByText('关键联系人')).toBeInTheDocument()
+    expect(within(battleSummary).getByText('下一步行动')).toBeInTheDocument()
+    expect(within(battleSummary).getByText('最近动态')).toBeInTheDocument()
+    expect(screen.getByText('部分数据暂不可用')).toBeInTheDocument()
+  })
 })
diff --git a/src/features/customers/CustomerDetailModal.tsx b/src/features/customers/CustomerDetailModal.tsx
index 8871e50..8314296 100644
--- a/src/features/customers/CustomerDetailModal.tsx
+++ b/src/features/customers/CustomerDetailModal.tsx
@@ -1,30 +1,36 @@
 import { useEffect, useState, type CSSProperties } from 'react'
+import { useQuery } from '@tanstack/react-query'
 import {
   X,
   Star,
   CheckSquare,
   Calendar,
   Plus,
   Trash2,
   Edit3,
 } from 'lucide-react'
 import { PIPE_STAGES } from '@/lib/data'
 import * as api from '@/lib/api'
 import type { Customer, KeyPerson } from '@/lib/api'
 import { cn, fmtK, daysSince, priorityLabel } from '@/lib/utils'
 import { Button } from '@/components/ui/button'
 import { Section } from '@/components/common/AppStates'
 import { MemoryPanel } from '@/features/customers/MemoryPanel'
 /* ════════════════════ CUSTOMER DETAIL MODAL ════════════════════ */
 export function CustomerDetailModal({ id, customers, onClose, onReload }: { id: string; customers: Customer[]; onClose: () => void; onReload: () => void }) {
   const c = customers.find(x => x.id === id)
+  const battleRoomQuery = useQuery({
+    queryKey: ['customer-battle-room', id],
+    queryFn: () => api.getCustomerBattleRoom(id),
+    enabled: !!c,
+  })
   const [editing, setEditing] = useState(false)
   const [editName, setEditName] = useState('')
   const [editIndustry, setEditIndustry] = useState('')
   const [editingContactId, setEditingContactId] = useState<number | null>(null)
   const [editCName, setEditCName] = useState('')
   const [editCRole, setEditCRole] = useState('')
   const [editCPhone, setEditCPhone] = useState('')
   const [editCEmail, setEditCEmail] = useState('')
   const [addingContact, setAddingContact] = useState(false)
   const [newCName, setNewCName] = useState('')
@@ -228,20 +234,66 @@ export function CustomerDetailModal({ id, customers, onClose, onReload }: { id:
           </div>
           <div style={{ display: 'flex', gap: 4 }} data-qoder-id="qel-div-ec7e64a7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-ec7e64a7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:756,&quot;column&quot;:11}}">
             <Button variant="ghost" size="icon" onClick={() => editing ? handleSave() : startEdit()} data-qoder-id="qel-button-855353dc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-855353dc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:757,&quot;column&quot;:13}}">
               {editing ? <CheckSquare size={18}  data-qoder-id="qel-checksquare-db22a98d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-checksquare-db22a98d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;checksquare&quot;,&quot;loc&quot;:{&quot;line&quot;:758,&quot;column&quot;:26}}"/> : <Edit3 size={18}  data-qoder-id="qel-edit3-c670af72" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-edit3-c670af72&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;edit3&quot;,&quot;loc&quot;:{&quot;line&quot;:758,&quot;column&quot;:54}}"/>}
             </Button>
             <Button variant="ghost" size="icon" onClick={handleDelete} data-qoder-id="qel-button-4b18c509" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-4b18c509&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:760,&quot;column&quot;:13}}"><Trash2 size={18}  data-qoder-id="qel-trash2-b2e9ffae" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-trash2-b2e9ffae&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;trash2&quot;,&quot;loc&quot;:{&quot;line&quot;:760,&quot;column&quot;:72}}"/></Button>
             <Button variant="ghost" size="icon" onClick={onClose} data-qoder-id="qel-button-4918c1e3" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-4918c1e3&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:761,&quot;column&quot;:13}}"><X size={18}  data-qoder-id="qel-x-6e5388dc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-x-6e5388dc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;x&quot;,&quot;loc&quot;:{&quot;line&quot;:761,&quot;column&quot;:67}}"/></Button>
           </div>
         </div>
 
+        {battleRoomQuery.data?.data && (() => {
+          const room = battleRoomQuery.data.data
+          const summaryItems = [
+            ['作战状态', room.summary.status || '未记录'],
+            ['最大商机', room.summary.largestOpportunity?.name || '未记录'],
+            ['风险', room.summary.risk || '未记录'],
+            ['关键联系人', room.summary.keyContact?.name || '未记录'],
+            ['下一步行动', room.summary.nextAction || '未记录'],
+            ['最近动态', room.summary.recentAction ? `最新：${room.summary.recentAction}` : '未记录'],
+          ]
+          return (
+            <section aria-label="客户作战摘要" style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
+              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
+                {summaryItems.map(([label, value]) => (
+                  <div key={label} style={{ minWidth: 0 }}>
+                    <div className="detail-label">{label}</div>
+                    <div style={{ fontSize: 13, color: 'var(--fg)', overflowWrap: 'anywhere' }}>{value}</div>
+                  </div>
+                ))}
+              </div>
+              {room.sourceErrors.length > 0 && (
+                <div role="status" style={{ marginTop: 10, fontSize: 12, color: 'var(--status-warning)' }}>部分数据暂不可用</div>
+              )}
+              {room.todos.pending.length > 0 && (
+                <div style={{ marginTop: 12 }}>
+                  <div className="detail-label">待办</div>
+                  {room.todos.pending.map(todo => (
+                    <div key={todo.id} style={{ padding: '6px 0', fontSize: 13, borderBottom: '1px solid var(--border-subtle)' }}>{todo.text}</div>
+                  ))}
+                </div>
+              )}
+              {room.recentActivities.length > 0 && (
+                <div style={{ marginTop: 12 }}>
+                  <div className="detail-label">最近活动</div>
+                  {room.recentActivities.map(activity => (
+                    <div key={`${activity.sourceKind}-${activity.sourceId}`} style={{ display: 'flex', gap: 8, padding: '6px 0', fontSize: 12, borderBottom: '1px solid var(--border-subtle)' }}>
+                      <span style={{ color: 'var(--fg-tertiary)', flexShrink: 0 }}>{activity.occurredAt.slice(5, 10)}</span>
+                      <span style={{ color: 'var(--fg-secondary)', overflowWrap: 'anywhere' }}>{activity.summary}</span>
+                    </div>
+                  ))}
+                </div>
+              )}
+            </section>
+          )
+        })()}
+
         {/* Basic Info */}
         <Section title="基本信息" data-qoder-id="qel-section-d8aa3bd5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-section-d8aa3bd5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;section&quot;,&quot;loc&quot;:{&quot;line&quot;:766,&quot;column&quot;:9}}">
           <div className="detail-grid" data-qoder-id="qel-detail-grid-dd852b61" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-grid-dd852b61&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-grid&quot;,&quot;loc&quot;:{&quot;line&quot;:767,&quot;column&quot;:11}}">
             <div data-qoder-id="qel-div-336bb057" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-336bb057&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:768,&quot;column&quot;:13}}"><div className="detail-label" data-qoder-id="qel-detail-label-a5bb3151" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-label-a5bb3151&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-label&quot;,&quot;loc&quot;:{&quot;line&quot;:768,&quot;column&quot;:18}}">优先级</div><span className={cn('badge', `badge-${c.color}`)} data-qoder-id="qel-span-3679ffb5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-3679ffb5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:768,&quot;column&quot;:57}}">{priorityLabel(c.color)}</span></div>
             {editing ? (
               <>
                 <div data-qoder-id="qel-div-286b9f06" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-286b9f06&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:771,&quot;column&quot;:17}}">
                   <div className="detail-label" data-qoder-id="qel-detail-label-2cbe446d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-label-2cbe446d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-label&quot;,&quot;loc&quot;:{&quot;line&quot;:772,&quot;column&quot;:19}}">名称</div>
                   <input style={inlineInputStyle} value={editName} onChange={e => setEditName(e.target.value)}  data-qoder-id="qel-input-be5c9d7f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-be5c9d7f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:773,&quot;column&quot;:19}}"/>
                 </div>
diff --git a/src/lib/api.ts b/src/lib/api.ts
index 3b853e3..ccc83eb 100644
--- a/src/lib/api.ts
+++ b/src/lib/api.ts
@@ -142,20 +142,66 @@ export interface CustomerBattleNote {
   riskSignal: string;
   nextAction: string;
   nextActionDeadline: string;
   aiDraft: string;
   memoryWriteStatus: 'not_requested' | 'drafted' | 'confirmed' | 'rejected' | 'failed';
   confirmedMemoryIds: number[];
   createdAt: string;
   updatedAt: string;
 }
 
+export interface CustomerBattleRoomOpportunity {
+  id: number;
+  name: string;
+  amount: string;
+  stage?: string;
+  pipeStage?: number;
+  probability?: number;
+  nextAction?: string;
+  blocker?: string;
+  expectedCloseDate?: string;
+}
+
+export interface CustomerBattleRoomContact {
+  id: number;
+  name: string;
+  role: string;
+  tag?: string;
+  stars: number;
+}
+
+export interface CustomerBattleRoomActivity {
+  sourceKind: 'battle_note' | 'note' | 'opportunity_activity';
+  sourceId: number;
+  occurredAt: string;
+  summary: string;
+  opportunityId?: number;
+  opportunityName?: string;
+}
+
+export interface CustomerBattleRoom {
+  summary: {
+    status: string;
+    largestOpportunity: CustomerBattleRoomOpportunity | null;
+    risk: string;
+    keyContact: CustomerBattleRoomContact | null;
+    nextAction: string;
+    recentAction: string;
+  };
+  todos: {
+    pending: Todo[];
+    completedRecent: Todo[];
+  };
+  recentActivities: CustomerBattleRoomActivity[];
+  sourceErrors: { source: string; message: string }[];
+}
+
 export interface PipelineStageSummary {
   num: number;
   name: string;
   color: string;
   count: number;
   items: PipelineItem[];
 }
 
 export interface ApiResponse<T> {
   data: T;
@@ -246,20 +292,24 @@ export async function getCustomers(params?: { search?: string; sort?: string })
 }
 
 export async function getBattleOverview() {
   return fetchApi<{ success: boolean; data: BattleOverview }>('/dashboard/battle-overview');
 }
 
 export async function getCustomer(id: string) {
   return fetchApi<ApiResponse<Customer>>(`/customers/${id}`);
 }
 
+export async function getCustomerBattleRoom(customerId: string) {
+  return fetchApi<ApiResponse<CustomerBattleRoom>>(`/customers/${customerId}/battle-room`);
+}
+
 export async function createCustomer(data: Partial<Customer>) {
   return fetchApi<ApiResponse<Customer>>('/customers', {
     method: 'POST',
     body: JSON.stringify(data),
   });
 }
 
 export async function updateCustomer(id: string, data: Partial<Customer>) {
   return fetchApi<ApiResponse<Customer>>(`/customers/${id}`, {
     method: 'PUT',
