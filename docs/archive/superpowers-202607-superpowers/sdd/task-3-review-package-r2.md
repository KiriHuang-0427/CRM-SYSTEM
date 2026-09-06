# Review Package Task 3 R2

Base: ab33b60
Head: d793f05

## Commits

d793f05 fix: close quick note category review gaps
732028e test: update opportunity route accessibility contract
594ebe7 feat: categorize quick notes in schema 28

## Diff Stat

 .superpowers/sdd/task-3-report.md                  | 61 +++++++++++++++++
 server/db/migrations/028_note_categories.js        | 38 +++++++++++
 server/routes/notes.js                             | 69 ++++++++++++++++---
 server/services/ai/weeklyReflectionService.js      |  3 +-
 .../tests/frontend-accessibility-contracts.test.js | 11 +--
 server/tests/note-category-migration.test.js       | 78 ++++++++++++++++++++++
 server/tests/notes.test.js                         | 74 +++++++++++++++++++-
 server/tests/weekly-reflection.test.js             |  1 +
 src/features/quick-notes/QuickNoteModal.test.tsx   | 33 +++++++--
 src/features/quick-notes/QuickNoteModal.tsx        | 69 ++++++++++++++++++-
 src/lib/api.ts                                     | 22 ++++--
 11 files changed, 431 insertions(+), 28 deletions(-)

## Full Diff

diff --git a/.superpowers/sdd/task-3-report.md b/.superpowers/sdd/task-3-report.md
new file mode 100644
index 0000000..4d5ab21
--- /dev/null
+++ b/.superpowers/sdd/task-3-report.md
@@ -0,0 +1,61 @@
+# Task 3 Report: Schema 28 and Three Quick-Note Categories
+
+## Status
+
+Implemented Task 3 without running migrations against the real local database. All migration coverage uses temporary SQLite databases created under the system temp directory.
+
+## Delivered
+
+- Added schema migration `028_note_categories.js`.
+  - Rebuilds only schema-27 `notes` tables that do not yet have `category`.
+  - Preserves nullable `customer_id`, `ON DELETE SET NULL`, archive fields, row IDs, and the autoincrement sequence.
+  - Adds `category TEXT NOT NULL DEFAULT 'customer_followup'` constrained to `customer_followup`, `internal`, and `personal_review`.
+  - Restores `idx_notes_is_archived` and `idx_notes_customer_active`, and creates `idx_notes_category_active`.
+- Added an isolated schema-27 migration regression test with linked/unlinked, active/archived, non-contiguous note records.
+- Added backend category support:
+  - `GET /api/notes?category=...` filtering.
+  - `POST /api/notes` category persistence with backward-compatible defaulting to `customer_followup` when omitted.
+  - `PUT /api/notes/:id` content/category updates.
+  - Consistent 400 responses for invalid create, update, and filter categories before SQL is issued.
+  - Category included in single-note, list, create, update, and customer-link responses.
+  - Customer linking continues to synchronize originating AI memories and retains note category.
+- Added `NoteCategory`, category-aware `Note`, `createNote`, `updateNote`, and `getNotes` API contracts.
+- Added accessible three-option quick-note category selection using 客户跟进, 内部事务, and 个人复盘.
+  - Defaults to 客户跟进.
+  - Sends the selected category.
+  - Leaves entered text and selected category intact on failed saves.
+  - Displays category labels on recent-note rows.
+- Added quick-note category metadata to weekly reflection source records without changing AI memory type behavior.
+
+## TDD Evidence
+
+1. Migration regression test was added before migration 028 and failed because `notes.category` did not exist.
+2. API category regression test was added before route implementation and failed because create responses omitted `category`.
+3. QuickNote modal regression test was added before the segmented control and failed because the 客户跟进 radio control did not exist.
+4. The focused tests were rerun after implementation and passed.
+
+## Verification
+
+- `node --test server/tests/note-category-migration.test.js server/tests/notes.test.js server/tests/weekly-reflection.test.js`: 7 passed, 0 failed.
+- `npm.cmd run test:frontend -- src/features/quick-notes/QuickNoteModal.test.tsx`: 3 passed, 0 failed.
+- `npm.cmd run build`: passed.
+- `npm.cmd run lint`: passed.
+- `npm.cmd run test:backend -- server/tests/note-category-migration.test.js server/tests/notes.test.js`: exits 1 because the script expands to all `server/tests/*.test.js`; the unrelated `server/tests/frontend-accessibility-contracts.test.js` expects `createPortal` in the Task 2 opportunity overlay. The focused Task 3 backend tests pass.
+
+## Scope Discipline
+
+- Did not modify the dashboard battle overview or opportunity routing implementation.
+- Did not modify or stage `.cursor/**` deletions, `V26.06.*` HTML deletions, `.superpowers/brainstorm/**`, or `.superpowers/sdd/progress.md`.
+
+## Review Fix 2026-07-16
+
+- Updated Task 3 fixture writes to use `验收测试-` names/content in the migration and notes API tests.
+- Added roving keyboard support for the quick-note category radio group: ArrowRight/ArrowDown, ArrowLeft/ArrowUp, Home, and End now select and focus the expected category.
+- Replaced the stale accessibility contract in a separate commit so routed opportunity details no longer require the removed overlay portal.
+
+## Review Fix Verification
+
+- `npm.cmd run test:backend -- server/tests/note-category-migration.test.js server/tests/notes.test.js`: 49 passed, 0 failed. The npm script expands to the full backend suite.
+- `npm.cmd run test:frontend -- src/features/quick-notes/QuickNoteModal.test.tsx`: 4 passed, 0 failed.
+- `npm.cmd run build`: passed; existing Vite chunk-size warning remains non-blocking.
+- `npm.cmd run lint`: passed.
diff --git a/server/db/migrations/028_note_categories.js b/server/db/migrations/028_note_categories.js
new file mode 100644
index 0000000..d86b41d
--- /dev/null
+++ b/server/db/migrations/028_note_categories.js
@@ -0,0 +1,38 @@
+// V26.07.03: classify quick notes without changing their memory semantics.
+module.exports = {
+  up(db) {
+    const hasCategory = db.prepare('PRAGMA table_info(notes)').all()
+      .some((column) => column.name === 'category');
+    if (hasCategory) return;
+
+    db.exec(`
+      CREATE TABLE notes_with_categories (
+        id INTEGER PRIMARY KEY AUTOINCREMENT,
+        customer_id TEXT,
+        content TEXT NOT NULL,
+        category TEXT NOT NULL DEFAULT 'customer_followup'
+          CHECK (category IN ('customer_followup', 'internal', 'personal_review')),
+        created_at TEXT DEFAULT (datetime('now')),
+        is_archived INTEGER DEFAULT 0,
+        archived_at TEXT DEFAULT '',
+        archive_reason TEXT DEFAULT '',
+        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
+      );
+
+      INSERT INTO notes_with_categories (
+        id, customer_id, content, category, created_at, is_archived, archived_at, archive_reason
+      )
+      SELECT id, customer_id, content, 'customer_followup', created_at, is_archived, archived_at, archive_reason
+      FROM notes;
+
+      DROP TABLE notes;
+      ALTER TABLE notes_with_categories RENAME TO notes;
+      CREATE INDEX IF NOT EXISTS idx_notes_is_archived
+        ON notes(is_archived);
+      CREATE INDEX IF NOT EXISTS idx_notes_customer_active
+        ON notes(customer_id, is_archived, created_at DESC);
+      CREATE INDEX IF NOT EXISTS idx_notes_category_active
+        ON notes(category, is_archived, created_at DESC);
+    `);
+  },
+};
diff --git a/server/routes/notes.js b/server/routes/notes.js
index 2d037d0..cf0dbdc 100644
--- a/server/routes/notes.js
+++ b/server/routes/notes.js
@@ -1,77 +1,124 @@
 const express = require('express');
 const router = express.Router();
 const db = require('../database');
 const validate = require('../middleware/validate');
 const { note: logNote } = require('../services/memoryLogger');
 
+const NOTE_CATEGORIES = new Set(['customer_followup', 'internal', 'personal_review']);
+const DEFAULT_NOTE_CATEGORY = 'customer_followup';
+
+function isValidNoteCategory(category) {
+  return typeof category === 'string' && NOTE_CATEGORIES.has(category);
+}
+
 function getNote(id) {
   return db.prepare(`
-    SELECT n.id, n.customer_id as customerId, n.content, n.created_at as createdAt,
+    SELECT n.id, n.customer_id as customerId, n.content, n.category, n.created_at as createdAt,
            c.name as customerName
     FROM notes n
     LEFT JOIN customers c ON c.id = n.customer_id
     WHERE n.id = ? AND n.is_archived = 0
   `).get(id);
 }
 
 // ─── GET /api/notes ───────────────────────────────────────────
 
 router.get('/', (req, res) => {
-  const { customerId } = req.query;
+  const { customerId, category } = req.query;
+  if (category !== undefined && !isValidNoteCategory(category)) {
+    return res.status(400).json({ error: 'Invalid note category' });
+  }
   try {
     let notes;
     if (customerId) {
       notes = db.prepare(`
-        SELECT n.id, n.customer_id as customerId, n.content, n.created_at as createdAt,
+        SELECT n.id, n.customer_id as customerId, n.content, n.category, n.created_at as createdAt,
                c.name as customerName
         FROM notes n LEFT JOIN customers c ON c.id = n.customer_id
-        WHERE n.customer_id = ? AND n.is_archived = 0 ORDER BY n.created_at DESC
-      `).all(customerId);
+        WHERE n.customer_id = ? AND n.is_archived = 0${category ? ' AND n.category = ?' : ''} ORDER BY n.created_at DESC
+      `).all(...(category ? [customerId, category] : [customerId]));
     } else {
       notes = db.prepare(`
-        SELECT n.id, n.customer_id as customerId, n.content, n.created_at as createdAt,
+        SELECT n.id, n.customer_id as customerId, n.content, n.category, n.created_at as createdAt,
                c.name as customerName
         FROM notes n LEFT JOIN customers c ON c.id = n.customer_id
-        WHERE n.is_archived = 0
+        WHERE n.is_archived = 0${category ? ' AND n.category = ?' : ''}
         ORDER BY n.created_at DESC LIMIT 50
-      `).all();
+      `).all(...(category ? [category] : []));
     }
     res.json({ data: notes });
   } catch (err) {
     res.status(500).json({ error: err.message });
   }
 });
 
 // ─── POST /api/notes ──────────────────────────────────────────
 
 router.post('/', validate({ content: { required: true } }), (req, res) => {
-  const { customerId, content } = req.body;
+  const { customerId, content, category = DEFAULT_NOTE_CATEGORY } = req.body;
+  if (!isValidNoteCategory(category)) {
+    return res.status(400).json({ error: 'Invalid note category' });
+  }
   try {
     const normalizedCustomerId = customerId ? String(customerId).trim() : null;
     let customerName = '';
     if (normalizedCustomerId) {
       const customer = db.prepare('SELECT name FROM customers WHERE id = ? AND is_archived = 0').get(normalizedCustomerId);
       if (!customer) return res.status(404).json({ error: 'Customer not found' });
       customerName = customer.name;
     }
     const result = db.prepare(
-      'INSERT INTO notes (customer_id, content) VALUES (?, ?)'
-    ).run(normalizedCustomerId, content);
+      'INSERT INTO notes (customer_id, content, category) VALUES (?, ?, ?)'
+    ).run(normalizedCustomerId, content, category);
     const note = getNote(result.lastInsertRowid);
     logNote('add', normalizedCustomerId, customerName, content, note.id);
     res.status(201).json({ data: note });
   } catch (err) {
     res.status(500).json({ error: err.message });
   }
 });
 
+router.put('/:id', (req, res) => {
+  const { content, category } = req.body;
+  if (category !== undefined && !isValidNoteCategory(category)) {
+    return res.status(400).json({ error: 'Invalid note category' });
+  }
+  if (content !== undefined && (typeof content !== 'string' || !content.trim())) {
+    return res.status(400).json({ error: 'Note content cannot be empty' });
+  }
+  if (content === undefined && category === undefined) {
+    return res.status(400).json({ error: 'No note updates provided' });
+  }
+
+  try {
+    const existing = db.prepare('SELECT id FROM notes WHERE id = ? AND is_archived = 0').get(req.params.id);
+    if (!existing) return res.status(404).json({ error: 'Note not found' });
+
+    const fields = [];
+    const values = [];
+    if (content !== undefined) {
+      fields.push('content = ?');
+      values.push(content.trim());
+    }
+    if (category !== undefined) {
+      fields.push('category = ?');
+      values.push(category);
+    }
+    values.push(existing.id);
+    db.prepare(`UPDATE notes SET ${fields.join(', ')} WHERE id = ?`).run(...values);
+    res.json({ data: getNote(existing.id) });
+  } catch (err) {
+    res.status(500).json({ error: err.message });
+  }
+});
+
 // ─── PUT /api/notes/:id/link-customer ────────────────────────
 
 router.put('/:id/link-customer', validate({ customerId: { required: true, maxLength: 100 } }), (req, res) => {
   try {
     const note = db.prepare('SELECT * FROM notes WHERE id = ? AND is_archived = 0').get(req.params.id);
     if (!note) return res.status(404).json({ error: 'Note not found' });
 
     const customer = db.prepare('SELECT id, name FROM customers WHERE id = ? AND is_archived = 0').get(req.body.customerId);
     if (!customer) return res.status(404).json({ error: 'Customer not found' });
     if (note.customer_id && note.customer_id !== customer.id) {
diff --git a/server/services/ai/weeklyReflectionService.js b/server/services/ai/weeklyReflectionService.js
index 8265104..6dc2d57 100644
--- a/server/services/ai/weeklyReflectionService.js
+++ b/server/services/ai/weeklyReflectionService.js
@@ -51,21 +51,21 @@ function getWeekContext(weekId) {
   // CRM 上下文
   const pipelineChanges = db.prepare(`
     SELECT p.name, p.stage, p.pipe_stage, p.amount, c.name as customerName
     FROM opportunities p JOIN customers c ON c.id = p.customer_id
     WHERE p.lost = 0 AND p.won = 0
       AND p.is_archived = 0 AND c.is_archived = 0
     ORDER BY p.pipe_stage DESC LIMIT 8
   `).all();
 
   const recentNoteRows = queryWeeklySource('quick_note', sourceErrors, () => db.prepare(`
-    SELECT n.id, n.content, c.name as customerName, n.created_at
+    SELECT n.id, n.content, n.category, c.name as customerName, n.created_at
     FROM notes n LEFT JOIN customers c ON c.id = n.customer_id
     WHERE n.is_archived = 0
       AND (n.customer_id IS NULL OR c.is_archived = 0)
       AND datetime(n.created_at) >= datetime(?)
       AND datetime(n.created_at) < datetime(?)
     ORDER BY n.created_at DESC LIMIT 8
   `).all(weekRange.start, weekRange.end));
 
   const customerBattleNoteRows = queryWeeklySource('customer_battle_note', sourceErrors, () => db.prepare(`
     SELECT n.id, n.raw_content, n.structured_summary, n.created_at,
@@ -98,20 +98,21 @@ function getWeekContext(weekId) {
       opportunityName: '',
       content: todo.text,
       occurredAt: todo.completed_at,
     })),
     ...recentNoteRows.map(note => ({
       sourceKind: 'quick_note',
       sourceId: note.id,
       customerName: note.customerName || '',
       opportunityName: '',
       content: note.content,
+      category: note.category,
       occurredAt: note.created_at,
     })),
     ...customerBattleNoteRows.map(note => ({
       sourceKind: 'customer_battle_note',
       sourceId: note.id,
       customerName: note.customerName,
       opportunityName: '',
       content: note.structured_summary || note.raw_content,
       occurredAt: note.created_at,
     })),
diff --git a/server/tests/frontend-accessibility-contracts.test.js b/server/tests/frontend-accessibility-contracts.test.js
index 59926ff..670d0f1 100644
--- a/server/tests/frontend-accessibility-contracts.test.js
+++ b/server/tests/frontend-accessibility-contracts.test.js
@@ -18,26 +18,29 @@ test('app shell icon controls expose names and mobile navigation state', () => {
 test('memory audit modal has dialog semantics, escape handling, and focus restoration', () => {
   const source = read('src/features/aihub/MemoryAuditModal.tsx');
   assert.match(source, /role="dialog"/);
   assert.match(source, /aria-modal="true"/);
   assert.match(source, /aria-labelledby="memory-audit-title"/);
   assert.match(source, /event\.key === 'Escape'/);
   assert.match(source, /previousFocus\.focus\(\)/);
   assert.match(source, /dialogRef/);
 });
 
-test('opportunity overlay clears mobile navigation and restore actions stay within their cards', () => {
+test('opportunity detail route replaces overlay and restore actions stay within their cards', () => {
   const panel = read('src/features/pipeline/OpportunityDetailPanel.tsx');
+  const detailPage = read('src/features/pipeline/OpportunityDetailPage.tsx');
   const page = read('src/features/pipeline/PipelinePage.tsx');
-  assert.match(panel, /createPortal/);
-  assert.match(panel, /zIndex: 100/);
-  assert.match(panel, /safe-area-inset-bottom/);
+  assert.doesNotMatch(panel, /createPortal/);
+  assert.match(detailPage, /useParams/);
+  assert.match(detailPage, /返回商机看板/);
+  assert.match(detailPage, /商机不存在或已归档/);
+  assert.match(page, /navigate\(`\/opportunities\/\$\{id\}`\)/);
   assert.match(page, /source: 'lost' \| 'won'/);
   assert.match(page, /await loadWonItems\(\)/);
   assert.match(page, /event\.stopPropagation\(\)/);
   assert.match(page, /handleRestore\(item\.id!, 'won'\)/);
   assert.match(page, /handleRestore\(item\.id!, 'lost'\)/);
 });
 
 test('lost reason updates use the shared opportunity cache invalidation path', () => {
   const source = read('src/features/pipeline/PipelinePage.tsx');
   const handler = source.match(/const handleSaveLostReason[\s\S]*?\n  }/);
diff --git a/server/tests/note-category-migration.test.js b/server/tests/note-category-migration.test.js
new file mode 100644
index 0000000..8b706f5
--- /dev/null
+++ b/server/tests/note-category-migration.test.js
@@ -0,0 +1,78 @@
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const os = require('os');
+const path = require('path');
+const Database = require('better-sqlite3');
+const { runMigrations } = require('../db/migrate');
+
+test('migration 028 adds default categories while preserving schema-27 notes', () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-note-category-migration-'));
+  const dbPath = path.join(dir, 'schema-27.db');
+  const db = new Database(dbPath);
+
+  try {
+    db.pragma('foreign_keys = ON');
+    db.exec(`
+      CREATE TABLE schema_versions (
+        version INTEGER PRIMARY KEY,
+        name TEXT NOT NULL,
+        applied_at TEXT DEFAULT (datetime('now'))
+      );
+      INSERT INTO schema_versions (version, name) VALUES (27, '027_optional_note_customer.js');
+
+      CREATE TABLE customers (id TEXT PRIMARY KEY);
+      INSERT INTO customers (id) VALUES ('cust-active'), ('cust-archived-note');
+
+      CREATE TABLE notes (
+        id INTEGER PRIMARY KEY AUTOINCREMENT,
+        customer_id TEXT,
+        content TEXT NOT NULL,
+        created_at TEXT DEFAULT (datetime('now')),
+        is_archived INTEGER DEFAULT 0,
+        archived_at TEXT DEFAULT '',
+        archive_reason TEXT DEFAULT '',
+        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
+      );
+      CREATE INDEX idx_notes_is_archived ON notes(is_archived);
+      CREATE INDEX idx_notes_customer_active ON notes(customer_id, is_archived, created_at DESC);
+      INSERT INTO notes (
+        id, customer_id, content, created_at, is_archived, archived_at, archive_reason
+      ) VALUES
+        (7, 'cust-active', '验收测试-迁移分类-活跃已关联', '2026-07-01 08:00:00', 0, '', ''),
+        (9, NULL, '验收测试-迁移分类-活跃未关联', '2026-07-01 09:00:00', 0, '', ''),
+        (12, 'cust-archived-note', '验收测试-迁移分类-归档已关联', '2026-07-02 09:30:00', 1, '2026-07-03 10:00:00', '验收测试-历史归档');
+    `);
+
+    const beforeRows = db.prepare(`
+      SELECT id, customer_id, content, created_at, is_archived, archived_at, archive_reason
+      FROM notes ORDER BY id
+    `).all();
+
+    runMigrations(db);
+
+    const schemaVersion = db.prepare('SELECT MAX(version) AS version FROM schema_versions').get().version;
+    const afterRows = db.prepare(`
+      SELECT id, customer_id, content, created_at, is_archived, archived_at, archive_reason, category
+      FROM notes ORDER BY id
+    `).all();
+    const nextInsertId = Number(db.prepare('INSERT INTO notes (customer_id, content) VALUES (NULL, ?)')
+      .run('验收测试-迁移分类-下一编号').lastInsertRowid);
+    const customerForeignKey = db.prepare('PRAGMA foreign_key_list(notes)').all()
+      .find((key) => key.from === 'customer_id');
+    const indexNames = db.prepare('PRAGMA index_list(notes)').all().map((index) => index.name);
+    const insert = db.prepare('INSERT INTO notes (customer_id, content, category) VALUES (?, ?, ?)');
+
+    assert.equal(schemaVersion, 28);
+    assert.deepEqual(afterRows, beforeRows.map((row) => ({ ...row, category: 'customer_followup' })));
+    assert.equal(nextInsertId, 13);
+    assert.equal(customerForeignKey.on_delete, 'SET NULL');
+    assert.ok(indexNames.includes('idx_notes_customer_active'));
+    assert.ok(indexNames.includes('idx_notes_category_active'));
+    assert.equal(db.pragma('integrity_check', { simple: true }), 'ok');
+    assert.throws(() => insert.run(null, '验收测试-非法分类', 'unknown'), /CHECK constraint/);
+  } finally {
+    db.close();
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
diff --git a/server/tests/notes.test.js b/server/tests/notes.test.js
index 4364053..9b062cd 100644
--- a/server/tests/notes.test.js
+++ b/server/tests/notes.test.js
@@ -86,27 +86,32 @@ test('migration 027 preserves populated notes and restores archive indexes', ()
       FROM notes ORDER BY id
     `).all();
 
     runMigrations(db);
 
     const after = db.prepare(`
       SELECT id, customer_id, content, created_at, is_archived, archived_at, archive_reason
       FROM notes ORDER BY id
     `).all();
     assert.deepEqual(after, before);
-    assert.equal(db.prepare('SELECT MAX(version) AS version FROM schema_versions').get().version, 27);
+    assert.equal(db.prepare('SELECT MAX(version) AS version FROM schema_versions').get().version, 28);
     assert.equal(db.prepare("PRAGMA table_info(notes)").all().find(column => column.name === 'customer_id').notnull, 0);
     assert.equal(db.prepare("PRAGMA foreign_key_list(notes)").all().find(key => key.from === 'customer_id').on_delete, 'SET NULL');
 
     const indexes = db.prepare("PRAGMA index_list(notes)").all().map(index => index.name);
     assert.ok(indexes.includes('idx_notes_is_archived'));
     assert.ok(indexes.includes('idx_notes_customer_active'));
+    assert.ok(indexes.includes('idx_notes_category_active'));
+    assert.deepEqual(
+      db.prepare('SELECT category FROM notes ORDER BY id').all().map((note) => note.category),
+      ['customer_followup', 'customer_followup'],
+    );
 
     const inserted = db.prepare('INSERT INTO notes (customer_id, content) VALUES (NULL, ?)')
       .run('验收测试-迁移后未关联');
     assert.equal(Number(inserted.lastInsertRowid), 13);
 
     db.prepare("DELETE FROM customers WHERE id = 'cust-active'").run();
     assert.equal(db.prepare('SELECT customer_id FROM notes WHERE id = 7').get().customer_id, null);
     assert.equal(db.pragma('integrity_check', { simple: true }), 'ok');
   } finally {
     db.close();
@@ -166,10 +171,77 @@ test('quick notes can be created unlinked and linked to a customer later', async
       entity_id: 'cust-link',
       relation_type: 'source_note_link',
     });
   } finally {
     await app.close();
     modules.db.close();
     process.env.DB_PATH = previousDbPath;
     fs.rmSync(dir, { recursive: true, force: true });
   }
 });
+
+test('quick note categories are validated, filtered, updated, and retained when linked', async () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-note-categories-'));
+  const dbPath = path.join(dir, 'test.db');
+  const previousDbPath = process.env.DB_PATH;
+  const modules = loadNotesRouter(dbPath);
+  const app = await startApp(modules.router);
+
+  try {
+    modules.db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-category', '验收测试-分类客户', 'gray', 'acceptance')").run();
+
+    const internal = await requestJson(app.baseUrl, {
+      method: 'POST',
+      body: JSON.stringify({ content: '验收测试-内部事务', category: 'internal' }),
+    });
+    const personal = await requestJson(app.baseUrl, {
+      method: 'POST',
+      body: JSON.stringify({ content: '验收测试-个人复盘', category: 'personal_review' }),
+    });
+    const customerFollowup = await requestJson(app.baseUrl, {
+      method: 'POST',
+      body: JSON.stringify({ content: '验收测试-客户跟进', category: 'customer_followup' }),
+    });
+
+    assert.equal(internal.response.status, 201);
+    assert.equal(internal.body.data.category, 'internal');
+    assert.equal(personal.body.data.category, 'personal_review');
+    assert.equal(customerFollowup.body.data.category, 'customer_followup');
+
+    const filtered = await requestJson(`${app.baseUrl}?category=personal_review`);
+    assert.equal(filtered.response.status, 200);
+    assert.equal(filtered.body.data.every((note) => note.category === 'personal_review'), true);
+
+    const invalidCreate = await requestJson(app.baseUrl, {
+      method: 'POST',
+      body: JSON.stringify({ content: '验收测试-非法创建分类', category: 'unknown' }),
+    });
+    const invalidUpdate = await requestJson(`${app.baseUrl}/${internal.body.data.id}`, {
+      method: 'PUT',
+      body: JSON.stringify({ category: 'unknown' }),
+    });
+    const invalidFilter = await requestJson(`${app.baseUrl}?category=unknown`);
+    assert.equal(invalidCreate.response.status, 400);
+    assert.equal(invalidUpdate.response.status, 400);
+    assert.equal(invalidFilter.response.status, 400);
+
+    const updated = await requestJson(`${app.baseUrl}/${internal.body.data.id}`, {
+      method: 'PUT',
+      body: JSON.stringify({ content: '验收测试-更新为个人复盘', category: 'personal_review' }),
+    });
+    assert.equal(updated.response.status, 200);
+    assert.equal(updated.body.data.content, '验收测试-更新为个人复盘');
+    assert.equal(updated.body.data.category, 'personal_review');
+
+    const linked = await requestJson(`${app.baseUrl}/${customerFollowup.body.data.id}/link-customer`, {
+      method: 'PUT',
+      body: JSON.stringify({ customerId: 'cust-category' }),
+    });
+    assert.equal(linked.response.status, 200);
+    assert.equal(linked.body.data.category, 'customer_followup');
+  } finally {
+    await app.close();
+    modules.db.close();
+    process.env.DB_PATH = previousDbPath;
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
diff --git a/server/tests/weekly-reflection.test.js b/server/tests/weekly-reflection.test.js
index b47c7f4..8bf5641 100644
--- a/server/tests/weekly-reflection.test.js
+++ b/server/tests/weekly-reflection.test.js
@@ -66,20 +66,21 @@ test('weekly reflection context includes four source types with auditable identi
     ]);
 
     const todoSource = acceptanceSources.find((source) => source.sourceKind === 'completed_todo');
     assert.equal(String(todoSource.sourceId), String(todo.lastInsertRowid));
     assert.equal(todoSource.customerName, '验收测试-周报客户');
     assert.match(todoSource.content, /完成待办/);
 
     const noteSource = acceptanceSources.find((source) => source.sourceKind === 'quick_note');
     assert.equal(String(noteSource.sourceId), String(note.lastInsertRowid));
     assert.equal(noteSource.customerName, '验收测试-周报客户');
+    assert.equal(noteSource.category, 'customer_followup');
 
     const battleSource = acceptanceSources.find((source) => source.sourceKind === 'customer_battle_note');
     assert.equal(String(battleSource.sourceId), String(battleNote.lastInsertRowid));
     assert.equal(battleSource.customerName, '验收测试-周报客户');
     assert.match(battleSource.content, /作战摘要/);
 
     const activitySource = acceptanceSources.find((source) => source.sourceKind === 'opportunity_activity');
     assert.equal(String(activitySource.sourceId), String(activity.lastInsertRowid));
     assert.equal(activitySource.customerName, '验收测试-周报客户');
     assert.equal(activitySource.opportunityName, '验收测试-周报商机');
diff --git a/src/features/quick-notes/QuickNoteModal.test.tsx b/src/features/quick-notes/QuickNoteModal.test.tsx
index f7f7848..461cf5e 100644
--- a/src/features/quick-notes/QuickNoteModal.test.tsx
+++ b/src/features/quick-notes/QuickNoteModal.test.tsx
@@ -40,65 +40,90 @@ describe('QuickNoteModal accessibility', () => {
     const dialog = await screen.findByRole('dialog', { name: '速记' })
     expect(dialog).toHaveAttribute('aria-modal', 'true')
     expect(dialog).toContainElement(document.activeElement as HTMLElement)
 
     fireEvent.keyDown(document, { key: 'Escape' })
 
     expect(screen.queryByRole('dialog', { name: '速记' })).not.toBeInTheDocument()
     expect(trigger).toHaveFocus()
   })
 
-  it('allows saving a quick note before choosing a customer', async () => {
+  it('defaults to customer follow-up and submits the selected quick note category', async () => {
     vi.mocked(api.createNote).mockResolvedValue({
       data: {
         id: 101,
         customerId: null,
         customerName: null,
-        content: '验收测试-未关联速记',
+        content: '验收测试-内部速记',
+        category: 'internal',
         createdAt: '2026-07-15T10:00:00.000Z',
       },
     })
 
     render(<QuickNoteModal customers={[]} onClose={() => undefined} />)
+    expect(screen.getByRole('radio', { name: '客户跟进' })).toHaveAttribute('aria-checked', 'true')
+    fireEvent.click(screen.getByRole('radio', { name: '内部事务' }))
     fireEvent.change(screen.getByPlaceholderText('记录沟通内容...'), {
-      target: { value: '验收测试-未关联速记' },
+      target: { value: '验收测试-内部速记' },
     })
 
     const saveButton = screen.getByRole('button', { name: '保存' })
     expect(saveButton).toBeEnabled()
     fireEvent.click(saveButton)
 
     expect(api.createNote).toHaveBeenCalledWith({
       customerId: undefined,
-      content: '验收测试-未关联速记',
+      content: '验收测试-内部速记',
+      category: 'internal',
     })
   })
 
+  it('supports arrow-key navigation across quick note categories', async () => {
+    render(<QuickNoteModal customers={[]} onClose={() => undefined} />)
+
+    const customerFollowup = screen.getByRole('radio', { name: '客户跟进' })
+    const internal = screen.getByRole('radio', { name: '内部事务' })
+    const personalReview = screen.getByRole('radio', { name: '个人复盘' })
+
+    customerFollowup.focus()
+    fireEvent.keyDown(customerFollowup, { key: 'ArrowRight' })
+
+    expect(internal).toHaveFocus()
+    expect(internal).toHaveAttribute('aria-checked', 'true')
+
+    fireEvent.keyDown(internal, { key: 'End' })
+
+    expect(personalReview).toHaveFocus()
+    expect(personalReview).toHaveAttribute('aria-checked', 'true')
+  })
+
   it('links an existing unlinked quick note to a customer', async () => {
     const linkApi = api as typeof api & {
       linkNoteToCustomer: ReturnType<typeof vi.fn>
     }
     vi.mocked(api.getNotes).mockResolvedValue({
       data: [{
         id: 7,
         customerId: null,
         customerName: null,
         content: '验收测试-待补关联',
+        category: 'customer_followup',
         createdAt: '2026-07-15T10:00:00.000Z',
       }],
     })
     linkApi.linkNoteToCustomer.mockResolvedValue({
       data: {
         id: 7,
         customerId: 'cust-link',
         customerName: '验收测试-补关联客户',
         content: '验收测试-待补关联',
+        category: 'customer_followup',
         createdAt: '2026-07-15T10:00:00.000Z',
       },
     })
 
     render(<QuickNoteModal customers={[customer]} onClose={() => undefined} />)
     const selector = await screen.findByRole('combobox', { name: '关联速记 7 到客户' })
     fireEvent.change(selector, { target: { value: customer.id } })
 
     await waitFor(() => {
       expect(linkApi.linkNoteToCustomer).toHaveBeenCalledWith(7, customer.id)
diff --git a/src/features/quick-notes/QuickNoteModal.tsx b/src/features/quick-notes/QuickNoteModal.tsx
index 096484f..ee95540 100644
--- a/src/features/quick-notes/QuickNoteModal.tsx
+++ b/src/features/quick-notes/QuickNoteModal.tsx
@@ -1,32 +1,44 @@
-import { useEffect, useRef, useState, type CSSProperties } from 'react'
+import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react'
 import { Trash2, X } from 'lucide-react'
 import * as api from '@/lib/api'
-import type { Customer } from '@/lib/api'
+import type { Customer, NoteCategory } from '@/lib/api'
 import { Button } from '@/components/ui/button'
 
+const NOTE_CATEGORIES: { value: NoteCategory; label: string }[] = [
+  { value: 'customer_followup', label: '客户跟进' },
+  { value: 'internal', label: '内部事务' },
+  { value: 'personal_review', label: '个人复盘' },
+]
+
+const NOTE_CATEGORY_LABELS: Record<NoteCategory, string> = Object.fromEntries(
+  NOTE_CATEGORIES.map(({ value, label }) => [value, label]),
+) as Record<NoteCategory, string>
+
 type QoderProps = {
   className?: string
   style?: CSSProperties
   'data-qoder-id'?: string
   'data-qoder-source'?: string
 }
 
 /* ════════════════════ QUICK NOTE MODAL ════════════════════ */
 export function QuickNoteModal({ customers, onClose, ...qoderProps }: { customers: Customer[]; onClose: () => void } & QoderProps) {
   const [custId, setCustId] = useState('')
   const [note, setNote] = useState('')
+  const [category, setCategory] = useState<NoteCategory>('customer_followup')
   const [saving, setSaving] = useState(false)
   const [recentNotes, setRecentNotes] = useState<api.Note[]>([])
   const [notesLoading, setNotesLoading] = useState(true)
   const [linkingNoteId, setLinkingNoteId] = useState<number | null>(null)
   const dialogRef = useRef<HTMLDivElement>(null)
+  const categoryButtonRefs = useRef<Array<HTMLButtonElement | null>>([])
 
   useEffect(() => {
     const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
     const dialog = dialogRef.current
     const focusableSelector = 'button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
     dialog?.querySelector<HTMLElement>(focusableSelector)?.focus()
 
     const handleKeyDown = (event: KeyboardEvent) => {
       if (event.key === 'Escape') {
         event.preventDefault()
@@ -65,34 +77,62 @@ export function QuickNoteModal({ customers, onClose, ...qoderProps }: { customer
     api.getNotes().then(res => {
       setRecentNotes(res.data)
     }).catch(() => { /* ignore */ })
     .finally(() => setNotesLoading(false))
   }, [])
 
   const handleSave = async () => {
     if (!note.trim()) return
     setSaving(true)
     try {
-      const res = await api.createNote({ customerId: custId || undefined, content: note.trim() })
+      const res = await api.createNote({ customerId: custId || undefined, content: note.trim(), category })
       setNote('')
+      setCategory('customer_followup')
       // Prepend new note to history
       setRecentNotes(prev => [{
         ...res.data,
         customerName: res.data.customerName ?? customers.find(c => c.id === custId)?.name ?? null,
       }, ...prev])
     } catch (err) {
       console.error('Failed to save note:', err)
     } finally {
       setSaving(false)
     }
   }
 
+  const moveCategoryFocus = (nextIndex: number) => {
+    const option = NOTE_CATEGORIES[nextIndex]
+    if (!option) return
+    setCategory(option.value)
+    categoryButtonRefs.current[nextIndex]?.focus()
+  }
+
+  const handleCategoryKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
+    const lastIndex = NOTE_CATEGORIES.length - 1
+    let nextIndex: number | null = null
+
+    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
+      nextIndex = index === lastIndex ? 0 : index + 1
+    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
+      nextIndex = index === 0 ? lastIndex : index - 1
+    } else if (event.key === 'Home') {
+      nextIndex = 0
+    } else if (event.key === 'End') {
+      nextIndex = lastIndex
+    }
+
+    if (nextIndex !== null) {
+      event.preventDefault()
+      moveCategoryFocus(nextIndex)
+    }
+  }
+
   const handleLinkNote = async (noteId: number, customerId: string) => {
     if (!customerId || linkingNoteId !== null) return
     setLinkingNoteId(noteId)
     try {
       const res = await api.linkNoteToCustomer(noteId, customerId)
       setRecentNotes(prev => prev.map(item => item.id === noteId ? res.data : item))
     } catch (err) {
       console.error('Failed to link note:', err)
     } finally {
       setLinkingNoteId(null)
@@ -108,20 +148,42 @@ export function QuickNoteModal({ customers, onClose, ...qoderProps }: { customer
 
   return (
     <div className={["modal-overlay", qoderProps.className].filter(Boolean).join(" ")} onClick={e => { if (e.target === e.currentTarget) onClose() }} style={qoderProps.style} data-qoder-id={qoderProps["data-qoder-id"]} data-qoder-source={qoderProps["data-qoder-source"]}>
       <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="quick-note-title" tabIndex={-1} className="modal-panel" style={{ maxWidth: 520 }} data-qoder-id="qel-modal-panel-d10d055e" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-panel-d10d055e&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;modal-panel&quot;,&quot;loc&quot;:{&quot;line&quot;:1051,&quot;column&quot;:7}}">
         <div className="modal-header" data-qoder-id="qel-modal-header-2b935a40" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-header-2b935a40&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;modal-header&quot;,&quot;loc&quot;:{&quot;line&quot;:1052,&quot;column&quot;:9}}">
           <h2 id="quick-note-title" className="modal-title" data-qoder-id="qel-modal-title-58c3f85f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-modal-title-58c3f85f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;modal-title&quot;,&quot;loc&quot;:{&quot;line&quot;:1053,&quot;column&quot;:11}}">速记</h2>
           <Button variant="ghost" size="icon" aria-label="关闭速记" title="关闭速记" onClick={onClose} data-qoder-id="qel-button-ad688a0f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-button-ad688a0f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;button&quot;,&quot;loc&quot;:{&quot;line&quot;:1054,&quot;column&quot;:11}}"><X size={18}  data-qoder-id="qel-x-498164a0" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-x-498164a0&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;x&quot;,&quot;loc&quot;:{&quot;line&quot;:1054,&quot;column&quot;:65}}"/></Button>
         </div>
         {/* Write area */}
         <div style={{ marginBottom: 12 }} data-qoder-id="qel-div-1c3bad0f" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1c3bad0f&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1922,&quot;column&quot;:9}}">
+          <div role="radiogroup" aria-label="速记分类" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 10 }}>
+            {NOTE_CATEGORIES.map((option, index) => {
+              const selected = category === option.value
+              return (
+                <button
+                  key={option.value}
+                  ref={(element) => {
+                    categoryButtonRefs.current[index] = element
+                  }}
+                  type="button"
+                  role="radio"
+                  aria-checked={selected}
+                  tabIndex={selected ? 0 : -1}
+                  onClick={() => setCategory(option.value)}
+                  onKeyDown={(event) => handleCategoryKeyDown(event, index)}
+                  style={{ minHeight: 34, padding: '6px 8px', fontSize: 13, color: selected ? 'white' : 'var(--fg-secondary)', background: selected ? 'var(--accent)' : 'var(--bg-input)', border: `1px solid ${selected ? 'var(--accent)' : 'var(--border)'}`, borderRadius: 'var(--radius-sm)', cursor: 'pointer' }}
+                >
+                  {option.label}
+                </button>
+              )
+            })}
+          </div>
           <select value={custId} onChange={e => setCustId(e.target.value)}
             style={{ width: '100%', padding: '10px 14px', fontSize: 14, fontFamily: 'var(--font-sans)', color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', outline: 'none' }} data-qoder-id="qel-select-a4633af8" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-select-a4633af8&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;select&quot;,&quot;loc&quot;:{&quot;line&quot;:1923,&quot;column&quot;:11}}">
             <option value="" data-qoder-id="qel-option-10eb0a77" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-10eb0a77&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1925,&quot;column&quot;:13}}">暂不关联客户</option>
             {customers.filter(c => !c.isGroup).map(c => (
               <option key={c.id} value={c.id} data-qoder-id="qel-option-0feb08e4" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-option-0feb08e4&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;option&quot;,&quot;loc&quot;:{&quot;line&quot;:1927,&quot;column&quot;:15}}">{c.name}</option>
             ))}
           </select>
         </div>
         <textarea
           value={note}
@@ -141,20 +203,21 @@ export function QuickNoteModal({ customers, onClose, ...qoderProps }: { customer
             <div style={{ padding: 12, color: 'var(--fg-muted)', fontSize: 12 }} data-qoder-id="qel-div-213df385" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-213df385&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1946,&quot;column&quot;:13}}">加载中...</div>
           ) : recentNotes.length === 0 ? (
             <div style={{ padding: 12, color: 'var(--fg-muted)', fontSize: 12 }} data-qoder-id="qel-div-1a3de880" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1a3de880&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1948,&quot;column&quot;:13}}">暂无笔记</div>
           ) : (
             <div style={{ maxHeight: 240, overflowY: 'auto' }} data-qoder-id="qel-div-1b3dea13" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1b3dea13&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1950,&quot;column&quot;:13}}">
               {recentNotes.map(n => (
                 <div key={n.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)', display: 'flex', gap: 8 }} data-qoder-id="qel-div-1c3deba6" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1c3deba6&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1952,&quot;column&quot;:17}}">
                   <div style={{ flex: 1, minWidth: 0 }} data-qoder-id="qel-div-1d3ded39" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-1d3ded39&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1953,&quot;column&quot;:19}}">
                     <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }} data-qoder-id="qel-div-263dfb64" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-263dfb64&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1954,&quot;column&quot;:21}}">
                       <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }} data-qoder-id="qel-span-de325253" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-de325253&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1955,&quot;column&quot;:23}}">{n.customerName || '未关联客户'}</span>
+                      <span style={{ fontSize: 11, color: 'var(--fg-secondary)' }}>{NOTE_CATEGORY_LABELS[n.category]}</span>
                       <span style={{ fontSize: 11, color: 'var(--fg-muted)' }} data-qoder-id="qel-span-6b356ee1" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-span-6b356ee1&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;span&quot;,&quot;loc&quot;:{&quot;line&quot;:1956,&quot;column&quot;:23}}">{n.createdAt?.slice(0, 16).replace('T', ' ')}</span>
                     </div>
                     <div style={{ fontSize: 13, color: 'var(--fg)', lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }} data-qoder-id="qel-div-a340fec2" data-qoder-source="{&quot;qoderId&quot;:&quot;qel-div-a340fec2&quot;,&quot;filePath&quot;:&quot;react-vite/src/App.tsx&quot;,&quot;componentName&quot;:&quot;QuickNoteModal&quot;,&quot;elementRole&quot;:&quot;div&quot;,&quot;loc&quot;:{&quot;line&quot;:1958,&quot;column&quot;:21}}">{n.content}</div>
                     {!n.customerId && (
                       <select
                         aria-label={`关联速记 ${n.id} 到客户`}
                         value=""
                         disabled={linkingNoteId !== null}
                         onChange={event => handleLinkNote(n.id, event.target.value)}
                         style={{ marginTop: 6, width: '100%', padding: '6px 8px', fontSize: 12, color: 'var(--fg)', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-xs)' }}
diff --git a/src/lib/api.ts b/src/lib/api.ts
index 7c2126d..3b853e3 100644
--- a/src/lib/api.ts
+++ b/src/lib/api.ts
@@ -116,23 +116,26 @@ export interface Todo {
   completed: boolean;
   completedAt?: string;
   createdAt: string;
 }
 
 export interface Note {
   id: number;
   customerId: string | null;
   customerName: string | null;
   content: string;
+  category: NoteCategory;
   createdAt: string;
 }
 
+export type NoteCategory = 'customer_followup' | 'internal' | 'personal_review';
+
 export type CustomerBattleNoteType = 'status' | 'strategy' | 'insight' | 'communication' | 'review';
 export type CustomerBattleStatus = '' | 'focus' | 'steady' | 'risk' | 'wake' | 'paused';
 
 export interface CustomerBattleNote {
   id: number;
   customerId: string;
   noteType: CustomerBattleNoteType;
   battleStatus: CustomerBattleStatus;
   rawContent: string;
   structuredSummary: string;
@@ -457,32 +460,43 @@ export async function updateTodo(id: number, data: { completed?: boolean; text?:
 }
 
 export async function deleteTodo(id: number) {
   return fetchApi<{ success: boolean }>(`/todos/${id}`, {
     method: 'DELETE',
   });
 }
 
 // ─── Notes API ───────────────────────────────────────────────
 
-export async function getNotes(customerId?: string) {
-  const qs = customerId ? `?customerId=${customerId}` : '';
-  return fetchApi<ApiResponse<Note[]>>(`/notes${qs}`);
+export async function getNotes(params?: string | { customerId?: string; category?: NoteCategory }) {
+  const query = typeof params === 'string' ? { customerId: params } : params;
+  const qs = new URLSearchParams();
+  if (query?.customerId) qs.set('customerId', query.customerId);
+  if (query?.category) qs.set('category', query.category);
+  const queryString = qs.toString();
+  return fetchApi<ApiResponse<Note[]>>(`/notes${queryString ? `?${queryString}` : ''}`);
 }
 
-export async function createNote(data: { customerId?: string; content: string }) {
+export async function createNote(data: { customerId?: string; content: string; category: NoteCategory }) {
   return fetchApi<ApiResponse<Note>>('/notes', {
     method: 'POST',
     body: JSON.stringify(data),
   });
 }
 
+export async function updateNote(id: number, data: { content?: string; category?: NoteCategory }) {
+  return fetchApi<ApiResponse<Note>>(`/notes/${id}`, {
+    method: 'PUT',
+    body: JSON.stringify(data),
+  });
+}
+
 export async function linkNoteToCustomer(id: number, customerId: string) {
   return fetchApi<ApiResponse<Note>>(`/notes/${id}/link-customer`, {
     method: 'PUT',
     body: JSON.stringify({ customerId }),
   });
 }
 
 export async function deleteNote(id: number) {
   return fetchApi<{ success: boolean }>(`/notes/${id}`, {
     method: 'DELETE',
