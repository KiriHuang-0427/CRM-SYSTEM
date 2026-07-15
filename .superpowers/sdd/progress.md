# CRM Major Refactor Progress

## Current Branch

- Branch: `codex/crm-major-refactor`
- Goal source: `C:\Users\tt\.codex\attachments\f7a579aa-cc59-4f40-92f6-8f12c263c543\goal-objective.md`
- Plan file: `docs/superpowers/plans/2026-07-15-crm-major-refactor.md`

## Current Phase

- Phase 0 baseline audit: completed enough to identify P0 risks.
- Phase 1 P0 safety/data protection: completed and committed as `8fe4188`.
- Phase 2 frontend restructure: started. TanStack Query first slice is implemented, build passes, lint remains blocked by historical baseline errors.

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
- Introduced TanStack Query as the first Phase 2 slice:
  - `package.json`
  - `package-lock.json`
  - `src/main.tsx`
  - `src/lib/queryClient.ts`
  - `src/hooks/useCrmQueries.ts`
  - `src/App.tsx`
- Extracted low-risk shared display components:
  - `src/components/common/AppStates.tsx`
  - `src/App.tsx`
- Extracted navigation configuration:
  - `src/layout/navigation.tsx`
  - `src/App.tsx`
- Extracted application shell layout:
  - `src/layout/AppShell.tsx`
  - `src/App.tsx`
- Extracted low-risk competitive page:
  - `src/features/competitive/CompetitivePage.tsx`
  - `src/App.tsx`
- Extracted customers list/create flow:
  - `src/features/customers/CustomersPage.tsx`
  - `src/App.tsx`
  - Removed imports from `src/App.tsx` that became unused after the extraction.
- Extracted quick note modal:
  - `src/features/quick-notes/QuickNoteModal.tsx`
  - `src/App.tsx`
  - Kept quick-note loading behavior while removing the new-file lint issue.
- Extracted dashboard page:
  - `src/features/dashboard/DashboardPage.tsx`
  - `src/App.tsx`
  - Moved dashboard chart/todo/pipeline-summary UI and kept the existing optimistic todo behavior.
- Extracted AI coach page:
  - `src/features/coach/CoachPage.tsx`
  - `src/App.tsx`
  - Moved `SourceBadges` with the coach page and cleaned new-file `any`/cache-loading lint issues.
- Extracted customer memory panel:
  - `src/features/customers/MemoryPanel.tsx`
  - `src/App.tsx`
  - Moved memory display constants with the panel and cleaned new-file loading/params lint issues.

## Verification Evidence

- `node --check` passed for edited backend/config/migration files.
- `node -e "require('./database'); console.log('database ok')"` passed and local schema version is 18.
- `npm.cmd run build` passed after final edits.
- `npm.cmd run lint` failed with historical frontend baseline issues in `src/App.tsx`, `src/pages/WeeklyPage.tsx`, `src/lib/api.ts`, and `src/components/ui/button.tsx`.
- Phase 2 TanStack Query slice:
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` failed with the same historical frontend baseline categories; no build regression observed.
- Phase 2 shared-state component slice:
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` failed with 89 existing frontend baseline problems; no `src/components/common/AppStates.tsx` lint errors.
- Phase 2 navigation configuration slice:
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` failed with the same 89 existing frontend baseline problems.
- Phase 2 AppShell layout slice:
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` failed with the same 89 existing frontend baseline problems; no `src/layout/AppShell.tsx` lint errors.
- Phase 2 CompetitivePage slice:
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` failed with the same 89 existing frontend baseline problems; no `src/features/competitive/CompetitivePage.tsx` lint errors.
- Phase 2 CustomersPage slice:
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` still failed, reduced to 70 problems after moving and cleaning this slice.
  - No `src/features/customers/CustomersPage.tsx` lint errors remain; residual lint issues are in `src/App.tsx`, `src/pages/WeeklyPage.tsx`, `src/lib/api.ts`, and `src/components/ui/button.tsx`.
- Phase 2 QuickNoteModal slice:
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` still failed, reduced to 64 problems.
  - No `src/features/quick-notes/QuickNoteModal.tsx` lint errors remain; residual lint issues are in `src/App.tsx`, `src/pages/WeeklyPage.tsx`, `src/lib/api.ts`, and `src/components/ui/button.tsx`.
- Phase 2 DashboardPage slice:
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` still failed, reduced to 62 problems.
  - No `src/features/dashboard/DashboardPage.tsx` lint errors remain; residual lint issues are in `src/App.tsx`, `src/pages/WeeklyPage.tsx`, `src/lib/api.ts`, and `src/components/ui/button.tsx`.
- Phase 2 CoachPage slice:
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` still failed, reduced to 57 problems.
  - No `src/features/coach/CoachPage.tsx` lint errors remain; residual lint issues are in `src/App.tsx`, `src/pages/WeeklyPage.tsx`, `src/lib/api.ts`, and `src/components/ui/button.tsx`.
- Phase 2 MemoryPanel slice:
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` still failed, reduced to 55 problems.
  - No `src/features/customers/MemoryPanel.tsx` lint errors remain; residual lint issues are in `src/App.tsx`, `src/pages/WeeklyPage.tsx`, `src/lib/api.ts`, and `src/components/ui/button.tsx`.
- Phase 2 AIHubPage slice:
  - Extracted `src/features/aihub/AIHubPage.tsx` from `src/App.tsx`.
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` still failed, reduced to 46 problems.
  - No `src/features/aihub/AIHubPage.tsx` lint errors remain; residual lint issues are in `src/App.tsx`, `src/pages/WeeklyPage.tsx`, `src/lib/api.ts`, and `src/components/ui/button.tsx`.
- Phase 2 PipelinePage slice:
  - Extracted `src/features/pipeline/PipelinePage.tsx` from `src/App.tsx`.
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` still failed, reduced to 45 problems.
  - No `src/features/pipeline/PipelinePage.tsx` lint errors remain; residual lint issues are in `src/App.tsx`, `src/pages/WeeklyPage.tsx`, `src/lib/api.ts`, and `src/components/ui/button.tsx`.
- Phase 2 CustomerDetailModal slice:
  - Extracted `src/features/customers/CustomerDetailModal.tsx` from `src/App.tsx`.
  - `npm.cmd run build` passed.
  - `npm.cmd run lint` still failed, reduced to 38 problems.
  - `src/App.tsx` and `src/features/customers/CustomerDetailModal.tsx` no longer appear in lint errors; residual lint issues are in `src/pages/WeeklyPage.tsx`, `src/lib/api.ts`, and `src/components/ui/button.tsx`.
- Phase 2 lint gate cleanup:
  - Moved `buttonVariants` out of `src/components/ui/button.tsx` to satisfy Fast Refresh rules.
  - Replaced broad `any` API response types with `unknown` or explicit item shapes.
  - Cleaned `src/pages/WeeklyPage.tsx` unused state/functions, empty catches, explicit `any`, and hook dependency warnings.
  - `npm.cmd run lint` passed.
  - `npm.cmd run build` passed.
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

Continue to Phase 3 customer battle room implementation.

Immediate next checks:

1. Begin Phase 3 customer battle room implementation.
2. Do not stage unrelated `.cursor` deletions or old HTML deletions.
3. Keep `npm.cmd run build` and `npm.cmd run lint` passing after each slice.
4. Use sandbox/test data for any local write verification.

## Important Boundaries

- Do not read, analyze, migrate, or cite `.cursor`.
- README is not a fact source.
- Do not stage unrelated `.cursor` deletions or old HTML deletions.
- Commit each Phase 2 slice only after build verification and scoped diff review.
- Do not deploy or write to production without explicit user authorization.
- Do not print secrets from `.env`.

## Known Unverified State

- Frontend lint now passes after Phase 2 cleanup.
- Weekly internal replacement deletes remain and are documented in `docs/harness/04_current-state-audit.md`.
- No production Basic Auth or production smoke has been verified.

## Task Ledger

- Task 2-4: complete in commit `8fe4188` (P0 safety guards).
- Task 5: complete in commit `8fe4188` with documented lint residual.
- Task 6: complete. TanStack Query first slice committed as `39a2033`; shared display components committed as `da68063`; navigation configuration committed as `3687647`; AppShell layout committed as `eea4379`; CompetitivePage extracted and committed as `62d2986`; CustomersPage extracted and committed as `84b67ab`; QuickNoteModal extracted and committed as `c4265ee`; DashboardPage extracted and committed as `9e12558`; CoachPage extracted and committed as `69ceaf2`; MemoryPanel extracted and committed as `eada946`; AIHubPage extracted and committed as `814cf5c`; PipelinePage extracted and committed as `0ae749a`; CustomerDetailModal extracted and committed as `e22d32c`; frontend lint gate cleared in `b2b06b5`.
- Task 7: complete (commits `9191fc5..e808470`, review clean)
