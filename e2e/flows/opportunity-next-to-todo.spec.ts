/**
 * E2E 测试：商机下一步 → 跟进待办 → 客户/商机双关联
 * 覆盖 SOP-FLOW-002：商机推进跨模块链路
 *
 * 验证链路：
 * 1. 创建客户 → 创建商机（含 nextAction）
 * 2. 基于商机 nextAction 创建跟进待办（同时关联客户和商机）
 * 3. 验证待办的双关联关系（customerId + opportunityId）
 * 4. 仪表盘 battleOverview 中商机推进可见
 * 5. 前端商机详情页中待办可见
 */
import { test, expect } from '@playwright/test';
import {
  createCustomer,
  createOpportunity,
  createTodo,
  getTodos,
  getDashboardOverview,
  archiveCustomer,
  archiveTodo,
  archiveOpportunity,
} from '../helpers';

const TEST_PREFIX = `e2e-opp-${Date.now()}`;

test.describe('SOP-FLOW-002: 商机下一步 → 跟进待办 → 双关联', () => {
  let customerId: string;
  let opportunityId: number;
  let todoId: number;

  test.afterAll(async ({ request }) => {
    // 清理测试数据（软归档，逆序删除）
    if (todoId) await archiveTodo(request, todoId);
    if (opportunityId) await archiveOpportunity(request, opportunityId);
    if (customerId) await archiveCustomer(request, customerId);
  });

  test('完整链路：商机 nextAction 创建待办并双关联', async ({ page, request }) => {
    // ─── Step 1: 创建测试客户 ──────────────────────────
    const customer = await createCustomer(request, `${TEST_PREFIX}-中天钢铁`);
    customerId = customer.id;
    expect(customer.id).toBeTruthy();

    // ─── Step 2: 创建商机（含 nextAction） ─────────────
    const opportunity = await createOpportunity(request, {
      customerId: customerId,
      name: `${TEST_PREFIX} PLC选型项目`,
      pipeStage: 2,
      nextAction: '下周一提交S7-1500选型方案',
    });
    opportunityId = opportunity.id;
    expect(opportunity.id).toBeTruthy();
    expect(opportunity.customerId).toBe(customerId);
    expect(opportunity.name).toContain('PLC选型项目');

    // ─── Step 3: 基于商机创建跟进待办（双关联） ────────
    // 模拟用户从商机 nextAction 中创建待办，同时关联商机和客户
    const todo = await createTodo(request, {
      text: opportunity.nextAction,
      customerId: customerId,
      opportunityId: opportunityId,
      category: 'customer_followup',
    });
    todoId = todo.id;
    expect(todo.id).toBeTruthy();
    expect(todo.text).toBe('下周一提交S7-1500选型方案');
    expect(todo.customerId).toBe(customerId);
    expect(todo.opportunityId).toBe(opportunityId);

    // ─── Step 4: API 验证 - 按客户查待办 ─────────────
    const customerTodos = await getTodos(request, {
      customerId: customerId,
      status: 'pending',
    });
    const foundByCustomer = customerTodos.find((t) => t.id === todoId);
    expect(foundByCustomer).toBeDefined();
    expect(foundByCustomer!.opportunityId).toBe(opportunityId);

    // ─── Step 5: API 验证 - 按商机查待办 ─────────────
    const oppTodos = await getTodos(request, {
      opportunityId: opportunityId,
      status: 'pending',
    });
    const foundByOpp = oppTodos.find((t) => t.id === todoId);
    expect(foundByOpp).toBeDefined();
    expect(foundByOpp!.customerId).toBe(customerId);

    // ─── Step 6: API 验证 - 仪表盘商机推进可见 ────────
    const overview = await getDashboardOverview(request);
    // 商机有 nextAction，应出现在 battleQueue 中
    const inQueue = overview.battleQueue?.some(
      (item: { opportunityId?: number; signal?: string }) =>
        item.opportunityId === opportunityId && item.signal === 'opportunity',
    );
    // 或者待办出现在 actionFallback 中
    const inFallback = overview.actionFallback?.some(
      (item: { id: number; opportunityId?: number }) =>
        item.id === todoId || item.opportunityId === opportunityId,
    );
    expect(inQueue || inFallback).toBeTruthy();

    // ─── Step 7: 前端验证 - 仪表盘页面显示商机推进 ───
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // 验证页面上能看到商机推进相关内容
    const actionText = page.getByText('下周一提交S7-1500选型方案');
    await expect(actionText).toBeVisible({ timeout: 10_000 });
  });
});
