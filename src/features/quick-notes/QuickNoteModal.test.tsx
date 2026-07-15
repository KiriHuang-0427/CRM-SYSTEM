import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import { QuickNoteModal } from './QuickNoteModal'

vi.mock('@/lib/api', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    getNotes: vi.fn(),
  }
})

function QuickNoteHarness() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button onClick={() => setOpen(true)}>打开速记</button>
      {open && <QuickNoteModal customers={[]} onClose={() => setOpen(false)} />}
    </>
  )
}

describe('QuickNoteModal accessibility', () => {
  beforeEach(() => {
    vi.mocked(api.getNotes).mockResolvedValue({ data: [] })
  })

  it('exposes dialog semantics and restores focus after Escape', async () => {
    render(<QuickNoteHarness />)
    const trigger = screen.getByRole('button', { name: '打开速记' })

    trigger.focus()
    fireEvent.click(trigger)

    const dialog = await screen.findByRole('dialog', { name: '速记' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toContainElement(document.activeElement as HTMLElement)

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(screen.queryByRole('dialog', { name: '速记' })).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })
})
