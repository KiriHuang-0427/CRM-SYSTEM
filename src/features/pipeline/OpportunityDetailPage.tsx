import type React from 'react'
import { Link, useParams } from 'react-router-dom'
import { Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOpportunity, useOpportunityActivities } from '@/hooks/useCrmQueries'
import { OpportunityDetailContent } from './OpportunityDetailPanel'

export function OpportunityDetailPage(): React.JSX.Element {
  const { id: idParam } = useParams<{ id: string }>()
  const id = Number(idParam)
  const opportunityId = Number.isInteger(id) && id > 0 ? id : null
  const { opportunity, loading, error, reload } = useOpportunity(opportunityId)
  const activityData = useOpportunityActivities(opportunityId)

  if (opportunityId === null) return <NotFoundState />

  if (loading) {
    return <section className="page-body" style={styles.centerState} aria-live="polite"><Loader2 size={18} className="animate-spin" /> 加载商机详情...</section>
  }

  if (error || !opportunity) return <NotFoundState onRetry={() => { void reload() }} />

  return (
    <section className="page-body" style={styles.page}>
      <header style={styles.header}>
        <Link to="/opportunities" style={styles.backLink}>返回商机看板</Link>
        <h1 className="page-title" style={styles.title}>{opportunity.name}</h1>
      </header>
      <OpportunityDetailContent
        opportunityId={opportunityId}
        opportunity={opportunity}
        activities={activityData.activities}
        activitiesLoading={activityData.loading}
        activitiesError={activityData.error}
        onReloadActivities={activityData.reload}
      />
    </section>
  )
}

function NotFoundState({ onRetry }: { onRetry?: () => void }) {
  return (
    <section className="page-body" style={styles.centerState}>
      <div style={{ color: 'var(--status-danger)' }}>商机不存在或已归档</div>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}><RefreshCw size={14} /> 重试</Button>}
      <Link to="/opportunities" style={styles.backLink}>返回商机看板</Link>
    </section>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: { width: '100%', maxWidth: 1120, margin: '0 auto' },
  header: { padding: '4px 20px 0' },
  title: { marginTop: 10 },
  backLink: { color: 'var(--accent)', fontSize: 13, textDecoration: 'none' },
  centerState: { display: 'flex', minHeight: 240, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'var(--fg-muted)', fontSize: 13 },
}
