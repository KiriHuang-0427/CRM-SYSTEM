import { defineConfig } from '@playwright/test';

/**
 * Playwright E2E 配置
 * 测试 CRM 核心销售链路（SOP-FLOW-001 ~ 004）
 *
 * 前置条件：
 * - 后端 server 运行在 localhost:3001
 * - 前端 dev server 运行在 localhost:5173（或已构建的 dist）
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: 'list',
  timeout: 30_000,

  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },

  projects: [
    {
      name: 'edge',
      use: { channel: 'msedge' },
    },
  ],

  /* 自动启动前后端服务 */
  webServer: [
    {
      command: 'node server/index.js',
      port: 3001,
      reuseExistingServer: true,
      cwd: '.',
    },
    {
      command: 'npx vite --port 5173',
      port: 5173,
      reuseExistingServer: true,
      cwd: '.',
    },
  ],
});
