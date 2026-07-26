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


