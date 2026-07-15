import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Archive,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  X,
  XCircle,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import * as api from '@/lib/api'
import type { OpportunityActivityType, PipelineItem } from '@/lib/api'
import {
  opportunityActivitiesQueryKey,
  opportunityQueryKey,
  useOpportunity,
  useOpportunityActivities,
} from '@/hooks/useCrmQueries'
import { PIPE_STAGES } from '@/lib/data'
import { Button } from '@/components/ui/button'

type OpportunityDetailPanelProps = {
  opportunityId: number | null
  onClose: () => void
  onUpdated?: () => void
}

type OpportunityForm = {
  name: string
  stage: string
  amount: string
  pipeStage: number
  note: string
  expectedCloseDate: string
  statusDescription: string
  probability: string
  nextAction: string
  blocker: string
  lostReason: string
}

type ManualActivityType = Extract<OpportunityActivityType, 'note' | 'next_action' | 'blocker' | 'review'>

function toForm(opportunity: PipelineItem): OpportunityForm {
  return {
    name: opportunity.name || '',
    stage: opportunity.stage || '',
    amount: opportunity.amount || '',
    pipeStage: opportunity.pipeStage || 1,
    note: opportunity.note || '',
    expectedCloseDate: opportunity.expectedCloseDate || '',
    statusDescription: opportunity.statusDescription || '',
    probability: String(opportunity.probability ?? 0),
    nextAction: opportunity.nextAction || '',
    blocker: opportunity.blocker || '',
    lostReason: opportunity.lostReason || '',
  }
}

function activityLabel(activityType: OpportunityActivityType) {
  const labels: Record<OpportunityActivityType, string> = {
    created: '创建',
    updated: '更新',
    stage_changed: '阶段变化',
    marked_won: '赢单',
    marked_lost: '丢单',
    restored: '恢复',
    archived: '归档',
    migrated: '迁移',
    note: '记录',
    next_action: '下一步',
    blocker: '阻碍',
    review: '复盘',
  }
  return labels[activityType]
}

function dateLabel(value: string) {
  if (!value) return '时间未知'
  return new Date(value.replace(' ', 'T')).toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function OpportunityDetailPanel({ opportunityId, onClose, onUpdated }: OpportunityDetailPanelProps) {
  const queryClient = useQueryClient()
  const { opportunity, loading, error, reload } = useOpportunity(opportunityId)
  const {
    activities,
    loading: activitiesLoading,
    error: activitiesError,
    reload: reloadActivities,
  } = useOpportunityActivities(opportunityId)
  const [draft, setDraft] = useState<{ opportunityId: number; form: OpportunityForm } | null>(null)
  const [saving, setSaving] = useState(false)
  const [action, setAction] = useState<string | null>(null)
  const [activityType, setActivityType] = useState<ManualActivityType>('note')
  const [activityDetail, setActivityDetail] = useState('')
  const [activitySaving, setActivitySaving] = useState(false)
  const [todoSaving, setTodoSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const form = opportunity?.id && draft?.opportunityId === opportunity.id
    ? draft.form
    : opportunity
      ? toForm(opportunity)
      : null

  const stageName = useMemo(
    () => PIPE_STAGES.find((stage) => stage.num === (form?.pipeStage || opportunity?.pipeStage))?.name || '未分配',
    [form?.pipeStage, opportunity?.pipeStage],
  )

  if (opportunityId === null) return null

  const invalidateOpportunity = async (updated?: PipelineItem) => {
    if (opportunityId === null) return
    if (updated) {
      queryClient.setQueryData(opportunityQueryKey(opportunityId), updated)
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['opportunities'] }),
      queryClient.invalidateQueries({ queryKey: ['customers'] }),
      queryClient.invalidateQueries({ queryKey: opportunityQueryKey(opportunityId) }),
      queryClient.invalidateQueries({ queryKey: opportunityActivitiesQueryKey(opportunityId) }),
    ])
    onUpdated?.()
  }

  const updateForm = <K extends keyof OpportunityForm>(key: K, value: OpportunityForm[K]) => {
    if (!opportunity?.id) return
    const currentOpportunityId = opportunity.id
    setDraft((current) => {
      const base = current && current.opportunityId === currentOpportunityId
        ? current.form
        : toForm(opportunity)
      return { opportunityId: currentOpportunityId, form: { ...base, [key]: value } }
    })
  }

  const handleSave = async () => {
    if (!form || !opportunityId || !form.name.trim()) return
    setSaving(true)
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      const response = await api.updatePipelineItem(opportunityId, {
        name: form.name.trim(),
        stage: form.stage,
        amount: form.amount,
        note: form.note,
        expectedCloseDate: form.expectedCloseDate,
        statusDescription: form.statusDescription,
        probability: Math.max(0, Math.min(100, Number(form.probability) || 0)),
        nextAction: form.nextAction,
        blocker: form.blocker,
        lostReason: form.lostReason,
      })
      setDraft({ opportunityId, form: toForm(response.data) })
      await invalidateOpportunity(response.data)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '保存商机失败')
    } finally {
      setSaving(false)
    }
  }

  const handleStageChange = async (value: number) => {
    if (!opportunityId || value === form?.pipeStage) return
    setAction('stage')
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      const response = await api.updatePipelineStage(opportunityId, value)
      setDraft({ opportunityId, form: toForm(response.data) })
      await invalidateOpportunity(response.data)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '更新阶段失败')
    } finally {
      setAction(null)
    }
  }

  const handleStatusAction = async (kind: 'win' | 'lost' | 'restore' | 'archive') => {
    if (!opportunityId) return
    if (kind === 'lost' && !confirm('确认将该商机标记为丢失吗？')) return
    if (kind === 'archive' && !confirm('确认归档该商机吗？历史时间线会保留。')) return
    setAction(kind)
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      const response = kind === 'win'
        ? await api.markPipelineWin(opportunityId)
        : kind === 'lost'
          ? await api.markPipelineLost(opportunityId, form?.lostReason || '')
          : kind === 'restore'
            ? await api.restorePipeline(opportunityId)
            : await api.deletePipelineItem(opportunityId).then(() => ({ data: { ...opportunity, isArchived: true } }))
      if (response.data && 'id' in response.data) setDraft({ opportunityId, form: toForm(response.data as PipelineItem) })
      await invalidateOpportunity(response.data && 'id' in response.data ? response.data as PipelineItem : undefined)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '更新商机状态失败')
    } finally {
      setAction(null)
    }
  }

  const handleAddActivity = async () => {
    if (!opportunityId || !activityDetail.trim()) return
    setActivitySaving(true)
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      await api.addOpportunityActivity(opportunityId, {
        activityType,
        detail: activityDetail,
        metadata: { source: 'manual-detail-panel' },
      })
      setActivityDetail('')
      await queryClient.invalidateQueries({ queryKey: opportunityActivitiesQueryKey(opportunityId) })
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '写入时间线失败')
    } finally {
      setActivitySaving(false)
    }
  }

  const handleCreateFollowup = async () => {
    if (!opportunity?.customerId || !form?.nextAction.trim()) return
    setTodoSaving(true)
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      await api.createTodo({
        text: `商机跟进：${form.nextAction.trim()}`,
        customerId: opportunity.customerId,
        opportunityId,
      })
      await queryClient.invalidateQueries({ queryKey: ['todos'] })
      setStatusMessage('已生成客户跟进待办')
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '生成跟进待办失败')
    } finally {
      setTodoSaving(false)
    }
  }

  const panelBody = loading ? (
    <div style={styles.centerState}><Loader2 size={18} className="animate-spin" /> 加载商机详情...</div>
  ) : error || !opportunity || !form ? (
    <div style={styles.centerState}>
      <div style={{ color: 'var(--status-danger)' }}>{error || '商机不存在或已归档'}</div>
      <Button variant="outline" size="sm" onClick={() => { void reload() }}><RefreshCw size={14} /> 重试</Button>
    </div>
  ) : (
    <div style={styles.content}>
      <section style={styles.section}>
        <div style={styles.sectionTitle}>概要</div>
        <div style={styles.grid}>
          <Field label="商机名称" value={form.name} onChange={(value) => updateForm('name', value)} wide />
          <Field label="客户" value={opportunity.customerName || opportunity.customerId || '-'} readOnly />
          <Field label="金额" value={form.amount} onChange={(value) => updateForm('amount', value)} />
          <Field label="概率 (%)" value={form.probability} type="number" min={0} max={100} onChange={(value) => updateForm('probability', value)} />
          <Field label="预计关闭" value={form.expectedCloseDate} type="date" onChange={(value) => updateForm('expectedCloseDate', value)} />
          <Field label="阶段说明" value={form.stage} onChange={(value) => updateForm('stage', value)} />
        </div>
        <label style={styles.label}>推进阶段</label>
        <select
          value={form.pipeStage}
          onChange={(event) => { void handleStageChange(Number(event.target.value)) }}
          style={styles.input}
          disabled={action === 'stage'}
        >
          {PIPE_STAGES.map((stage) => <option key={stage.num} value={stage.num}>{stage.name}</option>)}
        </select>
        <div style={styles.stageHint}>{stageName}</div>
      </section>

      <section style={styles.section}>
        <div style={styles.sectionTitle}>作战字段</div>
        <Field label="状态说明" value={form.statusDescription} onChange={(value) => updateForm('statusDescription', value)} />
        <div style={styles.actionField}>
          <TextArea label="下一步动作" value={form.nextAction} onChange={(value) => updateForm('nextAction', value)} />
          <Button variant="outline" size="sm" onClick={() => { void handleCreateFollowup() }} disabled={todoSaving || !form.nextAction.trim() || !opportunity.customerId}>
            {todoSaving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} 生成客户跟进待办
          </Button>
        </div>
        <TextArea label="当前阻碍" value={form.blocker} onChange={(value) => updateForm('blocker', value)} />
        <TextArea label="商机备注" value={form.note} onChange={(value) => updateForm('note', value)} />
        {opportunity.lost && <TextArea label="丢失原因" value={form.lostReason} onChange={(value) => updateForm('lostReason', value)} />}
        <Button onClick={() => { void handleSave() }} disabled={saving || !form.name.trim()}>
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} 保存商机
        </Button>
      </section>

      <section style={styles.section}>
        <div style={styles.sectionTitle}>状态操作</div>
        <div style={styles.actions}>
          {!opportunity.won && <Button variant="outline" size="sm" onClick={() => { void handleStatusAction('win') }} disabled={!!action}><CheckCircle2 size={14} /> 赢单</Button>}
          {!opportunity.lost && !opportunity.won && <Button variant="outline" size="sm" onClick={() => { void handleStatusAction('lost') }} disabled={!!action}><XCircle size={14} /> 丢单</Button>}
          {(opportunity.lost || opportunity.won) && <Button variant="outline" size="sm" onClick={() => { void handleStatusAction('restore') }} disabled={!!action}><RotateCcw size={14} /> 恢复</Button>}
          {!opportunity.isArchived && <Button variant="ghost" size="sm" onClick={() => { void handleStatusAction('archive') }} disabled={!!action}><Archive size={14} /> 归档</Button>}
        </div>
      </section>

      <section style={styles.section}>
        <div style={styles.sectionTitle}>时间线</div>
        <div style={styles.activityComposer}>
          <select value={activityType} onChange={(event) => setActivityType(event.target.value as ManualActivityType)} style={styles.input}>
            <option value="note">记录</option>
            <option value="next_action">下一步</option>
            <option value="blocker">阻碍</option>
            <option value="review">复盘</option>
          </select>
          <textarea
            value={activityDetail}
            onChange={(event) => setActivityDetail(event.target.value)}
            placeholder="记录一次客户动作、判断或复盘..."
            style={{ ...styles.input, minHeight: 68, resize: 'vertical' }}
          />
          <Button size="sm" onClick={() => { void handleAddActivity() }} disabled={activitySaving || !activityDetail.trim()}>
            {activitySaving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} 添加记录
          </Button>
        </div>
        {activitiesLoading ? (
          <div style={styles.muted}><Loader2 size={14} className="animate-spin" /> 加载时间线...</div>
        ) : activitiesError ? (
          <div style={styles.errorRow}>{activitiesError}<Button variant="ghost" size="sm" onClick={() => { void reloadActivities() }}>重试</Button></div>
        ) : activities.length === 0 ? (
          <div style={styles.muted}>暂无时间线记录</div>
        ) : (
          <div style={styles.timeline}>
            {activities.map((activity) => (
              <div key={activity.id} style={styles.timelineItem}>
                <div style={styles.timelineDot} />
                <div style={{ minWidth: 0 }}>
                  <div style={styles.timelineMeta}>{activityLabel(activity.activityType)} · {dateLabel(activity.createdAt)}</div>
                  <div style={styles.timelineDetail}>{activity.detail || '无详细内容'}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )

  return createPortal(
    <div style={styles.backdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <aside style={styles.panel} role="dialog" aria-modal="true" aria-label="商机详情">
        <header style={styles.header}>
          <div style={{ minWidth: 0 }}>
            <div style={styles.eyebrow}>商机详情</div>
            <h2 style={styles.title}>{opportunity?.name || '加载中'}</h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="关闭商机详情" title="关闭"><X size={16} /></Button>
        </header>
        {errorMessage && <div style={styles.errorBanner}>{errorMessage}</div>}
        {statusMessage && <div style={styles.statusBanner}>{statusMessage}</div>}
        {panelBody}
      </aside>
    </div>,
    document.body,
  )
}

function Field({ label, value, onChange, type = 'text', min, max, readOnly = false, wide = false }: {
  label: string; value: string; onChange?: (value: string) => void; type?: string; min?: number; max?: number; readOnly?: boolean; wide?: boolean;
}) {
  return (
    <label style={{ ...styles.field, ...(wide ? { gridColumn: '1 / -1' } : {}) }}>
      <span style={styles.label}>{label}</span>
      <input value={value} type={type} min={min} max={max} readOnly={readOnly} onChange={(event) => onChange?.(event.target.value)} style={styles.input} />
    </label>
  )
}

function TextArea({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label style={styles.field}>
      <span style={styles.label}>{label}</span>
      <textarea value={value} onChange={(event) => onChange(event.target.value)} style={{ ...styles.input, minHeight: 58, resize: 'vertical' }} />
    </label>
  )
}

const styles: Record<string, React.CSSProperties> = {
  backdrop: { position: 'fixed', inset: 0, zIndex: 100, display: 'flex', justifyContent: 'flex-end', background: 'rgba(15, 23, 42, 0.28)' },
  panel: { width: 'min(560px, 100vw)', height: '100%', overflowY: 'auto', paddingBottom: 'env(safe-area-inset-bottom, 0px)', background: 'var(--bg-card)', borderLeft: '1px solid var(--border)', boxShadow: '-12px 0 32px rgba(15, 23, 42, 0.18)' },
  header: { position: 'sticky', top: 0, zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, padding: '18px 20px', background: 'var(--bg-card)', borderBottom: '1px solid var(--border)' },
  eyebrow: { color: 'var(--fg-muted)', fontSize: 11, textTransform: 'uppercase' },
  title: { margin: '3px 0 0', color: 'var(--fg)', fontSize: 20, lineHeight: 1.25, overflowWrap: 'anywhere' },
  content: { padding: 20 },
  section: { paddingBottom: 20, marginBottom: 20, borderBottom: '1px solid var(--border)' },
  sectionTitle: { marginBottom: 12, color: 'var(--fg)', fontSize: 14, fontWeight: 700 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 },
  field: { display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 10, minWidth: 0 },
  actionField: { display: 'grid', gap: 6, marginBottom: 10 },
  label: { color: 'var(--fg-tertiary)', fontSize: 11 },
  input: { width: '100%', boxSizing: 'border-box', padding: '8px 10px', color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', font: 'inherit', fontSize: 13 },
  stageHint: { marginTop: 5, color: 'var(--fg-muted)', fontSize: 11 },
  actions: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  activityComposer: { display: 'grid', gap: 8, marginBottom: 16 },
  timeline: { display: 'grid', gap: 14 },
  timelineItem: { position: 'relative', display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr)', gap: 10 },
  timelineDot: { width: 8, height: 8, marginTop: 5, borderRadius: '50%', background: 'var(--status-info)' },
  timelineMeta: { color: 'var(--fg-muted)', fontSize: 11 },
  timelineDetail: { marginTop: 3, color: 'var(--fg-secondary)', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
  muted: { display: 'flex', alignItems: 'center', gap: 6, color: 'var(--fg-muted)', fontSize: 12 },
  errorRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, color: 'var(--status-danger)', fontSize: 12 },
  errorBanner: { margin: '12px 20px 0', padding: '9px 10px', color: 'var(--status-danger)', background: 'rgba(220, 38, 38, 0.08)', border: '1px solid rgba(220, 38, 38, 0.22)', borderRadius: 'var(--radius-sm)', fontSize: 12 },
  statusBanner: { margin: '12px 20px 0', padding: '9px 10px', color: 'var(--status-success)', background: 'rgba(22, 163, 74, 0.08)', border: '1px solid rgba(22, 163, 74, 0.22)', borderRadius: 'var(--radius-sm)', fontSize: 12 },
  centerState: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 240, padding: 20, color: 'var(--fg-muted)', fontSize: 13 },
}
