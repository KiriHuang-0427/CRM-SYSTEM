import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import { AIHubPage } from './AIHubPage'

vi.mock('@/lib/api', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    getContextPools: vi.fn(),
    getContextTypes: vi.fn(),
    getAIConfig: vi.fn(),
    getMemoryAudit: vi.fn(),
  }
})

describe('AIHubPage load errors', () => {
  beforeEach(() => {
    vi.mocked(api.getContextTypes).mockResolvedValue({ data: { domains: {}, types: [] } })
    vi.mocked(api.getAIConfig).mockRejectedValue(new Error('not configured'))
    vi.mocked(api.getMemoryAudit).mockResolvedValue({
      data: {
        totalMemories: 0,
        unlinkedCustomerMemories: 0,
        lowConfidence: 0,
        invalidTypes: 0,
        pendingReview: 0,
        missingSourceEvidence: 0,
        corrected: 0,
      },
    } as never)
  })

  it('shows a retryable error when operational data cannot load', async () => {
    vi.mocked(api.getContextPools).mockRejectedValue(new Error('hub unavailable'))
    render(<AIHubPage />)

    expect(await screen.findByText(/hub unavailable/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /retry/i }))
    expect(api.getContextPools).toHaveBeenCalledTimes(2)
  })
})
