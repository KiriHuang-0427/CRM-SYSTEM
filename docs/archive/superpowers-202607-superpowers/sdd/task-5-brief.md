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

