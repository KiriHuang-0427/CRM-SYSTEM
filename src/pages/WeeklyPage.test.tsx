import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import * as api from '@/lib/api'
import { WeeklyPage } from './WeeklyPage'

const { confirmedReadback } = vi.hoisted(() => ({ confirmedReadback: vi.fn() }))

vi.mock('@/lib/api', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    getWeeklyReports: vi.fn(),
    updateWeeklyDailyNote: vi.fn(),
    extractWeeklySuggestions: vi.fn(),
    generateWeeklyReflection: vi.fn(),
    concludeWeeklyReflection: vi.fn(),
    getConfirmedWeeklyReflection: confirmedReadback,
  }
})

const report: api.WeeklyReport = {
  id: 1,
  weekId: '2026-W29',
  label: 'Week 29',
  isCurrent: true,
  createdAt: '2026-07-13T00:00:00.000Z',
  focuses: [],
  actions: [],
  dailyNotes: [],
}

const previousReport: api.WeeklyReport = {
  ...report,
  id: 2,
  weekId: '2026-W28',
  label: 'Week 28',
  isCurrent: false,
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(res => { resolve = res })
  return { promise, resolve }
}

async function renderLoadedWeeklyPage() {
  vi.mocked(api.getWeeklyReports).mockResolvedValue({ data: [report] })
  const view = render(<WeeklyPage />)
  await act(async () => { await Promise.resolve(); await Promise.resolve() })
  const textarea = view.container.querySelector('textarea')
  expect(textarea).not.toBeNull()
  return { ...view, textarea: textarea as HTMLTextAreaElement }
}

describe('WeeklyPage daily-note scheduling', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    confirmedReadback.mockResolvedValue({ data: null })
    vi.mocked(api.updateWeeklyDailyNote).mockResolvedValue({ data: { id: 1, dayKey: 'mon', content: 'latest' } })
    vi.mocked(api.extractWeeklySuggestions).mockResolvedValue({ data: { focuses: [], actions: [] }, success: true })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('replaces pending save and extraction timers across rerenders', async () => {
    const { textarea } = await renderLoadedWeeklyPage()

    fireEvent.change(textarea, { target: { value: 'first daily note' } })
    act(() => { vi.advanceTimersByTime(400) })
    fireEvent.change(textarea, { target: { value: 'latest daily note' } })
    await act(async () => { vi.advanceTimersByTime(2500) })

    expect(api.updateWeeklyDailyNote).toHaveBeenCalledTimes(1)
    expect(api.updateWeeklyDailyNote).toHaveBeenCalledWith('2026-W29', 'mon', 'latest daily note', expect.any(AbortSignal))
    expect(api.extractWeeklySuggestions).toHaveBeenCalledTimes(1)
    expect(api.extractWeeklySuggestions).toHaveBeenCalledWith('2026-W29', 'mon', 'latest daily note', expect.any(AbortSignal))
  })

  it('cancels an older extraction and ignores its late result', async () => {
    const first = deferred<{ success: boolean; data: { focuses: string[]; actions: string[] } }>()
    const second = deferred<{ success: boolean; data: { focuses: string[]; actions: string[] } }>()
    vi.mocked(api.extractWeeklySuggestions)
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const { textarea } = await renderLoadedWeeklyPage()

    fireEvent.change(textarea, { target: { value: 'first daily note' } })
    await act(async () => { vi.advanceTimersByTime(2500) })
    const firstSignal = ((api.extractWeeklySuggestions as unknown as Mock).mock.calls[0][3]) as AbortSignal

    fireEvent.change(textarea, { target: { value: 'latest daily note' } })
    expect(firstSignal.aborted).toBe(true)
    await act(async () => { vi.advanceTimersByTime(2500) })
    await act(async () => { second.resolve({ success: true, data: { focuses: ['latest suggestion'], actions: [] } }) })
    await act(async () => { first.resolve({ success: true, data: { focuses: ['stale suggestion'], actions: [] } }) })

    expect(screen.getByText('latest suggestion')).toBeInTheDocument()
    expect(screen.queryByText('stale suggestion')).not.toBeInTheDocument()
  })

  it('serializes in-flight saves so the latest note is written last', async () => {
    const firstSave = deferred<Awaited<ReturnType<typeof api.updateWeeklyDailyNote>>>()
    vi.mocked(api.updateWeeklyDailyNote)
      .mockReturnValueOnce(firstSave.promise)
      .mockResolvedValueOnce({ data: { id: 1, dayKey: 'mon', content: 'latest daily note' } })
    const { textarea } = await renderLoadedWeeklyPage()

    fireEvent.change(textarea, { target: { value: 'first daily note' } })
    await act(async () => { vi.advanceTimersByTime(800) })
    fireEvent.change(textarea, { target: { value: 'latest daily note' } })
    await act(async () => { vi.advanceTimersByTime(800) })

    expect(api.updateWeeklyDailyNote).toHaveBeenCalledTimes(1)

    await act(async () => {
      firstSave.resolve({ data: { id: 1, dayKey: 'mon', content: 'first daily note' } })
      await Promise.resolve()
    })
    expect(api.updateWeeklyDailyNote).toHaveBeenCalledTimes(2)
    expect(api.updateWeeklyDailyNote).toHaveBeenLastCalledWith(
      '2026-W29',
      'mon',
      'latest daily note',
      expect.any(AbortSignal),
    )
  })

  it('clears pending work when unmounted', async () => {
    const { textarea, unmount } = await renderLoadedWeeklyPage()
    fireEvent.change(textarea, { target: { value: 'pending daily note' } })

    unmount()
    await act(async () => { vi.runAllTimers() })

    expect(api.updateWeeklyDailyNote).not.toHaveBeenCalled()
    expect(api.extractWeeklySuggestions).not.toHaveBeenCalled()
  })

})

describe('WeeklyPage load errors', () => {
  it('shows a retryable load error instead of an empty report list', async () => {
    vi.mocked(api.getWeeklyReports).mockRejectedValueOnce(new Error('weekly unavailable'))
    render(<WeeklyPage />)

    expect(await screen.findByText(/weekly unavailable/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /retry/i }))
    expect(api.getWeeklyReports).toHaveBeenCalledTimes(2)
  })
})

describe('WeeklyPage reflection flow', () => {
  beforeEach(() => {
    vi.mocked(api.generateWeeklyReflection)
      .mockResolvedValueOnce({ success: true, data: { question: '先选一个客户。', userTurns: 0, shouldConverge: false, phase: 'divergent_scan' } } as never)
      .mockResolvedValueOnce({ success: true, data: { question: '依据是什么？', userTurns: 1, shouldConverge: false, phase: 'focused_deepening' } } as never)
      .mockResolvedValueOnce({ success: true, data: { question: '下周如何衡量？', userTurns: 2, shouldConverge: true, phase: 'convergent_action' } } as never)
    vi.mocked(api.concludeWeeklyReflection).mockResolvedValue({
      success: true,
      data: { draftId: 1, status: 'pending', memoryWriteRequiredConfirmation: true, salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], salesWritten: [], growthWritten: [], writeSteps: [], newCustomers: [], fullReportText: '本周重点与结果\n完整报告内容' },
    } as never)
  })

  it('shows phase transitions and the complete report preview', async () => {
    await renderLoadedWeeklyPage()
    fireEvent.click(screen.getByRole('button', { name: /AI 反思对话/ }))
    expect(await screen.findByText('发散扫描')).toBeInTheDocument()

    const input = screen.getByPlaceholderText('写下你的思考...')
    fireEvent.change(input, { target: { value: '我先谈A客户' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(await screen.findByText('重点深挖')).toBeInTheDocument()

    fireEvent.change(input, { target: { value: '采购窗口决定节奏' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(await screen.findByText('收敛行动')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '结束反思' }))
    expect(await screen.findByText('完整周报')).toBeInTheDocument()
    expect(screen.getByText(/完整报告内容/)).toBeInTheDocument()
  })

  it('restores the confirmed full report after remount', async () => {
    confirmedReadback.mockResolvedValue({ data: { draftId: 1, status: 'confirmed', memoryWriteRequiredConfirmation: false, salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], salesWritten: [], growthWritten: [], writeSteps: [], newCustomers: [], fullReportText: '本周重点与结果\n已确认完整报告' } })
    const view = await renderLoadedWeeklyPage()
    expect(await screen.findByText(/已确认完整报告/)).toBeInTheDocument()
    expect(confirmedReadback).toHaveBeenCalledWith('2026-W29')
    view.unmount()
  })

  it('does not call the reflection API for an empty answer', async () => {
    await renderLoadedWeeklyPage()
    fireEvent.click(screen.getByRole('button', { name: /AI 反思对话/ }))
    await screen.findByText('发散扫描')
    const callsBefore = vi.mocked(api.generateWeeklyReflection).mock.calls.length
    const input = screen.getByPlaceholderText('写下你的思考...')
    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(vi.mocked(api.generateWeeklyReflection)).toHaveBeenCalledTimes(callsBefore)
  })

  it('keeps the drafted reflection answer when generation fails', async () => {
    vi.mocked(api.generateWeeklyReflection).mockReset()
    vi.mocked(api.generateWeeklyReflection)
      .mockResolvedValueOnce({ success: true, data: { question: '先选一个客户。', userTurns: 0, shouldConverge: false, phase: 'divergent_scan' } } as never)
      .mockRejectedValueOnce(new Error('AI 暂时不可用'))

    await renderLoadedWeeklyPage()
    fireEvent.click(screen.getByRole('button', { name: /AI 反思对话/ }))
    await screen.findByText('发散扫描')
    const input = screen.getByPlaceholderText('写下你的思考...')
    fireEvent.change(input, { target: { value: '验收测试-失败前的草稿' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(await screen.findByText(/AI 暂时不可用/)).toBeInTheDocument()
    expect(screen.getByPlaceholderText('写下你的思考...')).toHaveValue('验收测试-失败前的草稿')
  })

  it('fetches confirmed reflection readback when opening a different week', async () => {
    vi.mocked(api.getWeeklyReports).mockResolvedValue({ data: [report, previousReport] })
    confirmedReadback.mockImplementation(async (weekId: string) => ({
      data: weekId === '2026-W28'
        ? { draftId: 2, status: 'confirmed', memoryWriteRequiredConfirmation: false, salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], salesWritten: [], growthWritten: [], writeSteps: [], newCustomers: [], fullReportText: '本周重点与结果\n验收测试-上一周已确认周报' }
        : null,
    }))

    render(<WeeklyPage />)
    await screen.findByText('Week 28')
    fireEvent.click(screen.getByText('Week 28'))

    expect(await screen.findByText(/验收测试-上一周已确认周报/)).toBeInTheDocument()
    expect(confirmedReadback).toHaveBeenCalledWith('2026-W28')
  })

  it('clears stale confirmed reflection state when the opened week has no readback', async () => {
    vi.mocked(api.getWeeklyReports).mockResolvedValue({ data: [report, previousReport] })
    vi.mocked(api.generateWeeklyReflection).mockReset()
    vi.mocked(api.generateWeeklyReflection)
      .mockResolvedValueOnce({ success: true, data: { question: 'QUESTION_FOR_PREVIOUS_WEEK', userTurns: 0, shouldConverge: false, phase: 'divergent_scan' } } as never)
      .mockResolvedValueOnce({ success: true, data: { question: 'FOLLOWUP_FOR_PREVIOUS_WEEK', userTurns: 1, shouldConverge: false, phase: 'focused_deepening' } } as never)
    confirmedReadback.mockImplementation(async (weekId: string) => ({
      data: weekId === '2026-W29'
        ? { draftId: 1, status: 'confirmed', memoryWriteRequiredConfirmation: false, salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], salesWritten: [], growthWritten: [], writeSteps: [], newCustomers: [], fullReportText: 'CURRENT_CONFIRMED_REPORT' }
        : null,
    }))

    render(<WeeklyPage />)
    expect(await screen.findByText('CURRENT_CONFIRMED_REPORT')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Week 28'))
    await waitFor(() => expect(confirmedReadback).toHaveBeenCalledWith('2026-W28'))

    expect(screen.queryByText('CURRENT_CONFIRMED_REPORT')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /AI/ }))
    expect(await screen.findByText('QUESTION_FOR_PREVIOUS_WEEK')).toBeInTheDocument()
    const input = screen.getByPlaceholderText('写下你的思考...')
    fireEvent.change(input, { target: { value: 'sandbox previous week answer' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => expect(api.generateWeeklyReflection).toHaveBeenLastCalledWith(
      '2026-W28',
      expect.arrayContaining([{ role: 'user', content: 'sandbox previous week answer' }]),
    ))
  })

  it('ignores a late current-week readback after switching to an unconfirmed week', async () => {
    vi.mocked(api.getWeeklyReports).mockResolvedValue({ data: [report, previousReport] })
    vi.mocked(api.generateWeeklyReflection).mockReset()
    vi.mocked(api.generateWeeklyReflection).mockResolvedValue({ success: true, data: { question: 'QUESTION_AFTER_RACE', userTurns: 0, shouldConverge: false, phase: 'divergent_scan' } } as never)
    const currentReadback = deferred<{ data: api.WeeklyReflectionResult | null }>()
    confirmedReadback.mockImplementation((weekId: string) => {
      if (weekId === '2026-W29') return currentReadback.promise
      return Promise.resolve({ data: null })
    })

    render(<WeeklyPage />)
    await screen.findByText('Week 28')
    fireEvent.click(screen.getByText('Week 28'))
    await waitFor(() => expect(confirmedReadback).toHaveBeenCalledWith('2026-W28'))

    await act(async () => {
      currentReadback.resolve({
        data: { draftId: 1, status: 'confirmed', memoryWriteRequiredConfirmation: false, salesEntries: [], insights: [], feeling: '', summary: '', nextWeekSuggestions: [], salesWritten: [], growthWritten: [], writeSteps: [], newCustomers: [], fullReportText: 'LATE_CURRENT_CONFIRMED_REPORT' },
      })
    })

    expect(screen.queryByText('LATE_CURRENT_CONFIRMED_REPORT')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /AI/ }))
    expect(await screen.findByText('QUESTION_AFTER_RACE')).toBeInTheDocument()
    expect(api.generateWeeklyReflection).toHaveBeenLastCalledWith('2026-W28', [])
  })
})
