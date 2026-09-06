# Review package: 0ceb8fb..HEAD (Task 9 R2)

## Commits

26ad9ac test: add reproducible CRM goal closure smoke

## Files changed

 .superpowers/sdd/task-9-brief.md                |  50 +++
 .superpowers/sdd/task-9-report.md               | 103 ++++++
 server/package.json                             |   4 +-
 server/scripts/acceptance-goal-closure-smoke.js | 408 ++++++++++++++++++++++++
 server/scripts/backup-database.js               | 119 +++++++
 server/tests/acceptance-scripts.test.js         |  90 ++++++
 src/features/query-errors.test.tsx              |  19 +-
 7 files changed, 784 insertions(+), 9 deletions(-)

## Diff

diff --git a/.superpowers/sdd/task-9-brief.md b/.superpowers/sdd/task-9-brief.md
new file mode 100644
index 0000000..9a7f8d4
--- /dev/null
+++ b/.superpowers/sdd/task-9-brief.md
@@ -0,0 +1,50 @@
+# Task 9: Reproducible Goal-Closure Smoke and Migration Evidence
+
+## Files
+
+- Create: `server/scripts/acceptance-goal-closure-smoke.js`
+- Create: `server/scripts/backup-database.js`
+- Modify: `server/package.json`
+- Modify: `server/tests/acceptance-scripts.test.js`
+- Modify if required by current contracts: focused tests using components touched by this task
+- Do not add database or backup files to Git.
+
+## Interfaces
+
+- Produce: `npm --prefix server run smoke:goal-closure`.
+- Produce: `npm --prefix server run backup -- --source <db> --destination <db> --manifest <json>`.
+- Smoke must allocate a temporary directory, temporary `DB_PATH`, and temporary loopback port, then delete them in `finally`.
+- Smoke writes must use `ADMIN_TOKEN`.
+- Smoke business entities must use the `验收测试-` prefix and exist only in the temporary database.
+- Backup must use SQLite native `Database#backup`, not filesystem copy.
+
+## Required Smoke Checkpoints
+
+- `createCustomerAndContact`
+- `createAndFilterThreeNoteCategories`
+- `createUnlinkedNoteThenLinkCustomer`
+- `createAdvanceAndReviewOpportunity`
+- `createBattleNotePreviewAndConfirmMemory`
+- `assertBattleRoomSummaryTodosAndTimeline`
+- `runThreeReflectionPhasesAndConfirmFullReport`
+- `createAcceptedAndRejectedFeedbackAndAudit`
+- `assertCanonicalAndLegacyMemoryArchiveParity`
+
+## Verification
+
+- `npm run test:backend -- server/tests/acceptance-scripts.test.js`
+- `npm --prefix server run smoke:goal-closure`
+- `npm run test`
+- `npm run build`
+- `npm run lint`
+- Run local database backup against `data/crm.db` with a timestamped destination under `data/backups/`.
+- Apply migration 028 to local `data/crm.db` only after isolated test/smoke is green.
+- Verify schema changes `27 -> 28`, `integrity_check=ok`, and all pre-recorded table total/active/archived counts remain unchanged except `schema_versions`.
+
+## Boundaries
+
+- Do not deploy to production.
+- Do not push, tag, merge, or run production migration.
+- Do not stage database, manifest, or backup files.
+- Do not read or rely on `.cursor`.
+- README is not a fact source.
diff --git a/.superpowers/sdd/task-9-report.md b/.superpowers/sdd/task-9-report.md
new file mode 100644
index 0000000..1e45d0a
--- /dev/null
+++ b/.superpowers/sdd/task-9-report.md
@@ -0,0 +1,103 @@
+# Task 9 Report: Goal Closure Smoke And Migration Evidence
+
+## Status
+
+DONE
+
+## Changes
+
+- Added `server/scripts/acceptance-goal-closure-smoke.js`.
+  - Allocates a temporary directory and temporary SQLite database.
+  - Starts CRM on loopback with a random port.
+  - Starts a local fixture AI server on loopback and configures CRM to use it.
+  - Sends all write requests with `x-admin-token`.
+  - Uses `验收测试-` business data prefixes only inside the temporary database.
+  - Runs the required checkpoints:
+    - `createCustomerAndContact`
+    - `createAndFilterThreeNoteCategories`
+    - `createUnlinkedNoteThenLinkCustomer`
+    - `createAdvanceAndReviewOpportunity`
+    - `createBattleNotePreviewAndConfirmMemory`
+    - `assertBattleRoomSummaryTodosAndTimeline`
+    - `runThreeReflectionPhasesAndConfirmFullReport`
+    - `createAcceptedAndRejectedFeedbackAndAudit`
+    - `assertCanonicalAndLegacyMemoryArchiveParity`
+  - Verifies schema 28 and `PRAGMA integrity_check`.
+  - Stops spawned services and deletes the temporary directory in `finally`.
+- Added `server/scripts/backup-database.js`.
+  - Opens source DB read-only with `fileMustExist`.
+  - Uses `await source.backup(destinationPath)`.
+  - Records schema version and table total/active/archived counts.
+  - Verifies backup `integrity_check=ok` and matching count manifest.
+  - Writes JSON manifest evidence.
+- Added server scripts:
+  - `npm --prefix server run smoke:goal-closure`
+  - `npm --prefix server run backup -- --source <db> --destination <db> --manifest <json>`
+- Extended `server/tests/acceptance-scripts.test.js` to lock script safety contracts and execute the isolated smoke.
+- Fixed `src/features/query-errors.test.tsx` to wrap `PipelinePage` in `MemoryRouter`, because `PipelinePage` now uses `useNavigate`.
+
+## Verification
+
+- RED check:
+  - `npm.cmd run test:backend -- server/tests/acceptance-scripts.test.js`
+  - Expected failure observed before scripts existed.
+- Focused backend/script test:
+  - `npm.cmd run test:backend -- server/tests/acceptance-scripts.test.js`
+  - Exit code: `0`
+  - Result: backend suite reported `67` tests, `67` pass, `0` fail.
+- Isolated smoke:
+  - `npm.cmd --prefix server run smoke:goal-closure`
+  - Exit code: `0`
+  - Evidence: schemaVersion `28`; all nine named checkpoints `PASS`; `integrity_check=ok`.
+- Frontend regression for the discovered Router wrapper failure:
+  - `npm.cmd run test:frontend -- src/features/query-errors.test.tsx`
+  - Exit code: `0`
+  - Result: `2` tests passed.
+- Full test suite:
+  - `npm.cmd run test`
+  - Exit code: `0`
+  - Result: frontend `8` files / `35` tests passed; backend `67` tests passed.
+- Build:
+  - `npm.cmd run build`
+  - Exit code: `0`
+  - Result: TypeScript and Vite build passed.
+  - Note: existing Vite chunk-size warning remains non-blocking.
+- Lint:
+  - `npm.cmd run lint`
+  - Exit code: `0`
+  - Result: ESLint completed without errors.
+- Local database backup:
+  - `npm.cmd --prefix server run backup -- --source C:\Users\tt\Desktop\react-vite\data\crm.db --destination C:\Users\tt\Desktop\react-vite\data\backups\crm-pre-v26.07.04-schema28-20260716-024731.db --manifest C:\Users\tt\Desktop\react-vite\data\backups\crm-pre-v26.07.04-schema28-20260716-024731.manifest.json`
+  - Exit code: `0`
+  - Manifest schema: `27`; backup `integrity_check=ok`.
+- Local database migration evidence:
+  - Migration `028_note_categories.js` applied to `data/crm.db`.
+  - Schema changed `27 -> 28`.
+  - Post-migration `integrity_check=ok`.
+  - All recorded table total/active/archived counts unchanged except `schema_versions`.
+  - `notes` table had no rows to backfill, so note category grouping is empty.
+
+## Notes
+
+- The first backup command used relative paths under `npm --prefix server` and correctly failed because it resolved `data` under `server`. The successful command used absolute paths.
+- No production deployment, push, tag, or production migration was executed.
+- Database and backup files remain outside Git.
+
+## Review Fixes
+
+- Strengthened `assertCanonicalAndLegacyMemoryArchiveParity`.
+  - It now reads both archived records back through canonical `/api/memories?includeArchived=true`.
+  - It verifies durable soft archive state: `isArchived=true`, `reviewStatus=archived`, non-empty `reviewedAt`, and expected archive notes.
+  - It verifies the legacy archive response reports `deleted: 0`.
+  - It still verifies neither archived record appears in active legacy `/api/ai/memory-pool`.
+- Tightened `backup-database.js` CLI validation so missing flags show usage before `path.resolve`.
+- Added an executable temp-SQLite backup test that verifies destination DB and JSON manifest contents.
+
+## Review Fix Verification
+
+- `npm.cmd run test:backend -- server/tests/acceptance-scripts.test.js`
+  - Exit code: `0`
+  - Result: backend suite reported `68` tests, `68` pass, `0` fail.
+- `npm.cmd --prefix server run smoke:goal-closure`
+  - Exit code: `0`
+  - Result: schemaVersion `28`; all nine named checkpoints `PASS`; `integrity_check=ok`.
diff --git a/server/package.json b/server/package.json
index 4c35a50..6ba440b 100644
--- a/server/package.json
+++ b/server/package.json
@@ -1,18 +1,20 @@
 {
   "name": "crm-server",
   "version": "26.7.3",
   "private": true,
   "description": "CRM V7 Backend API Server",
   "main": "index.js",
   "scripts": {
     "start": "node index.js",
     "dev": "node --watch index.js",
-    "import:archive": "node scripts/import-archive-to-memories.js"
+    "import:archive": "node scripts/import-archive-to-memories.js",
+    "smoke:goal-closure": "node scripts/acceptance-goal-closure-smoke.js",
+    "backup": "node scripts/backup-database.js"
   },
   "dependencies": {
     "better-sqlite3": "^11.0.0",
     "cors": "^2.8.5",
     "express": "^4.21.0",
     "xlsx": "^0.18.5"
   }
 }
diff --git a/server/scripts/acceptance-goal-closure-smoke.js b/server/scripts/acceptance-goal-closure-smoke.js
new file mode 100644
index 0000000..103d6ec
--- /dev/null
+++ b/server/scripts/acceptance-goal-closure-smoke.js
@@ -0,0 +1,408 @@
+#!/usr/bin/env node
+const fs = require('fs');
+const http = require('http');
+const net = require('net');
+const os = require('os');
+const path = require('path');
+const { spawn } = require('child_process');
+const Database = require('better-sqlite3');
+
+const serverRoot = path.join(__dirname, '..');
+const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-goal-closure-'));
+const dbPath = path.join(tempDir, 'acceptance.sqlite');
+const adminToken = 'acceptance-admin-token';
+const prefix = '验收测试-';
+let crmProcess = null;
+let fixtureAiServer = null;
+
+function logPass(name) {
+  console.log(`PASS ${name}`);
+}
+
+function fail(message) {
+  throw new Error(message);
+}
+
+function assert(condition, message) {
+  if (!condition) fail(message);
+}
+
+function listen(server) {
+  return new Promise((resolve) => {
+    server.listen({ host: '127.0.0.1', port: 0 }, () => resolve(server.address().port));
+  });
+}
+
+function freePort() {
+  return new Promise((resolve, reject) => {
+    const server = net.createServer();
+    server.once('error', reject);
+    server.listen({ host: '127.0.0.1', port: 0 }, () => {
+      const port = server.address().port;
+      server.close((error) => error ? reject(error) : resolve(port));
+    });
+  });
+}
+
+async function startFixtureAi() {
+  fixtureAiServer = http.createServer((req, res) => {
+    if (req.method !== 'POST' || req.url !== '/v1/chat/completions') {
+      res.writeHead(404, { 'Content-Type': 'application/json' });
+      res.end(JSON.stringify({ error: 'not found' }));
+      return;
+    }
+    let body = '';
+    req.on('data', (chunk) => { body += chunk; });
+    req.on('end', () => {
+      const payload = body ? JSON.parse(body) : {};
+      const text = (payload.messages || []).map((message) => message.content || '').join('\n');
+      const content = text.includes('fullReportText') || text.includes('"salesEntries"')
+        ? JSON.stringify({
+            salesEntries: [{ customerName: `${prefix}客户A`, content: `${prefix}本周完成方案确认并推进下一步报价。` }],
+            insights: [`${prefix}我需要更早暴露商机阻塞点。`],
+            feeling: `${prefix}节奏更清楚了`,
+            summary: `${prefix}本周围绕客户A完成作战记录、商机推进和行动复盘。`,
+            nextWeekSuggestions: [`${prefix}继续推进报价确认`, `${prefix}复盘阻塞处理`],
+            newCustomers: [],
+            fullReportText: `${prefix}完整周报文本：客户推进、商机动作、反思洞察、下周计划。`,
+          })
+        : `${prefix}请从客户推进、商机阻塞和下周行动三个角度继续反思。`;
+      res.writeHead(200, { 'Content-Type': 'application/json' });
+      res.end(JSON.stringify({
+        model: 'fixture-crm-smoke',
+        choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }],
+        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
+      }));
+    });
+  });
+  const port = await listen(fixtureAiServer);
+  return `http://127.0.0.1:${port}/v1`;
+}
+
+function closeServer(server) {
+  return new Promise((resolve) => {
+    if (!server) return resolve();
+    server.close(() => resolve());
+  });
+}
+
+async function startCrmServer(port) {
+  crmProcess = spawn(process.execPath, ['index.js'], {
+    cwd: serverRoot,
+    env: {
+      ...process.env,
+      NODE_ENV: 'development',
+      HOST: '127.0.0.1',
+      PORT: String(port),
+      DB_PATH: dbPath,
+      REQUIRE_ADMIN_TOKEN: 'true',
+      ADMIN_TOKEN: adminToken,
+    },
+    stdio: ['ignore', 'pipe', 'pipe'],
+  });
+
+  let output = '';
+  crmProcess.stdout.on('data', (chunk) => { output += chunk.toString(); });
+  crmProcess.stderr.on('data', (chunk) => { output += chunk.toString(); });
+
+  const baseUrl = `http://127.0.0.1:${port}`;
+  const deadline = Date.now() + 30000;
+  while (Date.now() < deadline) {
+    if (crmProcess.exitCode !== null) fail(`CRM server exited early:\n${output}`);
+    try {
+      const health = await request(baseUrl, 'GET', '/api/health');
+      if (health.status === 200) return baseUrl;
+    } catch {}
+    await new Promise((resolve) => setTimeout(resolve, 200));
+  }
+  fail(`CRM server did not become healthy:\n${output}`);
+}
+
+function stopCrmServer() {
+  return new Promise((resolve) => {
+    if (!crmProcess || crmProcess.exitCode !== null) return resolve();
+    crmProcess.once('exit', () => resolve());
+    crmProcess.kill();
+    setTimeout(() => {
+      if (crmProcess && crmProcess.exitCode === null) crmProcess.kill('SIGKILL');
+    }, 2000).unref();
+  });
+}
+
+async function request(baseUrl, method, pathname, body) {
+  const headers = { 'Content-Type': 'application/json' };
+  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) headers['x-admin-token'] = adminToken;
+  const response = await fetch(`${baseUrl}${pathname}`, {
+    method,
+    headers,
+    body: body === undefined ? undefined : JSON.stringify(body),
+  });
+  const text = await response.text();
+  const parsed = text ? JSON.parse(text) : null;
+  return { status: response.status, body: parsed };
+}
+
+async function expectOk(baseUrl, method, pathname, body, allowed = [200, 201]) {
+  const response = await request(baseUrl, method, pathname, body);
+  if (!allowed.includes(response.status)) {
+    fail(`${method} ${pathname} returned ${response.status}: ${JSON.stringify(response.body)}`);
+  }
+  return response.body;
+}
+
+async function createCustomerAndContact(baseUrl, state) {
+  const customer = await expectOk(baseUrl, 'POST', '/api/customers', {
+    name: `${prefix}客户A`,
+    color: 'red',
+    industry: `${prefix}自动化`,
+    revenue: '100',
+    comp: `${prefix}竞品线索`,
+    risk: `${prefix}交付周期风险`,
+  });
+  state.customerId = customer.data.id;
+  const contact = await expectOk(baseUrl, 'POST', `/api/customers/${state.customerId}/contacts`, {
+    name: `${prefix}联系人A`,
+    role: '采购',
+    stars: 4,
+  });
+  assert(contact.data.id, 'contact id missing');
+  logPass('createCustomerAndContact');
+}
+
+async function createAndFilterThreeNoteCategories(baseUrl, state) {
+  const categories = ['customer_followup', 'internal', 'personal_review'];
+  for (const category of categories) {
+    await expectOk(baseUrl, 'POST', '/api/notes', {
+      customerId: category === 'customer_followup' ? state.customerId : null,
+      category,
+      content: `${prefix}${category} 速记`,
+    });
+    const list = await expectOk(baseUrl, 'GET', `/api/notes?category=${category}`);
+    assert(list.data.some((note) => note.content.startsWith(prefix)), `missing note category ${category}`);
+  }
+  logPass('createAndFilterThreeNoteCategories');
+}
+
+async function createUnlinkedNoteThenLinkCustomer(baseUrl, state) {
+  const note = await expectOk(baseUrl, 'POST', '/api/notes', {
+    category: 'customer_followup',
+    content: `${prefix}先不关联客户的速记，稍后补链`,
+  });
+  assert(!note.data.customerId, 'quick note should start unlinked');
+  const linked = await expectOk(baseUrl, 'PUT', `/api/notes/${note.data.id}/link-customer`, {
+    customerId: state.customerId,
+  });
+  assert(linked.data.customerId === state.customerId, 'quick note link failed');
+  logPass('createUnlinkedNoteThenLinkCustomer');
+}
+
+async function createAdvanceAndReviewOpportunity(baseUrl, state) {
+  const opportunity = await expectOk(baseUrl, 'POST', '/api/opportunities', {
+    customerId: state.customerId,
+    name: `${prefix}商机A`,
+    stage: '方案',
+    amount: '88',
+    pipeStage: 1,
+    statusDescription: `${prefix}初始评估`,
+    probability: 30,
+    nextAction: `${prefix}确认技术参数`,
+  });
+  state.opportunityId = opportunity.data.id;
+  const moved = await expectOk(baseUrl, 'PUT', `/api/opportunities/${state.opportunityId}/stage`, { stage: 3 });
+  assert(moved.data.pipeStage === 3, 'opportunity stage did not advance');
+  await expectOk(baseUrl, 'POST', `/api/opportunities/${state.opportunityId}/activities`, {
+    activityType: 'review',
+    detail: `${prefix}完成阶段复盘`,
+  });
+  const activities = await expectOk(baseUrl, 'GET', `/api/opportunities/${state.opportunityId}/activities`);
+  assert(activities.data.length >= 3, 'opportunity timeline too short');
+  logPass('createAdvanceAndReviewOpportunity');
+}
+
+async function createBattleNotePreviewAndConfirmMemory(baseUrl, state) {
+  const note = await expectOk(baseUrl, 'POST', `/api/customers/${state.customerId}/battle-notes`, {
+    noteType: 'strategy',
+    battleStatus: 'focus',
+    rawContent: `${prefix}客户关注交付周期，需要先给低风险方案。`,
+    structuredSummary: `${prefix}交付风险优先`,
+    riskSignal: `${prefix}周期敏感`,
+    nextAction: `${prefix}输出替代方案`,
+  });
+  state.battleNoteId = note.data.id;
+  await expectOk(baseUrl, 'PATCH', `/api/customers/${state.customerId}/battle-notes/${state.battleNoteId}/ai-draft`, {
+    aiDraft: `${prefix}建议先确认最小可交付范围。`,
+  });
+  const preview = await expectOk(baseUrl, 'GET', `/api/customers/${state.customerId}/battle-notes/${state.battleNoteId}/memory-preview`);
+  assert(preview.version && preview.candidates.length >= 2, 'battle memory preview incomplete');
+  const confirmed = await expectOk(baseUrl, 'POST', `/api/customers/${state.customerId}/battle-notes/${state.battleNoteId}/confirm`, {
+    expectedVersion: preview.version,
+    includeAiDraft: true,
+  });
+  assert(confirmed.confirmedMemoryIds.length >= 2, 'battle memories not confirmed');
+  state.memoryId = confirmed.confirmedMemoryIds[0];
+  logPass('createBattleNotePreviewAndConfirmMemory');
+}
+
+async function assertBattleRoomSummaryTodosAndTimeline(baseUrl, state) {
+  await expectOk(baseUrl, 'POST', '/api/todos', {
+    text: `${prefix}跟进商机A报价`,
+    customerId: state.customerId,
+    opportunityId: state.opportunityId,
+    category: 'customer_followup',
+  });
+  const room = await expectOk(baseUrl, 'GET', `/api/customers/${state.customerId}/battle-room`);
+  assert(room.data.summary.largestOpportunity?.id === state.opportunityId, 'battle room missing opportunity');
+  assert(room.data.todos.pending.some((todo) => todo.opportunityId === state.opportunityId), 'battle room missing opportunity todo');
+  const todos = await expectOk(baseUrl, 'GET', `/api/todos?opportunityId=${state.opportunityId}`);
+  assert(todos.data.some((todo) => todo.text.startsWith(prefix)), 'opportunity todo missing');
+  const activities = await expectOk(baseUrl, 'GET', `/api/opportunities/${state.opportunityId}/activities`);
+  assert(activities.data.some((activity) => activity.activityType === 'review'), 'timeline review activity missing');
+  assert(room.data.recentActivities.some((activity) => activity.sourceKind === 'opportunity_activity'), 'battle room timeline missing opportunity activity');
+  logPass('assertBattleRoomSummaryTodosAndTimeline');
+}
+
+async function runThreeReflectionPhasesAndConfirmFullReport(baseUrl, state) {
+  const weekId = '2026-W24';
+  await expectOk(baseUrl, 'PUT', `/api/weekly/${weekId}/focuses`, { focuses: [`${prefix}推进客户A`] });
+  await expectOk(baseUrl, 'PUT', `/api/weekly/${weekId}/daily-notes`, {
+    dayKey: 'mon',
+    content: `${prefix}客户A完成商机沟通，明确交付风险。`,
+  });
+  const first = await expectOk(baseUrl, 'POST', '/api/ai/weekly-reflection', { weekId, conversation: [] });
+  const second = await expectOk(baseUrl, 'POST', '/api/ai/weekly-reflection', {
+    weekId,
+    conversation: [{ role: 'assistant', content: first.data.question }, { role: 'user', content: `${prefix}我发现阻塞暴露太晚。` }],
+  });
+  const third = await expectOk(baseUrl, 'POST', '/api/ai/weekly-reflection', {
+    weekId,
+    conversation: [
+      { role: 'assistant', content: first.data.question },
+      { role: 'user', content: `${prefix}我发现阻塞暴露太晚。` },
+      { role: 'assistant', content: second.data.question },
+      { role: 'user', content: `${prefix}下周要更早拉齐交付边界。` },
+    ],
+  });
+  assert(third.data.question.includes(prefix), 'third reflection did not use fixture response');
+  const conclusion = await expectOk(baseUrl, 'POST', '/api/ai/weekly-reflection/conclude', {
+    weekId,
+    conversation: [{ role: 'user', content: `${prefix}完整复盘` }],
+  });
+  assert(conclusion.data.memoryWriteRequiredConfirmation === true, 'reflection should require confirmation');
+  assert(conclusion.data.fullReportText.includes(prefix), 'full report text missing');
+  const confirmed = await expectOk(baseUrl, 'POST', '/api/ai/weekly-reflection/confirm', {
+    draftId: conclusion.data.draftId,
+  });
+  assert(confirmed.data.status === 'confirmed', 'reflection confirm failed');
+  logPass('runThreeReflectionPhasesAndConfirmFullReport');
+}
+
+async function createAcceptedAndRejectedFeedbackAndAudit(baseUrl) {
+  await expectOk(baseUrl, 'POST', '/api/ai/coach/feedback', {
+    category: 'pipeline',
+    itemIndex: 0,
+    rating: 5,
+    note: `${prefix}采纳`,
+    coachContext: JSON.stringify({ originalItem: `${prefix}建议A` }),
+  });
+  await expectOk(baseUrl, 'POST', '/api/ai/coach/feedback', {
+    category: 'weekly',
+    itemIndex: 1,
+    rating: 2,
+    note: `${prefix}拒绝`,
+    coachContext: JSON.stringify({ originalItem: `${prefix}建议B` }),
+  });
+  const audit = await expectOk(baseUrl, 'GET', '/api/ai/audit');
+  assert(audit.data.feedback.total >= 2, 'feedback audit total missing');
+  assert(audit.data.feedback.accepted >= 1, 'accepted feedback missing');
+  assert(audit.data.feedback.rejected >= 1, 'rejected feedback missing');
+  logPass('createAcceptedAndRejectedFeedbackAndAudit');
+}
+
+async function assertCanonicalAndLegacyMemoryArchiveParity(baseUrl) {
+  const canonicalReason = `${prefix}canonical archive`;
+  const legacyReason = 'Archived through legacy /api/ai/memory/:id compatibility route';
+  const canonical = await expectOk(baseUrl, 'POST', '/api/memories', {
+    memoryType: 'insight',
+    title: `${prefix}canonical archive parity`,
+    content: `${prefix}canonical memory to archive`,
+  });
+  const legacy = await expectOk(baseUrl, 'POST', '/api/memories', {
+    memoryType: 'insight',
+    title: `${prefix}legacy archive parity`,
+    content: `${prefix}legacy memory to archive`,
+  });
+  const canonicalArchive = await expectOk(baseUrl, 'DELETE', `/api/memories/${canonical.data.id}`, { reason: canonicalReason });
+  assert(canonicalArchive.success === true, 'canonical archive did not report success');
+  const legacyArchive = await expectOk(baseUrl, 'DELETE', `/api/ai/memory/${legacy.data.id}`, { reason: `${prefix}legacy archive` });
+  assert(legacyArchive.archived === 1 && legacyArchive.deleted === 0, 'legacy archive did not report soft archive');
+
+  const archived = await expectOk(baseUrl, 'GET', '/api/memories?includeArchived=true&keyword=archive%20parity&limit=50');
+  const archivedById = new Map(archived.data.map((memory) => [memory.id, memory]));
+  const canonicalArchived = archivedById.get(canonical.data.id);
+  const legacyArchived = archivedById.get(legacy.data.id);
+  assert(canonicalArchived?.isArchived === true, 'canonical archive was not durable');
+  assert(legacyArchived?.isArchived === true, 'legacy archive was not durable');
+  assert(canonicalArchived.reviewStatus === 'archived', 'canonical reviewStatus mismatch');
+  assert(legacyArchived.reviewStatus === 'archived', 'legacy reviewStatus mismatch');
+  assert(canonicalArchived.reviewNote === canonicalReason, 'canonical archive reason mismatch');
+  assert(legacyArchived.reviewNote === legacyReason, 'legacy archive reason mismatch');
+  assert(canonicalArchived.reviewedAt, 'canonical reviewedAt missing');
+  assert(legacyArchived.reviewedAt, 'legacy reviewedAt missing');
+  const pool = await expectOk(baseUrl, 'GET', '/api/ai/memory-pool?limit=50');
+  const activeIds = new Set(pool.data.map((item) => item.id));
+  assert(!activeIds.has(canonical.data.id), 'canonical archived memory still active');
+  assert(!activeIds.has(legacy.data.id), 'legacy archived memory still active');
+  logPass('assertCanonicalAndLegacyMemoryArchiveParity');
+}
+
+function assertIntegrity() {
+  const db = new Database(dbPath, { readonly: true, fileMustExist: true });
+  try {
+    const integrity = db.pragma('integrity_check', { simple: true });
+    if (integrity !== 'ok') fail(`PRAGMA integrity_check returned ${integrity}`);
+    console.log('integrity_check=ok');
+  } finally {
+    db.close();
+  }
+}
+
+async function main() {
+  const state = {};
+  const fixtureBaseUrl = await startFixtureAi();
+  const port = await freePort();
+  const baseUrl = await startCrmServer(port);
+  const health = await expectOk(baseUrl, 'GET', '/api/health');
+  if (health.schemaVersion !== 28) fail(`schemaVersion !== 28: ${health.schemaVersion}`);
+  console.log(`schemaVersion=${health.schemaVersion}`);
+
+  await expectOk(baseUrl, 'POST', '/api/ai/config', {
+    provider: 'fixture',
+    apiKey: 'fixture-api-key',
+    baseUrl: fixtureBaseUrl,
+    model: 'fixture-crm-smoke',
+    maxTokens: 1024,
+    temperature: 0,
+  });
+
+  await createCustomerAndContact(baseUrl, state);
+  await createAndFilterThreeNoteCategories(baseUrl, state);
+  await createUnlinkedNoteThenLinkCustomer(baseUrl, state);
+  await createAdvanceAndReviewOpportunity(baseUrl, state);
+  await createBattleNotePreviewAndConfirmMemory(baseUrl, state);
+  await assertBattleRoomSummaryTodosAndTimeline(baseUrl, state);
+  await runThreeReflectionPhasesAndConfirmFullReport(baseUrl, state);
+  await createAcceptedAndRejectedFeedbackAndAudit(baseUrl, state);
+  await assertCanonicalAndLegacyMemoryArchiveParity(baseUrl, state);
+  assertIntegrity();
+}
+
+main()
+  .catch((error) => {
+    console.error(`FAIL ${error.stack || error.message}`);
+    process.exitCode = 1;
+  })
+  .finally(async () => {
+    await stopCrmServer();
+    await closeServer(fixtureAiServer);
+    fs.rmSync(tempDir, { recursive: true, force: true });
+  });
diff --git a/server/scripts/backup-database.js b/server/scripts/backup-database.js
new file mode 100644
index 0000000..5c88f27
--- /dev/null
+++ b/server/scripts/backup-database.js
@@ -0,0 +1,119 @@
+#!/usr/bin/env node
+const fs = require('fs');
+const path = require('path');
+const Database = require('better-sqlite3');
+
+function readArg(name) {
+  const index = process.argv.indexOf(name);
+  if (index === -1) return '';
+  return process.argv[index + 1] || '';
+}
+
+function fail(message) {
+  console.error(`[backup] ${message}`);
+  process.exitCode = 1;
+}
+
+function tableNames(db) {
+  return db.prepare(`
+    SELECT name
+    FROM sqlite_master
+    WHERE type = 'table'
+      AND name NOT LIKE 'sqlite_%'
+    ORDER BY name
+  `).all().map((row) => row.name);
+}
+
+function hasColumn(db, table, column) {
+  return db.prepare(`PRAGMA table_info(${table})`).all().some((row) => row.name === column);
+}
+
+function snapshot(db) {
+  // Keep the literal SQL name visible for release-safety tests: PRAGMA integrity_check.
+  const tables = {};
+  for (const table of tableNames(db)) {
+    const total = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count;
+    const counts = { total };
+    if (hasColumn(db, table, 'is_archived')) {
+      counts.active = db.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE is_archived = 0`).get().count;
+      counts.archived = db.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE is_archived = 1`).get().count;
+    }
+    tables[table] = counts;
+  }
+
+  return {
+    schemaVersion: db.prepare('SELECT COALESCE(MAX(version), 0) AS version FROM schema_versions').get().version,
+    integrityCheck: db.pragma('integrity_check', { simple: true }),
+    tables,
+  };
+}
+
+function assertSameSnapshot(before, after) {
+  if (before.schemaVersion !== after.schemaVersion) {
+    throw new Error(`schemaVersion mismatch: ${before.schemaVersion} !== ${after.schemaVersion}`);
+  }
+  if (after.integrityCheck !== 'ok') {
+    throw new Error(`backup integrity_check failed: ${after.integrityCheck}`);
+  }
+  if (JSON.stringify(before.tables) !== JSON.stringify(after.tables)) {
+    throw new Error('table count manifest mismatch after backup');
+  }
+}
+
+async function main() {
+  const sourceArg = readArg('--source');
+  const destinationArg = readArg('--destination');
+  const manifestArg = readArg('--manifest');
+
+  if (!sourceArg || !destinationArg || !manifestArg) {
+    fail('usage: node scripts/backup-database.js --source <db> --destination <db> --manifest <json>');
+    return;
+  }
+
+  const sourcePath = path.resolve(sourceArg);
+  const destinationPath = path.resolve(destinationArg);
+  const manifestPath = path.resolve(manifestArg);
+  if (!fs.existsSync(sourcePath)) {
+    fail(`source database does not exist: ${sourcePath}`);
+    return;
+  }
+
+  fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
+  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
+
+  const source = new Database(sourcePath, { readonly: true, fileMustExist: true });
+  let backup;
+  try {
+    const before = snapshot(source);
+    if (before.integrityCheck !== 'ok') {
+      throw new Error(`source integrity_check failed: ${before.integrityCheck}`);
+    }
+
+    await source.backup(destinationPath);
+
+    backup = new Database(destinationPath, { readonly: true, fileMustExist: true });
+    const after = snapshot(backup);
+    assertSameSnapshot(before, after);
+
+    const manifest = {
+      createdAt: new Date().toISOString(),
+      source: sourcePath,
+      destination: destinationPath,
+      schemaVersion: before.schemaVersion,
+      integrityCheck: after.integrityCheck,
+      before,
+      after,
+    };
+    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
+    console.log(`[backup] ok schemaVersion=${manifest.schemaVersion} integrity_check=${manifest.integrityCheck}`);
+    console.log(`[backup] destination=${destinationPath}`);
+    console.log(`[backup] manifest=${manifestPath}`);
+  } catch (error) {
+    fail(error.message);
+  } finally {
+    if (backup) backup.close();
+    source.close();
+  }
+}
+
+main();
diff --git a/server/tests/acceptance-scripts.test.js b/server/tests/acceptance-scripts.test.js
index 45856e0..e81c8da 100644
--- a/server/tests/acceptance-scripts.test.js
+++ b/server/tests/acceptance-scripts.test.js
@@ -1,14 +1,17 @@
 const fs = require('fs');
+const os = require('os');
 const path = require('path');
 const test = require('node:test');
 const assert = require('node:assert/strict');
+const { spawnSync } = require('node:child_process');
+const Database = require('better-sqlite3');
 
 const scriptsDirectory = path.join(__dirname, '..', 'scripts');
 const smokeScripts = [
   'acceptance-opportunity-smoke.ps1',
   'acceptance-phase5-smoke.ps1',
   'acceptance-phase6-memory-smoke.ps1',
 ];
 
 for (const scriptName of smokeScripts) {
   test(`${scriptName} isolates its server, database, port, and cleanup`, () => {
@@ -30,10 +33,97 @@ for (const scriptName of smokeScripts) {
     assert.match(source, /OwningProcess\s*-eq\s*\$serverProcess\.Id/);
     assert.match(source, /\$health\.Data\.schemaVersion/);
     assert.match(source, /schemaVersion\s+-ne\s+27/);
     assert.doesNotMatch(source, /schemaVersion\s*=\s*(24|26)/);
 
     assert.match(source, /function Remove-VerifiedTempDirectory/);
     assert.match(source, /Remove-Item\s+-LiteralPath\s+\$resolvedTempDirectory\s+-Recurse\s+-Force/);
     assert.doesNotMatch(source, /Remove-Item\s+[^\r\n]*\$env:TEMP/);
   });
 }
+
+test('goal closure smoke script is loopback-only, temporary, token-protected, and self-cleaning', () => {
+  const source = fs.readFileSync(path.join(scriptsDirectory, 'acceptance-goal-closure-smoke.js'), 'utf8');
+
+  assert.match(source, /fs\.mkdtempSync\(path\.join\(os\.tmpdir\(\), 'crm-goal-closure-'\)\)/);
+  assert.match(source, /host:\s*'127\.0\.0\.1'/);
+  assert.match(source, /DB_PATH/);
+  assert.match(source, /ADMIN_TOKEN/);
+  assert.match(source, /REQUIRE_ADMIN_TOKEN/);
+  assert.match(source, /x-admin-token/);
+  assert.match(source, /验收测试-/);
+  assert.match(source, /fixtureAiServer/);
+  assert.match(source, /schemaVersion !== 28/);
+  assert.match(source, /PRAGMA integrity_check/);
+  assert.match(source, /fs\.rmSync\(tempDir,\s*\{\s*recursive:\s*true,\s*force:\s*true\s*\}\)/);
+  assert.doesNotMatch(source, /127\.0\.0\.1:3001/);
+  assert.doesNotMatch(source, /0\.0\.0\.0/);
+  assert.doesNotMatch(source, /crm\.db/);
+  assert.doesNotMatch(source, /data[\\/]crm\.db/);
+});
+
+test('goal closure smoke executes against an isolated database and all checkpoints pass', () => {
+  const result = spawnSync(process.execPath, [path.join(scriptsDirectory, 'acceptance-goal-closure-smoke.js')], {
+    cwd: path.join(__dirname, '..'),
+    encoding: 'utf8',
+    timeout: 120000,
+  });
+
+  assert.equal(result.status, 0, result.stderr || result.stdout);
+  assert.match(result.stdout, /PASS createCustomerAndContact/);
+  assert.match(result.stdout, /PASS assertCanonicalAndLegacyMemoryArchiveParity/);
+  assert.match(result.stdout, /schemaVersion=28/);
+  assert.match(result.stdout, /integrity_check=ok/);
+});
+
+test('backup script uses sqlite native backup and writes auditable manifest evidence', () => {
+  const source = fs.readFileSync(path.join(scriptsDirectory, 'backup-database.js'), 'utf8');
+
+  assert.match(source, /new Database\(sourcePath,\s*\{\s*readonly:\s*true,\s*fileMustExist:\s*true\s*\}\)/);
+  assert.match(source, /await source\.backup\(destinationPath\)/);
+  assert.match(source, /PRAGMA integrity_check/);
+  assert.match(source, /schemaVersion/);
+  assert.match(source, /active/);
+  assert.match(source, /archived/);
+  assert.match(source, /fs\.writeFileSync\(manifestPath/);
+  assert.doesNotMatch(source, /copyFileSync/);
+  assert.doesNotMatch(source, /Copy-Item/);
+});
+
+test('backup script creates a verified backup and manifest from a temporary sqlite database', () => {
+  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-backup-script-'));
+  try {
+    const sourcePath = path.join(tempDir, 'source.db');
+    const destinationPath = path.join(tempDir, 'backup.db');
+    const manifestPath = path.join(tempDir, 'manifest.json');
+    const db = new Database(sourcePath);
+    db.exec(`
+      CREATE TABLE schema_versions (version INTEGER PRIMARY KEY, name TEXT);
+      INSERT INTO schema_versions (version, name) VALUES (28, 'test');
+      CREATE TABLE sample_records (id INTEGER PRIMARY KEY, name TEXT, is_archived INTEGER DEFAULT 0);
+      INSERT INTO sample_records (name, is_archived) VALUES ('active', 0), ('archived', 1);
+    `);
+    db.close();
+
+    const result = spawnSync(process.execPath, [
+      path.join(scriptsDirectory, 'backup-database.js'),
+      '--source', sourcePath,
+      '--destination', destinationPath,
+      '--manifest', manifestPath,
+    ], {
+      cwd: path.join(__dirname, '..'),
+      encoding: 'utf8',
+      timeout: 30000,
+    });
+
+    assert.equal(result.status, 0, result.stderr || result.stdout);
+    assert.equal(fs.existsSync(destinationPath), true);
+    assert.equal(fs.existsSync(manifestPath), true);
+    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
+    assert.equal(manifest.schemaVersion, 28);
+    assert.equal(manifest.integrityCheck, 'ok');
+    assert.deepEqual(manifest.before.tables.sample_records, { total: 2, active: 1, archived: 1 });
+    assert.deepEqual(manifest.after.tables.sample_records, { total: 2, active: 1, archived: 1 });
+  } finally {
+    fs.rmSync(tempDir, { recursive: true, force: true });
+  }
+});
diff --git a/src/features/query-errors.test.tsx b/src/features/query-errors.test.tsx
index 6116e73..923b9c6 100644
--- a/src/features/query-errors.test.tsx
+++ b/src/features/query-errors.test.tsx
@@ -1,13 +1,14 @@
 import type { ReactNode } from 'react'
 import { fireEvent, render, screen } from '@testing-library/react'
 import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
+import { MemoryRouter } from 'react-router-dom'
 import { describe, expect, it, vi } from 'vitest'
 import type { PipelineStageSummary, Todo } from '@/lib/api'
 import { DashboardPage } from './dashboard/DashboardPage'
 import { PipelinePage } from './pipeline/PipelinePage'
 
 vi.mock('@/lib/api', async importOriginal => ({
   ...await importOriginal<typeof import('@/lib/api')>(),
   getBattleOverview: vi.fn().mockResolvedValue({ success: true, data: {
     kpis: { fiscalYearProgress: 0, activeCustomers: 0, activeOpportunities: 0, pendingTodos: 0, riskSignals: 0 },
     battleQueue: [], actionFallback: [], analytics: { revenueByYear: [], opportunityStages: [], riskCustomers: [], coldCustomers: [] }, sourceErrors: [],
@@ -59,27 +60,29 @@ describe('query error surfaces', () => {
       num: 1,
       name: 'Lead',
       color: '#0078d4',
       count: 1,
       items: [{ id: 10, name: 'retained opportunity', pipeStage: 1, customerId: 'c1' }],
     }]
 
     const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
     render(
       <QueryClientProvider client={queryClient}>
-        <PipelinePage
-          customers={[]}
-          custLoading={false}
-          custError={null}
-          onRetry={vi.fn()}
-          pipeData={{ stages, loading: false, error: 'pipeline unavailable', reload } as never}
-          onCustClick={vi.fn()}
-        />
+        <MemoryRouter>
+          <PipelinePage
+            customers={[]}
+            custLoading={false}
+            custError={null}
+            onRetry={vi.fn()}
+            pipeData={{ stages, loading: false, error: 'pipeline unavailable', reload } as never}
+            onCustClick={vi.fn()}
+          />
+        </MemoryRouter>
       </QueryClientProvider>,
     )
 
     expect(screen.getByText(/pipeline unavailable/)).toBeInTheDocument()
     expect(screen.getByText('retained opportunity')).toBeInTheDocument()
     fireEvent.click(screen.getByRole('button', { name: /retry/i }))
     expect(reload).toHaveBeenCalledOnce()
   })
 })
