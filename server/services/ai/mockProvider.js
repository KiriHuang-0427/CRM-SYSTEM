// server/services/ai/mockProvider.js
// Mock AI Provider — 用于本地 SOP 测试，无需真实 API Key
// 返回确定性响应，覆盖 WEEK-005/006/007 和 AIHUB-003 的完整链路

/**
 * Mock AI Provider
 * 
 * 功能：
 *   - 模拟 DeepSeek/OpenAI 的 chat/generate/test 方法
 *   - 返回确定性响应，不依赖网络
 *   - 支持反思对话三阶段（发散→深挖→收敛）
 *   - 支持连接测试的成功/失败模拟
 */
class MockProvider {
  constructor(config = {}) {
    this.apiKey = config.apiKey || 'mock-test-key-xxxx';
    this.baseUrl = config.baseUrl || 'http://localhost:0/mock';
    this.model = config.model || 'mock-deepseek-chat';
    this.maxTokens = config.maxTokens || 4096;
    this.temperature = config.temperature ?? 0.7;
    this._usage = { promptTokens: 0, completionTokens: 0, totalTokens: 0, calls: 0 };
    this._shouldFail = config.shouldFail || false;
    this._latency = config.latency || 50;
  }

  get usage() { return this._usage; }

  _recordUsage() {
    this._usage.promptTokens += 100;
    this._usage.completionTokens += 50;
    this._usage.totalTokens += 150;
    this._usage.calls++;
  }

  /**
   * 模拟延迟
   */
  async _delay() {
    return new Promise(resolve => setTimeout(resolve, this._latency));
  }

  /**
   * 通用 chat completion 调用（mock 版本）
   */
  async chat(messages) {
    await this._delay();

    if (this._shouldFail) {
      throw new Error('Mock AI error: simulated failure for testing');
    }

    this._recordUsage();
    const lastUserMsg = messages.filter(m => m.role === 'user').pop();
    const content = this._generateResponse(messages, lastUserMsg?.content || '');

    return {
      content,
      model: this.model,
      usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
      finishReason: 'stop',
    };
  }

  /**
   * 简单对话
   */
  async generate(prompt, context = '') {
    const systemMsg = context
      ? { role: 'system', content: context }
      : { role: 'system', content: '你是一个专业的销售教练助手。（Mock 模式）' };

    return this.chat([systemMsg, { role: 'user', content: prompt }]);
  }

  /**
   * 测试连通性（mock 版本 — 始终成功）
   */
  async test() {
    await this._delay();

    if (this._shouldFail) {
      throw new Error('Mock connection test failed: simulated failure');
    }

    return {
      success: true,
      latency: this._latency,
      model: this.model,
      response: '[Mock] 连接成功，当前为测试模式。',
    };
  }

  /**
   * 根据消息上下文生成确定性响应
   */
  _generateResponse(messages, lastContent) {
    const systemMsg = messages.find(m => m.role === 'system');
    const sys = systemMsg ? systemMsg.content : '';

    // 周报 conclude（结束反思）：返回结构化提取 JSON（salesEntries/insights/…）
    // 必须先于反思对话分支判断，否则会被 '周报' 关键词劫持
    if (sys.includes('周报复思助手') || lastContent.includes('salesEntries')) {
      return this._concludeResponse();
    }

    // 每日记录智能提取（weeklyExtractService）
    if (sys.includes('提取') || lastContent.includes('focuses: string[]')) {
      return JSON.stringify({
        focuses: ['[Mock] 跟进客户样机测试进度', '[Mock] 确认采购时间窗口'],
        actions: ['[Mock] 下周安排现场拜访', '[Mock] 准备技术方案对比文档'],
      });
    }

    // 周报反思对话（generateReflection，直接取 content 作为提问文本）
    if (sys.includes('反思教练') || sys.includes('周报')) {
      return this._reflectionResponse(messages);
    }

    // 检查是否是教练建议
    if (sys.includes('教练') || sys.includes('coach')) {
      return this._coachResponse(lastContent);
    }

    // 通用响应
    return `[Mock AI Response] 收到您的消息：${lastContent.slice(0, 50)}... 这是模拟响应。`;
  }

  /**
   * 周报 conclude 的确定性提取结果
   * 客户名使用 seed-test-week.js 创建的测试客户，保证 confirm 能写入销售域记忆
   */
  _concludeResponse() {
    return JSON.stringify({
      salesEntries: [
        { customerName: 'SOP-测试客户-华章物流', content: '[Mock] 本周确认样机交付进度，客户对交期敏感，已承诺下周提供年框方案。' },
      ],
      insights: ['[Mock] 学会用交期承诺换取年框条件', '[Mock] 新客户首拜前应先摸清采购链角色'],
      feeling: '[Mock] 本周节奏紧凑但推进有效',
      summary: '[Mock] 本周完成样机交付确认与年框谈判推进。',
      nextWeekSuggestions: ['[Mock] 提交年框方案', '[Mock] 安排新客户首次拜访'],
      newCustomers: [],
      fullReportText: '本周重点与结果\n[Mock] 样机交付确认完成。\n\n已验证工作记录\n[Mock] 拜访华章物流。\n\n反思洞察\n1. [Mock] 交期换年框。\n\n下周建议\n1. [Mock] 提交年框方案。',
    });
  }

  /**
   * 周报反思对话的确定性响应（纯文本，服务层直接取 content 作为提问）
   * 模拟三阶段：发散扫描 → 重点深挖 → 收敛行动
   */
  _reflectionResponse(messages) {
    const userMessages = messages.filter(m => m.role === 'user' && m.content && !m.content.includes('工作上下文'));
    // 服务层把对话历史拼进单条 user prompt，根据历史中 '用户：' 出现次数判断轮次
    const promptText = messages[messages.length - 1]?.content || '';
    const turnCount = (promptText.match(/用户：/g) || []).length || userMessages.length;

    if (turnCount === 0) {
      return '[Mock] 1. 本周你拜访了哪些客户？哪个客户让你印象最深？2. 本周重点和实际完成的差距背后是什么？3. 有没有遇到出乎意料的情况？';
    } else if (turnCount === 1) {
      return '[Mock] 你判断这个客户采购意愿的依据是什么？如果竞品也在接触，你觉得自己的核心优势在哪里？';
    } else {
      return '[Mock] 基于本周的观察，下周最应该优先推进的一件事是什么？你打算用什么指标来衡量进展？';
    }
  }

  /**
   * 教练建议的确定性响应
   */
  _coachResponse(prompt) {
    return JSON.stringify({
      battlefieldStrategy: {
        title: '战场策略',
        content: [
          { level: 'high', scenario: '关键客户跟进', text: '[Mock] 建议在本周内完成样机交付确认', action: '安排技术对接会' },
          { level: 'medium', scenario: '新客户开拓', text: '[Mock] 关注目标行业展会信息', action: '收集潜在客户清单' },
        ],
        generatedAt: new Date().toISOString(),
      },
      competitiveInsight: {
        title: '竞品洞察',
        content: [
          { competitor: '汇川', risk: '价格优势', strategy: '[Mock] 突出产品稳定性和售后服务', text: '汇川在低端市场有价格优势' },
        ],
        generatedAt: new Date().toISOString(),
      },
      weeklyReview: {
        title: '周度回顾',
        content: [
          '[Mock] 本周拜访效率良好，建议继续保持客户分类管理',
          '[Mock] 注意关键商机的推进节奏，避免错过采购窗口',
        ],
        generatedAt: new Date().toISOString(),
      },
    });
  }
}

module.exports = MockProvider;
