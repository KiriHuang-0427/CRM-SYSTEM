import { useEffect, useRef, useState } from 'react'
import { Archive, Check, Link2, Loader2, Pencil, X } from 'lucide-react'
import type { Customer, Memory, MemoryAuditKind, MemoryTypeDef } from '@/lib/api'
import {
  archiveMemoryWithReason,
  correctMemory,
  getCustomers,
  getMemoryAuditQueue,
  linkMemoryToCustomer,
  markMemoryUnlinkedReviewed,
} from '@/lib/api'
import { Button } from '@/components/ui/button'

const KIND_LABELS: Record<MemoryAuditKind, string> = {
  unlinked_customer: '未关联客户',
  low_confidence: '低可信记忆',
  invalid_type: '非法类型',
  pending_review: '待审核',
  missing_source: '缺来源证据',
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

export function MemoryAuditModal({ kind, memoryTypes, onClose, onChanged }: {
  kind: MemoryAuditKind
  memoryTypes: MemoryTypeDef[]
  onClose: () => void
  onChanged: () => Promise<void>
}) {
  const [items, setItems] = useState<Memory[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [linkTargets, setLinkTargets] = useState<Record<number, string>>({})
  const [correcting, setCorrecting] = useState<Memory | null>(null)
  const [correction, setCorrection] = useState({ memoryType: 'learning', title: '', content: '', reason: '' })
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = dialogRef.current
    const focusableSelector = 'button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    const focusable = dialog?.querySelectorAll<HTMLElement>(focusableSelector)
    focusable?.[0]?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab' || !dialog) return
      const elements = [...dialog.querySelectorAll<HTMLElement>(focusableSelector)]
      if (elements.length === 0) {
        event.preventDefault()
        dialog.focus()
        return
      }
      const first = elements[0]
      const last = elements[elements.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      if (previousFocus) previousFocus.focus()
    }
  }, [onClose])

  useEffect(() => {
    let cancelled = false

    async function loadInitialData() {
      try {
        const [queue, customerResult] = await Promise.all([
          getMemoryAuditQueue(kind, { limit: 50 }),
          getCustomers(),
        ])
        if (cancelled) return
        setItems(queue.data)
        setCustomers(customerResult.data.filter(customer => !customer.isGroup))
      } catch (loadError) {
        if (!cancelled) setError(getErrorMessage(loadError))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadInitialData()
    return () => { cancelled = true }
  }, [kind])

  async function completeAction(id: number, action: () => Promise<unknown>) {
    setBusyId(id)
    setError(null)
    try {
      await action()
      setItems(current => current.filter(item => item.id !== id))
      await onChanged()
    } catch (actionError) {
      setError(getErrorMessage(actionError))
    } finally {
      setBusyId(null)
    }
  }

  function startCorrection(memory: Memory) {
    const validType = memoryTypes.some(type => type.value === memory.memoryType) ? memory.memoryType : 'learning'
    setCorrecting(memory)
    setCorrection({
      memoryType: validType,
      title: memory.title || '',
      content: memory.content || '',
      reason: '',
    })
  }

  async function submitCorrection() {
    if (!correcting || !correction.content.trim() || !correction.reason.trim()) return
    await completeAction(correcting.id, () => correctMemory(correcting.id, {
      memoryType: correction.memoryType,
      title: correction.title.trim(),
      content: correction.content.trim(),
      reason: correction.reason.trim(),
    }))
    setCorrecting(null)
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9100, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} onClick={onClose}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="memory-audit-title" tabIndex={-1} style={{ width: 'min(880px, 100%)', maxHeight: '86vh', overflow: 'hidden', display: 'flex', flexDirection: 'column', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 8 }} onClick={event => event.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
          <strong id="memory-audit-title" style={{ fontSize: 14 }}>{KIND_LABELS[kind]}</strong>
          <span style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{items.length} 条</span>
          <button aria-label="关闭" title="关闭" onClick={onClose} style={{ marginLeft: 'auto', border: 0, background: 'transparent', color: 'var(--fg-muted)', cursor: 'pointer' }}><X size={18} /></button>
        </div>

        {error && <div style={{ padding: '10px 16px', color: 'var(--status-danger)', fontSize: 12, borderBottom: '1px solid var(--border)' }}>{error}</div>}

        <div style={{ overflowY: 'auto', padding: '0 16px' }}>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 36 }}><Loader2 size={20} className="animate-spin" /></div>
          ) : items.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: 'var(--fg-muted)', fontSize: 13 }}>当前队列为空</div>
          ) : items.map(memory => (
            <div key={memory.id} style={{ padding: '14px 0', borderBottom: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, fontWeight: 600 }}>{memory.title || '(无标题)'}</span>
                <span style={{ fontSize: 10, color: 'var(--fg-muted)' }}>{memory.memoryType}</span>
                <span style={{ fontSize: 10, color: memory.confidence < 0.5 ? 'var(--status-danger)' : 'var(--fg-muted)' }}>可信度 {Math.round(memory.confidence * 100)}%</span>
                <span style={{ fontSize: 10, color: 'var(--fg-muted)' }}>{memory.customerName || '未关联客户'}</span>
                <span style={{ fontSize: 10, color: 'var(--fg-muted)' }}>{memory.sourceKind || memory.sourceTable || memory.sourceFile || '无来源'}</span>
              </div>
              <div style={{ marginTop: 6, fontSize: 12, lineHeight: 1.55, color: 'var(--fg-secondary)', whiteSpace: 'pre-wrap' }}>{memory.summary || memory.content}</div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
                {(kind === 'unlinked_customer' || kind === 'pending_review') && (
                  <>
                    <select value={linkTargets[memory.id] || ''} onChange={event => setLinkTargets(current => ({ ...current, [memory.id]: event.target.value }))} className="search-input" style={{ width: 180, minHeight: 30 }}>
                      <option value="">选择客户</option>
                      {customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
                    </select>
                    <Button size="sm" variant="outline" disabled={busyId === memory.id || !linkTargets[memory.id]} onClick={() => void completeAction(memory.id, () => linkMemoryToCustomer(memory.id, linkTargets[memory.id], 'AI 中枢人工关联'))}>
                      <Link2 size={13} />关联
                    </Button>
                    {!memory.customerId && (
                      <Button size="sm" variant="outline" disabled={busyId === memory.id} onClick={() => void completeAction(memory.id, () => markMemoryUnlinkedReviewed(memory.id, 'AI 中枢确认无需客户关联'))}>
                        <Check size={13} />无需关联
                      </Button>
                    )}
                  </>
                )}
                <Button size="sm" variant="outline" disabled={busyId === memory.id} onClick={() => startCorrection(memory)}>
                  <Pencil size={13} />纠正
                </Button>
                <Button size="sm" variant="ghost" disabled={busyId === memory.id} onClick={() => void completeAction(memory.id, () => archiveMemoryWithReason(memory.id, 'AI 中枢审核归档'))}>
                  <Archive size={13} />归档
                </Button>
              </div>
            </div>
          ))}
        </div>

        {correcting && (
          <div style={{ padding: 16, borderTop: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>纠正：{correcting.title || correcting.id}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(140px, 180px) 1fr', gap: 8 }}>
              <select value={correction.memoryType} onChange={event => setCorrection(current => ({ ...current, memoryType: event.target.value }))} className="search-input">
                {memoryTypes.map(type => <option key={type.value} value={type.value}>{type.domainLabel} / {type.label}</option>)}
              </select>
              <input value={correction.title} onChange={event => setCorrection(current => ({ ...current, title: event.target.value }))} className="search-input" placeholder="修正版标题" />
              <textarea value={correction.content} onChange={event => setCorrection(current => ({ ...current, content: event.target.value }))} className="search-input" style={{ gridColumn: '1 / -1', minHeight: 76, resize: 'vertical' }} />
              <input value={correction.reason} onChange={event => setCorrection(current => ({ ...current, reason: event.target.value }))} className="search-input" style={{ gridColumn: '1 / -1' }} placeholder="纠正原因" />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
              <Button size="sm" variant="ghost" onClick={() => setCorrecting(null)}>取消</Button>
              <Button size="sm" disabled={busyId === correcting.id || !correction.content.trim() || !correction.reason.trim()} onClick={() => void submitCorrection()}>
                {busyId === correcting.id && <Loader2 size={13} className="animate-spin" />}保存修正版
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
