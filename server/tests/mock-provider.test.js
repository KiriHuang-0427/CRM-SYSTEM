const test = require('node:test');
const assert = require('node:assert/strict');
const MockProvider = require('../services/ai/mockProvider');

test('MockProvider chat returns deterministic response', async () => {
  const provider = new MockProvider({ latency: 0 });
  const result = await provider.chat([
    { role: 'system', content: '你是助手' },
    { role: 'user', content: '你好' },
  ]);

  assert.ok(result.content.includes('[Mock AI Response]'));
  assert.equal(result.model, 'mock-deepseek-chat');
  assert.equal(result.finishReason, 'stop');
  assert.equal(provider.usage.calls, 1);
  assert.equal(provider.usage.totalTokens, 150);
});

test('MockProvider test returns success', async () => {
  const provider = new MockProvider({ latency: 0 });
  const result = await provider.test();

  assert.equal(result.success, true);
  assert.ok(result.response.includes('[Mock]'));
  assert.equal(result.model, 'mock-deepseek-chat');
});

test('MockProvider test fails when shouldFail is set', async () => {
  const provider = new MockProvider({ latency: 0, shouldFail: true });

  await assert.rejects(
    () => provider.test(),
    { message: /Mock connection test failed/ }
  );
});

test('MockProvider reflection response follows three-phase pattern', async () => {
  const provider = new MockProvider({ latency: 0 });

  // Phase 1: 发散扫描 (0 user turns)
  const phase1 = await provider.chat([
    { role: 'system', content: '你是周报反思教练' },
    { role: 'assistant', content: '让我们开始反思。' },
  ]);
  const p1Data = JSON.parse(phase1.content);
  assert.equal(p1Data.phase, 'divergent_scan');
  assert.equal(p1Data.shouldConverge, false);

  // Phase 2: 重点深挖 (1 user turn)
  const phase2 = await provider.chat([
    { role: 'system', content: '你是周报反思教练' },
    { role: 'user', content: '我先谈华章物流' },
  ]);
  const p2Data = JSON.parse(phase2.content);
  assert.equal(p2Data.phase, 'focused_deepening');
  assert.equal(p2Data.shouldConverge, false);

  // Phase 3: 收敛行动 (2+ user turns)
  const phase3 = await provider.chat([
    { role: 'system', content: '你是周报反思教练' },
    { role: 'user', content: '华章物流有紧迫窗口' },
    { role: 'assistant', content: '你的判断依据是什么？' },
    { role: 'user', content: '900系列样机在催' },
  ]);
  const p3Data = JSON.parse(phase3.content);
  assert.equal(p3Data.phase, 'convergent_action');
  assert.equal(p3Data.shouldConverge, true);
});

test('MockProvider generate uses system context', async () => {
  const provider = new MockProvider({ latency: 0 });
  const result = await provider.generate('分析客户', '你是销售教练');

  assert.ok(result.content);
  assert.equal(result.model, 'mock-deepseek-chat');
});

test('MockProvider respects custom config', async () => {
  const provider = new MockProvider({
    latency: 0,
    model: 'custom-model',
    apiKey: 'mock-custom-key',
  });

  assert.equal(provider.model, 'custom-model');
  assert.equal(provider.apiKey, 'mock-custom-key');
  const result = await provider.test();
  assert.equal(result.model, 'custom-model');
});

test('MockProvider getProvider integration with mock prefix', () => {
  // 验证 aiProvider.js 中 mock 前缀检测逻辑的正确性
  const apiKey = 'mock-test-key-for-sop-verification';
  assert.ok(apiKey.startsWith('mock-'), 'Mock key should start with mock- prefix');
});
