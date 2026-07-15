// server/routes/ai.js
// AI 接入路由 — 配置管理 + 测试

const express = require('express');
const router = express.Router();
const { getConfigSafe, saveAIConfig, getProvider } = require('../services/ai/aiProvider');
const validate = require('../middleware/validate');
const { getAllTypeValues, getDomainByType, MEMORY_DOMAINS } = require('../config/memoryTypes');
const memoryService = require('../services/memoryService');

// ─── GET /api/ai/config ──────────────────────────────────────
router.get('/config', (req, res) => {
  try {
    const config = getConfigSafe();
    res.json({ data: config });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/ai/config ─────────────────────────────────────
router.post('/config', validate({
  baseUrl: { required: true, maxLength: 200 },
}), (req, res) => {
  try {
    const { provider, apiKey, baseUrl, model, maxTokens, temperature } = req.body;
    saveAIConfig({ provider, apiKey: apiKey || undefined, baseUrl, model, maxTokens, temperature });
    res.json({ success: true, message: '配置已保存' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/ai/test ───────────────────────────────────────
router.post('/test', (req, res) => {
  const start = Date.now();
  try {
    const provider = getProvider();

    // 如果还是 disabledProvider
    if (typeof provider.generate !== 'function' || !provider.apiKey) {
      return res.status(400).json({
        success: false,
        error: '未配置 API Key，请先在设置中填入 Key',
        latency: Date.now() - start,
      });
    }

    // 异步测试 — 使用 express 的 async 支持
    (async () => {
      try {
        const result = await provider.test();
        res.json({
          success: true,
          latency: result.latency,
          model: result.model,
          response: result.response,
        });
      } catch (err) {
        res.json({
          success: false,
          error: err.message,
          latency: Date.now() - start,
        });
      }
    })();
  } catch (err) {
    res.json({
      success: false,
      error: err.message,
      latency: Date.now() - start,
    });
  }
});

// ─── POST /api/ai/chat ───────────────────────────────────────
// 简单对话（测试用）
router.post('/chat', validate({
  message: { required: true },
}), (req, res) => {
  try {
    const provider = getProvider();

    if (typeof provider.generate !== 'function' || !provider.apiKey) {
      return res.status(400).json({ error: '未配置 API Key' });
    }

    (async () => {
      try {
        const result = await provider.generate(req.body.message, req.body.context || '');
        res.json({ success: true, data: result });
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    })();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/ai/coach ──────────────────────────────────────
// 销售教练 — 基于全量CRM数据AI生成7类教练建议
router.post('/coach', (req, res) => {
  try {
    const { generateCoachAdvice } = require('../services/ai/coachService');
    const categories = req.body.categories || null;

    (async () => {
      try {
        const results = await generateCoachAdvice(categories);
        res.json({ success: true, data: results });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    })();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/ai/weekly-summary ──────────────────────────────
router.post('/weekly-summary', (req, res) => {
  try {
    const { generateSummary } = require('../services/ai/weeklySummaryService');
    const { weekId } = req.body;
    if (!weekId) return res.status(400).json({ error: 'weekId is required' });

    (async () => {
      try {
        const result = await generateSummary(weekId);
        res.json({ success: true, data: result });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    })();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/ai/weekly-extract ──────────────────────────────
// 每日记录智能提取 — 从每日记录 + CRM 数据中提取重点和行动项
router.post('/weekly-extract', (req, res) => {
  const { weekId, dayKey, content } = req.body;
  if (!weekId || !dayKey) return res.status(400).json({ error: 'weekId and dayKey are required' });
  (async () => {
    try {
      const { extractSuggestions } = require('../services/ai/weeklyExtractService');
      const result = await extractSuggestions(weekId, dayKey, content);
      res.json({ success: true, data: result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  })();
});

// ─── POST /api/ai/weekly-reflection ──────────────────────────────
// 周报多轮反思对话 — AI 引导用户反思本周工作
router.post('/weekly-reflection', (req, res) => {
  const { weekId, conversation } = req.body;
  if (!weekId) return res.status(400).json({ error: 'weekId is required' });
  (async () => {
    try {
      const { generateReflection } = require('../services/ai/weeklyReflectionService');
      const result = await generateReflection(weekId, conversation || []);
      res.json({ success: true, data: result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  })();
});

function assertReflectionMemoryType(memoryType, expectedDomain) {
  const domain = getDomainByType(memoryType);
  if (!domain || domain.key !== expectedDomain) {
    throw new Error(`Invalid reflection memory type/domain: ${memoryType}/${expectedDomain}`);
  }
}

function buildReflectionWriteSteps(result, weekId) {
  const steps = [];
  for (const entry of (result.salesEntries || [])) {
    if (!entry?.customerName || !entry?.content || entry.content.trim().length < 3) continue;
    steps.push({
      domain: 'sales',
      target: entry.customerName,
      type: 'weekly',
      title: `${entry.customerName}：本周动态`,
      content: entry.content.trim(),
      status: 'pending',
    });
  }
  if ((result.insights || []).length > 0 || result.feeling) {
    steps.push({
      domain: 'growth',
      target: '全局',
      type: 'insight',
      title: `周报复思 - ${weekId}`,
      content: (result.insights || []).join('；'),
      status: 'pending',
    });
  }
  return steps;
}

function saveReflectionDraft(db, weekId, result) {
  const now = new Date().toISOString();
  const inserted = db.prepare(`
    INSERT INTO weekly_reflection_drafts (
      week_id, draft_json, status, confirmed_json, confirmed_at, updated_at
    ) VALUES (?, ?, 'pending', '', '', ?)
  `).run(weekId, JSON.stringify(result), now);
  return inserted.lastInsertRowid;
}

// ─── POST /api/ai/weekly-reflection/conclude ──────────────────────
// 结束反思只生成可确认草稿，不直接写入长期记忆。
router.post('/weekly-reflection/conclude', (req, res) => {
  const { weekId, conversation } = req.body;
  if (!weekId) return res.status(400).json({ error: 'weekId is required' });
  (async () => {
    try {
      const { concludeReflection } = require('../services/ai/weeklyReflectionService');
      const result = await concludeReflection(weekId, conversation || []);
      const db = require('../database');
      const customerMap = db.prepare('SELECT id, name FROM customers WHERE is_archived = 0').all();
      const knownCustomerNames = new Set(customerMap.map(customer => customer.name));
      const newCustomers = (result.newCustomers || [])
        .filter(customer => customer.name && !knownCustomerNames.has(customer.name));
      const draftId = saveReflectionDraft(db, weekId, { ...result, newCustomers });

      res.json({
        success: true,
        data: {
          ...result,
          newCustomers,
          draftId,
          status: 'pending',
          memoryWriteRequiredConfirmation: true,
          salesWritten: [],
          growthWritten: [],
          writeSteps: buildReflectionWriteSteps(result, weekId),
        }
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  })();
});

// ─── POST /api/ai/weekly-reflection/confirm ──────────────────────
// Confirm is the only weekly reflection path allowed to write long-term memories.
router.post('/weekly-reflection/confirm', (req, res) => {
  const draftId = Number(req.body.draftId);
  if (!Number.isInteger(draftId) || draftId <= 0) {
    return res.status(400).json({ error: 'valid draftId is required' });
  }

  try {
    const db = require('../database');
    const draft = db.prepare('SELECT * FROM weekly_reflection_drafts WHERE id = ?').get(draftId);
    if (!draft) return res.status(404).json({ error: 'Reflection draft not found' });

    if (draft.status === 'confirmed') {
      return res.json({ success: true, data: JSON.parse(draft.confirmed_json) });
    }

    const result = JSON.parse(draft.draft_json);
    assertReflectionMemoryType('weekly', 'sales');
    assertReflectionMemoryType('insight', 'growth');

    const confirmedData = db.transaction(() => {
      const now = new Date().toISOString();
      const metadataJson = JSON.stringify({
        draftId,
        weekId: draft.week_id,
        source: 'weekly_reflection_confirm',
      });
      const tags = JSON.stringify(['weekly_reflection', draft.week_id, `draft:${draftId}`]);
      const customers = db.prepare('SELECT id, name FROM customers WHERE is_archived = 0').all();
      const nameToId = Object.fromEntries(customers.map(customer => [customer.name, customer.id]));
      const salesWritten = [];
      const growthWritten = [];
      const writeSteps = [];

      for (const entry of (result.salesEntries || [])) {
        if (!entry?.customerName || !entry?.content || entry.content.trim().length < 3) continue;
        const title = `${entry.customerName}：本周动态`;
        const customerId = nameToId[entry.customerName] || null;
        if (!customerId) {
          writeSteps.push({
            domain: 'sales', target: entry.customerName, type: 'weekly', title,
            content: entry.content.trim(), status: 'needs_customer',
          });
          continue;
        }
        const content = entry.content.trim();
        const inserted = db.prepare(`
          INSERT INTO ai_memories (
            customer_id, memory_type, title, content, summary,
            importance, confidence, source_kind, source_table, source_id,
            occurred_at, tags, metadata_json, updated_at
          ) VALUES (?, 'weekly', ?, ?, ?, 5, 1.0, 'system_reflection_confirmed',
            'weekly_reports', ?, ?, ?, ?, ?)
        `).run(
          customerId, title, content, content.slice(0, 100), draft.week_id,
          now, tags, metadataJson, now,
        );
        salesWritten.push({ customerName: entry.customerName, customerId, title, content, memoryId: inserted.lastInsertRowid });
        writeSteps.push({ domain: 'sales', target: entry.customerName, type: 'weekly', title, content, status: 'done' });
      }

      if ((result.insights || []).length > 0 || result.feeling) {
        const title = `周报复思 - ${draft.week_id}`;
        const insightContent = `反思洞察[${draft.week_id}]\n${(result.insights || []).map((item, index) => `${index + 1}. ${item}`).join('\n')}\n核心感受：${result.feeling || '未记录'}`;
        const inserted = db.prepare(`
          INSERT INTO ai_memories (
            customer_id, memory_type, title, content, summary,
            importance, confidence, source_kind, source_table, source_id,
            occurred_at, tags, metadata_json, updated_at
          ) VALUES (NULL, 'insight', ?, ?, ?, 7, 1.0, 'system_reflection_confirmed',
            'weekly_reports', ?, ?, ?, ?, ?)
        `).run(
          title, insightContent, (result.insights || []).join('；').slice(0, 100),
          draft.week_id, now, tags, metadataJson, now,
        );
        growthWritten.push({ type: 'insight', title, memoryId: inserted.lastInsertRowid });
        writeSteps.push({
          domain: 'growth', target: '全局', type: 'insight', title,
          content: (result.insights || []).join('；'), status: 'done',
        });
      }

      const data = {
        ...result,
        draftId,
        status: 'confirmed',
        memoryWriteRequiredConfirmation: false,
        salesWritten,
        growthWritten,
        writeSteps,
      };
      db.prepare(`
        UPDATE weekly_reflection_drafts
        SET status = 'confirmed', confirmed_json = ?, confirmed_at = ?, updated_at = ?
        WHERE id = ? AND status = 'pending'
      `).run(JSON.stringify(data), now, now, draftId);
      return data;
    })();

    res.json({ success: true, data: confirmedData });
  } catch (err) {
    console.error('[ai] weekly reflection confirm error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── GET /api/ai/weekly-reflection/confirmed ─────────────────────
router.get('/weekly-reflection/confirmed', (req, res) => {
  const weekId = String(req.query.weekId || '').trim();
  if (!weekId) return res.status(400).json({ error: 'weekId is required' });

  try {
    const db = require('../database');
    const draft = db.prepare(`
      SELECT confirmed_json FROM weekly_reflection_drafts
      WHERE week_id = ? AND status = 'confirmed'
      ORDER BY datetime(confirmed_at) DESC, id DESC
      LIMIT 1
    `).get(weekId);
    res.json({ data: draft ? JSON.parse(draft.confirmed_json) : null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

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
      if (!provider.apiKey) throw new Error('未配置AI API Key');

      // 1. 构建客户上下文
      const ctx = buildCustomerContext(customerId);
      const cust = ctx?.data?.customer;
      if (!cust) return res.status(404).json({ error: '客户不存在' });

      const notesList = (ctx.data.notes || []).slice(0, 5).map(n => `- ${n.content?.slice(0, 80)} (${n.createdAt})`).join('\n');
      const pipelineList = (ctx.data.pipeline?.active || []).map(p => `- ${p.name}（阶段${p.pipeStage}）`).join('\n');

      // 2. 构建 Prompt
      const NOTE_TYPE_LABELS = { status: '状态判断', strategy: '策略', insight: '感悟' };
      const noteTypeLabel = NOTE_TYPE_LABELS[noteType] || '笔记';

      const systemPrompt = '你是OEM行业销售冠军教练，拥有丰富的工业客户销售经验。基于客户信息和用户刚写下的作战笔记，给出简洁的策略建议。';
      const userPrompt = `客户：${cust.name}（${cust.industry || '未分类'}）
竞品：${cust.comp || '未知'}
风险：${cust.risk || '无'}
CY YTD 营收：${cust.salesData?.CY_YTD || 0}
活跃商机：${pipelineList || '无'}
最近速记：${notesList || '无'}

用户笔记类型：${noteTypeLabel}
用户笔记内容：${note}

要求：
- 给出3条以内简洁策略建议，每条一句话
- 直接可执行，不要泛泛而谈
${noteType === 'status' ? '- 重点分析当前态势和下一步行动' : ''}
${noteType === 'strategy' ? '- 评估策略可行性，补充可能盲点' : ''}
${noteType === 'insight' ? '- 提炼关键信号，给出行动方向' : ''}`;

      // 3. 调用 AI
      const aiRes = await provider.generate(userPrompt, systemPrompt);
      const advice = aiRes.content?.trim() || '';

      res.json({
        success: true,
        data: {
          advice,
          memoryWriteRequiredConfirmation: true,
        },
      });
    } catch (err) {
      console.error('[ai] customer-strategy error:', err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  })();
});

// ─── POST /api/ai/coach/feedback ──────────────────────────────
// 教练建议反馈 — 写入 L3 成长域（coach类型）
router.post('/coach/feedback', (req, res) => {
  try {
    const { category, itemIndex, rating, note, coachContext } = req.body;
    if (!category || rating === undefined) {
      return res.status(400).json({ error: 'category and rating are required' });
    }

    const db = require('../database');
    const now = new Date().toISOString();
    const dir = rating >= 4 ? '采纳' : '拒绝';
    const reason = note ? `原因：${note}` : '未填写原因';

    // 解析coachContext提取原始建议
    let originalItem = '';
    try {
      const ctx = JSON.parse(coachContext || '{}');
      originalItem = ctx.originalItem || '';
    } catch {}

    // 提取原始建议的简短描述（用于标题和摘要）
    const briefDesc = originalItem ? originalItem.slice(0, 60) : '';
    const titleStr = briefDesc
      ? `教练反馈[${dir}]: ${briefDesc}`
      : `教练反馈[${dir}]: ${category} #${itemIndex}`;

    // 写入 ai_memories 作为 coach（成长域-销售教练，L3层）
    const result = db.prepare(`
      INSERT INTO ai_memories (
        customer_id, memory_type, title, content, summary,
        importance, confidence, source_kind, occurred_at, tags, updated_at
      ) VALUES (?, 'coach', ?, ?, ?, ?, ?, 'system_feedback', ?, ?, ?)
    `).run(
      null,
      titleStr,
      `类别: ${category} | 评分: ${rating}/5 | ${dir} | ${reason}${originalItem ? ' | 原始建议: ' + originalItem.slice(0, 200) : ''}`,
      briefDesc || note || `用户对"${category}"建议${dir}`,
      rating >= 4 ? 5 : 3,
      1.0,
      now,
      JSON.stringify(['coach_feedback', category, dir]),
      now
    );

    // 同时记录到 ai_query_log
    db.prepare(`
      INSERT INTO ai_query_log (query, matched_pools, result_count, latency_ms, source, created_at)
      VALUES (?, ?, ?, 0, 'coach_feedback', ?)
    `).run(
      `Feedback: ${category} rating=${rating} ${dir}${note ? ' reason=' + note : ''}`,
      'coach_feedback',
      1,
      now
    );

    res.json({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    console.error('[ai] feedback error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/ai/coach/feedback ────────────────────────────────
// 获取历史反馈
router.get('/coach/feedback', (req, res) => {
  try {
    const db = require('../database');
    const rows = db.prepare(`
      SELECT id, title, content, summary, importance, occurred_at as occurredAt
      FROM ai_memories
      WHERE (memory_type = 'coach' OR memory_type = 'insight') AND source_kind = 'system_feedback'
      ORDER BY occurred_at DESC LIMIT 30
    `).all();
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/ai/memory ────────────────────────────────────
// 手动写入 AI域记忆（感悟/决策/改进点）
router.post('/memory', (req, res) => {
  try {
    const { memoryType, title, content, importance } = req.body;
    if (!content || !memoryType) {
      return res.status(400).json({ error: 'memoryType and content are required' });
    }
    const memory = memoryService.createMemory({
      memoryType,
      title: title || content.slice(0, 50),
      content,
      summary: content.slice(0, 100),
      importance: importance || 3,
      confidence: 1,
      sourceKind: 'manual',
      tags: ['manual', memoryType],
    });
    res.status(201).json({ success: true, id: memory.id, data: memory });
  } catch (err) {
    console.error('[ai] memory write error:', err.message);
    res.status(/Invalid memory_type/.test(err.message) ? 400 : 500).json({ error: err.message });
  }
});

// ─── GET /api/ai/audit ──────────────────────────────────────
router.get('/audit', (req, res) => {
  try {
    const { audit } = require('../services/ai/memoryAudit');
    const result = audit();
    res.json({ data: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST /api/ai/agent/report ──────────────────────────────
router.post('/agent/report', (req, res) => {
  try {
    const { audit } = require('../services/ai/memoryAudit');
    const { getProvider } = require('../services/ai/aiProvider');
    const provider = getProvider();
    if (!provider.apiKey) return res.status(400).json({ error: '未配置 AI Key' });

    const data = audit();
    const prompt = `基于以下四域审计数据，生成一份简短的战术报告（100字内）：
总记忆: ${data.totalMemories}
各域: ${JSON.stringify(data.domains)}
7天增长: ${JSON.stringify(data.weekGrowth)}
反馈采纳率: ${data.feedback.adoptionRate || 0}%`;

    (async () => {
      try {
        const result = await provider.generate(prompt, '你是CRM数据分析师，给出简洁洞察。');
        res.json({ success: true, data: { report: result.content, audit: data } });
      } catch (e) {
        res.status(500).json({ error: e.message });
      }
    })();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET /api/ai/memory-pool ──────────────────────────────
// 记忆池管理：查询最新记忆条目
router.get('/memory-pool', (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 50);
    const domain = req.query.domain;
    const result = memoryService.queryMemories({ limit, domain });
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// ─── DELETE /api/ai/memory/:id ────────────────────────────
router.delete('/memory/:id', (req, res) => {
  try {
    const result = memoryService.archiveMemories(
      [req.params.id],
      'Archived through legacy /api/ai/memory/:id compatibility route'
    );
    if (result.archived === 0) return res.status(404).json({ error: 'Memory not found or already archived' });
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// ─── DELETE /api/ai/memory-pool/batch ────────────────────
router.delete('/memory-pool/batch', (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ error: 'ids must be a non-empty array' });
    const result = memoryService.archiveMemories(
      ids,
      'Archived through legacy /api/ai/memory-pool/batch compatibility route'
    );
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

module.exports = router;
