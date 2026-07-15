# Task 9: Reproducible Goal-Closure Smoke and Migration Evidence

## Files

- Create: `server/scripts/acceptance-goal-closure-smoke.js`
- Create: `server/scripts/backup-database.js`
- Modify: `server/package.json`
- Modify: `server/tests/acceptance-scripts.test.js`
- Modify if required by current contracts: focused tests using components touched by this task
- Do not add database or backup files to Git.

## Interfaces

- Produce: `npm --prefix server run smoke:goal-closure`.
- Produce: `npm --prefix server run backup -- --source <db> --destination <db> --manifest <json>`.
- Smoke must allocate a temporary directory, temporary `DB_PATH`, and temporary loopback port, then delete them in `finally`.
- Smoke writes must use `ADMIN_TOKEN`.
- Smoke business entities must use the `验收测试-` prefix and exist only in the temporary database.
- Backup must use SQLite native `Database#backup`, not filesystem copy.

## Required Smoke Checkpoints

- `createCustomerAndContact`
- `createAndFilterThreeNoteCategories`
- `createUnlinkedNoteThenLinkCustomer`
- `createAdvanceAndReviewOpportunity`
- `createBattleNotePreviewAndConfirmMemory`
- `assertBattleRoomSummaryTodosAndTimeline`
- `runThreeReflectionPhasesAndConfirmFullReport`
- `createAcceptedAndRejectedFeedbackAndAudit`
- `assertCanonicalAndLegacyMemoryArchiveParity`

## Verification

- `npm run test:backend -- server/tests/acceptance-scripts.test.js`
- `npm --prefix server run smoke:goal-closure`
- `npm run test`
- `npm run build`
- `npm run lint`
- Run local database backup against `data/crm.db` with a timestamped destination under `data/backups/`.
- Apply migration 028 to local `data/crm.db` only after isolated test/smoke is green.
- Verify schema changes `27 -> 28`, `integrity_check=ok`, and all pre-recorded table total/active/archived counts remain unchanged except `schema_versions`.

## Boundaries

- Do not deploy to production.
- Do not push, tag, merge, or run production migration.
- Do not stage database, manifest, or backup files.
- Do not read or rely on `.cursor`.
- README is not a fact source.
