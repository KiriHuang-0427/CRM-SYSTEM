import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import { CustomerDetailModal } from './CustomerDetailModal'

vi.mock('@/lib/api', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    getCustomerBattleNotes: vi.fn(),
    getNotes: vi.fn(),
    getMemories: vi.fn(),
    updateCustomerBattleNoteAiDraft: vi.fn(),
    confirmCustomerBattleNote: vi.fn(),
    createTodo: vi.fn(),
  }
})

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
  })

  it('saves an edited AI draft before confirming memory writes', async () => {
    render(<CustomerDetailModal id={customer.id} customers={[customer]} onClose={() => undefined} onReload={() => undefined} />)

    const draft = await screen.findByDisplayValue('原始 AI 草稿')
    fireEvent.change(draft, { target: { value: '编辑后的 AI 草稿' } })
    fireEvent.click(screen.getByRole('button', { name: '确认写入' }))

    await waitFor(() => {
      expect(api.updateCustomerBattleNoteAiDraft).toHaveBeenCalledWith(customer.id, battleNote.id, '编辑后的 AI 草稿')
      expect(api.confirmCustomerBattleNote).toHaveBeenCalledWith(customer.id, battleNote.id)
    })
  })

  it('creates a customer follow-up todo from a battle note', async () => {
    render(<CustomerDetailModal id={customer.id} customers={[customer]} onClose={() => undefined} onReload={() => undefined} />)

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
})
