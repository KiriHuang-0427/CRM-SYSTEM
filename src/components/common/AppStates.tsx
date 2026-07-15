import type { CSSProperties, ReactNode } from 'react'
import { AlertTriangle, FileText, Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

type QoderProps = {
  style?: CSSProperties
  className?: string
  'data-qoder-id'?: string
  'data-qoder-source'?: string
} & Record<string, unknown>

export function DataState({ loading, error, onRetry, children, ...qoderProps }: {
  loading: boolean
  error: string | null
  onRetry: () => void
  children: ReactNode
} & QoderProps) {
  if (loading) return (
    <div style={{ ...({ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 80, gap: 12, color: 'var(--fg-tertiary)' }), ...qoderProps.style }} className={qoderProps.className} data-qoder-id={qoderProps["data-qoder-id"]} data-qoder-source={qoderProps["data-qoder-source"]}>
      <Loader2 size={20} className="animate-spin" data-qoder-id="qel-animate-spin-536fe491" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-animate-spin-536fe491&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DataState&quot;,&quot;elementRole&quot;:&quot;animate-spin&quot;,&quot;loc&quot;:{&quot;line&quot;:75,&quot;column&quot;:7}}" /> <span data-qoder-id="qel-span-b9bbca8d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-b9bbca8d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DataState&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:75,&quot;column&quot;:54}}">加载中...</span>
    </div>
  )
  if (error) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 80, gap: 12 }} data-qoder-id="qel-div-8bf410e4" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-8bf410e4&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DataState&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:79,&quot;column&quot;:5}}">
      <AlertTriangle size={24} style={{ color: 'var(--status-danger)' }} data-qoder-id="qel-alerttriangle-10e0d7af" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-alerttriangle-10e0d7af&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DataState&quot;,&quot;elementRole&quot;:&quot;alerttriangle&quot;,&quot;loc&quot;:{&quot;line&quot;:80,&quot;column&quot;:7}}" />
      <span style={{ color: 'var(--fg-secondary)' }} data-qoder-id="qel-span-b4bbc2ae" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-b4bbc2ae&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DataState&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:81,&quot;column&quot;:7}}">加载失败: {error}</span>
      <Button variant="outline" size="sm" onClick={onRetry} data-qoder-id="qel-button-f4c19bf1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-f4c19bf1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DataState&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:82,&quot;column&quot;:7}}"><RefreshCw size={14} data-qoder-id="qel-refreshcw-e2b289a0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-refreshcw-e2b289a0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;DataState&quot;,&quot;elementRole&quot;:&quot;refreshcw&quot;,&quot;loc&quot;:{&quot;line&quot;:82,&quot;column&quot;:61}}" /> 重试</Button>
    </div>
  )
  return <>{children}</>
}

export function LoadError({ error, onRetry, compact = false }: {
  error: string | null
  onRetry: () => void
  compact?: boolean
}) {
  if (!error) return null

  return (
    <div
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: compact ? 'flex-start' : 'center',
        gap: 10,
        padding: compact ? '10px 12px' : '28px 20px',
        marginBottom: 12,
        border: '1px solid color-mix(in srgb, var(--status-danger) 35%, var(--border))',
        borderRadius: 'var(--radius-sm)',
        background: 'color-mix(in srgb, var(--status-danger) 6%, var(--bg-card))',
        color: 'var(--fg-secondary)',
        fontSize: 12,
      }}
    >
      <AlertTriangle size={16} style={{ color: 'var(--status-danger)', flexShrink: 0 }} />
      <span style={{ flex: compact ? 1 : undefined }}>加载失败: {error}</span>
      <Button variant="outline" size="sm" onClick={onRetry} aria-label="Retry load">
        <RefreshCw size={14} /> 重试
      </Button>
    </div>
  )
}

export function EmptyState({ icon, message, hint, ...qoderProps }: { icon?: ReactNode; message: string; hint?: string } & QoderProps) {
  return (
    <div style={{ ...({ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 20px', gap: 12 }), ...qoderProps.style }} className={qoderProps.className} data-qoder-id={qoderProps["data-qoder-id"]} data-qoder-source={qoderProps["data-qoder-source"]}>
      <div style={{ width: 48, height: 48, borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg-muted)' }} data-qoder-id="qel-div-7bfb8a82" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-7bfb8a82&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;EmptyState&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:92,&quot;column&quot;:7}}">
        {icon || <FileText size={20} data-qoder-id="qel-filetext-2cc5a0df" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-filetext-2cc5a0df&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;EmptyState&quot;,&quot;elementRole&quot;:&quot;filetext&quot;,&quot;loc&quot;:{&quot;line&quot;:93,&quot;column&quot;:18}}" />}
      </div>
      <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg-secondary)' }} data-qoder-id="qel-span-e0dca2e8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-e0dca2e8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;EmptyState&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:95,&quot;column&quot;:7}}">{message}</span>
      {hint && <span style={{ fontSize: 12, color: 'var(--fg-tertiary)' }} data-qoder-id="qel-span-e1dca47b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-e1dca47b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;EmptyState&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:96,&quot;column&quot;:16}}">{hint}</span>}
    </div>
  )
}

export function Section({ title, children, ...qoderProps }: { title: string; children: ReactNode } & QoderProps) {
  return (
    <div className={["detail-section", qoderProps.className].filter(Boolean).join(" ")} style={qoderProps.style} data-qoder-id={qoderProps["data-qoder-id"]} data-qoder-source={qoderProps["data-qoder-source"]}>
      <div className="detail-section-title" data-qoder-id="qel-detail-section-title-3db241bc" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-detail-section-title-3db241bc&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;Section&quot;,&quot;elementRole&quot;:&quot;detail-section-title&quot;,&quot;loc&quot;:{&quot;line&quot;:489,&quot;column&quot;:7}}">{title}</div>
      {children}
    </div>
  )
}
