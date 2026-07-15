import { useState, type CSSProperties, type Dispatch, type KeyboardEvent, type SetStateAction } from 'react'
import { AlertTriangle, BarChart3, CheckSquare, Clock, GitBranch, Trash2 } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, ResponsiveContainer } from 'recharts'
import { FY_TARGET, PIPE_STAGES } from '@/lib/data'
import * as api from '@/lib/api'
import type { Customer, PipelineStageSummary, Todo as TodoItem, TodoCategory } from '@/lib/api'
import { daysSince, fmtK } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { DataState, EmptyState, LoadError } from '@/components/common/AppStates'

type DashboardTodoData = {
  todos: TodoItem[]
  loading: boolean
  error: string | null
  reload: () => void
  setTodos: Dispatch<SetStateAction<TodoItem[]>>
}

const TODO_CATEGORY_LABELS: Record<TodoCategory, string> = {
  customer_followup: '客户跟进',
  internal: '内部事务',
  personal_review: '个人复盘',
}

/* ═══════════════════════ PAGE 1: DASHBOARD ═════════════════════ */
export function DashboardPage({ customers, custLoading, custError, onRetry, todos, todoData, onCustClick, pipeStages }: {
  customers: Customer[]; custLoading: boolean; custError: string | null; onRetry: () => void;
  todos: TodoItem[]; todoData: DashboardTodoData;
  onCustClick: (id: string) => void; pipeStages: PipelineStageSummary[];
}) {
  const [newTodoText, setNewTodoText] = useState('')
  const [editingTodoId, setEditingTodoId] = useState<number | null>(null)
  const [editTodoText, setEditTodoText] = useState('')
  const [todoFilter, setTodoFilter] = useState<'pending' | 'completed'>('pending')
  const [newTodoCategory, setNewTodoCategory] = useState<TodoCategory>('customer_followup')

  const activeCusts = customers.filter(c => !c.isGroup)
  const totalCY = activeCusts.reduce((s, c) => s + (c.salesData?.CY_YTD || 0), 0)
  const activeCount = activeCusts.filter(c => (c.salesData?.CY_YTD || 0) > 0).length
  const pipeCount = activeCusts.reduce((s, c) => s + (c.pipeline?.length || 0), 0)
  const fyPct = Math.min(100, Math.round(totalCY / FY_TARGET * 100))

  // Pending todos
  const pendingTodos = todos.filter(t => !t.completed)

  // Revenue chart data — use full customer names
  const chartData = activeCusts
    .filter(c => (c.salesData?.CY_YTD || 0) > 0 || (c.salesData?.PY || 0) > 0)
    .map(c => ({
      name: c.name,
      cy: c.salesData?.CY_YTD || 0,
      py: c.salesData?.PY_YTD || c.salesData?.PY || 0,
    }))
    .sort((a, b) => b.cy - a.cy)

  // Risk alerts
  const riskCusts = activeCusts.filter(c => c.risk)
  const coldCusts = activeCusts.filter(c => c.lastVisit && daysSince(c.lastVisit) > 14)

  // Add todo (optimistic)
  const handleAddTodo = async (e: KeyboardEvent) => {
    if (e.key === 'Enter' && newTodoText.trim()) {
      const tempId = Date.now()
      const optimistic: TodoItem = {
        id: tempId,
        text: newTodoText.trim(),
        category: newTodoCategory,
        completed: false,
        createdAt: new Date().toISOString(),
      }
      setNewTodoText('')
      todoData.setTodos(prev => [optimistic, ...prev])
      try {
        const res = await api.createTodo({ text: optimistic.text, category: optimistic.category })
        todoData.setTodos(prev => prev.map(t => t.id === tempId ? res.data : t))
      } catch (err) {
        console.error('Failed to add todo:', err)
        todoData.setTodos(prev => prev.filter(t => t.id !== tempId))
      }
    }
  }

  // Toggle todo (optimistic)
  const handleToggleTodo = async (todo: TodoItem) => {
    todoData.setTodos(prev => prev.map(t => t.id === todo.id ? { ...t, completed: !t.completed, completedAt: !t.completed ? new Date().toISOString() : undefined } : t))
    try {
      await api.updateTodo(todo.id, { completed: !todo.completed })
    } catch (err) {
      console.error('Failed to toggle todo:', err)
      todoData.setTodos(prev => prev.map(t => t.id === todo.id ? { ...t, completed: todo.completed } : t))
    }
  }

  // Delete todo (optimistic)
  const handleDeleteTodo = async (id: number) => {
    const backup = todoData.todos
    todoData.setTodos(prev => prev.filter(t => t.id !== id))
    try {
      await api.deleteTodo(id)
    } catch (err) {
      console.error('Failed to delete todo:', err)
      todoData.setTodos(backup)
    }
  }

  // Edit todo text (optimistic)
  const handleEditTodo = async (todo: TodoItem) => {
    if (editTodoText.trim() && editTodoText.trim() !== todo.text) {
      const oldText = todo.text
      todoData.setTodos(prev => prev.map(t => t.id === todo.id ? { ...t, text: editTodoText.trim() } : t))
      setEditingTodoId(null)
      setEditTodoText('')
      try {
        await api.updateTodo(todo.id, { text: editTodoText.trim() })
      } catch (err) {
        console.error('Failed to edit todo:', err)
        todoData.setTodos(prev => prev.map(t => t.id === todo.id ? { ...t, text: oldText } : t))
      }
    } else {
      setEditingTodoId(null)
      setEditTodoText('')
    }
  }

  return (
    <>
      <div className="page-header" data-qoder-id="qel-page-header-ce493f65" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-header-ce493f65&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;page-header&quot;,&quot;loc&quot;:{&quot;line&quot;:305,&quot;column&quot;:7}}">
        <h1 className="page-title" data-qoder-id="qel-page-title-b9db0547" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-title-b9db0547&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;page-title&quot;,&quot;loc&quot;:{&quot;line&quot;:306,&quot;column&quot;:9}}">仪表盘</h1>
        <p className="page-subtitle" data-qoder-id="qel-page-subtitle-c00438e1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-subtitle-c00438e1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;page-subtitle&quot;,&quot;loc&quot;:{&quot;line&quot;:307,&quot;column&quot;:9}}">年度目标 {fyPct}% · {fmtK(totalCY)} / {FY_TARGET.toLocaleString()}K · {activeCount} 个活跃客户 · {pipeCount} 个商机</p>
      </div>

      <DataState loading={custLoading} error={custError} onRetry={onRetry} data-qoder-id="qel-datastate-4ccfac55" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-datastate-4ccfac55&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;datastate&quot;,&quot;loc&quot;:{&quot;line&quot;:310,&quot;column&quot;:7}}">
      <div className="page-body" data-qoder-id="qel-page-body-b6a94011" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-page-body-b6a94011&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;page-body&quot;,&quot;loc&quot;:{&quot;line&quot;:311,&quot;column&quot;:7}}">
        {/* KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 20, marginBottom: 32 }} data-qoder-id="qel-div-35f47543" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-35f47543&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:313,&quot;column&quot;:9}}">
          {[
            { label: '年度订单', value: fmtK(totalCY), sub: `完成 ${fyPct}%`, color: 'var(--accent)' },
            { label: '活跃客户', value: String(activeCount), sub: '有 YTD 订单', color: 'var(--status-success)' },
            { label: '活跃商机', value: String(pipeCount), sub: 'Pipeline 项目', color: 'var(--status-warning)' },
            { label: '待办事项', value: String(pendingTodos.length), sub: `共 ${todos.length} 项`, color: 'var(--status-info)' },
          ].map(kpi => (
            <div key={kpi.label} className="kpi-card" style={{ '--kpi-color': kpi.color } as CSSProperties} data-qoder-id="qel-kpi-card-67a64216" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-kpi-card-67a64216&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;kpi-card&quot;,&quot;loc&quot;:{&quot;line&quot;:320,&quot;column&quot;:13}}">
              <div className="kpi-label" data-qoder-id="qel-kpi-label-7bb8ecef" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-kpi-label-7bb8ecef&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;kpi-label&quot;,&quot;loc&quot;:{&quot;line&quot;:321,&quot;column&quot;:15}}">{kpi.label}</div>
              <div className="kpi-value" data-qoder-id="qel-kpi-value-19611869" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-kpi-value-19611869&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;kpi-value&quot;,&quot;loc&quot;:{&quot;line&quot;:322,&quot;column&quot;:15}}">{kpi.value}</div>
              <div className="kpi-sub" data-qoder-id="qel-kpi-sub-5d403d7d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-kpi-sub-5d403d7d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;kpi-sub&quot;,&quot;loc&quot;:{&quot;line&quot;:323,&quot;column&quot;:15}}">{kpi.sub}</div>
            </div>
          ))}
        </div>

        {/* Todos + Revenue Chart */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 32 }} data-qoder-id="qel-div-38f479fc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-38f479fc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:329,&quot;column&quot;:9}}">
          {/* Todo List with add/delete/complete/edit */}
          <div className="card" data-qoder-id="qel-card-3de2cf5c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-3de2cf5c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:331,&quot;column&quot;:11}}">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }} data-qoder-id="qel-div-3ef4836e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-3ef4836e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:332,&quot;column&quot;:13}}">
              <CheckSquare size={16} style={{ color: 'var(--accent)' }}  data-qoder-id="qel-checksquare-018732da" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-checksquare-018732da&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;checksquare&quot;,&quot;loc&quot;:{&quot;line&quot;:333,&quot;column&quot;:15}}"/>
              <span style={{ fontSize: 15, fontWeight: 600 }} data-qoder-id="qel-span-e6b3768d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-e6b3768d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:334,&quot;column&quot;:15}}">待办事项</span>
              <div style={{ display: 'flex', gap: 4, marginLeft: 4 }} data-qoder-id="qel-div-3ef4836e-2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-3ef4836e-2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:353,&quot;column&quot;:15}}">
                <Button variant={todoFilter === 'pending' ? 'default' : 'ghost'} size="sm"
                  onClick={() => setTodoFilter('pending')} style={{ fontSize: 12, padding: '2px 10px' }} data-qoder-id="qel-button-40990bba" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-40990bba&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:354,&quot;column&quot;:17}}">当前</Button>
                <Button variant={todoFilter === 'completed' ? 'default' : 'ghost'} size="sm"
                  onClick={() => setTodoFilter('completed')} style={{ fontSize: 12, padding: '2px 10px' }} data-qoder-id="qel-button-41990d4d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-41990d4d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:356,&quot;column&quot;:17}}">已完成</Button>
              </div>
              <span className="badge badge-teal" style={{ marginLeft: 'auto' }} data-qoder-id="qel-badge-a08bce3d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-badge-a08bce3d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;badge&quot;,&quot;loc&quot;:{&quot;line&quot;:335,&quot;column&quot;:15}}">{pendingTodos.length}/{todos.length}</span>
            </div>
            {/* Add todo input */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }} data-qoder-id="qel-div-4514e08b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-4514e08b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:338,&quot;column&quot;:13}}">
              <select
                className="search-input"
                style={{ width: 112, flexShrink: 0 }}
                value={newTodoCategory}
                onChange={e => setNewTodoCategory(e.target.value as TodoCategory)}
                aria-label="待办分类"
              >
                {(Object.keys(TODO_CATEGORY_LABELS) as TodoCategory[]).map(category => (
                  <option key={category} value={category}>{TODO_CATEGORY_LABELS[category]}</option>
                ))}
              </select>
              <input
                className="search-input"
                style={{ flex: 1 }}
                placeholder="输入待办事项，按回车添加..."
                value={newTodoText}
                onChange={e => setNewTodoText(e.target.value)}
                onKeyDown={handleAddTodo}
               data-qoder-id="qel-search-input-61ee22b5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-search-input-61ee22b5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;search-input&quot;,&quot;loc&quot;:{&quot;line&quot;:339,&quot;column&quot;:15}}"/>
            </div>
            <LoadError error={todoData.error} onRetry={todoData.reload} compact={todos.length > 0} />
            {(() => {
              const filteredTodos = todoFilter === 'pending'
                ? todos.filter(t => !t.completed)
                : todos.filter(t => t.completed)
              return (
              <>
            {filteredTodos.length === 0 && !todoData.loading && (
              <EmptyState icon={<CheckSquare size={20} />} message={todoFilter === 'pending' ? '暂无待办事项' : '暂无已完成事项'} hint={todoFilter === 'pending' ? '在上方输入框添加待办' : '完成待办后将在此显示'}  data-qoder-id="qel-emptystate-2097824d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-emptystate-2097824d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;emptystate&quot;,&quot;loc&quot;:{&quot;line&quot;:379,&quot;column&quot;:15}}"/>
            )}
            {/* Scrollable todo list */}
            <div style={{ maxHeight: 320, overflowY: 'auto', paddingRight: 4 }} data-qoder-id="qel-div-4814e544" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-4814e544&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:382,&quot;column&quot;:13}}">
              {filteredTodos.map(t => (
                <div key={t.id} className="action-row" style={{ gap: 8 }} data-qoder-id="qel-action-row-1391186e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-1391186e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row&quot;,&quot;loc&quot;:{&quot;line&quot;:352,&quot;column&quot;:15}}">
                  <button
                    onClick={() => handleToggleTodo(t)}
                    style={{ width: 18, height: 18, borderRadius: 'var(--radius-xs)', border: `2px solid ${t.completed ? 'var(--status-success)' : 'var(--accent)'}`, background: t.completed ? 'var(--status-success)' : 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                   data-qoder-id="qel-button-2a721bbb" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-2a721bbb&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:353,&quot;column&quot;:17}}">
                    {t.completed && <CheckSquare size={12} style={{ color: 'white' }}  data-qoder-id="qel-checksquare-f9872642" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-checksquare-f9872642&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;checksquare&quot;,&quot;loc&quot;:{&quot;line&quot;:357,&quot;column&quot;:35}}"/>}
                  </button>
                  {editingTodoId === t.id ? (
                    <input
                      className="search-input"
                      style={{ flex: 1, padding: '2px 6px', fontSize: 13 }}
                      value={editTodoText}
                      onChange={e => setEditTodoText(e.target.value)}
                      onBlur={() => handleEditTodo(t)}
                      onKeyDown={e => { if (e.key === 'Enter') handleEditTodo(t); if (e.key === 'Escape') { setEditingTodoId(null); setEditTodoText('') } }}
                      autoFocus
                     data-qoder-id="qel-search-input-57ebd460" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-search-input-57ebd460&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;search-input&quot;,&quot;loc&quot;:{&quot;line&quot;:392,&quot;column&quot;:21}}"/>
                  ) : (
                    <span
                      className="action-row-label"
                      style={{ textDecoration: t.completed ? 'line-through' : 'none', opacity: t.completed ? 0.5 : 1, cursor: 'pointer' }}
                      onDoubleClick={() => { setEditingTodoId(t.id); setEditTodoText(t.text) }}
                      data-qoder-id="qel-action-row-label-1ba3c7c9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-label-1ba3c7c9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row-label&quot;,&quot;loc&quot;:{&quot;line&quot;:359,&quot;column&quot;:17}}"
                    >{t.text}</span>
                  )}
                  {t.deadline && <span className={t.deadline === '已过期' ? 'action-row-urgent' : 'action-row-meta'} data-qoder-id="qel-span-4bb65423" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-4bb65423&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:360,&quot;column&quot;:32}}">{t.deadline}</span>}
                  <span className="action-row-meta">{TODO_CATEGORY_LABELS[t.category]}</span>
                  {t.createdAt && <span className="action-row-meta" style={{ fontSize: 11 }} data-qoder-id="qel-action-row-meta-fbc8455f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-meta-fbc8455f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row-meta&quot;,&quot;loc&quot;:{&quot;line&quot;:410,&quot;column&quot;:35}}">{t.createdAt.slice(0, 10)}</span>}
                  <button onClick={() => handleDeleteTodo(t.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg-muted)', padding: 2, flexShrink: 0 }} data-qoder-id="qel-button-147437b0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-147437b0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:361,&quot;column&quot;:17}}">
                    <Trash2 size={12}  data-qoder-id="qel-trash2-bd321cc9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-trash2-bd321cc9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;trash2&quot;,&quot;loc&quot;:{&quot;line&quot;:362,&quot;column&quot;:19}}"/>
                  </button>
                </div>
              ))}
            </div>
              </>
              )
            })()}
          </div>
          <div className="card" data-qoder-id="qel-card-c8f121b7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-c8f121b7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:369,&quot;column&quot;:11}}">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }} data-qoder-id="qel-div-481723db" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-481723db&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:370,&quot;column&quot;:13}}">
              <BarChart3 size={16} style={{ color: 'var(--accent)' }}  data-qoder-id="qel-barchart3-120405fc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-barchart3-120405fc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;barchart3&quot;,&quot;loc&quot;:{&quot;line&quot;:371,&quot;column&quot;:15}}"/>
              <span style={{ fontSize: 15, fontWeight: 600 }} data-qoder-id="qel-span-51b65d95" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-51b65d95&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:372,&quot;column&quot;:15}}">客户营收对比</span>
            </div>
            <div style={{ maxHeight: 500, overflowY: 'auto' }} data-qoder-id="qel-div-8890c29d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-8890c29d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:426,&quot;column&quot;:13}}">
            <div style={{ width: '100%', height: Math.max(200, chartData.length * 32) }} data-qoder-id="qel-div-4917256e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-4917256e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:374,&quot;column&quot;:13}}">
              <ResponsiveContainer width="100%" height="100%" data-qoder-id="qel-responsivecontainer-cf2e17ab" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-responsivecontainer-cf2e17ab&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;responsivecontainer&quot;,&quot;loc&quot;:{&quot;line&quot;:375,&quot;column&quot;:15}}">
                <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} data-qoder-id="qel-barchart-e711f76e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-barchart-e711f76e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;barchart&quot;,&quot;loc&quot;:{&quot;line&quot;:376,&quot;column&quot;:17}}">
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)"  data-qoder-id="qel-cartesiangrid-27a234f5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-cartesiangrid-27a234f5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;cartesiangrid&quot;,&quot;loc&quot;:{&quot;line&quot;:377,&quot;column&quot;:19}}"/>
                  <XAxis type="number" tickFormatter={(v: number) => `${Math.round(v / 1000)}K`} tick={{ fontSize: 11, fill: 'var(--fg-tertiary)' }}  data-qoder-id="qel-xaxis-f3eafece" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-xaxis-f3eafece&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;xaxis&quot;,&quot;loc&quot;:{&quot;line&quot;:378,&quot;column&quot;:19}}"/>
                  <YAxis type="category" dataKey="name" width={200} tick={{ fontSize: 11, fill: 'var(--fg-secondary)' }} tickFormatter={(v: string) => v.length > 18 ? v.slice(0, 18) + '…' : v}  data-qoder-id="qel-yaxis-583835d3" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-yaxis-583835d3&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;yaxis&quot;,&quot;loc&quot;:{&quot;line&quot;:379,&quot;column&quot;:19}}"/>
                  <ReTooltip
                    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                    formatter={(value: unknown, name: unknown) => [fmtK(Number(value)), name === 'cy' ? 'CY YTD' : 'PY YTD']}
                   data-qoder-id="qel-retooltip-87e99638" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-retooltip-87e99638&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;retooltip&quot;,&quot;loc&quot;:{&quot;line&quot;:380,&quot;column&quot;:19}}"/>
                  <Bar dataKey="py" fill="var(--border-strong)" radius={[0, 3, 3, 0]} barSize={10} name="py"  data-qoder-id="qel-bar-3ee7b2a5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-bar-3ee7b2a5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;bar&quot;,&quot;loc&quot;:{&quot;line&quot;:384,&quot;column&quot;:19}}"/>
                  <Bar dataKey="cy" fill="var(--accent)" radius={[0, 3, 3, 0]} barSize={10} name="cy"  data-qoder-id="qel-bar-3de7b112" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-bar-3de7b112&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;bar&quot;,&quot;loc&quot;:{&quot;line&quot;:385,&quot;column&quot;:19}}"/>
                </BarChart>
              </ResponsiveContainer>
            </div>
            </div>
          </div>
        </div>

        {/* Pipeline Summary */}
        <div className="card" style={{ marginBottom: 32 }} data-qoder-id="qel-card-ebb42a3c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-ebb42a3c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:393,&quot;column&quot;:9}}">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }} data-qoder-id="qel-div-8190b798" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-8190b798&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:394,&quot;column&quot;:11}}">
            <GitBranch size={16} style={{ color: 'var(--accent)' }}  data-qoder-id="qel-gitbranch-7b233ab9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-gitbranch-7b233ab9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;gitbranch&quot;,&quot;loc&quot;:{&quot;line&quot;:395,&quot;column&quot;:13}}"/>
            <span style={{ fontSize: 15, fontWeight: 600 }} data-qoder-id="qel-span-e2324986" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-e2324986&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:396,&quot;column&quot;:13}}">Pipeline 概览</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 12 }} data-qoder-id="qel-div-828e7a94" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-828e7a94&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:398,&quot;column&quot;:11}}">
            {PIPE_STAGES.map(stage => {
              const stageData = pipeStages.find(s => s.num === stage.num)
              const count = stageData?.count || 0
              return (
                <div key={stage.num} style={{ textAlign: 'center' }} data-qoder-id="qel-div-838e7c27" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-838e7c27&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:403,&quot;column&quot;:17}}">
                  <div style={{ fontSize: 28, fontWeight: 700, color: stage.color, marginBottom: 4 }} data-qoder-id="qel-div-848e7dba" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-848e7dba&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:404,&quot;column&quot;:19}}">{count}</div>
                  <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--fg-tertiary)' }} data-qoder-id="qel-div-858e7f4d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-858e7f4d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:405,&quot;column&quot;:19}}">{stage.name}</div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Alerts */}
        {(riskCusts.length > 0 || coldCusts.length > 0) && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }} data-qoder-id="qel-div-7e8e7448" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-7e8e7448&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:414,&quot;column&quot;:11}}">
            {riskCusts.length > 0 && (
              <div className="card" data-qoder-id="qel-card-eab66740" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-eab66740&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:416,&quot;column&quot;:15}}">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }} data-qoder-id="qel-div-808e776e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-808e776e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:417,&quot;column&quot;:17}}">
                  <AlertTriangle size={16} style={{ color: 'var(--status-danger)' }}  data-qoder-id="qel-alerttriangle-07dfc849" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-alerttriangle-07dfc849&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;alerttriangle&quot;,&quot;loc&quot;:{&quot;line&quot;:418,&quot;column&quot;:19}}"/>
                  <span style={{ fontSize: 15, fontWeight: 600 }} data-qoder-id="qel-span-dd300310" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-dd300310&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:419,&quot;column&quot;:19}}">风险提醒</span>
                </div>
                {riskCusts.map(c => (
                  <div key={c.id} className="action-row" style={{ cursor: 'pointer' }} onClick={() => onCustClick(c.id)} data-qoder-id="qel-action-row-70d7b1b1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-70d7b1b1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row&quot;,&quot;loc&quot;:{&quot;line&quot;:422,&quot;column&quot;:19}}">
                    <div className="dot dot-red"  data-qoder-id="qel-dot-8b23a9e7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-dot-8b23a9e7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;dot&quot;,&quot;loc&quot;:{&quot;line&quot;:423,&quot;column&quot;:21}}"/>
                    <span className="action-row-label" data-qoder-id="qel-action-row-label-f89affac" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-label-f89affac&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row-label&quot;,&quot;loc&quot;:{&quot;line&quot;:424,&quot;column&quot;:21}}">{c.name}</span>
                    <span style={{ fontSize: 12, color: 'var(--status-danger)' }} data-qoder-id="qel-span-59378209" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-59378209&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:425,&quot;column&quot;:21}}">{c.risk}</span>
                  </div>
                ))}
              </div>
            )}
            {coldCusts.length > 0 && (
              <div className="card" data-qoder-id="qel-card-80af049d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-80af049d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:431,&quot;column&quot;:15}}">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }} data-qoder-id="qel-div-f095e383" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-f095e383&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:432,&quot;column&quot;:17}}">
                  <Clock size={16} style={{ color: 'var(--status-warning)' }}  data-qoder-id="qel-clock-6367e138" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-clock-6367e138&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;clock&quot;,&quot;loc&quot;:{&quot;line&quot;:433,&quot;column&quot;:19}}"/>
                  <span style={{ fontSize: 15, fontWeight: 600 }} data-qoder-id="qel-span-5d378855" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-5d378855&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:434,&quot;column&quot;:19}}">冷淡预警</span>
                </div>
                {coldCusts.sort((a, b) => daysSince(b.lastVisit!) - daysSince(a.lastVisit!)).slice(0, 5).map(c => (
                  <div key={c.id} className="action-row" style={{ cursor: 'pointer' }} onClick={() => onCustClick(c.id)} data-qoder-id="qel-action-row-fad4b958" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-fad4b958&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row&quot;,&quot;loc&quot;:{&quot;line&quot;:437,&quot;column&quot;:19}}">
                    <div className="dot dot-orange"  data-qoder-id="qel-dot-83239d4f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-dot-83239d4f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;dot&quot;,&quot;loc&quot;:{&quot;line&quot;:438,&quot;column&quot;:21}}"/>
                    <span className="action-row-label" data-qoder-id="qel-action-row-label-009b0c44" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-label-009b0c44&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row-label&quot;,&quot;loc&quot;:{&quot;line&quot;:439,&quot;column&quot;:21}}">{c.name}</span>
                    <span className="action-row-meta" data-qoder-id="qel-action-row-meta-236901d5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-action-row-meta-236901d5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DashboardPage&quot;,&quot;elementRole&quot;:&quot;action-row-meta&quot;,&quot;loc&quot;:{&quot;line&quot;:440,&quot;column&quot;:21}}">{daysSince(c.lastVisit!)}天</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      </DataState>
    </>
  )
}
