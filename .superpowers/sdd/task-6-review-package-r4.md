# Review Package Task 6 R4

Base: 06167cb
Head: 2422c9a

## Commits

2422c9a fix: avoid stale weekly reflection readback race
f9393ec fix: reset weekly reflection state on week switch
a0a40d7 fix: close weekly reflection review gaps
bf9b295 feat: deepen weekly reflection and persist full reports

## Diff Stat

 .superpowers/sdd/task-6-report.md              |  39 ++++++
 server/routes/ai.js                            |  19 +++
 server/services/ai/weeklyReflectionPhase.js    |  30 +++++
 server/services/ai/weeklyReflectionService.js  |  59 +++++++--
 server/tests/weekly-reflection-confirm.test.js |  89 ++++++++++++++
 server/tests/weekly-reflection.test.js         |  21 ++++
 src/lib/api.ts                                 |   9 +-
 src/pages/WeeklyPage.test.tsx                  | 164 ++++++++++++++++++++++++-
 src/pages/WeeklyPage.tsx                       |  41 ++++++-
 9 files changed, 455 insertions(+), 16 deletions(-)

## Full Diff

diff --git a/.superpowers/sdd/task-6-report.md b/.superpowers/sdd/task-6-report.md
new file mode 100644
index 0000000..cc242a9
--- /dev/null
+++ b/.superpowers/sdd/task-6-report.md
@@ -0,0 +1,39 @@
+# Task 6 Report
+
+Status: DONE
+
+Implemented the three-phase weekly reflection flow with a monotonic phase machine, phase-specific prompts, and phase readback in the UI. Confirmed weekly reflections now persist a required full report, generate a deterministic complete fallback when the provider omits it, and expose the latest confirmed report through a read-only endpoint.
+
+Validation completed:
+
+- `npm.cmd run test:backend -- server/tests/weekly-reflection.test.js server/tests/weekly-reflection-confirm.test.js` (59 passed)
+- `npm.cmd run test:frontend -- src/pages/WeeklyPage.test.tsx` (10 passed)
+- `npm.cmd run build` (passed; existing chunk-size warning)
+- `npm.cmd run lint` (passed)
+
+The confirmed-memory path remains idempotent. Empty reflection answers do not make API requests, and reflection failures leave regular weekly editing available.
+
+Review fix round:
+
+- Preserved provider-supplied `fullReportText` through weekly reflection conclusion.
+- Kept the user's drafted reflection answer when AI generation fails.
+- Added confirmed-reflection readback when opening a non-current week.
+
+Review fix round 2:
+
+- Added a regression test for switching from a confirmed week to a week with no confirmed readback.
+- Cleared stale reflection state and unbound the prior week when `openWeek` changes without confirmed readback.
+- Rebound conclude/send fallback behavior to the opened week instead of silently falling back to the current week.
+- `npm.cmd run test:frontend -- src/pages/WeeklyPage.test.tsx` (11 passed)
+- `npm.cmd run test:backend -- server/tests/weekly-reflection.test.js server/tests/weekly-reflection-confirm.test.js` (59 passed)
+- `npm.cmd run build` (passed; existing chunk-size warning)
+- `npm.cmd run lint` (passed)
+
+Review fix round 3:
+
+- Added a delayed readback race regression test: a late current-week confirmed response must not rehydrate stale reflection state after switching to an unconfirmed prior week.
+- Removed confirmed-reflection state writes from `loadReports()` so the opened-week effect is the single owner of reflection readback state.
+- `npm.cmd run test:frontend -- src/pages/WeeklyPage.test.tsx` (12 passed)
+- `npm.cmd run test:backend -- server/tests/weekly-reflection.test.js server/tests/weekly-reflection-confirm.test.js` (59 passed)
+- `npm.cmd run build` (passed; existing chunk-size warning)
+- `npm.cmd run lint` (passed)
diff --git a/server/routes/ai.js b/server/routes/ai.js
index 5a31414..dcd9dba 100644
--- a/server/routes/ai.js
+++ b/server/routes/ai.js
@@ -348,20 +348,39 @@ router.post('/weekly-reflection/confirm', (req, res) => {
       return data;
     })();
 
     res.json({ success: true, data: confirmedData });
   } catch (err) {
     console.error('[ai] weekly reflection confirm error:', err.message);
     res.status(500).json({ success: false, error: err.message });
   }
 });
 
+// ─── GET /api/ai/weekly-reflection/confirmed ─────────────────────
+router.get('/weekly-reflection/confirmed', (req, res) => {
+  const weekId = String(req.query.weekId || '').trim();
+  if (!weekId) return res.status(400).json({ error: 'weekId is required' });
+
+  try {
+    const db = require('../database');
+    const draft = db.prepare(`
+      SELECT confirmed_json FROM weekly_reflection_drafts
+      WHERE week_id = ? AND status = 'confirmed'
+      ORDER BY datetime(confirmed_at) DESC, id DESC
+      LIMIT 1
+    `).get(weekId);
+    res.json({ data: draft ? JSON.parse(draft.confirmed_json) : null });
+  } catch (err) {
+    res.status(500).json({ error: err.message });
+  }
+});
+
 // ─── POST /api/ai/customer-strategy ──────────────────────────────
 // 客户作战笔记 — AI 分析并生成策略建议
 router.post('/customer-strategy', (req, res) => {
   const { customerId, note, noteType } = req.body;
   if (!customerId || !note) return res.status(400).json({ error: 'customerId and note are required' });
   (async () => {
     try {
       const { getProvider } = require('../services/ai/aiProvider');
       const { buildCustomerContext } = require('../services/contextBuilder');
       const provider = getProvider();
diff --git a/server/services/ai/weeklyReflectionPhase.js b/server/services/ai/weeklyReflectionPhase.js
new file mode 100644
index 0000000..3178fa1
--- /dev/null
+++ b/server/services/ai/weeklyReflectionPhase.js
@@ -0,0 +1,30 @@
+const REFLECTION_PHASES = {
+  DIVERGENT_SCAN: 'divergent_scan',
+  FOCUSED_DEEPENING: 'focused_deepening',
+  CONVERGENT_ACTION: 'convergent_action',
+};
+
+function countNonEmptyUserTurns(conversation) {
+  return (conversation || []).filter((message) => (
+    message?.role === 'user' && typeof message.content === 'string' && message.content.trim()
+  )).length;
+}
+
+function getReflectionPhase(conversation) {
+  const userTurns = countNonEmptyUserTurns(conversation);
+  if (userTurns === 0) return REFLECTION_PHASES.DIVERGENT_SCAN;
+  if (userTurns === 1) return REFLECTION_PHASES.FOCUSED_DEEPENING;
+  return REFLECTION_PHASES.CONVERGENT_ACTION;
+}
+
+function getReflectionPromptInstructions(phase) {
+  if (phase === REFLECTION_PHASES.FOCUSED_DEEPENING) {
+    return '围绕用户刚才选择的同一主题继续追问，结合具体客户或事件，追问判断依据、证据或重复出现的模式。不要换题。';
+  }
+  if (phase === REFLECTION_PHASES.CONVERGENT_ACTION) {
+    return '把已经出现的洞察收敛为一项可衡量的下周行动，明确对象、动作和完成标准。';
+  }
+  return '基于已验证的周报素材，提供2-3个不同且具体的反思切入点，供用户选择。';
+}
+
+module.exports = { REFLECTION_PHASES, countNonEmptyUserTurns, getReflectionPhase, getReflectionPromptInstructions };
diff --git a/server/services/ai/weeklyReflectionService.js b/server/services/ai/weeklyReflectionService.js
index 6dc2d57..96aefe4 100644
--- a/server/services/ai/weeklyReflectionService.js
+++ b/server/services/ai/weeklyReflectionService.js
@@ -1,26 +1,60 @@
 // server/services/ai/weeklyReflectionService.js
 // 周报 AI 反思对话 — 多轮引导式反思，以提问代替总结
 
 const db = require('../../database');
 const { getProvider } = require('./aiProvider');
 const { getIsoWeekRange } = require('../weekRange');
+const { countNonEmptyUserTurns, getReflectionPhase, getReflectionPromptInstructions } = require('./weeklyReflectionPhase');
 
 function queryWeeklySource(sourceKind, sourceErrors, query) {
   try {
     return query();
   } catch (error) {
     sourceErrors.push({ sourceKind, error: error.message });
     return [];
   }
 }
 
+function normalizeStrings(value) {
+  return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim()) : [];
+}
+
+function buildCompleteReport(result, context) {
+  const insights = normalizeStrings(result.insights);
+  const nextWeekSuggestions = normalizeStrings(result.nextWeekSuggestions);
+  const summary = typeof result.summary === 'string' ? result.summary.trim() : '';
+  const fullReportText = typeof result.fullReportText === 'string' ? result.fullReportText.trim() : '';
+  const verifiedSources = (context.weeklySources || []).slice(0, 5)
+    .map((source) => [source.customerName, source.opportunityName, source.content].filter(Boolean).join('：'));
+
+  return {
+    ...result,
+    insights,
+    nextWeekSuggestions,
+    summary,
+    fullReportText: fullReportText || [
+      '本周重点与结果',
+      summary || normalizeStrings(context.focuses).join('；') || '基于已验证的周报记录完成回顾。',
+      '',
+      '已验证工作记录',
+      verifiedSources.join('\n') || '暂无可用的已验证工作记录。',
+      '',
+      '反思洞察',
+      insights.map((item, index) => `${index + 1}. ${item}`).join('\n') || '暂无。',
+      '',
+      '下周建议',
+      nextWeekSuggestions.map((item, index) => `${index + 1}. ${item}`).join('\n') || '暂无。',
+    ].join('\n'),
+  };
+}
+
 /**
  * 获取指定周的完整数据 + CRM 上下文
  */
 function getWeekContext(weekId) {
   const weekRange = getIsoWeekRange(weekId);
   const report = db.prepare('SELECT * FROM weekly_reports WHERE week_id = ?').get(weekId);
   if (!report) return null;
 
   const focuses = db.prepare('SELECT text FROM weekly_focuses WHERE week_id = ? ORDER BY sort_order').all(weekId);
   const actions = db.prepare('SELECT text, completed FROM weekly_actions WHERE week_id = ? ORDER BY sort_order').all(weekId);
@@ -174,23 +208,24 @@ async function generateReflection(weekId, conversation) {
 
   const ctx = getWeekContext(weekId);
   if (!ctx) throw new Error(`周报 ${weekId} 不存在`);
 
   // 读取用户交互哲学
   const philosophyRow = db.prepare(
     `SELECT content FROM ai_memories WHERE title LIKE '%AI教练交互哲学%' AND is_archived = 0 ORDER BY id DESC LIMIT 1`
   ).get();
   const philosophy = philosophyRow ? philosophyRow.content.slice(0, 400) : '';
 
-  const isFirstRound = !conversation || conversation.length === 0;
-  const userTurns = conversation ? conversation.filter(m => m.role === 'user').length : 0;
-  const shouldConverge = userTurns >= 2; // 第 2 轮用户回答后开始收敛
+  const phase = getReflectionPhase(conversation);
+  const isFirstRound = phase === 'divergent_scan';
+  const userTurns = countNonEmptyUserTurns(conversation);
+  const shouldConverge = phase === 'convergent_action';
 
   // 构建数据摘要
   const sourceSummary = ctx.weeklySources.map(source => {
     const relation = [source.customerName, source.opportunityName].filter(Boolean).join(' / ');
     return `[${source.sourceKind}#${source.sourceId}] ${relation ? relation + ': ' : ''}${source.content?.slice(0, 160)}`;
   }).join('；');
 
   const dataSummary = `
 周报：${ctx.label}
 本周重点：${ctx.focuses.join('；') || '未填写'}
@@ -243,46 +278,48 @@ ${historyText}
 - 然后换一个全新的角度提问，不要在上一个话题上继续深挖
 - 还没讨论过的维度可以问：其他客户的工作、Pipeline进展、执行力、判断逻辑、下周准备等
 - 问题要关联数据中的具体客户/项目/事件
 - 控制在80字以内，保持自然对话感
 ${ctx.weekMemories.length > 0 ? '- 注意：“本周已记录的记忆”中的话题已经讨论并记录过，请不要重复提问或重复写入相同内容' : ''}
 ${shouldConverge ? '- 对话已经进行了' + userTurns + '轮，请开始自然收敛。先对用户的分享做一个简短回应（2句话），然后提出最后一个反思性问题作为收尾' : ''}
 
 只返回你的回复，不要任何前缀或解释。`;
   }
 
-  const systemPrompt = '你是销售周报反思导师。你的角色是通过多角度提问帮助用户自我觉察，而非给出评价或建议。你的提问风格是广度发散、快速切换角度，而不是在一个话题上深挖。每轮对话应该覆盖不同的维度（客户工作、项目推进、执行力、判断力、下周准备等）。'
+  prompt = `你是用户的销售周报反思教练。\n\n本周已验证的工作上下文：\n${dataSummary}\n\n对话历史：\n${(conversation || []).map((message) => `${message.role === 'user' ? '用户' : 'AI'}：${message.content}`).join('\n') || '尚未开始'}\n\n当前阶段：${phase}\n${getReflectionPromptInstructions(phase)}\n\n只输出自然、简洁的下一句引导。`;
+
+  const systemPrompt = `你是销售周报反思教练。依据已验证的工作记录引导用户思考，不虚构事实。当前阶段为 ${phase}。`
     + (philosophy ? '\n\n【核心原则】\n' + philosophy : '');
 
   const res = await provider.generate(prompt, systemPrompt);
-  return { question: res.content.trim(), userTurns, shouldConverge };
+  return { question: res.content.trim(), userTurns, shouldConverge, phase };
 }
 
 /**
  * 结束反思 — 全面交付：客户识别 + 销售域写入 + 成长域写入 + 总结报告
  */
 async function concludeReflection(weekId, conversation) {
   const provider = getProvider();
   if (!provider.apiKey) throw new Error('未配置 AI API Key');
 
   const ctx = getWeekContext(weekId);
   if (!ctx) throw new Error(`周报 ${weekId} 不存在`);
 
   // 获取客户列表用于匹配
   const customers = db.prepare('SELECT id, name FROM customers WHERE is_archived = 0 ORDER BY name').all();
   const customerList = customers.map(c => c.name).join('、');
 
   const historyText = conversation.map(m =>
     m.role === 'user' ? `用户：${m.content}` : `AI：${m.content}`
   ).join('\n');
 
-  const prompt = `你是一个周报反思助手，需要完成以下四项任务并返回结构化 JSON。
+  let prompt = `你是一个周报反思助手，需要完成以下四项任务并返回结构化 JSON。
 
 ## 周报数据
 ${ctx.label}
 
 本周重点：${ctx.focuses.join('；') || '未填写'}
 下周计划：${ctx.actions.map(a => `${a.text}`).join('；') || '无'}（共${ctx.totalActions}条）
 每日记录：
 ${ctx.dailyNotes.join('\n') || '未填写'}
 活跃Pipeline：${ctx.pipeline.join('；') || '无'}
 最近笔记：${ctx.recentNotes.join('；') || '无'}
@@ -329,34 +366,36 @@ ${historyText || '无对话记录'}
 用 JSON 返回：
 {
   "salesEntries": [{ "customerName": string, "content": string }],
   "insights": [string],
   "feeling": string,
   "summary": string,
   "nextWeekSuggestions": [string],
   "newCustomers": [{ "name": string, "industry": string, "revenue": string, "comp": string, "risk": string, "context": string }]
 }`;
 
+  prompt += '\n\nfullReportText 为必填字符串。使用固定标题“本周重点与结果”“已验证工作记录”“反思洞察”“下周建议”生成完整周报。';
   const res = await provider.generate(prompt, '你是周报复思助手。严格基于数据提取，不添加臆测内容。客户关联只写有实质工作内容的条目。');
 
   try {
     const jsonMatch = res.content.match(/\{[\s\S]*\}/);
     if (jsonMatch) {
       const parsed = JSON.parse(jsonMatch[0]);
       // 验证结构
-      return {
+      return buildCompleteReport({
         salesEntries: Array.isArray(parsed.salesEntries) ? parsed.salesEntries : [],
         insights: Array.isArray(parsed.insights) ? parsed.insights : [],
         feeling: parsed.feeling || '',
         summary: parsed.summary || '',
         nextWeekSuggestions: Array.isArray(parsed.nextWeekSuggestions) ? parsed.nextWeekSuggestions : [],
         newCustomers: Array.isArray(parsed.newCustomers) ? parsed.newCustomers : [],
-      };
+        fullReportText: parsed.fullReportText || '',
+      }, ctx);
     }
   } catch (e) {
     console.error('[concludeReflection] JSON parse failed:', e.message);
   }
 
-  return { salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], newCustomers: [] };
+  return buildCompleteReport({ salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], newCustomers: [] }, ctx);
 }
 
-module.exports = { getWeekContext, generateReflection, concludeReflection };
+module.exports = { getWeekContext, generateReflection, concludeReflection, buildCompleteReport };
diff --git a/server/tests/weekly-reflection-confirm.test.js b/server/tests/weekly-reflection-confirm.test.js
index c99f429..c1614f2 100644
--- a/server/tests/weekly-reflection-confirm.test.js
+++ b/server/tests/weekly-reflection-confirm.test.js
@@ -5,32 +5,44 @@ const os = require('os');
 const path = require('path');
 const express = require('express');
 
 function loadAiRouter(dbPath) {
   process.env.DB_PATH = dbPath;
   for (const modulePath of [
     '../config/index.js',
     '../database.js',
     '../db/migrate.js',
     '../services/ai/aiProvider.js',
+    '../services/ai/openaiProvider.js',
     '../services/ai/disabledProvider.js',
     '../services/ai/weeklyReflectionService.js',
     '../routes/ai.js',
   ]) {
     delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
   }
   const db = require('../database');
   const reflectionService = require('../services/ai/weeklyReflectionService');
   const router = require('../routes/ai');
   return { db, reflectionService, router };
 }
 
+function setAiConfig(db) {
+  const upsert = db.prepare(`
+    INSERT INTO ai_system_state (key, value, updated_at)
+    VALUES (?, ?, datetime('now'))
+    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
+  `);
+  upsert.run('ai_apiKey', 'sk-验收测试-weekly-reflection');
+  upsert.run('ai_baseUrl', 'https://example.invalid/v1');
+  upsert.run('ai_model', '验收测试-model');
+}
+
 async function startAiApp(router) {
   const app = express();
   app.use(express.json());
   app.use('/api/ai', router);
   const server = await new Promise((resolve) => {
     const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
   });
   const { port } = server.address();
   return {
     baseUrl: `http://127.0.0.1:${port}/api/ai`,
@@ -60,38 +72,44 @@ test('weekly reflection requires confirmation before writing memories and confir
     reflectionService.concludeReflection = async () => ({
       salesEntries: [
         { customerName: '验收测试-确认客户', content: '验收测试-客户本周完成方案评审' },
         { customerName: '验收测试-待创建客户', content: '验收测试-新客户首次沟通' },
       ],
       insights: ['验收测试-我需要更早确认采购窗口'],
       feeling: '验收测试-有进展但节奏偏慢',
       summary: '验收测试-本周总结',
       nextWeekSuggestions: ['验收测试-下周行动'],
       newCustomers: [{ name: '验收测试-待创建客户', industry: '', revenue: '', comp: '', risk: '', context: '验收测试-首次沟通' }],
+      fullReportText: '本周重点与结果\n验收测试完整周报',
     });
 
     const before = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
     const concluded = await requestJson(`${app.baseUrl}/weekly-reflection/conclude`, {
       method: 'POST',
       body: JSON.stringify({ weekId, conversation: [] }),
     });
     assert.equal(concluded.response.status, 200);
     assert.equal(concluded.body.data.status, 'pending');
     assert.ok(concluded.body.data.draftId);
+    assert.match(concluded.body.data.fullReportText, /本周重点与结果/);
+    const draft = db.prepare('SELECT draft_json FROM weekly_reflection_drafts WHERE id = ?').get(concluded.body.data.draftId);
+    assert.equal(JSON.parse(draft.draft_json).fullReportText, '本周重点与结果\n验收测试完整周报');
     assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count, before);
 
     const confirmed = await requestJson(`${app.baseUrl}/weekly-reflection/confirm`, {
       method: 'POST',
       body: JSON.stringify({ draftId: concluded.body.data.draftId }),
     });
     assert.equal(confirmed.response.status, 200);
     assert.equal(confirmed.body.data.status, 'confirmed');
+    const confirmedDraft = db.prepare('SELECT confirmed_json FROM weekly_reflection_drafts WHERE id = ?').get(concluded.body.data.draftId);
+    assert.equal(JSON.parse(confirmedDraft.confirmed_json).fullReportText, '本周重点与结果\n验收测试完整周报');
     assert.equal(confirmed.body.data.writeSteps.filter((step) => step.status === 'done').length, 2);
     assert.equal(confirmed.body.data.writeSteps.filter((step) => step.status === 'needs_customer').length, 1);
     assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count, before + 2);
 
     const written = db.prepare(`
       SELECT customer_id, memory_type, source_kind, source_table, source_id, metadata_json
       FROM ai_memories
       WHERE source_kind = 'system_reflection_confirmed' AND source_id = ?
       ORDER BY id
     `).all(weekId);
@@ -102,27 +120,49 @@ test('weekly reflection requires confirmation before writing memories and confir
     assert.ok(written.every((row) => row.source_table === 'weekly_reports'));
     assert.ok(written.every((row) => row.metadata_json.includes(String(concluded.body.data.draftId))));
 
     const confirmedAgain = await requestJson(`${app.baseUrl}/weekly-reflection/confirm`, {
       method: 'POST',
       body: JSON.stringify({ draftId: concluded.body.data.draftId }),
     });
     assert.equal(confirmedAgain.response.status, 200);
     assert.equal(confirmedAgain.body.data.status, 'confirmed');
     assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count, before + 2);
+
+    const readback = await requestJson(`${app.baseUrl}/weekly-reflection/confirmed?weekId=${encodeURIComponent(weekId)}`);
+    assert.equal(readback.response.status, 200);
+    assert.equal(readback.body.data.fullReportText, '本周重点与结果\n验收测试完整周报');
   } finally {
     await app.close();
     db.close();
     process.env.DB_PATH = previousDbPath;
   }
 });
 
+test('weekly reflection builds a deterministic complete report when AI omits it', () => {
+  const { buildCompleteReport } = require('../services/ai/weeklyReflectionService');
+  const result = buildCompleteReport({
+    summary: '本周完成客户方案评审。',
+    insights: ['采购窗口决定推进节奏。'],
+    nextWeekSuggestions: ['周三前确认采购窗口。'],
+  }, {
+    focuses: ['推进A客户方案'],
+    weeklySources: [{ customerName: 'A客户', content: '完成方案评审' }],
+  });
+
+  assert.match(result.fullReportText, /本周重点与结果/);
+  assert.match(result.fullReportText, /本周完成客户方案评审/);
+  assert.notEqual(result.fullReportText, '');
+  assert.deepEqual(result.insights, ['采购窗口决定推进节奏。']);
+  assert.deepEqual(result.nextWeekSuggestions, ['周三前确认采购窗口。']);
+});
+
 test('weekly reflection AI-disabled failure leaves drafts and memories unchanged', async () => {
   const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-weekly-disabled-'));
   const dbPath = path.join(dir, 'test.db');
   const previousDbPath = process.env.DB_PATH;
   const { db, router } = loadAiRouter(dbPath);
   const app = await startAiApp(router);
 
   try {
     const weekId = '验收测试-2099-W03';
     db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)').run(weekId, '验收测试禁用AI周报');
@@ -177,10 +217,59 @@ test('weekly reflection confirmation does not write sales memory to an archived
     assert.equal(confirmed.body.data.salesWritten.length, 0);
     assert.equal(confirmed.body.data.writeSteps.filter((step) => step.status === 'needs_customer').length, 1);
     assert.equal(db.prepare("SELECT COUNT(*) AS count FROM ai_memories WHERE customer_id = 'cust-archived' AND source_kind = 'system_reflection_confirmed'").get().count, 0);
   } finally {
     await app.close();
     db.close();
     process.env.DB_PATH = previousDbPath;
     fs.rmSync(dir, { recursive: true, force: true });
   }
 });
+
+test('weekly reflection preserves AI supplied full report text', () => {
+  const { buildCompleteReport } = require('../services/ai/weeklyReflectionService');
+  const result = buildCompleteReport({
+    summary: '验收测试-本周总结',
+    insights: ['验收测试-洞察'],
+    nextWeekSuggestions: ['验收测试-下周建议'],
+    fullReportText: '验收测试-AI完整周报原文',
+  }, {
+    focuses: ['验收测试-重点'],
+    weeklySources: [{ customerName: '验收测试-客户', content: '验收测试-素材' }],
+  });
+
+  assert.equal(result.fullReportText, '验收测试-AI完整周报原文');
+});
+
+test('weekly reflection conclusion preserves provider full report text', async () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-weekly-provider-full-report-'));
+  const dbPath = path.join(dir, 'test.db');
+  const previousDbPath = process.env.DB_PATH;
+  const { db, reflectionService } = loadAiRouter(dbPath);
+  const OpenAIProvider = require('../services/ai/openaiProvider');
+  const originalGenerate = OpenAIProvider.prototype.generate;
+
+  try {
+    setAiConfig(db);
+    const weekId = '2099-W05';
+    db.prepare('INSERT INTO weekly_reports (week_id, label, is_current) VALUES (?, ?, 0)').run(weekId, '验收测试 Provider 周报');
+    OpenAIProvider.prototype.generate = async () => ({
+      content: JSON.stringify({
+        salesEntries: [],
+        insights: ['验收测试-洞察'],
+        feeling: '验收测试-感受',
+        summary: '验收测试-总结',
+        nextWeekSuggestions: ['验收测试-建议'],
+        newCustomers: [],
+        fullReportText: '验收测试-Provider完整周报原文',
+      }),
+    });
+
+    const result = await reflectionService.concludeReflection(weekId, []);
+    assert.equal(result.fullReportText, '验收测试-Provider完整周报原文');
+  } finally {
+    OpenAIProvider.prototype.generate = originalGenerate;
+    db.close();
+    process.env.DB_PATH = previousDbPath;
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
diff --git a/server/tests/weekly-reflection.test.js b/server/tests/weekly-reflection.test.js
index 8bf5641..8658a44 100644
--- a/server/tests/weekly-reflection.test.js
+++ b/server/tests/weekly-reflection.test.js
@@ -1,17 +1,38 @@
 const test = require('node:test');
 const assert = require('node:assert/strict');
 const fs = require('fs');
 const os = require('os');
 const path = require('path');
 const Database = require('better-sqlite3');
 
+test('weekly reflection phase machine advances by non-empty user turns', () => {
+  const { getReflectionPhase } = require('../services/ai/weeklyReflectionPhase');
+
+  assert.equal(getReflectionPhase([]), 'divergent_scan');
+  assert.equal(getReflectionPhase([{ role: 'user', content: '我先谈A客户' }]), 'focused_deepening');
+  assert.equal(getReflectionPhase([
+    { role: 'user', content: '我先谈A客户' },
+    { role: 'assistant', content: '你判断的依据是什么？' },
+    { role: 'user', content: '采购窗口决定节奏' },
+  ]), 'convergent_action');
+  assert.equal(getReflectionPhase([{ role: 'user', content: '   ' }]), 'divergent_scan');
+});
+
+test('weekly reflection deepening prompt stays on the selected topic', () => {
+  const { getReflectionPromptInstructions } = require('../services/ai/weeklyReflectionPhase');
+  const instructions = getReflectionPromptInstructions('focused_deepening');
+
+  assert.match(instructions, /围绕用户刚才选择的同一主题继续追问/);
+  assert.doesNotMatch(instructions, /换一个全新的角度/);
+});
+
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
diff --git a/src/lib/api.ts b/src/lib/api.ts
index 32c3f24..711066f 100644
--- a/src/lib/api.ts
+++ b/src/lib/api.ts
@@ -1060,64 +1060,71 @@ export async function generateWeeklySummary(weekId: string) {
 
 export async function extractWeeklySuggestions(weekId: string, dayKey: string, content: string, signal?: AbortSignal) {
   return fetchApi<{ success: boolean; data: { focuses: string[]; actions: string[] } }>('/ai/weekly-extract', {
     method: 'POST',
     body: JSON.stringify({ weekId, dayKey, content }),
     signal,
   });
 }
 
 export async function generateWeeklyReflection(weekId: string, conversation: { role: string; content: string }[]) {
-  return fetchApi<{ success: boolean; data: { question: string; userTurns: number; shouldConverge: boolean } }>('/ai/weekly-reflection', {
+  return fetchApi<{ success: boolean; data: { question: string; userTurns: number; shouldConverge: boolean; phase: ReflectionPhase } }>('/ai/weekly-reflection', {
     method: 'POST',
     body: JSON.stringify({ weekId, conversation }),
   });
 }
 
+export type ReflectionPhase = 'divergent_scan' | 'focused_deepening' | 'convergent_action';
+
 export interface WeeklyReflectionWriteStep {
   domain: 'sales' | 'growth';
   target: string;
   type: 'weekly' | 'insight';
   title: string;
   content: string;
   status: 'pending' | 'done' | 'needs_customer';
 }
 
 export interface WeeklyReflectionResult {
   draftId: number;
   status: 'pending' | 'confirmed';
   memoryWriteRequiredConfirmation: boolean;
   salesEntries: { customerName: string; content: string }[];
   insights: string[];
   feeling: string;
   summary: string;
   nextWeekSuggestions: string[];
+  fullReportText: string;
   salesWritten: { customerName: string; customerId: string; title: string; content: string; memoryId?: number }[];
   growthWritten: { type: 'insight'; title: string; memoryId: number }[];
   writeSteps: WeeklyReflectionWriteStep[];
   newCustomers: { name: string; industry: string; revenue: string; comp: string; risk: string; context: string }[];
 }
 
 export async function concludeWeeklyReflection(weekId: string, conversation: { role: string; content: string }[]) {
   return fetchApi<{ success: boolean; data: WeeklyReflectionResult }>('/ai/weekly-reflection/conclude', {
     method: 'POST',
     body: JSON.stringify({ weekId, conversation }),
   });
 }
 
 export async function confirmWeeklyReflection(draftId: number) {
   return fetchApi<{ success: boolean; data: WeeklyReflectionResult }>('/ai/weekly-reflection/confirm', {
     method: 'POST',
     body: JSON.stringify({ draftId }),
   });
 }
 
+export async function getConfirmedWeeklyReflection(weekId: string) {
+  return fetchApi<{ data: WeeklyReflectionResult | null }>(`/ai/weekly-reflection/confirmed?weekId=${encodeURIComponent(weekId)}`);
+}
+
 export async function submitCoachFeedback(data: { category: string; itemIndex: number; rating: number; note?: string; coachContext?: string }) {
   return fetchApi<{ success: boolean; id: number }>('/ai/coach/feedback', {
     method: 'POST',
     body: JSON.stringify(data),
   });
 }
 
 export async function saveAIMemory(data: { memoryType: string; title?: string; content: string; importance?: number }) {
   return fetchApi<{ success: boolean; id: number }>('/ai/memory', {
     method: 'POST',
diff --git a/src/pages/WeeklyPage.test.tsx b/src/pages/WeeklyPage.test.tsx
index 52cbe2e..bee56d6 100644
--- a/src/pages/WeeklyPage.test.tsx
+++ b/src/pages/WeeklyPage.test.tsx
@@ -1,60 +1,76 @@
-import { act, fireEvent, render, screen } from '@testing-library/react'
+import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
 import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
 import * as api from '@/lib/api'
 import { WeeklyPage } from './WeeklyPage'
 
+const { confirmedReadback } = vi.hoisted(() => ({ confirmedReadback: vi.fn() }))
+
 vi.mock('@/lib/api', async importOriginal => {
   const actual = await importOriginal<typeof import('@/lib/api')>()
   return {
     ...actual,
     getWeeklyReports: vi.fn(),
     updateWeeklyDailyNote: vi.fn(),
     extractWeeklySuggestions: vi.fn(),
+    generateWeeklyReflection: vi.fn(),
+    concludeWeeklyReflection: vi.fn(),
+    getConfirmedWeeklyReflection: confirmedReadback,
   }
 })
 
 const report: api.WeeklyReport = {
   id: 1,
   weekId: '2026-W29',
   label: 'Week 29',
   isCurrent: true,
   createdAt: '2026-07-13T00:00:00.000Z',
   focuses: [],
   actions: [],
   dailyNotes: [],
 }
 
+const previousReport: api.WeeklyReport = {
+  ...report,
+  id: 2,
+  weekId: '2026-W28',
+  label: 'Week 28',
+  isCurrent: false,
+}
+
 function deferred<T>() {
   let resolve!: (value: T) => void
   const promise = new Promise<T>(res => { resolve = res })
   return { promise, resolve }
 }
 
 async function renderLoadedWeeklyPage() {
   vi.mocked(api.getWeeklyReports).mockResolvedValue({ data: [report] })
   const view = render(<WeeklyPage />)
-  await act(async () => { await Promise.resolve() })
+  await act(async () => { await Promise.resolve(); await Promise.resolve() })
   const textarea = view.container.querySelector('textarea')
   expect(textarea).not.toBeNull()
   return { ...view, textarea: textarea as HTMLTextAreaElement }
 }
 
 describe('WeeklyPage daily-note scheduling', () => {
   beforeEach(() => {
     vi.useFakeTimers()
+    confirmedReadback.mockResolvedValue({ data: null })
     vi.mocked(api.updateWeeklyDailyNote).mockResolvedValue({ data: { id: 1, dayKey: 'mon', content: 'latest' } })
     vi.mocked(api.extractWeeklySuggestions).mockResolvedValue({ data: { focuses: [], actions: [] }, success: true })
   })
 
   afterEach(() => {
     vi.useRealTimers()
+    vi.clearAllMocks()
+    localStorage.clear()
   })
 
   it('replaces pending save and extraction timers across rerenders', async () => {
     const { textarea } = await renderLoadedWeeklyPage()
 
     fireEvent.change(textarea, { target: { value: 'first daily note' } })
     act(() => { vi.advanceTimersByTime(400) })
     fireEvent.change(textarea, { target: { value: 'latest daily note' } })
     await act(async () => { vi.advanceTimersByTime(2500) })
 
@@ -116,22 +132,166 @@ describe('WeeklyPage daily-note scheduling', () => {
   it('clears pending work when unmounted', async () => {
     const { textarea, unmount } = await renderLoadedWeeklyPage()
     fireEvent.change(textarea, { target: { value: 'pending daily note' } })
 
     unmount()
     await act(async () => { vi.runAllTimers() })
 
     expect(api.updateWeeklyDailyNote).not.toHaveBeenCalled()
     expect(api.extractWeeklySuggestions).not.toHaveBeenCalled()
   })
+
 })
 
 describe('WeeklyPage load errors', () => {
   it('shows a retryable load error instead of an empty report list', async () => {
     vi.mocked(api.getWeeklyReports).mockRejectedValueOnce(new Error('weekly unavailable'))
     render(<WeeklyPage />)
 
     expect(await screen.findByText(/weekly unavailable/)).toBeInTheDocument()
     fireEvent.click(screen.getByRole('button', { name: /retry/i }))
     expect(api.getWeeklyReports).toHaveBeenCalledTimes(2)
   })
 })
+
+describe('WeeklyPage reflection flow', () => {
+  beforeEach(() => {
+    vi.mocked(api.generateWeeklyReflection)
+      .mockResolvedValueOnce({ success: true, data: { question: '先选一个客户。', userTurns: 0, shouldConverge: false, phase: 'divergent_scan' } } as never)
+      .mockResolvedValueOnce({ success: true, data: { question: '依据是什么？', userTurns: 1, shouldConverge: false, phase: 'focused_deepening' } } as never)
+      .mockResolvedValueOnce({ success: true, data: { question: '下周如何衡量？', userTurns: 2, shouldConverge: true, phase: 'convergent_action' } } as never)
+    vi.mocked(api.concludeWeeklyReflection).mockResolvedValue({
+      success: true,
+      data: { draftId: 1, status: 'pending', memoryWriteRequiredConfirmation: true, salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], salesWritten: [], growthWritten: [], writeSteps: [], newCustomers: [], fullReportText: '本周重点与结果\n完整报告内容' },
+    } as never)
+  })
+
+  it('shows phase transitions and the complete report preview', async () => {
+    await renderLoadedWeeklyPage()
+    fireEvent.click(screen.getByRole('button', { name: /AI 反思对话/ }))
+    expect(await screen.findByText('发散扫描')).toBeInTheDocument()
+
+    const input = screen.getByPlaceholderText('写下你的思考...')
+    fireEvent.change(input, { target: { value: '我先谈A客户' } })
+    fireEvent.keyDown(input, { key: 'Enter' })
+    expect(await screen.findByText('重点深挖')).toBeInTheDocument()
+
+    fireEvent.change(input, { target: { value: '采购窗口决定节奏' } })
+    fireEvent.keyDown(input, { key: 'Enter' })
+    expect(await screen.findByText('收敛行动')).toBeInTheDocument()
+
+    fireEvent.click(screen.getByRole('button', { name: '结束反思' }))
+    expect(await screen.findByText('完整周报')).toBeInTheDocument()
+    expect(screen.getByText(/完整报告内容/)).toBeInTheDocument()
+  })
+
+  it('restores the confirmed full report after remount', async () => {
+    confirmedReadback.mockResolvedValue({ data: { draftId: 1, status: 'confirmed', memoryWriteRequiredConfirmation: false, salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], salesWritten: [], growthWritten: [], writeSteps: [], newCustomers: [], fullReportText: '本周重点与结果\n已确认完整报告' } })
+    const view = await renderLoadedWeeklyPage()
+    expect(await screen.findByText(/已确认完整报告/)).toBeInTheDocument()
+    expect(confirmedReadback).toHaveBeenCalledWith('2026-W29')
+    view.unmount()
+  })
+
+  it('does not call the reflection API for an empty answer', async () => {
+    await renderLoadedWeeklyPage()
+    fireEvent.click(screen.getByRole('button', { name: /AI 反思对话/ }))
+    await screen.findByText('发散扫描')
+    const callsBefore = vi.mocked(api.generateWeeklyReflection).mock.calls.length
+    const input = screen.getByPlaceholderText('写下你的思考...')
+    fireEvent.change(input, { target: { value: '   ' } })
+    fireEvent.keyDown(input, { key: 'Enter' })
+    expect(vi.mocked(api.generateWeeklyReflection)).toHaveBeenCalledTimes(callsBefore)
+  })
+
+  it('keeps the drafted reflection answer when generation fails', async () => {
+    vi.mocked(api.generateWeeklyReflection).mockReset()
+    vi.mocked(api.generateWeeklyReflection)
+      .mockResolvedValueOnce({ success: true, data: { question: '先选一个客户。', userTurns: 0, shouldConverge: false, phase: 'divergent_scan' } } as never)
+      .mockRejectedValueOnce(new Error('AI 暂时不可用'))
+
+    await renderLoadedWeeklyPage()
+    fireEvent.click(screen.getByRole('button', { name: /AI 反思对话/ }))
+    await screen.findByText('发散扫描')
+    const input = screen.getByPlaceholderText('写下你的思考...')
+    fireEvent.change(input, { target: { value: '验收测试-失败前的草稿' } })
+    fireEvent.keyDown(input, { key: 'Enter' })
+
+    expect(await screen.findByText(/AI 暂时不可用/)).toBeInTheDocument()
+    expect(screen.getByPlaceholderText('写下你的思考...')).toHaveValue('验收测试-失败前的草稿')
+  })
+
+  it('fetches confirmed reflection readback when opening a different week', async () => {
+    vi.mocked(api.getWeeklyReports).mockResolvedValue({ data: [report, previousReport] })
+    confirmedReadback.mockImplementation(async (weekId: string) => ({
+      data: weekId === '2026-W28'
+        ? { draftId: 2, status: 'confirmed', memoryWriteRequiredConfirmation: false, salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], salesWritten: [], growthWritten: [], writeSteps: [], newCustomers: [], fullReportText: '本周重点与结果\n验收测试-上一周已确认周报' }
+        : null,
+    }))
+
+    render(<WeeklyPage />)
+    await screen.findByText('Week 28')
+    fireEvent.click(screen.getByText('Week 28'))
+
+    expect(await screen.findByText(/验收测试-上一周已确认周报/)).toBeInTheDocument()
+    expect(confirmedReadback).toHaveBeenCalledWith('2026-W28')
+  })
+
+  it('clears stale confirmed reflection state when the opened week has no readback', async () => {
+    vi.mocked(api.getWeeklyReports).mockResolvedValue({ data: [report, previousReport] })
+    vi.mocked(api.generateWeeklyReflection).mockReset()
+    vi.mocked(api.generateWeeklyReflection)
+      .mockResolvedValueOnce({ success: true, data: { question: 'QUESTION_FOR_PREVIOUS_WEEK', userTurns: 0, shouldConverge: false, phase: 'divergent_scan' } } as never)
+      .mockResolvedValueOnce({ success: true, data: { question: 'FOLLOWUP_FOR_PREVIOUS_WEEK', userTurns: 1, shouldConverge: false, phase: 'focused_deepening' } } as never)
+    confirmedReadback.mockImplementation(async (weekId: string) => ({
+      data: weekId === '2026-W29'
+        ? { draftId: 1, status: 'confirmed', memoryWriteRequiredConfirmation: false, salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], salesWritten: [], growthWritten: [], writeSteps: [], newCustomers: [], fullReportText: 'CURRENT_CONFIRMED_REPORT' }
+        : null,
+    }))
+
+    render(<WeeklyPage />)
+    expect(await screen.findByText('CURRENT_CONFIRMED_REPORT')).toBeInTheDocument()
+    fireEvent.click(screen.getByText('Week 28'))
+    await waitFor(() => expect(confirmedReadback).toHaveBeenCalledWith('2026-W28'))
+
+    expect(screen.queryByText('CURRENT_CONFIRMED_REPORT')).not.toBeInTheDocument()
+
+    fireEvent.click(screen.getByRole('button', { name: /AI/ }))
+    expect(await screen.findByText('QUESTION_FOR_PREVIOUS_WEEK')).toBeInTheDocument()
+    const input = screen.getByPlaceholderText('写下你的思考...')
+    fireEvent.change(input, { target: { value: 'sandbox previous week answer' } })
+    fireEvent.keyDown(input, { key: 'Enter' })
+
+    await waitFor(() => expect(api.generateWeeklyReflection).toHaveBeenLastCalledWith(
+      '2026-W28',
+      expect.arrayContaining([{ role: 'user', content: 'sandbox previous week answer' }]),
+    ))
+  })
+
+  it('ignores a late current-week readback after switching to an unconfirmed week', async () => {
+    vi.mocked(api.getWeeklyReports).mockResolvedValue({ data: [report, previousReport] })
+    vi.mocked(api.generateWeeklyReflection).mockReset()
+    vi.mocked(api.generateWeeklyReflection).mockResolvedValue({ success: true, data: { question: 'QUESTION_AFTER_RACE', userTurns: 0, shouldConverge: false, phase: 'divergent_scan' } } as never)
+    const currentReadback = deferred<{ data: api.WeeklyReflectionResult | null }>()
+    confirmedReadback.mockImplementation((weekId: string) => {
+      if (weekId === '2026-W29') return currentReadback.promise
+      return Promise.resolve({ data: null })
+    })
+
+    render(<WeeklyPage />)
+    await screen.findByText('Week 28')
+    fireEvent.click(screen.getByText('Week 28'))
+    await waitFor(() => expect(confirmedReadback).toHaveBeenCalledWith('2026-W28'))
+
+    await act(async () => {
+      currentReadback.resolve({
+        data: { draftId: 1, status: 'confirmed', memoryWriteRequiredConfirmation: false, salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], salesWritten: [], growthWritten: [], writeSteps: [], newCustomers: [], fullReportText: 'LATE_CURRENT_CONFIRMED_REPORT' },
+      })
+    })
+
+    expect(screen.queryByText('LATE_CURRENT_CONFIRMED_REPORT')).not.toBeInTheDocument()
+
+    fireEvent.click(screen.getByRole('button', { name: /AI/ }))
+    expect(await screen.findByText('QUESTION_AFTER_RACE')).toBeInTheDocument()
+    expect(api.generateWeeklyReflection).toHaveBeenLastCalledWith('2026-W28', [])
+  })
+})
diff --git a/src/pages/WeeklyPage.tsx b/src/pages/WeeklyPage.tsx
index a7f3d0a..94a87cb 100644
--- a/src/pages/WeeklyPage.tsx
+++ b/src/pages/WeeklyPage.tsx
@@ -1,18 +1,18 @@
 import { useState, useEffect, useCallback, useRef, type CSSProperties } from 'react'
 import {
   ChevronDown, ChevronRight, Brain, Plus, Trash2, Loader2,
 } from 'lucide-react'
 import * as api from '@/lib/api'
 import {
   saveAIMemory, createCustomer,
-  generateWeeklyReflection, concludeWeeklyReflection, confirmWeeklyReflection, extractWeeklySuggestions,
+  generateWeeklyReflection, concludeWeeklyReflection, confirmWeeklyReflection, getConfirmedWeeklyReflection, extractWeeklySuggestions,
 } from '@/lib/api'
 import { Button } from '@/components/ui/button'
 import { LoadError } from '@/components/common/AppStates'
 
 function getErrorMessage(error: unknown) {
   return error instanceof Error ? error.message : String(error)
 }
 
 function isAbortError(error: unknown) {
   return error instanceof DOMException && error.name === 'AbortError'
@@ -44,20 +44,21 @@ export function WeeklyPage(qoderProps: WeeklyPageProps) {
   // ─── AI 总结状态 ──────────────────────────
   const [aiSummary, setAiSummary] = useState<{ highlights: string[]; completion: string; suggestions: string[] } | null>(null);
   const [summaryWeek, setSummaryWeek] = useState<string | null>(null);
 
   // ─── AI 反思对话状态 ──────────────────────────
   const [reflectionMessages, setReflectionMessages] = useState<{ role: 'ai' | 'user'; content: string }[]>([]);
   const [reflectionLoading, setReflectionLoading] = useState(false);
   const [reflectionInput, setReflectionInput] = useState('');
   const [reflectionActive, setReflectionActive] = useState(false);
   const [reflectionConclusion, setReflectionConclusion] = useState<api.WeeklyReflectionResult | null>(null);
+  const [reflectionPhase, setReflectionPhase] = useState<api.ReflectionPhase>('divergent_scan');
   const [reflectionConfirming, setReflectionConfirming] = useState(false);
 
   // ─── 新客户创建状态 ──────────────────────────
   const [createdCustomers, setCreatedCustomers] = useState<Set<string>>(new Set());
   const [creatingCustomer, setCreatingCustomer] = useState<string | null>(null);
 
   // ─── 反思对话 localStorage 持久化 ──────────────────────
   const reflectionWeekIdRef = useRef<string | null>(null);
   const saveReflectionToLS = useCallback((weekId: string | null, msgs: typeof reflectionMessages, conc: typeof reflectionConclusion, created: Set<string>) => {
     if (!weekId) return;
@@ -165,20 +166,41 @@ export function WeeklyPage(qoderProps: WeeklyPageProps) {
   useEffect(() => { loadReports() }, [])
 
   // Auto-expand current week
   useEffect(() => {
     if (reports.length > 0 && !openWeek) {
       const current = reports.find(r => r.isCurrent)
       setOpenWeek(current?.weekId || reports[0]?.weekId || '')
     }
   }, [reports, openWeek])
 
+  useEffect(() => {
+    if (!openWeek) return
+    let cancelled = false
+    reflectionWeekIdRef.current = null
+    setReflectionActive(false)
+    setReflectionMessages([])
+    setReflectionConclusion(null)
+    setReflectionInput('')
+    setReflectionPhase('divergent_scan')
+    setCreatedCustomers(new Set())
+    getConfirmedWeeklyReflection(openWeek)
+      .then(confirmed => {
+        if (cancelled || !confirmed.data) return
+        reflectionWeekIdRef.current = openWeek
+        setReflectionConclusion(confirmed.data)
+        setReflectionActive(true)
+      })
+      .catch(error => { console.warn('Confirmed weekly reflection readback failed:', error) })
+    return () => { cancelled = true }
+  }, [openWeek])
+
   // 检测上周未完成行动项
   useEffect(() => {
     if (reports.length < 2 || carryOverDismissed) return;
     const current = reports.find(r => r.isCurrent) || reports[0];
     const prev = reports.find(r => r !== current) || reports[1];
     if (!current || !prev) return;
     const uncompleted = prev.actions.filter(a => !a.completed);
     if (uncompleted.length > 0) {
       setCarryOverItems(uncompleted.map(a => ({ id: a.id, text: a.text, selected: true })));
     }
@@ -296,53 +318,56 @@ export function WeeklyPage(qoderProps: WeeklyPageProps) {
       setReflectionMessages(cached.messages);
       setReflectionConclusion(cached.conclusion || null);
       if (cached.createdCustomers) setCreatedCustomers(new Set(cached.createdCustomers));
       setReflectionActive(true);
       return;
     }
     reflectionWeekIdRef.current = current.weekId;
     setReflectionActive(true);
     setReflectionMessages([]);
     setReflectionConclusion(null);
+    setReflectionPhase('divergent_scan');
     setReflectionLoading(true);
     try {
       const res = await generateWeeklyReflection(current.weekId, []);
       setReflectionMessages([{ role: 'ai', content: res.data.question }]);
+      setReflectionPhase(res.data.phase);
     } catch (e: unknown) {
       setReflectionMessages([{ role: 'ai', content: getErrorMessage(e) || '反思服务暂时不可用' }]);
     } finally {
       setReflectionLoading(false);
     }
   };
 
   const handleSendReflection = async () => {
     const text = reflectionInput.trim();
     if (!text || reflectionLoading) return;
     const current = reports.find(r => r.weekId === reflectionWeekIdRef.current) || reports.find(r => r.weekId === openWeek) || reports.find(r => r.isCurrent) || reports[0];
     if (!current) return;
-    setReflectionInput('');
     const newMessages = [...reflectionMessages, { role: 'user' as const, content: text }];
     setReflectionMessages(newMessages);
     setReflectionLoading(true);
     try {
       const conversation = newMessages.map(m => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.content }));
       const res = await generateWeeklyReflection(current.weekId, conversation);
       setReflectionMessages([...newMessages, { role: 'ai', content: res.data.question }]);
+      setReflectionPhase(res.data.phase);
+      setReflectionInput('');
     } catch (e: unknown) {
       setReflectionMessages([...newMessages, { role: 'ai', content: getErrorMessage(e) || '服务暂时不可用' }]);
     } finally {
       setReflectionLoading(false);
     }
   };
 
   const handleConcludeReflection = async () => {
-    const current = reports.find(r => r.weekId === reflectionWeekIdRef.current) || reports.find(r => r.isCurrent) || reports[0];
+    const current = reports.find(r => r.weekId === reflectionWeekIdRef.current) || reports.find(r => r.weekId === openWeek) || reports.find(r => r.isCurrent) || reports[0];
     if (!current) return;
     setReflectionLoading(true);
     try {
       const conversation = reflectionMessages.map(m => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.content }));
       const res = await concludeWeeklyReflection(current.weekId, conversation);
       setReflectionConclusion(res.data);
     } catch (e: unknown) {
       setReflectionMessages(prev => [...prev, { role: 'ai', content: getErrorMessage(e) || '保存失败' }]);
     } finally {
       setReflectionLoading(false);
@@ -516,20 +541,23 @@ export function WeeklyPage(qoderProps: WeeklyPageProps) {
         {/* ── AI 反思对话面板 ── */}
         {reflectionActive && (
           <>
           <div className="card" style={{ marginBottom: 16, padding: 18 }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
               <Brain size={16} style={{ color: 'var(--accent)' }} />
               <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>AI 反思对话</span>
               <span style={{ fontSize: 11, color: 'var(--fg-tertiary)' }}>
                 {(() => { const c = reports.find(r => r.weekId === reflectionWeekIdRef.current) || reports.find(r => r.isCurrent) || reports[0]; return c?.label; })()}
               </span>
+              <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>
+                {{ divergent_scan: '发散扫描', focused_deepening: '重点深挖', convergent_action: '收敛行动' }[reflectionPhase]}
+              </span>
               <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
                 {reflectionMessages.length >= 2 && !reflectionConclusion && (
                   <button onClick={handleConcludeReflection} disabled={reflectionLoading} style={{ padding: '3px 10px', fontSize: 11, cursor: 'pointer', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 'var(--radius-sm)' }}>
                     {reflectionLoading ? '生成中...' : '结束反思'}
                   </button>
                 )}
                 {reflectionMessages.length > 0 && (
                   <button onClick={() => {
                     if (!confirm('确认清除本次反思对话？')) return;
                     const weekId = reflectionWeekIdRef.current;
@@ -602,20 +630,27 @@ export function WeeklyPage(qoderProps: WeeklyPageProps) {
               </button>
             </div>
           </div>
           {/* 反思交付报告 */}
           {reflectionConclusion && (
             <div style={{ marginTop: 16, padding: 18, background: 'var(--bg-card)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
               <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                 <Brain size={15} /> 反思交付报告
               </div>
 
+              {reflectionConclusion.fullReportText && (
+                <div style={{ marginBottom: 14 }}>
+                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg)', marginBottom: 4 }}>完整周报</div>
+                  <div style={{ whiteSpace: 'pre-wrap', fontSize: 13, color: 'var(--fg-secondary)', lineHeight: 1.6 }}>{reflectionConclusion.fullReportText}</div>
+                </div>
+              )}
+
               {/* 本周总结 */}
               {reflectionConclusion.summary && (
                 <div style={{ marginBottom: 14 }}>
                   <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg)', marginBottom: 4 }}>本周总结</div>
                   <div style={{ fontSize: 13, color: 'var(--fg-secondary)', lineHeight: 1.6 }}>{reflectionConclusion.summary}</div>
                 </div>
               )}
 
               {/* 下周建议 */}
               {reflectionConclusion.nextWeekSuggestions.length > 0 && (
