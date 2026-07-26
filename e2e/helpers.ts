/**
 * E2E 测试辅助工具
 * 提供 API 调用封装，用于测试数据准备和验证
 */
import { type APIRequestContext } from '@playwright/test';

const API_BASE = 'http://localhost:3001/api';

export interface TestCustomer {
  id: string;
  name: string;
  color: string;
}

export interface TestBattleNote {
  id: number;
  customerId: string;
  noteType: string;
  rawContent: string;
  nextAction: string;
}

export interface TestTodo {
  id: number;
  text: string;
  customerId?: string;
  opportunityId?: number;
  category: string;
  completed: boolean;
}

export interface TestOpportunity {
  id: number;
  customerId: string;
  name: string;
  pipeStage: number;
  nextAction: string;
}

/**
 * 创建测试客户
 */
export async function createCustomer(
  request: APIRequestContext,
  name: string,
  color = 'gray',
): Promise<TestCustomer> {
  const res = await request.post(`${API_BASE}/customers`, {
    data: { name, color },
  });
  if (!res.ok()) {
    throw new Error(`创建客户失败: ${res.status()} ${await res.text()}`);
  }
  const body = await res.json();
  return body.data;
}

/**
 * 创建作战笔记
 */
export async function createBattleNote(
  request: APIRequestContext,
  customerId: string,
  opts: {
    noteType?: string;
    rawContent: string;
    nextAction?: string;
    riskSignal?: string;
    battleStatus?: string;
  },
): Promise<TestBattleNote> {
  const res = await request.post(
    `${API_BASE}/customers/${customerId}/battle-notes`,
    {
      data: {
        noteType: opts.noteType || 'status',
        rawContent: opts.rawContent,
        nextAction: opts.nextAction || '',
        riskSignal: opts.riskSignal || '',
        battleStatus: opts.battleStatus || '',
      },
    },
  );
  if (!res.ok()) {
    throw new Error(`创建作战笔记失败: ${res.status()} ${await res.text()}`);
  }
  const body = await res.json();
  return body.data;
}

/**
 * 创建待办
 */
export async function createTodo(
  request: APIRequestContext,
  opts: {
    text: string;
    customerId?: string;
    opportunityId?: number;
    category?: string;
    deadline?: string;
  },
): Promise<TestTodo> {
  const res = await request.post(`${API_BASE}/todos`, { data: opts });
  if (!res.ok()) {
    throw new Error(`创建待办失败: ${res.status()} ${await res.text()}`);
  }
  const body = await res.json();
  return body.data;
}

/**
 * 创建商机
 */
export async function createOpportunity(
  request: APIRequestContext,
  opts: {
    customerId: string;
    name: string;
    pipeStage?: number;
    nextAction?: string;
  },
): Promise<TestOpportunity> {
  const res = await request.post(`${API_BASE}/opportunities`, { data: opts });
  if (!res.ok()) {
    throw new Error(`创建商机失败: ${res.status()} ${await res.text()}`);
  }
  const body = await res.json();
  return body.data;
}

/**
 * 获取待办列表
 */
export async function getTodos(
  request: APIRequestContext,
  params?: { customerId?: string; opportunityId?: number; status?: string },
): Promise<TestTodo[]> {
  const query = new URLSearchParams();
  if (params?.customerId) query.set('customerId', params.customerId);
  if (params?.opportunityId) query.set('opportunityId', String(params.opportunityId));
  if (params?.status) query.set('status', params.status);
  const url = `${API_BASE}/todos${query.toString() ? '?' + query.toString() : ''}`;
  const res = await request.get(url);
  if (!res.ok()) {
    throw new Error(`获取待办失败: ${res.status()} ${await res.text()}`);
  }
  const body = await res.json();
  return body.data;
}

/**
 * 获取仪表盘作战概览
 */
export async function getDashboardOverview(request: APIRequestContext) {
  const res = await request.get(`${API_BASE}/dashboard/battle-overview`);
  if (!res.ok()) {
    throw new Error(`获取仪表盘失败: ${res.status()} ${await res.text()}`);
  }
  const body = await res.json();
  return body.data;
}

/**
 * 归档测试客户（清理用）
 */
export async function archiveCustomer(
  request: APIRequestContext,
  customerId: string,
): Promise<void> {
  await request.delete(`${API_BASE}/customers/${customerId}`);
}

/**
 * 归档待办（清理用）
 */
export async function archiveTodo(
  request: APIRequestContext,
  todoId: number,
): Promise<void> {
  await request.delete(`${API_BASE}/todos/${todoId}`);
}

/**
 * 归档商机（清理用）
 */
export async function archiveOpportunity(
  request: APIRequestContext,
  opportunityId: number,
): Promise<void> {
  await request.delete(`${API_BASE}/opportunities/${opportunityId}`);
}
