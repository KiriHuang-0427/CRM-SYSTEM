// server/services/ai/weeklyReflectionService.js
// 周报 AI 反思对话 — 多轮引导式反思，以提问代替总结

const db = require('../../database');
const { getProvider } = require('./aiProvider');
const { getIsoWeekRange } = require('../weekRange');
const { countNonEmptyUserTurns, getReflectionPhase, getReflectionPromptInstructions } = require('./weeklyReflectionPhase');

function queryWeeklySource(sourceKind, sourceErrors, query) {
  try {
    return query();
  } catch (error) {
    sourceErrors.push({ sourceKind, error: error.message });
    return [];
  }
}

function normalizeStrings(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim()) : [];
}

function buildCompleteReport(result, context) {
  const insights = normalizeStrings(result.insights);
  const nextWeekSuggestions = normalizeStrings(result.nextWeekSuggestions);
  const summary = typeof result.summary === 'string' ? result.summary.trim() : '';
  const fullReportText = typeof result.fullReportText === 'string' ? result.fullReportText.trim() : '';
  const verifiedSources = (context.weeklySources || []).slice(0, 5)
    .map((source) => [source.customerName, source.opportunityName, source.content].filter(Boolean).join('：'));

  return {
    ...result,
    insights,
    nextWeekSuggestions,
    summary,
    fullReportText: fullReportText || [
      '本周重点与结果',
      summary || normalizeStrings(context.focuses).join('；') || '基于已验证的周报记录完成回顾。',
      '',
      '已验证工作记录',
      verifiedSources.join('\n') || '暂无可用的已验证工作记录。',
      '',
      '反思洞察',
      insights.map((item, index) => `${index + 1}. ${item}`).join('\n') || '暂无。',
      '',
      '下周建议',
      nextWeekSuggestions.map((item, index) => `${index + 1}. ${item}`).join('\n') || '暂无。',
    ].join('\n'),
  };
}

/**
 * 获取指定周的完整数据 + CRM 上下文
 */
function getWeekContext(weekId) {
  const weekRange = getIsoWeekRange(weekId);
  const report = db.prepare('SELECT * FROM weekly_reports WHERE week_id = ?').get(weekId);
  if (!report) return null;

  const focuses = db.prepare('SELECT text FROM weekly_focuses WHERE week_id = ? ORDER BY sort_order').all(weekId);
  const actions = db.prepare('SELECT text, completed FROM weekly_actions WHERE week_id = ? ORDER BY sort_order').all(weekId);
  const dailyNotes = db.prepare('SELECT day_key, content FROM weekly_daily_notes WHERE week_id = ?').all(weekId);

  // 上周重点（用于对比本周执行情况）
  const lastWeekReport = db.prepare(`
    SELECT week_id FROM weekly_reports WHERE week_id < ? ORDER BY week_id DESC LIMIT 1
  `).get(weekId);
  let lastWeekFocuses = [];
  if (lastWeekReport) {
    lastWeekFocuses = db.prepare('SELECT text FROM weekly_focuses WHERE week_id = ? ORDER BY sort_order').all(lastWeekReport.week_id).map(f => f.text);
  }

  // 近7天完成的待办
  const sourceErrors = [];
  const recentTodoRows = queryWeeklySource('completed_todo', sourceErrors, () => db.prepare(`
    SELECT t.id, t.text, t.completed_at, t.customer_id, c.name as customerName
    FROM todos t LEFT JOIN customers c ON c.id = t.customer_id
    WHERE t.completed_at IS NOT NULL
      AND t.is_archived = 0
      AND (t.customer_id IS NULL OR c.is_archived = 0)
      AND datetime(t.completed_at) >= datetime(?)
      AND datetime(t.completed_at) < datetime(?)
    ORDER BY t.completed_at DESC LIMIT 8
  `).all(weekRange.start, weekRange.end));

  // CRM 上下文
  const pipelineChanges = db.prepare(`
    SELECT p.name, p.stage, p.pipe_stage, p.amount, c.name as customerName
    FROM opportunities p JOIN customers c ON c.id = p.customer_id
    WHERE p.lost = 0 AND p.won = 0
      AND p.is_archived = 0 AND c.is_archived = 0
    ORDER BY p.pipe_stage DESC LIMIT 8
  `).all();

  const recentNoteRows = queryWeeklySource('quick_note', sourceErrors, () => db.prepare(`
    SELECT n.id, n.content, n.category, c.name as customerName, n.created_at
    FROM notes n LEFT JOIN customers c ON c.id = n.customer_id
    WHERE n.is_archived = 0
      AND (n.customer_id IS NULL OR c.is_archived = 0)
      AND datetime(n.created_at) >= datetime(?)
      AND datetime(n.created_at) < datetime(?)
    ORDER BY n.created_at DESC LIMIT 8
  `).all(weekRange.start, weekRange.end));

  const customerBattleNoteRows = queryWeeklySource('customer_battle_note', sourceErrors, () => db.prepare(`
    SELECT n.id, n.raw_content, n.structured_summary, n.created_at,
      c.name as customerName
    FROM customer_battle_notes n
    JOIN customers c ON c.id = n.customer_id
    WHERE n.is_archived = 0 AND c.is_archived = 0
      AND datetime(n.created_at) >= datetime(?)
      AND datetime(n.created_at) < datetime(?)
    ORDER BY n.created_at DESC LIMIT 8
  `).all(weekRange.start, weekRange.end));

  const opportunityActivityRows = queryWeeklySource('opportunity_activity', sourceErrors, () => db.prepare(`
    SELECT a.id, a.activity_type, a.detail, a.created_at,
      o.name as opportunityName, c.name as customerName
    FROM opportunity_activities a
    JOIN opportunities o ON o.id = a.opportunity_id
    JOIN customers c ON c.id = o.customer_id
    WHERE o.is_archived = 0 AND c.is_archived = 0
      AND datetime(a.created_at) >= datetime(?)
      AND datetime(a.created_at) < datetime(?)
    ORDER BY a.created_at DESC LIMIT 8
  `).all(weekRange.start, weekRange.end));

  const weeklySources = [
    ...recentTodoRows.map(todo => ({
      sourceKind: 'completed_todo',
      sourceId: todo.id,
      customerName: todo.customerName || '',
      opportunityName: '',
      content: todo.text,
      occurredAt: todo.completed_at,
    })),
    ...recentNoteRows.map(note => ({
      sourceKind: 'quick_note',
      sourceId: note.id,
      customerName: note.customerName || '',
      opportunityName: '',
      content: note.content,
      category: note.category,
      occurredAt: note.created_at,
    })),
    ...customerBattleNoteRows.map(note => ({
      sourceKind: 'customer_battle_note',
      sourceId: note.id,
      customerName: note.customerName,
      opportunityName: '',
      content: note.structured_summary || note.raw_content,
      occurredAt: note.created_at,
    })),
    ...opportunityActivityRows.map(activity => ({
      sourceKind: 'opportunity_activity',
      sourceId: activity.id,
      customerName: activity.customerName,
      opportunityName: activity.opportunityName,
      content: `${activity.activity_type}: ${activity.detail}`,
      occurredAt: activity.created_at,
    })),
  ].sort((a, b) => String(b.occurredAt).localeCompare(String(a.occurredAt)));

  // 近7天写入的记忆洞察（来自反思对话、业务操作等）
  const recentMemories = db.prepare(`
    SELECT memory_type, title, content FROM ai_memories
    WHERE is_archived = 0
      AND datetime(created_at) >= datetime(?)
      AND datetime(created_at) < datetime(?)
      AND memory_type IN ('insight', 'meeting', 'weekly', 'coach')
    ORDER BY created_at DESC LIMIT 6
  `).all(weekRange.start, weekRange.end);

  // 该周已写入的记忆（用于防重复）
  const weekMemories = db.prepare(`
    SELECT memory_type, title, content FROM ai_memories
    WHERE is_archived = 0 AND tags LIKE ?
    ORDER BY created_at DESC
  `).all(`%${weekId}%`);

  const dayNames = { mon: '周一', tue: '周二', wed: '周三', thu: '周四', fri: '周五' };

  return {
    label: report.label,
    focuses: focuses.map(f => f.text),
    actions: actions.map(a => ({ text: a.text, done: !!a.completed })),
    completedCount: actions.filter(a => a.completed).length,
    totalActions: actions.length,
    dailyNotes: dailyNotes.map(d => `${dayNames[d.day_key] || d.day_key}: ${d.content || '无记录'}`),
    lastWeekFocuses,
    recentTodos: recentTodoRows.map(t => t.text),
    pipeline: pipelineChanges.map(p => `${p.customerName}: ${p.name} (阶段${p.pipe_stage}${p.amount ? '，' + p.amount + 'K' : ''})`),
    recentNotes: recentNoteRows.map(n => `${n.customerName || ''}: ${n.content?.slice(0, 80)}`),
    weeklySources,
    sourceErrors,
    recentMemories: recentMemories.map(m => `[${m.memory_type}] ${m.title}: ${m.content?.slice(0, 60)}`),
    weekMemories: weekMemories.map(m => `[${m.memory_type}] ${m.title}`),
  };
}

/**
 * 生成反思对话的下一轮回复
 * @param {string} weekId
 * @param {Array<{role: string, content: string}>} conversation - 对话历史
 */
async function generateReflection(weekId, conversation) {
  const provider = getProvider();
  if (!provider.apiKey) throw new Error('未配置 AI API Key');

  const ctx = getWeekContext(weekId);
  if (!ctx) throw new Error(`周报 ${weekId} 不存在`);

  // 读取用户交互哲学
  const philosophyRow = db.prepare(
    `SELECT content FROM ai_memories WHERE title LIKE '%AI教练交互哲学%' AND is_archived = 0 ORDER BY id DESC LIMIT 1`
  ).get();
  const philosophy = philosophyRow ? philosophyRow.content.slice(0, 400) : '';

  const phase = getReflectionPhase(conversation);
  const isFirstRound = phase === 'divergent_scan';
  const userTurns = countNonEmptyUserTurns(conversation);
  const shouldConverge = phase === 'convergent_action';

  // 构建数据摘要
  const sourceSummary = ctx.weeklySources.map(source => {
    const relation = [source.customerName, source.opportunityName].filter(Boolean).join(' / ');
    return `[${source.sourceKind}#${source.sourceId}] ${relation ? relation + ': ' : ''}${source.content?.slice(0, 160)}`;
  }).join('；');

  const dataSummary = `
周报：${ctx.label}
本周重点：${ctx.focuses.join('；') || '未填写'}
下周计划：${ctx.actions.map(a => `${a.text}${a.done ? '（已完成）' : ''}`).join('；') || '无'}（共${ctx.totalActions}条，完成${ctx.completedCount}条）
每日记录：
${ctx.dailyNotes.join('\n') || '未填写'}
上周重点：${ctx.lastWeekFocuses.join('；') || '无'}
近7天完成的待办：${ctx.recentTodos.join('；') || '无'}
活跃Pipeline：${ctx.pipeline.join('；') || '无'}
最近笔记：${ctx.recentNotes.join('；') || '无'}
四源素材：${sourceSummary || '无'}
近期记忆洞察：${ctx.recentMemories.join('；') || '无'}
本周已记录的记忆（请勿重复）：${ctx.weekMemories.length > 0 ? ctx.weekMemories.join('；') : '无'}`;

  let prompt;

  if (isFirstRound) {
    prompt = `基于以下本周工作数据，作为引导反思的导师，提出2-3个不同维度的反思问题来帮助用户回顾本周。

${dataSummary}

要求：
- 每个问题必须对应数据中的真实客户/项目/事件，不要泛泛而问
- 问题要覆盖不同维度，例如：
  • 客户工作维度：本周跟某个客户的推进中，有什么意外或惊喜？
  • 执行力维度：本周重点和实际完成之间的差距，背后是什么在起作用？
  • 判断力维度：Pipeline中某个商机的推进，你的判断依据是什么？
- 不要总结或评价，只提问
- 关注用户的感受、判断和决策过程，而非单纯的结果
- 每个问题简短有力，60字以内
- 用“1. 2. 3.”编号，语气自然亲切
${ctx.weekMemories.length > 0 ? '- 重要：以上“本周已记录的记忆”中的话题已经讨论过，请避免重复提问，从未讨论的角度切入' : ''}

只返回问题，不要任何前缀或解释。`;
  } else {
    // 构建对话历史文本
    const historyText = conversation.map(m =>
      m.role === 'user' ? `用户：${m.content}` : `AI：${m.content}`
    ).join('\n');

    prompt = `你是用户的周报复思导师。基于以下数据和对话历史，继续引导用户反思。

${dataSummary}

对话历史：
${historyText}

要求：
- 先简短回应用户刚才的分享（1-2句，不要重复用户的话）
- 然后换一个全新的角度提问，不要在上一个话题上继续深挖
- 还没讨论过的维度可以问：其他客户的工作、Pipeline进展、执行力、判断逻辑、下周准备等
- 问题要关联数据中的具体客户/项目/事件
- 控制在80字以内，保持自然对话感
${ctx.weekMemories.length > 0 ? '- 注意：“本周已记录的记忆”中的话题已经讨论并记录过，请不要重复提问或重复写入相同内容' : ''}
${shouldConverge ? '- 对话已经进行了' + userTurns + '轮，请开始自然收敛。先对用户的分享做一个简短回应（2句话），然后提出最后一个反思性问题作为收尾' : ''}

只返回你的回复，不要任何前缀或解释。`;
  }

  prompt = `你是用户的销售周报反思教练。\n\n本周已验证的工作上下文：\n${dataSummary}\n\n对话历史：\n${(conversation || []).map((message) => `${message.role === 'user' ? '用户' : 'AI'}：${message.content}`).join('\n') || '尚未开始'}\n\n当前阶段：${phase}\n${getReflectionPromptInstructions(phase)}\n\n只输出自然、简洁的下一句引导。`;

  const systemPrompt = `你是销售周报反思教练。依据已验证的工作记录引导用户思考，不虚构事实。当前阶段为 ${phase}。`
    + (philosophy ? '\n\n【核心原则】\n' + philosophy : '');

  const res = await provider.generate(prompt, systemPrompt);
  return { question: res.content.trim(), userTurns, shouldConverge, phase };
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

  let prompt = `你是一个周报反思助手，需要完成以下四项任务并返回结构化 JSON。

## 周报数据
${ctx.label}

本周重点：${ctx.focuses.join('；') || '未填写'}
下周计划：${ctx.actions.map(a => `${a.text}`).join('；') || '无'}（共${ctx.totalActions}条）
每日记录：
${ctx.dailyNotes.join('\n') || '未填写'}
活跃Pipeline：${ctx.pipeline.join('；') || '无'}
最近笔记：${ctx.recentNotes.join('；') || '无'}
四源素材：${ctx.weeklySources.map(source => `[${source.sourceKind}#${source.sourceId}] ${source.customerName || ''}${source.opportunityName ? ' / ' + source.opportunityName : ''}: ${source.content?.slice(0, 160)}`).join('；') || '无'}

## 客户名单（用于匹配）
${customerList}

## 反思对话
${historyText || '无对话记录'}

## 五项任务

### 任务1：客户关联（salesEntries）
从每日记录中识别哪些内容涉及哪些客户，为每个客户提取本周相关摘要。
- 每条记录对应一个客户，可以多个客户
- 只提取有实质内容的（拜访、沟通、项目推进等），忽略日常琐碎
- 用简洁的语句概括该客户本周发生了什么

### 任务2：成长洞察（insights）
从反思对话中提取用户自己意识到的东西（不是AI的评价）
- 用用户的原话风格，不替用户美化
- 如果用户发现了行为模式或新认知，提取出来
- 2-3 条

### 任务3：本周总结（summary）
用 2-3 句话概括本周核心工作，客观描述，不加评价

### 任务4：下周建议（nextWeekSuggestions）
基于本周未完成行动和本周重点，建议 2-3 个下周重点关注事项

### 任务5：新客户识别（newCustomers）
从每日记录和反思对话中识别提到的、但不在"客户名单"中的新客户。
- 严格对比客户名单，只提取名单中不存在的公司/客户名称
- 尽可能从上下文中推断以下字段，信息不足则留空字符串，不要编造：
  - name（必填）：客户公司全称
  - industry：所属行业（如物流仓储、半导体、自动化、食品医药等）
  - revenue：营收规模或项目金额（如有提及）
  - comp：竞品情况（如"目前用汇川"、"对比了日系品牌"等）
  - risk：风险或关注点
  - context：为什么提到这个客户（一句话背景，如"拜访沟通堆垛机方案"）

## 返回格式
用 JSON 返回：
{
  "salesEntries": [{ "customerName": string, "content": string }],
  "insights": [string],
  "feeling": string,
  "summary": string,
  "nextWeekSuggestions": [string],
  "newCustomers": [{ "name": string, "industry": string, "revenue": string, "comp": string, "risk": string, "context": string }]
}`;

  prompt += '\n\nfullReportText 为必填字符串。使用固定标题“本周重点与结果”“已验证工作记录”“反思洞察”“下周建议”生成完整周报。';
  const res = await provider.generate(prompt, '你是周报复思助手。严格基于数据提取，不添加臆测内容。客户关联只写有实质工作内容的条目。');

  try {
    const jsonMatch = res.content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      // 验证结构
      return buildCompleteReport({
        salesEntries: Array.isArray(parsed.salesEntries) ? parsed.salesEntries : [],
        insights: Array.isArray(parsed.insights) ? parsed.insights : [],
        feeling: parsed.feeling || '',
        summary: parsed.summary || '',
        nextWeekSuggestions: Array.isArray(parsed.nextWeekSuggestions) ? parsed.nextWeekSuggestions : [],
        newCustomers: Array.isArray(parsed.newCustomers) ? parsed.newCustomers : [],
        fullReportText: parsed.fullReportText || '',
      }, ctx);
    }
  } catch (e) {
    console.error('[concludeReflection] JSON parse failed:', e.message);
  }

  return buildCompleteReport({ salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], newCustomers: [] }, ctx);
}

module.exports = { getWeekContext, generateReflection, concludeReflection, buildCompleteReport };
