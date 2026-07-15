#!/usr/bin/env node
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const Database = require('better-sqlite3');

const serverRoot = path.join(__dirname, '..');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-goal-closure-'));
const dbPath = path.join(tempDir, 'acceptance.sqlite');
const adminToken = 'acceptance-admin-token';
const prefix = '验收测试-';
let crmProcess = null;
let fixtureAiServer = null;

function logPass(name) {
  console.log(`PASS ${name}`);
}

function fail(message) {
  throw new Error(message);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

function listen(server) {
  return new Promise((resolve) => {
    server.listen({ host: '127.0.0.1', port: 0 }, () => resolve(server.address().port));
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen({ host: '127.0.0.1', port: 0 }, () => {
      const port = server.address().port;
      server.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

async function startFixtureAi() {
  fixtureAiServer = http.createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/v1/chat/completions') {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not found' }));
      return;
    }
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      const payload = body ? JSON.parse(body) : {};
      const text = (payload.messages || []).map((message) => message.content || '').join('\n');
      const content = text.includes('fullReportText') || text.includes('"salesEntries"')
        ? JSON.stringify({
            salesEntries: [{ customerName: `${prefix}客户A`, content: `${prefix}本周完成方案确认并推进下一步报价。` }],
            insights: [`${prefix}我需要更早暴露商机阻塞点。`],
            feeling: `${prefix}节奏更清楚了`,
            summary: `${prefix}本周围绕客户A完成作战记录、商机推进和行动复盘。`,
            nextWeekSuggestions: [`${prefix}继续推进报价确认`, `${prefix}复盘阻塞处理`],
            newCustomers: [],
            fullReportText: `${prefix}完整周报文本：客户推进、商机动作、反思洞察、下周计划。`,
          })
        : `${prefix}请从客户推进、商机阻塞和下周行动三个角度继续反思。`;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        model: 'fixture-crm-smoke',
        choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      }));
    });
  });
  const port = await listen(fixtureAiServer);
  return `http://127.0.0.1:${port}/v1`;
}

function closeServer(server) {
  return new Promise((resolve) => {
    if (!server) return resolve();
    server.close(() => resolve());
  });
}

async function startCrmServer(port) {
  crmProcess = spawn(process.execPath, ['index.js'], {
    cwd: serverRoot,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      HOST: '127.0.0.1',
      PORT: String(port),
      DB_PATH: dbPath,
      REQUIRE_ADMIN_TOKEN: 'true',
      ADMIN_TOKEN: adminToken,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let output = '';
  crmProcess.stdout.on('data', (chunk) => { output += chunk.toString(); });
  crmProcess.stderr.on('data', (chunk) => { output += chunk.toString(); });

  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (crmProcess.exitCode !== null) fail(`CRM server exited early:\n${output}`);
    try {
      const health = await request(baseUrl, 'GET', '/api/health');
      if (health.status === 200) return baseUrl;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  fail(`CRM server did not become healthy:\n${output}`);
}

function stopCrmServer() {
  return new Promise((resolve) => {
    if (!crmProcess || crmProcess.exitCode !== null) return resolve();
    crmProcess.once('exit', () => resolve());
    crmProcess.kill();
    setTimeout(() => {
      if (crmProcess && crmProcess.exitCode === null) crmProcess.kill('SIGKILL');
    }, 2000).unref();
  });
}

async function request(baseUrl, method, pathname, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) headers['x-admin-token'] = adminToken;
  const response = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const parsed = text ? JSON.parse(text) : null;
  return { status: response.status, body: parsed };
}

async function expectOk(baseUrl, method, pathname, body, allowed = [200, 201]) {
  const response = await request(baseUrl, method, pathname, body);
  if (!allowed.includes(response.status)) {
    fail(`${method} ${pathname} returned ${response.status}: ${JSON.stringify(response.body)}`);
  }
  return response.body;
}

async function createCustomerAndContact(baseUrl, state) {
  const customer = await expectOk(baseUrl, 'POST', '/api/customers', {
    name: `${prefix}客户A`,
    color: 'red',
    industry: `${prefix}自动化`,
    revenue: '100',
    comp: `${prefix}竞品线索`,
    risk: `${prefix}交付周期风险`,
  });
  state.customerId = customer.data.id;
  const contact = await expectOk(baseUrl, 'POST', `/api/customers/${state.customerId}/contacts`, {
    name: `${prefix}联系人A`,
    role: '采购',
    stars: 4,
  });
  assert(contact.data.id, 'contact id missing');
  logPass('createCustomerAndContact');
}

async function createAndFilterThreeNoteCategories(baseUrl, state) {
  const categories = ['customer_followup', 'internal', 'personal_review'];
  for (const category of categories) {
    await expectOk(baseUrl, 'POST', '/api/notes', {
      customerId: category === 'customer_followup' ? state.customerId : null,
      category,
      content: `${prefix}${category} 速记`,
    });
    const list = await expectOk(baseUrl, 'GET', `/api/notes?category=${category}`);
    assert(list.data.some((note) => note.content.startsWith(prefix)), `missing note category ${category}`);
  }
  logPass('createAndFilterThreeNoteCategories');
}

async function createUnlinkedNoteThenLinkCustomer(baseUrl, state) {
  const note = await expectOk(baseUrl, 'POST', '/api/notes', {
    category: 'customer_followup',
    content: `${prefix}先不关联客户的速记，稍后补链`,
  });
  assert(!note.data.customerId, 'quick note should start unlinked');
  const linked = await expectOk(baseUrl, 'PUT', `/api/notes/${note.data.id}/link-customer`, {
    customerId: state.customerId,
  });
  assert(linked.data.customerId === state.customerId, 'quick note link failed');
  logPass('createUnlinkedNoteThenLinkCustomer');
}

async function createAdvanceAndReviewOpportunity(baseUrl, state) {
  const opportunity = await expectOk(baseUrl, 'POST', '/api/opportunities', {
    customerId: state.customerId,
    name: `${prefix}商机A`,
    stage: '方案',
    amount: '88',
    pipeStage: 1,
    statusDescription: `${prefix}初始评估`,
    probability: 30,
    nextAction: `${prefix}确认技术参数`,
  });
  state.opportunityId = opportunity.data.id;
  const moved = await expectOk(baseUrl, 'PUT', `/api/opportunities/${state.opportunityId}/stage`, { stage: 3 });
  assert(moved.data.pipeStage === 3, 'opportunity stage did not advance');
  await expectOk(baseUrl, 'POST', `/api/opportunities/${state.opportunityId}/activities`, {
    activityType: 'review',
    detail: `${prefix}完成阶段复盘`,
  });
  const activities = await expectOk(baseUrl, 'GET', `/api/opportunities/${state.opportunityId}/activities`);
  assert(activities.data.length >= 3, 'opportunity timeline too short');
  logPass('createAdvanceAndReviewOpportunity');
}

async function createBattleNotePreviewAndConfirmMemory(baseUrl, state) {
  const note = await expectOk(baseUrl, 'POST', `/api/customers/${state.customerId}/battle-notes`, {
    noteType: 'strategy',
    battleStatus: 'focus',
    rawContent: `${prefix}客户关注交付周期，需要先给低风险方案。`,
    structuredSummary: `${prefix}交付风险优先`,
    riskSignal: `${prefix}周期敏感`,
    nextAction: `${prefix}输出替代方案`,
  });
  state.battleNoteId = note.data.id;
  await expectOk(baseUrl, 'PATCH', `/api/customers/${state.customerId}/battle-notes/${state.battleNoteId}/ai-draft`, {
    aiDraft: `${prefix}建议先确认最小可交付范围。`,
  });
  const preview = await expectOk(baseUrl, 'GET', `/api/customers/${state.customerId}/battle-notes/${state.battleNoteId}/memory-preview`);
  assert(preview.version && preview.candidates.length >= 2, 'battle memory preview incomplete');
  const confirmed = await expectOk(baseUrl, 'POST', `/api/customers/${state.customerId}/battle-notes/${state.battleNoteId}/confirm`, {
    expectedVersion: preview.version,
    includeAiDraft: true,
  });
  assert(confirmed.confirmedMemoryIds.length >= 2, 'battle memories not confirmed');
  state.memoryId = confirmed.confirmedMemoryIds[0];
  logPass('createBattleNotePreviewAndConfirmMemory');
}

async function assertBattleRoomSummaryTodosAndTimeline(baseUrl, state) {
  await expectOk(baseUrl, 'POST', '/api/todos', {
    text: `${prefix}跟进商机A报价`,
    customerId: state.customerId,
    opportunityId: state.opportunityId,
    category: 'customer_followup',
  });
  const room = await expectOk(baseUrl, 'GET', `/api/customers/${state.customerId}/battle-room`);
  assert(room.data.summary.largestOpportunity?.id === state.opportunityId, 'battle room missing opportunity');
  assert(room.data.todos.pending.some((todo) => todo.opportunityId === state.opportunityId), 'battle room missing opportunity todo');
  const todos = await expectOk(baseUrl, 'GET', `/api/todos?opportunityId=${state.opportunityId}`);
  assert(todos.data.some((todo) => todo.text.startsWith(prefix)), 'opportunity todo missing');
  const activities = await expectOk(baseUrl, 'GET', `/api/opportunities/${state.opportunityId}/activities`);
  assert(activities.data.some((activity) => activity.activityType === 'review'), 'timeline review activity missing');
  assert(room.data.recentActivities.some((activity) => activity.sourceKind === 'opportunity_activity'), 'battle room timeline missing opportunity activity');
  logPass('assertBattleRoomSummaryTodosAndTimeline');
}

async function runThreeReflectionPhasesAndConfirmFullReport(baseUrl, state) {
  const weekId = '2026-W24';
  await expectOk(baseUrl, 'PUT', `/api/weekly/${weekId}/focuses`, { focuses: [`${prefix}推进客户A`] });
  await expectOk(baseUrl, 'PUT', `/api/weekly/${weekId}/daily-notes`, {
    dayKey: 'mon',
    content: `${prefix}客户A完成商机沟通，明确交付风险。`,
  });
  const first = await expectOk(baseUrl, 'POST', '/api/ai/weekly-reflection', { weekId, conversation: [] });
  const second = await expectOk(baseUrl, 'POST', '/api/ai/weekly-reflection', {
    weekId,
    conversation: [{ role: 'assistant', content: first.data.question }, { role: 'user', content: `${prefix}我发现阻塞暴露太晚。` }],
  });
  const third = await expectOk(baseUrl, 'POST', '/api/ai/weekly-reflection', {
    weekId,
    conversation: [
      { role: 'assistant', content: first.data.question },
      { role: 'user', content: `${prefix}我发现阻塞暴露太晚。` },
      { role: 'assistant', content: second.data.question },
      { role: 'user', content: `${prefix}下周要更早拉齐交付边界。` },
    ],
  });
  assert(third.data.question.includes(prefix), 'third reflection did not use fixture response');
  const conclusion = await expectOk(baseUrl, 'POST', '/api/ai/weekly-reflection/conclude', {
    weekId,
    conversation: [{ role: 'user', content: `${prefix}完整复盘` }],
  });
  assert(conclusion.data.memoryWriteRequiredConfirmation === true, 'reflection should require confirmation');
  assert(conclusion.data.fullReportText.includes(prefix), 'full report text missing');
  const confirmed = await expectOk(baseUrl, 'POST', '/api/ai/weekly-reflection/confirm', {
    draftId: conclusion.data.draftId,
  });
  assert(confirmed.data.status === 'confirmed', 'reflection confirm failed');
  logPass('runThreeReflectionPhasesAndConfirmFullReport');
}

async function createAcceptedAndRejectedFeedbackAndAudit(baseUrl) {
  await expectOk(baseUrl, 'POST', '/api/ai/coach/feedback', {
    category: 'pipeline',
    itemIndex: 0,
    rating: 5,
    note: `${prefix}采纳`,
    coachContext: JSON.stringify({ originalItem: `${prefix}建议A` }),
  });
  await expectOk(baseUrl, 'POST', '/api/ai/coach/feedback', {
    category: 'weekly',
    itemIndex: 1,
    rating: 2,
    note: `${prefix}拒绝`,
    coachContext: JSON.stringify({ originalItem: `${prefix}建议B` }),
  });
  const audit = await expectOk(baseUrl, 'GET', '/api/ai/audit');
  assert(audit.data.feedback.total >= 2, 'feedback audit total missing');
  assert(audit.data.feedback.accepted >= 1, 'accepted feedback missing');
  assert(audit.data.feedback.rejected >= 1, 'rejected feedback missing');
  logPass('createAcceptedAndRejectedFeedbackAndAudit');
}

async function assertCanonicalAndLegacyMemoryArchiveParity(baseUrl) {
  const canonicalReason = `${prefix}canonical archive`;
  const legacyReason = 'Archived through legacy /api/ai/memory/:id compatibility route';
  const canonical = await expectOk(baseUrl, 'POST', '/api/memories', {
    memoryType: 'insight',
    title: `${prefix}canonical archive parity`,
    content: `${prefix}canonical memory to archive`,
  });
  const legacy = await expectOk(baseUrl, 'POST', '/api/memories', {
    memoryType: 'insight',
    title: `${prefix}legacy archive parity`,
    content: `${prefix}legacy memory to archive`,
  });
  const canonicalArchive = await expectOk(baseUrl, 'DELETE', `/api/memories/${canonical.data.id}`, { reason: canonicalReason });
  assert(canonicalArchive.success === true, 'canonical archive did not report success');
  const legacyArchive = await expectOk(baseUrl, 'DELETE', `/api/ai/memory/${legacy.data.id}`, { reason: `${prefix}legacy archive` });
  assert(legacyArchive.archived === 1 && legacyArchive.deleted === 0, 'legacy archive did not report soft archive');

  const archived = await expectOk(baseUrl, 'GET', '/api/memories?includeArchived=true&keyword=archive%20parity&limit=50');
  const archivedById = new Map(archived.data.map((memory) => [memory.id, memory]));
  const canonicalArchived = archivedById.get(canonical.data.id);
  const legacyArchived = archivedById.get(legacy.data.id);
  assert(canonicalArchived?.isArchived === true, 'canonical archive was not durable');
  assert(legacyArchived?.isArchived === true, 'legacy archive was not durable');
  assert(canonicalArchived.reviewStatus === 'archived', 'canonical reviewStatus mismatch');
  assert(legacyArchived.reviewStatus === 'archived', 'legacy reviewStatus mismatch');
  assert(canonicalArchived.reviewNote === canonicalReason, 'canonical archive reason mismatch');
  assert(legacyArchived.reviewNote === legacyReason, 'legacy archive reason mismatch');
  assert(canonicalArchived.reviewedAt, 'canonical reviewedAt missing');
  assert(legacyArchived.reviewedAt, 'legacy reviewedAt missing');
  const pool = await expectOk(baseUrl, 'GET', '/api/ai/memory-pool?limit=50');
  const activeIds = new Set(pool.data.map((item) => item.id));
  assert(!activeIds.has(canonical.data.id), 'canonical archived memory still active');
  assert(!activeIds.has(legacy.data.id), 'legacy archived memory still active');
  logPass('assertCanonicalAndLegacyMemoryArchiveParity');
}

function assertIntegrity() {
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });
  try {
    const integrity = db.pragma('integrity_check', { simple: true });
    if (integrity !== 'ok') fail(`PRAGMA integrity_check returned ${integrity}`);
    console.log('integrity_check=ok');
  } finally {
    db.close();
  }
}

async function main() {
  const state = {};
  const fixtureBaseUrl = await startFixtureAi();
  const port = await freePort();
  const baseUrl = await startCrmServer(port);
  const health = await expectOk(baseUrl, 'GET', '/api/health');
  if (health.schemaVersion !== 28) fail(`schemaVersion !== 28: ${health.schemaVersion}`);
  console.log(`schemaVersion=${health.schemaVersion}`);

  await expectOk(baseUrl, 'POST', '/api/ai/config', {
    provider: 'fixture',
    apiKey: 'fixture-api-key',
    baseUrl: fixtureBaseUrl,
    model: 'fixture-crm-smoke',
    maxTokens: 1024,
    temperature: 0,
  });

  await createCustomerAndContact(baseUrl, state);
  await createAndFilterThreeNoteCategories(baseUrl, state);
  await createUnlinkedNoteThenLinkCustomer(baseUrl, state);
  await createAdvanceAndReviewOpportunity(baseUrl, state);
  await createBattleNotePreviewAndConfirmMemory(baseUrl, state);
  await assertBattleRoomSummaryTodosAndTimeline(baseUrl, state);
  await runThreeReflectionPhasesAndConfirmFullReport(baseUrl, state);
  await createAcceptedAndRejectedFeedbackAndAudit(baseUrl, state);
  await assertCanonicalAndLegacyMemoryArchiveParity(baseUrl, state);
  assertIntegrity();
}

main()
  .catch((error) => {
    console.error(`FAIL ${error.stack || error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await stopCrmServer();
    await closeServer(fixtureAiServer);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });
