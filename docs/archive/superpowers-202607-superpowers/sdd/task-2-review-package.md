# Review Package Task 2

Base: 6633856
Head: ab33b60

## Commits

ab33b60 feat: route opportunities to independent detail pages

## Diff Stat

 package-lock.json                                |  58 ++++
 package.json                                     |   1 +
 src/App.tsx                                      |  52 ++--
 src/features/pipeline/OpportunityDetailPage.tsx  |  57 ++++
 src/features/pipeline/OpportunityDetailPanel.tsx | 381 ++++++-----------------
 src/features/pipeline/PipelinePage.tsx           |  22 +-
 src/hooks/useCrmQueries.test.tsx                 |  12 +-
 src/hooks/useCrmQueries.ts                       |   8 +
 src/layout/AppShell.tsx                          |   9 +-
 src/main.tsx                                     |   5 +-
 src/routing/AppRoutes.test.tsx                   |  76 +++++
 src/routing/appRoutes.ts                         |  17 +
 12 files changed, 374 insertions(+), 324 deletions(-)

## Full Diff

diff --git a/package-lock.json b/package-lock.json
index 3d1cf78..017ae5b 100644
--- a/package-lock.json
+++ b/package-lock.json
@@ -10,20 +10,21 @@
       "dependencies": {
         "@radix-ui/react-slot": "^1.2.5",
         "@tailwindcss/vite": "^4.3.0",
         "@tanstack/react-query": "^5.101.2",
         "class-variance-authority": "^0.7.1",
         "clsx": "^2.1.1",
         "framer-motion": "^12.40.0",
         "lucide-react": "^1.17.0",
         "react": "^19.2.6",
         "react-dom": "^19.2.6",
+        "react-router-dom": "^7.18.1",
         "recharts": "^3.8.1",
         "tailwind-merge": "^3.6.0",
         "tailwindcss": "^4.3.0"
       },
       "devDependencies": {
         "@eslint/js": "^10.0.1",
         "@testing-library/jest-dom": "^6.9.1",
         "@testing-library/react": "^16.3.2",
         "@types/node": "^24.12.3",
         "@types/react": "^19.2.14",
@@ -2289,20 +2290,33 @@
         "node": ">=6"
       }
     },
     "node_modules/convert-source-map": {
       "version": "2.0.0",
       "resolved": "https://registry.npmjs.org/convert-source-map/-/convert-source-map-2.0.0.tgz",
       "integrity": "sha512-Kvp459HrV2FEJ1CAsi1Ku+MY3kasH19TFykTz2xWmMeq6bk2NU3XXvfJ+Q61m0xktWwt+1HSYf3JZsTms3aRJg==",
       "dev": true,
       "license": "MIT"
     },
+    "node_modules/cookie": {
+      "version": "1.1.1",
+      "resolved": "https://registry.npmjs.org/cookie/-/cookie-1.1.1.tgz",
+      "integrity": "sha512-ei8Aos7ja0weRpFzJnEA9UHJ/7XQmqglbRwnf2ATjcB9Wq874VKH9kfjjirM6UhU2/E5fFYadylyhFldcqSidQ==",
+      "license": "MIT",
+      "engines": {
+        "node": ">=18"
+      },
+      "funding": {
+        "type": "opencollective",
+        "url": "https://opencollective.com/express"
+      }
+    },
     "node_modules/cross-spawn": {
       "version": "7.0.6",
       "resolved": "https://registry.npmjs.org/cross-spawn/-/cross-spawn-7.0.6.tgz",
       "integrity": "sha512-uV2QOWP2nWzsy2aMp8aRibhi9dlzF5Hgh5SHaB9OiTGEyDTiJJyx0uy51QXdyWbtAHNua4XJzUKca3OzKUd3vA==",
       "dev": true,
       "license": "MIT",
       "dependencies": {
         "path-key": "^3.1.0",
         "shebang-command": "^2.0.0",
         "which": "^2.0.1"
@@ -3890,20 +3904,58 @@
       },
       "peerDependenciesMeta": {
         "@types/react": {
           "optional": true
         },
         "redux": {
           "optional": true
         }
       }
     },
+    "node_modules/react-router": {
+      "version": "7.18.1",
+      "resolved": "https://registry.npmjs.org/react-router/-/react-router-7.18.1.tgz",
+      "integrity": "sha512-GDLgg3i3uM0aeJO3Fm+TCS+sDQ7gu12T6x0qdTEzcwqEfleci7JwugVNIF3U//0FWKnJT7ptG+20B2jfDqnZAg==",
+      "license": "MIT",
+      "dependencies": {
+        "cookie": "^1.0.1",
+        "set-cookie-parser": "^2.6.0"
+      },
+      "engines": {
+        "node": ">=20.0.0"
+      },
+      "peerDependencies": {
+        "react": ">=18",
+        "react-dom": ">=18"
+      },
+      "peerDependenciesMeta": {
+        "react-dom": {
+          "optional": true
+        }
+      }
+    },
+    "node_modules/react-router-dom": {
+      "version": "7.18.1",
+      "resolved": "https://registry.npmjs.org/react-router-dom/-/react-router-dom-7.18.1.tgz",
+      "integrity": "sha512-KaZh+X/6UtEp28x51AUYZDMg9NGoz2ja3dNHa+ta/tk40vCzKhQ/RypCWBMLbmDr6//E24Vv5uPsrqXFozdkAg==",
+      "license": "MIT",
+      "dependencies": {
+        "react-router": "7.18.1"
+      },
+      "engines": {
+        "node": ">=20.0.0"
+      },
+      "peerDependencies": {
+        "react": ">=18",
+        "react-dom": ">=18"
+      }
+    },
     "node_modules/recharts": {
       "version": "3.8.1",
       "resolved": "https://registry.npmjs.org/recharts/-/recharts-3.8.1.tgz",
       "integrity": "sha512-mwzmO1s9sFL0TduUpwndxCUNoXsBw3u3E/0+A+cLcrSfQitSG62L32N69GhqUrrT5qKcAE3pCGVINC6pqkBBQg==",
       "license": "MIT",
       "workspaces": [
         "www"
       ],
       "dependencies": {
         "@reduxjs/toolkit": "^1.9.0 || 2.x.x",
@@ -4027,20 +4079,26 @@
     "node_modules/semver": {
       "version": "6.3.1",
       "resolved": "https://registry.npmjs.org/semver/-/semver-6.3.1.tgz",
       "integrity": "sha512-BR7VvDCVHO+q2xBEWskxS6DJE1qRnb7DxzUrogb71CWoSficBxYsiAGd+Kl0mmq/MprG9yArRkyrQxTO6XjMzA==",
       "dev": true,
       "license": "ISC",
       "bin": {
         "semver": "bin/semver.js"
       }
     },
+    "node_modules/set-cookie-parser": {
+      "version": "2.7.2",
+      "resolved": "https://registry.npmjs.org/set-cookie-parser/-/set-cookie-parser-2.7.2.tgz",
+      "integrity": "sha512-oeM1lpU/UvhTxw+g3cIfxXHyJRc/uidd3yK1P242gzHds0udQBYzs3y8j4gCCW+ZJ7ad0yctld8RYO+bdurlvw==",
+      "license": "MIT"
+    },
     "node_modules/shebang-command": {
       "version": "2.0.0",
       "resolved": "https://registry.npmjs.org/shebang-command/-/shebang-command-2.0.0.tgz",
       "integrity": "sha512-kHxr2zZpYtdmrN1qDjrrX/Z1rR1kG8Dx+gkpK1G4eXmvXswmcE1hTWBWYUzlraYw1/yZp6YuDY77YtvbN0dmDA==",
       "dev": true,
       "license": "MIT",
       "dependencies": {
         "shebang-regex": "^3.0.0"
       },
       "engines": {
diff --git a/package.json b/package.json
index 59799cb..5a656ce 100644
--- a/package.json
+++ b/package.json
@@ -15,20 +15,21 @@
   "dependencies": {
     "@radix-ui/react-slot": "^1.2.5",
     "@tailwindcss/vite": "^4.3.0",
     "@tanstack/react-query": "^5.101.2",
     "class-variance-authority": "^0.7.1",
     "clsx": "^2.1.1",
     "framer-motion": "^12.40.0",
     "lucide-react": "^1.17.0",
     "react": "^19.2.6",
     "react-dom": "^19.2.6",
+    "react-router-dom": "^7.18.1",
     "recharts": "^3.8.1",
     "tailwind-merge": "^3.6.0",
     "tailwindcss": "^4.3.0"
   },
   "devDependencies": {
     "@eslint/js": "^10.0.1",
     "@testing-library/jest-dom": "^6.9.1",
     "@testing-library/react": "^16.3.2",
     "@types/node": "^24.12.3",
     "@types/react": "^19.2.14",
diff --git a/src/App.tsx b/src/App.tsx
index 50350b5..66309ef 100644
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -1,81 +1,83 @@
-import { useState, useEffect, type CSSProperties } from 'react'
-import { motion, AnimatePresence } from 'framer-motion'
+import { useEffect, useState, type CSSProperties } from 'react'
+import { AnimatePresence, motion } from 'framer-motion'
+import { Route, Routes, useLocation } from 'react-router-dom'
 import { WeeklyPage } from '@/pages/WeeklyPage'
 import { useCustomers, usePipeline, useTodos } from '@/hooks/useCrmQueries'
-import { type TabId } from '@/layout/navigation'
 import { AppShell } from '@/layout/AppShell'
 import { CompetitivePage } from '@/features/competitive/CompetitivePage'
 import { CustomersPage } from '@/features/customers/CustomersPage'
 import { CustomerDetailModal } from '@/features/customers/CustomerDetailModal'
 import { DashboardPage } from '@/features/dashboard/DashboardPage'
 import { CoachPage } from '@/features/coach/CoachPage'
 import { QuickNoteModal } from '@/features/quick-notes/QuickNoteModal'
 import { AIHubPage } from '@/features/aihub/AIHubPage'
+import { OpportunityDetailPage } from '@/features/pipeline/OpportunityDetailPage'
 import { PipelinePage } from '@/features/pipeline/PipelinePage'
+import { tabFromPath } from '@/routing/appRoutes'
 
-/* ────────────────────────── APP SHELL ────────────────────────── */
 type AppPassthroughProps = {
   className?: string
   style?: CSSProperties
   'data-qoder-id'?: string
   'data-qoder-source'?: string
 }
 
 export default function App(qoderProps: AppPassthroughProps) {
-  const [tab, setTab] = useState<TabId>('dashboard')
+  const location = useLocation()
+  const activeTab = tabFromPath(location.pathname)
   const [theme, setTheme] = useState<'light' | 'dark'>('light')
   const [custModal, setCustModal] = useState<string | null>(null)
   const [qnOpen, setQnOpen] = useState(false)
   const [mobileNav, setMobileNav] = useState(false)
-  const selectTab = (id: TabId) => { setTab(id); setMobileNav(false) }
-
-  // Data hooks — shared across pages
   const custData = useCustomers()
   const todoData = useTodos()
   const pipeData = usePipeline()
 
   useEffect(() => {
     document.documentElement.setAttribute('data-theme', theme)
   }, [theme])
 
   return (
     <AppShell
-      activeTab={tab}
+      activeTab={activeTab}
       theme={theme}
       mobileNavOpen={mobileNav}
       onMobileNavOpen={() => setMobileNav(true)}
       onMobileNavClose={() => setMobileNav(false)}
-      onTabChange={selectTab}
-      onToggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
+      onToggleTheme={() => setTheme(current => current === 'dark' ? 'light' : 'dark')}
       onQuickNote={() => { setQnOpen(true); setMobileNav(false) }}
       className={qoderProps.className}
       style={qoderProps.style}
-      data-qoder-id={qoderProps["data-qoder-id"]}
-      data-qoder-source={qoderProps["data-qoder-source"]}
+      data-qoder-id={qoderProps['data-qoder-id']}
+      data-qoder-source={qoderProps['data-qoder-source']}
       overlays={
         <>
-          {custModal && <CustomerDetailModal id={custModal} customers={custData.customers} onClose={() => setCustModal(null)} onReload={custData.reload} data-qoder-id="qel-customerdetailmodal-96a5648c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-customerdetailmodal-96a5648c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;customerdetailmodal&quot;,&quot;loc&quot;:{&quot;line&quot;:218,&quot;column&quot;:21}}"/>}
-          {qnOpen && <QuickNoteModal customers={custData.customers} onClose={() => setQnOpen(false)} data-qoder-id="qel-quicknotemodal-c1d77994" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-quicknotemodal-c1d77994&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;quicknotemodal&quot;,&quot;loc&quot;:{&quot;line&quot;:219,&quot;column&quot;:18}}"/>}
+          {custModal && <CustomerDetailModal id={custModal} customers={custData.customers} onClose={() => setCustModal(null)} onReload={custData.reload} />}
+          {qnOpen && <QuickNoteModal customers={custData.customers} onClose={() => setQnOpen(false)} />}
         </>
       }
     >
-      <AnimatePresence mode="wait" data-qoder-id="qel-animatepresence-a3d80963" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-animatepresence-a3d80963&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;animatepresence&quot;,&quot;loc&quot;:{&quot;line&quot;:95,&quot;column&quot;:9}}">
+      <AnimatePresence mode="wait">
         <motion.div
-          key={tab}
+          key={location.pathname}
           initial={{ opacity: 0, y: 6 }}
           animate={{ opacity: 1, y: 0 }}
           exit={{ opacity: 0, y: -6 }}
           transition={{ duration: 0.2 }}
-          data-qoder-id="qel-motion-div-90459b4a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-motion-div-90459b4a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;motion-div&quot;,&quot;loc&quot;:{&quot;line&quot;:96,&quot;column&quot;:11}}">
-          {tab === 'dashboard' && <DashboardPage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} todos={todoData.todos} todoData={todoData} onCustClick={setCustModal} pipeStages={pipeData.stages} data-qoder-id="qel-dashboardpage-79c00185" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-dashboardpage-79c00185&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;dashboardpage&quot;,&quot;loc&quot;:{&quot;line&quot;:207,&quot;column&quot;:37}}"/>}
-          {tab === 'customers' && <CustomersPage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} onCustClick={setCustModal} onReload={custData.reload} data-qoder-id="qel-customerspage-868e80de" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-customerspage-868e80de&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;customerspage&quot;,&quot;loc&quot;:{&quot;line&quot;:208,&quot;column&quot;:37}}"/>}
-          {tab === 'pipeline' && <PipelinePage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} pipeData={pipeData} onCustClick={setCustModal} data-qoder-id="qel-pipelinepage-66b940b9" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-pipelinepage-66b940b9&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;pipelinepage&quot;,&quot;loc&quot;:{&quot;line&quot;:209,&quot;column&quot;:36}}"/>}
-          {tab === 'competitive' && <CompetitivePage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} data-qoder-id="qel-competitivepage-f61ccfe0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-competitivepage-f61ccfe0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;competitivepage&quot;,&quot;loc&quot;:{&quot;line&quot;:210,&quot;column&quot;:39}}"/>}
-          {tab === 'coach' && <CoachPage />}
-          {tab === 'weekly' && <WeeklyPage data-qoder-id="qel-weeklypage-802c936f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-weeklypage-802c936f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;weeklypage&quot;,&quot;loc&quot;:{&quot;line&quot;:213,&quot;column&quot;:34}}"/>}
-          {tab === 'aihub' && <AIHubPage />}
+        >
+          <Routes>
+            <Route path="/" element={<DashboardPage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} todos={todoData.todos} todoData={todoData} onCustClick={setCustModal} pipeStages={pipeData.stages} />} />
+            <Route path="/customers" element={<CustomersPage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} onCustClick={setCustModal} onReload={custData.reload} />} />
+            <Route path="/opportunities" element={<PipelinePage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} pipeData={pipeData} onCustClick={setCustModal} />} />
+            <Route path="/opportunities/:id" element={<OpportunityDetailPage />} />
+            <Route path="/competitive" element={<CompetitivePage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} />} />
+            <Route path="/coach" element={<CoachPage />} />
+            <Route path="/weekly" element={<WeeklyPage />} />
+            <Route path="/aihub" element={<AIHubPage />} />
+            <Route path="*" element={<DashboardPage customers={custData.customers} custLoading={custData.loading} custError={custData.error} onRetry={custData.reload} todos={todoData.todos} todoData={todoData} onCustClick={setCustModal} pipeStages={pipeData.stages} />} />
+          </Routes>
         </motion.div>
       </AnimatePresence>
     </AppShell>
   )
 }
diff --git a/src/features/pipeline/OpportunityDetailPage.tsx b/src/features/pipeline/OpportunityDetailPage.tsx
new file mode 100644
index 0000000..f31bba6
--- /dev/null
+++ b/src/features/pipeline/OpportunityDetailPage.tsx
@@ -0,0 +1,57 @@
+import type React from 'react'
+import { Link, useParams } from 'react-router-dom'
+import { Loader2, RefreshCw } from 'lucide-react'
+import { Button } from '@/components/ui/button'
+import { useOpportunity, useOpportunityActivities } from '@/hooks/useCrmQueries'
+import { OpportunityDetailContent } from './OpportunityDetailPanel'
+
+export function OpportunityDetailPage(): React.JSX.Element {
+  const { id: idParam } = useParams<{ id: string }>()
+  const id = Number(idParam)
+  const opportunityId = Number.isInteger(id) && id > 0 ? id : null
+  const { opportunity, loading, error, reload } = useOpportunity(opportunityId)
+  const activityData = useOpportunityActivities(opportunityId)
+
+  if (opportunityId === null) return <NotFoundState />
+
+  if (loading) {
+    return <section className="page-body" style={styles.centerState} aria-live="polite"><Loader2 size={18} className="animate-spin" /> 加载商机详情...</section>
+  }
+
+  if (error || !opportunity) return <NotFoundState onRetry={() => { void reload() }} />
+
+  return (
+    <section className="page-body" style={styles.page}>
+      <header style={styles.header}>
+        <Link to="/opportunities" style={styles.backLink}>返回商机看板</Link>
+        <h1 className="page-title" style={styles.title}>{opportunity.name}</h1>
+      </header>
+      <OpportunityDetailContent
+        opportunityId={opportunityId}
+        opportunity={opportunity}
+        activities={activityData.activities}
+        activitiesLoading={activityData.loading}
+        activitiesError={activityData.error}
+        onReloadActivities={activityData.reload}
+      />
+    </section>
+  )
+}
+
+function NotFoundState({ onRetry }: { onRetry?: () => void }) {
+  return (
+    <section className="page-body" style={styles.centerState}>
+      <div style={{ color: 'var(--status-danger)' }}>商机不存在或已归档</div>
+      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}><RefreshCw size={14} /> 重试</Button>}
+      <Link to="/opportunities" style={styles.backLink}>返回商机看板</Link>
+    </section>
+  )
+}
+
+const styles: Record<string, React.CSSProperties> = {
+  page: { width: '100%', maxWidth: 1120, margin: '0 auto' },
+  header: { padding: '4px 20px 0' },
+  title: { marginTop: 10 },
+  backLink: { color: 'var(--accent)', fontSize: 13, textDecoration: 'none' },
+  centerState: { display: 'flex', minHeight: 240, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'var(--fg-muted)', fontSize: 13 },
+}
diff --git a/src/features/pipeline/OpportunityDetailPanel.tsx b/src/features/pipeline/OpportunityDetailPanel.tsx
index 3d3e6c0..2bd4c47 100644
--- a/src/features/pipeline/OpportunityDetailPanel.tsx
+++ b/src/features/pipeline/OpportunityDetailPanel.tsx
@@ -1,422 +1,247 @@
-import { useMemo, useState } from 'react'
-import { createPortal } from 'react-dom'
-import {
-  Archive,
-  CheckCircle2,
-  Loader2,
-  Plus,
-  RefreshCw,
-  RotateCcw,
-  Save,
-  X,
-  XCircle,
-} from 'lucide-react'
+import { useMemo, useState, type CSSProperties } from 'react'
 import { useQueryClient } from '@tanstack/react-query'
+import { Archive, CheckCircle2, Loader2, Plus, RotateCcw, Save, XCircle } from 'lucide-react'
 import * as api from '@/lib/api'
-import type { OpportunityActivityType, PipelineItem } from '@/lib/api'
-import {
-  opportunityActivitiesQueryKey,
-  opportunityQueryKey,
-  useOpportunity,
-  useOpportunityActivities,
-} from '@/hooks/useCrmQueries'
+import type { OpportunityActivity, OpportunityActivityType, PipelineItem } from '@/lib/api'
+import { invalidateOpportunityQueries, opportunityActivitiesQueryKey, opportunityQueryKey } from '@/hooks/useCrmQueries'
 import { PIPE_STAGES } from '@/lib/data'
 import { Button } from '@/components/ui/button'
 
-type OpportunityDetailPanelProps = {
-  opportunityId: number | null
-  onClose: () => void
-  onUpdated?: () => void
-}
-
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
 
+type OpportunityDetailContentProps = {
+  opportunityId: number
+  opportunity: PipelineItem
+  activities: OpportunityActivity[]
+  activitiesLoading: boolean
+  activitiesError: string | null
+  onReloadActivities: () => void
+}
+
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
 
-function activityLabel(activityType: OpportunityActivityType) {
-  const labels: Record<OpportunityActivityType, string> = {
-    created: '创建',
-    updated: '更新',
-    stage_changed: '阶段变化',
-    marked_won: '赢单',
-    marked_lost: '丢单',
-    restored: '恢复',
-    archived: '归档',
-    migrated: '迁移',
-    note: '记录',
-    next_action: '下一步',
-    blocker: '阻碍',
-    review: '复盘',
-  }
-  return labels[activityType]
-}
-
-function dateLabel(value: string) {
-  if (!value) return '时间未知'
-  return new Date(value.replace(' ', 'T')).toLocaleString('zh-CN', {
-    month: 'short',
-    day: 'numeric',
-    hour: '2-digit',
-    minute: '2-digit',
-  })
+const activityLabels: Record<OpportunityActivityType, string> = {
+  created: '创建', updated: '更新', stage_changed: '阶段变化', marked_won: '赢单', marked_lost: '丢单', restored: '恢复', archived: '归档', migrated: '迁移', note: '记录', next_action: '下一步', blocker: '阻碍', review: '复盘',
 }
 
-export function OpportunityDetailPanel({ opportunityId, onClose, onUpdated }: OpportunityDetailPanelProps) {
+export function OpportunityDetailContent({
+  opportunityId,
+  opportunity,
+  activities,
+  activitiesLoading,
+  activitiesError,
+  onReloadActivities,
+}: OpportunityDetailContentProps) {
   const queryClient = useQueryClient()
-  const { opportunity, loading, error, reload } = useOpportunity(opportunityId)
-  const {
-    activities,
-    loading: activitiesLoading,
-    error: activitiesError,
-    reload: reloadActivities,
-  } = useOpportunityActivities(opportunityId)
   const [draft, setDraft] = useState<{ opportunityId: number; form: OpportunityForm } | null>(null)
   const [saving, setSaving] = useState(false)
   const [action, setAction] = useState<string | null>(null)
   const [activityType, setActivityType] = useState<ManualActivityType>('note')
   const [activityDetail, setActivityDetail] = useState('')
   const [activitySaving, setActivitySaving] = useState(false)
   const [todoSaving, setTodoSaving] = useState(false)
   const [errorMessage, setErrorMessage] = useState<string | null>(null)
   const [statusMessage, setStatusMessage] = useState<string | null>(null)
 
-  const form = opportunity?.id && draft?.opportunityId === opportunity.id
-    ? draft.form
-    : opportunity
-      ? toForm(opportunity)
-      : null
+  const form = draft?.opportunityId === opportunityId ? draft.form : toForm(opportunity)
 
   const stageName = useMemo(
-    () => PIPE_STAGES.find((stage) => stage.num === (form?.pipeStage || opportunity?.pipeStage))?.name || '未分配',
-    [form?.pipeStage, opportunity?.pipeStage],
+    () => PIPE_STAGES.find(stage => stage.num === form.pipeStage)?.name || '未分配',
+    [form.pipeStage],
   )
 
-  if (opportunityId === null) return null
-
-  const invalidateOpportunity = async (updated?: PipelineItem) => {
-    if (opportunityId === null) return
-    if (updated) {
-      queryClient.setQueryData(opportunityQueryKey(opportunityId), updated)
-    }
-    await Promise.all([
-      queryClient.invalidateQueries({ queryKey: ['opportunities'] }),
-      queryClient.invalidateQueries({ queryKey: ['customers'] }),
-      queryClient.invalidateQueries({ queryKey: opportunityQueryKey(opportunityId) }),
-      queryClient.invalidateQueries({ queryKey: opportunityActivitiesQueryKey(opportunityId) }),
-    ])
-    onUpdated?.()
-  }
-
   const updateForm = <K extends keyof OpportunityForm>(key: K, value: OpportunityForm[K]) => {
-    if (!opportunity?.id) return
-    const currentOpportunityId = opportunity.id
-    setDraft((current) => {
-      const base = current && current.opportunityId === currentOpportunityId
-        ? current.form
-        : toForm(opportunity)
-      return { opportunityId: currentOpportunityId, form: { ...base, [key]: value } }
+    setDraft(current => {
+      const currentForm = current?.opportunityId === opportunityId ? current.form : toForm(opportunity)
+      return { opportunityId, form: { ...currentForm, [key]: value } }
     })
   }
 
-  const handleSave = async () => {
-    if (!form || !opportunityId || !form.name.trim()) return
+  const refresh = async (updated?: PipelineItem) => {
+    if (updated) queryClient.setQueryData(opportunityQueryKey(opportunityId), updated)
+    await invalidateOpportunityQueries(queryClient, opportunityId)
+  }
+
+  const save = async () => {
+    if (!form.name.trim()) return
     setSaving(true)
     setErrorMessage(null)
-    setStatusMessage(null)
     try {
       const response = await api.updatePipelineItem(opportunityId, {
-        name: form.name.trim(),
-        stage: form.stage,
-        amount: form.amount,
-        note: form.note,
-        expectedCloseDate: form.expectedCloseDate,
-        statusDescription: form.statusDescription,
+        name: form.name.trim(), stage: form.stage, amount: form.amount, note: form.note,
+        expectedCloseDate: form.expectedCloseDate, statusDescription: form.statusDescription,
         probability: Math.max(0, Math.min(100, Number(form.probability) || 0)),
-        nextAction: form.nextAction,
-        blocker: form.blocker,
-        lostReason: form.lostReason,
+        nextAction: form.nextAction, blocker: form.blocker, lostReason: form.lostReason,
       })
       setDraft({ opportunityId, form: toForm(response.data) })
-      await invalidateOpportunity(response.data)
-    } catch (err) {
-      setErrorMessage(err instanceof Error ? err.message : '保存商机失败')
+      await refresh(response.data)
+    } catch (error) {
+      setErrorMessage(error instanceof Error ? error.message : '保存商机失败')
     } finally {
       setSaving(false)
     }
   }
 
-  const handleStageChange = async (value: number) => {
-    if (!opportunityId || value === form?.pipeStage) return
+  const changeStage = async (stage: number) => {
+    if (stage === form.pipeStage) return
     setAction('stage')
     setErrorMessage(null)
-    setStatusMessage(null)
     try {
-      const response = await api.updatePipelineStage(opportunityId, value)
+      const response = await api.updatePipelineStage(opportunityId, stage)
       setDraft({ opportunityId, form: toForm(response.data) })
-      await invalidateOpportunity(response.data)
-    } catch (err) {
-      setErrorMessage(err instanceof Error ? err.message : '更新阶段失败')
+      await refresh(response.data)
+    } catch (error) {
+      setErrorMessage(error instanceof Error ? error.message : '更新阶段失败')
     } finally {
       setAction(null)
     }
   }
 
-  const handleStatusAction = async (kind: 'win' | 'lost' | 'restore' | 'archive') => {
-    if (!opportunityId) return
-    if (kind === 'lost' && !confirm('确认将该商机标记为丢失吗？')) return
-    if (kind === 'archive' && !confirm('确认归档该商机吗？历史时间线会保留。')) return
+  const updateStatus = async (kind: 'win' | 'lost' | 'restore' | 'archive') => {
+    if ((kind === 'lost' && !confirm('确认将该商机标记为丢失吗？')) || (kind === 'archive' && !confirm('确认归档该商机吗？历史时间线会保留。'))) return
     setAction(kind)
     setErrorMessage(null)
-    setStatusMessage(null)
     try {
       const response = kind === 'win'
         ? await api.markPipelineWin(opportunityId)
         : kind === 'lost'
-          ? await api.markPipelineLost(opportunityId, form?.lostReason || '')
+          ? await api.markPipelineLost(opportunityId, form.lostReason)
           : kind === 'restore'
             ? await api.restorePipeline(opportunityId)
             : await api.deletePipelineItem(opportunityId).then(() => ({ data: { ...opportunity, isArchived: true } }))
-      if (response.data && 'id' in response.data) setDraft({ opportunityId, form: toForm(response.data as PipelineItem) })
-      await invalidateOpportunity(response.data && 'id' in response.data ? response.data as PipelineItem : undefined)
-    } catch (err) {
-      setErrorMessage(err instanceof Error ? err.message : '更新商机状态失败')
+      setDraft({ opportunityId, form: toForm(response.data) })
+      await refresh(response.data)
+    } catch (error) {
+      setErrorMessage(error instanceof Error ? error.message : '更新商机状态失败')
     } finally {
       setAction(null)
     }
   }
 
-  const handleAddActivity = async () => {
-    if (!opportunityId || !activityDetail.trim()) return
+  const addActivity = async () => {
+    if (!activityDetail.trim()) return
     setActivitySaving(true)
     setErrorMessage(null)
-    setStatusMessage(null)
     try {
-      await api.addOpportunityActivity(opportunityId, {
-        activityType,
-        detail: activityDetail,
-        metadata: { source: 'manual-detail-panel' },
-      })
+      await api.addOpportunityActivity(opportunityId, { activityType, detail: activityDetail.trim(), metadata: { source: 'opportunity-detail-page' } })
       setActivityDetail('')
       await queryClient.invalidateQueries({ queryKey: opportunityActivitiesQueryKey(opportunityId) })
-    } catch (err) {
-      setErrorMessage(err instanceof Error ? err.message : '写入时间线失败')
+    } catch (error) {
+      setErrorMessage(error instanceof Error ? error.message : '写入时间线失败')
     } finally {
       setActivitySaving(false)
     }
   }
 
-  const handleCreateFollowup = async () => {
-    if (!opportunity?.customerId || !form?.nextAction.trim()) return
+  const createFollowup = async () => {
+    if (!opportunity.customerId || !form.nextAction.trim()) return
     setTodoSaving(true)
     setErrorMessage(null)
-    setStatusMessage(null)
     try {
-      await api.createTodo({
-        text: `商机跟进：${form.nextAction.trim()}`,
-        customerId: opportunity.customerId,
-        opportunityId,
-      })
+      await api.createTodo({ text: `商机跟进：${form.nextAction.trim()}`, customerId: opportunity.customerId, opportunityId })
       await queryClient.invalidateQueries({ queryKey: ['todos'] })
       setStatusMessage('已生成客户跟进待办')
-    } catch (err) {
-      setErrorMessage(err instanceof Error ? err.message : '生成跟进待办失败')
+    } catch (error) {
+      setErrorMessage(error instanceof Error ? error.message : '生成跟进待办失败')
     } finally {
       setTodoSaving(false)
     }
   }
 
-  const panelBody = loading ? (
-    <div style={styles.centerState}><Loader2 size={18} className="animate-spin" /> 加载商机详情...</div>
-  ) : error || !opportunity || !form ? (
-    <div style={styles.centerState}>
-      <div style={{ color: 'var(--status-danger)' }}>{error || '商机不存在或已归档'}</div>
-      <Button variant="outline" size="sm" onClick={() => { void reload() }}><RefreshCw size={14} /> 重试</Button>
-    </div>
-  ) : (
+  return (
     <div style={styles.content}>
+      {errorMessage && <div style={styles.errorBanner}>{errorMessage}</div>}
+      {statusMessage && <div style={styles.statusBanner}>{statusMessage}</div>}
       <section style={styles.section}>
-        <div style={styles.sectionTitle}>概要</div>
+        <h2 style={styles.sectionTitle}>概要</h2>
         <div style={styles.grid}>
-          <Field label="商机名称" value={form.name} onChange={(value) => updateForm('name', value)} wide />
+          <Field label="商机名称" value={form.name} onChange={value => updateForm('name', value)} wide />
           <Field label="客户" value={opportunity.customerName || opportunity.customerId || '-'} readOnly />
-          <Field label="金额" value={form.amount} onChange={(value) => updateForm('amount', value)} />
-          <Field label="概率 (%)" value={form.probability} type="number" min={0} max={100} onChange={(value) => updateForm('probability', value)} />
-          <Field label="预计关闭" value={form.expectedCloseDate} type="date" onChange={(value) => updateForm('expectedCloseDate', value)} />
-          <Field label="阶段说明" value={form.stage} onChange={(value) => updateForm('stage', value)} />
+          <Field label="金额" value={form.amount} onChange={value => updateForm('amount', value)} />
+          <Field label="概率 (%)" value={form.probability} type="number" min={0} max={100} onChange={value => updateForm('probability', value)} />
+          <Field label="预计关闭" value={form.expectedCloseDate} type="date" onChange={value => updateForm('expectedCloseDate', value)} />
+          <Field label="阶段说明" value={form.stage} onChange={value => updateForm('stage', value)} />
         </div>
         <label style={styles.label}>推进阶段</label>
-        <select
-          value={form.pipeStage}
-          onChange={(event) => { void handleStageChange(Number(event.target.value)) }}
-          style={styles.input}
-          disabled={action === 'stage'}
-        >
-          {PIPE_STAGES.map((stage) => <option key={stage.num} value={stage.num}>{stage.name}</option>)}
+        <select value={form.pipeStage} onChange={event => { void changeStage(Number(event.target.value)) }} style={styles.input} disabled={action === 'stage'}>
+          {PIPE_STAGES.map(stage => <option key={stage.num} value={stage.num}>{stage.name}</option>)}
         </select>
         <div style={styles.stageHint}>{stageName}</div>
       </section>
-
       <section style={styles.section}>
-        <div style={styles.sectionTitle}>作战字段</div>
-        <Field label="状态说明" value={form.statusDescription} onChange={(value) => updateForm('statusDescription', value)} />
-        <div style={styles.actionField}>
-          <TextArea label="下一步动作" value={form.nextAction} onChange={(value) => updateForm('nextAction', value)} />
-          <Button variant="outline" size="sm" onClick={() => { void handleCreateFollowup() }} disabled={todoSaving || !form.nextAction.trim() || !opportunity.customerId}>
-            {todoSaving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} 生成客户跟进待办
-          </Button>
-        </div>
-        <TextArea label="当前阻碍" value={form.blocker} onChange={(value) => updateForm('blocker', value)} />
-        <TextArea label="商机备注" value={form.note} onChange={(value) => updateForm('note', value)} />
-        {opportunity.lost && <TextArea label="丢失原因" value={form.lostReason} onChange={(value) => updateForm('lostReason', value)} />}
-        <Button onClick={() => { void handleSave() }} disabled={saving || !form.name.trim()}>
-          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} 保存商机
+        <h2 style={styles.sectionTitle}>作战字段</h2>
+        <Field label="状态说明" value={form.statusDescription} onChange={value => updateForm('statusDescription', value)} />
+        <TextArea label="下一步动作" value={form.nextAction} onChange={value => updateForm('nextAction', value)} />
+        <Button variant="outline" size="sm" onClick={() => { void createFollowup() }} disabled={todoSaving || !form.nextAction.trim() || !opportunity.customerId}>
+          {todoSaving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} 生成客户跟进待办
         </Button>
+        <TextArea label="当前阻碍" value={form.blocker} onChange={value => updateForm('blocker', value)} />
+        <TextArea label="商机备注" value={form.note} onChange={value => updateForm('note', value)} />
+        {opportunity.lost && <TextArea label="丢失原因" value={form.lostReason} onChange={value => updateForm('lostReason', value)} />}
+        <Button onClick={() => { void save() }} disabled={saving || !form.name.trim()}>{saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} 保存商机</Button>
       </section>
-
       <section style={styles.section}>
-        <div style={styles.sectionTitle}>状态操作</div>
+        <h2 style={styles.sectionTitle}>状态操作</h2>
         <div style={styles.actions}>
-          {!opportunity.won && <Button variant="outline" size="sm" onClick={() => { void handleStatusAction('win') }} disabled={!!action}><CheckCircle2 size={14} /> 赢单</Button>}
-          {!opportunity.lost && !opportunity.won && <Button variant="outline" size="sm" onClick={() => { void handleStatusAction('lost') }} disabled={!!action}><XCircle size={14} /> 丢单</Button>}
-          {(opportunity.lost || opportunity.won) && <Button variant="outline" size="sm" onClick={() => { void handleStatusAction('restore') }} disabled={!!action}><RotateCcw size={14} /> 恢复</Button>}
-          {!opportunity.isArchived && <Button variant="ghost" size="sm" onClick={() => { void handleStatusAction('archive') }} disabled={!!action}><Archive size={14} /> 归档</Button>}
+          {!opportunity.won && <Button variant="outline" size="sm" onClick={() => { void updateStatus('win') }} disabled={!!action}><CheckCircle2 size={14} /> 赢单</Button>}
+          {!opportunity.lost && !opportunity.won && <Button variant="outline" size="sm" onClick={() => { void updateStatus('lost') }} disabled={!!action}><XCircle size={14} /> 丢单</Button>}
+          {(opportunity.lost || opportunity.won) && <Button variant="outline" size="sm" onClick={() => { void updateStatus('restore') }} disabled={!!action}><RotateCcw size={14} /> 恢复</Button>}
+          {!opportunity.isArchived && <Button variant="ghost" size="sm" onClick={() => { void updateStatus('archive') }} disabled={!!action}><Archive size={14} /> 归档</Button>}
         </div>
       </section>
-
       <section style={styles.section}>
-        <div style={styles.sectionTitle}>时间线</div>
+        <h2 style={styles.sectionTitle}>时间线</h2>
         <div style={styles.activityComposer}>
-          <select value={activityType} onChange={(event) => setActivityType(event.target.value as ManualActivityType)} style={styles.input}>
-            <option value="note">记录</option>
-            <option value="next_action">下一步</option>
-            <option value="blocker">阻碍</option>
-            <option value="review">复盘</option>
+          <select value={activityType} onChange={event => setActivityType(event.target.value as ManualActivityType)} style={styles.input}>
+            <option value="note">记录</option><option value="next_action">下一步</option><option value="blocker">阻碍</option><option value="review">复盘</option>
           </select>
-          <textarea
-            value={activityDetail}
-            onChange={(event) => setActivityDetail(event.target.value)}
-            placeholder="记录一次客户动作、判断或复盘..."
-            style={{ ...styles.input, minHeight: 68, resize: 'vertical' }}
-          />
-          <Button size="sm" onClick={() => { void handleAddActivity() }} disabled={activitySaving || !activityDetail.trim()}>
-            {activitySaving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} 添加记录
-          </Button>
+          <textarea value={activityDetail} onChange={event => setActivityDetail(event.target.value)} placeholder="记录一次客户动作、判断或复盘..." style={{ ...styles.input, minHeight: 68, resize: 'vertical' }} />
+          <Button size="sm" onClick={() => { void addActivity() }} disabled={activitySaving || !activityDetail.trim()}>{activitySaving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} 添加记录</Button>
         </div>
-        {activitiesLoading ? (
-          <div style={styles.muted}><Loader2 size={14} className="animate-spin" /> 加载时间线...</div>
-        ) : activitiesError ? (
-          <div style={styles.errorRow}>{activitiesError}<Button variant="ghost" size="sm" onClick={() => { void reloadActivities() }}>重试</Button></div>
-        ) : activities.length === 0 ? (
-          <div style={styles.muted}>暂无时间线记录</div>
-        ) : (
-          <div style={styles.timeline}>
-            {activities.map((activity) => (
-              <div key={activity.id} style={styles.timelineItem}>
-                <div style={styles.timelineDot} />
-                <div style={{ minWidth: 0 }}>
-                  <div style={styles.timelineMeta}>{activityLabel(activity.activityType)} · {dateLabel(activity.createdAt)}</div>
-                  <div style={styles.timelineDetail}>{activity.detail || '无详细内容'}</div>
-                </div>
-              </div>
-            ))}
-          </div>
-        )}
+        {activitiesLoading ? <div style={styles.muted}><Loader2 size={14} className="animate-spin" /> 加载时间线...</div> : activitiesError ? <div style={styles.errorRow}>{activitiesError}<Button variant="ghost" size="sm" onClick={onReloadActivities}>重试</Button></div> : activities.length === 0 ? <div style={styles.muted}>暂无时间线记录</div> : <div style={styles.timeline}>
+          {activities.map(activity => <div key={activity.id} style={styles.timelineItem}><div style={styles.timelineDot} /><div><div style={styles.timelineMeta}>{activityLabels[activity.activityType]} · {new Date(activity.createdAt.replace(' ', 'T')).toLocaleString('zh-CN')}</div><div style={styles.timelineDetail}>{activity.detail || '无详细内容'}</div></div></div>)}
+        </div>}
       </section>
     </div>
   )
-
-  return createPortal(
-    <div style={styles.backdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
-      <aside style={styles.panel} role="dialog" aria-modal="true" aria-label="商机详情">
-        <header style={styles.header}>
-          <div style={{ minWidth: 0 }}>
-            <div style={styles.eyebrow}>商机详情</div>
-            <h2 style={styles.title}>{opportunity?.name || '加载中'}</h2>
-          </div>
-          <Button variant="ghost" size="icon" onClick={onClose} aria-label="关闭商机详情" title="关闭"><X size={16} /></Button>
-        </header>
-        {errorMessage && <div style={styles.errorBanner}>{errorMessage}</div>}
-        {statusMessage && <div style={styles.statusBanner}>{statusMessage}</div>}
-        {panelBody}
-      </aside>
-    </div>,
-    document.body,
-  )
 }
 
-function Field({ label, value, onChange, type = 'text', min, max, readOnly = false, wide = false }: {
-  label: string; value: string; onChange?: (value: string) => void; type?: string; min?: number; max?: number; readOnly?: boolean; wide?: boolean;
-}) {
-  return (
-    <label style={{ ...styles.field, ...(wide ? { gridColumn: '1 / -1' } : {}) }}>
-      <span style={styles.label}>{label}</span>
-      <input value={value} type={type} min={min} max={max} readOnly={readOnly} onChange={(event) => onChange?.(event.target.value)} style={styles.input} />
-    </label>
-  )
+function Field({ label, value, onChange, type = 'text', min, max, readOnly = false, wide = false }: { label: string; value: string; onChange?: (value: string) => void; type?: string; min?: number; max?: number; readOnly?: boolean; wide?: boolean }) {
+  return <label style={{ ...styles.field, ...(wide ? { gridColumn: '1 / -1' } : {}) }}><span style={styles.label}>{label}</span><input value={value} type={type} min={min} max={max} readOnly={readOnly} onChange={event => onChange?.(event.target.value)} style={styles.input} /></label>
 }
 
 function TextArea({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
-  return (
-    <label style={styles.field}>
-      <span style={styles.label}>{label}</span>
-      <textarea value={value} onChange={(event) => onChange(event.target.value)} style={{ ...styles.input, minHeight: 58, resize: 'vertical' }} />
-    </label>
-  )
+  return <label style={styles.field}><span style={styles.label}>{label}</span><textarea value={value} onChange={event => onChange(event.target.value)} style={{ ...styles.input, minHeight: 58, resize: 'vertical' }} /></label>
 }
 
-const styles: Record<string, React.CSSProperties> = {
-  backdrop: { position: 'fixed', inset: 0, zIndex: 100, display: 'flex', justifyContent: 'flex-end', background: 'rgba(15, 23, 42, 0.28)' },
-  panel: { width: 'min(560px, 100vw)', height: '100%', overflowY: 'auto', paddingBottom: 'env(safe-area-inset-bottom, 0px)', background: 'var(--bg-card)', borderLeft: '1px solid var(--border)', boxShadow: '-12px 0 32px rgba(15, 23, 42, 0.18)' },
-  header: { position: 'sticky', top: 0, zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, padding: '18px 20px', background: 'var(--bg-card)', borderBottom: '1px solid var(--border)' },
-  eyebrow: { color: 'var(--fg-muted)', fontSize: 11, textTransform: 'uppercase' },
-  title: { margin: '3px 0 0', color: 'var(--fg)', fontSize: 20, lineHeight: 1.25, overflowWrap: 'anywhere' },
-  content: { padding: 20 },
-  section: { paddingBottom: 20, marginBottom: 20, borderBottom: '1px solid var(--border)' },
-  sectionTitle: { marginBottom: 12, color: 'var(--fg)', fontSize: 14, fontWeight: 700 },
-  grid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 },
-  field: { display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 10, minWidth: 0 },
-  actionField: { display: 'grid', gap: 6, marginBottom: 10 },
-  label: { color: 'var(--fg-tertiary)', fontSize: 11 },
-  input: { width: '100%', boxSizing: 'border-box', padding: '8px 10px', color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', font: 'inherit', fontSize: 13 },
-  stageHint: { marginTop: 5, color: 'var(--fg-muted)', fontSize: 11 },
-  actions: { display: 'flex', flexWrap: 'wrap', gap: 8 },
-  activityComposer: { display: 'grid', gap: 8, marginBottom: 16 },
-  timeline: { display: 'grid', gap: 14 },
-  timelineItem: { position: 'relative', display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr)', gap: 10 },
-  timelineDot: { width: 8, height: 8, marginTop: 5, borderRadius: '50%', background: 'var(--status-info)' },
-  timelineMeta: { color: 'var(--fg-muted)', fontSize: 11 },
-  timelineDetail: { marginTop: 3, color: 'var(--fg-secondary)', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
-  muted: { display: 'flex', alignItems: 'center', gap: 6, color: 'var(--fg-muted)', fontSize: 12 },
-  errorRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, color: 'var(--status-danger)', fontSize: 12 },
-  errorBanner: { margin: '12px 20px 0', padding: '9px 10px', color: 'var(--status-danger)', background: 'rgba(220, 38, 38, 0.08)', border: '1px solid rgba(220, 38, 38, 0.22)', borderRadius: 'var(--radius-sm)', fontSize: 12 },
-  statusBanner: { margin: '12px 20px 0', padding: '9px 10px', color: 'var(--status-success)', background: 'rgba(22, 163, 74, 0.08)', border: '1px solid rgba(22, 163, 74, 0.22)', borderRadius: 'var(--radius-sm)', fontSize: 12 },
-  centerState: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 240, padding: 20, color: 'var(--fg-muted)', fontSize: 13 },
+const styles: Record<string, CSSProperties> = {
+  content: { padding: 20 }, section: { paddingBottom: 20, marginBottom: 20, borderBottom: '1px solid var(--border)' }, sectionTitle: { margin: '0 0 12px', color: 'var(--fg)', fontSize: 14, fontWeight: 700 }, grid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }, field: { display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 10, minWidth: 0 }, label: { color: 'var(--fg-tertiary)', fontSize: 11 }, input: { width: '100%', boxSizing: 'border-box', padding: '8px 10px', color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', font: 'inherit', fontSize: 13 }, stageHint: { marginTop: 5, color: 'var(--fg-muted)', fontSize: 11 }, actions: { display: 'flex', flexWrap: 'wrap', gap: 8 }, activityComposer: { display: 'grid', gap: 8, marginBottom: 16 }, timeline: { display: 'grid', gap: 14 }, timelineItem: { display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr)', gap: 10 }, timelineDot: { width: 8, height: 8, marginTop: 5, borderRadius: '50%', background: 'var(--status-info)' }, timelineMeta: { color: 'var(--fg-muted)', fontSize: 11 }, timelineDetail: { marginTop: 3, color: 'var(--fg-secondary)', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }, muted: { display: 'flex', alignItems: 'center', gap: 6, color: 'var(--fg-muted)', fontSize: 12 }, errorRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, color: 'var(--status-danger)', fontSize: 12 }, errorBanner: { marginBottom: 12, padding: '9px 10px', color: 'var(--status-danger)', background: 'rgba(220, 38, 38, 0.08)', border: '1px solid rgba(220, 38, 38, 0.22)', borderRadius: 'var(--radius-sm)', fontSize: 12 }, statusBanner: { marginBottom: 12, padding: '9px 10px', color: 'var(--status-success)', background: 'rgba(22, 163, 74, 0.08)', border: '1px solid rgba(22, 163, 74, 0.22)', borderRadius: 'var(--radius-sm)', fontSize: 12 },
 }
diff --git a/src/features/pipeline/PipelinePage.tsx b/src/features/pipeline/PipelinePage.tsx
index 5391885..cb98def 100644
--- a/src/features/pipeline/PipelinePage.tsx
+++ b/src/features/pipeline/PipelinePage.tsx
@@ -1,50 +1,51 @@
 import { useState } from 'react'
+import { useNavigate } from 'react-router-dom'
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
-import { OpportunityDetailPanel } from './OpportunityDetailPanel'
 /* ═══════════════════════ PAGE 3: PIPELINE ═════════════════════ */
 export function PipelinePage({ customers, custLoading, custError, onRetry, pipeData }: {
   customers: Customer[]; custLoading: boolean; custError: string | null; onRetry: () => void;
   pipeData: { stages: PipelineStageSummary[]; loading: boolean; error: string | null; reload: () => void | Promise<void> };
   onCustClick: (id: string) => void;
 }) {
+  const navigate = useNavigate()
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
-  const [selectedOpportunityId, setSelectedOpportunityId] = useState<number | null>(null)
+  const openOpportunity = (id: number) => navigate(`/opportunities/${id}`)
   const totalPipeItems = pipeData.stages.reduce((s, st) => s + (st.items?.length || 0), 0)
 
   // Load lost items when toggled
   const loadLostItems = async () => {
     setLostLoading(true)
     try {
       const res = await api.getLostPipelineItems()
       setLostItems(res.data)
     } catch { /* ignore */ }
     finally { setLostLoading(false) }
@@ -195,22 +196,22 @@ export function PipelinePage({ customers, custLoading, custError, onRetry, pipeD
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
-                    onClick={() => { if (item.id) setSelectedOpportunityId(item.id) }}
-                    onKeyDown={(event) => { if (event.key === 'Enter' && item.id) setSelectedOpportunityId(item.id) }}
+                    onClick={() => { if (item.id) openOpportunity(item.id) }}
+                    onKeyDown={(event) => { if (event.key === 'Enter' && item.id) openOpportunity(item.id) }}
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
@@ -251,21 +252,21 @@ export function PipelinePage({ customers, custLoading, custError, onRetry, pipeD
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
-                    <div key={item.id} className="card" role="button" tabIndex={0} onClick={() => { if (item.id) setSelectedOpportunityId(item.id) }} onKeyDown={(event) => { if (event.key === 'Enter' && item.id) setSelectedOpportunityId(item.id) }} style={{ opacity: 0.7, borderLeft: '3px solid var(--status-danger)' }} data-qoder-id="qel-card-40f1a3e5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-40f1a3e5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:1198,&quot;column&quot;:21}}">
+                    <div key={item.id} className="card" role="button" tabIndex={0} onClick={() => { if (item.id) openOpportunity(item.id) }} onKeyDown={(event) => { if (event.key === 'Enter' && item.id) openOpportunity(item.id) }} style={{ opacity: 0.7, borderLeft: '3px solid var(--status-danger)' }} data-qoder-id="qel-card-40f1a3e5" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-40f1a3e5&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:1198,&quot;column&quot;:21}}">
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
@@ -311,41 +312,32 @@ export function PipelinePage({ customers, custLoading, custError, onRetry, pipeD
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
-                    <div key={item.id} className="card" role="button" tabIndex={0} onClick={() => { if (item.id) setSelectedOpportunityId(item.id) }} onKeyDown={(event) => { if (event.key === 'Enter' && item.id) setSelectedOpportunityId(item.id) }} style={{ opacity: 0.8, borderLeft: '3px solid var(--status-success)' }} data-qoder-id="qel-card-bdf92471" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-bdf92471&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:1258,&quot;column&quot;:21}}">
+                    <div key={item.id} className="card" role="button" tabIndex={0} onClick={() => { if (item.id) openOpportunity(item.id) }} onKeyDown={(event) => { if (event.key === 'Enter' && item.id) openOpportunity(item.id) }} style={{ opacity: 0.8, borderLeft: '3px solid var(--status-success)' }} data-qoder-id="qel-card-bdf92471" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-card-bdf92471&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;PipelinePage&quot;,&quot;elementRole&quot;:&quot;card&quot;,&quot;loc&quot;:{&quot;line&quot;:1258,&quot;column&quot;:21}}">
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
-      <OpportunityDetailPanel
-        opportunityId={selectedOpportunityId}
-        onClose={() => setSelectedOpportunityId(null)}
-        onUpdated={() => {
-          pipeData.reload()
-          if (showLost) void loadLostItems()
-          if (showWon) void loadWonItems()
-        }}
-      />
     </>
   )
 }
diff --git a/src/hooks/useCrmQueries.test.tsx b/src/hooks/useCrmQueries.test.tsx
index fbac72c..d01f7a2 100644
--- a/src/hooks/useCrmQueries.test.tsx
+++ b/src/hooks/useCrmQueries.test.tsx
@@ -1,16 +1,16 @@
 import type { PropsWithChildren } from 'react'
 import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
 import { renderHook, waitFor } from '@testing-library/react'
 import { beforeEach, describe, expect, it, vi } from 'vitest'
 import * as api from '@/lib/api'
-import { usePipeline, useTodos } from './useCrmQueries'
+import { invalidateOpportunityQueries, usePipeline, useTodos } from './useCrmQueries'
 
 vi.mock('@/lib/api', async importOriginal => {
   const actual = await importOriginal<typeof import('@/lib/api')>()
   return {
     ...actual,
     getTodos: vi.fn(),
     getPipelineSummary: vi.fn(),
   }
 })
 
@@ -57,11 +57,21 @@ describe('CRM query errors', () => {
     vi.mocked(api.getPipelineSummary).mockResolvedValue({ data: [] })
     const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
     const { result } = renderHook(() => usePipeline(), { wrapper })
     await waitFor(() => expect(result.current.loading).toBe(false))
 
     await result.current.reload()
 
     expect(invalidate).toHaveBeenCalledWith({ queryKey: ['opportunities'] })
     expect(invalidate).toHaveBeenCalledWith({ queryKey: ['customers'] })
   })
+
+  it('invalidates opportunity detail, activity, and board queries after an opportunity mutation', async () => {
+    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
+
+    await invalidateOpportunityQueries(queryClient, 42)
+
+    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['opportunity', 42] })
+    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['opportunity', 42, 'activities'] })
+    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['opportunities'] })
+  })
 })
diff --git a/src/hooks/useCrmQueries.ts b/src/hooks/useCrmQueries.ts
index 0b555ee..3195370 100644
--- a/src/hooks/useCrmQueries.ts
+++ b/src/hooks/useCrmQueries.ts
@@ -4,20 +4,28 @@ import * as api from '@/lib/api'
 import type { BattleOverview, Customer, OpportunityActivity, PipelineItem, PipelineStageSummary, Todo as TodoItem } from '@/lib/api'
 
 const customerQueryKey = ['customers'] as const
 const todoQueryKey = ['todos', 'all'] as const
 const pipelineQueryKey = ['opportunities', 'summary'] as const
 const battleOverviewQueryKey = ['dashboard', 'battle-overview'] as const
 
 export const opportunityQueryKey = (id: number) => ['opportunity', id] as const
 export const opportunityActivitiesQueryKey = (id: number) => ['opportunity', id, 'activities'] as const
 
+export async function invalidateOpportunityQueries(queryClient: ReturnType<typeof useQueryClient>, id: number) {
+  await Promise.all([
+    queryClient.invalidateQueries({ queryKey: opportunityQueryKey(id) }),
+    queryClient.invalidateQueries({ queryKey: opportunityActivitiesQueryKey(id) }),
+    queryClient.invalidateQueries({ queryKey: ['opportunities'] }),
+  ])
+}
+
 function errorMessage(error: unknown) {
   return error instanceof Error ? error.message : error ? String(error) : null
 }
 
 function applyState<T>(current: T, action: SetStateAction<T>) {
   return typeof action === 'function'
     ? (action as (prev: T) => T)(current)
     : action
 }
 
diff --git a/src/layout/AppShell.tsx b/src/layout/AppShell.tsx
index b32a0e1..449770a 100644
--- a/src/layout/AppShell.tsx
+++ b/src/layout/AppShell.tsx
@@ -1,48 +1,49 @@
 import type { CSSProperties, ReactNode } from 'react'
 import { Menu, Moon, Sun, Zap } from 'lucide-react'
+import { useNavigate } from 'react-router-dom'
 import { cn } from '@/lib/utils'
 import { NAV_ITEMS, type TabId } from '@/layout/navigation'
+import { TAB_PATHS } from '@/routing/appRoutes'
 
 type AppShellProps = {
   activeTab: TabId
   theme: 'light' | 'dark'
   mobileNavOpen: boolean
   onMobileNavOpen: () => void
   onMobileNavClose: () => void
-  onTabChange: (id: TabId) => void
   onToggleTheme: () => void
   onQuickNote: () => void
   children: ReactNode
   overlays?: ReactNode
   className?: string
   style?: CSSProperties
   'data-qoder-id'?: string
   'data-qoder-source'?: string
 }
 
 export function AppShell({
   activeTab,
   theme,
   mobileNavOpen,
   onMobileNavOpen,
   onMobileNavClose,
-  onTabChange,
   onToggleTheme,
   onQuickNote,
   children,
   overlays,
   className,
   style,
   'data-qoder-id': qoderId,
   'data-qoder-source': qoderSource,
 }: AppShellProps) {
+  const navigate = useNavigate()
   const moreActive = ['competitive', 'coach', 'weekly', 'aihub'].includes(activeTab)
 
   return (
     <div className={["app-layout", className].filter(Boolean).join(" ")} data-component="AppShell" style={style} data-qoder-id={qoderId} data-qoder-source={qoderSource}>
       <div className="mobile-header" data-qoder-id="qel-mobile-header-7733e646" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-mobile-header-7733e646&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;mobile-header&quot;,&quot;loc&quot;:{&quot;line&quot;:59,&quot;column&quot;:7}}">
         <button className="mobile-hamburger" onClick={onMobileNavOpen} aria-label="打开导航" aria-expanded={mobileNavOpen} aria-controls="app-sidebar" data-qoder-id="qel-mobile-hamburger-873bae8b" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-mobile-hamburger-873bae8b&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;mobile-hamburger&quot;,&quot;loc&quot;:{&quot;line&quot;:60,&quot;column&quot;:9}}">
           <Menu size={20} data-qoder-id="qel-menu-a285b646" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-menu-a285b646&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;menu&quot;,&quot;loc&quot;:{&quot;line&quot;:61,&quot;column&quot;:11}}" />
         </button>
         <span className="mobile-header-title" data-qoder-id="qel-mobile-header-title-4ee34c40" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-mobile-header-title-4ee34c40&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;mobile-header-title&quot;,&quot;loc&quot;:{&quot;line&quot;:63,&quot;column&quot;:9}}">Sales CRM</span>
         <button className="mobile-hamburger" onClick={onToggleTheme} aria-label={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'} data-qoder-id="qel-mobile-hamburger-883bb01e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-mobile-hamburger-883bb01e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;mobile-hamburger&quot;,&quot;loc&quot;:{&quot;line&quot;:64,&quot;column&quot;:9}}">
@@ -54,21 +55,21 @@ export function AppShell({
 
       <aside id="app-sidebar" className={cn('sidebar', mobileNavOpen && 'drawer-open')} data-component="Sidebar" data-qoder-id="qel-sidebar-9297e275" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-9297e275&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar&quot;,&quot;loc&quot;:{&quot;line&quot;:57,&quot;column&quot;:7}}">
         <div className="sidebar-brand" data-qoder-id="qel-sidebar-brand-6028b41a" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-brand-6028b41a&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-brand&quot;,&quot;loc&quot;:{&quot;line&quot;:58,&quot;column&quot;:9}}">
           <div className="sidebar-brand-title" data-qoder-id="qel-sidebar-brand-title-337a837c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-brand-title-337a837c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-brand-title&quot;,&quot;loc&quot;:{&quot;line&quot;:59,&quot;column&quot;:11}}">Sales CRM</div>
           <div className="sidebar-brand-sub" data-qoder-id="qel-sidebar-brand-sub-721b69b1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-brand-sub-721b69b1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-brand-sub&quot;,&quot;loc&quot;:{&quot;line&quot;:60,&quot;column&quot;:11}}">OEM 南京区域 · FY26</div>
         </div>
 
         <div className="sidebar-section" data-qoder-id="qel-sidebar-section-5285a2e1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-section-5285a2e1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-section&quot;,&quot;loc&quot;:{&quot;line&quot;:63,&quot;column&quot;:9}}">
           <div className="sidebar-section-label" data-qoder-id="qel-sidebar-section-label-32c2e865" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-section-label-32c2e865&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-section-label&quot;,&quot;loc&quot;:{&quot;line&quot;:64,&quot;column&quot;:11}}">导航</div>
           {NAV_ITEMS.map(item => (
-            <button key={item.id} className={cn('sidebar-item', activeTab === item.id && 'active')} onClick={() => onTabChange(item.id)} data-qoder-id="qel-button-e144d554" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-e144d554&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:66,&quot;column&quot;:13}}">
+            <button key={item.id} className={cn('sidebar-item', activeTab === item.id && 'active')} onClick={() => { navigate(TAB_PATHS[item.id]); onMobileNavClose() }} data-qoder-id="qel-button-e144d554" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-e144d554&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:66,&quot;column&quot;:13}}">
               {item.icon}
               <span data-qoder-id="qel-span-4a02c36d" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-4a02c36d&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:72,&quot;column&quot;:15}}">{item.label}</span>
             </button>
           ))}
         </div>
 
         <div className="sidebar-footer" data-qoder-id="qel-sidebar-footer-202f9bc1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-footer-202f9bc1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-footer&quot;,&quot;loc&quot;:{&quot;line&quot;:77,&quot;column&quot;:9}}">
           <button className="sidebar-item" onClick={onQuickNote} data-qoder-id="qel-sidebar-item-dab28eeb" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-sidebar-item-dab28eeb&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;sidebar-item&quot;,&quot;loc&quot;:{&quot;line&quot;:78,&quot;column&quot;:11}}">
             <Zap size={18} data-qoder-id="qel-zap-2547267c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-zap-2547267c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;zap&quot;,&quot;loc&quot;:{&quot;line&quot;:79,&quot;column&quot;:13}}" />
             <span data-qoder-id="qel-span-b1fb1860" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-b1fb1860&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:80,&quot;column&quot;:13}}">速记</span>
@@ -81,21 +82,21 @@ export function AppShell({
       </aside>
 
       <div className="main-content" data-component="MainContent" data-qoder-id="qel-maincontent-be46cf2f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-maincontent-be46cf2f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;maincontent&quot;,&quot;loc&quot;:{&quot;line&quot;:94,&quot;column&quot;:7}}">
         {children}
       </div>
 
       {overlays}
 
       <nav className="bottom-tabs" data-qoder-id="qel-bottom-tabs-3cd06e47" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-bottom-tabs-3cd06e47&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;bottom-tabs&quot;,&quot;loc&quot;:{&quot;line&quot;:134,&quot;column&quot;:7}}">
         {NAV_ITEMS.slice(0, 3).map(item => (
-          <button key={item.id} className={cn('bottom-tab-item', activeTab === item.id && 'active')} onClick={() => onTabChange(item.id)} data-qoder-id="qel-button-594c4e01" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-594c4e01&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:136,&quot;column&quot;:11}}">
+          <button key={item.id} className={cn('bottom-tab-item', activeTab === item.id && 'active')} onClick={() => { navigate(TAB_PATHS[item.id]); onMobileNavClose() }} data-qoder-id="qel-button-594c4e01" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-594c4e01&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:136,&quot;column&quot;:11}}">
             {item.icon}
             <span data-qoder-id="qel-span-bc0c713f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-bc0c713f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:142,&quot;column&quot;:13}}">{item.label}</span>
           </button>
         ))}
         <button className={cn('bottom-tab-item', moreActive && 'active')} onClick={onMobileNavOpen} data-qoder-id="qel-button-554e864c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-554e864c&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:145,&quot;column&quot;:9}}">
           <Menu size={18} data-qoder-id="qel-menu-398f9e57" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-menu-398f9e57&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;menu&quot;,&quot;loc&quot;:{&quot;line&quot;:149,&quot;column&quot;:11}}" />
           <span data-qoder-id="qel-span-bd0c72d2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-bd0c72d2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;App&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:150,&quot;column&quot;:11}}">更多</span>
         </button>
       </nav>
     </div>
diff --git a/src/main.tsx b/src/main.tsx
index 7599654..366e029 100644
--- a/src/main.tsx
+++ b/src/main.tsx
@@ -1,14 +1,17 @@
 import { StrictMode } from 'react'
 import { createRoot } from 'react-dom/client'
 import { QueryClientProvider } from '@tanstack/react-query'
+import { BrowserRouter } from 'react-router-dom'
 import './index.css'
 import App from './App.tsx'
 import { queryClient } from './lib/queryClient'
 
 createRoot(document.getElementById('root')!).render(
   <StrictMode data-qoder-id="qel-strictmode-a927e23c" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-strictmode-a927e23c&quot;,&quot;filePath&quot;:&quot;react-vite/src/main.tsx&quot;,&quot;componentName&quot;:&quot;Unknown&quot;,&quot;elementRole&quot;:&quot;strictmode&quot;,&quot;loc&quot;:{&quot;line&quot;:7,&quot;column&quot;:3}}">
     <QueryClientProvider client={queryClient}>
-      <App  data-qoder-id="qel-app-2d8ad8cd" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-app-2d8ad8cd&quot;,&quot;filePath&quot;:&quot;react-vite/src/main.tsx&quot;,&quot;componentName&quot;:&quot;Unknown&quot;,&quot;elementRole&quot;:&quot;app&quot;,&quot;loc&quot;:{&quot;line&quot;:8,&quot;column&quot;:5}}"/>
+      <BrowserRouter>
+        <App  data-qoder-id="qel-app-2d8ad8cd" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-app-2d8ad8cd&quot;,&quot;filePath&quot;:&quot;react-vite/src/main.tsx&quot;,&quot;componentName&quot;:&quot;Unknown&quot;,&quot;elementRole&quot;:&quot;app&quot;,&quot;loc&quot;:{&quot;line&quot;:8,&quot;column&quot;:5}}"/>
+      </BrowserRouter>
     </QueryClientProvider>
   </StrictMode>,
 )
diff --git a/src/routing/AppRoutes.test.tsx b/src/routing/AppRoutes.test.tsx
new file mode 100644
index 0000000..c030548
--- /dev/null
+++ b/src/routing/AppRoutes.test.tsx
@@ -0,0 +1,76 @@
+import type { PropsWithChildren } from 'react'
+import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
+import { fireEvent, render, screen } from '@testing-library/react'
+import { MemoryRouter } from 'react-router-dom'
+import { beforeEach, describe, expect, it, vi } from 'vitest'
+import App from '@/App'
+import * as api from '@/lib/api'
+import { TAB_PATHS, tabFromPath } from './appRoutes'
+
+vi.mock('@/lib/api', async importOriginal => {
+  const actual = await importOriginal<typeof import('@/lib/api')>()
+  return {
+    ...actual,
+    getCustomers: vi.fn(),
+    getTodos: vi.fn(),
+    getPipelineSummary: vi.fn(),
+    getOpportunity: vi.fn(),
+    getOpportunityActivities: vi.fn(),
+  }
+})
+
+const opportunity: api.PipelineItem = {
+  id: 42,
+  name: '验收测试-独立商机',
+  customerId: 'customer-1',
+  customerName: '验收客户',
+  pipeStage: 1,
+}
+
+function renderAppAt(path: string) {
+  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
+
+  function Wrapper({ children }: PropsWithChildren) {
+    return (
+      <QueryClientProvider client={queryClient}>
+        <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
+      </QueryClientProvider>
+    )
+  }
+
+  return render(<App />, { wrapper: Wrapper })
+}
+
+describe('App routes', () => {
+  beforeEach(() => {
+    vi.mocked(api.getCustomers).mockResolvedValue({ data: [] })
+    vi.mocked(api.getTodos).mockResolvedValue({ data: [] })
+    vi.mocked(api.getPipelineSummary).mockResolvedValue({ data: [] })
+    vi.mocked(api.getOpportunityActivities).mockResolvedValue({ data: [] })
+  })
+
+  it('maps opportunity detail URLs to the pipeline tab', () => {
+    expect(TAB_PATHS.pipeline).toBe('/opportunities')
+    expect(tabFromPath('/opportunities/42')).toBe('pipeline')
+  })
+
+  it('renders an opportunity as an independent page and returns to the board', async () => {
+    vi.mocked(api.getOpportunity).mockResolvedValue({ data: opportunity })
+    renderAppAt('/opportunities/42')
+
+    expect(await screen.findByRole('heading', { name: '验收测试-独立商机' })).toBeInTheDocument()
+    expect(screen.getByRole('link', { name: '返回商机看板' })).toHaveAttribute('href', '/opportunities')
+
+    fireEvent.click(screen.getByRole('link', { name: '返回商机看板' }))
+
+    expect(await screen.findByRole('heading', { name: '商机推进' })).toBeInTheDocument()
+  })
+
+  it('shows an invalid opportunity without opening a dialog portal', async () => {
+    vi.mocked(api.getOpportunity).mockRejectedValue(new Error('商机不存在或已归档'))
+    renderAppAt('/opportunities/404')
+
+    expect(await screen.findByText('商机不存在或已归档')).toBeInTheDocument()
+    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
+  })
+})
diff --git a/src/routing/appRoutes.ts b/src/routing/appRoutes.ts
new file mode 100644
index 0000000..3c147f9
--- /dev/null
+++ b/src/routing/appRoutes.ts
@@ -0,0 +1,17 @@
+import type { TabId } from '@/layout/navigation'
+
+export const TAB_PATHS: Record<TabId, string> = {
+  dashboard: '/',
+  customers: '/customers',
+  pipeline: '/opportunities',
+  competitive: '/competitive',
+  coach: '/coach',
+  weekly: '/weekly',
+  aihub: '/aihub',
+}
+
+export function tabFromPath(pathname: string): TabId {
+  if (pathname.startsWith('/opportunities')) return 'pipeline'
+  const match = Object.entries(TAB_PATHS).find(([, path]) => path !== '/' && pathname.startsWith(path))
+  return (match?.[0] as TabId | undefined) ?? 'dashboard'
+}
