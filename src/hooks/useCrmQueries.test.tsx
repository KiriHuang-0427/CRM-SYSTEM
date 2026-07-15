import type { PropsWithChildren } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import { invalidateOpportunityQueries, usePipeline, useTodos } from './useCrmQueries'

vi.mock('@/lib/api', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    getTodos: vi.fn(),
    getPipelineSummary: vi.fn(),
  }
})

describe('CRM query errors', () => {
  let queryClient: QueryClient

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  })

  function wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }

  it('exposes a todo refresh error while retaining stale todos', async () => {
    const staleTodo: api.Todo = {
      id: 1,
      text: 'retained todo',
      completed: false,
      category: 'internal',
      createdAt: '2026-07-15T00:00:00.000Z',
    }
    queryClient.setQueryData(['todos', 'all'], [staleTodo])
    vi.mocked(api.getTodos).mockRejectedValue(new Error('todo unavailable'))

    const { result } = renderHook(() => useTodos(), { wrapper })

    await waitFor(() => expect(result.current.error).toBe('todo unavailable'))
    expect(result.current.todos).toEqual([staleTodo])
  })

  it('exposes a pipeline refresh error while retaining stale stages', async () => {
    const staleStages: api.PipelineStageSummary[] = [{ num: 1, name: 'Lead', color: '#0078d4', count: 0, items: [] }]
    queryClient.setQueryData(['opportunities', 'summary'], staleStages)
    vi.mocked(api.getPipelineSummary).mockRejectedValue(new Error('pipeline unavailable'))

    const { result } = renderHook(() => usePipeline(), { wrapper })

    await waitFor(() => expect(result.current.error).toBe('pipeline unavailable'))
    expect(result.current.stages).toEqual(staleStages)
  })

  it('invalidates customer and opportunity state when the pipeline reloads', async () => {
    vi.mocked(api.getPipelineSummary).mockResolvedValue({ data: [] })
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    const { result } = renderHook(() => usePipeline(), { wrapper })
    await waitFor(() => expect(result.current.loading).toBe(false))

    await result.current.reload()

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['opportunities'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['customers'] })
  })

  it('invalidates opportunity detail, activity, and board queries after an opportunity mutation', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    await invalidateOpportunityQueries(queryClient, 42)

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['opportunity', 42] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['opportunity', 42, 'activities'] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['opportunities'] })
  })
})
