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

