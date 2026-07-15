import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Trash2, X } from 'lucide-react'
import * as api from '@/lib/api'
import type { Customer, NoteCategory } from '@/lib/api'
import { Button } from '@/components/ui/button'

const NOTE_CATEGORIES: { value: NoteCategory; label: string }[] = [
  { value: 'customer_followup', label: '客户跟进' },
  { value: 'internal', label: '内部事务' },
  { value: 'personal_review', label: '个人复盘' },
]

const NOTE_CATEGORY_LABELS: Record<NoteCategory, string> = Object.fromEntries(
  NOTE_CATEGORIES.map(({ value, label }) => [value, label]),
) as Record<NoteCategory, string>

type QoderProps = {
  className?: string
  style?: CSSProperties
  'data-qoder-id'?: string
  'data-qoder-source'?: string
}

/* ════════════════════ QUICK NOTE MODAL ════════════════════ */
export function QuickNoteModal({ customers, onClose, ...qoderProps }: { customers: Customer[]; onClose: () => void } & QoderProps) {
  const [custId, setCustId] = useState('')
  const [note, setNote] = useState('')
  const [category, setCategory] = useState<NoteCategory>('customer_followup')
  const [saving, setSaving] = useState(false)
  const [recentNotes, setRecentNotes] = useState<api.Note[]>([])
  const [notesLoading, setNotesLoading] = useState(true)
  const [linkingNoteId, setLinkingNoteId] = useState<number | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const categoryButtonRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = dialogRef.current
    const focusableSelector = 'button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    dialog?.querySelector<HTMLElement>(focusableSelector)?.focus()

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
      previousFocus?.focus()
    }
  }, [onClose])

  // Load recent notes on mount
  useEffect(() => {
    api.getNotes().then(res => {
      setRecentNotes(res.data)
    }).catch(() => { /* ignore */ })
    .finally(() => setNotesLoading(false))
  }, [])

  const handleSave = async () => {
    if (!note.trim()) return
    setSaving(true)
    try {
      const res = await api.createNote({ customerId: custId || undefined, content: note.trim(), category })
      setNote('')
      setCategory('customer_followup')
      // Prepend new note to history
      setRecentNotes(prev => [{
        ...res.data,
        customerName: res.data.customerName ?? customers.find(c => c.id === custId)?.name ?? null,
      }, ...prev])
    } catch (err) {
      console.error('Failed to save note:', err)
    } finally {
      setSaving(false)
    }
  }

  const moveCategoryFocus = (nextIndex: number) => {
    const option = NOTE_CATEGORIES[nextIndex]
    if (!option) return
    setCategory(option.value)
    categoryButtonRefs.current[nextIndex]?.focus()
  }

  const handleCategoryKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    const lastIndex = NOTE_CATEGORIES.length - 1
    let nextIndex: number | null = null

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = index === lastIndex ? 0 : index + 1
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = index === 0 ? lastIndex : index - 1
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = lastIndex
    }

    if (nextIndex !== null) {
      event.preventDefault()
      moveCategoryFocus(nextIndex)
    }
  }

  const handleLinkNote = async (noteId: number, customerId: string) => {
    if (!customerId || linkingNoteId !== null) return
    setLinkingNoteId(noteId)
    try {
      const res = await api.linkNoteToCustomer(noteId, customerId)
      setRecentNotes(prev => prev.map(item => item.id === noteId ? res.data : item))
    } catch (err) {
      console.error('Failed to link note:', err)
    } finally {
      setLinkingNoteId(null)
    }
  }

  const handleDeleteNote = async (id: number) => {
    try {
      await api.deleteNote(id)
      setRecentNotes(prev => prev.filter(n => n.id !== id))
    } catch (err) { console.error('Failed to delete note:', err) }
  }

  return (
    <div className={["modal-overlay", qoderProps.className].filter(Boolean).join(" ")} onClick={e => { if (e.target === e.currentTarget) onClose() }} style={qoderProps.style} data-qoder-id={qoderProps["data-qoder-id"]} data-qoder-source={qoderProps["data-qoder-source"]}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="quick-note-title" tabIndex={-1} className="modal-panel" style={{ maxWidth: 520 }} data-qoder-id="qel-modal-panel-d10d055e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-panel-d10d055e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;modal-panel&quot;,&quot;loc&quot;:{&quot;line&quot;:1051,&quot;column&quot;:7}}">
        <div className="modal-header" data-qoder-id="qel-modal-header-2b935a40" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-header-2b935a40&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;modal-header&quot;,&quot;loc&quot;:{&quot;line&quot;:1052,&quot;column&quot;:9}}">
          <h2 id="quick-note-title" className="modal-title" data-qoder-id="qel-modal-title-58c3f85f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-title-58c3f85f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;modal-title&quot;,&quot;loc&quot;:{&quot;line&quot;:1053,&quot;column&quot;:11}}">速记</h2>
          <Button variant="ghost" size="icon" aria-label="关闭速记" title="关闭速记" onClick={onClose} data-qoder-id="qel-button-ad688a0f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-ad688a0f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1054,&quot;column&quot;:11}}"><X size={18}  data-qoder-id="qel-x-498164a0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-x-498164a0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;x&quot;,&quot;loc&quot;:{&quot;line&quot;:1054,&quot;column&quot;:65}}"/></Button>
        </div>
        {/* Write area */}
        <div style={{ marginBottom: 12 }} data-qoder-id="qel-div-1c3bad0f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1c3bad0f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1922,&quot;column&quot;:9}}">
          <div role="radiogroup" aria-label="速记分类" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 10 }}>
            {NOTE_CATEGORIES.map((option, index) => {
              const selected = category === option.value
              return (
                <button
                  key={option.value}
                  ref={(element) => {
                    categoryButtonRefs.current[index] = element
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setCategory(option.value)}
                  onKeyDown={(event) => handleCategoryKeyDown(event, index)}
                  style={{ minHeight: 34, padding: '6px 8px', fontSize: 13, color: selected ? 'white' : 'var(--fg-secondary)', background: selected ? 'var(--accent)' : 'var(--bg-input)', border: `1px solid ${selected ? 'var(--accent)' : 'var(--border)'}`, borderRadius: 'var(--radius-sm)', cursor: 'pointer' }}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
          <select value={custId} onChange={e => setCustId(e.target.value)}
            style={{ width: '100%', padding: '10px 14px', fontSize: 14, fontFamily: 'var(--font-sans)', color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', outline: 'none' }} data-qoder-id="qel-select-a4633af8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-select-a4633af8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;select&quot;,&quot;loc&quot;:{&quot;line&quot;:1923,&quot;column&quot;:11}}">
            <option value="" data-qoder-id="qel-option-10eb0a77" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-10eb0a77&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1925,&quot;column&quot;:13}}">暂不关联客户</option>
            {customers.filter(c => !c.isGroup).map(c => (
              <option key={c.id} value={c.id} data-qoder-id="qel-option-0feb08e4" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-0feb08e4&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1927,&quot;column&quot;:15}}">{c.name}</option>
            ))}
          </select>
        </div>
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="记录沟通内容..."
          style={{ width: '100%', minHeight: 100, padding: '12px 14px', fontSize: 14, fontFamily: 'var(--font-sans)', color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', resize: 'vertical', outline: 'none', marginBottom: 12 }}
         data-qoder-id="qel-textarea-8344b4f7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-textarea-8344b4f7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;textarea&quot;,&quot;loc&quot;:{&quot;line&quot;:1931,&quot;column&quot;:9}}"/>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 20 }} data-qoder-id="qel-div-1f3bb1c8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1f3bb1c8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1937,&quot;column&quot;:9}}">
          <Button variant="default" onClick={handleSave} disabled={saving || !note.trim()} data-qoder-id="qel-button-2dae5c64" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-2dae5c64&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1938,&quot;column&quot;:11}}">
            {saving ? '保存中...' : '保存'}
          </Button>
        </div>
        {/* Recent notes history */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }} data-qoder-id="qel-div-1f3df05f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1f3df05f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1943,&quot;column&quot;:9}}">
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-secondary)', marginBottom: 8 }} data-qoder-id="qel-div-203df1f2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-203df1f2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1944,&quot;column&quot;:11}}">最近笔记</div>
          {notesLoading ? (
            <div style={{ padding: 12, color: 'var(--fg-muted)', fontSize: 12 }} data-qoder-id="qel-div-213df385" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-213df385&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1946,&quot;column&quot;:13}}">加载中...</div>
          ) : recentNotes.length === 0 ? (
            <div style={{ padding: 12, color: 'var(--fg-muted)', fontSize: 12 }} data-qoder-id="qel-div-1a3de880" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1a3de880&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1948,&quot;column&quot;:13}}">暂无笔记</div>
          ) : (
            <div style={{ maxHeight: 240, overflowY: 'auto' }} data-qoder-id="qel-div-1b3dea13" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1b3dea13&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1950,&quot;column&quot;:13}}">
              {recentNotes.map(n => (
                <div key={n.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)', display: 'flex', gap: 8 }} data-qoder-id="qel-div-1c3deba6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1c3deba6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1952,&quot;column&quot;:17}}">
                  <div style={{ flex: 1, minWidth: 0 }} data-qoder-id="qel-div-1d3ded39" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1d3ded39&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1953,&quot;column&quot;:19}}">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }} data-qoder-id="qel-div-263dfb64" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-263dfb64&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1954,&quot;column&quot;:21}}">
                      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }} data-qoder-id="qel-span-de325253" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-de325253&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1955,&quot;column&quot;:23}}">{n.customerName || '未关联客户'}</span>
                      <span style={{ fontSize: 11, color: 'var(--fg-secondary)' }}>{NOTE_CATEGORY_LABELS[n.category]}</span>
                      <span style={{ fontSize: 11, color: 'var(--fg-muted)' }} data-qoder-id="qel-span-6b356ee1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-6b356ee1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1956,&quot;column&quot;:23}}">{n.createdAt?.slice(0, 16).replace('T', ' ')}</span>
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--fg)', lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }} data-qoder-id="qel-div-a340fec2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a340fec2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1958,&quot;column&quot;:21}}">{n.content}</div>
                    {!n.customerId && (
                      <select
                        aria-label={`关联速记 ${n.id} 到客户`}
                        value=""
                        disabled={linkingNoteId !== null}
                        onChange={event => handleLinkNote(n.id, event.target.value)}
                        style={{ marginTop: 6, width: '100%', padding: '6px 8px', fontSize: 12, color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)' }}
                      >
                        <option value="">补关联客户...</option>
                        {customers.filter(customer => !customer.isGroup).map(customer => (
                          <option key={customer.id} value={customer.id}>{customer.name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <button onClick={() => handleDeleteNote(n.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-muted)', padding: 2, flexShrink: 0, alignSelf: 'flex-start' }} title="删除" data-qoder-id="qel-button-404649e7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-404649e7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1960,&quot;column&quot;:19}}">
                    <Trash2 size={12}  data-qoder-id="qel-trash2-d31c447c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-trash2-d31c447c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;trash2&quot;,&quot;loc&quot;:{&quot;line&quot;:1961,&quot;column&quot;:21}}"/>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
