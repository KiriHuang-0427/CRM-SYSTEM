import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import { DashboardPage } from './DashboardPage'

vi.mock('recharts', () => ({
  BarChart: ({ children }: { children?: ReactNode }) => <>{children}</>,
  Bar: () => null,
  CartesianGrid: () => null,
  ResponsiveContainer: ({ children }: { children?: ReactNode }) => <>{children}</>,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}))

vi.mock('@/lib/api', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/api')>(),
  getBattleOverview: vi.fn(),
  createTodo: vi.fn(),
}))

const overview: api.BattleOverview = {
  kpis: { fiscalYearProgress: 56, activeCustomers: 4, activeOpportunities: 1, pendingTodos: 2, riskSignals: 1 },
  battleQueue: [{
    customerId: 'cust-overdue',
    customerName: '验收测试-逾期待办客户',
    reason: '逾期客户跟进',
    nextAction: '验收测试-逾期回访',
    signal: 'overdue_todo',
  }],
  actionFallback: [{ id: 7, kind: 'todo', text: '验收测试-内部事务', category: 'internal', overdue: true }],
  analytics: { revenueByYear: [], opportunityStages: [], riskCustomers: [], coldCustomers: [] },
  sourceErrors: [],
}

function renderPage(onCustClick = vi.fn()) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <DashboardPage
      customers={[]}
      custLoading={false}
      custError={null}
      onRetry={vi.fn()}
      todos={[]}
      todoData={{ todos: [], loading: false, error: null, reload: vi.fn(), setTodos: vi.fn() } as never}
      onCustClick={onCustClick}
      pipeStages={[]}
      />
    </QueryClientProvider>,
  )
}

describe('DashboardPage battle overview', () => {
  it('renders the battle queue, action fallback, and lower analytics first', async () => {
    vi.mocked(api.getBattleOverview).mockResolvedValue({ success: true, data: overview })
    const onCustClick = vi.fn()
    renderPage(onCustClick)

    expect(await screen.findByRole('heading', { name: '战情总览' })).toBeInTheDocument()
    expect(screen.getByText('验收测试-逾期待办客户')).toBeInTheDocument()
    expect(screen.getByText('验收测试-逾期回访')).toBeInTheDocument()
    expect(screen.getByText('行动清单')).toBeInTheDocument()
    expect(screen.getByText('验收测试-内部事务')).toBeInTheDocument()
    expect(screen.getByText('详细统计')).toBeInTheDocument()

    fireEvent.click(screen.getByText('验收测试-逾期待办客户'))
    expect(onCustClick).toHaveBeenCalledWith('cust-overdue')
  })

  it('retains the queue and shows a local warning when analytics fail', async () => {
    vi.mocked(api.getBattleOverview).mockResolvedValue({
      success: true,
      data: { ...overview, sourceErrors: ['analytics unavailable'] },
    })
    renderPage()

    expect(await screen.findByText('验收测试-逾期待办客户')).toBeInTheDocument()
    expect(screen.getByText(/analytics unavailable/)).toBeInTheDocument()
  })

  it('keeps the action fallback visible when the battle queue is empty', async () => {
    vi.mocked(api.getBattleOverview).mockResolvedValue({
      success: true,
      data: { ...overview, battleQueue: [] },
    })
    renderPage()

    expect(await screen.findByText('验收测试-内部事务')).toBeInTheDocument()
    expect(screen.getByText('行动清单')).toBeInTheDocument()
  })

  it('retains the todo input when creating a todo fails', async () => {
    vi.mocked(api.getBattleOverview).mockResolvedValue({ success: true, data: overview })
    vi.mocked(api.createTodo).mockRejectedValue(new Error('network unavailable'))
    renderPage()

    const input = await screen.findByPlaceholderText('输入待办事项')
    fireEvent.change(input, { target: { value: '验收测试-保存失败后保留输入' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => expect(api.createTodo).toHaveBeenCalledWith({
      text: '验收测试-保存失败后保留输入',
      category: 'internal',
    }))
    expect(input).toHaveValue('验收测试-保存失败后保留输入')
    expect(screen.getByRole('alert')).toHaveTextContent('待办保存失败，请重试')
  })
})
