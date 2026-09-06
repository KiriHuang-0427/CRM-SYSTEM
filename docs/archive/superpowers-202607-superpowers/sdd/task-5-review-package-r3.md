# Review Package Task 5 R3

Base: 3ef0f63
Head: 06167cb

## Commits

06167cb fix: include note version inputs in battle memory previews
b4c11b1 fix: bind battle memory previews to exact candidates
32498f0 feat: preview battle memories before confirmation

## Diff Stat

 .superpowers/sdd/task-5-report.md                  |  52 +++++
 server/routes/customers.js                         | 107 ++++-----
 server/services/customerBattleMemoryPreview.js     |  65 ++++++
 .../tests/customer-battle-memory-preview.test.js   | 256 +++++++++++++++++++++
 .../customers/CustomerDetailModal.test.tsx         |  44 +++-
 src/features/customers/CustomerDetailModal.tsx     |  74 +++++-
 src/lib/api.ts                                     |  30 ++-
 7 files changed, 561 insertions(+), 67 deletions(-)

## Full Diff

diff --git a/.superpowers/sdd/task-5-report.md b/.superpowers/sdd/task-5-report.md
new file mode 100644
index 0000000..d7156f0
--- /dev/null
+++ b/.superpowers/sdd/task-5-report.md
@@ -0,0 +1,52 @@
+# Task 5 Report
+
+Status: DONE
+
+Implemented exact battle-note memory previews and stale confirmation protection.
+
+- Added a shared preview builder that derives domain and layer from configured memory types.
+- Added a read-only preview route and required expected-version confirmation guard.
+- Confirmation recomputes candidates inside its transaction and writes them through `memoryService.createMemory`.
+- Preserved confirmed and rejected idempotency behavior.
+- Added client preview types, untruncated candidate rendering, preview invalidation on AI draft edits, and 409 preview refresh.
+- Added backend and frontend regression coverage.
+
+Verification:
+
+- `npm.cmd run test:backend -- server/tests/customer-battle-memory-preview.test.js server/tests/memory-api-compat.test.js`
+- `npm.cmd run test:frontend -- src/features/customers/CustomerDetailModal.test.tsx`
+- `npm.cmd run build`
+- `npm.cmd run lint`
+
+## Review Fix: Exact Candidate Version Binding
+
+Status: DONE
+
+- Changed battle-memory preview versions to SHA-256 hashes of the complete normalized candidate array returned by `buildCandidates`.
+- The same candidate-derived version is recomputed inside the confirm transaction before any write, preserving the existing 409 stale guard and idempotency behavior.
+- Added backend regressions proving that confirmation returns 409 without writing memories when:
+  - a preview generated with `includeAiDraft=false` is confirmed with `includeAiDraft=true`; or
+  - the customer name changes after preview, changing the memory title.
+- The preview GET route remains read-only. No frontend changes were required.
+
+Verification:
+
+- `npm.cmd run test:backend -- server/tests/customer-battle-memory-preview.test.js server/tests/memory-api-compat.test.js` (53 passed)
+- `npm.cmd run test:frontend -- src/features/customers/CustomerDetailModal.test.tsx` (4 passed)
+- `npm.cmd run build` (passed; existing bundle-size advisory)
+- `npm.cmd run lint` (passed)
+
+## Review Fix 2: Required Note Version Inputs
+
+Status: DONE
+
+- Added backend regressions proving confirmation returns 409 without writing memories when `structured_summary` or `updated_at` changes after preview.
+- Changed battle-memory preview versions to hash both the complete candidate array and the required note version inputs: raw content, structured summary, AI draft, and `updated_at`.
+- Normalized the customer-name stale regression fixture to use `验收测试-` data.
+
+Verification:
+
+- `npm.cmd run test:backend -- server/tests/customer-battle-memory-preview.test.js server/tests/memory-api-compat.test.js` (54 passed)
+- `npm.cmd run test:frontend -- src/features/customers/CustomerDetailModal.test.tsx` (4 passed)
+- `npm.cmd run build` (passed; existing bundle-size advisory)
+- `npm.cmd run lint` (passed)
diff --git a/server/routes/customers.js b/server/routes/customers.js
index a93c4c5..6b2be47 100644
--- a/server/routes/customers.js
+++ b/server/routes/customers.js
@@ -1,17 +1,18 @@
 const express = require('express');
 const router = express.Router();
 const db = require('../database');
 const validate = require('../middleware/validate');
 const { customer: logCust, contact: logContact } = require('../services/memoryLogger');
-const { createMemory } = require('../services/memoryService');
+const memoryService = require('../services/memoryService');
 const { getCustomerBattleRoom } = require('../services/customerBattleRoomService');
+const { buildBattleMemoryPreview } = require('../services/customerBattleMemoryPreview');
 
 const BATTLE_NOTE_TYPES = new Set(['status', 'strategy', 'insight', 'communication', 'review']);
 const BATTLE_STATUSES = new Set(['', 'focus', 'steady', 'risk', 'wake', 'paused']);
 
 function mapBattleNote(row) {
   return {
     id: row.id,
     customerId: row.customer_id,
     noteType: row.note_type,
     battleStatus: row.battle_status || '',
@@ -21,42 +22,20 @@ function mapBattleNote(row) {
     nextAction: row.next_action || '',
     nextActionDeadline: row.next_action_deadline || '',
     aiDraft: row.ai_draft || '',
     memoryWriteStatus: row.memory_write_status || 'not_requested',
     confirmedMemoryIds: row.confirmed_memory_ids ? JSON.parse(row.confirmed_memory_ids) : [],
     createdAt: row.created_at,
     updatedAt: row.updated_at,
   };
 }
 
-function buildBattleNoteMemoryPayload(customer, note, memoryType, title, content) {
-  return {
-    customer_id: customer.id,
-    memory_type: memoryType,
-    title,
-    content,
-    summary: content.slice(0, 100),
-    importance: memoryType === 'strategy' ? 5 : 3,
-    confidence: 0.9,
-    source_kind: 'battle_note_confirmed',
-    source_table: 'customer_battle_notes',
-    source_id: String(note.id),
-    metadata_json: JSON.stringify({
-      battle_note_id: note.id,
-      note_type: note.noteType,
-      battle_status: note.battleStatus || '',
-      next_action: note.nextAction || '',
-      next_action_deadline: note.nextActionDeadline || '',
-    }),
-  };
-}
-
 // ─── GET /api/customers ──────────────────────────────────────
 // List all customers with optional search and sort
 router.get('/', (req, res) => {
   try {
     const { search, sort } = req.query;
 
     let query = `
       SELECT c.*,
         (SELECT json_group_array(json_object(
           'id', ct.id, 'name', ct.name, 'role', ct.role, 'tag', ct.tag, 'stars', ct.stars, 'phone', ct.phone, 'email', ct.email
@@ -248,28 +227,69 @@ router.patch('/:id/battle-notes/:noteId/ai-draft', (req, res) => {
 
     const note = db.prepare('SELECT * FROM customer_battle_notes WHERE id = ?').get(noteId);
     res.json({ data: mapBattleNote(note) });
   } catch (err) {
     console.error('[customers] PATCH :id/battle-notes/:noteId/ai-draft error:', err.message);
     res.status(500).json({ error: err.message });
   }
 });
 
 // ─── POST /api/customers/:id/battle-notes/:noteId/confirm ────
+router.get('/:id/battle-notes/:noteId/memory-preview', (req, res) => {
+  try {
+    const { id, noteId } = req.params;
+    const customer = db.prepare('SELECT id, name FROM customers WHERE id = ? AND is_archived = 0').get(id);
+    if (!customer) return res.status(404).json({ error: 'Customer not found' });
+    const note = db.prepare(`
+      SELECT * FROM customer_battle_notes
+      WHERE id = ? AND customer_id = ? AND is_archived = 0
+    `).get(noteId, id);
+    if (!note) return res.status(404).json({ error: 'Battle note not found' });
+    return res.json(buildBattleMemoryPreview(customer, note, {
+      includeAiDraft: req.query.includeAiDraft !== 'false',
+    }));
+  } catch (err) {
+    console.error('[customers] GET :id/battle-notes/:noteId/memory-preview error:', err.message);
+    return res.status(500).json({ error: err.message });
+  }
+});
+
 router.post('/:id/battle-notes/:noteId/confirm', (req, res) => {
   try {
     const { id, noteId } = req.params;
-    const { includeAiDraft = true } = req.body || {};
+    const { includeAiDraft = true, expectedVersion } = req.body || {};
+    if (typeof expectedVersion !== 'string' || !expectedVersion) {
+      return res.status(400).json({ error: 'expectedVersion is required' });
+    }
     const customer = db.prepare('SELECT id, name FROM customers WHERE id = ? AND is_archived = 0').get(id);
     if (!customer) return res.status(404).json({ error: 'Customer not found' });
 
     const writeTransaction = db.transaction(() => {
+      const current = db.prepare(`
+        SELECT * FROM customer_battle_notes
+        WHERE id = ? AND customer_id = ? AND is_archived = 0
+      `).get(noteId, id);
+      if (!current) return { conflict: 'missing' };
+      if (current.memory_write_status === 'confirmed') {
+        return {
+          conflict: 'confirmed',
+          note: current,
+          confirmedMemoryIds: current.confirmed_memory_ids ? JSON.parse(current.confirmed_memory_ids) : [],
+        };
+      }
+      if (current.memory_write_status === 'rejected') return { conflict: 'rejected', note: current };
+      if (current.memory_write_status === 'confirming' || current.memory_write_status === 'rejecting') {
+        return { conflict: 'busy', note: current };
+      }
+      const preview = buildBattleMemoryPreview(customer, current, { includeAiDraft });
+      if (preview.version !== expectedVersion) return { conflict: 'stale' };
+
       const lockResult = db.prepare(`
         UPDATE customer_battle_notes
         SET memory_write_status = 'confirming',
             updated_at = datetime('now')
         WHERE id = ? AND customer_id = ? AND is_archived = 0
           AND memory_write_status NOT IN ('confirmed', 'rejected', 'confirming', 'rejecting')
       `).run(noteId, id);
 
       if (lockResult.changes === 0) {
         const current = db.prepare(`
@@ -291,79 +311,48 @@ router.post('/:id/battle-notes/:noteId/confirm', (req, res) => {
         return { conflict: 'busy', note: current };
       }
 
       const note = db.prepare(`
         SELECT *
         FROM customer_battle_notes
         WHERE id = ? AND customer_id = ? AND is_archived = 0
       `).get(noteId, id);
       if (!note) return { conflict: 'missing' };
 
-      const memoryIds = [];
-      const rawPayload = buildBattleNoteMemoryPayload(
-        customer,
-        {
-          id: note.id,
-          noteType: note.note_type,
-          battleStatus: note.battle_status,
-          nextAction: note.next_action,
-          nextActionDeadline: note.next_action_deadline,
-        },
-        'meeting',
-        `${customer.name}: 作战笔记[${note.note_type}]`,
-        note.raw_content
-      );
-      const rawMemory = createMemory(rawPayload);
-      memoryIds.push(rawMemory.id);
-
-      if (includeAiDraft && note.ai_draft) {
-        const strategyMemory = createMemory(buildBattleNoteMemoryPayload(
-          customer,
-          {
-            id: note.id,
-            noteType: note.note_type,
-            battleStatus: note.battle_status,
-            nextAction: note.next_action,
-            nextActionDeadline: note.next_action_deadline,
-          },
-          'strategy',
-          `${customer.name}: AI策略建议`,
-          note.ai_draft
-        ));
-        memoryIds.push(strategyMemory.id);
-      }
-
+      const memoryIds = preview.candidates.map((candidate) => memoryService.createMemory(candidate).id);
       db.prepare(`
         UPDATE customer_battle_notes
         SET memory_write_status = 'confirmed',
             confirmed_memory_ids = ?,
             updated_at = datetime('now')
         WHERE id = ? AND customer_id = ?
       `).run(JSON.stringify(memoryIds), noteId, id);
-
       return memoryIds;
     });
 
     const result = writeTransaction();
     if (result?.conflict === 'confirmed') {
       return res.json({
         success: true,
         data: mapBattleNote(result.note),
         confirmedMemoryIds: result.confirmedMemoryIds || [],
       });
     }
     if (result?.conflict === 'rejected') {
       return res.status(409).json({ error: 'Battle note already rejected' });
     }
     if (result?.conflict === 'busy') {
       return res.status(409).json({ error: 'Battle note is being processed' });
     }
+    if (result?.conflict === 'stale') {
+      return res.status(409).json({ error: 'Battle note has changed; refresh the memory preview' });
+    }
     if (result?.conflict === 'missing') {
       return res.status(404).json({ error: 'Battle note not found' });
     }
 
     const confirmedMemoryIds = result;
     const updated = db.prepare('SELECT * FROM customer_battle_notes WHERE id = ?').get(noteId);
     res.json({
       success: true,
       data: mapBattleNote(updated),
       confirmedMemoryIds,
diff --git a/server/services/customerBattleMemoryPreview.js b/server/services/customerBattleMemoryPreview.js
new file mode 100644
index 0000000..01cb7a1
--- /dev/null
+++ b/server/services/customerBattleMemoryPreview.js
@@ -0,0 +1,65 @@
+const crypto = require('crypto');
+const { getDomainByType } = require('../config/memoryTypes');
+
+function value(note, snakeCase, camelCase) {
+  return note[snakeCase] ?? note[camelCase] ?? '';
+}
+
+function buildVersionPayload(note, candidates) {
+  return {
+    note: {
+      rawContent: value(note, 'raw_content', 'rawContent'),
+      structuredSummary: value(note, 'structured_summary', 'structuredSummary'),
+      aiDraft: value(note, 'ai_draft', 'aiDraft'),
+      updatedAt: value(note, 'updated_at', 'updatedAt'),
+    },
+    candidates,
+  };
+}
+
+function createVersion(note, candidates) {
+  return crypto.createHash('sha256').update(JSON.stringify(buildVersionPayload(note, candidates))).digest('hex');
+}
+
+function candidate(memoryType, title, content, customerId, sourceId) {
+  const domain = getDomainByType(memoryType);
+  return {
+    domain: domain.key,
+    layer: domain.layer,
+    memoryType,
+    title,
+    content,
+    customerId,
+    sourceKind: 'battle_note_confirmed',
+    sourceTable: 'customer_battle_notes',
+    sourceId: String(sourceId),
+  };
+}
+
+function buildCandidates(customer, note, includeAiDraft) {
+  const candidates = [candidate(
+    'meeting',
+    `${customer.name}｜作战记录`,
+    value(note, 'raw_content', 'rawContent'),
+    customer.id,
+    note.id,
+  )];
+  const aiDraft = value(note, 'ai_draft', 'aiDraft');
+  if (includeAiDraft && aiDraft) {
+    candidates.push(candidate(
+      'strategy',
+      `${customer.name}｜AI 策略建议`,
+      aiDraft,
+      customer.id,
+      note.id,
+    ));
+  }
+  return candidates;
+}
+
+function buildBattleMemoryPreview(customer, note, { includeAiDraft = true } = {}) {
+  const candidates = buildCandidates(customer, note, includeAiDraft);
+  return { version: createVersion(note, candidates), candidates };
+}
+
+module.exports = { buildBattleMemoryPreview };
diff --git a/server/tests/customer-battle-memory-preview.test.js b/server/tests/customer-battle-memory-preview.test.js
new file mode 100644
index 0000000..35b7668
--- /dev/null
+++ b/server/tests/customer-battle-memory-preview.test.js
@@ -0,0 +1,256 @@
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const os = require('os');
+const path = require('path');
+const express = require('express');
+
+const isolatedModules = [
+  '../config/index.js',
+  '../database.js',
+  '../db/migrate.js',
+  '../services/memoryService.js',
+  '../services/customerBattleMemoryPreview.js',
+  '../services/customerBattleRoomService.js',
+  '../routes/customers.js',
+];
+
+function resetModules() {
+  for (const modulePath of isolatedModules) {
+    try {
+      delete require.cache[require.resolve(modulePath, { paths: [__dirname] })];
+    } catch {
+      // The RED run starts before the preview service exists.
+    }
+  }
+}
+
+function loadCustomerModules(dbPath) {
+  process.env.DB_PATH = dbPath;
+  resetModules();
+  return {
+    db: require('../database'),
+    router: require('../routes/customers'),
+  };
+}
+
+async function startCustomerApp(router) {
+  const app = express();
+  app.use(express.json());
+  app.use('/api/customers', router);
+  const server = await new Promise((resolve) => {
+    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
+  });
+  return {
+    baseUrl: `http://127.0.0.1:${server.address().port}/api/customers`,
+    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
+  };
+}
+
+async function requestJson(url, options = {}) {
+  const response = await fetch(url, {
+    ...options,
+    headers: { 'Content-Type': 'application/json', ...options.headers },
+  });
+  const text = await response.text();
+  return {
+    response,
+    body: response.headers.get('content-type')?.includes('application/json') && text ? JSON.parse(text) : {},
+  };
+}
+
+test('battle memory preview is read-only, exact, stale-guarded, and idempotent', async () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-battle-memory-preview-'));
+  const dbPath = path.join(dir, 'test.db');
+  const previousDbPath = process.env.DB_PATH;
+  const { db, router } = loadCustomerModules(dbPath);
+  const app = await startCustomerApp(router);
+
+  try {
+    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-preview', '验收测试-客户', 'gray', 'acceptance')").run();
+    const noteId = db.prepare(`
+      INSERT INTO customer_battle_notes (
+        customer_id, note_type, raw_content, structured_summary, ai_draft, updated_at
+      ) VALUES ('cust-preview', 'status', '验收测试-原始作战事实', '验收测试-结构化内容', '验收测试-AI 草稿', '2026-07-16T10:00:00.000Z')
+    `).run().lastInsertRowid;
+    const beforePreviewMemoryCount = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
+
+    const preview = await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/memory-preview`);
+    const afterPreviewMemoryCount = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
+    assert.equal(preview.response.status, 200);
+    assert.equal(afterPreviewMemoryCount, beforePreviewMemoryCount);
+    assert.deepEqual(preview.body.candidates[0], {
+      domain: 'customer',
+      layer: 'L2',
+      memoryType: 'meeting',
+      title: '验收测试-客户｜作战记录',
+      content: '验收测试-原始作战事实',
+      customerId: 'cust-preview',
+      sourceKind: 'battle_note_confirmed',
+      sourceTable: 'customer_battle_notes',
+      sourceId: String(noteId),
+    });
+
+    const previewWithoutAiDraft = await requestJson(
+      `${app.baseUrl}/cust-preview/battle-notes/${noteId}/memory-preview?includeAiDraft=false`,
+    );
+    assert.equal(previewWithoutAiDraft.response.status, 200);
+    assert.notEqual(previewWithoutAiDraft.body.version, preview.body.version);
+    const memoryCountBeforeOptionMismatch = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
+    const optionMismatchConfirm = await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/confirm`, {
+      method: 'POST',
+      body: JSON.stringify({ includeAiDraft: true, expectedVersion: previewWithoutAiDraft.body.version }),
+    });
+    assert.equal(optionMismatchConfirm.response.status, 409);
+    assert.equal(
+      db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count,
+      memoryCountBeforeOptionMismatch,
+    );
+
+    await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/ai-draft`, {
+      method: 'PATCH',
+      body: JSON.stringify({ aiDraft: '验收测试-更新后的 AI 草稿' }),
+    });
+    const memoryCountBeforeStale = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
+    const staleConfirm = await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/confirm`, {
+      method: 'POST',
+      body: JSON.stringify({ includeAiDraft: true, expectedVersion: preview.body.version }),
+    });
+    const memoryCountAfterStale = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
+    assert.equal(staleConfirm.response.status, 409);
+    assert.equal(memoryCountAfterStale, memoryCountBeforeStale);
+
+    const freshPreview = await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/memory-preview`);
+    assert.equal(freshPreview.response.status, 200);
+    const confirmed = await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/confirm`, {
+      method: 'POST',
+      body: JSON.stringify({ includeAiDraft: true, expectedVersion: freshPreview.body.version }),
+    });
+    assert.equal(confirmed.response.status, 200);
+    assert.equal(confirmed.body.confirmedMemoryIds.length, freshPreview.body.candidates.length);
+
+    const confirmedRows = db.prepare(`
+      SELECT memory_type, title, content, customer_id, source_kind, source_table, source_id
+      FROM ai_memories WHERE source_table = 'customer_battle_notes' AND source_id = ?
+      ORDER BY id ASC
+    `).all(String(noteId));
+    assert.deepEqual(confirmedRows, freshPreview.body.candidates.map((candidate) => ({
+      memory_type: candidate.memoryType,
+      title: candidate.title,
+      content: candidate.content,
+      customer_id: candidate.customerId,
+      source_kind: candidate.sourceKind,
+      source_table: candidate.sourceTable,
+      source_id: candidate.sourceId,
+    })));
+
+    const repeatedConfirm = await requestJson(`${app.baseUrl}/cust-preview/battle-notes/${noteId}/confirm`, {
+      method: 'POST',
+      body: JSON.stringify({ includeAiDraft: true, expectedVersion: freshPreview.body.version }),
+    });
+    assert.equal(repeatedConfirm.response.status, 200);
+    assert.equal(
+      db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count,
+      beforePreviewMemoryCount + freshPreview.body.candidates.length,
+    );
+  } finally {
+    await app.close();
+    db.close();
+    if (previousDbPath === undefined) delete process.env.DB_PATH;
+    else process.env.DB_PATH = previousDbPath;
+    resetModules();
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
+
+test('battle memory confirmation rejects a preview after the customer name changes', async () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-battle-memory-customer-name-'));
+  const dbPath = path.join(dir, 'test.db');
+  const previousDbPath = process.env.DB_PATH;
+  const { db, router } = loadCustomerModules(dbPath);
+  const app = await startCustomerApp(router);
+
+  try {
+    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-name', '验收测试-预览名称', 'gray', 'acceptance')").run();
+    const noteId = db.prepare(`
+      INSERT INTO customer_battle_notes (customer_id, note_type, raw_content, updated_at)
+      VALUES ('cust-name', 'status', '验收测试-客户名称版本回归', '2026-07-16T10:00:00.000Z')
+    `).run().lastInsertRowid;
+    const preview = await requestJson(`${app.baseUrl}/cust-name/battle-notes/${noteId}/memory-preview`);
+    assert.equal(preview.response.status, 200);
+
+    db.prepare("UPDATE customers SET name = '验收测试-重命名客户' WHERE id = 'cust-name'").run();
+    const memoryCountBeforeStale = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
+    const staleConfirm = await requestJson(`${app.baseUrl}/cust-name/battle-notes/${noteId}/confirm`, {
+      method: 'POST',
+      body: JSON.stringify({ includeAiDraft: true, expectedVersion: preview.body.version }),
+    });
+
+    assert.equal(staleConfirm.response.status, 409);
+    assert.equal(
+      db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count,
+      memoryCountBeforeStale,
+    );
+  } finally {
+    await app.close();
+    db.close();
+    if (previousDbPath === undefined) delete process.env.DB_PATH;
+    else process.env.DB_PATH = previousDbPath;
+    resetModules();
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
+
+test('battle memory confirmation rejects a preview after structured summary or timestamp changes', async () => {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-battle-memory-version-inputs-'));
+  const dbPath = path.join(dir, 'test.db');
+  const previousDbPath = process.env.DB_PATH;
+  const { db, router } = loadCustomerModules(dbPath);
+  const app = await startCustomerApp(router);
+
+  try {
+    db.prepare("INSERT INTO customers (id, name, color, industry) VALUES ('cust-version', '验收测试-版本客户', 'gray', 'acceptance')").run();
+    const noteId = db.prepare(`
+      INSERT INTO customer_battle_notes (
+        customer_id, note_type, raw_content, structured_summary, ai_draft, updated_at
+      ) VALUES ('cust-version', 'status', '验收测试-版本原始事实', '验收测试-版本结构化一', '', '2026-07-16T10:00:00.000Z')
+    `).run().lastInsertRowid;
+
+    const structuredPreview = await requestJson(`${app.baseUrl}/cust-version/battle-notes/${noteId}/memory-preview`);
+    assert.equal(structuredPreview.response.status, 200);
+    db.prepare(`
+      UPDATE customer_battle_notes
+      SET structured_summary = '验收测试-版本结构化二'
+      WHERE id = ?
+    `).run(noteId);
+    const memoryCountBeforeStructuredStale = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
+    const structuredStale = await requestJson(`${app.baseUrl}/cust-version/battle-notes/${noteId}/confirm`, {
+      method: 'POST',
+      body: JSON.stringify({ includeAiDraft: true, expectedVersion: structuredPreview.body.version }),
+    });
+    assert.equal(structuredStale.response.status, 409);
+    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count, memoryCountBeforeStructuredStale);
+
+    const timestampPreview = await requestJson(`${app.baseUrl}/cust-version/battle-notes/${noteId}/memory-preview`);
+    assert.equal(timestampPreview.response.status, 200);
+    db.prepare(`
+      UPDATE customer_battle_notes
+      SET updated_at = '2026-07-16T11:00:00.000Z'
+      WHERE id = ?
+    `).run(noteId);
+    const memoryCountBeforeTimestampStale = db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count;
+    const timestampStale = await requestJson(`${app.baseUrl}/cust-version/battle-notes/${noteId}/confirm`, {
+      method: 'POST',
+      body: JSON.stringify({ includeAiDraft: true, expectedVersion: timestampPreview.body.version }),
+    });
+    assert.equal(timestampStale.response.status, 409);
+    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_memories').get().count, memoryCountBeforeTimestampStale);
+  } finally {
+    await app.close();
+    db.close();
+    if (previousDbPath === undefined) delete process.env.DB_PATH;
+    else process.env.DB_PATH = previousDbPath;
+    resetModules();
+    fs.rmSync(dir, { recursive: true, force: true });
+  }
+});
diff --git a/src/features/customers/CustomerDetailModal.test.tsx b/src/features/customers/CustomerDetailModal.test.tsx
index 6eddeee..5371f10 100644
--- a/src/features/customers/CustomerDetailModal.test.tsx
+++ b/src/features/customers/CustomerDetailModal.test.tsx
@@ -8,20 +8,21 @@ const { mockGetCustomerBattleRoom } = vi.hoisted(() => ({ mockGetCustomerBattleR
 
 vi.mock('@/lib/api', async importOriginal => {
   const actual = await importOriginal<typeof import('@/lib/api')>()
   return {
     ...actual,
     getCustomerBattleRoom: mockGetCustomerBattleRoom,
     getCustomerBattleNotes: vi.fn(),
     getNotes: vi.fn(),
     getMemories: vi.fn(),
     updateCustomerBattleNoteAiDraft: vi.fn(),
+    previewCustomerBattleNoteMemory: vi.fn(),
     confirmCustomerBattleNote: vi.fn(),
     createTodo: vi.fn(),
   }
 })
 
 function renderCustomerModal() {
   const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
   return render(
     <QueryClientProvider client={queryClient}>
       <CustomerDetailModal id={customer.id} customers={[customer]} onClose={() => undefined} onReload={() => undefined} />
@@ -60,20 +61,34 @@ const battleNote: api.CustomerBattleNote = {
 
 describe('CustomerDetailModal battle actions', () => {
   beforeEach(() => {
     vi.clearAllMocks()
     vi.mocked(api.getCustomerBattleNotes).mockResolvedValue({ data: [battleNote] })
     vi.mocked(api.getNotes).mockResolvedValue({ data: [] })
     vi.mocked(api.getMemories).mockResolvedValue({ data: [], total: 0, limit: 5, offset: 0 })
     vi.mocked(api.updateCustomerBattleNoteAiDraft).mockResolvedValue({
       data: { ...battleNote, aiDraft: '编辑后的 AI 草稿' },
     })
+    vi.mocked(api.previewCustomerBattleNoteMemory).mockResolvedValue({
+      version: 'preview-version-1',
+      candidates: [{
+        domain: 'customer',
+        layer: 'L2',
+        memoryType: 'meeting',
+        title: '验收测试-客户作战｜作战记录',
+        content: '验收测试-完整的原始作战事实，预览内容不得截断。',
+        customerId: customer.id,
+        sourceKind: 'battle_note_confirmed',
+        sourceTable: 'customer_battle_notes',
+        sourceId: String(battleNote.id),
+      }],
+    })
     vi.mocked(api.confirmCustomerBattleNote).mockResolvedValue({
       success: true,
       data: { ...battleNote, aiDraft: '编辑后的 AI 草稿', memoryWriteStatus: 'confirmed' },
       confirmedMemoryIds: [301, 302],
     })
     vi.mocked(api.createTodo).mockResolvedValue({
       data: {
         id: 88,
         text: battleNote.rawContent,
         customerId: customer.id,
@@ -103,26 +118,53 @@ describe('CustomerDetailModal battle actions', () => {
         sourceErrors: [{ source: 'notes', message: 'no such table: notes' }],
       },
     })
   })
 
   it('saves an edited AI draft before confirming memory writes', async () => {
     renderCustomerModal()
 
     const draft = await screen.findByDisplayValue('原始 AI 草稿')
     fireEvent.change(draft, { target: { value: '编辑后的 AI 草稿' } })
+    fireEvent.click(screen.getByRole('button', { name: '预览写入' }))
+    await waitFor(() => expect(api.previewCustomerBattleNoteMemory).toHaveBeenCalled())
     fireEvent.click(screen.getByRole('button', { name: '确认写入' }))
 
     await waitFor(() => {
       expect(api.updateCustomerBattleNoteAiDraft).toHaveBeenCalledWith(customer.id, battleNote.id, '编辑后的 AI 草稿')
-      expect(api.confirmCustomerBattleNote).toHaveBeenCalledWith(customer.id, battleNote.id)
+      expect(api.confirmCustomerBattleNote).toHaveBeenCalledWith(customer.id, battleNote.id, true, 'preview-version-1')
+    })
+  })
+
+  it('previews complete candidates before confirmation and refreshes a stale preview', async () => {
+    vi.mocked(api.confirmCustomerBattleNote).mockRejectedValueOnce(
+      Object.assign(new Error('Conflict'), { status: 409 }),
+    )
+    renderCustomerModal()
+
+    const confirmButton = await screen.findByRole('button', { name: '确认写入' })
+    expect(confirmButton).toBeDisabled()
+    fireEvent.click(screen.getByRole('button', { name: '预览写入' }))
+
+    expect(await screen.findByText('验收测试-完整的原始作战事实，预览内容不得截断。')).toBeInTheDocument()
+    expect(screen.getByText('领域：customer')).toBeInTheDocument()
+    expect(screen.getByText('层级：L2')).toBeInTheDocument()
+    expect(screen.getByText('类型：meeting')).toBeInTheDocument()
+    expect(screen.getByText('来源：battle_note_confirmed / customer_battle_notes / 7')).toBeInTheDocument()
+    expect(confirmButton).toBeEnabled()
+
+    fireEvent.click(confirmButton)
+    await waitFor(() => {
+      expect(api.confirmCustomerBattleNote).toHaveBeenCalledWith(customer.id, battleNote.id, true, 'preview-version-1')
+      expect(api.previewCustomerBattleNoteMemory).toHaveBeenCalledTimes(2)
     })
+    expect(screen.queryByText('已写入长期记忆：2 条')).not.toBeInTheDocument()
   })
 
   it('creates a customer follow-up todo from a battle note', async () => {
     renderCustomerModal()
 
     fireEvent.click(await screen.findByRole('button', { name: '生成客户跟进待办' }))
 
     await waitFor(() => {
       expect(api.createTodo).toHaveBeenCalledWith({
         text: battleNote.rawContent,
diff --git a/src/features/customers/CustomerDetailModal.tsx b/src/features/customers/CustomerDetailModal.tsx
index 8314296..92eb583 100644
--- a/src/features/customers/CustomerDetailModal.tsx
+++ b/src/features/customers/CustomerDetailModal.tsx
@@ -40,20 +40,21 @@ export function CustomerDetailModal({ id, customers, onClose, onReload }: { id:
 
   // ─── 客户作战笔记状态 ─────────────────────
   const [noteText, setNoteText] = useState('')
   const [noteType, setNoteType] = useState<'status' | 'strategy' | 'insight'>('status')
   const [noteSaving, setNoteSaving] = useState(false)
   const [battleNotes, setBattleNotes] = useState<api.CustomerBattleNote[]>([])
   const [customerNotes, setCustomerNotes] = useState<api.Note[]>([])
   const [localAdvice, setLocalAdvice] = useState('')
   const [noteStatusMessage, setNoteStatusMessage] = useState('')
   const [draftEdits, setDraftEdits] = useState<Record<number, string>>({})
+  const [memoryPreviews, setMemoryPreviews] = useState<Record<number, api.CustomerBattleMemoryPreview>>({})
   const [battleActionId, setBattleActionId] = useState<number | null>(null)
 
   // 加载该客户的作战笔记和历史速记
   useEffect(() => {
     api.getCustomerBattleNotes(id)
       .then(res => setBattleNotes(res.data))
       .catch(error => {
         console.warn('Failed to load customer battle notes:', error)
       })
 
@@ -102,37 +103,73 @@ export function CustomerDetailModal({ id, customers, onClose, onReload }: { id:
     } finally {
       setNoteSaving(false)
     }
   }
 
   const handleSaveBattleNoteDraft = async (note: api.CustomerBattleNote) => {
     const draft = (draftEdits[note.id] ?? note.aiDraft).trim()
     const updated = await api.updateCustomerBattleNoteAiDraft(id, note.id, draft)
     setBattleNotes(prev => prev.map(item => item.id === updated.data.id ? updated.data : item))
     setDraftEdits(prev => ({ ...prev, [note.id]: updated.data.aiDraft }))
+    setMemoryPreviews(prev => {
+      const next = { ...prev }
+      delete next[note.id]
+      return next
+    })
     setLocalAdvice(updated.data.aiDraft)
     return updated.data
   }
 
-  const handleConfirmBattleNote = async (note: api.CustomerBattleNote) => {
+  const handlePreviewBattleNote = async (note: api.CustomerBattleNote) => {
     setBattleActionId(note.id)
     try {
       const draft = draftEdits[note.id] ?? note.aiDraft
       if (draft.trim() !== note.aiDraft.trim()) {
         await handleSaveBattleNoteDraft(note)
       }
-      const res = await api.confirmCustomerBattleNote(id, note.id)
+      const preview = await api.previewCustomerBattleNoteMemory(id, note.id, true)
+      setMemoryPreviews(prev => ({ ...prev, [note.id]: preview }))
+      setNoteStatusMessage('已生成记忆写入预览')
+    } catch (err) {
+      console.error('预览作战笔记记忆失败:', err)
+      setNoteStatusMessage(err instanceof Error ? err.message : '预览作战笔记记忆失败')
+    } finally {
+      setBattleActionId(null)
+    }
+  }
+
+  const handleConfirmBattleNote = async (note: api.CustomerBattleNote) => {
+    const preview = memoryPreviews[note.id]
+    if (!preview) return
+    setBattleActionId(note.id)
+    try {
+      const res = await api.confirmCustomerBattleNote(id, note.id, true, preview.version)
       setBattleNotes(prev => prev.map(note => note.id === res.data.id ? res.data : note))
+      setMemoryPreviews(prev => {
+        const next = { ...prev }
+        delete next[note.id]
+        return next
+      })
       setNoteStatusMessage(`已写入长期记忆：${res.confirmedMemoryIds.length} 条`)
       onReload()
     } catch (err) {
       console.error('确认作战笔记失败:', err)
+      if ((err as { status?: number }).status === 409) {
+        try {
+          const refreshed = await api.previewCustomerBattleNoteMemory(id, note.id, true)
+          setMemoryPreviews(prev => ({ ...prev, [note.id]: refreshed }))
+          setNoteStatusMessage('作战笔记已变化，预览已刷新，请再次确认')
+          return
+        } catch (refreshError) {
+          console.error('刷新作战笔记记忆预览失败:', refreshError)
+        }
+      }
       setNoteStatusMessage(err instanceof Error ? err.message : '确认作战笔记失败')
     } finally {
       setBattleActionId(null)
     }
   }
 
   const handleCreateTodoFromBattleNote = async (note: api.CustomerBattleNote) => {
     const text = note.nextAction.trim() || note.structuredSummary.trim() || note.rawContent.trim()
     if (!text) return
     setBattleActionId(note.id)
@@ -474,61 +511,90 @@ export function CustomerDetailModal({ id, customers, onClose, onReload }: { id:
                 <div key={n.id || i} style={{ padding: '6px 0', borderBottom: '1px solid var(--border-subtle)', fontSize: 12, color: 'var(--fg-secondary)', lineHeight: 1.5 }}>
                   <span style={{ color: 'var(--fg-tertiary)', fontSize: 10, marginRight: 6 }}>{n.createdAt?.slice(5, 10)}</span>
                   <span style={{ color: 'var(--accent)', fontSize: 10, marginRight: 6 }}>
                     {n.noteType === 'status' ? '状态判断' : n.noteType === 'strategy' ? '策略' : '感悟'}
                   </span>
                   {n.rawContent}
                   {n.aiDraft && (
                     <textarea
                       aria-label={`AI 策略草稿 ${n.id}`}
                       value={draftEdits[n.id] ?? n.aiDraft}
-                      onChange={event => setDraftEdits(prev => ({ ...prev, [n.id]: event.target.value }))}
+                      onChange={event => {
+                        setDraftEdits(prev => ({ ...prev, [n.id]: event.target.value }))
+                        setMemoryPreviews(prev => {
+                          const next = { ...prev }
+                          delete next[n.id]
+                          return next
+                        })
+                      }}
                       disabled={n.memoryWriteStatus === 'confirmed' || n.memoryWriteStatus === 'rejected'}
                       style={{ marginTop: 6, width: '100%', minHeight: 72, padding: '8px 10px', borderRadius: 4, background: 'var(--accent-bg)', color: 'var(--fg-secondary)', border: '1px solid var(--border)', resize: 'vertical' }}
                     />
                   )}
                   <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                     {n.aiDraft && (
                       <Button
                         variant="outline"
                         size="sm"
                         onClick={() => handleSaveBattleNoteDraft(n)}
                         disabled={battleActionId !== null || n.memoryWriteStatus === 'confirmed' || n.memoryWriteStatus === 'rejected'}
                       >
                         保存草稿
                       </Button>
                     )}
                     <Button
                       variant="default"
                       size="sm"
-                      onClick={() => handleConfirmBattleNote(n)}
+                      onClick={() => handlePreviewBattleNote(n)}
                       disabled={battleActionId !== null || n.memoryWriteStatus === 'confirmed' || n.memoryWriteStatus === 'rejected'}
+                    >
+                      预览写入
+                    </Button>
+                    <Button
+                      variant="default"
+                      size="sm"
+                      onClick={() => handleConfirmBattleNote(n)}
+                      disabled={battleActionId !== null || !memoryPreviews[n.id] || n.memoryWriteStatus === 'confirmed' || n.memoryWriteStatus === 'rejected'}
                     >
                       {n.memoryWriteStatus === 'confirmed' ? '已确认' : '确认写入'}
                     </Button>
                     <Button
                       variant="outline"
                       size="sm"
                       onClick={() => handleRejectBattleNote(n.id)}
                       disabled={battleActionId !== null || n.memoryWriteStatus === 'rejected' || n.memoryWriteStatus === 'confirmed'}
                     >
                       {n.memoryWriteStatus === 'rejected' ? '已拒绝' : '拒绝写入'}
                     </Button>
                     <Button
                       variant="outline"
                       size="sm"
                       onClick={() => handleCreateTodoFromBattleNote(n)}
                       disabled={battleActionId !== null}
                     >
                       生成客户跟进待办
                     </Button>
                   </div>
+                  {memoryPreviews[n.id] && (
+                    <div aria-label={`记忆写入预览 ${n.id}`} style={{ marginTop: 8, padding: 8, border: '1px solid var(--border)', borderRadius: 4, background: 'var(--bg-subtle)' }}>
+                      {memoryPreviews[n.id].candidates.map((candidate, index) => (
+                        <div key={`${candidate.sourceId}-${candidate.memoryType}-${index}`} style={{ padding: index ? '8px 0 0' : 0, marginTop: index ? 8 : 0, borderTop: index ? '1px solid var(--border-subtle)' : undefined }}>
+                          <div style={{ fontSize: 11, color: 'var(--fg-secondary)' }}>领域：{candidate.domain}</div>
+                          <div style={{ fontSize: 11, color: 'var(--fg-secondary)' }}>层级：{candidate.layer}</div>
+                          <div style={{ fontSize: 11, color: 'var(--fg-secondary)' }}>类型：{candidate.memoryType}</div>
+                          <div style={{ fontSize: 11, color: 'var(--fg-secondary)' }}>来源：{candidate.sourceKind} / {candidate.sourceTable} / {candidate.sourceId}</div>
+                          <div style={{ marginTop: 4, fontSize: 12, color: 'var(--fg)' }}>{candidate.title}</div>
+                          <div style={{ marginTop: 2, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12, color: 'var(--fg-secondary)' }}>{candidate.content}</div>
+                        </div>
+                      ))}
+                    </div>
+                  )}
                 </div>
               ))}
             </div>
           )}
         </Section>
 
         {customerNotes.length > 0 && (
           <Section title="历史速记">
             <div style={{ maxHeight: 120, overflowY: 'auto' }}>
               {customerNotes.slice(0, 5).map((n, i) => (
diff --git a/src/lib/api.ts b/src/lib/api.ts
index ccc83eb..32c3f24 100644
--- a/src/lib/api.ts
+++ b/src/lib/api.ts
@@ -142,20 +142,37 @@ export interface CustomerBattleNote {
   riskSignal: string;
   nextAction: string;
   nextActionDeadline: string;
   aiDraft: string;
   memoryWriteStatus: 'not_requested' | 'drafted' | 'confirmed' | 'rejected' | 'failed';
   confirmedMemoryIds: number[];
   createdAt: string;
   updatedAt: string;
 }
 
+export interface MemoryWriteCandidate {
+  domain: string;
+  layer: string;
+  memoryType: string;
+  title: string;
+  content: string;
+  customerId: string;
+  sourceKind: string;
+  sourceTable: string;
+  sourceId: string;
+}
+
+export interface CustomerBattleMemoryPreview {
+  version: string;
+  candidates: MemoryWriteCandidate[];
+}
+
 export interface CustomerBattleRoomOpportunity {
   id: number;
   name: string;
   amount: string;
   stage?: string;
   pipeStage?: number;
   probability?: number;
   nextAction?: string;
   blocker?: string;
   expectedCloseDate?: string;
@@ -268,21 +285,23 @@ async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
     }
   }
 
   const res = await fetch(`${API_BASE}${url}`, {
     ...options,
     headers,
   });
 
   if (!res.ok) {
     const body = await res.json().catch(() => ({ error: res.statusText }));
-    throw new Error(body.error || `HTTP ${res.status}`);
+    const error = new Error(body.error || `HTTP ${res.status}`) as Error & { status: number };
+    error.status = res.status;
+    throw error;
   }
 
   return res.json();
 }
 
 // ─── Customers API ───────────────────────────────────────────
 
 export async function getCustomers(params?: { search?: string; sort?: string }) {
   const qs = new URLSearchParams();
   if (params?.search) qs.set('search', params.search);
@@ -364,26 +383,31 @@ export async function createCustomerBattleNote(customerId: string, data: {
   });
 }
 
 export async function updateCustomerBattleNoteAiDraft(customerId: string, noteId: number, aiDraft: string) {
   return fetchApi<ApiResponse<CustomerBattleNote>>(`/customers/${customerId}/battle-notes/${noteId}/ai-draft`, {
     method: 'PATCH',
     body: JSON.stringify({ aiDraft }),
   });
 }
 
-export async function confirmCustomerBattleNote(customerId: string, noteId: number, includeAiDraft = true) {
+export async function previewCustomerBattleNoteMemory(customerId: string, noteId: number, includeAiDraft = true) {
+  const query = includeAiDraft ? '' : '?includeAiDraft=false';
+  return fetchApi<CustomerBattleMemoryPreview>(`/customers/${customerId}/battle-notes/${noteId}/memory-preview${query}`);
+}
+
+export async function confirmCustomerBattleNote(customerId: string, noteId: number, includeAiDraft: boolean, expectedVersion: string) {
   return fetchApi<{ success: boolean; data: CustomerBattleNote; confirmedMemoryIds: number[] }>(
     `/customers/${customerId}/battle-notes/${noteId}/confirm`,
     {
       method: 'POST',
-      body: JSON.stringify({ includeAiDraft }),
+      body: JSON.stringify({ includeAiDraft, expectedVersion }),
     }
   );
 }
 
 export async function rejectCustomerBattleNote(customerId: string, noteId: number, reason?: string) {
   return fetchApi<{ success: boolean; data: CustomerBattleNote; reason: string }>(
     `/customers/${customerId}/battle-notes/${noteId}/reject`,
     {
       method: 'POST',
       body: JSON.stringify({ reason }),
