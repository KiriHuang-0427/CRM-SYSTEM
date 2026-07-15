import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import { CustomerDetailModal } from './CustomerDetailModal'

const { mockGetCustomerBattleRoom } = vi.hoisted(() => ({ mockGetCustomerBattleRoom: vi.fn() }))

vi.mock('@/lib/api', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    getCustomerBattleRoom: mockGetCustomerBattleRoom,
    getCustomerBattleNotes: vi.fn(),
    getNotes: vi.fn(),
    getMemories: vi.fn(),
    updateCustomerBattleNoteAiDraft: vi.fn(),
    previewCustomerBattleNoteMemory: vi.fn(),
    confirmCustomerBattleNote: vi.fn(),
    createTodo: vi.fn(),
  }
})

function renderCustomerModal() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <CustomerDetailModal id={customer.id} customers={[customer]} onClose={() => undefined} onReload={() => undefined} />
    </QueryClientProvider>,
  )
}

const customer: api.Customer = {
  id: 'cust-battle',
  name: '验收测试-客户作战',
  color: 'gray',
  industry: 'acceptance',
  revenue: '0',
  salesData: {},
  keyPersons: [],
  pipeline: [],
  nextActions: [],
}

const battleNote: api.CustomerBattleNote = {
  id: 7,
  customerId: customer.id,
  noteType: 'strategy',
  battleStatus: 'focus',
  rawContent: '验收测试-跟进采购确认窗口',
  structuredSummary: '',
  riskSignal: '',
  nextAction: '',
  nextActionDeadline: '',
  aiDraft: '原始 AI 草稿',
  memoryWriteStatus: 'drafted',
  confirmedMemoryIds: [],
  createdAt: '2026-07-15T10:00:00.000Z',
  updatedAt: '2026-07-15T10:00:00.000Z',
}

describe('CustomerDetailModal battle actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getCustomerBattleNotes).mockResolvedValue({ data: [battleNote] })
    vi.mocked(api.getNotes).mockResolvedValue({ data: [] })
    vi.mocked(api.getMemories).mockResolvedValue({ data: [], total: 0, limit: 5, offset: 0 })
    vi.mocked(api.updateCustomerBattleNoteAiDraft).mockResolvedValue({
      data: { ...battleNote, aiDraft: '编辑后的 AI 草稿' },
    })
    vi.mocked(api.previewCustomerBattleNoteMemory).mockResolvedValue({
      version: 'preview-version-1',
      candidates: [{
        domain: 'customer',
        layer: 'L2',
        memoryType: 'meeting',
        title: '验收测试-客户作战｜作战记录',
        content: '验收测试-完整的原始作战事实，预览内容不得截断。',
        customerId: customer.id,
        sourceKind: 'battle_note_confirmed',
        sourceTable: 'customer_battle_notes',
        sourceId: String(battleNote.id),
      }],
    })
    vi.mocked(api.confirmCustomerBattleNote).mockResolvedValue({
      success: true,
      data: { ...battleNote, aiDraft: '编辑后的 AI 草稿', memoryWriteStatus: 'confirmed' },
      confirmedMemoryIds: [301, 302],
    })
    vi.mocked(api.createTodo).mockResolvedValue({
      data: {
        id: 88,
        text: battleNote.rawContent,
        customerId: customer.id,
        category: 'customer_followup',
        completed: false,
        createdAt: '2026-07-15T10:01:00.000Z',
      },
    })
    mockGetCustomerBattleRoom.mockResolvedValue({
      data: {
        summary: {
          status: 'risk',
          largestOpportunity: { id: 31, name: '验收测试-最大商机', amount: '980', pipeStage: 4 },
          risk: '验收测试-最新风险',
          keyContact: { id: 12, name: '验收测试-五星联系人', role: '决策', stars: 5 },
          nextAction: '验收测试-最新作战动作',
          recentAction: '验收测试-商机推进记录',
        },
        todos: {
          pending: [{ id: 88, text: '验收测试-真实待办', customerId: customer.id, category: 'customer_followup', completed: false, createdAt: '2026-07-15T10:01:00.000Z' }],
          completedRecent: [],
        },
        recentActivities: [
          { sourceKind: 'opportunity_activity', sourceId: 21, occurredAt: '2026-07-16T09:00:00.000Z', summary: '验收测试-商机推进记录', opportunityId: 31, opportunityName: '验收测试-最大商机' },
          { sourceKind: 'battle_note', sourceId: 7, occurredAt: '2026-07-15T10:00:00.000Z', summary: '验收测试-最新作战记录' },
        ],
        sourceErrors: [{ source: 'notes', message: 'no such table: notes' }],
      },
    })
  })

  it('saves an edited AI draft before confirming memory writes', async () => {
    renderCustomerModal()

    const draft = await screen.findByDisplayValue('原始 AI 草稿')
    fireEvent.change(draft, { target: { value: '编辑后的 AI 草稿' } })
    fireEvent.click(screen.getByRole('button', { name: '预览写入' }))
    await waitFor(() => expect(api.previewCustomerBattleNoteMemory).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: '确认写入' }))

    await waitFor(() => {
      expect(api.updateCustomerBattleNoteAiDraft).toHaveBeenCalledWith(customer.id, battleNote.id, '编辑后的 AI 草稿')
      expect(api.confirmCustomerBattleNote).toHaveBeenCalledWith(customer.id, battleNote.id, true, 'preview-version-1')
    })
  })

  it('previews complete candidates before confirmation and refreshes a stale preview', async () => {
    vi.mocked(api.confirmCustomerBattleNote).mockRejectedValueOnce(
      Object.assign(new Error('Conflict'), { status: 409 }),
    )
    renderCustomerModal()

    const confirmButton = await screen.findByRole('button', { name: '确认写入' })
    expect(confirmButton).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: '预览写入' }))

    expect(await screen.findByText('验收测试-完整的原始作战事实，预览内容不得截断。')).toBeInTheDocument()
    expect(screen.getByText('领域：customer')).toBeInTheDocument()
    expect(screen.getByText('层级：L2')).toBeInTheDocument()
    expect(screen.getByText('类型：meeting')).toBeInTheDocument()
    expect(screen.getByText('来源：battle_note_confirmed / customer_battle_notes / 7')).toBeInTheDocument()
    expect(confirmButton).toBeEnabled()

    fireEvent.click(confirmButton)
    await waitFor(() => {
      expect(api.confirmCustomerBattleNote).toHaveBeenCalledWith(customer.id, battleNote.id, true, 'preview-version-1')
      expect(api.previewCustomerBattleNoteMemory).toHaveBeenCalledTimes(2)
    })
    expect(screen.queryByText('已写入长期记忆：2 条')).not.toBeInTheDocument()
  })

  it('creates a customer follow-up todo from a battle note', async () => {
    renderCustomerModal()

    fireEvent.click(await screen.findByRole('button', { name: '生成客户跟进待办' }))

    await waitFor(() => {
      expect(api.createTodo).toHaveBeenCalledWith({
        text: battleNote.rawContent,
        customerId: customer.id,
        category: 'customer_followup',
        deadline: undefined,
      })
    })
  })

  it('shows the battle-room first screen while retaining usable data after an optional source fails', async () => {
    renderCustomerModal()

    expect(await screen.findByText('验收测试-最大商机')).toBeInTheDocument()
    expect(screen.getByText('验收测试-五星联系人')).toBeInTheDocument()
    expect(screen.getByText('验收测试-最新风险')).toBeInTheDocument()
    expect(screen.getByText('验收测试-最新作战动作')).toBeInTheDocument()
    expect(screen.getByText('验收测试-商机推进记录')).toBeInTheDocument()
    expect(screen.getByText('验收测试-真实待办')).toBeInTheDocument()
    const battleSummary = screen.getByRole('region', { name: '客户作战摘要' })
    expect(within(battleSummary).getByText('作战状态')).toBeInTheDocument()
    expect(within(battleSummary).getByText('最大商机')).toBeInTheDocument()
    expect(within(battleSummary).getByText('风险')).toBeInTheDocument()
    expect(within(battleSummary).getByText('关键联系人')).toBeInTheDocument()
    expect(within(battleSummary).getByText('下一步行动')).toBeInTheDocument()
    expect(within(battleSummary).getByText('最近动态')).toBeInTheDocument()
    expect(screen.getByText('部分数据暂不可用')).toBeInTheDocument()
  })
})
