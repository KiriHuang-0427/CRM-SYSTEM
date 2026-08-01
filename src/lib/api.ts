// CRM Frontend API Layer
// All backend API calls are centralized here

const API_BASE = '/api';

// ─── Types ───────────────────────────────────────────────────

export interface SalesData {
  PY?: number;
  PY_YTD?: number;
  CY_YTD?: number;
  CY_P8?: number;
}

export interface KeyPerson {
  id?: number;
  name: string;
  role: string;
  tag?: string;
  tagCls?: string;
  stars: number;
  phone?: string;
  email?: string;
}

export interface PipelineItem {
  id?: number;
  name: string;
  stage?: string;
  amount?: string;
  pipeStage: number;
  note?: string;
  lost?: boolean;
  lostReason?: string;
  lostAt?: string;
  won?: boolean;
  wonAt?: string;
  expectedCloseDate?: string;
  statusDescription?: string;
  probability?: number;
  nextAction?: string;
  blocker?: string;
  isArchived?: boolean;
  archivedAt?: string;
  archiveReason?: string;
  customerName?: string;
  customerColor?: string;
  customerId?: string;
}

export type OpportunityActivityType =
  | 'created'
  | 'updated'
  | 'stage_changed'
  | 'marked_won'
  | 'marked_lost'
  | 'restored'
  | 'archived'
  | 'migrated'
  | 'note'
  | 'next_action'
  | 'blocker'
  | 'review';

export interface OpportunityActivity {
  id: number;
  opportunityId: number;
  customerId: string;
  activityType: OpportunityActivityType;
  detail: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface NextAction {
  action: string;
  deadline: string;
}

export interface TalkPoint {
  id?: number;
  title: string;
  color: string;
  bg: string;
  text: string;
}

export interface Customer {
  id: string;
  name: string;
  color: 'red' | 'orange' | 'green' | 'gray';
  industry: string;
  revenue: string;
  nextYear?: string;
  comp?: string;
  lastVisit?: string;
  salesData: SalesData;
  keyPersons: KeyPerson[];
  pipeline: PipelineItem[];
  nextActions: NextAction[];
  aiCoach?: string;
  risk?: string;
  talkStrategy?: string;
  talkPoints?: TalkPoint[];
  isGroup?: boolean;
  subCustomers?: { id?: number; name: string; tag: string }[];
}

export interface Todo {
  id: number;
  text: string;
  customerId?: string;
  opportunityId?: number;
  category: TodoCategory;
  deadline?: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface Note {
  id: number;
  customerId: string | null;
  customerName: string | null;
  content: string;
  category: NoteCategory;
  createdAt: string;
}

export type NoteCategory = 'customer_followup' | 'internal' | 'personal_review';

export type CustomerBattleNoteType = 'status' | 'strategy' | 'insight' | 'communication' | 'review';
export type CustomerBattleStatus = '' | 'focus' | 'steady' | 'risk' | 'wake' | 'paused';

export interface CustomerBattleNote {
  id: number;
  customerId: string;
  noteType: CustomerBattleNoteType;
  battleStatus: CustomerBattleStatus;
  rawContent: string;
  structuredSummary: string;
  riskSignal: string;
  nextAction: string;
  nextActionDeadline: string;
  aiDraft: string;
  memoryWriteStatus: 'not_requested' | 'drafted' | 'confirmed' | 'rejected' | 'failed';
  confirmedMemoryIds: number[];
  createdAt: string;
  updatedAt: string;
}

export interface MemoryWriteCandidate {
  domain: string;
  layer: string;
  memoryType: string;
  title: string;
  content: string;
  customerId: string;
  sourceKind: string;
  sourceTable: string;
  sourceId: string;
}

export interface CustomerBattleMemoryPreview {
  version: string;
  candidates: MemoryWriteCandidate[];
}

export interface CustomerBattleRoomOpportunity {
  id: number;
  name: string;
  amount: string;
  stage?: string;
  pipeStage?: number;
  probability?: number;
  nextAction?: string;
  blocker?: string;
  expectedCloseDate?: string;
}

export interface CustomerBattleRoomContact {
  id: number;
  name: string;
  role: string;
  tag?: string;
  stars: number;
}

export interface CustomerBattleRoomActivity {
  sourceKind: 'battle_note' | 'note' | 'opportunity_activity';
  sourceId: number;
  occurredAt: string;
  summary: string;
  opportunityId?: number;
  opportunityName?: string;
}

export interface CustomerBattleRoom {
  summary: {
    status: string;
    largestOpportunity: CustomerBattleRoomOpportunity | null;
    risk: string;
    keyContact: CustomerBattleRoomContact | null;
    nextAction: string;
    recentAction: string;
  };
  todos: {
    pending: Todo[];
    completedRecent: Todo[];
  };
  recentActivities: CustomerBattleRoomActivity[];
  sourceErrors: { source: string; message: string }[];
}

export interface PipelineStageSummary {
  num: number;
  name: string;
  color: string;
  count: number;
  items: PipelineItem[];
}

export interface ApiResponse<T> {
  data: T;
  error?: string;
}

export interface BattleQueueItem {
  customerId: string;
  customerName: string;
  reason: string;
  nextAction: string;
  dueAt?: string;
  signal: 'overdue_todo' | 'today_todo' | 'risk' | 'cold' | 'opportunity' | 'priority';
  opportunityId?: number;
  opportunityName?: string;
}

export interface BattleActionItem {
  id: number | string;
  kind: 'todo' | 'note';
  text: string;
  category?: 'customer_followup' | 'internal' | 'personal_review';
  customerId?: string;
  customerName?: string;
  dueAt?: string;
  overdue?: boolean;
}

export interface RiskCustomerDetail {
  id: string;
  name: string;
  risk: string;
}

export interface OpportunityStageDetail {
  id: number;
  customerId: string;
  customerName: string;
  name: string;
  amount: number;
  expectedCloseDate: string;
  nextAction: string;
}

export interface BattleOverview {
  kpis: {
    fiscalYearProgress: number;
    fiscalYearRevenue: number;
    fiscalYearTarget: number;
    activeCustomers: number;
    activeOpportunities: number;
    pendingTodos: number;
    riskSignals: number;
  };
  battleQueue: BattleQueueItem[];
  actionFallback: BattleActionItem[];
  analytics: {
    revenueByYear: { name: string; py: number; cy: number }[];
    opportunityStages: { stage: number; count: number }[];
    opportunitiesByStage: Record<number, OpportunityStageDetail[]>;
    riskCustomers: RiskCustomerDetail[];
    coldCustomers: { id: string; name: string; last_visit?: string }[];
  };
  sourceErrors: string[];
}

// ─── Fetch Helper ────────────────────────────────────────────

async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
  const method = (options?.method || 'GET').toUpperCase();
  const isWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
  const headers = new Headers(options?.headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (import.meta.env.DEV && isWrite && !headers.has('X-Admin-Token')) {
    const storageToken = typeof window !== 'undefined'
      ? window.localStorage.getItem('crm-admin-token')
      : null;
    if (storageToken) {
      headers.set('X-Admin-Token', storageToken);
    }
  }

  const res = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    const error = new Error(body.error || `HTTP ${res.status}`) as Error & { status: number };
    error.status = res.status;
    throw error;
  }

  return res.json();
}

// ─── Customers API ───────────────────────────────────────────

export async function getCustomers(params?: { search?: string; sort?: string }) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.sort) qs.set('sort', params.sort);
  const query = qs.toString();
  return fetchApi<ApiResponse<Customer[]>>(`/customers${query ? `?${query}` : ''}`);
}

export async function getBattleOverview() {
  return fetchApi<{ success: boolean; data: BattleOverview }>('/dashboard/battle-overview');
}

export async function getDashboardSettings() {
  return fetchApi<{ success: boolean; data: { fiscalYearTarget: number } }>('/dashboard/settings');
}

export async function updateDashboardSettings(fiscalYearTarget: number) {
  return fetchApi<{ success: boolean; data: { fiscalYearTarget: number } }>('/dashboard/settings', {
    method: 'PUT',
    body: JSON.stringify({ fiscalYearTarget }),
  });
}

export async function getCustomer(id: string) {
  return fetchApi<ApiResponse<Customer>>(`/customers/${id}`);
}

export async function getCustomerBattleRoom(customerId: string) {
  return fetchApi<ApiResponse<CustomerBattleRoom>>(`/customers/${customerId}/battle-room`);
}

export async function createCustomer(data: Partial<Customer>) {
  return fetchApi<ApiResponse<Customer>>('/customers', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateCustomer(id: string, data: Partial<Customer>) {
  return fetchApi<ApiResponse<Customer>>(`/customers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteCustomer(id: string) {
  return fetchApi<{ success: boolean }>(`/customers/${id}`, {
    method: 'DELETE',
  });
}

// ─── Contact API ─────────────────────────────────────────────

export async function addContact(customerId: string, data: { name: string; role?: string; phone?: string; email?: string; stars?: number; tag?: string }) {
  return fetchApi<ApiResponse<KeyPerson>>(`/customers/${customerId}/contacts`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateContact(customerId: string, contactId: number, data: Partial<{ name: string; role: string; phone: string; email: string; stars: number; tag: string }>) {
  return fetchApi<ApiResponse<KeyPerson>>(`/customers/${customerId}/contacts/${contactId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteContact(customerId: string, contactId: number) {
  return fetchApi<{ success: boolean }>(`/customers/${customerId}/contacts/${contactId}`, {
    method: 'DELETE',
  });
}

export async function getCustomerBattleNotes(customerId: string) {
  return fetchApi<ApiResponse<CustomerBattleNote[]>>(`/customers/${customerId}/battle-notes`);
}

export async function createCustomerBattleNote(customerId: string, data: {
  noteType: CustomerBattleNoteType;
  battleStatus?: CustomerBattleStatus;
  rawContent: string;
  structuredSummary?: string;
  riskSignal?: string;
  nextAction?: string;
  nextActionDeadline?: string;
}) {
  return fetchApi<ApiResponse<CustomerBattleNote>>(`/customers/${customerId}/battle-notes`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateCustomerBattleNoteAiDraft(customerId: string, noteId: number, aiDraft: string) {
  return fetchApi<ApiResponse<CustomerBattleNote>>(`/customers/${customerId}/battle-notes/${noteId}/ai-draft`, {
    method: 'PATCH',
    body: JSON.stringify({ aiDraft }),
  });
}

export async function previewCustomerBattleNoteMemory(customerId: string, noteId: number, includeAiDraft = true) {
  const query = includeAiDraft ? '' : '?includeAiDraft=false';
  return fetchApi<CustomerBattleMemoryPreview>(`/customers/${customerId}/battle-notes/${noteId}/memory-preview${query}`);
}

export async function confirmCustomerBattleNote(customerId: string, noteId: number, includeAiDraft: boolean, expectedVersion: string) {
  return fetchApi<{ success: boolean; data: CustomerBattleNote; confirmedMemoryIds: number[] }>(
    `/customers/${customerId}/battle-notes/${noteId}/confirm`,
    {
      method: 'POST',
      body: JSON.stringify({ includeAiDraft, expectedVersion }),
    }
  );
}

export async function rejectCustomerBattleNote(customerId: string, noteId: number, reason?: string) {
  return fetchApi<{ success: boolean; data: CustomerBattleNote; reason: string }>(
    `/customers/${customerId}/battle-notes/${noteId}/reject`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }
  );
}

// ─── Pipeline API ────────────────────────────────────────────

export async function getPipelineSummary(includeLost?: boolean) {
  const qs = includeLost ? '?includeLost=true' : '';
  return fetchApi<ApiResponse<PipelineStageSummary[]>>(`/opportunities${qs}`);
}

export async function getLostPipelineItems() {
  return fetchApi<ApiResponse<PipelineItem[]>>('/opportunities/lost');
}

export async function getCustomerPipeline(customerId: string) {
  return fetchApi<ApiResponse<PipelineItem[]>>(`/opportunities/customer/${customerId}`);
}

export async function createPipelineItem(data: {
  customerId: string; name: string; stage?: string; amount?: string; pipeStage?: number; note?: string;
  expectedCloseDate?: string; statusDescription?: string; probability?: number; nextAction?: string; blocker?: string;
}) {
  return fetchApi<ApiResponse<PipelineItem>>('/opportunities', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updatePipelineItem(id: number, data: {
  name?: string; stage?: string; amount?: string; pipeStage?: number; note?: string;
  expectedCloseDate?: string; statusDescription?: string; probability?: number; nextAction?: string; blocker?: string; lostReason?: string;
}) {
  return fetchApi<ApiResponse<PipelineItem>>(`/opportunities/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function getOpportunity(id: number) {
  return fetchApi<ApiResponse<PipelineItem>>(`/opportunities/${id}`);
}

export async function getOpportunityActivities(id: number) {
  return fetchApi<ApiResponse<OpportunityActivity[]>>(`/opportunities/${id}/activities`);
}

export async function addOpportunityActivity(id: number, data: {
  activityType: Extract<OpportunityActivityType, 'note' | 'next_action' | 'blocker' | 'review'>;
  detail: string;
  metadata?: Record<string, unknown>;
}) {
  return fetchApi<ApiResponse<OpportunityActivity>>(`/opportunities/${id}/activities`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updatePipelineStage(id: number, stage: number) {
  return fetchApi<ApiResponse<PipelineItem>>(`/opportunities/${id}/stage`, {
    method: 'PUT',
    body: JSON.stringify({ stage }),
  });
}

export async function markPipelineLost(id: number, reason?: string) {
  return fetchApi<ApiResponse<PipelineItem>>(`/opportunities/${id}/lost`, {
    method: 'PUT',
    body: JSON.stringify({ reason }),
  });
}

export async function markPipelineWin(id: number) {
  return fetchApi<ApiResponse<PipelineItem>>(`/opportunities/${id}/win`, {
    method: 'PUT',
  });
}

export async function getWonPipelineItems() {
  return fetchApi<ApiResponse<PipelineItem[]>>('/opportunities/won');
}

export async function restorePipeline(id: number) {
  return fetchApi<ApiResponse<PipelineItem>>(`/opportunities/${id}/restore`, {
    method: 'PUT',
  });
}

export async function deletePipelineItem(id: number) {
  return fetchApi<{ success: boolean }>(`/opportunities/${id}`, {
    method: 'DELETE',
  });
}

// ─── Todos API ───────────────────────────────────────────────

export type TodoCategory = 'customer_followup' | 'internal' | 'personal_review';

export async function getTodos(params?: { status?: 'pending' | 'completed' | 'all'; customerId?: string; opportunityId?: number; category?: TodoCategory }) {
  const qs = new URLSearchParams();
  if (params?.status && params.status !== 'all') qs.set('status', params.status);
  if (params?.customerId) qs.set('customerId', params.customerId);
  if (params?.opportunityId) qs.set('opportunityId', String(params.opportunityId));
  if (params?.category) qs.set('category', params.category);
  const query = qs.toString();
  return fetchApi<ApiResponse<Todo[]>>(`/todos${query ? `?${query}` : ''}`);
}

export async function createTodo(data: { text: string; customerId?: string; opportunityId?: number; deadline?: string; category?: TodoCategory }) {
  return fetchApi<ApiResponse<Todo>>('/todos', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateTodo(id: number, data: { completed?: boolean; text?: string; deadline?: string; customerId?: string; opportunityId?: number | null; category?: TodoCategory }) {
  return fetchApi<ApiResponse<Todo>>(`/todos/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteTodo(id: number) {
  return fetchApi<{ success: boolean }>(`/todos/${id}`, {
    method: 'DELETE',
  });
}

// ─── Notes API ───────────────────────────────────────────────

export async function getNotes(params?: string | { customerId?: string; category?: NoteCategory }) {
  const query = typeof params === 'string' ? { customerId: params } : params;
  const qs = new URLSearchParams();
  if (query?.customerId) qs.set('customerId', query.customerId);
  if (query?.category) qs.set('category', query.category);
  const queryString = qs.toString();
  return fetchApi<ApiResponse<Note[]>>(`/notes${queryString ? `?${queryString}` : ''}`);
}

export async function createNote(data: { customerId?: string; content: string; category: NoteCategory }) {
  return fetchApi<ApiResponse<Note>>('/notes', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateNote(id: number, data: { content?: string; category?: NoteCategory }) {
  return fetchApi<ApiResponse<Note>>(`/notes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function linkNoteToCustomer(id: number, customerId: string) {
  return fetchApi<ApiResponse<Note>>(`/notes/${id}/link-customer`, {
    method: 'PUT',
    body: JSON.stringify({ customerId }),
  });
}

export async function deleteNote(id: number) {
  return fetchApi<{ success: boolean }>(`/notes/${id}`, {
    method: 'DELETE',
  });
}

// ─── Invest Items API ─────────────────────────────────────────

export interface InvestItem {
  id: number;
  key: string;
  name: string;
  customerId?: string;
  customerName?: string;
  createdAt: string;
}

export async function getInvestItems() {
  return fetchApi<ApiResponse<InvestItem[]>>('/invest-items');
}

export async function createInvestItem(data: { name: string; key?: string; customerId?: string }) {
  return fetchApi<ApiResponse<InvestItem>>('/invest-items', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateInvestItem(key: string, data: { name?: string; customerId?: string }) {
  return fetchApi<ApiResponse<InvestItem>>(`/invest-items/${key}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteInvestItem(key: string) {
  return fetchApi<{ success: boolean }>(`/invest-items/${key}`, {
    method: 'DELETE',
  });
}

// ─── Weekly API ─────────────────────────────────────────────

export interface WeeklyFocus {
  id: number;
  text: string;
  completed: number;
  sortOrder: number;
}

export interface WeeklyAction {
  id: number;
  text: string;
  completed: boolean;
  sortOrder: number;
}

export interface WeeklyDailyNote {
  id: number;
  dayKey: string;
  content: string;
}

export interface WeeklyReport {
  id: number;
  weekId: string;
  label: string;
  isCurrent: boolean;
  createdAt: string;
  focuses: WeeklyFocus[];
  actions: WeeklyAction[];
  dailyNotes: WeeklyDailyNote[];
}

export async function getWeeklyReports() {
  return fetchApi<ApiResponse<WeeklyReport[]>>('/weekly');
}

export async function createWeeklyReport(data: { weekId: string; label?: string }) {
  return fetchApi<ApiResponse<WeeklyReport>>('/weekly', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateWeeklyFocuses(weekId: string, focuses: string[]) {
  return fetchApi<ApiResponse<WeeklyFocus[]>>(`/weekly/${weekId}/focuses`, {
    method: 'PUT',
    body: JSON.stringify({ focuses }),
  });
}

export async function updateWeeklyFocus(weekId: string, focusId: number, data: { completed?: boolean; text?: string }) {
  return fetchApi<ApiResponse<WeeklyFocus>>(`/weekly/${weekId}/focuses/${focusId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function updateWeeklyDailyNote(weekId: string, dayKey: string, content: string, signal?: AbortSignal) {
  return fetchApi<ApiResponse<WeeklyDailyNote>>(`/weekly/${weekId}/daily-notes`, {
    method: 'PUT',
    body: JSON.stringify({ dayKey, content }),
    signal,
  });
}

export async function addWeeklyAction(weekId: string, text: string) {
  return fetchApi<ApiResponse<WeeklyAction>>(`/weekly/${weekId}/actions`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export async function updateWeeklyAction(weekId: string, actionId: number, data: { completed?: boolean; text?: string }) {
  return fetchApi<ApiResponse<WeeklyAction>>(`/weekly/${weekId}/actions/${actionId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteWeeklyAction(weekId: string, actionId: number) {
  return fetchApi<{ success: boolean }>(`/weekly/${weekId}/actions/${actionId}`, {
    method: 'DELETE',
  });
}

export async function updateWeeklyLabel(weekId: string, label: string) {
  return fetchApi<{ success: boolean }>(`/weekly/${weekId}/label`, {
    method: 'PUT',
    body: JSON.stringify({ label }),
  });
}

// ─── Health Check ────────────────────────────────────────────

export async function getHealth() {
  return fetchApi<{
    status: string;
    version: string;
    customers: number;
    todos: number;
    pipeline: number;
    opportunities?: number;
    memories: number;
    timestamp: string;
  }>('/health');
}

// ─── Memories API ─────────────────────────────────────────────

export interface Memory {
  id: number;
  customerId: string | null;
  customerName: string | null;
  memoryType: string;
  memoryTypeLabel?: string;
  domain?: string;
  domainLabel?: string;
  layer?: string;
  title: string;
  content: string;
  summary: string | null;
  importance: number;
  confidence: number;
  sourceKind: string | null;
  sourceFile: string | null;
  sourcePath: string | null;
  sourceAnchor: string | null;
  sourceTable: string | null;
  sourceId: string | null;
  occurredAt: string | null;
  tags: string[] | string | null;
  metadataJson: Record<string, unknown> | string | null;
  checksum: string | null;
  isArchived: boolean;
  reviewStatus: 'pending' | 'linked' | 'no_customer' | 'archived' | 'corrected' | 'wrong';
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryStats {
  totalActive: number;
  totalArchived: number;
  byType: { memory_type: string; count: number }[];
  bySource: { source_kind: string; count: number }[];
  linkedCount: number;
  unlinkedCount: number;
  sourceFileCount: number;
  importJobCount: number;
  highRisk: number;
  highImportance: number;
  byReviewStatus: { review_status: string; count: number }[];
}

export async function getMemories(params?: {
  customerId?: string;
  memoryType?: string;
  domain?: string;
  sourceKind?: string;
  keyword?: string;
  limit?: number;
  offset?: number;
  includeArchived?: boolean;
}) {
  const qs = new URLSearchParams();
  if (params?.customerId) qs.set('customerId', params.customerId);
  if (params?.memoryType) qs.set('memoryType', params.memoryType);
  if (params?.domain) qs.set('domain', params.domain);
  if (params?.sourceKind) qs.set('sourceKind', params.sourceKind);
  if (params?.keyword) qs.set('keyword', params.keyword);
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.offset) qs.set('offset', String(params.offset));
  if (params?.includeArchived) qs.set('includeArchived', 'true');
  const query = qs.toString();
  return fetchApi<{ data: Memory[]; total: number; limit: number; offset: number }>(`/memories${query ? `?${query}` : ''}`);
}

export async function getMemoryStats() {
  return fetchApi<ApiResponse<MemoryStats>>('/memories/stats/summary');
}

export type MemoryAuditKind =
  | 'unlinked_customer'
  | 'low_confidence'
  | 'invalid_type'
  | 'pending_review'
  | 'missing_source';

export interface MemoryAuditHealth {
  totalMemories: number;
  domains: Record<string, { label: string; count: number; layer: string }>;
  weekGrowth: { memory_type: string; c: number }[];
  feedback: {
    total: number;
    accepted: number;
    rejected: number;
    positive: number;
    negative: number;
    adoptionRate: number | null;
    windowDays: number;
  };
  autoVsManual: { auto: number; manual: number };
  unlinkedCustomerMemories: number;
  lowConfidence: number;
  invalidTypes: number;
  pendingReview: number;
  missingSourceEvidence: number;
  corrected: number;
  generatedAt: string;
}

export async function getMemoryAudit() {
  return fetchApi<ApiResponse<MemoryAuditHealth>>('/ai/audit');
}

export async function getMemoryAuditQueue(kind: MemoryAuditKind, params?: { keyword?: string; limit?: number; offset?: number }) {
  const qs = new URLSearchParams({ kind });
  if (params?.keyword) qs.set('keyword', params.keyword);
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.offset) qs.set('offset', String(params.offset));
  return fetchApi<{ data: Memory[]; pagination: { kind: MemoryAuditKind; limit: number; offset: number; total: number } }>(
    `/memories/audit-queue?${qs}`
  );
}

export async function correctMemory(id: number, data: {
  memoryType: string;
  title?: string;
  content: string;
  reason: string;
  customerId?: string | null;
  confidence?: number;
  importance?: number;
}) {
  return fetchApi<{ data: { originalMemoryId: number; correctedMemory: Memory } }>(`/memories/${id}/correct`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function archiveMemory(id: number) {
  return fetchApi<{ success: boolean }>(`/memories/${id}`, {
    method: 'DELETE',
  });
}

// ─── V26.06.07 Memory Review API ────────────────────────────

export async function getUnlinkedMemories(params?: {
  keyword?: string;
  memoryType?: string;
  sourceFile?: string;
  sourceKind?: string;
  reviewStatus?: string;
  limit?: number;
  offset?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.keyword) qs.set('keyword', params.keyword);
  if (params?.memoryType) qs.set('memoryType', params.memoryType);
  if (params?.sourceFile) qs.set('sourceFile', params.sourceFile);
  if (params?.sourceKind) qs.set('sourceKind', params.sourceKind);
  if (params?.reviewStatus) qs.set('reviewStatus', params.reviewStatus);
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.offset) qs.set('offset', String(params.offset));
  const query = qs.toString();
  return fetchApi<{ data: Memory[]; pagination: { limit: number; offset: number; total: number } }>(
    `/memories/unlinked${query ? `?${query}` : ''}`
  );
}

export async function linkMemoryToCustomer(id: number, customerId: string, reason?: string) {
  return fetchApi<{ data: Memory }>(`/memories/${id}/link-customer`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customerId, reason }),
  });
}

export async function markMemoryUnlinkedReviewed(id: number, reason?: string) {
  return fetchApi<{ data: Memory }>(`/memories/${id}/mark-unlinked-reviewed`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
}

export async function archiveMemoryWithReason(id: number, reason?: string) {
  return fetchApi<{ success: boolean }>(`/memories/${id}/archive`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
}

export async function batchMemoryOperation(
  ids: number[],
  action: 'link_customer' | 'mark_unlinked_reviewed' | 'archive',
  customerId?: string,
  reason?: string
) {
  return fetchApi<{ data: { success: number; failed: number } }>('/memories/batch', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids, action, customerId, reason }),
  });
}

// ─── Customer Context API ─────────────────────────────────────

export interface CustomerContext {
  customer: Record<string, unknown>;
  contacts: unknown[];
  pipeline: { active: unknown[]; lost: unknown[]; won: unknown[] };
  todos: { pending: unknown[]; completedRecent: unknown[] };
  notes: unknown[];
  weekly: unknown[];
  memories: Record<string, Memory[]>;
  contextMeta: { memoryCount: number; lastUpdatedAt: string; generatedAt: string };
}

export async function getCustomerContext(customerId: string) {
  return fetchApi<{ data: CustomerContext }>(`/customers/${customerId}/context`);
}

// ─── Context Query API (V26.06.10) ───────────────────────────

export interface ContextQueryResult {
  facts: Record<string, unknown>;
  memories: unknown[];
  insights: unknown[];
  strategy: unknown[];
  meta: {
    query?: string;
    customerId?: string;
    industry?: string;
    matchedPools: string[];
    matchedTypes: string[];
    isAmbiguous: boolean;
    generatedAt: string;
  };
}

export interface MemoryPoolSummary {
  [domainKey: string]: {
    label: string;
    count: number;
    layer: string;
  };
}

export interface MemoryTypeDef {
  value: string;
  label: string;
  description: string;
  domain: string;
  domainLabel: string;
  layer?: string;
}

export interface MemoryDomainDef {
  label: string;
  layer: string;
  description?: string;
  types?: { value: string; label: string }[];
}

export async function getContextQuery(params?: {
  q?: string;
  customerId?: string;
  tags?: string;
  topK?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.customerId) qs.set('customerId', params.customerId);
  if (params?.tags) qs.set('tags', params.tags);
  if (params?.topK) qs.set('topK', String(params.topK));
  const query = qs.toString();
  return fetchApi<ContextQueryResult>(`/context/query${query ? `?${query}` : ''}`);
}

export async function getContextPools() {
  return fetchApi<{ data: MemoryPoolSummary }>('/context/pools');
}

export async function getContextTypes() {
  return fetchApi<{ data: { domains: Record<string, MemoryDomainDef>; types: MemoryTypeDef[] } }>('/context/types');
}

// ─── AI Provider API (V26.07.00) ────────────────────────────

export interface AIConfig {
  provider: string;
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  apiKeyMasked: string | null;
  maxTokens: number;
  temperature: number;
  usage?: { totalTokens: number; calls: number };
}

export async function getAIConfig() {
  return fetchApi<{ data: AIConfig }>('/ai/config');
}

export async function saveAIConfig(data: {
  provider?: string;
  apiKey: string;
  baseUrl: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
}) {
  return fetchApi<{ success: boolean }>('/ai/config', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function testAIConnection() {
  return fetchApi<{ success: boolean; latency?: number; model?: string; response?: string; error?: string }>('/ai/test', {
    method: 'POST',
  });
}

export type CoachAdviceItem = string | {
  level?: string;
  scenario?: string;
  competitor?: string;
  risk?: string;
  text?: string;
  action?: string;
  reason?: string;
  strategy?: string;
};

export async function generateCoachAdvice() {
  return fetchApi<{ success: boolean; data: Record<string, { title: string; content: CoachAdviceItem[]; generatedAt: string }> }>('/ai/coach', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function generateWeeklySummary(weekId: string) {
  return fetchApi<{ success: boolean; data: { highlights: string[]; completion: string; suggestions: string[] } }>('/ai/weekly-summary', {
    method: 'POST',
    body: JSON.stringify({ weekId }),
  });
}

export async function extractWeeklySuggestions(weekId: string, dayKey: string, content: string, signal?: AbortSignal) {
  return fetchApi<{ success: boolean; data: { focuses: string[]; actions: string[] } }>('/ai/weekly-extract', {
    method: 'POST',
    body: JSON.stringify({ weekId, dayKey, content }),
    signal,
  });
}

export async function generateWeeklyReflection(weekId: string, conversation: { role: string; content: string }[]) {
  return fetchApi<{ success: boolean; data: { question: string; userTurns: number; shouldConverge: boolean; phase: ReflectionPhase } }>('/ai/weekly-reflection', {
    method: 'POST',
    body: JSON.stringify({ weekId, conversation }),
  });
}

export type ReflectionPhase = 'divergent_scan' | 'focused_deepening' | 'convergent_action';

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
  fullReportText: string;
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

export async function getConfirmedWeeklyReflection(weekId: string) {
  return fetchApi<{ data: WeeklyReflectionResult | null }>(`/ai/weekly-reflection/confirmed?weekId=${encodeURIComponent(weekId)}`);
}

export async function submitCoachFeedback(data: { category: string; itemIndex: number; rating: number; note?: string; coachContext?: string }) {
  return fetchApi<{ success: boolean; id: number }>('/ai/coach/feedback', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function saveAIMemory(data: { memoryType: string; title?: string; content: string; importance?: number }) {
  return fetchApi<{ success: boolean; id: number }>('/ai/memory', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function analyzeCustomerStrategy(data: {
  customerId: string; note: string; noteType: 'status' | 'strategy' | 'insight';
}) {
  return fetchApi<{ success: boolean; data: { advice: string } }>('/ai/customer-strategy', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ─── 记忆池管理 ──────────────────────────────────────────

export type MemoryPoolItem = Memory;

export async function getMemoryPool(limit?: number, domain?: string) {
  const params = new URLSearchParams();
  if (limit) params.set('limit', String(limit));
  if (domain) params.set('domain', domain);
  return fetchApi<{ data: MemoryPoolItem[]; total: number; limit: number; offset: number }>(`/memories?${params}`);
}

export async function deleteMemory(id: number) {
  return fetchApi<{ success: boolean; archived: number; deleted: number; failed: number }>(`/memories/${id}/archive`, {
    method: 'PUT',
    body: JSON.stringify({ reason: 'Archived from AI Hub memory pool' }),
  });
}

export async function batchDeleteMemories(ids: number[]) {
  return fetchApi<{ success: boolean; archived: number; deleted: number; failed: number }>('/memories/batch', {
    method: 'DELETE',
    body: JSON.stringify({ ids }),
  });
}
