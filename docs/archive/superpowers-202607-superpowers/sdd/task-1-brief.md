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


