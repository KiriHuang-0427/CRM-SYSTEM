import { useEffect, useMemo, useState } from 'react'
import { Database, Loader2 } from 'lucide-react'
import * as api from '@/lib/api'
import { Section } from '@/components/common/AppStates'

// ─── Memory Panel Component (V26.06.06) ──────────────────────
// Displays memory summary in customer detail modal

const MEMORY_TYPE_LABELS: Record<string, string> = {
  customer_profile: '客户画像',
  relationship: '联系人',
  project: '项目/商机',
  risk: '风险',
  competitor: '竞品',
  strategy: '策略',
  decision: '决策',
  meeting: '拜访记录',
  weekly: '周报',
  todo_context: '待办',
  sales_data: '销售数据',
  archive_raw: '原始档案',
};

const MEMORY_TYPE_COLORS: Record<string, string> = {
  customer_profile: 'var(--accent)',
  relationship: '#27ae60',
  project: '#e67e22',
  risk: '#e74c3c',
  competitor: '#9b59b6',
  strategy: '#2980b9',
  decision: '#f39c12',
  meeting: '#1abc9c',
  weekly: '#3498db',
  todo_context: '#95a5a6',
  sales_data: '#34495e',
  archive_raw: '#7f8c8d',
};

export function MemoryPanel({ customerId }: { customerId: string }) {
  const [memories, setMemories] = useState<api.Memory[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [showAll, setShowAll] = useState(false)
  const [filterType, setFilterType] = useState('')
  const [allMemories, setAllMemories] = useState<api.Memory[]>([])
  const [allTotal, setAllTotal] = useState(0)

  // Load recent 5 memories
  useEffect(() => {
    api.getMemories({ customerId, limit: 5 })
      .then(res => { setMemories(res.data); setTotal(res.total) })
      .catch(err => { console.warn('Failed to load recent memories:', err) })
      .finally(() => setLoading(false))
  }, [customerId])

  // Load all memories when modal opens
  useEffect(() => {
    if (!showAll) return
    const params: { customerId: string; limit: number; memoryType?: string } = { customerId, limit: 100 }
    if (filterType) params.memoryType = filterType
    api.getMemories(params)
      .then(res => { setAllMemories(res.data); setAllTotal(res.total) })
      .catch(err => { console.warn('Failed to load all memories:', err) })
  }, [showAll, customerId, filterType])

  // Count by type
  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const m of memories) {
      counts[m.memoryType] = (counts[m.memoryType] || 0) + 1
    }
    return counts
  }, [memories])

  if (loading) {
    return (
      <Section title="历史记忆 / AI地基" data-qoder-id="qel-section-6a1d265f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-section-6a1d265f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;section&quot;,&quot;loc&quot;:{&quot;line&quot;:1004,&quot;column&quot;:7}}">
        <div style={{ padding: '12px 16px', color: 'var(--fg-tertiary)', fontSize: 12 }} data-qoder-id="qel-div-a2887d64" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a2887d64&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1005,&quot;column&quot;:9}}">
          <Loader2 size={14} className="spin"  data-qoder-id="qel-spin-f04626b4" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-spin-f04626b4&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;spin&quot;,&quot;loc&quot;:{&quot;line&quot;:1006,&quot;column&quot;:11}}"/> 加载中...
        </div>
      </Section>
    )
  }

  if (total === 0) {
    return (
      <Section title="历史记忆 / AI地基" data-qoder-id="qel-section-6f1d2e3e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-section-6f1d2e3e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;section&quot;,&quot;loc&quot;:{&quot;line&quot;:1014,&quot;column&quot;:7}}">
        <div style={{ padding: '12px 16px', color: 'var(--fg-tertiary)', fontSize: 12 }} data-qoder-id="qel-div-0a09f90b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-0a09f90b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1015,&quot;column&quot;:9}}">
          <Database size={14} style={{ marginRight: 4, verticalAlign: 'middle' }}  data-qoder-id="qel-database-6b4aaf1a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-database-6b4aaf1a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;database&quot;,&quot;loc&quot;:{&quot;line&quot;:1016,&quot;column&quot;:11}}"/>
          该客户暂无记忆数据
        </div>
      </Section>
    )
  }

  return (
    <Section title="历史记忆 / AI地基" data-qoder-id="qel-section-52c67c89" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-section-52c67c89&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;section&quot;,&quot;loc&quot;:{&quot;line&quot;:1024,&quot;column&quot;:5}}">
      {/* Summary bar */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10, padding: '0 2px' }} data-qoder-id="qel-div-0b09fa9e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-0b09fa9e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1026,&quot;column&quot;:7}}">
        <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 10, background: 'var(--accent-bg)', color: 'var(--accent)', fontWeight: 600 }} data-qoder-id="qel-span-d4560403" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-d4560403&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1027,&quot;column&quot;:9}}">
          共 {total} 条记忆
        </span>
        {Object.entries(typeCounts).slice(0, 5).map(([type, count]) => (
          <span key={type} style={{
            fontSize: 11, padding: '2px 8px', borderRadius: 10,
            background: `${MEMORY_TYPE_COLORS[type] || 'var(--fg-tertiary)'}15`,
            color: MEMORY_TYPE_COLORS[type] || 'var(--fg-tertiary)',
            fontWeight: 500,
          }} data-qoder-id="qel-span-d3560270" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-d3560270&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1031,&quot;column&quot;:11}}">
            {MEMORY_TYPE_LABELS[type] || type} {count}
          </span>
        ))}
      </div>

      {/* Recent memories list */}
      {memories.map(m => (
        <div key={m.id} style={{
          padding: '8px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)',
          marginBottom: 4, borderLeft: `3px solid ${MEMORY_TYPE_COLORS[m.memoryType] || 'var(--border)'}`,
          fontSize: 12, lineHeight: 1.5,
        }} data-qoder-id="qel-div-100a027d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-100a027d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1044,&quot;column&quot;:9}}">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }} data-qoder-id="qel-div-0f0a00ea" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-0f0a00ea&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1049,&quot;column&quot;:11}}">
            <span style={{ fontSize: 10, fontWeight: 600, color: MEMORY_TYPE_COLORS[m.memoryType] || 'var(--fg-tertiary)', textTransform: 'uppercase' }} data-qoder-id="qel-span-e05616e7" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-e05616e7&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1050,&quot;column&quot;:13}}">
              {MEMORY_TYPE_LABELS[m.memoryType] || m.memoryType}
            </span>
            {m.importance >= 4 && <span style={{ fontSize: 9, color: '#e74c3c' }} data-qoder-id="qel-span-df561554" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-df561554&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1053,&quot;column&quot;:35}}">●高重要</span>}
            {m.sourceFile && <span style={{ fontSize: 10, color: 'var(--fg-tertiary)', marginLeft: 'auto' }} data-qoder-id="qel-span-d253c246" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-d253c246&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1054,&quot;column&quot;:30}}">{m.sourceFile}</span>}
          </div>
          <div style={{ color: 'var(--fg-primary)', fontWeight: 500 }} data-qoder-id="qel-div-0507b295" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-0507b295&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1056,&quot;column&quot;:11}}">{m.title}</div>
          {m.content && m.content.length > 120 && (
            <div style={{ color: 'var(--fg-tertiary)', fontSize: 11, marginTop: 2 }} data-qoder-id="qel-div-0207addc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-0207addc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1058,&quot;column&quot;:13}}">
              {m.content.slice(0, 120)}...
            </div>
          )}
        </div>
      ))}

      {/* View all button */}
      {total > 5 && (
        <button onClick={() => setShowAll(!showAll)} style={{
          width: '100%', padding: '8px', marginTop: 6, border: '1px solid var(--border)',
          borderRadius: 'var(--radius-sm)', background: 'transparent', color: 'var(--accent)',
          cursor: 'pointer', fontSize: 12, fontWeight: 500,
        }} data-qoder-id="qel-button-48f1c503" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-48f1c503&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1067,&quot;column&quot;:9}}">
          {showAll ? '收起' : `查看全部 ${total} 条记忆`}
        </button>
      )}

      {/* Expanded view with filter */}
      {showAll && (
        <div style={{ marginTop: 8 }} data-qoder-id="qel-div-0007aab6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-0007aab6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1078,&quot;column&quot;:9}}">
          <div style={{ display: 'flex', gap: 4, marginBottom: 8, flexWrap: 'wrap' }} data-qoder-id="qel-div-0107ac49" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-0107ac49&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1079,&quot;column&quot;:11}}">
            <select value={filterType} onChange={e => setFilterType(e.target.value)} style={{
              fontSize: 11, padding: '3px 6px', borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border)', background: 'var(--bg-primary)', color: 'var(--fg-primary)',
            }} data-qoder-id="qel-select-f98a612c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-select-f98a612c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;select&quot;,&quot;loc&quot;:{&quot;line&quot;:1080,&quot;column&quot;:13}}">
              <option value="" data-qoder-id="qel-option-ee7f234d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-ee7f234d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1084,&quot;column&quot;:15}}">全部类型</option>
              {Object.entries(MEMORY_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key} data-qoder-id="qel-option-df7f0bb0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-df7f0bb0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1086,&quot;column&quot;:17}}">{label}</option>
              ))}
            </select>
            <span style={{ fontSize: 11, color: 'var(--fg-tertiary)', alignSelf: 'center' }} data-qoder-id="qel-span-db53d071" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-db53d071&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1089,&quot;column&quot;:13}}">
              {allTotal} 条
            </span>
          </div>
          <div style={{ maxHeight: 300, overflowY: 'auto' }} data-qoder-id="qel-div-7e049f79" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-7e049f79&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1093,&quot;column&quot;:11}}">
            {allMemories.map(m => (
              <div key={m.id} style={{
                padding: '6px 10px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)',
                marginBottom: 3, borderLeft: `3px solid ${MEMORY_TYPE_COLORS[m.memoryType] || 'var(--border)'}`,
                fontSize: 11, lineHeight: 1.5,
              }} data-qoder-id="qel-div-7d049de6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-7d049de6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1095,&quot;column&quot;:15}}">
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} data-qoder-id="qel-div-7c049c53" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-7c049c53&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1100,&quot;column&quot;:17}}">
                  <span style={{ fontSize: 10, fontWeight: 600, color: MEMORY_TYPE_COLORS[m.memoryType] || 'var(--fg-tertiary)' }} data-qoder-id="qel-span-6950de64" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-6950de64&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1101,&quot;column&quot;:19}}">
                    {MEMORY_TYPE_LABELS[m.memoryType] || m.memoryType}
                  </span>
                  <span style={{ fontSize: 10, color: 'var(--fg-tertiary)', marginLeft: 'auto' }} data-qoder-id="qel-span-6850dcd1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-6850dcd1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1104,&quot;column&quot;:19}}">
                    {m.sourceKind === 'markdown' ? '📄' : m.sourceKind === 'xlsx' ? '📊' : m.sourceKind === 'database' ? '💾' : ''} {m.sourceFile || ''}
                  </span>
                </div>
                <div style={{ color: 'var(--fg-primary)', fontWeight: 500, marginTop: 1 }} data-qoder-id="qel-div-8104a432" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-8104a432&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;MemoryPanel&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1108,&quot;column&quot;:17}}">{m.title}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Section>
  )
}
