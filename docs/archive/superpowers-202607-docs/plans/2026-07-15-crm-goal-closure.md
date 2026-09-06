# CRM V26.07.04 Goal Closure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the remaining CRM Goal gaps as a locally verified `V26.07.04` release candidate with schema 28, while keeping production deployment behind separate authorization.

**Architecture:** Add client-side URL routing around the existing App Shell, extend the canonical Express and SQLite services with focused domain modules, and keep TanStack Query as the only server-state cache. Each behavior is driven by a failing test first, each database change is verified against an isolated populated schema, and the real local database is backed up and migrated only after the isolated suite passes.

**Tech Stack:** React 19, TypeScript 6, Vite 8, React Router, TanStack Query 5, Vitest, Testing Library, Express 4, Node test runner, better-sqlite3, PowerShell smoke scripts.

## Global Constraints

- Target versions are app `V26.07.04`, root/server npm `26.7.4`, and database schema 28.
- `/api/memories` remains canonical; `/api/ai/memory-pool` and other legacy AI memory routes must delegate to `memoryService`.
- All new write routes remain protected by `ADMIN_TOKEN`; no read-only preview route may write data.
- Test writes use names beginning with `验收测试-` or `沙盒-` and run against temporary databases unless a step explicitly says read-only main-database audit.
- Do not read, stage, modify, or commit `.cursor/**`, `V26.06.01_architecture.html`, or `V26.06.10_AI_architecture.html`.
- README is not a fact source.
- Do not deploy, push, tag, merge, change production Nginx, access production data, or run production migrations without separate user authorization.
- Use SQLite backup API for consistent backups; raw file copy is not an acceptable WAL database backup.
- Every task must leave `npm run lint` and its focused tests green before commit.

---

## File Structure

### New files

- `server/services/battleOverviewService.js`: deterministic dashboard battle queue, KPI, action fallback, and lower analytics aggregation.
- `server/tests/battle-overview.test.js`: battle overview queue ranking, fallback, and source-safety tests.
- `src/features/dashboard/DashboardPage.test.tsx`: dashboard battle-overview rendering, fallback, and mobile-order tests.
- `src/routing/appRoutes.ts`: canonical mapping between navigation tabs and URL paths.
- `src/routing/AppRoutes.test.tsx`: route, deep-link, and browser-history contracts.
- `src/features/pipeline/OpportunityDetailPage.tsx`: URL-owned opportunity detail page.
- `server/db/migrations/028_note_categories.js`: schema 28 note-category migration.
- `server/tests/note-category-migration.test.js`: populated migration preservation tests.
- `server/services/customerBattleRoomService.js`: customer summary, todo, and unified activity aggregation.
- `server/tests/customer-battle-room.test.js`: battle-room service and route tests.
- `server/services/customerBattleMemoryPreview.js`: one builder for previewed and confirmed battle-note memory payloads.
- `server/tests/customer-battle-memory-preview.test.js`: preview, stale-version, and idempotency tests.
- `server/services/ai/weeklyReflectionPhase.js`: pure three-phase state-machine and prompt constraints.
- `server/tests/app-security-contract.test.js`: full-app token and CORS contracts.
- `server/app.js`: testable Express app factory without opening a port.
- `server/scripts/acceptance-goal-closure-smoke.js`: isolated, deterministic end-to-end API smoke.
- `server/scripts/backup-database.js`: SQLite backup API wrapper with integrity and count manifest.
- `docs/harness/07_v26.07.04-release-evidence.md`: migration, tests, local release evidence, and self-improvement record.

### Existing files to modify

- `package.json`, `package-lock.json`: add React Router, then set release version.
- `server/package.json`, `server/package-lock.json`: set release version and smoke/backup scripts.
- `src/main.tsx`, `src/App.tsx`, `src/layout/AppShell.tsx`, `src/layout/navigation.tsx`: URL-owned navigation.
- `src/features/dashboard/DashboardPage.tsx`: redesign the first screen from statistics dashboard into battle overview.
- `src/features/pipeline/PipelinePage.tsx`, `src/features/pipeline/OpportunityDetailPanel.tsx`: replace panel ownership with routed detail content.
- `src/lib/api.ts`, `src/hooks/useCrmQueries.ts`: exact API contracts and query keys, including battle overview.
- `server/routes/dashboard.js`: expose `GET /api/dashboard/battle-overview`.
- `server/routes/notes.js`, `src/features/quick-notes/QuickNoteModal.tsx`: note categories.
- `server/routes/customers.js`, `src/features/customers/CustomerDetailModal.tsx`: battle room and memory preview.
- `server/services/ai/weeklyReflectionService.js`, `server/routes/ai.js`, `src/pages/WeeklyPage.tsx`: phase machine and complete report persistence.
- `server/services/ai/memoryAudit.js`, `src/features/aihub/AIHubPage.tsx`: feedback-quality metrics.
- `server/index.js`: delegate app construction to `server/app.js`.
- Existing tests beside each modified frontend/backend module.
- `VERSION.md`, `ARCHITECTURE.md`, `docs/harness/01-06`, D-drive version/architecture files, and the decision log: final factual synchronization.

---

### Task 1: Battle Overview Dashboard

**Files:**
- Create: `server/services/battleOverviewService.js`
- Create: `server/tests/battle-overview.test.js`
- Create: `src/features/dashboard/DashboardPage.test.tsx`
- Create: `server/routes/dashboard.js`
- Modify: `server/index.js`
- Modify: `src/lib/api.ts`
- Modify: `src/hooks/useCrmQueries.ts`
- Modify: `src/features/dashboard/DashboardPage.tsx`
- Test: `server/tests/battle-overview.test.js`
- Test: `src/features/dashboard/DashboardPage.test.tsx`

**Interfaces:**
- Produces: `GET /api/dashboard/battle-overview`.
- Produces backend function:

```js
function getBattleOverview() {
  return {
    kpis,
    battleQueue,
    actionFallback,
    analytics,
    sourceErrors,
  };
}
module.exports = { getBattleOverview };
```

- Produces frontend API:

```ts
export interface BattleOverview {
  kpis: {
    fiscalYearProgress: number;
    activeCustomers: number;
    activeOpportunities: number;
    pendingTodos: number;
    riskSignals: number;
  };
  battleQueue: BattleQueueItem[];
  actionFallback: BattleActionItem[];
  analytics: {
    revenueByYear: unknown[];
    opportunityStages: unknown[];
    riskCustomers: unknown[];
    coldCustomers: unknown[];
  };
  sourceErrors: string[];
}

export interface BattleQueueItem {
  customerId: string;
  customerName: string;
  reason: string;
  nextAction: string;
  dueAt?: string;
  signal: 'overdue_todo' | 'today_todo' | 'risk' | 'cold' | 'opportunity' | 'priority';
  opportunityId?: number;
  opportunityName?: string;
}

export interface BattleActionItem {
  id: number | string;
  kind: 'todo' | 'note';
  text: string;
  category?: 'customer_followup' | 'internal' | 'personal_review';
  customerId?: string;
  customerName?: string;
  dueAt?: string;
  overdue?: boolean;
}
```

- Consumes: existing customers, todos, notes, opportunities, opportunity activities, and current dashboard statistics queries.

- [ ] **Step 1: Write failing backend queue-ranking tests**

Seed a temporary database with:

```js
const customers = [
  { id: 'cust-overdue', name: '验收测试-逾期待办客户', risk: '', last_visit: todayMinus(3), priority: 'normal' },
  { id: 'cust-risk', name: '验收测试-风险客户', risk: '验收测试-付款风险', last_visit: todayMinus(5), priority: 'normal' },
  { id: 'cust-cold', name: '验收测试-冷淡客户', risk: '', last_visit: todayMinus(45), priority: 'normal' },
  { id: 'cust-opp', name: '验收测试-商机动作客户', risk: '', last_visit: todayMinus(1), priority: 'normal' },
];
```

Create one overdue customer follow-up todo, one internal overdue todo, one unlinked note, one risk customer, one cold customer, and one active opportunity with `next_action='验收测试-推进报价'`.

Assert:

```js
assert.deepEqual(result.battleQueue.map(item => item.customerName), [
  '验收测试-逾期待办客户',
  '验收测试-风险客户',
  '验收测试-冷淡客户',
  '验收测试-商机动作客户',
]);
assert.equal(result.battleQueue[0].signal, 'overdue_todo');
assert.equal(result.battleQueue[0].nextAction, '验收测试-逾期回访');
assert.equal(result.actionFallback.some(item => item.kind === 'todo' && item.category === 'internal'), true);
assert.equal(result.actionFallback.some(item => item.kind === 'note' && !item.customerId), true);
assert.equal(result.kpis.activeCustomers >= 4, true);
assert.equal(result.kpis.activeOpportunities >= 1, true);
```

Also assert the service returns a non-empty `battleQueue` when AI is disabled because the queue is deterministic and rule-generated.

- [ ] **Step 2: Run the backend battle-overview test and observe RED**

Run: `npm run test:backend -- server/tests/battle-overview.test.js`

Expected: FAIL because `battleOverviewService` and the route do not exist.

- [ ] **Step 3: Implement deterministic battle overview aggregation**

Create `server/services/battleOverviewService.js` with parameterized queries. Rank queue items in this order:

1. Overdue customer follow-up todos.
2. Today customer follow-up todos.
3. Customers with non-empty `risk` or latest battle-note `risk_signal`.
4. Cold customers whose `last_visit` is older than 30 days.
5. Active opportunities with `next_action` or expected close date within 14 days.
6. High-priority customers if a current priority field exists; if it does not exist, omit this rule without adding a fake priority field.

Normalize duplicate customers by keeping the highest-ranked reason and merging `opportunityId` when the reason came from an opportunity. Cap `battleQueue` at 8 and `actionFallback` at 12. `actionFallback` must include overdue/today internal todos, personal-review todos, and unlinked notes. Preserve lower analytics from existing dashboard calculations.

- [ ] **Step 4: Expose a read-only route and typed frontend API**

Add `GET /api/dashboard/battle-overview` and `api.getBattleOverview()`. The route is read-only, does not require `ADMIN_TOKEN`, does not write AI memory, and returns:

```json
{
  "success": true,
  "data": {
    "kpis": {},
    "battleQueue": [],
    "actionFallback": [],
    "analytics": {},
    "sourceErrors": []
  }
}
```

If an optional analytics source fails, return queue and fallback plus `sourceErrors`; if core customers/todos queries fail, return 500 rather than a fake empty queue.

- [ ] **Step 5: Write failing Dashboard UI tests**

Mock `api.getBattleOverview()` and render `DashboardPage`. Assert:

```tsx
expect(await screen.findByRole('heading', { name: '战情总览' })).toBeInTheDocument()
expect(screen.getByText('验收测试-逾期待办客户')).toBeInTheDocument()
expect(screen.getByText('验收测试-逾期回访')).toBeInTheDocument()
expect(screen.getByText('行动清单')).toBeInTheDocument()
expect(screen.getByText('验收测试-内部事务')).toBeInTheDocument()
expect(screen.getByText('详细统计')).toBeInTheDocument()
```

Assert clicking a battle queue item calls `onCustClick('cust-overdue')`. Assert when `sourceErrors=['analytics unavailable']`, the battle queue remains visible and a local warning is shown. Assert when `battleQueue=[]`, the action fallback remains visible instead of showing a blank first screen.

- [ ] **Step 6: Implement the battle-overview first screen**

Refactor `DashboardPage` so the render order is:

1. Page header title `战情总览`.
2. Compact KPI strip.
3. Main two-column band: `今日作战队列` on the left and `行动清单` on the right.
4. Lower `详细统计` section containing the old revenue chart, pipeline statistics, risk customers, and cold customers.

Use the existing `onCustClick` callback to open the customer battle room. Keep existing todo create/edit/complete/delete behavior in the action fallback. Do not show disabled manual-pin buttons in this version. Use responsive CSS or stable inline grid constraints so mobile order is KPI, queue, fallback, analytics.

- [ ] **Step 7: Verify dashboard behavior and commit**

Run: `npm run test:backend -- server/tests/battle-overview.test.js`

Run: `npm run test:frontend -- src/features/dashboard/DashboardPage.test.tsx src/features/query-errors.test.tsx`

Run: `npm run build && npm run lint`

Expected: all exit 0; the homepage visibly opens as battle overview, not the old statistics-first dashboard.

```powershell
git add server/services/battleOverviewService.js server/tests/battle-overview.test.js server/routes/dashboard.js server/index.js src/lib/api.ts src/hooks/useCrmQueries.ts src/features/dashboard/DashboardPage.tsx src/features/dashboard/DashboardPage.test.tsx src/features/query-errors.test.tsx
git commit -m "feat: make dashboard a battle overview"
```

---

### Task 2: Independent Opportunity URL Page

**Files:**
- Create: `src/routing/appRoutes.ts`
- Create: `src/routing/AppRoutes.test.tsx`
- Create: `src/features/pipeline/OpportunityDetailPage.tsx`
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `src/main.tsx`
- Modify: `src/App.tsx`
- Modify: `src/layout/AppShell.tsx`
- Modify: `src/layout/navigation.tsx`
- Modify: `src/features/pipeline/PipelinePage.tsx`
- Modify: `src/features/pipeline/OpportunityDetailPanel.tsx`
- Modify: `src/hooks/useCrmQueries.ts`
- Test: `src/routing/AppRoutes.test.tsx`
- Test: `src/hooks/useCrmQueries.test.tsx`

**Interfaces:**
- Produces: `TAB_PATHS: Record<TabId, string>`, `tabFromPath(pathname: string): TabId`, and route `/opportunities/:id`.
- Produces: `OpportunityDetailPage(): JSX.Element`, using `useParams<{ id: string }>()` and existing `useOpportunity`/`useOpportunityActivities` hooks.
- Consumes: `getOpportunity(id)`, activity APIs, and existing opportunity mutation APIs.

- [ ] **Step 1: Install the approved routing dependency**

Run: `npm install react-router-dom`

Expected: `package.json` and `package-lock.json` contain `react-router-dom`; no other dependency is added.

- [ ] **Step 2: Write failing path and routed-detail tests**

Add tests that assert the exact contracts:

```tsx
expect(TAB_PATHS.pipeline).toBe('/opportunities')
expect(tabFromPath('/opportunities/42')).toBe('pipeline')

renderAppAt('/opportunities/42')
expect(await screen.findByRole('heading', { name: '验收测试-独立商机' })).toBeInTheDocument()
expect(screen.getByRole('link', { name: '返回商机看板' })).toHaveAttribute('href', '/opportunities')

await user.click(screen.getByRole('link', { name: '返回商机看板' }))
expect(screen.getByRole('heading', { name: '商机推进' })).toBeInTheDocument()
```

Also assert an invalid ID renders “商机不存在或已归档” and never opens a dialog portal.

- [ ] **Step 3: Run the route test and observe RED**

Run: `npm run test:frontend -- src/routing/AppRoutes.test.tsx`

Expected: FAIL because `react-router-dom` integration, `TAB_PATHS`, and `OpportunityDetailPage` do not exist.

- [ ] **Step 4: Implement URL-owned navigation**

Create the canonical map:

```ts
export const TAB_PATHS: Record<TabId, string> = {
  dashboard: '/',
  customers: '/customers',
  pipeline: '/opportunities',
  competitive: '/competitive',
  coach: '/coach',
  weekly: '/weekly',
  aihub: '/aihub',
}

export function tabFromPath(pathname: string): TabId {
  if (pathname.startsWith('/opportunities')) return 'pipeline'
  const match = Object.entries(TAB_PATHS).find(([, path]) => path !== '/' && pathname.startsWith(path))
  return (match?.[0] as TabId | undefined) ?? 'dashboard'
}
```

Wrap the app in `BrowserRouter`, render page components through `<Routes>`, make App Shell navigation call `navigate(TAB_PATHS[id])`, and make opportunity cards call `navigate('/opportunities/' + item.id)`. Split the existing panel body into reusable detail content; the routed page owns the header, back link, loading, not-found, and responsive full-page layout. Remove `selectedOpportunityId` and the panel portal from `PipelinePage` after the route test passes.

- [ ] **Step 5: Verify cache refresh and history behavior**

Run: `npm run test:frontend -- src/routing/AppRoutes.test.tsx src/hooks/useCrmQueries.test.tsx`

Expected: PASS; opportunity mutations invalidate `['opportunity', id]`, `['opportunity', id, 'activities']`, and `['opportunities']`, and navigation back returns to `/opportunities`.

- [ ] **Step 6: Run frontend quality gates**

Run: `npm run build && npm run lint`

Expected: both exit 0. The Vite chunk warning may remain non-blocking.

- [ ] **Step 7: Commit the independent page**

```powershell
git add package.json package-lock.json src/main.tsx src/App.tsx src/routing src/layout/AppShell.tsx src/layout/navigation.tsx src/features/pipeline src/hooks/useCrmQueries.ts src/hooks/useCrmQueries.test.tsx
git commit -m "feat: route opportunities to independent detail pages"
```

---

### Task 3: Schema 28 and Three Quick-Note Categories

**Files:**
- Create: `server/db/migrations/028_note_categories.js`
- Create: `server/tests/note-category-migration.test.js`
- Modify: `server/routes/notes.js`
- Modify: `server/tests/notes.test.js`
- Modify: `src/lib/api.ts`
- Modify: `src/features/quick-notes/QuickNoteModal.tsx`
- Modify: `src/features/quick-notes/QuickNoteModal.test.tsx`
- Modify: `server/services/ai/weeklyReflectionService.js`

**Interfaces:**
- Produces: `NoteCategory = 'customer_followup' | 'internal' | 'personal_review'` in `src/lib/api.ts`.
- Produces: `GET /api/notes?category=...`, `POST /api/notes { customerId?, content, category }`, and `PUT /api/notes/:id { content?, category? }`.
- Preserves: `PUT /api/notes/:id/link-customer` and its memory/link synchronization.

- [ ] **Step 1: Write the populated schema-27 migration test**

Seed active/archived notes with linked/null customers and non-contiguous IDs, run migrations, then assert:

```js
assert.equal(schemaVersion, 28)
assert.deepEqual(afterRows, beforeRows.map(row => ({ ...row, category: 'customer_followup' })))
assert.equal(nextInsertId, 13)
assert.equal(customerForeignKey.on_delete, 'SET NULL')
assert.ok(indexNames.includes('idx_notes_customer_active'))
assert.ok(indexNames.includes('idx_notes_category_active'))
assert.equal(db.pragma('integrity_check', { simple: true }), 'ok')
assert.throws(() => insert.run(null, 'bad', 'unknown'), /CHECK constraint/)
```

- [ ] **Step 2: Run the migration test and observe RED**

Run: `npm run test:backend -- server/tests/note-category-migration.test.js`

Expected: FAIL because migration 028 and `notes.category` do not exist.

- [ ] **Step 3: Implement migration 028 transactionally**

Rebuild the table only when `category` is absent. Copy every schema-27 column plus the default category, restore `idx_notes_is_archived`, `idx_notes_customer_active`, and add:

```sql
CREATE INDEX IF NOT EXISTS idx_notes_category_active
  ON notes(category, is_archived, created_at DESC);
```

The final table keeps nullable `customer_id`, `ON DELETE SET NULL`, all archive fields, and the category CHECK constraint.

- [ ] **Step 4: Write failing API category tests**

Add exact assertions for all three values, invalid create/update/query, filtering, and category preservation during customer linking:

```js
assert.equal(created.body.data.category, 'internal')
assert.equal(filtered.body.data.every(note => note.category === 'personal_review'), true)
assert.equal(invalidCreate.response.status, 400)
assert.equal(invalidUpdate.response.status, 400)
assert.equal(invalidFilter.response.status, 400)
assert.equal(linked.body.data.category, 'customer_followup')
```

- [ ] **Step 5: Implement API category validation and response mapping**

Use one backend constant:

```js
const NOTE_CATEGORIES = new Set(['customer_followup', 'internal', 'personal_review']);
```

Return 400 before SQL for invalid values. Include `category` in `getNote`, list selects, insert, update, and weekly four-source metadata. Do not convert category into a memory type.

- [ ] **Step 6: Write and run the QuickNote UI RED test**

Assert the segmented category control defaults to 客户跟进, can choose 内部事务, and submits:

```tsx
expect(api.createNote).toHaveBeenCalledWith({
  customerId: undefined,
  content: '验收测试-内部速记',
  category: 'internal',
})
```

Run: `npm run test:frontend -- src/features/quick-notes/QuickNoteModal.test.tsx`

Expected: FAIL until the category control and payload exist.

- [ ] **Step 7: Implement the quick-note category UI**

Add an accessible three-option segmented control using the shared labels, keep customer optional, preserve text/category on failure, and show category labels on recent-note rows. Update `Note`, `createNote`, `updateNote`, and `getNotes` types in `src/lib/api.ts`.

- [ ] **Step 8: Verify and commit schema/category work**

Run: `npm run test:backend -- server/tests/note-category-migration.test.js server/tests/notes.test.js`

Run: `npm run test:frontend -- src/features/quick-notes/QuickNoteModal.test.tsx`

Run: `npm run build && npm run lint`

Expected: all exit 0.

```powershell
git add server/db/migrations/028_note_categories.js server/tests/note-category-migration.test.js server/routes/notes.js server/tests/notes.test.js server/services/ai/weeklyReflectionService.js src/lib/api.ts src/features/quick-notes
git commit -m "feat: categorize quick notes in schema 28"
```

---

### Task 4: Customer Battle Summary, Real Todos, and Unified Timeline

**Files:**
- Create: `server/services/customerBattleRoomService.js`
- Create: `server/tests/customer-battle-room.test.js`
- Modify: `server/routes/customers.js`
- Modify: `src/lib/api.ts`
- Modify: `src/features/customers/CustomerDetailModal.tsx`
- Modify: `src/features/customers/CustomerDetailModal.test.tsx`

**Interfaces:**
- Produces: `GET /api/customers/:id/battle-room`.
- Produces: `CustomerBattleRoom { summary, todos, recentActivities, sourceErrors }`.
- `summary` fields: `status`, `largestOpportunity`, `risk`, `keyContact`, `nextAction`, `recentAction`.
- `recentActivities` fields: `sourceKind`, `sourceId`, `occurredAt`, `summary`, `opportunityId`, `opportunityName`.

- [ ] **Step 1: Write failing aggregation tests**

Seed two opportunities, two contacts, battle notes, notes, todos, and opportunity activities. Assert the exact priority rules:

```js
assert.equal(room.summary.largestOpportunity.name, '验收测试-最大商机')
assert.equal(room.summary.keyContact.name, '验收测试-五星联系人')
assert.equal(room.summary.risk, '验收测试-最新风险')
assert.equal(room.summary.nextAction, '验收测试-最新作战动作')
assert.deepEqual(room.todos.pending.map(todo => todo.text), ['验收测试-真实待办'])
assert.deepEqual(room.recentActivities.map(item => item.occurredAt), [...timestamps].sort().reverse())
```

Also assert archived records are absent, a missing customer is 404, and dropping one optional source table yields usable data plus `sourceErrors`.

- [ ] **Step 2: Run battle-room tests and observe RED**

Run: `npm run test:backend -- server/tests/customer-battle-room.test.js`

Expected: FAIL because the service and route do not exist.

- [ ] **Step 3: Implement the focused aggregation service**

Export:

```js
function getCustomerBattleRoom(customerId) {
  return { summary, todos: { pending, completedRecent }, recentActivities, sourceErrors };
}
module.exports = { getCustomerBattleRoom };
```

Use parameterized queries, filter all archived customer-owned records, cap each source and final timeline, and sort normalized ISO timestamps descending. Catch optional source queries independently; do not convert a whole-database error into an empty success.

- [ ] **Step 4: Add the route and typed frontend client**

Add `GET /:id/battle-room` and `getCustomerBattleRoom(customerId)` with concrete TypeScript types. A missing/archived customer returns 404. The route is read-only and has no memory side effect.

- [ ] **Step 5: Write the customer first-screen RED test**

Mock the aggregate response and assert all six summary labels, a real todo, and mixed timeline entries are visible before the data-library sections:

```tsx
expect(await screen.findByText('验收测试-最大商机')).toBeInTheDocument()
expect(screen.getByText('验收测试-五星联系人')).toBeInTheDocument()
expect(screen.getByText('验收测试-真实待办')).toBeInTheDocument()
expect(screen.getByText('验收测试-商机推进记录')).toBeInTheDocument()
```

Also assert a partial-source warning does not hide available summary data.

- [ ] **Step 6: Implement the battle-room first screen**

Load the aggregate through TanStack Query, render a compact un-nested summary band followed by pending todos and recent activity, and retain contacts, sales data, quick notes, battle notes, and memory panels below. Do not derive fake todos from `nextActions`.

- [ ] **Step 7: Verify and commit customer aggregation**

Run: `npm run test:backend -- server/tests/customer-battle-room.test.js`

Run: `npm run test:frontend -- src/features/customers/CustomerDetailModal.test.tsx`

Run: `npm run build && npm run lint`

Expected: all exit 0.

```powershell
git add server/services/customerBattleRoomService.js server/tests/customer-battle-room.test.js server/routes/customers.js src/lib/api.ts src/features/customers/CustomerDetailModal.tsx src/features/customers/CustomerDetailModal.test.tsx
git commit -m "feat: add customer battle room summary and timeline"
```

---

### Task 5: Exact Battle-Note Memory Preview and Stale Confirmation Guard

**Files:**
- Create: `server/services/customerBattleMemoryPreview.js`
- Create: `server/tests/customer-battle-memory-preview.test.js`
- Modify: `server/routes/customers.js`
- Modify: `server/tests/customer-context.test.js`
- Modify: `src/lib/api.ts`
- Modify: `src/features/customers/CustomerDetailModal.tsx`
- Modify: `src/features/customers/CustomerDetailModal.test.tsx`

**Interfaces:**
- Produces: `GET /api/customers/:id/battle-notes/:noteId/memory-preview`.
- Preview response: `{ version, candidates: MemoryWriteCandidate[] }`.
- `MemoryWriteCandidate`: `{ domain, layer, memoryType, title, content, customerId, sourceKind, sourceTable, sourceId }`.
- Confirm request becomes `{ includeAiDraft: boolean, expectedVersion: string }` and returns 409 when stale.

- [ ] **Step 1: Write failing backend preview contracts**

Assert preview causes no row-count change, exposes exact candidates, and shares content with confirmed memories:

```js
assert.equal(afterPreviewMemoryCount, beforePreviewMemoryCount)
assert.deepEqual(preview.body.candidates[0], {
  domain: 'customer', layer: 'L1', memoryType: 'meeting',
  title: '验收测试-客户｜作战记录', content: '验收测试-原始作战事实',
  customerId: 'cust-preview', sourceKind: 'battle_note_confirmed',
  sourceTable: 'customer_battle_notes', sourceId: String(noteId),
})
assert.equal(staleConfirm.response.status, 409)
assert.equal(memoryCountAfterStale, memoryCountBeforeStale)
```

Update the draft between preview and confirm to create the stale case. Confirm with the fresh version, then assert database title/content/type/source equal the preview and repeated confirm creates no duplicates.

- [ ] **Step 2: Run the preview test and observe RED**

Run: `npm run test:backend -- server/tests/customer-battle-memory-preview.test.js`

Expected: FAIL because no preview service or version guard exists.

- [ ] **Step 3: Extract the single payload builder**

Move payload construction out of `server/routes/customers.js` into:

```js
function buildBattleMemoryPreview(customer, note, { includeAiDraft = true } = {}) {
  return { version: createVersion(note), candidates: buildCandidates(customer, note, includeAiDraft) };
}
module.exports = { buildBattleMemoryPreview };
```

Derive `domain` and `layer` from `memoryTypes.js`; do not accept them from the client. `createVersion` must change when raw content, structured content, AI draft, or `updated_at` changes.

- [ ] **Step 4: Implement preview and guarded confirm routes**

The GET route loads active customer/note and returns the builder output. Confirm requires `expectedVersion`, recomputes the preview in the transaction, returns 409 before writes on mismatch, then inserts exactly those candidates through `memoryService.createMemory`. Preserve existing confirmed/rejected idempotency semantics.

- [ ] **Step 5: Write the visible-preview frontend RED test**

Assert clicking “预览写入” displays domain, layer, type, full content, and source before “确认写入” is enabled. Assert confirm sends the returned version and a 409 refreshes the preview instead of reporting success.

- [ ] **Step 6: Implement the preview UI**

Add typed `previewCustomerBattleNoteMemory` and update `confirmCustomerBattleNote`. Render candidates in an unambiguous confirmation section; do not truncate content. Editing/saving the AI draft clears the prior preview and forces a fresh GET.

- [ ] **Step 7: Verify canonical memory compatibility and commit**

Run: `npm run test:backend -- server/tests/customer-battle-memory-preview.test.js server/tests/memory-api-compat.test.js`

Run: `npm run test:frontend -- src/features/customers/CustomerDetailModal.test.tsx`

Run: `npm run build && npm run lint`

Expected: all exit 0; legacy memory routes still delegate to `memoryService`.

```powershell
git add server/services/customerBattleMemoryPreview.js server/tests/customer-battle-memory-preview.test.js server/routes/customers.js server/tests/customer-context.test.js src/lib/api.ts src/features/customers/CustomerDetailModal.tsx src/features/customers/CustomerDetailModal.test.tsx
git commit -m "feat: preview battle memories before confirmation"
```

---

### Task 6: Three-Phase Weekly Reflection and Persisted Full Report

**Files:**
- Create: `server/services/ai/weeklyReflectionPhase.js`
- Modify: `server/services/ai/weeklyReflectionService.js`
- Modify: `server/routes/ai.js`
- Modify: `server/tests/weekly-reflection.test.js`
- Modify: `server/tests/weekly-reflection-confirm.test.js`
- Modify: `src/lib/api.ts`
- Modify: `src/pages/WeeklyPage.tsx`
- Modify: `src/pages/WeeklyPage.test.tsx`

**Interfaces:**
- Produces: `ReflectionPhase = 'divergent_scan' | 'focused_deepening' | 'convergent_action'`.
- `generateReflection` returns `{ question, userTurns, shouldConverge, phase }`.
- `WeeklyReflectionResult` requires `nextWeekSuggestions: string[]`, `insights: string[]`, and `fullReportText: string`.
- Produces: `GET /api/ai/weekly-reflection/confirmed?weekId=...` returning the latest confirmed result or `{ data: null }`.

- [ ] **Step 1: Write the pure phase-machine RED tests**

```js
assert.equal(getReflectionPhase([]), 'divergent_scan')
assert.equal(getReflectionPhase([{ role: 'user', content: '我先谈A客户' }]), 'focused_deepening')
assert.equal(getReflectionPhase([
  { role: 'user', content: '我先谈A客户' },
  { role: 'assistant', content: '你判断的依据是什么？' },
  { role: 'user', content: '采购窗口决定节奏' },
]), 'convergent_action')
assert.equal(getReflectionPhase([{ role: 'user', content: '   ' }]), 'divergent_scan')
```

Also test phase-specific prompt rules: deepening contains “围绕用户刚才选择的同一主题继续追问” and does not contain “换一个全新的角度”。

- [ ] **Step 2: Run phase tests and observe RED**

Run: `npm run test:backend -- server/tests/weekly-reflection.test.js`

Expected: FAIL because the phase module and phase output do not exist.

- [ ] **Step 3: Implement the monotonic phase machine and prompts**

Count non-empty user turns. Use 0 for scan, 1 for deepening, and 2 or more for convergence. Build a phase-specific system/user prompt: scan offers 2-3 grounded choices, deepening follows the same customer/event and asks for evidence or pattern, convergence turns the insight into a measurable next action.

- [ ] **Step 4: Write full-report persistence and readback RED tests**

Stub the provider result with all fields and assert:

```js
assert.match(concluded.body.data.fullReportText, /本周重点与结果/)
assert.equal(JSON.parse(draft.draft_json).fullReportText, fullReportText)
assert.equal(JSON.parse(confirmed.confirmed_json).fullReportText, fullReportText)
assert.equal(readback.body.data.fullReportText, fullReportText)
assert.equal(memoryCountAfterSecondConfirm, memoryCountAfterFirstConfirm)
```

Also return malformed AI JSON without `fullReportText` and assert the service creates a deterministic complete report from verified context, not an empty string.

- [ ] **Step 5: Implement complete report generation and readback**

Require the provider prompt to return `fullReportText`. Validate arrays and strings. If the model omits the field, build it from `summary`, verified sales entries, insights, and next-week suggestions with fixed headings. Save it in existing `draft_json` and `confirmed_json`; add the read-only latest-confirmed query by `week_id`, `status='confirmed'`, newest `confirmed_at`.

- [ ] **Step 6: Write the Weekly UI RED tests**

Assert phase labels transition from 发散扫描 to 重点深挖 to 收敛行动; conclusion preview shows a 完整周报 section; after remount, confirmed readback restores the same text. Empty answers must not call the API.

- [ ] **Step 7: Implement phase and full-report UI**

Display the server-returned phase, keep conversation input on errors, render `fullReportText` before confirmation, call the confirmed-readback endpoint when a week opens, and keep basic weekly editing usable when AI calls fail.

- [ ] **Step 8: Verify and commit weekly closure**

Run: `npm run test:backend -- server/tests/weekly-reflection.test.js server/tests/weekly-reflection-confirm.test.js`

Run: `npm run test:frontend -- src/pages/WeeklyPage.test.tsx`

Run: `npm run build && npm run lint`

Expected: all exit 0.

```powershell
git add server/services/ai/weeklyReflectionPhase.js server/services/ai/weeklyReflectionService.js server/routes/ai.js server/tests/weekly-reflection.test.js server/tests/weekly-reflection-confirm.test.js src/lib/api.ts src/pages/WeeklyPage.tsx src/pages/WeeklyPage.test.tsx
git commit -m "feat: deepen weekly reflection and persist full reports"
```

---

### Task 7: Accurate AI Feedback Quality Metrics

**Files:**
- Modify: `server/services/ai/memoryAudit.js`
- Modify: `server/tests/memory-audit.test.js`
- Modify: `src/lib/api.ts`
- Modify: `src/features/aihub/AIHubPage.tsx`
- Modify: `src/features/aihub/AIHubPage.test.tsx`

**Interfaces:**
- Produces: `feedback: { total, accepted, rejected, positive, negative, adoptionRate, windowDays: 7 }`.
- Counts active `memory_type IN ('coach', 'insight')` with `source_kind='system_feedback'` during the last seven days.

- [ ] **Step 1: Write failing feedback aggregation tests**

Seed accepted/rejected `coach`, compatible `insight`, archived feedback, stale feedback, and unrelated memory. Assert:

```js
assert.deepEqual(result.feedback, {
  total: 3,
  accepted: 2,
  rejected: 1,
  positive: 2,
  negative: 1,
  adoptionRate: 67,
  windowDays: 7,
})
```

For no feedback, assert `adoptionRate === null`.

- [ ] **Step 2: Run the audit test and observe RED**

Run: `npm run test:backend -- server/tests/memory-audit.test.js`

Expected: FAIL because `coach`, archive filtering, and accepted/rejected aliases are missing.

- [ ] **Step 3: Implement the exact SQL and response aliases**

Use one query with `is_archived=0`, the two valid types, source kind, and seven-day window. Keep `positive/negative` equal to `accepted/rejected` for compatibility; return null adoption rate on zero rows.

- [ ] **Step 4: Write and implement the AI Hub metric UI**

Frontend test asserts “近 7 天反馈”, total, accepted, rejected, `67%`, and “暂无数据” for null. Implement these as a compact metrics band; a metrics error remains local and does not hide memory audit actions.

- [ ] **Step 5: Verify and commit feedback metrics**

Run: `npm run test:backend -- server/tests/memory-audit.test.js`

Run: `npm run test:frontend -- src/features/aihub/AIHubPage.test.tsx`

Run: `npm run build && npm run lint`

Expected: all exit 0.

```powershell
git add server/services/ai/memoryAudit.js server/tests/memory-audit.test.js src/lib/api.ts src/features/aihub/AIHubPage.tsx src/features/aihub/AIHubPage.test.tsx
git commit -m "fix: report complete AI feedback quality metrics"
```

---

### Task 8: Full-App ADMIN_TOKEN and CORS Contract Tests

**Files:**
- Create: `server/app.js`
- Create: `server/tests/app-security-contract.test.js`
- Modify: `server/index.js`
- Modify: `server/tests/config-security.test.js`

**Interfaces:**
- Produces: `createApp(): Express` from `server/app.js` without listening.
- `server/index.js` remains the only production entry point that calls `listen`.
- Preserves: health, CORS, write protection, static serving, all API route order, and error middleware.

- [ ] **Step 1: Write failing full-app security tests**

Start `createApp()` on port 0 with a temporary DB and exact environment. Assert:

```js
assert.equal(noToken.status, 401)
assert.equal(wrongToken.status, 401)
assert.equal(correctToken.status, 201)
assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:5173')
assert.notEqual(blocked.headers.get('access-control-allow-origin'), 'https://blocked.example')
assert.equal(todoCountAfterBlocked, todoCountBeforeBlocked)
assert.equal(health.status, 200)
```

Cover an origin-less localhost request and verify it follows the configured non-browser policy.

- [ ] **Step 2: Run the contract test and observe RED**

Run: `npm run test:backend -- server/tests/app-security-contract.test.js`

Expected: FAIL because the app cannot be constructed without starting the production entry point.

- [ ] **Step 3: Extract the app factory without behavior changes**

Move Express construction and middleware/route registration into:

```js
function createApp() {
  const app = express();
  // existing middleware and routes in their current order
  return app;
}
module.exports = { createApp };
```

Keep migration initialization and `listen` lifecycle explicit in `server/index.js`. Do not weaken token or CORS behavior to make tests pass.

- [ ] **Step 4: Run full P0 security tests**

Run: `npm run test:backend -- server/tests/app-security-contract.test.js server/tests/config-security.test.js server/tests/memory-api-compat.test.js`

Expected: PASS for missing/wrong/correct token, allowed/blocked/no origin, masked AI config, and canonical/legacy memory semantics.

- [ ] **Step 5: Verify backend start and commit**

Run a temporary backend with a temporary `DB_PATH`, then request `/api/health` and terminate it.

Expected JSON contains `status: "ok"`; current pre-release version remains `V26.07.03` until Task 10.

```powershell
git add server/app.js server/index.js server/tests/app-security-contract.test.js server/tests/config-security.test.js
git commit -m "test: cover full-app security boundaries"
```

---

### Task 9: Reproducible Goal-Closure Smoke and Migration Evidence

**Files:**
- Create: `server/scripts/acceptance-goal-closure-smoke.js`
- Create: `server/scripts/backup-database.js`
- Modify: `server/package.json`
- Modify: `server/package-lock.json`
- Modify: `server/tests/acceptance-scripts.test.js`
- Modify: `.superpowers/sdd/progress.md`

**Interfaces:**
- Produces: `npm --prefix server run smoke:goal-closure`.
- Produces: `npm --prefix server run backup -- --source <db> --destination <db> --manifest <json>`.
- Smoke always allocates a temporary directory, `DB_PATH`, and port, and deletes them in `finally`.

- [ ] **Step 1: Write failing script safety-contract tests**

Read both scripts as text and execute the smoke. Assert they require loopback, temporary `DB_PATH`, acceptance prefixes, cleanup, integrity check, and no production host/path literals. Assert backup uses `Database#backup`, not `copyFileSync` or `Copy-Item`.

- [ ] **Step 2: Run script tests and observe RED**

Run: `npm run test:backend -- server/tests/acceptance-scripts.test.js`

Expected: FAIL because the scripts do not exist.

- [ ] **Step 3: Implement deterministic fixture provider and closure smoke**

Inject a fixture provider before loading the app. It returns phase-aware reflection responses and a complete conclusion. Drive HTTP calls through these exact checkpoints:

```js
await createCustomerAndContact()
await createAndFilterThreeNoteCategories()
await createUnlinkedNoteThenLinkCustomer()
await createAdvanceAndReviewOpportunity()
await createBattleNotePreviewAndConfirmMemory()
await assertBattleRoomSummaryTodosAndTimeline()
await runThreeReflectionPhasesAndConfirmFullReport()
await createAcceptedAndRejectedFeedbackAndAudit()
await assertCanonicalAndLegacyMemoryArchiveParity()
```

Every write uses `ADMIN_TOKEN`, every entity starts with `验收测试-`, and all resources exist only in the temporary database.

- [ ] **Step 4: Implement consistent backup and manifest script**

The script opens the source read-only where possible, records schema and table totals/active/archived counts, runs `await source.backup(destination)`, opens the backup, verifies `integrity_check=ok`, verifies the same schema/count manifest, and writes JSON evidence. Any mismatch exits non-zero and leaves both files for inspection.

- [ ] **Step 5: Run the isolated smoke and complete test suite**

Run: `npm --prefix server run smoke:goal-closure`

Expected: all named checkpoints PASS, health reports schema 28, temporary DB integrity is ok, and no process/file remains.

Run: `npm run test`

Expected: all frontend and backend tests pass with exact totals recorded for Task 10.

- [ ] **Step 6: Back up and migrate the real local database**

Only after Step 5 is green, run the backup script against `data/crm.db` with a timestamped destination under `data/backups/` and a neighboring manifest. Record pre-migration schema/counts and `integrity_check=ok`. Start the local backend once to apply migration 028, stop it, then run read-only post-migration counts and integrity checks.

Expected: schema changes 27 -> 28; all recorded table totals/active/archived counts are unchanged; every historical note category is `customer_followup`; integrity remains `ok`.

- [ ] **Step 7: Commit scripts and local evidence hooks**

```powershell
git add server/scripts/acceptance-goal-closure-smoke.js server/scripts/backup-database.js server/package.json server/package-lock.json server/tests/acceptance-scripts.test.js .superpowers/sdd/progress.md
git commit -m "test: add reproducible CRM goal closure smoke"
```

Do not add database or backup files to Git.

---

### Task 10: V26.07.04 Release Candidate, Harness Evidence, and Final Audit

**Files:**
- Create: `docs/harness/07_v26.07.04-release-evidence.md`
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `server/package.json`
- Modify: `server/package-lock.json`
- Modify: `server/config/index.js`
- Modify: `VERSION.md`
- Modify: `ARCHITECTURE.md`
- Modify: `docs/harness/01_project-goal-boundary.md`
- Modify: `docs/harness/02_project-specification.md`
- Modify: `docs/harness/03_acceptance-criteria.md`
- Modify: `docs/harness/04_current-state-audit.md`
- Modify: `docs/harness/05_codex-skills-migration.md`
- Modify: `docs/harness/06_goal-resume-status.md`
- Modify: `.superpowers/sdd/progress.md`
- Modify external: `D:\知识库创建\08_CRM系统\VERSION.md`
- Modify external: `D:\知识库创建\08_CRM系统\ARCHITECTURE.md`
- Modify external: the existing UTF-8 decision log under `D:\知识库创建\00_会话决策日志`

**Interfaces:**
- `/api/health` must report `V26.07.04` and schema 28.
- Release conclusion must say `V26.07.04 本地候选版完成，生产未发布` unless production is separately authorized and verified.

- [ ] **Step 1: Update local release versions**

Run version updates that produce exact npm versions `26.7.4` in root/server manifests and lockfiles. Set the server application version to `V26.07.04`. Do not create a tag or push.

- [ ] **Step 2: Run one fresh final verification round**

Run in this order:

```powershell
npm run test
npm run build
npm run lint
git diff --check
npm --prefix server run smoke:goal-closure
```

Start an isolated backend and assert `/api/health` returns `status=ok`, `version=V26.07.04`, `schemaVersion=28`. Then perform a read-only main-database audit for customers, notes, todos, opportunities, weekly reports/focuses, reflection drafts, memories, active/archived counts, schema, and `integrity_check`.

Expected: every command exits 0; only the documented bundle-size warning may remain; no sandbox records exist in the main database from this round.

- [ ] **Step 3: Refresh Harness documents with facts only**

Mark each of the 13 closure gaps as implemented only when linked to a test, route, migration, UI, or verification output. Record the migration-028 backup path and manifest, pre/post counts, exact test totals, build/lint/smoke output, main-database counts, residual risks, and explicit production non-execution.

- [ ] **Step 4: Write the four-part self-improvement retrospective**

In `07_v26.07.04-release-evidence.md`, include these exact sections with concrete findings from execution:

```markdown
## 建议加入 CRM Skills 的规则
## 建议补充的 Harness 验收项
## 第二轮优化输入
## 产品/竞品/行业/话术 References 迁移判断
```

Do not edit global skills automatically in this task; record proposed changes for separate review.

- [ ] **Step 5: Synchronize external version and architecture facts**

Update D-drive `VERSION.md`, `ARCHITECTURE.md`, and the existing decision log in UTF-8 without BOM. Compare project/external version and architecture content or hashes and record the result. Do not read or cite README or `.cursor`.

- [ ] **Step 6: Request final code review and resolve blocking findings**

Invoke `superpowers:requesting-code-review`. Review against the approved design, this plan, Harness P0, canonical memory semantics, migration safety, and production authorization boundary. Fix every blocking finding through a focused RED/GREEN cycle, rerun the affected tests, then rerun the final verification round if production behavior changed.

- [ ] **Step 7: Commit the local release candidate**

Before staging, run `git status --short` and explicitly exclude all user-owned deletions. Stage only version, architecture, Harness, progress, and code/test files produced by the closure tasks.

```powershell
git commit -m "release: prepare V26.07.04 CRM goal closure"
```

- [ ] **Step 8: Run completion audit against every Goal requirement**

Create a requirement-to-evidence checklist covering every named phase, command, gate, artifact, API, migration invariant, UI flow, self-improvement section, and non-production boundary in the Goal objective. Any missing or indirect evidence keeps the Goal active and triggers another focused task; only direct current-state evidence permits completion.

- [ ] **Step 9: Stop at the production authorization gate**

Report local completion, commit IDs, verification totals, P0 status, backup/rollback evidence, unresolved non-blocking observations, and the four production actions still not executed: Nginx Basic Auth/SPA fallback, production backup/migration, online health/version, and online read-only smoke. Ask for separate production authorization; do not infer it from approval of this plan.

---

## Execution Order and Review Gates

1. Task 1 through Task 8 use temporary or existing test databases only.
2. Task 9 runs the full isolated suite before touching the real local database.
3. Task 9 creates a consistent local backup before schema 28 is applied to `data/crm.db`.
4. Task 10 updates release versions only after all functional tasks pass.
5. Task 10 performs a fresh full verification after version updates.
6. Production remains outside this plan until the user gives a new explicit authorization.

