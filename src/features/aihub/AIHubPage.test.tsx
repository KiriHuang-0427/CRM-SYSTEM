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
    localStorage.clear()
    vi.mocked(api.getContextPools).mockResolvedValue({ data: [] } as never)
    vi.mocked(api.getContextTypes).mockResolvedValue({ data: { domains: {}, types: [] } })
    vi.mocked(api.getAIConfig).mockRejectedValue(new Error('not configured'))
    vi.mocked(api.getMemoryAudit).mockResolvedValue({
      data: {
        totalMemories: 0,
        domains: {},
        weekGrowth: [],
        feedback: { total: 0, accepted: 0, rejected: 0, positive: 0, negative: 0, adoptionRate: null, windowDays: 7 },
        autoVsManual: { auto: 0, manual: 0 },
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

  it('shows seven-day AI feedback quality metrics', async () => {
    vi.mocked(api.getMemoryAudit).mockResolvedValue({
      data: {
        totalMemories: 0,
        domains: {},
        weekGrowth: [],
        feedback: { total: 3, accepted: 2, rejected: 1, positive: 2, negative: 1, adoptionRate: 67, windowDays: 7 },
        autoVsManual: { auto: 0, manual: 0 },
        unlinkedCustomerMemories: 0,
        lowConfidence: 0,
        invalidTypes: 0,
        pendingReview: 0,
        missingSourceEvidence: 0,
        corrected: 0,
      },
    } as never)

    render(<AIHubPage />)

    expect(await screen.findByText('近 7 天反馈')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('采纳 2')).toBeInTheDocument()
    expect(screen.getByText('拒绝 1')).toBeInTheDocument()
    expect(screen.getByText('67%')).toBeInTheDocument()
  })

  it('shows an empty feedback metric state when adoption rate is unavailable', async () => {
    render(<AIHubPage />)

    expect(await screen.findByText('近 7 天反馈')).toBeInTheDocument()
    expect(screen.getByText('暂无数据')).toBeInTheDocument()
  })

  it('does not report zero metrics or unconfigured AI when operational data fails', async () => {
    localStorage.setItem('crm-aihub-pools', JSON.stringify({
      customer: { label: '客户域', count: 12, layer: 'L2' },
    }))
    vi.mocked(api.getContextPools).mockRejectedValue(new Error('hub unavailable'))
    vi.mocked(api.getMemoryAudit).mockRejectedValue(new Error('audit unavailable'))

    render(<AIHubPage />)

    expect(await screen.findByText(/hub unavailable/)).toBeInTheDocument()
    expect(screen.getByText('AI 状态不可用')).toBeInTheDocument()
    expect(screen.queryByText('AI 未配置')).not.toBeInTheDocument()
    expect(screen.queryByText('0')).not.toBeInTheDocument()
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })

  it('keeps successful pool data when the audit endpoint fails', async () => {
    vi.mocked(api.getContextPools).mockResolvedValue({
      data: { customer: { label: '客户域', count: 12, layer: 'L2' } },
    } as never)
    vi.mocked(api.getContextTypes).mockResolvedValue({
      data: { domains: { customer: { label: '客户域', layer: 'L2', types: [] } }, types: [] },
    })
    vi.mocked(api.getAIConfig).mockResolvedValue({
      data: { provider: 'DeepSeek', baseUrl: '', model: 'deepseek-chat', hasApiKey: false, apiKeyMasked: null, maxTokens: 4096, temperature: 0.7 },
    })
    vi.mocked(api.getMemoryAudit).mockRejectedValue(new Error('audit unavailable'))

    render(<AIHubPage />)

    expect(await screen.findByText(/audit unavailable/)).toBeInTheDocument()
    expect(screen.getByText('AI 状态不可用')).toBeInTheDocument()
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.queryByText('AI 未配置')).not.toBeInTheDocument()
  })

  it('uses compressible feedback columns for narrow viewports', async () => {
    render(<AIHubPage />)

    const feedbackTitle = await screen.findByText('近 7 天反馈')
    const feedbackGrid = feedbackTitle.parentElement?.parentElement
    expect(feedbackGrid).toHaveStyle({
      gridTemplateColumns: 'minmax(0, 1.2fr) repeat(3, minmax(0, 1fr))',
    })
    expect(feedbackGrid?.firstElementChild).toHaveStyle({ minWidth: '0' })
  })
})
