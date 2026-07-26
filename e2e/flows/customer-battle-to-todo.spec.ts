/**
 * E2E 测试：客户作战笔记 → 生成待办 → 仪表盘可见
 * 覆盖 SOP-FLOW-001：客户作战室跨模块链路
 *
 * 验证链路：
 * 1. 创建客户 → 创建作战笔记（含 nextAction）
 * 2. 基于作战笔记的 nextAction 创建跟进待办
 * 3. 待办关联到客户
 * 4. 仪表盘 battleOverview 中该待办可见
 * 5. 前端仪表盘页面能展示该待办
 */
import { test, expect } from '@playwright/test';
import {
  createCustomer,
  createBattleNote,
  createTodo,
  getTodos,
  getDashboardOverview,
  archiveCustomer,
  archiveTodo,
} from '../helpers';

// 使用时间戳保证测试数据唯一性
const TEST_PREFIX = `e2e-battle-${Date.now()}`;

test.describe('SOP-FLOW-001: 客户作战笔记 → 待办 → 仪表盘', () => {
  let customerId: string;
  let todoId: number;

  test.afterAll(async ({ request }) => {
    // 清理测试数据（软归档）
    if (todoId) await archiveTodo(request, todoId);
    if (customerId) await archiveCustomer(request, customerId);
  });

  test('完整链路：作战笔记生成待办并在仪表盘可见', async ({ page, request }) => {
    // ─── Step 1: 创建测试客户 ──────────────────────────
    const customer = await createCustomer(request, `${TEST_PREFIX}-华润电力`);
    customerId = customer.id;
    expect(customer.id).toBeTruthy();
    expect(customer.name).toContain('华润电力');

    // ─── Step 2: 创建作战笔记（含 nextAction） ─────────
    const battleNote = await createBattleNote(request, customerId, {
      noteType: 'strategy',
      rawContent: `${TEST_PREFIX} 客户反馈需要加急报价，竞品汇川已报方案`,
      nextAction: '本周五前提交对标报价方案',
      riskSignal: '竞品汇川已介入',
      battleStatus: 'risk',
    });
    expect(battleNote.id).toBeTruthy();
    expect(battleNote.nextAction).toBe('本周五前提交对标报价方案');

    // ─── Step 3: 基于作战笔记创建跟进待办 ─────────────
    // 模拟用户从作战笔记中提取 nextAction 创建待办
    const today = new Date().toISOString().slice(0, 10);
    const todo = await createTodo(request, {
      text: battleNote.nextAction,
      customerId: customerId,
      category: 'customer_followup',
      deadline: today, // 设为今天，确保出现在仪表盘
    });
    todoId = todo.id;
    expect(todo.id).toBeTruthy();
    expect(todo.text).toBe('本周五前提交对标报价方案');
    expect(todo.customerId).toBe(customerId);

    // ─── Step 4: API 验证 - 待办关联正确 ──────────────
    const customerTodos = await getTodos(request, {
      customerId: customerId,
      status: 'pending',
    });
    const found = customerTodos.find((t) => t.id === todoId);
    expect(found).toBeDefined();
    expect(found!.text).toBe('本周五前提交对标报价方案');

    // ─── Step 5: API 验证 - 仪表盘可见 ───────────────
    const overview = await getDashboardOverview(request);
    // 待办应出现在 actionFallback 或 battleQueue 中
    const inFallback = overview.actionFallback?.some(
      (item: { id: number; text: string }) => item.id === todoId,
    );
    const inQueue = overview.battleQueue?.some(
      (item: { customerId: string; nextAction: string }) =>
        item.customerId === customerId &&
        item.nextAction === '本周五前提交对标报价方案',
    );
    expect(inFallback || inQueue).toBeTruthy();

    // ─── Step 6: 前端验证 - 仪表盘页面显示 ──────────
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // 验证仪表盘页面上能看到该待办文本（可能在多处出现，取第一个即可）
    const todoText = page.getByText('本周五前提交对标报价方案').first();
    await expect(todoText).toBeVisible({ timeout: 10_000 });
  });
});
