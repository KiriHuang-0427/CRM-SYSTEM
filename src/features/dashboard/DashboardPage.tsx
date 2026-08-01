import { useState, type Dispatch, type KeyboardEvent, type SetStateAction } from 'react'
import { AlertTriangle, BarChart3, CheckSquare, Edit3, GitBranch, Pencil, StickyNote, Trash2, X } from 'lucide-react'
import * as api from '@/lib/api'
import { useBattleOverview } from '@/hooks/useCrmQueries'
import { PIPE_STAGES } from '@/lib/data'
import type { BattleActionItem, Customer, PipelineStageSummary, Todo as TodoItem, TodoCategory } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { EmptyState, LoadError } from '@/components/common/AppStates'

type DashboardTodoData = {
  todos: TodoItem[]
  loading: boolean
  error: string | null
  reload: () => void
  setTodos: Dispatch<SetStateAction<TodoItem[]>>
}

type DashboardProps = {
  customers: Customer[]
  custLoading: boolean
  custError: string | null
  onRetry: () => void
  todos: TodoItem[]
  todoData: DashboardTodoData
  onCustClick: (id: string) => void
  pipeStages: PipelineStageSummary[]
}

const TODO_CATEGORY_LABELS: Record<TodoCategory, string> = {
  customer_followup: '客户跟进',
  internal: '内部事务',
  personal_review: '个人复盘',
}

// Format a revenue value in K with thousand separators, e.g. 12345.6 -> "12,346K".
const formatK = (value: number) => `${Math.round(value).toLocaleString()}K`

// Shared modal overlay style, matching the pattern used in AIHubPage.
const modalOverlayStyle: React.CSSProperties = {
  position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9000,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
}

const modalPanelStyle: React.CSSProperties = {
  width: '90%', maxWidth: 560, maxHeight: '80vh', borderRadius: 16,
  background: 'var(--bg-surface)', border: '1px solid var(--border)',
  display: 'flex', flexDirection: 'column', overflow: 'hidden',
}

const modalHeaderStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  padding: '16px 20px', borderBottom: '1px solid var(--border)',
}

function localFallback(todos: TodoItem[]): BattleActionItem[] {
  return todos
    .filter(todo => !todo.completed && (todo.category === 'internal' || todo.category === 'personal_review'))
    .map(todo => ({
      id: todo.id,
      kind: 'todo' as const,
      text: todo.text,
      category: todo.category,
      customerId: todo.customerId,
      dueAt: todo.deadline,
    }))
}

export function DashboardPage({ customers, custLoading, custError, onRetry, todos, todoData, onCustClick, pipeStages }: DashboardProps) {
  const { overview, loading: overviewLoading, error: overviewError, reload: reloadOverview } = useBattleOverview()
  const [newTodoText, setNewTodoText] = useState('')
  const [newTodoCategory, setNewTodoCategory] = useState<TodoCategory>('internal')
  const [todoAddError, setTodoAddError] = useState<string | null>(null)
  const [editingTodoId, setEditingTodoId] = useState<number | null>(null)
  const [editTodoText, setEditTodoText] = useState('')
  // KPI drill-down state: risk detail modal, stage detail modal, target editing.
  const [riskModalOpen, setRiskModalOpen] = useState(false)
  const [stageModal, setStageModal] = useState<number | null>(null)
  const [editingTarget, setEditingTarget] = useState(false)
  const [targetInput, setTargetInput] = useState('')

  const fallback = overview?.actionFallback?.length ? overview.actionFallback : localFallback(todos)
  const analytics = overview?.analytics
  const revenueByYear = analytics?.revenueByYear ?? []
  const opportunityStages = analytics?.opportunityStages ?? []
  const opportunitiesByStage = analytics?.opportunitiesByStage ?? {}
  const riskCustomers = analytics?.riskCustomers ?? []
  const kpis = overview?.kpis ?? {
    fiscalYearProgress: 0,
    fiscalYearRevenue: 0,
    fiscalYearTarget: 15000,
    activeCustomers: customers.filter(customer => !customer.isGroup).length,
    activeOpportunities: pipeStages.reduce((count, stage) => count + stage.count, 0),
    pendingTodos: todos.filter(todo => !todo.completed).length,
    riskSignals: customers.filter(customer => customer.risk).length,
  }

  const refreshOverview = () => {
    reloadOverview()
    onRetry()
  }

  // Save the editable fiscal year target (unit: K) to app_settings.
  const handleSaveTarget = async () => {
    const value = Number(targetInput)
    setEditingTarget(false)
    if (!Number.isFinite(value) || value <= 0 || value === kpis.fiscalYearTarget) return
    try {
      await api.updateDashboardSettings(value)
      reloadOverview()
    } catch (error) {
      console.error('Failed to update fiscal year target:', error)
    }
  }

  const handleAddTodo = async (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || !newTodoText.trim()) return
    const submittedText = newTodoText.trim()
    const tempId = Date.now()
    const optimistic: TodoItem = {
      id: tempId,
      text: submittedText,
      category: newTodoCategory,
      completed: false,
      createdAt: new Date().toISOString(),
    }
    setTodoAddError(null)
    setNewTodoText('')
    todoData.setTodos(current => [optimistic, ...current])
    try {
      const result = await api.createTodo({ text: optimistic.text, category: optimistic.category })
      todoData.setTodos(current => current.map(todo => todo.id === tempId ? result.data : todo))
      reloadOverview()
    } catch (error) {
      console.error('Failed to add todo:', error)
      todoData.setTodos(current => current.filter(todo => todo.id !== tempId))
      setNewTodoText(submittedText)
      setTodoAddError('待办保存失败，请重试')
    }
  }

  const handleToggleTodo = async (todo: TodoItem) => {
    todoData.setTodos(current => current.map(item => item.id === todo.id ? { ...item, completed: !todo.completed } : item))
    try {
      await api.updateTodo(todo.id, { completed: !todo.completed })
      reloadOverview()
    } catch (error) {
      console.error('Failed to toggle todo:', error)
      todoData.setTodos(current => current.map(item => item.id === todo.id ? { ...item, completed: todo.completed } : item))
    }
  }

  const handleDeleteTodo = async (id: number) => {
    const backup = todoData.todos
    todoData.setTodos(current => current.filter(todo => todo.id !== id))
    try {
      await api.deleteTodo(id)
      reloadOverview()
    } catch (error) {
      console.error('Failed to delete todo:', error)
      todoData.setTodos(backup)
    }
  }

  const handleEditTodo = async (todo: TodoItem) => {
    const text = editTodoText.trim()
    setEditingTodoId(null)
    setEditTodoText('')
    if (!text || text === todo.text) return
    todoData.setTodos(current => current.map(item => item.id === todo.id ? { ...item, text } : item))
    try {
      await api.updateTodo(todo.id, { text })
      reloadOverview()
    } catch (error) {
      console.error('Failed to edit todo:', error)
      todoData.setTodos(current => current.map(item => item.id === todo.id ? { ...item, text: todo.text } : item))
    }
  }

  const maxRevenue = Math.max(...revenueByYear.map(row => Math.max(row.cy, row.py)), 1)
  const stageModalDetails = stageModal !== null ? opportunitiesByStage[stageModal] ?? [] : []
  const stageModalInfo = stageModal !== null ? PIPE_STAGES.find(stage => stage.num === stageModal) : null

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">{overviewLoading ? '加载战情' : '战情总览'}</h1>
        <p className="page-subtitle">聚焦今天必须推进的客户战役与待处理行动。</p>
      </div>

      <div className="page-body">
        {(overviewError || custError) && (
          <div className="card" role="alert" style={{ marginBottom: 16, borderColor: 'var(--status-warning)' }}>
            <AlertTriangle size={16} style={{ color: 'var(--status-warning)', verticalAlign: 'text-bottom', marginRight: 8 }} />
            {overviewError || custError}
            <Button variant="ghost" size="sm" onClick={refreshOverview} style={{ marginLeft: 8 }}>重试</Button>
          </div>
        )}
        {overview?.sourceErrors.map(error => (
          <div key={error} className="card" role="alert" style={{ marginBottom: 12, borderColor: 'var(--status-warning)', fontSize: 13 }}>
            <AlertTriangle size={14} style={{ color: 'var(--status-warning)', verticalAlign: 'text-bottom', marginRight: 8 }} />
            {error}
          </div>
        ))}

        {/* ── KPI cards ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12, marginBottom: 20 }}>
          {/* Annual progress: percentage + revenue/target values, target editable */}
          <div className="kpi-card" style={{ '--kpi-color': 'var(--accent)' } as React.CSSProperties}>
            <div className="kpi-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              年度进度
              <button
                type="button"
                aria-label="修改年度目标"
                onClick={() => { setTargetInput(String(kpis.fiscalYearTarget)); setEditingTarget(true) }}
                style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 0, color: 'var(--fg-tertiary)', lineHeight: 1 }}
              >
                <Pencil size={12} />
              </button>
            </div>
            <div className="kpi-value">{kpis.fiscalYearProgress}%</div>
            {editingTarget ? (
              <input
                className="search-input"
                autoFocus
                aria-label="年度目标值（K）"
                value={targetInput}
                onChange={event => setTargetInput(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') void handleSaveTarget(); if (event.key === 'Escape') setEditingTarget(false) }}
                onBlur={() => setEditingTarget(false)}
                style={{ marginTop: 4, padding: '2px 6px', fontSize: 12, width: '100%' }}
              />
            ) : (
              <div style={{ fontSize: 12, color: 'var(--fg-tertiary)', marginTop: 4 }}>
                {formatK(kpis.fiscalYearRevenue)} / {formatK(kpis.fiscalYearTarget)}
              </div>
            )}
          </div>

          {[
            { label: '活跃客户', value: String(kpis.activeCustomers), color: 'var(--status-success)' },
            { label: '活跃商机', value: String(kpis.activeOpportunities), color: 'var(--status-warning)' },
            { label: '待办事项', value: String(kpis.pendingTodos), color: 'var(--status-info)' },
          ].map(kpi => (
            <div key={kpi.label} className="kpi-card" style={{ '--kpi-color': kpi.color } as React.CSSProperties}>
              <div className="kpi-label">{kpi.label}</div>
              <div className="kpi-value">{kpi.value}</div>
            </div>
          ))}

          {/* Risk signals: click to open detail modal */}
          <button
            type="button"
            className="kpi-card"
            onClick={() => setRiskModalOpen(true)}
            style={{ '--kpi-color': 'var(--status-danger)', cursor: 'pointer', textAlign: 'left', font: 'inherit' } as React.CSSProperties}
            aria-label={`风险信号 ${kpis.riskSignals} 个，点击查看详情`}
          >
            <div className="kpi-label">风险信号</div>
            <div className="kpi-value">{kpis.riskSignals}</div>
            <div style={{ fontSize: 12, color: 'var(--fg-tertiary)', marginTop: 4 }}>点击查看详情</div>
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20, marginBottom: 28 }}>
          <section className="card" aria-labelledby="battle-queue-title">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <GitBranch size={17} style={{ color: 'var(--accent)' }} />
              <h2 id="battle-queue-title" style={{ fontSize: 16, margin: 0 }}>今日作战队列</h2>
            </div>
            {overviewLoading || custLoading ? <div className="muted">正在加载战情...</div> : overview?.battleQueue.length ? (
              <div style={{ display: 'grid', gap: 8 }}>
                {overview.battleQueue.map(item => (
                  <button key={item.customerId} type="button" className="action-row" onClick={() => onCustClick(item.customerId)} style={{ cursor: 'pointer', textAlign: 'left', width: '100%', background: 'transparent', border: 0 }}>
                    <span className={`dot ${item.signal === 'risk' || item.signal === 'overdue_todo' ? 'dot-red' : 'dot-orange'}`} />
                    <span className="action-row-label">{item.customerName}</span>
                    <span className="action-row-meta">{item.reason}</span>
                    <span style={{ display: 'block', gridColumn: '2 / -1', fontSize: 13, color: 'var(--text-secondary)' }}>{item.nextAction}</span>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState icon={<GitBranch size={20} />} message="暂无客户战役" hint="行动清单仍可处理未关联事项。" />
            )}
          </section>

          <section className="card" aria-labelledby="action-fallback-title">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <CheckSquare size={17} style={{ color: 'var(--accent)' }} />
              <h2 id="action-fallback-title" style={{ fontSize: 16, margin: 0 }}>行动清单</h2>
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <select className="search-input" aria-label="待办分类" value={newTodoCategory} onChange={event => setNewTodoCategory(event.target.value as TodoCategory)} style={{ width: 112 }}>
                {(Object.keys(TODO_CATEGORY_LABELS) as TodoCategory[]).map(category => <option key={category} value={category}>{TODO_CATEGORY_LABELS[category]}</option>)}
              </select>
              <input className="search-input" value={newTodoText} onChange={event => setNewTodoText(event.target.value)} onKeyDown={handleAddTodo} placeholder="输入待办事项" />
            </div>
            {todoAddError && <div role="alert" style={{ color: 'var(--status-danger)', marginBottom: 10, fontSize: 13 }}>{todoAddError}</div>}
            <LoadError error={todoData.error} onRetry={todoData.reload} compact={fallback.length > 0} />
            {fallback.length ? <div style={{ display: 'grid', gap: 6 }}>
              {fallback.map(item => {
                if (item.kind === 'note') {
                  return <div key={item.id} className="action-row"><StickyNote size={15} /><span className="action-row-label">{item.text}</span><span className="action-row-meta">未关联速记</span></div>
                }
                const todo = todos.find(candidate => candidate.id === item.id) ?? {
                  id: Number(item.id), text: item.text, category: item.category ?? 'internal', completed: false, createdAt: '', customerId: item.customerId,
                }
                return <div key={item.id} className="action-row" style={{ gap: 8 }}>
                  <button type="button" aria-label={`完成 ${todo.text}`} onClick={() => handleToggleTodo(todo)} style={{ width: 18, height: 18, padding: 0, border: '2px solid var(--accent)', background: 'transparent', cursor: 'pointer' }} />
                  {editingTodoId === todo.id ? <input className="search-input" autoFocus value={editTodoText} onChange={event => setEditTodoText(event.target.value)} onBlur={() => handleEditTodo(todo)} onKeyDown={event => { if (event.key === 'Enter') handleEditTodo(todo); if (event.key === 'Escape') setEditingTodoId(null) }} /> : <span className="action-row-label">{todo.text}</span>}
                  <span className="action-row-meta">{TODO_CATEGORY_LABELS[todo.category]}{item.overdue ? ' · 已逾期' : ''}</span>
                  <button type="button" aria-label={`编辑 ${todo.text}`} onClick={() => { setEditingTodoId(todo.id); setEditTodoText(todo.text) }} style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 2 }}><Edit3 size={15} /></button>
                  <button type="button" aria-label={`删除 ${todo.text}`} onClick={() => handleDeleteTodo(todo.id)} style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 2, color: 'var(--status-danger)' }}><Trash2 size={15} /></button>
                </div>
              })}
            </div> : <EmptyState icon={<CheckSquare size={20} />} message="暂无行动事项" hint="可在上方新增内部事务或个人复盘。" />}
          </section>
        </div>

        {/* ── Analytics: customer revenue comparison + opportunity stages ── */}
        <section aria-labelledby="analytics-title">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <BarChart3 size={18} style={{ color: 'var(--accent)' }} />
            <h2 id="analytics-title" style={{ fontSize: 17, margin: 0 }}>详细统计</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20 }}>
            {/* Customer revenue: horizontal bars, customers on Y axis, scrollable */}
            <div className="card">
              <h3 style={{ fontSize: 15, marginTop: 0 }}>客户收入对比 <span style={{ fontSize: 12, color: 'var(--fg-tertiary)', fontWeight: 400 }}>（单位 K）</span></h3>
              {revenueByYear.length ? (
                <div style={{ maxHeight: 400, overflowY: 'auto', display: 'grid', gap: 12, paddingRight: 4 }}>
                  {revenueByYear.map(row => (
                    <div key={row.name}>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{row.name}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                        <span style={{ fontSize: 11, color: 'var(--fg-tertiary)', width: 28, flexShrink: 0 }}>今年</span>
                        <div style={{ flex: 1, background: 'var(--bg-elevated)', borderRadius: 4, height: 14, overflow: 'hidden' }}>
                          <div style={{ width: `${row.cy / maxRevenue * 100}%`, background: 'var(--accent)', height: '100%', borderRadius: 4, minWidth: row.cy > 0 ? 4 : 0, transition: 'width 0.3s' }} />
                        </div>
                        <span style={{ fontSize: 12, width: 64, textAlign: 'right', flexShrink: 0 }}>{formatK(row.cy)}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 11, color: 'var(--fg-tertiary)', width: 28, flexShrink: 0 }}>去年</span>
                        <div style={{ flex: 1, background: 'var(--bg-elevated)', borderRadius: 4, height: 14, overflow: 'hidden' }}>
                          <div style={{ width: `${row.py / maxRevenue * 100}%`, background: 'var(--status-info)', height: '100%', borderRadius: 4, minWidth: row.py > 0 ? 4 : 0, transition: 'width 0.3s' }} />
                        </div>
                        <span style={{ fontSize: 12, width: 64, textAlign: 'right', flexShrink: 0 }}>{formatK(row.py)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <EmptyState icon={<BarChart3 size={20} />} message="暂无收入数据" />}
            </div>

            {/* Opportunity stages: clickable rows with count + total amount */}
            <div className="card">
              <h3 style={{ fontSize: 15, marginTop: 0 }}>商机阶段</h3>
              {opportunityStages.length ? (
                <div style={{ display: 'grid', gap: 6 }}>
                  {opportunityStages.map(stage => {
                    const stageInfo = PIPE_STAGES.find(candidate => candidate.num === stage.stage)
                    const details = opportunitiesByStage[stage.stage] ?? []
                    const totalAmount = details.reduce((sum, detail) => sum + detail.amount, 0)
                    return (
                      <button key={stage.stage} type="button" className="action-row" onClick={() => setStageModal(stage.stage)} style={{ background: 'transparent', border: 0, width: '100%', cursor: 'pointer', textAlign: 'left' }}>
                        <span className="dot" style={{ background: stageInfo?.color ?? 'var(--fg-tertiary)' }} />
                        <span className="action-row-label">{stageInfo?.name ?? `阶段 ${stage.stage}`}</span>
                        <span className="action-row-meta">{stage.count} 个商机{totalAmount > 0 ? ` · ${formatK(totalAmount)}` : ''}</span>
                      </button>
                    )
                  })}
                </div>
              ) : <EmptyState icon={<GitBranch size={20} />} message="暂无活跃商机" />}
            </div>
          </div>
        </section>
      </div>

      {/* ── Risk signal detail modal ── */}
      {riskModalOpen && (
        <div style={modalOverlayStyle} onClick={() => setRiskModalOpen(false)}>
          <div style={modalPanelStyle} onClick={event => event.stopPropagation()} role="dialog" aria-label="风险信号详情">
            <div style={modalHeaderStyle}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={16} style={{ color: 'var(--status-danger)' }} />
                风险信号详情（{riskCustomers.length}）
              </h3>
              <button type="button" aria-label="关闭" onClick={() => setRiskModalOpen(false)} style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 2 }}><X size={18} /></button>
            </div>
            <div style={{ padding: '8px 20px 16px', overflowY: 'auto' }}>
              {riskCustomers.length ? riskCustomers.map(customer => (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => { setRiskModalOpen(false); onCustClick(customer.id) }}
                  style={{ display: 'block', width: '100%', textAlign: 'left', background: 'transparent', border: 0, borderBottom: '1px solid var(--border)', padding: '10px 0', cursor: 'pointer' }}
                >
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{customer.name}</div>
                  <div style={{ fontSize: 13, color: 'var(--fg-tertiary)', marginTop: 2 }}>{customer.risk}</div>
                </button>
              )) : <div className="muted" style={{ padding: '20px 0' }}>暂无风险客户</div>}
            </div>
          </div>
        </div>
      )}

      {/* ── Opportunity stage detail modal ── */}
      {stageModal !== null && (
        <div style={modalOverlayStyle} onClick={() => setStageModal(null)}>
          <div style={modalPanelStyle} onClick={event => event.stopPropagation()} role="dialog" aria-label={`${stageModalInfo?.name ?? '阶段'}商机明细`}>
            <div style={modalHeaderStyle}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="dot" style={{ background: stageModalInfo?.color ?? 'var(--fg-tertiary)' }} />
                {stageModalInfo?.name ?? `阶段 ${stageModal}`}（{stageModalDetails.length}）
              </h3>
              <button type="button" aria-label="关闭" onClick={() => setStageModal(null)} style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 2 }}><X size={18} /></button>
            </div>
            <div style={{ padding: '8px 20px 16px', overflowY: 'auto' }}>
              {stageModalDetails.length ? stageModalDetails.map(opportunity => (
                <button
                  key={opportunity.id}
                  type="button"
                  onClick={() => { setStageModal(null); onCustClick(opportunity.customerId) }}
                  style={{ display: 'block', width: '100%', textAlign: 'left', background: 'transparent', border: 0, borderBottom: '1px solid var(--border)', padding: '10px 0', cursor: 'pointer' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{opportunity.customerName}</span>
                    {opportunity.amount > 0 && <span style={{ fontSize: 12, color: 'var(--fg-tertiary)', flexShrink: 0 }}>{formatK(opportunity.amount)}</span>}
                  </div>
                  <div style={{ fontSize: 13, marginTop: 2 }}>{opportunity.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--fg-tertiary)', marginTop: 2 }}>
                    {opportunity.expectedCloseDate ? `预计成交 ${opportunity.expectedCloseDate}` : '未设预计成交日'}
                    {opportunity.nextAction ? ` · 下一步：${opportunity.nextAction}` : ''}
                  </div>
                </button>
              )) : <div className="muted" style={{ padding: '20px 0' }}>该阶段暂无商机</div>}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
