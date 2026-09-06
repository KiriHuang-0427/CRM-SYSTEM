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

