import type { ReactNode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import type { PipelineStageSummary, Todo } from '@/lib/api'
import { DashboardPage } from './dashboard/DashboardPage'
import { PipelinePage } from './pipeline/PipelinePage'

vi.mock('recharts', () => ({
  BarChart: ({ children }: { children?: ReactNode }) => <>{children}</>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  ResponsiveContainer: ({ children }: { children?: ReactNode }) => <>{children}</>,
}))

describe('query error surfaces', () => {
  it('keeps stale todos visible with a retryable error', () => {
    const reload = vi.fn()
    const todo: Todo = {
      id: 1,
      text: 'retained todo',
      completed: false,
      category: 'internal',
      createdAt: '2026-07-15T00:00:00.000Z',
    }

    render(<DashboardPage
      customers={[]}
      custLoading={false}
      custError={null}
      onRetry={vi.fn()}
      todos={[todo]}
      todoData={{ todos: [todo], loading: false, error: 'todo unavailable', reload, setTodos: vi.fn() } as never}
      onCustClick={vi.fn()}
      pipeStages={[]}
    />)

    expect(screen.getByText(/todo unavailable/)).toBeInTheDocument()
    expect(screen.getByText('retained todo')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /retry/i }))
    expect(reload).toHaveBeenCalledOnce()
  })

  it('keeps stale pipeline stages visible with a retryable error', () => {
    const reload = vi.fn()
    const stages: PipelineStageSummary[] = [{
      num: 1,
      name: 'Lead',
      color: '#0078d4',
      count: 1,
      items: [{ id: 10, name: 'retained opportunity', pipeStage: 1, customerId: 'c1' }],
    }]

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <PipelinePage
          customers={[]}
          custLoading={false}
          custError={null}
          onRetry={vi.fn()}
          pipeData={{ stages, loading: false, error: 'pipeline unavailable', reload } as never}
          onCustClick={vi.fn()}
        />
      </QueryClientProvider>,
    )

    expect(screen.getByText(/pipeline unavailable/)).toBeInTheDocument()
    expect(screen.getByText('retained opportunity')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /retry/i }))
    expect(reload).toHaveBeenCalledOnce()
  })
})
