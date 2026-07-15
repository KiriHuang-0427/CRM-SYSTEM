import { useEffect, useState, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  X,
  Star,
  CheckSquare,
  Calendar,
  Plus,
  Trash2,
  Edit3,
} from 'lucide-react'
import { PIPE_STAGES } from '@/lib/data'
import * as api from '@/lib/api'
import type { Customer, KeyPerson } from '@/lib/api'
import { cn, fmtK, daysSince, priorityLabel } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Section } from '@/components/common/AppStates'
import { MemoryPanel } from '@/features/customers/MemoryPanel'
/* ════════════════════ CUSTOMER DETAIL MODAL ════════════════════ */
export function CustomerDetailModal({ id, customers, onClose, onReload }: { id: string; customers: Customer[]; onClose: () => void; onReload: () => void }) {
  const c = customers.find(x => x.id === id)
  const battleRoomQuery = useQuery({
    queryKey: ['customer-battle-room', id],
    queryFn: () => api.getCustomerBattleRoom(id),
    enabled: !!c,
  })
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState('')
  const [editIndustry, setEditIndustry] = useState('')
  const [editingContactId, setEditingContactId] = useState<number | null>(null)
  const [editCName, setEditCName] = useState('')
  const [editCRole, setEditCRole] = useState('')
  const [editCPhone, setEditCPhone] = useState('')
  const [editCEmail, setEditCEmail] = useState('')
  const [addingContact, setAddingContact] = useState(false)
  const [newCName, setNewCName] = useState('')
  const [newCRole, setNewCRole] = useState('')
  const [newCPhone, setNewCPhone] = useState('')
  const [newCEmail, setNewCEmail] = useState('')

  // ─── 客户作战笔记状态 ─────────────────────
  const [noteText, setNoteText] = useState('')
  const [noteType, setNoteType] = useState<'status' | 'strategy' | 'insight'>('status')
  const [noteSaving, setNoteSaving] = useState(false)
  const [battleNotes, setBattleNotes] = useState<api.CustomerBattleNote[]>([])
  const [customerNotes, setCustomerNotes] = useState<api.Note[]>([])
  const [localAdvice, setLocalAdvice] = useState('')
  const [noteStatusMessage, setNoteStatusMessage] = useState('')
  const [draftEdits, setDraftEdits] = useState<Record<number, string>>({})
  const [memoryPreviews, setMemoryPreviews] = useState<Record<number, api.CustomerBattleMemoryPreview>>({})
  const [battleActionId, setBattleActionId] = useState<number | null>(null)

  // 加载该客户的作战笔记和历史速记
  useEffect(() => {
    api.getCustomerBattleNotes(id)
      .then(res => setBattleNotes(res.data))
      .catch(error => {
        console.warn('Failed to load customer battle notes:', error)
      })

    api.getNotes(id)
      .then(res => setCustomerNotes(res.data))
      .catch(error => {
        console.warn('Failed to load customer notes:', error)
      })
  }, [id])

  // 当 c.talkStrategy 变化时同步 localAdvice
  useEffect(() => {
    if (!c?.talkStrategy) return
    queueMicrotask(() => setLocalAdvice(c.talkStrategy ?? ''))
  }, [c?.talkStrategy])

  const handleSaveNote = async () => {
    if (!noteText.trim() || noteSaving) return
    setNoteSaving(true)
    setNoteStatusMessage('')
    const rawContent = noteText.trim()
    try {
      // 1. 先保存结构化作战笔记，AI 失败不能影响 L1 原文沉淀。
      const created = await api.createCustomerBattleNote(id, { noteType, rawContent })
      setBattleNotes(prev => [created.data, ...prev])
      setNoteText('')
      setNoteStatusMessage('作战笔记已保存，正在生成 AI 策略草稿...')

      // 2. 再触发 AI 分析，返回草稿但不静默写入长期记忆。
      try {
        const res = await api.analyzeCustomerStrategy({ customerId: id, note: rawContent, noteType })
        if (res.data?.advice) {
          setLocalAdvice(res.data.advice)
          const updated = await api.updateCustomerBattleNoteAiDraft(id, created.data.id, res.data.advice)
          setBattleNotes(prev => prev.map(note => note.id === updated.data.id ? updated.data : note))
        }
        setNoteStatusMessage('AI 策略草稿已生成，写入长期记忆前仍需确认。')
      } catch (aiError) {
        console.warn('AI 策略草稿生成失败，作战笔记已保存:', aiError)
        setNoteStatusMessage('作战笔记已保存；AI 策略草稿生成失败，可稍后重试。')
      }
      onReload()
    } catch (e: unknown) {
      console.error('作战笔记保存失败:', e)
      setNoteStatusMessage(e instanceof Error ? e.message : '作战笔记保存失败')
    } finally {
      setNoteSaving(false)
    }
  }

  const handleSaveBattleNoteDraft = async (note: api.CustomerBattleNote) => {
    const draft = (draftEdits[note.id] ?? note.aiDraft).trim()
    const updated = await api.updateCustomerBattleNoteAiDraft(id, note.id, draft)
    setBattleNotes(prev => prev.map(item => item.id === updated.data.id ? updated.data : item))
    setDraftEdits(prev => ({ ...prev, [note.id]: updated.data.aiDraft }))
    setMemoryPreviews(prev => {
      const next = { ...prev }
      delete next[note.id]
      return next
    })
    setLocalAdvice(updated.data.aiDraft)
    return updated.data
  }

  const handlePreviewBattleNote = async (note: api.CustomerBattleNote) => {
    setBattleActionId(note.id)
    try {
      const draft = draftEdits[note.id] ?? note.aiDraft
      if (draft.trim() !== note.aiDraft.trim()) {
        await handleSaveBattleNoteDraft(note)
      }
      const preview = await api.previewCustomerBattleNoteMemory(id, note.id, true)
      setMemoryPreviews(prev => ({ ...prev, [note.id]: preview }))
      setNoteStatusMessage('已生成记忆写入预览')
    } catch (err) {
      console.error('预览作战笔记记忆失败:', err)
      setNoteStatusMessage(err instanceof Error ? err.message : '预览作战笔记记忆失败')
    } finally {
      setBattleActionId(null)
    }
  }

  const handleConfirmBattleNote = async (note: api.CustomerBattleNote) => {
    const preview = memoryPreviews[note.id]
    if (!preview) return
    setBattleActionId(note.id)
    try {
      const res = await api.confirmCustomerBattleNote(id, note.id, true, preview.version)
      setBattleNotes(prev => prev.map(note => note.id === res.data.id ? res.data : note))
      setMemoryPreviews(prev => {
        const next = { ...prev }
        delete next[note.id]
        return next
      })
      setNoteStatusMessage(`已写入长期记忆：${res.confirmedMemoryIds.length} 条`)
      onReload()
    } catch (err) {
      console.error('确认作战笔记失败:', err)
      if ((err as { status?: number }).status === 409) {
        try {
          const refreshed = await api.previewCustomerBattleNoteMemory(id, note.id, true)
          setMemoryPreviews(prev => ({ ...prev, [note.id]: refreshed }))
          setNoteStatusMessage('作战笔记已变化，预览已刷新，请再次确认')
          return
        } catch (refreshError) {
          console.error('刷新作战笔记记忆预览失败:', refreshError)
        }
      }
      setNoteStatusMessage(err instanceof Error ? err.message : '确认作战笔记失败')
    } finally {
      setBattleActionId(null)
    }
  }

  const handleCreateTodoFromBattleNote = async (note: api.CustomerBattleNote) => {
    const text = note.nextAction.trim() || note.structuredSummary.trim() || note.rawContent.trim()
    if (!text) return
    setBattleActionId(note.id)
    try {
      await api.createTodo({
        text,
        customerId: id,
        category: 'customer_followup',
        deadline: note.nextActionDeadline || undefined,
      })
      setNoteStatusMessage('已生成客户跟进待办')
      onReload()
    } catch (err) {
      console.error('生成客户跟进待办失败:', err)
      setNoteStatusMessage(err instanceof Error ? err.message : '生成客户跟进待办失败')
    } finally {
      setBattleActionId(null)
    }
  }

  const handleRejectBattleNote = async (noteId: number) => {
    try {
      const res = await api.rejectCustomerBattleNote(id, noteId, 'user rejected ai draft')
      setBattleNotes(prev => prev.map(note => note.id === res.data.id ? res.data : note))
      setNoteStatusMessage('已拒绝写入长期记忆')
      onReload()
    } catch (err) {
      console.error('拒绝作战笔记失败:', err)
      setNoteStatusMessage(err instanceof Error ? err.message : '拒绝作战笔记失败')
    }
  }

  if (!c) return null
  const sd = c.salesData || {}
  const cy = sd.CY_YTD || 0
  const py = sd.PY_YTD || sd.PY || 0
  const growth = py > 0 ? Math.round((cy - py) / py * 100) : cy > 0 ? 999 : 0
  const gStr = growth === 999 ? 'NEW' : growth >= 0 ? `+${growth}%` : `${growth}%`

  const handleSave = async () => {
    try {
      await api.updateCustomer(c.id, { name: editName, industry: editIndustry })
      onReload()
      setEditing(false)
    } catch (e) { console.error('Failed to update customer:', e) }
  }

  const handleDelete = async () => {
    if (!confirm('确认删除客户 ' + c.name + '？')) return
    try {
      await api.deleteCustomer(c.id)
      onReload()
      onClose()
    } catch (e) { console.error('Failed to delete customer:', e) }
  }

  const startEdit = () => { setEditName(c.name); setEditIndustry(c.industry); setEditing(true) }

  const startEditContact = (p: KeyPerson) => {
    setEditingContactId(p.id ?? null)
    setEditCName(p.name); setEditCRole(p.role); setEditCPhone(p.phone || ''); setEditCEmail(p.email || '')
  }

  const handleUpdateContact = async (contactId: number) => {
    try {
      await api.updateContact(c.id, contactId, { name: editCName, role: editCRole, phone: editCPhone, email: editCEmail })
      onReload(); setEditingContactId(null)
    } catch (e) { console.error('Failed to update contact:', e) }
  }

  const handleDeleteContact = async (contactId: number) => {
    try { await api.deleteContact(c.id, contactId); onReload() }
    catch (e) { console.error('Failed to delete contact:', e) }
  }

  const handleAddContact = async () => {
    if (!newCName.trim()) return
    try {
      await api.addContact(c.id, { name: newCName, role: newCRole, phone: newCPhone, email: newCEmail })
      onReload(); setAddingContact(false); setNewCName(''); setNewCRole(''); setNewCPhone(''); setNewCEmail('')
    } catch (e) { console.error('Failed to add contact:', e) }
  }

  const inlineInputStyle: CSSProperties = {
    padding: '4px 8px', fontSize: 13, fontFamily: 'var(--font-sans)',
    color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius-xs)', outline: 'none', flex: 1, minWidth: 0,
  }

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }} data-qoder-id="qel-modal-overlay-761208de" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-overlay-761208de&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;modal-overlay&quot;,&quot;loc&quot;:{&quot;line&quot;:747,&quot;column&quot;:5}}">
      <div className="modal-panel" data-qoder-id="qel-modal-panel-bccbc0d7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-panel-bccbc0d7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;modal-panel&quot;,&quot;loc&quot;:{&quot;line&quot;:748,&quot;column&quot;:7}}">
        <div className="modal-header" data-qoder-id="qel-modal-header-f028ef7d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-header-f028ef7d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;modal-header&quot;,&quot;loc&quot;:{&quot;line&quot;:749,&quot;column&quot;:9}}">
          <div data-qoder-id="qel-div-e77e5cc8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-e77e5cc8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:750,&quot;column&quot;:11}}">
            <h2 className="modal-title" data-qoder-id="qel-modal-title-1c8891ff" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-title-1c8891ff&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;modal-title&quot;,&quot;loc&quot;:{&quot;line&quot;:751,&quot;column&quot;:13}}">{c.name}</h2>
            <div style={{ fontSize: 13, color: 'var(--fg-secondary)', marginTop: 4 }} data-qoder-id="qel-div-ed7e663a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-ed7e663a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:752,&quot;column&quot;:13}}">
              {c.industry}{c.comp ? ` · 竞品: ${c.comp}` : ''}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 4 }} data-qoder-id="qel-div-ec7e64a7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-ec7e64a7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:756,&quot;column&quot;:11}}">
            <Button variant="ghost" size="icon" onClick={() => editing ? handleSave() : startEdit()} data-qoder-id="qel-button-855353dc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-855353dc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:757,&quot;column&quot;:13}}">
              {editing ? <CheckSquare size={18}  data-qoder-id="qel-checksquare-db22a98d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-checksquare-db22a98d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;checksquare&quot;,&quot;loc&quot;:{&quot;line&quot;:758,&quot;column&quot;:26}}"/> : <Edit3 size={18}  data-qoder-id="qel-edit3-c670af72" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-edit3-c670af72&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;edit3&quot;,&quot;loc&quot;:{&quot;line&quot;:758,&quot;column&quot;:54}}"/>}
            </Button>
            <Button variant="ghost" size="icon" onClick={handleDelete} data-qoder-id="qel-button-4b18c509" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-4b18c509&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:760,&quot;column&quot;:13}}"><Trash2 size={18}  data-qoder-id="qel-trash2-b2e9ffae" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-trash2-b2e9ffae&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;trash2&quot;,&quot;loc&quot;:{&quot;line&quot;:760,&quot;column&quot;:72}}"/></Button>
            <Button variant="ghost" size="icon" onClick={onClose} data-qoder-id="qel-button-4918c1e3" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-4918c1e3&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:761,&quot;column&quot;:13}}"><X size={18}  data-qoder-id="qel-x-6e5388dc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-x-6e5388dc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;x&quot;,&quot;loc&quot;:{&quot;line&quot;:761,&quot;column&quot;:67}}"/></Button>
          </div>
        </div>

        {battleRoomQuery.data?.data && (() => {
          const room = battleRoomQuery.data.data
          const summaryItems = [
            ['作战状态', room.summary.status || '未记录'],
            ['最大商机', room.summary.largestOpportunity?.name || '未记录'],
            ['风险', room.summary.risk || '未记录'],
            ['关键联系人', room.summary.keyContact?.name || '未记录'],
            ['下一步行动', room.summary.nextAction || '未记录'],
            ['最近动态', room.summary.recentAction ? `最新：${room.summary.recentAction}` : '未记录'],
          ]
          return (
            <section aria-label="客户作战摘要" style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
                {summaryItems.map(([label, value]) => (
                  <div key={label} style={{ minWidth: 0 }}>
                    <div className="detail-label">{label}</div>
                    <div style={{ fontSize: 13, color: 'var(--fg)', overflowWrap: 'anywhere' }}>{value}</div>
                  </div>
                ))}
              </div>
              {room.sourceErrors.length > 0 && (
                <div role="status" style={{ marginTop: 10, fontSize: 12, color: 'var(--status-warning)' }}>部分数据暂不可用</div>
              )}
              {room.todos.pending.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <div className="detail-label">待办</div>
                  {room.todos.pending.map(todo => (
                    <div key={todo.id} style={{ padding: '6px 0', fontSize: 13, borderBottom: '1px solid var(--border-subtle)' }}>{todo.text}</div>
                  ))}
                </div>
              )}
              {room.recentActivities.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <div className="detail-label">最近活动</div>
                  {room.recentActivities.map(activity => (
                    <div key={`${activity.sourceKind}-${activity.sourceId}`} style={{ display: 'flex', gap: 8, padding: '6px 0', fontSize: 12, borderBottom: '1px solid var(--border-subtle)' }}>
                      <span style={{ color: 'var(--fg-tertiary)', flexShrink: 0 }}>{activity.occurredAt.slice(5, 10)}</span>
                      <span style={{ color: 'var(--fg-secondary)', overflowWrap: 'anywhere' }}>{activity.summary}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )
        })()}

        {/* Basic Info */}
        <Section title="基本信息" data-qoder-id="qel-section-d8aa3bd5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-section-d8aa3bd5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;section&quot;,&quot;loc&quot;:{&quot;line&quot;:766,&quot;column&quot;:9}}">
          <div className="detail-grid" data-qoder-id="qel-detail-grid-dd852b61" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-grid-dd852b61&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-grid&quot;,&quot;loc&quot;:{&quot;line&quot;:767,&quot;column&quot;:11}}">
            <div data-qoder-id="qel-div-336bb057" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-336bb057&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:768,&quot;column&quot;:13}}"><div className="detail-label" data-qoder-id="qel-detail-label-a5bb3151" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-label-a5bb3151&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-label&quot;,&quot;loc&quot;:{&quot;line&quot;:768,&quot;column&quot;:18}}">优先级</div><span className={cn('badge', `badge-${c.color}`)} data-qoder-id="qel-span-3679ffb5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-3679ffb5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:768,&quot;column&quot;:57}}">{priorityLabel(c.color)}</span></div>
            {editing ? (
              <>
                <div data-qoder-id="qel-div-286b9f06" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-286b9f06&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:771,&quot;column&quot;:17}}">
                  <div className="detail-label" data-qoder-id="qel-detail-label-2cbe446d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-label-2cbe446d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-label&quot;,&quot;loc&quot;:{&quot;line&quot;:772,&quot;column&quot;:19}}">名称</div>
                  <input style={inlineInputStyle} value={editName} onChange={e => setEditName(e.target.value)}  data-qoder-id="qel-input-be5c9d7f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-be5c9d7f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:773,&quot;column&quot;:19}}"/>
                </div>
                <div data-qoder-id="qel-div-2d69684e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-2d69684e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:775,&quot;column&quot;:17}}">
                  <div className="detail-label" data-qoder-id="qel-detail-label-29be3fb4" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-label-29be3fb4&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-label&quot;,&quot;loc&quot;:{&quot;line&quot;:776,&quot;column&quot;:19}}">行业</div>
                  <input style={inlineInputStyle} value={editIndustry} onChange={e => setEditIndustry(e.target.value)}  data-qoder-id="qel-input-b95c95a0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-b95c95a0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:777,&quot;column&quot;:19}}"/>
                </div>
              </>
            ) : (
              <div data-qoder-id="qel-div-30696d07" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-30696d07&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:781,&quot;column&quot;:15}}"><div className="detail-label" data-qoder-id="qel-detail-label-26be3afb" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-label-26be3afb&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-label&quot;,&quot;loc&quot;:{&quot;line&quot;:781,&quot;column&quot;:20}}">行业</div><div className="detail-value" data-qoder-id="qel-detail-value-37637abf" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-value-37637abf&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-value&quot;,&quot;loc&quot;:{&quot;line&quot;:781,&quot;column&quot;:58}}">{c.industry}</div></div>
            )}
            <div data-qoder-id="qel-div-23695890" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-23695890&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:783,&quot;column&quot;:13}}"><div className="detail-label" data-qoder-id="qel-detail-label-23be3642" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-label-23be3642&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-label&quot;,&quot;loc&quot;:{&quot;line&quot;:783,&quot;column&quot;:18}}">上次拜访</div><div className="detail-value" data-qoder-id="qel-detail-value-ce6096dd" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-value-ce6096dd&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-value&quot;,&quot;loc&quot;:{&quot;line&quot;:783,&quot;column&quot;:58}}">{c.lastVisit ? `${c.lastVisit} (${daysSince(c.lastVisit)}天前)` : '未拜访'}</div></div>
            {c.nextYear && <div data-qoder-id="qel-div-9c70d2d0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9c70d2d0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:784,&quot;column&quot;:28}}"><div className="detail-label" data-qoder-id="qel-detail-label-10c056f0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-label-10c056f0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-label&quot;,&quot;loc&quot;:{&quot;line&quot;:784,&quot;column&quot;:33}}">明年预期</div><div className="detail-value" data-qoder-id="qel-detail-value-cb609224" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-value-cb609224&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-value&quot;,&quot;loc&quot;:{&quot;line&quot;:784,&quot;column&quot;:73}}">{c.nextYear}</div></div>}
          </div>
          {editing && (
            <div style={{ marginTop: 12, display: 'flex', gap: 8 }} data-qoder-id="qel-div-a170daaf" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a170daaf&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:787,&quot;column&quot;:13}}">
              <Button variant="default" size="sm" onClick={handleSave} data-qoder-id="qel-button-5a1d59d4" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-5a1d59d4&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:788,&quot;column&quot;:15}}">保存</Button>
              <Button variant="outline" size="sm" onClick={() => setEditing(false)} data-qoder-id="qel-button-5d1d5e8d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-5d1d5e8d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:789,&quot;column&quot;:15}}">取消</Button>
            </div>
          )}
        </Section>

        {/* Sales Data */}
        <Section title="销售数据" data-qoder-id="qel-section-e5aecd7a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-section-e5aecd7a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;section&quot;,&quot;loc&quot;:{&quot;line&quot;:795,&quot;column&quot;:9}}">
          <div className="detail-grid" data-qoder-id="qel-detail-grid-4c7fc9f0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-grid-4c7fc9f0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-grid&quot;,&quot;loc&quot;:{&quot;line&quot;:796,&quot;column&quot;:11}}">
            <div data-qoder-id="qel-div-a470df68" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a470df68&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:797,&quot;column&quot;:13}}"><div className="detail-label" data-qoder-id="qel-detail-label-18c2a21f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-label-18c2a21f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-label&quot;,&quot;loc&quot;:{&quot;line&quot;:797,&quot;column&quot;:18}}">CY YTD</div><div className="detail-value" style={{ fontSize: 20, fontWeight: 700 }} data-qoder-id="qel-detail-value-c95e5067" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-value-c95e5067&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-value&quot;,&quot;loc&quot;:{&quot;line&quot;:797,&quot;column&quot;:60}}">{fmtK(cy)}</div></div>
            <div data-qoder-id="qel-div-356df214" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-356df214&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:798,&quot;column&quot;:13}}"><div className="detail-label" data-qoder-id="qel-detail-label-19c2a3b2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-label-19c2a3b2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-label&quot;,&quot;loc&quot;:{&quot;line&quot;:798,&quot;column&quot;:18}}">PY YTD</div><div className="detail-value" data-qoder-id="qel-detail-value-c45e4888" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-value-c45e4888&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-value&quot;,&quot;loc&quot;:{&quot;line&quot;:798,&quot;column&quot;:60}}">{fmtK(py)}</div></div>
            <div data-qoder-id="qel-div-346df081" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-346df081&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:799,&quot;column&quot;:13}}"><div className="detail-label" data-qoder-id="qel-detail-label-16c29ef9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-label-16c29ef9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-label&quot;,&quot;loc&quot;:{&quot;line&quot;:799,&quot;column&quot;:18}}">同比增长</div><div className="detail-value" style={{ color: growth >= 0 ? 'var(--status-success)' : 'var(--status-danger)', fontWeight: 600 }} data-qoder-id="qel-detail-value-c75e4d41" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-value-c75e4d41&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-value&quot;,&quot;loc&quot;:{&quot;line&quot;:799,&quot;column&quot;:58}}">{gStr}</div></div>
            {sd.CY_P8 ? <div data-qoder-id="qel-div-2f6de8a2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-2f6de8a2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:800,&quot;column&quot;:25}}"><div className="detail-label" data-qoder-id="qel-detail-label-1fc2ad24" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-label-1fc2ad24&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-label&quot;,&quot;loc&quot;:{&quot;line&quot;:800,&quot;column&quot;:30}}">P8 预测</div><div className="detail-value" style={{ color: 'var(--accent)', fontWeight: 600 }} data-qoder-id="qel-detail-value-c25c06cb" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-value-c25c06cb&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;detail-value&quot;,&quot;loc&quot;:{&quot;line&quot;:800,&quot;column&quot;:71}}">{fmtK(sd.CY_P8)}</div></div> : null}
          </div>
        </Section>

        {/* Key Persons with CRUD */}
        <Section title="关键联系人" data-qoder-id="qel-section-6bb41d9a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-section-6bb41d9a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;section&quot;,&quot;loc&quot;:{&quot;line&quot;:805,&quot;column&quot;:9}}">
          {(c.keyPersons || []).map((p, i) => (
            <div key={p.id ?? i} style={{ marginBottom: 6 }} data-qoder-id="qel-div-a775614f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a775614f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:807,&quot;column&quot;:13}}">
              {editingContactId === p.id ? (
                <div style={{ padding: '8px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', display: 'flex', flexDirection: 'column', gap: 6 }} data-qoder-id="qel-div-a6755fbc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a6755fbc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:809,&quot;column&quot;:17}}">
                  <div style={{ display: 'flex', gap: 6 }} data-qoder-id="qel-div-a5755e29" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a5755e29&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:810,&quot;column&quot;:19}}">
                    <input style={inlineInputStyle} value={editCName} onChange={e => setEditCName(e.target.value)} placeholder="姓名"  data-qoder-id="qel-input-4e55316a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-4e55316a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:811,&quot;column&quot;:21}}"/>
                    <input style={inlineInputStyle} value={editCRole} onChange={e => setEditCRole(e.target.value)} placeholder="职位"  data-qoder-id="qel-input-4d552fd7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-4d552fd7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:812,&quot;column&quot;:21}}"/>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }} data-qoder-id="qel-div-a2755970" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a2755970&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:814,&quot;column&quot;:19}}">
                    <input style={inlineInputStyle} value={editCPhone} onChange={e => setEditCPhone(e.target.value)} placeholder="电话"  data-qoder-id="qel-input-43552019" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-43552019&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:815,&quot;column&quot;:21}}"/>
                    <input style={inlineInputStyle} value={editCEmail} onChange={e => setEditCEmail(e.target.value)} placeholder="邮箱"  data-qoder-id="qel-input-42551e86" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-42551e86&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:816,&quot;column&quot;:21}}"/>
                  </div>
                  <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }} data-qoder-id="qel-div-a3731c6c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a3731c6c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:818,&quot;column&quot;:19}}">
                    <Button variant="default" size="sm" onClick={() => handleUpdateContact(p.id!)} data-qoder-id="qel-button-5e1f9eb7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-5e1f9eb7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:819,&quot;column&quot;:21}}">保存</Button>
                    <Button variant="outline" size="sm" onClick={() => setEditingContactId(null)} data-qoder-id="qel-button-5f1fa04a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-5f1fa04a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:820,&quot;column&quot;:21}}">取消</Button>
                  </div>
                </div>
              ) : (
                <div className="person-row" data-qoder-id="qel-person-row-891a8f92" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-person-row-891a8f92&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;person-row&quot;,&quot;loc&quot;:{&quot;line&quot;:824,&quot;column&quot;:17}}">
                  <div style={{ width: 32, height: 32, borderRadius: 'var(--radius-sm)', background: 'var(--accent-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600, color: 'var(--accent)' }} data-qoder-id="qel-div-9f731620" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9f731620&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:825,&quot;column&quot;:19}}">
                    {p.name.slice(0, 1)}
                  </div>
                  <div style={{ flex: 1 }} data-qoder-id="qel-div-a07317b3" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a07317b3&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:828,&quot;column&quot;:19}}">
                    <div style={{ fontSize: 13, fontWeight: 550 }} data-qoder-id="qel-div-a1731946" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a1731946&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:829,&quot;column&quot;:21}}">{p.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--fg-tertiary)' }} data-qoder-id="qel-div-a2731ad9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a2731ad9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:830,&quot;column&quot;:21}}">{p.role}{p.phone ? ` · ${p.phone}` : ''}{p.email ? ` · ${p.email}` : ''}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 2 }} data-qoder-id="qel-div-ab732904" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-ab732904&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:832,&quot;column&quot;:19}}">
                    {Array.from({ length: 5 }).map((_, s) => (
                      <Star key={s} size={12} style={{ color: s < p.stars ? 'var(--status-warning)' : 'var(--border)', fill: s < p.stars ? 'var(--status-warning)' : 'transparent' }}  data-qoder-id="qel-star-165b90a3" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-star-165b90a3&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;star&quot;,&quot;loc&quot;:{&quot;line&quot;:834,&quot;column&quot;:23}}"/>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 2 }} data-qoder-id="qel-div-357abe07" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-357abe07&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:837,&quot;column&quot;:19}}">
                    <Button variant="ghost" size="icon" onClick={() => startEditContact(p)} data-qoder-id="qel-button-ce270acc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-ce270acc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:838,&quot;column&quot;:21}}"><Edit3 size={14}  data-qoder-id="qel-edit3-8c31a371" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-edit3-8c31a371&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;edit3&quot;,&quot;loc&quot;:{&quot;line&quot;:838,&quot;column&quot;:93}}"/></Button>
                    {p.id != null && <Button variant="ghost" size="icon" onClick={() => handleDeleteContact(p.id!)} data-qoder-id="qel-button-d0270df2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-d0270df2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:839,&quot;column&quot;:38}}"><Trash2 size={14}  data-qoder-id="qel-trash2-b3f90bcb" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-trash2-b3f90bcb&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;trash2&quot;,&quot;loc&quot;:{&quot;line&quot;:839,&quot;column&quot;:117}}"/></Button>}
                  </div>
                </div>
              )}
            </div>
          ))}
          {/* Add contact form */}
          {addingContact ? (
            <div style={{ padding: '8px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }} data-qoder-id="qel-div-307ab628" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-307ab628&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:847,&quot;column&quot;:13}}">
              <div style={{ display: 'flex', gap: 6 }} data-qoder-id="qel-div-337abae1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-337abae1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:848,&quot;column&quot;:15}}">
                <input style={inlineInputStyle} value={newCName} onChange={e => setNewCName(e.target.value)} placeholder="姓名"  data-qoder-id="qel-input-bc5a5bc2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-bc5a5bc2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:849,&quot;column&quot;:17}}"/>
                <input style={inlineInputStyle} value={newCRole} onChange={e => setNewCRole(e.target.value)} placeholder="职位"  data-qoder-id="qel-input-bf5a607b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-bf5a607b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:850,&quot;column&quot;:17}}"/>
              </div>
              <div style={{ display: 'flex', gap: 6 }} data-qoder-id="qel-div-2c7aafdc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-2c7aafdc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:852,&quot;column&quot;:15}}">
                <input style={inlineInputStyle} value={newCPhone} onChange={e => setNewCPhone(e.target.value)} placeholder="电话"  data-qoder-id="qel-input-515774ba" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-515774ba&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:853,&quot;column&quot;:17}}"/>
                <input style={inlineInputStyle} value={newCEmail} onChange={e => setNewCEmail(e.target.value)} placeholder="邮箱"  data-qoder-id="qel-input-5257764d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-5257764d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:854,&quot;column&quot;:17}}"/>
              </div>
              <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }} data-qoder-id="qel-div-ad77a958" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-ad77a958&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:856,&quot;column&quot;:15}}">
                <Button variant="default" size="sm" onClick={handleAddContact} data-qoder-id="qel-button-c824c2c3" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-c824c2c3&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:857,&quot;column&quot;:17}}">添加</Button>
                <Button variant="outline" size="sm" onClick={() => setAddingContact(false)} data-qoder-id="qel-button-cd24caa2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-cd24caa2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:858,&quot;column&quot;:17}}">取消</Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setAddingContact(true)} style={{ marginTop: 8, width: '100%' }} data-qoder-id="qel-button-ce24cc35" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-ce24cc35&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:862,&quot;column&quot;:13}}">
              <Plus size={14}  data-qoder-id="qel-plus-fbafaa94" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-plus-fbafaa94&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;plus&quot;,&quot;loc&quot;:{&quot;line&quot;:863,&quot;column&quot;:15}}"/> 添加联系人
            </Button>
          )}
        </Section>

        {/* Pipeline */}
        {c.pipeline?.length > 0 && (
          <Section title="商机" data-qoder-id="qel-section-55b6398f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-section-55b6398f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;section&quot;,&quot;loc&quot;:{&quot;line&quot;:870,&quot;column&quot;:11}}">
            {c.pipeline.map((p, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', marginBottom: 6, borderLeft: `3px solid ${PIPE_STAGES.find(s => s.num === p.pipeStage)?.color || 'var(--accent)'}` }} data-qoder-id="qel-div-a7779fe6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a7779fe6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:872,&quot;column&quot;:15}}">
                <div style={{ flex: 1 }} data-qoder-id="qel-div-a877a179" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a877a179&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:873,&quot;column&quot;:17}}">
                  <div style={{ fontSize: 13, fontWeight: 550 }} data-qoder-id="qel-div-21580c49" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-21580c49&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:874,&quot;column&quot;:19}}">{p.name}</div>
                  {p.stage && <div style={{ fontSize: 11, color: 'var(--fg-tertiary)', marginTop: 2 }} data-qoder-id="qel-div-20580ab6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-20580ab6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:875,&quot;column&quot;:31}}">{p.stage}</div>}
                </div>
                {p.amount && <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }} data-qoder-id="qel-span-ac8e412f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-ac8e412f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:877,&quot;column&quot;:30}}">{p.amount}</span>}
              </div>
            ))}
          </Section>
        )}

        {/* Next Actions */}
        {c.nextActions?.length > 0 && (
          <Section title="下一步行动" data-qoder-id="qel-section-e1bdd1b8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-section-e1bdd1b8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;section&quot;,&quot;loc&quot;:{&quot;line&quot;:885,&quot;column&quot;:11}}">
            {c.nextActions.map((a, i) => (
              <div key={i} className="action-row" data-qoder-id="qel-action-row-1a92fa9d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-1a92fa9d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;action-row&quot;,&quot;loc&quot;:{&quot;line&quot;:887,&quot;column&quot;:15}}">
                <Calendar size={14} style={{ color: 'var(--accent)', flexShrink: 0 }}  data-qoder-id="qel-calendar-d64f04f6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-calendar-d64f04f6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;calendar&quot;,&quot;loc&quot;:{&quot;line&quot;:888,&quot;column&quot;:17}}"/>
                <span className="action-row-label" data-qoder-id="qel-action-row-label-5d577143" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-label-5d577143&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;action-row-label&quot;,&quot;loc&quot;:{&quot;line&quot;:889,&quot;column&quot;:17}}">{a.action}</span>
                <span className={a.deadline === '已过期' ? 'action-row-urgent' : 'action-row-meta'} data-qoder-id="qel-span-a78e3950" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-a78e3950&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:890,&quot;column&quot;:17}}">{a.deadline}</span>
              </div>
            ))}
          </Section>
        )}

        {/* Risk */}
        {c.risk && (
          <Section title="风险" data-qoder-id="qel-section-dcbdc9d9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-section-dcbdc9d9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;section&quot;,&quot;loc&quot;:{&quot;line&quot;:898,&quot;column&quot;:11}}">
            <div className="risk-box" data-qoder-id="qel-risk-box-556c305a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-risk-box-556c305a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;risk-box&quot;,&quot;loc&quot;:{&quot;line&quot;:899,&quot;column&quot;:13}}">{c.risk}</div>
          </Section>
        )}

        {/* 客户作战笔记 */}
        <Section title="客户作战笔记">
          {/* 输入区 */}
          <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              {([['status', '状态判断'], ['strategy', '策略'], ['insight', '感悟']] as const).map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => setNoteType(val)}
                  style={{
                    padding: '3px 10px', fontSize: 11, borderRadius: 12, cursor: 'pointer',
                    border: `1px solid ${noteType === val ? 'var(--accent)' : 'var(--border)'}`,
                    background: noteType === val ? 'var(--accent-bg)' : 'transparent',
                    color: noteType === val ? 'var(--accent)' : 'var(--fg-muted)',
                    fontWeight: noteType === val ? 600 : 400,
                  }}
                >{label}</button>
              ))}
            </div>
            <textarea
              value={noteText}
              onChange={e => setNoteText(e.target.value)}
              placeholder="写下你对这个客户的状态判断、策略思考或拜访感悟..."
              rows={3}
              style={{
                width: '100%', padding: '8px 12px', fontSize: 13, fontFamily: 'var(--font-sans)',
                color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)', outline: 'none', resize: 'vertical', lineHeight: 1.5,
                boxSizing: 'border-box',
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
              <Button variant="default" size="sm" onClick={handleSaveNote} disabled={noteSaving || !noteText.trim()}>
                {noteSaving ? '保存中...' : '保存并分析'}
              </Button>
            </div>
            {noteStatusMessage && (
              <div style={{ marginTop: 6, fontSize: 11, color: 'var(--fg-tertiary)' }}>
                {noteStatusMessage}
              </div>
            )}
          </div>
          {/* 最近笔记列表 */}
          {battleNotes.length > 0 && (
            <div style={{ maxHeight: 180, overflowY: 'auto' }}>
              {battleNotes.slice(0, 10).map((n, i) => (
                <div key={n.id || i} style={{ padding: '6px 0', borderBottom: '1px solid var(--border-subtle)', fontSize: 12, color: 'var(--fg-secondary)', lineHeight: 1.5 }}>
                  <span style={{ color: 'var(--fg-tertiary)', fontSize: 10, marginRight: 6 }}>{n.createdAt?.slice(5, 10)}</span>
                  <span style={{ color: 'var(--accent)', fontSize: 10, marginRight: 6 }}>
                    {n.noteType === 'status' ? '状态判断' : n.noteType === 'strategy' ? '策略' : '感悟'}
                  </span>
                  {n.rawContent}
                  {n.aiDraft && (
                    <textarea
                      aria-label={`AI 策略草稿 ${n.id}`}
                      value={draftEdits[n.id] ?? n.aiDraft}
                      onChange={event => {
                        setDraftEdits(prev => ({ ...prev, [n.id]: event.target.value }))
                        setMemoryPreviews(prev => {
                          const next = { ...prev }
                          delete next[n.id]
                          return next
                        })
                      }}
                      disabled={n.memoryWriteStatus === 'confirmed' || n.memoryWriteStatus === 'rejected'}
                      style={{ marginTop: 6, width: '100%', minHeight: 72, padding: '8px 10px', borderRadius: 4, background: 'var(--accent-bg)', color: 'var(--fg-secondary)', border: '1px solid var(--border)', resize: 'vertical' }}
                    />
                  )}
                  <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {n.aiDraft && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleSaveBattleNoteDraft(n)}
                        disabled={battleActionId !== null || n.memoryWriteStatus === 'confirmed' || n.memoryWriteStatus === 'rejected'}
                      >
                        保存草稿
                      </Button>
                    )}
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => handlePreviewBattleNote(n)}
                      disabled={battleActionId !== null || n.memoryWriteStatus === 'confirmed' || n.memoryWriteStatus === 'rejected'}
                    >
                      预览写入
                    </Button>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => handleConfirmBattleNote(n)}
                      disabled={battleActionId !== null || !memoryPreviews[n.id] || n.memoryWriteStatus === 'confirmed' || n.memoryWriteStatus === 'rejected'}
                    >
                      {n.memoryWriteStatus === 'confirmed' ? '已确认' : '确认写入'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRejectBattleNote(n.id)}
                      disabled={battleActionId !== null || n.memoryWriteStatus === 'rejected' || n.memoryWriteStatus === 'confirmed'}
                    >
                      {n.memoryWriteStatus === 'rejected' ? '已拒绝' : '拒绝写入'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCreateTodoFromBattleNote(n)}
                      disabled={battleActionId !== null}
                    >
                      生成客户跟进待办
                    </Button>
                  </div>
                  {memoryPreviews[n.id] && (
                    <div aria-label={`记忆写入预览 ${n.id}`} style={{ marginTop: 8, padding: 8, border: '1px solid var(--border)', borderRadius: 4, background: 'var(--bg-subtle)' }}>
                      {memoryPreviews[n.id].candidates.map((candidate, index) => (
                        <div key={`${candidate.sourceId}-${candidate.memoryType}-${index}`} style={{ padding: index ? '8px 0 0' : 0, marginTop: index ? 8 : 0, borderTop: index ? '1px solid var(--border-subtle)' : undefined }}>
                          <div style={{ fontSize: 11, color: 'var(--fg-secondary)' }}>领域：{candidate.domain}</div>
                          <div style={{ fontSize: 11, color: 'var(--fg-secondary)' }}>层级：{candidate.layer}</div>
                          <div style={{ fontSize: 11, color: 'var(--fg-secondary)' }}>类型：{candidate.memoryType}</div>
                          <div style={{ fontSize: 11, color: 'var(--fg-secondary)' }}>来源：{candidate.sourceKind} / {candidate.sourceTable} / {candidate.sourceId}</div>
                          <div style={{ marginTop: 4, fontSize: 12, color: 'var(--fg)' }}>{candidate.title}</div>
                          <div style={{ marginTop: 2, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12, color: 'var(--fg-secondary)' }}>{candidate.content}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Section>

        {customerNotes.length > 0 && (
          <Section title="历史速记">
            <div style={{ maxHeight: 120, overflowY: 'auto' }}>
              {customerNotes.slice(0, 5).map((n, i) => (
                <div key={n.id || i} style={{ padding: '6px 0', borderBottom: '1px solid var(--border-subtle)', fontSize: 12, color: 'var(--fg-tertiary)', lineHeight: 1.5 }}>
                  <span style={{ fontSize: 10, marginRight: 6 }}>{n.createdAt?.slice(5, 10)}</span>
                  {n.content}
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* AI Coach - 始终显示 */}
        <Section title="AI 策略建议">
          {localAdvice ? (
            <div style={{ padding: '16px 20px', background: 'var(--accent-bg)', borderRadius: 'var(--radius-sm)', fontSize: 13, lineHeight: 1.7, color: 'var(--fg-secondary)', borderLeft: '3px solid var(--accent)', whiteSpace: 'pre-wrap' }}>
              {localAdvice}
            </div>
          ) : (
            <div style={{ padding: '12px 16px', fontSize: 12, color: 'var(--fg-tertiary)', fontStyle: 'italic' }}>
              写下作战笔记后，AI 将基于客户全量信息给出策略建议
            </div>
          )}
        </Section>

        {/* Talk Points */}
        {(c.talkPoints?.length ?? 0) > 0 && (
          <Section title="话术参考" data-qoder-id="qel-section-e0bb918e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-section-e0bb918e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;section&quot;,&quot;loc&quot;:{&quot;line&quot;:914,&quot;column&quot;:11}}">
            {(c.talkPoints ?? []).map((tp, i) => (
              <div key={i} className="talk-point" style={{ '--tp-color': tp.color } as CSSProperties} data-qoder-id="qel-talk-point-87c7ccab" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-talk-point-87c7ccab&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;talk-point&quot;,&quot;loc&quot;:{&quot;line&quot;:916,&quot;column&quot;:15}}">
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }} data-qoder-id="qel-div-9f55010c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9f55010c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:917,&quot;column&quot;:17}}">{tp.title}</div>
                {tp.text}
              </div>
            ))}
          </Section>
        )}

        {/* AI Memory Foundation Panel (V26.06.06) */}
        <MemoryPanel customerId={c.id}  data-qoder-id="qel-memorypanel-566a2e6b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-memorypanel-566a2e6b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;memorypanel&quot;,&quot;loc&quot;:{&quot;line&quot;:926,&quot;column&quot;:9}}"/>
      </div>
    </div>
  )
}
