import { useState, useEffect, type CSSProperties } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { WeeklyPage } from '@/pages/WeeklyPage'
import { useCustomers, usePipeline, useTodos } from '@/hooks/useCrmQueries'
import { type TabId } from '@/layout/navigation'
import { AppShell } from '@/layout/AppShell'
import { CompetitivePage } from '@/features/competitive/CompetitivePage'
import { CustomersPage } from '@/features/customers/CustomersPage'
import { CustomerDetailModal } from '@/features/customers/CustomerDetailModal'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { CoachPage } from '@/features/coach/CoachPage'
import { QuickNoteModal } from '@/features/quick-notes/QuickNoteModal'
import { AIHubPage } from '@/features/aihub/AIHubPage'
import { PipelinePage } from '@/features/pipeline/PipelinePage'

/* ────────────────────────── APP SHELL ────────────────────────── */
type AppPassthroughProps = {
  className?: string
  style?: CSSProperties
  'data-qoder-id'?: string
  'data-qoder-source'?: string
}

export default function App(qoderProps: AppPassthroughProps) {
  const [tab, setTab] = useState<TabId>('dashboard')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [custModal, setCustModal] = useState<string | null>(null)
  const [qnOpen, setQnOpen] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const selectTab = (id: TabId) => { setTab(id); setMobileNav(false) }

  // Data hooks — shared across pages
  const custData = useCustomers()
  const todoData = useTodos()
  const pipeData = usePipeline()

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  return (
    <AppShell
      activeTab={tab}
      theme={theme}
      mobileNavOpen={mobileNav}
      onMobileNavOpen={() => setMobileNav(true)}
      onMobileNavClose={() => setMobileNav(false)}
      onTabChange={selectTab}
      onToggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
      onQuickNote={() => { setQnOpen(true); setMobileNav(false) }}
      className={qoderProps.className}
      style={qoderProps.style}
      data-qoder-id={qoderProps["data-qoder-id"]}
      data-qoder-source={qoderProps["data-qoder-source"]}
      overlays={
        <>
          {custModal && <CustomerDetailModal id={custModal} customers={custData.customers} onClose={() => setCustModal(null)} onReload={custData.reload} data-qoder-id="qel-customerdetailmodal-96a5648c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-customerdetailmodal-96a5648c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;customerdetailmodal&quot;,&quot;loc&quot;:{&quot;line&quot;:218,&quot;column&quot;:21}}"/>}
          {qnOpen && <QuickNoteModal customers={custData.customers} onClose={() => setQnOpen(false)} data-qoder-id="qel-quicknotemodal-c1d77994" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-quicknotemodal-c1d77994&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;quicknotemodal&quot;,&quot;loc&quot;:{&quot;line&quot;:219,&quot;column&quot;:18}}"/>}
        </>
      }
    >
      <AnimatePresence mode="wait" data-qoder-id="qel-animatepresence-a3d80963" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-animatepresence-a3d80963&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;animatepresence&quot;,&quot;loc&quot;:{&quot;line&quot;:95,&quot;column&quot;:9}}">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          data-qoder-id="qel-motion-div-90459b4a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-motion-div-90459b4a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;motion-div&quot;,&quot;loc&quot;:{&quot;line&quot;:96,&quot;column&quot;:11}}">
          {tab === 'dashboard' && <DashboardPage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} todos={todoData.todos} todoData={todoData} onCustClick={setCustModal} pipeStages={pipeData.stages} data-qoder-id="qel-dashboardpage-79c00185" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-dashboardpage-79c00185&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;dashboardpage&quot;,&quot;loc&quot;:{&quot;line&quot;:207,&quot;column&quot;:37}}"/>}
          {tab === 'customers' && <CustomersPage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} onCustClick={setCustModal} onReload={custData.reload} data-qoder-id="qel-customerspage-868e80de" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-customerspage-868e80de&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;customerspage&quot;,&quot;loc&quot;:{&quot;line&quot;:208,&quot;column&quot;:37}}"/>}
          {tab === 'pipeline' && <PipelinePage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} pipeData={pipeData} onCustClick={setCustModal} data-qoder-id="qel-pipelinepage-66b940b9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipelinepage-66b940b9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;pipelinepage&quot;,&quot;loc&quot;:{&quot;line&quot;:209,&quot;column&quot;:36}}"/>}
          {tab === 'competitive' && <CompetitivePage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} data-qoder-id="qel-competitivepage-f61ccfe0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-competitivepage-f61ccfe0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;competitivepage&quot;,&quot;loc&quot;:{&quot;line&quot;:210,&quot;column&quot;:39}}"/>}
          {tab === 'coach' && <CoachPage />}
          {tab === 'weekly' && <WeeklyPage data-qoder-id="qel-weeklypage-802c936f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-weeklypage-802c936f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;weeklypage&quot;,&quot;loc&quot;:{&quot;line&quot;:213,&quot;column&quot;:34}}"/>}
          {tab === 'aihub' && <AIHubPage />}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  )
}
