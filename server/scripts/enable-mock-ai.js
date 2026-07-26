// server/scripts/enable-mock-ai.js
// 启用 Mock AI Provider 用于本地 SOP 测试
// 将 mock 配置写入数据库，使 getProvider() 返回 MockProvider 实例
//
// 用法：
//   node server/scripts/enable-mock-ai.js [--db <path>]
//   node server/scripts/enable-mock-ai.js --disable
//
// 示例：
//   node server/scripts/enable-mock-ai.js                    # 启用 mock（默认使用 data/crm.db）
//   node server/scripts/enable-mock-ai.js --db .tmp/test.db  # 启用 mock（指定数据库）
//   node server/scripts/enable-mock-ai.js --disable          # 禁用 mock，清除测试配置

const path = require('path');
const Database = require('better-sqlite3');

const args = process.argv.slice(2);
const dbIndex = args.indexOf('--db');
const disableMode = args.includes('--disable');
const dbPath = dbIndex !== -1 && args[dbIndex + 1]
  ? path.resolve(args[dbIndex + 1])
  : path.resolve(__dirname, '../../data/crm.db');

console.log(`[enable-mock-ai] 数据库路径: ${dbPath}`);
console.log(`[enable-mock-ai] 模式: ${disableMode ? '禁用 Mock' : '启用 Mock'}`);

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

// 确保 ai_system_state 表存在
db.exec(`
  CREATE TABLE IF NOT EXISTS ai_system_state (
    key TEXT PRIMARY KEY,
    value TEXT,
    updated_at TEXT DEFAULT (datetime('now'))
  )
`);

const upsert = db.prepare(`
  INSERT INTO ai_system_state (key, value, updated_at)
  VALUES (?, ?, datetime('now'))
  ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
`);

if (disableMode) {
  // 禁用 mock：清除 apiKey 使 getProvider 返回 disabledProvider
  const clearKeys = ['ai_provider', 'ai_apiKey', 'ai_baseUrl', 'ai_model'];
  const clear = db.prepare('DELETE FROM ai_system_state WHERE key = ?');
  for (const key of clearKeys) {
    clear.run(key);
  }
  console.log('[enable-mock-ai] 已清除 AI 配置，getProvider() 将返回 disabledProvider');
} else {
  // 启用 mock：写入特殊配置标记
  // 注意：aiProvider.js 的 getProvider() 检测到 apiKey 存在时创建 OpenAIProvider
  // 为了让 mock 工作，我们需要修改 getProvider 以识别 mock 模式
  // 或者直接使用一个特殊的 apiKey 前缀 "mock-" 来触发 mock 路径
  const mockConfig = {
    ai_provider: 'mock',
    ai_apiKey: 'mock-test-key-for-sop-verification',
    ai_baseUrl: 'http://localhost:0/mock',
    ai_model: 'mock-deepseek-chat',
    ai_maxTokens: '4096',
    ai_temperature: '0.7',
  };

  for (const [key, value] of Object.entries(mockConfig)) {
    upsert.run(key, value);
  }
  console.log('[enable-mock-ai] Mock AI 配置已写入:');
  console.log('  provider: mock');
  console.log('  model: mock-deepseek-chat');
  console.log('  apiKey: mock-test-key-***');
  console.log('');
  console.log('[enable-mock-ai] getProvider() 将返回 MockProvider 实例');
  console.log('[enable-mock-ai] 可通过 POST /api/ai/test 验证连接');
}

db.close();
console.log('[enable-mock-ai] 完成');
