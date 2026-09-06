# Task 9 Report: Goal Closure Smoke And Migration Evidence

## Status

DONE

## Changes

- Added `server/scripts/acceptance-goal-closure-smoke.js`.
  - Allocates a temporary directory and temporary SQLite database.
  - Starts CRM on loopback with a random port.
  - Starts a local fixture AI server on loopback and configures CRM to use it.
  - Sends all write requests with `x-admin-token`.
  - Uses `验收测试-` business data prefixes only inside the temporary database.
  - Runs the required checkpoints:
    - `createCustomerAndContact`
    - `createAndFilterThreeNoteCategories`
    - `createUnlinkedNoteThenLinkCustomer`
    - `createAdvanceAndReviewOpportunity`
    - `createBattleNotePreviewAndConfirmMemory`
    - `assertBattleRoomSummaryTodosAndTimeline`
    - `runThreeReflectionPhasesAndConfirmFullReport`
    - `createAcceptedAndRejectedFeedbackAndAudit`
    - `assertCanonicalAndLegacyMemoryArchiveParity`
  - Verifies schema 28 and `PRAGMA integrity_check`.
  - Stops spawned services and deletes the temporary directory in `finally`.
- Added `server/scripts/backup-database.js`.
  - Opens source DB read-only with `fileMustExist`.
  - Uses `await source.backup(destinationPath)`.
  - Records schema version and table total/active/archived counts.
  - Verifies backup `integrity_check=ok` and matching count manifest.
  - Writes JSON manifest evidence.
- Added server scripts:
  - `npm --prefix server run smoke:goal-closure`
  - `npm --prefix server run backup -- --source <db> --destination <db> --manifest <json>`
- Extended `server/tests/acceptance-scripts.test.js` to lock script safety contracts and execute the isolated smoke.
- Fixed `src/features/query-errors.test.tsx` to wrap `PipelinePage` in `MemoryRouter`, because `PipelinePage` now uses `useNavigate`.

## Verification

- RED check:
  - `npm.cmd run test:backend -- server/tests/acceptance-scripts.test.js`
  - Expected failure observed before scripts existed.
- Focused backend/script test:
  - `npm.cmd run test:backend -- server/tests/acceptance-scripts.test.js`
  - Exit code: `0`
  - Result: backend suite reported `67` tests, `67` pass, `0` fail.
- Isolated smoke:
  - `npm.cmd --prefix server run smoke:goal-closure`
  - Exit code: `0`
  - Evidence: schemaVersion `28`; all nine named checkpoints `PASS`; `integrity_check=ok`.
- Frontend regression for the discovered Router wrapper failure:
  - `npm.cmd run test:frontend -- src/features/query-errors.test.tsx`
  - Exit code: `0`
  - Result: `2` tests passed.
- Full test suite:
  - `npm.cmd run test`
  - Exit code: `0`
  - Result: frontend `8` files / `35` tests passed; backend `67` tests passed.
- Build:
  - `npm.cmd run build`
  - Exit code: `0`
  - Result: TypeScript and Vite build passed.
  - Note: existing Vite chunk-size warning remains non-blocking.
- Lint:
  - `npm.cmd run lint`
  - Exit code: `0`
  - Result: ESLint completed without errors.
- Local database backup:
  - `npm.cmd --prefix server run backup -- --source C:\Users\tt\Desktop\react-vite\data\crm.db --destination C:\Users\tt\Desktop\react-vite\data\backups\crm-pre-v26.07.04-schema28-20260716-024731.db --manifest C:\Users\tt\Desktop\react-vite\data\backups\crm-pre-v26.07.04-schema28-20260716-024731.manifest.json`
  - Exit code: `0`
  - Manifest schema: `27`; backup `integrity_check=ok`.
- Local database migration evidence:
  - Migration `028_note_categories.js` applied to `data/crm.db`.
  - Schema changed `27 -> 28`.
  - Post-migration `integrity_check=ok`.
  - All recorded table total/active/archived counts unchanged except `schema_versions`.
  - `notes` table had no rows to backfill, so note category grouping is empty.

## Notes

- The first backup command used relative paths under `npm --prefix server` and correctly failed because it resolved `data` under `server`. The successful command used absolute paths.
- No production deployment, push, tag, or production migration was executed.
- Database and backup files remain outside Git.

## Review Fixes

- Strengthened `assertCanonicalAndLegacyMemoryArchiveParity`.
  - It now reads both archived records back through canonical `/api/memories?includeArchived=true`.
  - It verifies durable soft archive state: `isArchived=true`, `reviewStatus=archived`, non-empty `reviewedAt`, and expected archive notes.
  - It verifies the legacy archive response reports `deleted: 0`.
  - It still verifies neither archived record appears in active legacy `/api/ai/memory-pool`.
- Tightened `backup-database.js` CLI validation so missing flags show usage before `path.resolve`.
- Added an executable temp-SQLite backup test that verifies destination DB and JSON manifest contents.

## Review Fix Verification

- `npm.cmd run test:backend -- server/tests/acceptance-scripts.test.js`
  - Exit code: `0`
  - Result: backend suite reported `68` tests, `68` pass, `0` fail.
- `npm.cmd --prefix server run smoke:goal-closure`
  - Exit code: `0`
  - Result: schemaVersion `28`; all nine named checkpoints `PASS`; `integrity_check=ok`.
