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


