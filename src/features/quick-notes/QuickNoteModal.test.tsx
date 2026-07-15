import { useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import { QuickNoteModal } from './QuickNoteModal'

vi.mock('@/lib/api', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/api')>()
  return {
    ...actual,
    getNotes: vi.fn(),
    createNote: vi.fn(),
    linkNoteToCustomer: vi.fn(),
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

  it('defaults to customer follow-up and submits the selected quick note category', async () => {
    vi.mocked(api.createNote).mockResolvedValue({
      data: {
        id: 101,
        customerId: null,
        customerName: null,
        content: '验收测试-内部速记',
        category: 'internal',
        createdAt: '2026-07-15T10:00:00.000Z',
      },
    })

    render(<QuickNoteModal customers={[]} onClose={() => undefined} />)
    expect(screen.getByRole('radio', { name: '客户跟进' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('radio', { name: '内部事务' }))
    fireEvent.change(screen.getByPlaceholderText('记录沟通内容...'), {
      target: { value: '验收测试-内部速记' },
    })

    const saveButton = screen.getByRole('button', { name: '保存' })
    expect(saveButton).toBeEnabled()
    fireEvent.click(saveButton)

    expect(api.createNote).toHaveBeenCalledWith({
      customerId: undefined,
      content: '验收测试-内部速记',
      category: 'internal',
    })
  })

  it('supports arrow-key navigation across quick note categories', async () => {
    render(<QuickNoteModal customers={[]} onClose={() => undefined} />)

    const customerFollowup = screen.getByRole('radio', { name: '客户跟进' })
    const internal = screen.getByRole('radio', { name: '内部事务' })
    const personalReview = screen.getByRole('radio', { name: '个人复盘' })

    customerFollowup.focus()
    fireEvent.keyDown(customerFollowup, { key: 'ArrowRight' })

    expect(internal).toHaveFocus()
    expect(internal).toHaveAttribute('aria-checked', 'true')

    fireEvent.keyDown(internal, { key: 'End' })

    expect(personalReview).toHaveFocus()
    expect(personalReview).toHaveAttribute('aria-checked', 'true')
  })

  it('links an existing unlinked quick note to a customer', async () => {
    const linkApi = api as typeof api & {
      linkNoteToCustomer: ReturnType<typeof vi.fn>
    }
    vi.mocked(api.getNotes).mockResolvedValue({
      data: [{
        id: 7,
        customerId: null,
        customerName: null,
        content: '验收测试-待补关联',
        category: 'customer_followup',
        createdAt: '2026-07-15T10:00:00.000Z',
      }],
    })
    linkApi.linkNoteToCustomer.mockResolvedValue({
      data: {
        id: 7,
        customerId: 'cust-link',
        customerName: '验收测试-补关联客户',
        content: '验收测试-待补关联',
        category: 'customer_followup',
        createdAt: '2026-07-15T10:00:00.000Z',
      },
    })

    render(<QuickNoteModal customers={[customer]} onClose={() => undefined} />)
    const selector = await screen.findByRole('combobox', { name: '关联速记 7 到客户' })
    fireEvent.change(selector, { target: { value: customer.id } })

    await waitFor(() => {
      expect(linkApi.linkNoteToCustomer).toHaveBeenCalledWith(7, customer.id)
      expect(screen.queryByRole('combobox', { name: '关联速记 7 到客户' })).not.toBeInTheDocument()
    })
  })
})

const customer: api.Customer = {
  id: 'cust-link',
  name: '验收测试-补关联客户',
  color: 'gray',
  industry: 'acceptance',
  revenue: '0',
  salesData: {},
  keyPersons: [],
  pipeline: [],
  nextActions: [],
}
