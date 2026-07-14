import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  GitBranch,
  X, ChevronDown, ChevronRight,
  AlertTriangle, Star,
  CheckSquare,
  Calendar, Plus, Trash2, Edit3,
} from 'lucide-react'
import { PIPE_STAGES } from '@/lib/data'
import * as api from '@/lib/api'
import type { Customer, KeyPerson } from '@/lib/api'
import { cn, fmtK, daysSince, priorityLabel } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { WeeklyPage } from '@/pages/WeeklyPage'
import { useCustomers, usePipeline, useTodos } from '@/hooks/useCrmQueries'
import { DataState, EmptyState, Section } from '@/components/common/AppStates'
import { type TabId } from '@/layout/navigation'
import { AppShell } from '@/layout/AppShell'
import { CompetitivePage } from '@/features/competitive/CompetitivePage'
import { CustomersPage } from '@/features/customers/CustomersPage'
import { MemoryPanel } from '@/features/customers/MemoryPanel'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { CoachPage } from '@/features/coach/CoachPage'
import { QuickNoteModal } from '@/features/quick-notes/QuickNoteModal'
import { AIHubPage } from '@/features/aihub/AIHubPage'

/* ────────────────────────── APP SHELL ────────────────────────── */
export default function App(qoderProps: Record<string, any>) {
  const [tab, setTab] = useState<TabId>('dashboard')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [custModal, setCustModal] = useState<string | null>(null)
  const [qnOpen, setQnOpen] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const selectTab = (id: TabId) => { setTab(id); setMobileNav(false) }

  // Data hooks — shared across pages
  const custData = useCustomers()
  const todoData = useTodos()
  const pipeData = usePipeline()

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  return (
    <AppShell
      activeTab={tab}
      theme={theme}
      mobileNavOpen={mobileNav}
      onMobileNavOpen={() => setMobileNav(true)}
      onMobileNavClose={() => setMobileNav(false)}
      onTabChange={selectTab}
      onToggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
      onQuickNote={() => { setQnOpen(true); setMobileNav(false) }}
      className={(qoderProps as any)?.className}
      style={(qoderProps as any)?.style}
      data-qoder-id={(qoderProps as any)?.["data-qoder-id"]}
      data-qoder-source={(qoderProps as any)?.["data-qoder-source"]}
      overlays={
        <>
          {custModal && <CustomerDetailModal id={custModal} customers={custData.customers} onClose={() => setCustModal(null)} onReload={custData.reload} data-qoder-id="qel-customerdetailmodal-96a5648c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-customerdetailmodal-96a5648c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;customerdetailmodal&quot;,&quot;loc&quot;:{&quot;line&quot;:218,&quot;column&quot;:21}}"/>}
          {qnOpen && <QuickNoteModal customers={custData.customers} onClose={() => setQnOpen(false)} data-qoder-id="qel-quicknotemodal-c1d77994" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-quicknotemodal-c1d77994&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;quicknotemodal&quot;,&quot;loc&quot;:{&quot;line&quot;:219,&quot;column&quot;:18}}"/>}
        </>
      }
    >
      <AnimatePresence mode="wait" data-qoder-id="qel-animatepresence-a3d80963" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-animatepresence-a3d80963&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;animatepresence&quot;,&quot;loc&quot;:{&quot;line&quot;:95,&quot;column&quot;:9}}">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          data-qoder-id="qel-motion-div-90459b4a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-motion-div-90459b4a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;motion-div&quot;,&quot;loc&quot;:{&quot;line&quot;:96,&quot;column&quot;:11}}">
          {tab === 'dashboard' && <DashboardPage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} todos={todoData.todos} todoData={todoData} onCustClick={setCustModal} pipeStages={pipeData.stages} data-qoder-id="qel-dashboardpage-79c00185" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-dashboardpage-79c00185&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;dashboardpage&quot;,&quot;loc&quot;:{&quot;line&quot;:207,&quot;column&quot;:37}}"/>}
          {tab === 'customers' && <CustomersPage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} onCustClick={setCustModal} onReload={custData.reload} data-qoder-id="qel-customerspage-868e80de" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-customerspage-868e80de&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;customerspage&quot;,&quot;loc&quot;:{&quot;line&quot;:208,&quot;column&quot;:37}}"/>}
          {tab === 'pipeline' && <PipelinePage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} pipeData={pipeData} onCustClick={setCustModal} data-qoder-id="qel-pipelinepage-66b940b9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipelinepage-66b940b9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;pipelinepage&quot;,&quot;loc&quot;:{&quot;line&quot;:209,&quot;column&quot;:36}}"/>}
          {tab === 'competitive' && <CompetitivePage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} data-qoder-id="qel-competitivepage-f61ccfe0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-competitivepage-f61ccfe0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;competitivepage&quot;,&quot;loc&quot;:{&quot;line&quot;:210,&quot;column&quot;:39}}"/>}
          {tab === 'coach' && <CoachPage />}
          {tab === 'weekly' && <WeeklyPage data-qoder-id="qel-weeklypage-802c936f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-weeklypage-802c936f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;weeklypage&quot;,&quot;loc&quot;:{&quot;line&quot;:213,&quot;column&quot;:34}}"/>}
          {tab === 'aihub' && <AIHubPage />}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  )
}

/* ════════════════════ CUSTOMER DETAIL MODAL ════════════════════ */
function CustomerDetailModal({ id, customers, onClose, onReload }: { id: string; customers: Customer[]; onClose: () => void; onReload: () => void }) {
  const c = customers.find(x => x.id === id)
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
  const [customerNotes, setCustomerNotes] = useState<api.Note[]>([])
  const [localAdvice, setLocalAdvice] = useState('')

  // 加载该客户的速记
  useEffect(() => {
    api.getNotes(id).then(res => setCustomerNotes(res.data)).catch(() => {})
  }, [id])

  // 当 c.talkStrategy 变化时同步 localAdvice
  useEffect(() => {
    if (c?.talkStrategy) setLocalAdvice(c.talkStrategy)
  }, [c?.talkStrategy])

  const handleSaveNote = async () => {
    if (!noteText.trim() || noteSaving) return
    setNoteSaving(true)
    try {
      // 1. 保存速记
      await api.createNote({ customerId: id, content: noteText.trim() })
      // 2. 触发 AI 分析
      const res = await api.analyzeCustomerStrategy({ customerId: id, note: noteText.trim(), noteType })
      if (res.data?.advice) {
        setLocalAdvice(res.data.advice)
      }
      // 3. 清空输入 & 刷新
      setNoteText('')
      const notesRes = await api.getNotes(id)
      setCustomerNotes(notesRes.data)
      onReload()
    } catch (e: any) {
      console.error('作战笔记保存失败:', e)
    } finally {
      setNoteSaving(false)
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

  const inlineInputStyle: React.CSSProperties = {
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
                {noteSaving ? '分析中...' : '保存并分析'}
              </Button>
            </div>
          </div>
          {/* 最近笔记列表 */}
          {customerNotes.length > 0 && (
            <div style={{ maxHeight: 180, overflowY: 'auto' }}>
              {customerNotes.slice(0, 10).map((n, i) => (
                <div key={n.id || i} style={{ padding: '6px 0', borderBottom: '1px solid var(--border-subtle)', fontSize: 12, color: 'var(--fg-secondary)', lineHeight: 1.5 }}>
                  <span style={{ color: 'var(--fg-tertiary)', fontSize: 10, marginRight: 6 }}>{n.createdAt?.slice(5, 10)}</span>
                  {n.content}
                </div>
              ))}
            </div>
          )}
        </Section>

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
              <div key={i} className="talk-point" style={{ '--tp-color': tp.color } as React.CSSProperties} data-qoder-id="qel-talk-point-87c7ccab" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-talk-point-87c7ccab&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomerDetailModal&quot;,&quot;elementRole&quot;:&quot;talk-point&quot;,&quot;loc&quot;:{&quot;line&quot;:916,&quot;column&quot;:15}}">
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

/* ═══════════════════════ PAGE 3: PIPELINE ═════════════════════ */
function PipelinePage({ customers, custLoading, custError, onRetry, pipeData, onCustClick }: {
  customers: Customer[]; custLoading: boolean; custError: string | null; onRetry: () => void;
  pipeData: ReturnType<typeof usePipeline>;
  onCustClick: (id: string) => void;
}) {
  const [showLost, setShowLost] = useState(false)
  const [lostItems, setLostItems] = useState<api.PipelineItem[]>([])
  const [lostLoading, setLostLoading] = useState(false)
  const [editingLostId, setEditingLostId] = useState<number | null>(null)
  const [editLostReason, setEditLostReason] = useState('')
  const [showWon, setShowWon] = useState(false)
  const [wonItems, setWonItems] = useState<api.PipelineItem[]>([])
  const [wonLoading, setWonLoading] = useState(false)
  const [showAddForm, setShowAddForm] = useState(false)
  const [newPipeCustId, setNewPipeCustId] = useState('')
  const [newPipeName, setNewPipeName] = useState('')
  const [newPipeStage, setNewPipeStage] = useState('')
  const [newPipeAmount, setNewPipeAmount] = useState('')
  const [newPipeStageNum, setNewPipeStageNum] = useState(1)

  const activeCusts = customers.filter(c => !c.isGroup)
  const totalPipeItems = pipeData.stages.reduce((s, st) => s + (st.items?.length || 0), 0)

  // Load lost items when toggled
  const loadLostItems = async () => {
    setLostLoading(true)
    try {
      const res = await api.getLostPipelineItems()
      setLostItems(res.data)
    } catch { /* ignore */ }
    finally { setLostLoading(false) }
  }

  const loadWonItems = async () => {
    setWonLoading(true)
    try {
      const res = await api.getWonPipelineItems()
      setWonItems(res.data)
    } catch { /* ignore */ }
    finally { setWonLoading(false) }
  }

  const handleMarkLost = async (id: number, reason?: string) => {
    try {
      await api.markPipelineLost(id, reason)
      pipeData.reload()
    } catch (err) { console.error('Failed to mark lost:', err) }
  }

  const handleRestore = async (id: number) => {
    try {
      await api.restorePipeline(id)
      pipeData.reload()
      loadLostItems()
    } catch (err) { console.error('Failed to restore:', err) }
  }

  const handleSaveLostReason = async (id: number) => {
    try {
      await api.updatePipelineItem(id, { lostReason: editLostReason })
      setEditingLostId(null)
      loadLostItems()
    } catch (err) { console.error('Failed to save reason:', err) }
  }

  const handleAddPipeline = async () => {
    if (!newPipeCustId || !newPipeName.trim()) return
    try {
      await api.createPipelineItem({
        customerId: newPipeCustId,
        name: newPipeName.trim(),
        stage: newPipeStage,
        amount: newPipeAmount,
        pipeStage: newPipeStageNum,
      })
      setNewPipeCustId('')
      setNewPipeName('')
      setNewPipeStage('')
      setNewPipeAmount('')
      setNewPipeStageNum(1)
      setShowAddForm(false)
      pipeData.reload()
    } catch (err) { console.error('Failed to add pipeline:', err) }
  }

  const handleDeletePipeline = async (id: number, name: string) => {
    if (!confirm(`确定删除商机「${name}」吗？此操作不可撤销。`)) return
    try {
      await api.deletePipelineItem(id)
      pipeData.reload()
    } catch (err) { console.error('Failed to delete pipeline:', err) }
  }

  const handleStageChange = async (item: api.PipelineItem, value: string) => {
    if (!item.id) return
    try {
      if (value === 'win') {
        if (confirm(`确定将「${item.name}」标记为赢得吗？`)) {
          await api.markPipelineWin(item.id)
          pipeData.reload()
        }
      } else if (value === 'lost') {
        if (confirm(`确定将「${item.name}」标记为丢失吗？`)) {
          await handleMarkLost(item.id, '')
        }
      } else {
        await api.updatePipelineStage(item.id, Number(value))
        pipeData.reload()
      }
    } catch (err) { console.error('Failed to change stage:', err) }
  }

  const stageDescriptions = [
    '初次接触，了解需求',
    '确认需求和技术方案',
    '提交正式方案和报价',
    '价格/条款协商中',
    '合同签订在即',
    '执行交付和售后',
  ]

  return (
    <>
      <div className="page-header" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }} data-qoder-id="qel-page-header-4b200788" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-header-4b200788&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;page-header&quot;,&quot;loc&quot;:{&quot;line&quot;:1042,&quot;column&quot;:7}}">
        <div data-qoder-id="qel-div-36e1cf55" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-36e1cf55&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1043,&quot;column&quot;:9}}">
          <h1 className="page-title" data-qoder-id="qel-page-title-d265330b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-title-d265330b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;page-title&quot;,&quot;loc&quot;:{&quot;line&quot;:1044,&quot;column&quot;:11}}">Pipeline 汇总</h1>
          <p className="page-subtitle" data-qoder-id="qel-page-subtitle-d9d02de1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-subtitle-d9d02de1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;page-subtitle&quot;,&quot;loc&quot;:{&quot;line&quot;:1045,&quot;column&quot;:11}}">{activeCusts.reduce((s, c) => s + (c.pipeline?.length || 0), 0)} 个活跃商机</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setShowAddForm(!showAddForm)} style={{ display: 'flex', alignItems: 'center', gap: 4 }} data-qoder-id="qel-button-3c29abb8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-3c29abb8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1047,&quot;column&quot;:9}}">
          {showAddForm ? <X size={14}  data-qoder-id="qel-x-c8c665f1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-x-c8c665f1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;x&quot;,&quot;loc&quot;:{&quot;line&quot;:1048,&quot;column&quot;:26}}"/> : <Plus size={14}  data-qoder-id="qel-plus-7efcde66" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-plus-7efcde66&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;plus&quot;,&quot;loc&quot;:{&quot;line&quot;:1048,&quot;column&quot;:44}}"/>}
          {showAddForm ? '取消' : '添加商机'}
        </Button>
      </div>
      {showAddForm && (
        <div className="card" style={{ marginBottom: 16 }} data-qoder-id="qel-card-aee5851c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-aee5851c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:1053,&quot;column&quot;:9}}">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr auto', gap: 10, alignItems: 'end' }} data-qoder-id="qel-div-a28a60b8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a28a60b8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1054,&quot;column&quot;:11}}">
            <div data-qoder-id="qel-div-a58a6571" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a58a6571&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1055,&quot;column&quot;:13}}">
              <label style={{ fontSize: 12, color: 'var(--fg-tertiary)', display: 'block', marginBottom: 4 }} data-qoder-id="qel-label-0507adfa" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-label-0507adfa&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;label&quot;,&quot;loc&quot;:{&quot;line&quot;:1056,&quot;column&quot;:15}}">客户 *</label>
              <select className="search-input" value={newPipeCustId} onChange={e => setNewPipeCustId(e.target.value)} style={{ padding: '6px 10px' }} data-qoder-id="qel-search-input-4ec939ca" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-search-input-4ec939ca&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;search-input&quot;,&quot;loc&quot;:{&quot;line&quot;:1057,&quot;column&quot;:15}}">
                <option value="" data-qoder-id="qel-option-184317d2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-184317d2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1058,&quot;column&quot;:17}}">选择客户...</option>
                {activeCusts.map(c => <option key={c.id} value={c.id} data-qoder-id="qel-option-1b40ddf4" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-1b40ddf4&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1059,&quot;column&quot;:39}}">{c.name}</option>)}
              </select>
            </div>
            <div data-qoder-id="qel-div-a2882221" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a2882221&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1062,&quot;column&quot;:13}}">
              <label style={{ fontSize: 12, color: 'var(--fg-tertiary)', display: 'block', marginBottom: 4 }} data-qoder-id="qel-label-f8055aec" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-label-f8055aec&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;label&quot;,&quot;loc&quot;:{&quot;line&quot;:1063,&quot;column&quot;:15}}">项目名称 *</label>
              <input className="search-input" placeholder="如：900系列穿梭车" value={newPipeName} onChange={e => setNewPipeName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') handleAddPipeline() }}  data-qoder-id="qel-search-input-7e5a466a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-search-input-7e5a466a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;search-input&quot;,&quot;loc&quot;:{&quot;line&quot;:1064,&quot;column&quot;:15}}"/>
            </div>
            <div data-qoder-id="qel-div-a58826da" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a58826da&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1066,&quot;column&quot;:13}}">
              <label style={{ fontSize: 12, color: 'var(--fg-tertiary)', display: 'block', marginBottom: 4 }} data-qoder-id="qel-label-f7055959" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-label-f7055959&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;label&quot;,&quot;loc&quot;:{&quot;line&quot;:1067,&quot;column&quot;:15}}">阶段描述</label>
              <input className="search-input" placeholder="如：样机窗口期" value={newPipeStage} onChange={e => setNewPipeStage(e.target.value)}  data-qoder-id="qel-search-input-7b5a41b1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-search-input-7b5a41b1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;search-input&quot;,&quot;loc&quot;:{&quot;line&quot;:1068,&quot;column&quot;:15}}"/>
            </div>
            <div data-qoder-id="qel-div-a4882547" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a4882547&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1070,&quot;column&quot;:13}}">
              <label style={{ fontSize: 12, color: 'var(--fg-tertiary)', display: 'block', marginBottom: 4 }} data-qoder-id="qel-label-02056aaa" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-label-02056aaa&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;label&quot;,&quot;loc&quot;:{&quot;line&quot;:1071,&quot;column&quot;:15}}">金额</label>
              <input className="search-input" placeholder="如：~2M" value={newPipeAmount} onChange={e => setNewPipeAmount(e.target.value)}  data-qoder-id="qel-search-input-745a36ac" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-search-input-745a36ac&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;search-input&quot;,&quot;loc&quot;:{&quot;line&quot;:1072,&quot;column&quot;:15}}"/>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }} data-qoder-id="qel-div-1b850f05" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1b850f05&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1074,&quot;column&quot;:13}}">
              <select className="search-input" value={newPipeStageNum} onChange={e => setNewPipeStageNum(Number(e.target.value))} style={{ width: 100, padding: '6px 6px' }} data-qoder-id="qel-search-input-3bc49eb3" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-search-input-3bc49eb3&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;search-input&quot;,&quot;loc&quot;:{&quot;line&quot;:1075,&quot;column&quot;:15}}">
                {PIPE_STAGES.map(s => <option key={s.num} value={s.num} data-qoder-id="qel-option-8f485055" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-8f485055&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1076,&quot;column&quot;:39}}">{s.name}</option>)}
              </select>
              <Button onClick={handleAddPipeline} disabled={!newPipeCustId || !newPipeName.trim()} data-qoder-id="qel-button-ae244f00" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-ae244f00&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1078,&quot;column&quot;:15}}">添加</Button>
            </div>
          </div>
        </div>
      )}
      <DataState loading={custLoading} error={custError} onRetry={onRetry} data-qoder-id="qel-datastate-6e79d51d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-datastate-6e79d51d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;datastate&quot;,&quot;loc&quot;:{&quot;line&quot;:1083,&quot;column&quot;:7}}">
      {totalPipeItems === 0 && !showLost ? (
        <EmptyState icon={<GitBranch size={20} />} message="暂无商机数据" hint="客户档案中添加 Pipeline 项目后将在此显示"  data-qoder-id="qel-emptystate-b87f89f6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-emptystate-b87f89f6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;emptystate&quot;,&quot;loc&quot;:{&quot;line&quot;:1085,&quot;column&quot;:9}}"/>
      ) : (
      <div className="page-body" data-qoder-id="qel-page-body-288077f6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-body-288077f6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;page-body&quot;,&quot;loc&quot;:{&quot;line&quot;:1087,&quot;column&quot;:7}}">
        <div style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 16 }} data-qoder-id="qel-div-14850400" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-14850400&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1088,&quot;column&quot;:9}}">
          {PIPE_STAGES.map(stage => {
            const stageData = pipeData.stages.find(s => s.num === stage.num)
            const items = stageData?.items || []
            return (
              <div key={stage.num} className="pipe-col" data-qoder-id="qel-pipe-col-e288fc3d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipe-col-e288fc3d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;pipe-col&quot;,&quot;loc&quot;:{&quot;line&quot;:701,&quot;column&quot;:15}}">
                <div className="pipe-col-header" data-qoder-id="qel-pipe-col-header-c2e1899e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipe-col-header-c2e1899e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;pipe-col-header&quot;,&quot;loc&quot;:{&quot;line&quot;:702,&quot;column&quot;:17}}">
                  <div className="dot" style={{ background: stage.color }}  data-qoder-id="qel-dot-d77e02b5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-dot-d77e02b5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;dot&quot;,&quot;loc&quot;:{&quot;line&quot;:703,&quot;column&quot;:19}}"/>
                  <span className="pipe-col-title" data-qoder-id="qel-pipe-col-title-cfcc15cc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipe-col-title-cfcc15cc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;pipe-col-title&quot;,&quot;loc&quot;:{&quot;line&quot;:704,&quot;column&quot;:19}}">{stage.name}</span>
                  <span className="pipe-col-count" data-qoder-id="qel-pipe-col-count-0d7f358a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipe-col-count-0d7f358a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;pipe-col-count&quot;,&quot;loc&quot;:{&quot;line&quot;:705,&quot;column&quot;:19}}">{items.length}</span>
                </div>
                {/* Stage description */}
                <div style={{ fontSize: 11, color: 'var(--fg-muted)', padding: '0 12px 8px', lineHeight: 1.4 }} data-qoder-id="qel-div-1882cbb5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1882cbb5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1100,&quot;column&quot;:17}}">
                  {stageDescriptions[stage.num - 1]}
                </div>
                {items.map((item, i) => (
                  <div key={i} className="pipe-card" onClick={() => onCustClick(item.customerId || '')} data-qoder-id="qel-pipe-card-adad6b3c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipe-card-adad6b3c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;pipe-card&quot;,&quot;loc&quot;:{&quot;line&quot;:708,&quot;column&quot;:19}}">
                    <div className="pipe-card-title" data-qoder-id="qel-pipe-card-title-5d49ec4c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipe-card-title-5d49ec4c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;pipe-card-title&quot;,&quot;loc&quot;:{&quot;line&quot;:709,&quot;column&quot;:21}}">{item.name}</div>
                    <div className="pipe-card-cust" data-qoder-id="qel-pipe-card-cust-49393779" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipe-card-cust-49393779&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;pipe-card-cust&quot;,&quot;loc&quot;:{&quot;line&quot;:710,&quot;column&quot;:21}}">{item.customerName || ''}</div>
                    {item.stage && <div style={{ fontSize: 11, color: 'var(--fg-tertiary)', marginTop: 4 }} data-qoder-id="qel-div-b9faa274" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-b9faa274&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:711,&quot;column&quot;:36}}">{item.stage}</div>}
                    {item.amount && <div className="pipe-card-amount" data-qoder-id="qel-pipe-card-amount-22094ff4" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipe-card-amount-22094ff4&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;pipe-card-amount&quot;,&quot;loc&quot;:{&quot;line&quot;:712,&quot;column&quot;:37}}">{item.amount}</div>}
                    {/* Stage dropdown with Win/Lost */}
                    <select
                      className="pipeline-stage-select"
                      value={item.pipeStage}
                      onChange={(e) => {
                        e.stopPropagation()
                        handleStageChange(item, e.target.value)
                      }}
                      onClick={e => e.stopPropagation()}
                     data-qoder-id="qel-pipeline-stage-select-c0e46198" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipeline-stage-select-c0e46198&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;pipeline-stage-select&quot;,&quot;loc&quot;:{&quot;line&quot;:1319,&quot;column&quot;:21}}">
                      {PIPE_STAGES.map(s => (
                        <option key={s.num} value={s.num} data-qoder-id="qel-option-903b85f5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-903b85f5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1329,&quot;column&quot;:25}}">{s.name}</option>
                      ))}
                      <option disabled data-qoder-id="qel-option-8d3b813c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-8d3b813c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1331,&quot;column&quot;:23}}">─────────</option>
                      <option value="win" data-qoder-id="qel-option-8e3b82cf" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-8e3b82cf&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1332,&quot;column&quot;:23}}">Win - 赢得商机</option>
                      <option value="lost" data-qoder-id="qel-option-8b3b7e16" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-8b3b7e16&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1333,&quot;column&quot;:23}}">Lost - 丢失商机</option>
                    </select>
                  </div>
                ))}
              </div>
            )
          })}
        </div>

        {/* Lost Pipeline Items Section */}
        <div style={{ marginTop: 24 }} data-qoder-id="qel-div-17808b8b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-17808b8b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1176,&quot;column&quot;:9}}">
          <button
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px',
              background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
              cursor: 'pointer', fontSize: 13, fontWeight: 500, color: 'var(--fg-secondary)',
            }}
            onClick={() => { setShowLost(!showLost); if (!showLost && lostItems.length === 0) loadLostItems() }}
           data-qoder-id="qel-button-10080b74" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-10080b74&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1177,&quot;column&quot;:11}}">
            <AlertTriangle size={14} style={{ color: 'var(--status-warning)' }}  data-qoder-id="qel-alerttriangle-01918272" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-alerttriangle-01918272&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;alerttriangle&quot;,&quot;loc&quot;:{&quot;line&quot;:1185,&quot;column&quot;:13}}"/>
            丢失商机 {lostItems.length > 0 && <span style={{ color: 'var(--fg-muted)' }} data-qoder-id="qel-span-427466d9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-427466d9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1186,&quot;column&quot;:43}}">({lostItems.length})</span>}
            {showLost ? <ChevronDown size={14}  data-qoder-id="qel-chevrondown-708dc21c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-chevrondown-708dc21c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;chevrondown&quot;,&quot;loc&quot;:{&quot;line&quot;:1187,&quot;column&quot;:25}}"/> : <ChevronRight size={14}  data-qoder-id="qel-chevronright-639ebe9d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-chevronright-639ebe9d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;chevronright&quot;,&quot;loc&quot;:{&quot;line&quot;:1187,&quot;column&quot;:53}}"/>}
          </button>
          {showLost && (
            <div style={{ marginTop: 12 }} data-qoder-id="qel-div-a57d997e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a57d997e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1190,&quot;column&quot;:13}}">
              {lostLoading ? (
                <div style={{ padding: 20, color: 'var(--fg-muted)', fontSize: 13 }} data-qoder-id="qel-div-a67d9b11" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a67d9b11&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1192,&quot;column&quot;:17}}">加载中...</div>
              ) : lostItems.length === 0 ? (
                <div style={{ padding: 20, color: 'var(--fg-muted)', fontSize: 13 }} data-qoder-id="qel-div-a37d9658" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a37d9658&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1194,&quot;column&quot;:17}}">暂无丢失商机</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }} data-qoder-id="qel-div-a47d97eb" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a47d97eb&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1196,&quot;column&quot;:17}}">
                  {lostItems.map(item => (
                    <div key={item.id} className="card" style={{ opacity: 0.7, borderLeft: '3px solid var(--status-danger)' }} data-qoder-id="qel-card-40f1a3e5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-40f1a3e5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:1198,&quot;column&quot;:21}}">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }} data-qoder-id="qel-div-a27d94c5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a27d94c5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1199,&quot;column&quot;:23}}">
                        <div style={{ flex: 1 }} data-qoder-id="qel-div-a37b57c1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a37b57c1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1200,&quot;column&quot;:25}}">
                          <div style={{ fontSize: 13, fontWeight: 600 }} data-qoder-id="qel-div-a27b562e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a27b562e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1201,&quot;column&quot;:27}}">{item.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--fg-tertiary)', marginTop: 2 }} data-qoder-id="qel-div-a17b549b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a17b549b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1202,&quot;column&quot;:27}}">{item.customerName}</div>
                          {editingLostId === item.id ? (
                            <div style={{ marginTop: 6 }} data-qoder-id="qel-div-a07b5308" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a07b5308&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1204,&quot;column&quot;:29}}">
                              <textarea
                                value={editLostReason}
                                onChange={e => setEditLostReason(e.target.value)}
                                placeholder="丢失原因..."
                                style={{ width: '100%', minHeight: 48, padding: '6px 10px', fontSize: 12, fontFamily: 'var(--font-sans)', color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', resize: 'vertical', outline: 'none' }}
                               data-qoder-id="qel-textarea-bff3403d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-textarea-bff3403d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;textarea&quot;,&quot;loc&quot;:{&quot;line&quot;:1205,&quot;column&quot;:31}}"/>
                              <div style={{ display: 'flex', gap: 4, marginTop: 4 }} data-qoder-id="qel-div-a67b5c7a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a67b5c7a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1211,&quot;column&quot;:31}}">
                                <Button variant="default" size="sm" onClick={() => handleSaveLostReason(item.id!)} data-qoder-id="qel-button-432e33eb" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-432e33eb&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1212,&quot;column&quot;:33}}">保存</Button>
                                <Button variant="outline" size="sm" onClick={() => setEditingLostId(null)} data-qoder-id="qel-button-422e3258" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-422e3258&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1213,&quot;column&quot;:33}}">取消</Button>
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }} data-qoder-id="qel-div-9b7b4b29" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9b7b4b29&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1217,&quot;column&quot;:29}}">
                              <div style={{ fontSize: 11, color: 'var(--status-danger)', flex: 1 }} data-qoder-id="qel-div-9a7b4996" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9a7b4996&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1218,&quot;column&quot;:31}}">{item.lostReason ? `原因: ${item.lostReason}` : '暂无原因'}</div>
                              <Button variant="ghost" size="sm" onClick={() => { setEditingLostId(item.id!); setEditLostReason(item.lostReason || '') }} data-qoder-id="qel-button-432bf554" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-432bf554&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1219,&quot;column&quot;:31}}">
                                <Edit3 size={12}  data-qoder-id="qel-edit3-1833df5f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-edit3-1833df5f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;edit3&quot;,&quot;loc&quot;:{&quot;line&quot;:1220,&quot;column&quot;:33}}"/>
                              </Button>
                            </div>
                          )}
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => handleRestore(item.id!)} data-qoder-id="qel-button-452bf87a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-452bf87a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1225,&quot;column&quot;:25}}">恢复</Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Won Pipeline Items Section */}
        <div style={{ marginTop: 12 }} data-qoder-id="qel-div-a0791471" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a0791471&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1236,&quot;column&quot;:9}}">
          <button
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px',
              background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
              cursor: 'pointer', fontSize: 13, fontWeight: 500, color: 'var(--fg-secondary)',
            }}
            onClick={() => { setShowWon(!showWon); if (!showWon && wonItems.length === 0) loadWonItems() }}
           data-qoder-id="qel-button-93008ae8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-93008ae8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1237,&quot;column&quot;:11}}">
            <CheckSquare size={14} style={{ color: 'var(--status-success)' }}  data-qoder-id="qel-checksquare-87cc36fb" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-checksquare-87cc36fb&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;checksquare&quot;,&quot;loc&quot;:{&quot;line&quot;:1245,&quot;column&quot;:13}}"/>
            赢得商机 {wonItems.length > 0 && <span style={{ color: 'var(--fg-muted)' }} data-qoder-id="qel-span-d36f3aee" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-d36f3aee&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1246,&quot;column&quot;:42}}">({wonItems.length})</span>}
            {showWon ? <ChevronDown size={14}  data-qoder-id="qel-chevrondown-ed8876b5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-chevrondown-ed8876b5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;chevrondown&quot;,&quot;loc&quot;:{&quot;line&quot;:1247,&quot;column&quot;:24}}"/> : <ChevronRight size={14}  data-qoder-id="qel-chevronright-d4a3edae" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-chevronright-d4a3edae&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;chevronright&quot;,&quot;loc&quot;:{&quot;line&quot;:1247,&quot;column&quot;:52}}"/>}
          </button>
          {showWon && (
            <div style={{ marginTop: 12 }} data-qoder-id="qel-div-967904b3" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-967904b3&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1250,&quot;column&quot;:13}}">
              {wonLoading ? (
                <div style={{ padding: 20, color: 'var(--fg-muted)', fontSize: 13 }} data-qoder-id="qel-div-9776c7af" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9776c7af&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1252,&quot;column&quot;:17}}">加载中...</div>
              ) : wonItems.length === 0 ? (
                <div style={{ padding: 20, color: 'var(--fg-muted)', fontSize: 13 }} data-qoder-id="qel-div-9676c61c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9676c61c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1254,&quot;column&quot;:17}}">暂无赢得商机</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }} data-qoder-id="qel-div-9976cad5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9976cad5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1256,&quot;column&quot;:17}}">
                  {wonItems.map(item => (
                    <div key={item.id} className="card" style={{ opacity: 0.8, borderLeft: '3px solid var(--status-success)' }} data-qoder-id="qel-card-bdf92471" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-bdf92471&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:1258,&quot;column&quot;:21}}">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }} data-qoder-id="qel-div-9376c163" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9376c163&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1259,&quot;column&quot;:23}}">
                        <div style={{ flex: 1 }} data-qoder-id="qel-div-9276bfd0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9276bfd0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1260,&quot;column&quot;:25}}">
                          <div style={{ fontSize: 13, fontWeight: 600 }} data-qoder-id="qel-div-9576c489" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9576c489&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1261,&quot;column&quot;:27}}">{item.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--fg-tertiary)', marginTop: 2 }} data-qoder-id="qel-div-9476c2f6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9476c2f6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1262,&quot;column&quot;:27}}">{item.customerName}</div>
                          {item.amount && <div style={{ fontSize: 11, color: 'var(--status-success)', marginTop: 4 }} data-qoder-id="qel-div-9f76d447" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9f76d447&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1263,&quot;column&quot;:43}}">{item.amount}</div>}
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => handleRestore(item.id!)} data-qoder-id="qel-button-343d26d8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-343d26d8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1265,&quot;column&quot;:25}}">恢复</Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      )}
      </DataState>
    </>
  )
}
