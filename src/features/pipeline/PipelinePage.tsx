import { useState } from 'react'
import {
  GitBranch,
  X,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  CheckSquare,
  Plus,
  Edit3,
} from 'lucide-react'
import { PIPE_STAGES } from '@/lib/data'
import * as api from '@/lib/api'
import type { Customer, PipelineStageSummary } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { DataState, EmptyState, LoadError } from '@/components/common/AppStates'
import { OpportunityDetailPanel } from './OpportunityDetailPanel'
/* ═══════════════════════ PAGE 3: PIPELINE ═════════════════════ */
export function PipelinePage({ customers, custLoading, custError, onRetry, pipeData }: {
  customers: Customer[]; custLoading: boolean; custError: string | null; onRetry: () => void;
  pipeData: { stages: PipelineStageSummary[]; loading: boolean; error: string | null; reload: () => void | Promise<void> };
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
  const [selectedOpportunityId, setSelectedOpportunityId] = useState<number | null>(null)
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

  const handleRestore = async (id: number, source: 'lost' | 'won') => {
    try {
      await api.restorePipeline(id)
      pipeData.reload()
      if (source === 'lost') await loadLostItems()
      else await loadWonItems()
    } catch (err) { console.error('Failed to restore:', err) }
  }

  const handleSaveLostReason = async (id: number) => {
    try {
      await api.updatePipelineItem(id, { lostReason: editLostReason })
      setEditingLostId(null)
      await pipeData.reload()
      await loadLostItems()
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
    } catch (err) { console.error('Failed to add opportunity:', err) }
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
          <h1 className="page-title" data-qoder-id="qel-page-title-d265330b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-title-d265330b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;page-title&quot;,&quot;loc&quot;:{&quot;line&quot;:1044,&quot;column&quot;:11}}">商机推进</h1>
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
      <DataState loading={custLoading || (pipeData.loading && pipeData.stages.length === 0)} error={custError} onRetry={onRetry} data-qoder-id="qel-datastate-6e79d51d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-datastate-6e79d51d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;datastate&quot;,&quot;loc&quot;:{&quot;line&quot;:1083,&quot;column&quot;:7}}">
      <LoadError error={pipeData.error} onRetry={pipeData.reload} compact={pipeData.stages.length > 0} />
      {pipeData.error && pipeData.stages.length === 0 ? null : totalPipeItems === 0 && !showLost ? (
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
                  <div
                    key={item.id || `${stage.num}-${i}`}
                    className="pipe-card"
                    role="button"
                    tabIndex={0}
                    onClick={() => { if (item.id) setSelectedOpportunityId(item.id) }}
                    onKeyDown={(event) => { if (event.key === 'Enter' && item.id) setSelectedOpportunityId(item.id) }}
                    data-qoder-id="qel-pipe-card-adad6b3c"
                    data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipe-card-adad6b3c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;pipe-card&quot;,&quot;loc&quot;:{&quot;line&quot;:708,&quot;column&quot;:19}}"
                  >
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
                    <div key={item.id} className="card" role="button" tabIndex={0} onClick={() => { if (item.id) setSelectedOpportunityId(item.id) }} onKeyDown={(event) => { if (event.key === 'Enter' && item.id) setSelectedOpportunityId(item.id) }} style={{ opacity: 0.7, borderLeft: '3px solid var(--status-danger)' }} data-qoder-id="qel-card-40f1a3e5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-40f1a3e5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:1198,&quot;column&quot;:21}}">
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
                        <Button variant="ghost" size="sm" onClick={(event) => { event.stopPropagation(); void handleRestore(item.id!, 'lost') }} data-qoder-id="qel-button-452bf87a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-452bf87a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1225,&quot;column&quot;:25}}">恢复</Button>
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
                    <div key={item.id} className="card" role="button" tabIndex={0} onClick={() => { if (item.id) setSelectedOpportunityId(item.id) }} onKeyDown={(event) => { if (event.key === 'Enter' && item.id) setSelectedOpportunityId(item.id) }} style={{ opacity: 0.8, borderLeft: '3px solid var(--status-success)' }} data-qoder-id="qel-card-bdf92471" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-bdf92471&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:1258,&quot;column&quot;:21}}">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }} data-qoder-id="qel-div-9376c163" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9376c163&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1259,&quot;column&quot;:23}}">
                        <div style={{ flex: 1 }} data-qoder-id="qel-div-9276bfd0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9276bfd0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1260,&quot;column&quot;:25}}">
                          <div style={{ fontSize: 13, fontWeight: 600 }} data-qoder-id="qel-div-9576c489" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9576c489&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1261,&quot;column&quot;:27}}">{item.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--fg-tertiary)', marginTop: 2 }} data-qoder-id="qel-div-9476c2f6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9476c2f6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1262,&quot;column&quot;:27}}">{item.customerName}</div>
                          {item.amount && <div style={{ fontSize: 11, color: 'var(--status-success)', marginTop: 4 }} data-qoder-id="qel-div-9f76d447" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-9f76d447&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1263,&quot;column&quot;:43}}">{item.amount}</div>}
                        </div>
                        <Button variant="ghost" size="sm" onClick={(event) => { event.stopPropagation(); void handleRestore(item.id!, 'won') }} data-qoder-id="qel-button-343d26d8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-343d26d8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1265,&quot;column&quot;:25}}">恢复</Button>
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
      <OpportunityDetailPanel
        opportunityId={selectedOpportunityId}
        onClose={() => setSelectedOpportunityId(null)}
        onUpdated={() => {
          pipeData.reload()
          if (showLost) void loadLostItems()
          if (showWon) void loadWonItems()
        }}
      />
    </>
  )
}
