import { useMemo, useState, type CSSProperties } from 'react'
import { motion } from 'framer-motion'
import { Plus, Search, Users, X } from 'lucide-react'
import * as api from '@/lib/api'
import type { Customer } from '@/lib/api'
import { cn, colorHex, daysSince, fmtK, priorityLabel } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { DataState, EmptyState } from '@/components/common/AppStates'

type QoderProps = {
  className?: string
  style?: CSSProperties
  'data-qoder-id'?: string
  'data-qoder-source'?: string
}

/* ════════════════════ CREATE CUSTOMER MODAL ════════════════════ */
function CreateCustomerModal({ onClose, onCreated, ...qoderProps }: { onClose: () => void; onCreated: () => void } & QoderProps) {
  const [name, setName] = useState('')
  const [industry, setIndustry] = useState('')
  const [color, setColor] = useState<'red' | 'orange' | 'green' | 'gray'>('gray')
  const [comp, setComp] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async () => {
    if (!name.trim()) { setError('请输入客户名称'); return }
    setSaving(true); setError('')
    try {
      await api.createCustomer({ name: name.trim(), color, industry, comp })
      onCreated()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '创建失败')
    } finally { setSaving(false) }
  }

  const inputStyle: CSSProperties = {
    width: '100%', padding: '8px 12px', fontSize: 14, fontFamily: 'var(--font-sans)',
    color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius-sm)', outline: 'none',
  }

  return (
    <div className={["modal-overlay", qoderProps.className].filter(Boolean).join(" ")} onClick={e => { if (e.target === e.currentTarget) onClose() }} style={qoderProps.style} data-qoder-id={qoderProps["data-qoder-id"]} data-qoder-source={qoderProps["data-qoder-source"]}>
      <div className="modal-panel" style={{ maxWidth: 480 }} data-qoder-id="qel-modal-panel-72711d5f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-panel-72711d5f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;modal-panel&quot;,&quot;loc&quot;:{&quot;line&quot;:535,&quot;column&quot;:7}}">
        <div className="modal-header" data-qoder-id="qel-modal-header-3beb2e9d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-header-3beb2e9d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;modal-header&quot;,&quot;loc&quot;:{&quot;line&quot;:536,&quot;column&quot;:9}}">
          <h2 className="modal-title" data-qoder-id="qel-modal-title-7e2c2544" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-title-7e2c2544&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;modal-title&quot;,&quot;loc&quot;:{&quot;line&quot;:537,&quot;column&quot;:11}}">新增客户</h2>
          <Button variant="ghost" size="icon" onClick={onClose} data-qoder-id="qel-button-3ee0ea63" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-3ee0ea63&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:538,&quot;column&quot;:11}}"><X size={18}  data-qoder-id="qel-x-a941c5c7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-x-a941c5c7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;x&quot;,&quot;loc&quot;:{&quot;line&quot;:538,&quot;column&quot;:65}}"/></Button>
        </div>
        {error && <div style={{ padding: '8px 12px', margin: '0 0 12px', background: 'var(--danger-bg, #fef2f2)', color: 'var(--status-danger)', borderRadius: 'var(--radius-sm)', fontSize: 13 }} data-qoder-id="qel-div-841672e0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-841672e0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:540,&quot;column&quot;:19}}">{error}</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }} data-qoder-id="qel-div-87167799" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-87167799&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:541,&quot;column&quot;:9}}">
          <div data-qoder-id="qel-div-86167606" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-86167606&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:542,&quot;column&quot;:11}}">
            <label style={{ fontSize: 13, fontWeight: 500, marginBottom: 4, display: 'block' }} data-qoder-id="qel-label-46920c9b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-label-46920c9b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;label&quot;,&quot;loc&quot;:{&quot;line&quot;:543,&quot;column&quot;:13}}">客户名称 *</label>
            <input style={inputStyle} value={name} onChange={e => setName(e.target.value)} placeholder="输入客户名称"  data-qoder-id="qel-input-f87e3a98" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-f87e3a98&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:544,&quot;column&quot;:13}}"/>
          </div>
          <div data-qoder-id="qel-div-8b167de5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-8b167de5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:546,&quot;column&quot;:11}}">
            <label style={{ fontSize: 13, fontWeight: 500, marginBottom: 4, display: 'block' }} data-qoder-id="qel-label-47920e2e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-label-47920e2e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;label&quot;,&quot;loc&quot;:{&quot;line&quot;:547,&quot;column&quot;:13}}">行业</label>
            <input style={inputStyle} value={industry} onChange={e => setIndustry(e.target.value)} placeholder="输入行业"  data-qoder-id="qel-input-f57e35df" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-f57e35df&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:548,&quot;column&quot;:13}}"/>
          </div>
          <div data-qoder-id="qel-div-8c167f78" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-8c167f78&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:550,&quot;column&quot;:11}}">
            <label style={{ fontSize: 13, fontWeight: 500, marginBottom: 4, display: 'block' }} data-qoder-id="qel-label-448fcade" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-label-448fcade&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;label&quot;,&quot;loc&quot;:{&quot;line&quot;:551,&quot;column&quot;:13}}">优先级</label>
            <select style={inputStyle} value={color} onChange={e => setColor(e.target.value as Customer['color'])} data-qoder-id="qel-select-3d254e59" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-select-3d254e59&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;select&quot;,&quot;loc&quot;:{&quot;line&quot;:552,&quot;column&quot;:13}}">
              <option value="red" data-qoder-id="qel-option-5606e06a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-5606e06a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:553,&quot;column&quot;:15}}">A类 · 重点攻坚</option>
              <option value="orange" data-qoder-id="qel-option-5706e1fd" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-5706e1fd&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:554,&quot;column&quot;:15}}">B类 · 稳步推进</option>
              <option value="green" data-qoder-id="qel-option-5006d6f8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-5006d6f8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:555,&quot;column&quot;:15}}">C类 · 培育拓展</option>
              <option value="gray" data-qoder-id="qel-option-5106d88b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-5106d88b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:556,&quot;column&quot;:15}}">D类 · 观察维护</option>
            </select>
          </div>
          <div data-qoder-id="qel-div-19138bd8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-19138bd8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:559,&quot;column&quot;:11}}">
            <label style={{ fontSize: 13, fontWeight: 500, marginBottom: 4, display: 'block' }} data-qoder-id="qel-label-478fcf97" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-label-478fcf97&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;label&quot;,&quot;loc&quot;:{&quot;line&quot;:560,&quot;column&quot;:13}}">竞品</label>
            <input style={inputStyle} value={comp} onChange={e => setComp(e.target.value)} placeholder="输入竞品名称"  data-qoder-id="qel-input-ef7bedd6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-input-ef7bedd6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;input&quot;,&quot;loc&quot;:{&quot;line&quot;:561,&quot;column&quot;:13}}"/>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }} data-qoder-id="qel-div-18138a45" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-18138a45&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:564,&quot;column&quot;:9}}">
          <Button variant="outline" onClick={onClose} data-qoder-id="qel-button-c3ecf4b5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-c3ecf4b5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:565,&quot;column&quot;:11}}">取消</Button>
          <Button variant="default" onClick={handleSubmit} disabled={saving || !name.trim()} data-qoder-id="qel-button-c2ecf322" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-c2ecf322&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CreateCustomerModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:566,&quot;column&quot;:11}}">
            {saving ? '创建中...' : '创建'}
          </Button>
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════ PAGE 2: CUSTOMERS ═════════════════════ */
export function CustomersPage({ customers, custLoading, custError, onRetry, onCustClick, onReload }: {
  customers: Customer[]; custLoading: boolean; custError: string | null; onRetry: () => void;
  onCustClick: (id: string) => void; onReload: () => void;
}) {
  const [showCreate, setShowCreate] = useState(false)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<'priority' | 'industry' | 'lastVisit' | 'revenue'>('priority')

  const sorted = useMemo(() => {
    const custs = customers.filter(c => !c.isGroup)
    const order: Record<Customer['color'], number> = { red: 0, orange: 1, green: 2, gray: 3 }
    const list = search ? custs.filter(c =>
      (c.name + (c.industry || '') + (c.comp || '')).toLowerCase().includes(search.toLowerCase())
    ) : [...custs]
    return list.sort((a, b) => {
      if (sort === 'industry') return (a.industry || '').localeCompare(b.industry || '') || order[a.color] - order[b.color]
      if (sort === 'lastVisit') {
        const da = a.lastVisit ? daysSince(a.lastVisit) : 999
        const db = b.lastVisit ? daysSince(b.lastVisit) : 999
        return da - db || order[a.color] - order[b.color]
      }
      if (sort === 'revenue') return (b.salesData?.CY_YTD || 0) - (a.salesData?.CY_YTD || 0)
      return order[a.color] - order[b.color]
    })
  }, [customers, search, sort])

  return (
    <>
      <div className="page-header" data-qoder-id="qel-page-header-8c7c8528" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-header-8c7c8528&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;page-header&quot;,&quot;loc&quot;:{&quot;line&quot;:481,&quot;column&quot;:7}}">
        <h1 className="page-title" data-qoder-id="qel-page-title-f3415d94" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-title-f3415d94&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;page-title&quot;,&quot;loc&quot;:{&quot;line&quot;:482,&quot;column&quot;:9}}">客户管理</h1>
        <p className="page-subtitle" data-qoder-id="qel-page-subtitle-856c7360" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-subtitle-856c7360&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;page-subtitle&quot;,&quot;loc&quot;:{&quot;line&quot;:483,&quot;column&quot;:9}}">{sorted.length} 个客户 · 按{
          { priority: '优先级', industry: '行业', lastVisit: '最近拜访', revenue: '营收' }[sort]
        }排序</p>
      </div>
      <DataState loading={custLoading} error={custError} onRetry={onRetry} data-qoder-id="qel-datastate-7b14dc1b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-datastate-7b14dc1b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;datastate&quot;,&quot;loc&quot;:{&quot;line&quot;:487,&quot;column&quot;:7}}">
      <div className="page-body" data-qoder-id="qel-page-body-36b0eda1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-body-36b0eda1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;page-body&quot;,&quot;loc&quot;:{&quot;line&quot;:488,&quot;column&quot;:7}}">
        {/* Search + Sort */}
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 28 }} data-qoder-id="qel-div-adb89643" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-adb89643&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:307,&quot;column&quot;:9}}">
          <div style={{ position: 'relative', flex: 1, maxWidth: 400 }} data-qoder-id="qel-div-aeb897d6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-aeb897d6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:308,&quot;column&quot;:11}}">
            <Search size={15} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--fg-muted)' }}  data-qoder-id="qel-search-74423b89" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-search-74423b89&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;search&quot;,&quot;loc&quot;:{&quot;line&quot;:309,&quot;column&quot;:13}}"/>
            <input className="search-input" placeholder="搜索客户..." value={search} onChange={e => setSearch(e.target.value)}  data-qoder-id="qel-search-input-e10f1eb3" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-search-input-e10f1eb3&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;search-input&quot;,&quot;loc&quot;:{&quot;line&quot;:310,&quot;column&quot;:13}}"/>
          </div>
          {search && <Button variant="ghost" size="sm" onClick={() => setSearch('')} data-qoder-id="qel-button-7695e267" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-7695e267&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:312,&quot;column&quot;:22}}">清除</Button>}
          <Button variant="outline" size="sm" onClick={() => setShowCreate(true)} data-qoder-id="qel-button-7da7368d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-7da7368d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:619,&quot;column&quot;:11}}"><Plus size={14}  data-qoder-id="qel-plus-ac480452" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-plus-ac480452&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;plus&quot;,&quot;loc&quot;:{&quot;line&quot;:619,&quot;column&quot;:83}}"/></Button>
          <div style={{ display: 'flex', gap: 4, marginLeft: 'auto' }} data-qoder-id="qel-div-b2b89e22" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-b2b89e22&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:313,&quot;column&quot;:11}}">
            {(['priority', 'industry', 'lastVisit', 'revenue'] as const).map(s => (
              <Button key={s} variant={sort === s ? 'default' : 'ghost'} size="sm"
                onClick={() => setSort(s)} data-qoder-id="qel-button-7895e58d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-7895e58d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:315,&quot;column&quot;:15}}">
                {{ priority: '优先级', industry: '行业', lastVisit: '拜访', revenue: '营收' }[s]}
              </Button>
            ))}
          </div>
        </div>

        {/* Customer Grid */}
        {sorted.length === 0 && <EmptyState icon={<Users size={20} />} message={search ? `未找到匹配"${search}"的客户` : '暂无客户数据'} hint={search ? '尝试更换关键词' : '请先添加客户'}  data-qoder-id="qel-emptystate-0a362379" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-emptystate-0a362379&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;emptystate&quot;,&quot;loc&quot;:{&quot;line&quot;:507,&quot;column&quot;:33}}"/>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }} data-qoder-id="qel-div-b4b8a148" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-b4b8a148&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:324,&quot;column&quot;:9}}">
          {sorted.map((c, i) => {
            const d = c.lastVisit ? daysSince(c.lastVisit) : 999
            return (
              <motion.div
                key={c.id}
                className="card-clickable"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03, duration: 0.2 }}
                onClick={() => onCustClick(c.id)}
               data-qoder-id="qel-card-clickable-cc54b199" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-clickable-cc54b199&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;card-clickable&quot;,&quot;loc&quot;:{&quot;line&quot;:328,&quot;column&quot;:15}}">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }} data-qoder-id="qel-div-b2badcb9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-b2badcb9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:336,&quot;column&quot;:17}}">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} data-qoder-id="qel-div-b1badb26" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-b1badb26&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:337,&quot;column&quot;:19}}">
                    <div className="dot" style={{ background: colorHex(c.color) }}  data-qoder-id="qel-dot-d4443acf" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-dot-d4443acf&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;dot&quot;,&quot;loc&quot;:{&quot;line&quot;:338,&quot;column&quot;:21}}"/>
                    <span style={{ fontSize: 14, fontWeight: 600 }} data-qoder-id="qel-span-e30b197c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-e30b197c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:339,&quot;column&quot;:21}}">{c.name}</span>
                  </div>
                  <span className={cn('badge', `badge-${c.color}`)} style={{ fontSize: 10 }} data-qoder-id="qel-span-e20b17e9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-e20b17e9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:341,&quot;column&quot;:19}}">
                    {priorityLabel(c.color)}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--fg-tertiary)', marginBottom: 12 }} data-qoder-id="qel-div-b5bae172" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-b5bae172&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:345,&quot;column&quot;:17}}">
                  {c.industry || '未分类'}{c.comp ? ` · 对手: ${c.comp}` : ''}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--fg-secondary)' }} data-qoder-id="qel-div-b4badfdf" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-b4badfdf&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:348,&quot;column&quot;:17}}">
                  <span data-qoder-id="qel-span-df0b1330" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-df0b1330&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:349,&quot;column&quot;:19}}">CY: {fmtK(c.salesData?.CY_YTD || 0)}</span>
                  <span data-qoder-id="qel-span-ee0b2acd" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-ee0b2acd&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:350,&quot;column&quot;:19}}">{c.pipeline?.length || 0} 商机</span>
                  <span data-qoder-id="qel-span-ed0b293a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-ed0b293a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:351,&quot;column&quot;:19}}">{d === 999 ? '未拜访' : `${d}天前拜访`}</span>
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>
      </DataState>
      {showCreate && <CreateCustomerModal onClose={() => setShowCreate(false)} onCreated={() => { onReload(); setShowCreate(false) }}  data-qoder-id="qel-createcustomermodal-bfcd09eb" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-createcustomermodal-bfcd09eb&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;CustomersPage&quot;,&quot;elementRole&quot;:&quot;createcustomermodal&quot;,&quot;loc&quot;:{&quot;line&quot;:667,&quot;column&quot;:22}}"/>}
    </>
  )
}
