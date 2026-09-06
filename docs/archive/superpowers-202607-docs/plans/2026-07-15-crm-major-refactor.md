# CRM Major Refactor Implementation Plan

> Status: Completed locally for `V26.07.02` on 2026-07-15. The unchecked boxes below preserve the original execution ledger; final evidence is in `docs/harness/03_acceptance-criteria.md` and `docs/harness/04_current-state-audit.md`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the CRM major-version refactor from P0 safety/data protection through frontend restructuring, customer battle room, independent opportunities, todo/quick-note, weekly review, AI hub, AI memory audit, and final acceptance.

**Architecture:** Work proceeds behind staged gates. Phase 1 fixes release-blocking safety and data risks before high-risk UI and data-model rewrites. Later phases must use the current code and `docs/harness/01-05` as the acceptance source, and each phase must end with build/lint/API/manual-flow verification and a rollback point.

**Tech Stack:** Vite, React 19, TypeScript 6, TailwindCSS 4, Express 4, CommonJS server modules, SQLite, better-sqlite3, OpenAI-compatible AI provider.

## Global Constraints

- Do not read, analyze, migrate, or cite `.cursor`.
- README is not a fact source.
- `.qoder` is historical material only and must be verified against current code before use.
- No production deploy, production write test, or production database change without explicit user authorization.
- Local test writes must use `验收测试-` or `沙盒-`.
- P0 failure blocks release and blocks entering high-risk P1 work.
- Do not stage unrelated `.cursor` deletions or old HTML deletions.
- Do not use destructive Git commands such as `git reset --hard`.
- Preserve user changes already present in the worktree.

---

## Phase Gates

- Phase 0: Baseline audit and plan. No business logic edits.
- Phase 1: P0 safety and data protection. Must pass before frontend restructuring.
- Phase 2: Frontend restructure and TanStack Query.
- Phase 3: Customer battle room and `customer_battle_notes`.
- Phase 4: Independent `opportunities` model and migration from `pipeline_stages`.
- Phase 5: Todo/quick-note categories and weekly review loop.
- Phase 6: AI hub and AI memory audit.
- Phase 7: Final verification, docs refresh, release readiness.

## Task 1: Phase 0 Baseline Audit

**Files:**
- Read: `docs/harness/01_project-goal-boundary.md`
- Read: `docs/harness/02_project-specification.md`
- Read: `docs/harness/03_acceptance-criteria.md`
- Read: `docs/harness/04_current-state-audit.md`
- Read: `docs/harness/05_codex-skills-migration.md`
- Read: `package.json`
- Read: `server/package.json`
- Read: `server/index.js`
- Read: `server/config/index.js`
- Read: `server/db/migrations/*.js`
- Read: `server/routes/*.js`
- Read: `src/lib/api.ts`

**Interfaces:**
- Produces: confirmed P0 risk list for Task 2.
- Produces: current branch/worktree status for rollback awareness.

- [x] **Step 1: Confirm current objective**

Run:

```powershell
Get-Content -Raw -Encoding UTF8 'C:\Users\tt\.codex\attachments\f7a579aa-cc59-4f40-92f6-8f12c263c543\goal-objective.md'
```

Expected: objective describes a staged CRM major refactor and requires P0 before P1.

- [x] **Step 2: Confirm Git isolation**

Run:

```powershell
git branch --show-current
git status --short
```

Expected: branch is `codex/crm-major-refactor`; unrelated `.cursor` deletions are present but must not be staged.

- [x] **Step 3: Confirm P0 facts**

Run:

```powershell
rg -n "router\.(post|put|patch|delete)|DELETE FROM|is_archived|memory-pool|cors\(|api/ai/config|apiKey" server src\lib\api.ts .gitignore .env.example
```

Expected findings:
- `server/index.js` uses naked `cors()`.
- No unified write-interface auth exists.
- `src/lib/api.ts` does not add an admin token to writes.
- `server/routes/pipeline.js` delete path references undefined values after physical delete.
- `/api/memories` archives, while `/api/ai/memory*` physically deletes.
- Core customer/contact/pipeline/todo/note/invest-item deletes are physical.

## Task 2: P0 Access Protection

**Files:**
- Create: `server/middleware/writeProtection.js`
- Modify: `server/config/index.js`
- Modify: `server/index.js`
- Modify: `src/lib/api.ts`
- Modify: `.env.example`

**Interfaces:**
- Produces: `writeProtection` Express middleware.
- Produces: CORS origin parser using `config.CORS_ORIGIN`.
- Produces: frontend write requests carrying `X-Admin-Token` when available.

- [ ] **Step 1: Add backend write protection middleware**

Create `server/middleware/writeProtection.js` with:
- mutating methods: `POST`, `PUT`, `PATCH`, `DELETE`
- read methods bypassed
- protection active when `REQUIRE_ADMIN_TOKEN=true` or `NODE_ENV=production`
- token accepted from `X-Admin-Token` or `Authorization: Bearer <token>`
- missing server `ADMIN_TOKEN` in required mode fails closed

- [ ] **Step 2: Replace naked CORS**

Modify `server/index.js`:
- remove `app.use(cors())`
- apply `cors(config.CORS_OPTIONS)`
- mount write protection before API routes and after JSON parsing

- [ ] **Step 3: Harden config**

Modify `server/config/index.js`:
- default local CORS origins to localhost development origins
- support comma-separated `CORS_ORIGIN`
- production requires explicit `CORS_ORIGIN`
- remove hardcoded production server IP from exported defaults
- add `ADMIN_TOKEN` and `REQUIRE_ADMIN_TOKEN`

- [ ] **Step 4: Add frontend token injection**

Modify `src/lib/api.ts`:
- preserve caller headers
- for mutating methods in local development, add `X-Admin-Token` from `localStorage.crm-admin-token`
- never expose the server write token through a `VITE_*` environment variable or production browser bundle
- do not block reads

- [ ] **Step 5: Update environment example**

Modify `.env.example` with placeholder values only:

```dotenv
ADMIN_TOKEN=change-me
REQUIRE_ADMIN_TOKEN=false
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
```

- [ ] **Step 6: Verify access protection**

Run after implementation:

```powershell
npm run build
npm run lint
```

Then start backend with required token mode and verify:
- write without token is rejected
- write with wrong token is rejected
- write with correct token reaches route validation
- `/api/health` remains readable

## Task 3: P0 Core Archive Semantics

**Files:**
- Create: `server/db/migrations/018_p0_archive_guards.js`
- Modify: `server/routes/customers.js`
- Modify: `server/routes/pipeline.js`
- Modify: `server/routes/todos.js`
- Modify: `server/routes/notes.js`
- Modify: `server/routes/investItems.js`

**Interfaces:**
- Produces: `is_archived`, `archived_at`, and `archive_reason` columns on core soft-archived tables.
- Produces: active-list queries that exclude archived records by default.
- Produces: delete endpoints that archive instead of physically deleting core records.

- [ ] **Step 1: Add idempotent migration**

Create migration `018_p0_archive_guards.js`:
- add archive columns to `customers`, `contacts`, `pipeline_stages`, `todos`, `notes`, `invest_items`
- use `PRAGMA table_info` checks before `ALTER TABLE`
- create useful indexes for `is_archived`

- [ ] **Step 2: Filter archived records**

Modify list/detail queries so default reads exclude archived rows:
- customers and nested contacts/pipeline
- pipeline summary/lost/won/customer-specific
- todos
- notes
- invest items

- [ ] **Step 3: Convert core deletes to archive**

Modify delete endpoints:
- customer delete archives customer instead of cascade physical delete
- contact delete archives contact
- pipeline delete archives pipeline item and logs from pre-delete row
- todo delete archives todo
- note delete archives note
- invest item delete archives item

- [ ] **Step 4: Verify delete semantics**

Use sandbox test data only:
- create `验收测试-` customer/todo/note/pipeline item
- delete/archive it
- confirm ordinary GET no longer returns it
- confirm database row remains with `is_archived = 1`

## Task 4: P0 AI Memory Archive Consistency

**Files:**
- Modify: `server/routes/ai.js`
- Modify: `src/lib/api.ts`

**Interfaces:**
- Produces: `/api/ai/memory/:id` soft-archives instead of physical delete.
- Produces: `/api/ai/memory-pool/batch` soft-archives instead of physical delete.
- Produces: `/api/ai/memory-pool` rows and total use consistent `is_archived = 0` filters.

- [ ] **Step 1: Fix memory-pool read filter**

Modify `/api/ai/memory-pool` query:
- include `m.is_archived = 0` in row query
- keep total filter aligned with row query

- [ ] **Step 2: Convert single delete to archive**

Modify `/api/ai/memory/:id`:
- update `is_archived = 1`
- set `review_status = 'archived'`
- set `review_note` with API source
- set `reviewed_at` and `updated_at`

- [ ] **Step 3: Convert batch delete to archive**

Modify `/api/ai/memory-pool/batch`:
- update all provided ids to archived
- return `{ success: true, archived: result.changes, deleted: 0 }`

- [ ] **Step 4: Align frontend type**

Modify `batchDeleteMemories` return type to include `archived` and `deleted`.

## Task 5: Phase 1 Verification and Documentation

**Files:**
- Modify: `docs/harness/04_current-state-audit.md`
- Create or modify: `.superpowers/sdd/progress.md`

**Interfaces:**
- Produces: Phase 1 verification evidence.
- Produces: updated audit notes for completed P0 work and remaining risks.

- [ ] **Step 1: Run build**

Run:

```powershell
npm run build
```

Expected: exit code 0.

- [ ] **Step 2: Run lint**

Run:

```powershell
npm run lint
```

Expected: exit code 0 or clearly documented historical issues not introduced by this phase.

- [ ] **Step 3: Run backend health**

Run backend locally, then:

```powershell
Invoke-RestMethod http://localhost:3001/api/health
```

Expected: JSON with `status: ok`.

- [ ] **Step 4: Verify P0 protection**

With `REQUIRE_ADMIN_TOKEN=true` and a temporary local `ADMIN_TOKEN`, verify:
- `GET /api/health` succeeds without token
- `POST /api/todos` without token rejects
- `POST /api/todos` with wrong token rejects
- `POST /api/todos` with correct token reaches route validation or succeeds with sandbox payload

- [ ] **Step 5: Update docs**

Update `docs/harness/04_current-state-audit.md`:
- mark P0 fixes landed
- record remaining P1/P2 risks
- record validation command results
- do not include secrets

## Later Phase Task Queue

The following phases are not allowed to start until Phase 1 passes.

### Task 6: Frontend Structure and TanStack Query

**Files:**
- Modify: `package.json`
- Modify: `src/App.tsx`
- Create: `src/api/*`
- Create: `src/hooks/*`
- Create: `src/features/*`

**Steps:**
- [ ] Install TanStack Query only after P0 passes.
- [ ] Introduce `QueryClientProvider`.
- [ ] Move server-state fetches into query hooks module-by-module.
- [ ] Split dashboard, customers, pipeline/opportunities, weekly, AI hub views without changing business semantics.
- [ ] Verify customer, pipeline, todo, weekly, AI hub flows after each module.

### Task 7: Customer Battle Room

**Files:**
- Create: new migration for `customer_battle_notes`
- Create/modify: customer battle routes
- Modify: customer frontend feature

**Steps:**
- [ ] Add `customer_battle_notes`.
- [ ] Preserve existing `notes`.
- [ ] Build customer battle room view.
- [ ] Make AI strategy draft/confirm before long-term memory write.
- [ ] Verify sandbox battle note creation and failure fallback.

### Task 8: Independent Opportunities

**Files:**
- Create: migration for `opportunities` and opportunity timeline
- Create: `server/routes/opportunities.js`
- Modify: frontend opportunity feature

**Steps:**
- [ ] Back up local database before migration.
- [ ] Migrate from `pipeline_stages`.
- [ ] Count-check customers, opportunity count, won/lost states, amount, stage, expected close.
- [ ] Replace `/api/pipeline` business usage with `/api/opportunities`.
- [ ] Keep rollback path before any old-table removal.

### Task 9: Todo/Quick-Note and Weekly Review

**Files:**
- Modify: todo and note migrations/routes/frontend
- Modify: weekly routes/frontend/AI reflection flow

**Steps:**
- [ ] Add three todo categories: customer follow-up, internal affair, personal review.
- [ ] Keep first version simple: no reminders, recurrence, or complex priority system.
- [ ] Feed weekly material from completed todos, notes, customer battle notes, and opportunity timeline.
- [ ] Add preview/confirm before weekly reflection writes long-term memory.

### Task 10: AI Hub and Memory Audit

**Files:**
- Modify: AI hub frontend
- Modify: AI memory routes/services as needed

**Steps:**
- [ ] Make AI hub a sales AI console with memory audit entry.
- [ ] Keep full key masked.
- [ ] Validate memory types against `server/config/memoryTypes.js`.
- [ ] Add correction path: archive old memory, create corrected memory, link evidence.
- [ ] Exclude archived/wrong/corrected/low-confidence memory from default context where supported.

### Task 11: Final Acceptance

**Files:**
- Modify: `docs/harness/01_project-goal-boundary.md`
- Modify: `docs/harness/02_project-specification.md`
- Modify: `docs/harness/03_acceptance-criteria.md`
- Modify: `docs/harness/04_current-state-audit.md`
- Modify: `docs/harness/05_codex-skills-migration.md`
- Create: `docs/harness/06_implementation-record.md`
- Create: `docs/harness/07_release-readiness.md`

**Steps:**
- [ ] Run `npm run build`.
- [ ] Run `npm run lint`.
- [ ] Run backend health.
- [ ] Point-check customer, opportunity, todo/quick-note, weekly, AI hub, AI memory flows.
- [ ] Check every P0 hard gate from `docs/harness/03_acceptance-criteria.md`.
- [ ] Record completion, residual risks, rollback boundary, and one-week trial input list.
