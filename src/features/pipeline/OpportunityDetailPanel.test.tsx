import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import type { PipelineItem } from '@/lib/api'
import { OpportunityDetailContent } from './OpportunityDetailPanel'

vi.mock('@/lib/api', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/api')>(),
  updatePipelineStage: vi.fn(),
  updatePipelineItem: vi.fn(),
}))

const opportunity: PipelineItem = {
  id: 41,
  customerId: 'customer-41',
  customerName: '验收测试-商机客户',
  name: '验收测试-商机',
  stage: '报价',
  amount: '1000',
  pipeStage: 2,
  note: '',
  expectedCloseDate: '2026-08-31',
  statusDescription: '',
  probability: 40,
  nextAction: '验收测试-下一步',
  blocker: '',
  lost: false,
  won: false,
  isArchived: false,
}

function renderContent() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <OpportunityDetailContent
        opportunityId={41}
        opportunity={opportunity}
        activities={[]}
        activitiesLoading={false}
        activitiesError={null}
        onReloadActivities={vi.fn()}
      />
    </QueryClientProvider>,
  )
}

describe('OpportunityDetailContent form persistence', () => {
  beforeEach(() => {
    vi.mocked(api.updatePipelineStage).mockResolvedValue({
      data: { ...opportunity, pipeStage: 3 },
    } as never)
    vi.mocked(api.updatePipelineItem).mockResolvedValue({ data: opportunity } as never)
  })

  it('keeps dirty fields when the stage mutation completes', async () => {
    renderContent()

    fireEvent.change(screen.getByLabelText('商机名称'), { target: { value: '验收测试-未保存名称' } })
    fireEvent.change(screen.getByLabelText('金额'), { target: { value: '2300' } })
    fireEvent.change(screen.getByLabelText('预计关闭'), { target: { value: '2026-09-15' } })
    fireEvent.change(screen.getByLabelText('推进阶段'), { target: { value: '3' } })

    await waitFor(() => expect(api.updatePipelineStage).toHaveBeenCalledWith(41, 3))
    expect(screen.getByLabelText('商机名称')).toHaveValue('验收测试-未保存名称')
    expect(screen.getByLabelText('金额')).toHaveValue('2300')
    expect(screen.getByLabelText('预计关闭')).toHaveValue('2026-09-15')
    expect(screen.getByLabelText('推进阶段')).toHaveValue('3')
  })

  it('does not send an empty opportunity name', async () => {
    renderContent()

    fireEvent.change(screen.getByLabelText('商机名称'), { target: { value: '   ' } })
    expect(screen.getByRole('button', { name: /保存商机/ })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /保存商机/ }))

    await waitFor(() => expect(api.updatePipelineItem).not.toHaveBeenCalled())
  })
})
