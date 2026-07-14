# CRM Major Refactor Progress

## Current Branch

- Branch: `codex/crm-major-refactor`
- Goal source: `C:\Users\tt\.codex\attachments\f7a579aa-cc59-4f40-92f6-8f12c263c543\goal-objective.md`
- Plan file: `docs/superpowers/plans/2026-07-15-crm-major-refactor.md`

## Current Phase

- Phase 0 baseline audit: completed enough to identify P0 risks.
- Phase 1 P0 safety/data protection: implemented and partially verified.
- Do not enter Phase 2 frontend/TanStack work until Phase 1 residual lint/weekly delete boundary is accepted or resolved.

## Completed This Session

- Created Superpowers execution plan:
  - `docs/superpowers/plans/2026-07-15-crm-major-refactor.md`
- Added backend write protection middleware:
  - `server/middleware/writeProtection.js`
- Updated CORS/config boundary:
  - `server/config/index.js`
  - `server/index.js`
- Updated frontend write token injection:
  - `src/lib/api.ts`
- Updated env placeholders:
  - `.env.example`
- Added core archive migration:
  - `server/db/migrations/018_p0_archive_guards.js`
- Started core soft archive conversion:
  - `server/routes/customers.js`
  - `server/routes/pipeline.js`
  - `server/routes/todos.js`
  - `server/routes/notes.js`
  - `server/routes/investItems.js`
- Started AI memory archive consistency:
  - `server/routes/ai.js`
  - `server/services/memoryService.js`
  - `src/lib/api.ts`
- Updated database config path:
  - `server/database.js`
- Updated AI/customer context archive filtering:
  - `server/services/contextBuilder.js`
- Removed hardcoded production server details and password:
  - `deploy_server.py`
  - `import_to_server.py`
  - `ARCHITECTURE.md`
  - `VERSION.md`
- Updated P0 audit record:
  - `docs/harness/04_current-state-audit.md`

## Verification Evidence

- `node --check` passed for edited backend/config/migration files.
- `node -e "require('./database'); console.log('database ok')"` passed and local schema version is 18.
- `npm.cmd run build` passed after final edits.
- `npm.cmd run lint` failed with historical frontend baseline issues in `src/App.tsx`, `src/pages/WeeklyPage.tsx`, `src/lib/api.ts`, and `src/components/ui/button.tsx`.
- Temporary local backend start passed.
- `/api/health` returned `status: ok`, version `V26.07.01`.
- With `REQUIRE_ADMIN_TOKEN=true` and local ASCII token:
  - write without token returned 401.
  - write with wrong token returned 401.
  - write with correct token created a sandbox todo.
  - deleting that todo returned `archived: true`.
- `/api/ai/config` did not return a full `apiKey` field and only exposed masked key state.
- `/api/ai/memory/:id` archived a sandbox AI memory with `deleted: 0`.
- DB check confirmed sandbox todo id `13` and memory id `154` remain present with `is_archived = 1`.
- CORS check:
  - allowed `http://localhost:5173` returned matching `Access-Control-Allow-Origin`.
  - non-whitelisted origin was rejected.
- Sensitive scan, excluding `.env`, `.cursor`, `data/`, `dist/`, and `node_modules/`, found no old server IP, old hardcoded password, complete `sk-` key pattern, or AKIA key pattern.

## Resume Point

Continue Phase 1 closeout before Phase 2.

Immediate next checks:

1. Run `git status --short` and inspect changed files.
2. Decide whether to fix historical lint now or carry it into Phase 2 frontend restructuring as a known hard-gate residual.
3. Decide whether weekly internal replacement deletes should be fixed in Phase 1 or documented for Phase 5 weekly review.
4. Stage only relevant files; do not stage unrelated `.cursor` deletions or old HTML deletions.
5. Create a Phase 1 commit only after the residual boundary is accepted or resolved.

## Important Boundaries

- Do not read, analyze, migrate, or cite `.cursor`.
- README is not a fact source.
- Do not stage unrelated `.cursor` deletions or old HTML deletions.
- Do not commit until Phase 1 verification results are known.
- Do not deploy or write to production without explicit user authorization.
- Do not print secrets from `.env`.

## Known Unverified State

- Lint remains failing due historical frontend baseline issues.
- Weekly internal replacement deletes remain and are documented in `docs/harness/04_current-state-audit.md`.
- No production Basic Auth or production smoke has been verified.
