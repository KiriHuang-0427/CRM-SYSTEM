import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import * as api from '@/lib/api'
import { WeeklyPage } from './WeeklyPage'

vi.mock('@/lib/api', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    getWeeklyReports: vi.fn(),
    updateWeeklyDailyNote: vi.fn(),
    extractWeeklySuggestions: vi.fn(),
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

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(res => { resolve = res })
  return { promise, resolve }
}

async function renderLoadedWeeklyPage() {
  vi.mocked(api.getWeeklyReports).mockResolvedValue({ data: [report] })
  const view = render(<WeeklyPage />)
  await act(async () => { await Promise.resolve() })
  const textarea = view.container.querySelector('textarea')
  expect(textarea).not.toBeNull()
  return { ...view, textarea: textarea as HTMLTextAreaElement }
}

describe('WeeklyPage daily-note scheduling', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(api.updateWeeklyDailyNote).mockResolvedValue({ data: { id: 1, dayKey: 'mon', content: 'latest' } })
    vi.mocked(api.extractWeeklySuggestions).mockResolvedValue({ data: { focuses: [], actions: [] }, success: true })
  })

  afterEach(() => {
    vi.useRealTimers()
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
