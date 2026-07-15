import type { PropsWithChildren } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/App'
import * as api from '@/lib/api'
import { TAB_PATHS, tabFromPath } from './appRoutes'

vi.mock('@/lib/api', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    getCustomers: vi.fn(),
    getTodos: vi.fn(),
    getPipelineSummary: vi.fn(),
    getOpportunity: vi.fn(),
    getOpportunityActivities: vi.fn(),
  }
})

const opportunity: api.PipelineItem = {
  id: 42,
  name: '验收测试-独立商机',
  customerId: 'customer-1',
  customerName: '验收客户',
  pipeStage: 1,
}

function renderAppAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
      </QueryClientProvider>
    )
  }

  return render(<App />, { wrapper: Wrapper })
}

describe('App routes', () => {
  beforeEach(() => {
    vi.mocked(api.getCustomers).mockResolvedValue({ data: [] })
    vi.mocked(api.getTodos).mockResolvedValue({ data: [] })
    vi.mocked(api.getPipelineSummary).mockResolvedValue({ data: [] })
    vi.mocked(api.getOpportunityActivities).mockResolvedValue({ data: [] })
  })

  it('maps opportunity detail URLs to the pipeline tab', () => {
    expect(TAB_PATHS.pipeline).toBe('/opportunities')
    expect(tabFromPath('/opportunities/42')).toBe('pipeline')
  })

  it('renders an opportunity as an independent page and returns to the board', async () => {
    vi.mocked(api.getOpportunity).mockResolvedValue({ data: opportunity })
    renderAppAt('/opportunities/42')

    expect(await screen.findByRole('heading', { name: '验收测试-独立商机' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回商机看板' })).toHaveAttribute('href', '/opportunities')

    fireEvent.click(screen.getByRole('link', { name: '返回商机看板' }))

    expect(await screen.findByRole('heading', { name: '商机推进' })).toBeInTheDocument()
  })

  it('shows an invalid opportunity without opening a dialog portal', async () => {
    vi.mocked(api.getOpportunity).mockRejectedValue(new Error('商机不存在或已归档'))
    renderAppAt('/opportunities/404')

    expect(await screen.findByText('商机不存在或已归档')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
