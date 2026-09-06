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

