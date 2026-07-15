import { useEffect, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Route, Routes, useLocation } from 'react-router-dom'
import { WeeklyPage } from '@/pages/WeeklyPage'
import { useCustomers, usePipeline, useTodos } from '@/hooks/useCrmQueries'
import { AppShell } from '@/layout/AppShell'
import { CompetitivePage } from '@/features/competitive/CompetitivePage'
import { CustomersPage } from '@/features/customers/CustomersPage'
import { CustomerDetailModal } from '@/features/customers/CustomerDetailModal'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { CoachPage } from '@/features/coach/CoachPage'
import { QuickNoteModal } from '@/features/quick-notes/QuickNoteModal'
import { AIHubPage } from '@/features/aihub/AIHubPage'
import { OpportunityDetailPage } from '@/features/pipeline/OpportunityDetailPage'
import { PipelinePage } from '@/features/pipeline/PipelinePage'
import { tabFromPath } from '@/routing/appRoutes'

type AppPassthroughProps = {
  className?: string
  style?: CSSProperties
  'data-qoder-id'?: string
  'data-qoder-source'?: string
}

export default function App(qoderProps: AppPassthroughProps) {
  const location = useLocation()
  const activeTab = tabFromPath(location.pathname)
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [custModal, setCustModal] = useState<string | null>(null)
  const [qnOpen, setQnOpen] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const custData = useCustomers()
  const todoData = useTodos()
  const pipeData = usePipeline()

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  return (
    <AppShell
      activeTab={activeTab}
      theme={theme}
      mobileNavOpen={mobileNav}
      onMobileNavOpen={() => setMobileNav(true)}
      onMobileNavClose={() => setMobileNav(false)}
      onToggleTheme={() => setTheme(current => current === 'dark' ? 'light' : 'dark')}
      onQuickNote={() => { setQnOpen(true); setMobileNav(false) }}
      className={qoderProps.className}
      style={qoderProps.style}
      data-qoder-id={qoderProps['data-qoder-id']}
      data-qoder-source={qoderProps['data-qoder-source']}
      overlays={
        <>
          {custModal && <CustomerDetailModal id={custModal} customers={custData.customers} onClose={() => setCustModal(null)} onReload={custData.reload} />}
          {qnOpen && <QuickNoteModal customers={custData.customers} onClose={() => setQnOpen(false)} />}
        </>
      }
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
        >
          <Routes>
            <Route path="/" element={<DashboardPage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} todos={todoData.todos} todoData={todoData} onCustClick={setCustModal} pipeStages={pipeData.stages} />} />
            <Route path="/customers" element={<CustomersPage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} onCustClick={setCustModal} onReload={custData.reload} />} />
            <Route path="/opportunities" element={<PipelinePage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} pipeData={pipeData} onCustClick={setCustModal} />} />
            <Route path="/opportunities/:id" element={<OpportunityDetailPage />} />
            <Route path="/competitive" element={<CompetitivePage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} />} />
            <Route path="/coach" element={<CoachPage />} />
            <Route path="/weekly" element={<WeeklyPage />} />
            <Route path="/aihub" element={<AIHubPage />} />
            <Route path="*" element={<DashboardPage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} todos={todoData.todos} todoData={todoData} onCustClick={setCustModal} pipeStages={pipeData.stages} />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
    </AppShell>
  )
}
