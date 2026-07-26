import { useState, type Dispatch, type KeyboardEvent, type SetStateAction } from 'react'
import { AlertTriangle, BarChart3, CheckSquare, Clock, Edit3, GitBranch, StickyNote, Trash2 } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import * as api from '@/lib/api'
import { useBattleOverview } from '@/hooks/useCrmQueries'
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

  const fallback = overview?.actionFallback?.length ? overview.actionFallback : localFallback(todos)
  const analytics = overview?.analytics
  const revenueByYear = (analytics?.revenueByYear ?? []).map(row => row as { name: string; cy: number; py: number })
  const opportunityStages = (analytics?.opportunityStages ?? []).map(row => row as { stage: number; count: number })
  const riskCustomers = (analytics?.riskCustomers ?? []).map(row => row as { id: string; name: string; risk?: string })
  const coldCustomers = (analytics?.coldCustomers ?? []).map(row => row as { id: string; name: string; last_visit?: string })
  const kpis = overview?.kpis ?? {
    fiscalYearProgress: 0,
    activeCustomers: customers.filter(customer => !customer.isGroup).length,
    activeOpportunities: pipeStages.reduce((count, stage) => count + stage.count, 0),
    pendingTodos: todos.filter(todo => !todo.completed).length,
    riskSignals: customers.filter(customer => customer.risk).length,
  }

  const refreshOverview = () => {
    reloadOverview()
    onRetry()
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

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12, marginBottom: 20 }}>
          {[
            { label: '年度进度', value: `${kpis.fiscalYearProgress}%`, color: 'var(--accent)' },
            { label: '活跃客户', value: String(kpis.activeCustomers), color: 'var(--status-success)' },
            { label: '活跃商机', value: String(kpis.activeOpportunities), color: 'var(--status-warning)' },
            { label: '待办事项', value: String(kpis.pendingTodos), color: 'var(--status-info)' },
            { label: '风险信号', value: String(kpis.riskSignals), color: 'var(--status-danger)' },
          ].map(kpi => (
            <div key={kpi.label} className="kpi-card" style={{ '--kpi-color': kpi.color } as React.CSSProperties}>
              <div className="kpi-label">{kpi.label}</div>
              <div className="kpi-value">{kpi.value}</div>
            </div>
          ))}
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

        <section aria-labelledby="analytics-title">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <BarChart3 size={18} style={{ color: 'var(--accent)' }} />
            <h2 id="analytics-title" style={{ fontSize: 17, margin: 0 }}>详细统计</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20 }}>
            <div className="card"><h3 style={{ fontSize: 15, marginTop: 0 }}>年度收入</h3><div style={{ height: 220 }}><ResponsiveContainer><BarChart data={revenueByYear}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" hide /><YAxis /><Tooltip /><Bar dataKey="cy" fill="var(--accent)" /><Bar dataKey="py" fill="var(--status-info)" /></BarChart></ResponsiveContainer></div></div>
            <div className="card"><h3 style={{ fontSize: 15, marginTop: 0 }}>商机阶段</h3>{opportunityStages.length ? opportunityStages.map(stage => <div key={stage.stage} className="action-row"><span className="action-row-label">阶段 {stage.stage}</span><span className="action-row-meta">{stage.count}</span></div>) : <EmptyState icon={<GitBranch size={20} />} message="暂无活跃商机" />}</div>
            <div className="card"><h3 style={{ fontSize: 15, marginTop: 0 }}>风险客户</h3>{riskCustomers.length ? riskCustomers.map(customer => <button key={customer.id} type="button" className="action-row" onClick={() => onCustClick(customer.id)} style={{ background: 'transparent', border: 0, width: '100%', cursor: 'pointer', textAlign: 'left' }}><span className="dot dot-red" /><span className="action-row-label">{customer.name}</span><span className="action-row-meta">{customer.risk || '风险信号'}</span></button>) : <EmptyState icon={<AlertTriangle size={20} />} message="暂无风险客户" />}</div>
            <div className="card"><h3 style={{ fontSize: 15, marginTop: 0 }}>冷淡客户</h3>{coldCustomers.length ? coldCustomers.map(customer => <button key={customer.id} type="button" className="action-row" onClick={() => onCustClick(customer.id)} style={{ background: 'transparent', border: 0, width: '100%', cursor: 'pointer', textAlign: 'left' }}><Clock size={15} /><span className="action-row-label">{customer.name}</span><span className="action-row-meta">{customer.last_visit}</span></button>) : <EmptyState icon={<Clock size={20} />} message="暂无冷淡客户" />}</div>
          </div>
        </section>
      </div>
    </>
  )
}
