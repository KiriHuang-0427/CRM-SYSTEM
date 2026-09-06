# CRM Major Refactor Progress

## Status

- Branch: `codex/crm-major-refactor`
- Local release candidate: `V26.07.04`
- Database schema: `28`
- Implementation phases 0-7: completed locally
- Production deployment: not authorized and not executed
- Authoritative evidence: `docs/harness/01-07`

## Completed Scope

- P0 safety: CORS allowlist, backend write-token guard, masked AI key state, safe deployment/import boundaries, soft-archive semantics.
- Frontend: TanStack Query integration and feature extraction from the original monolithic application shell.
- Customer battle room: structured battle notes, preserved quick notes/history, editable AI draft/confirm boundary, and customer-follow-up todo generation.
- Opportunities: canonical `opportunities` table and API, independent detail panel, activity timeline, todo association, legacy pipeline compatibility bridge.
- Daily execution: three todo categories, customer-optional quick notes, later customer association, and source-aware memory logging.
- Weekly review: four-source context, AI preview/confirm, idempotent long-term memory writes.
- AI hub and memory audit: health queues, correction chain, source evidence, context filtering, canonical memory service.
- Release preparation: version/document synchronization, backup/rollback guards, local smoke and browser acceptance.

## Final Verification

- `npm.cmd run test`: frontend 8 files / 35 tests, backend 68/68.
- `npm.cmd run build`: passed; main bundle size warning remains non-blocking.
- `npm.cmd run lint`: passed.
- `git diff --check`: passed; only line-ending notices.
- `npm.cmd --prefix server run smoke:goal-closure`: schema 28, nine checkpoints passed, `integrity_check=ok`.
- Isolated HTTP smoke scripts and goal-closure smoke: `V26.07.04`, schema 28, all passed.
- Browser point-check: customer, opportunity, weekly, AI hub, memory audit, and quick-note flows open; `390x844` mobile customer/opportunity views have no horizontal overflow; V26.07.03 read-only closure confirmed the unlinked-note default and battle-note todo action without writing real data.
- Main database: `integrity_check=ok`; customers 30, todos 22, opportunities 24, weekly focuses 42, memories 194; `验收测试-` sandbox residue is 0.
- Canonical memory boundary: `/api/memories`; legacy AI memory routes delegate to `memoryService`.

## Data And Rollback

- Pre-schema-26 backup: `data/backups/crm-pre-schema26-20260715-080712.db`.
- Pre-test-artifact-cleanup backup: `data/backups/crm-pre-test-artifact-cleanup-20260715-171438.db`.
- Pre-schema-27 backup: `data/backups/crm-pre-v26.07.03-schema27-20260715-174257.db` (schema 26, `integrity_check=ok`).
- Pre-V26.07.04 sandbox-cleanup backup: `data/backups/crm-pre-v26.07.04-sandbox-cleanup-20260716-030023.db` with matching manifest, schema 28, `integrity_check=ok`.
- An accidental local acceptance action on a real opportunity was traced and cleaned exactly; business state, timestamp, counts, and integrity were restored.
- `data/` remains Git-ignored and must not be staged.

## Remaining Decisions

1. Choose branch integration: local merge, push/PR, or keep the branch.
2. Production deployment requires explicit user authorization at action time.
3. After production release, run online read-only smoke and begin the one-week trial defined in `docs/harness/03_acceptance-criteria.md`.

## Boundaries

- Do not stage or restore user-owned `.cursor/**` deletions or old HTML deletions.
- Do not deploy, migrate, or write to production without explicit authorization.
- Do not use real customer or opportunity records for acceptance writes; use isolated databases or clearly marked sandbox data.

Task 1: complete (commits f92f7fd..6633856, review approved; minor: battle-note risk optional source should append sourceErrors if it fails).
Task 2: complete (commits 6633856..ab33b60, review approved).
Task 3: complete (commits ab33b60..d793f05, review approved).
Task 4: complete (commits d793f05..3ef0f63, review approved).
Task 5: complete (commits 3ef0f63..06167cb, review approved).
Task 6: complete (commits 06167cb..2422c9a, review approved).
Task 7: complete (commits 2422c9a..f8321b0, review approved; minors: feedback band mobile grid may overflow, audit fetch failure lacks focused regression for preserving audit actions).
Task 8: complete (commits f8321b0..f756e84, review approved; minors: Task 7 ledger was included in Task 8 commit, frontend admin-token scan could be broadened later).
Task 9: complete (commits 0ceb8fb..26ad9ac, review approved).
Task 10: complete (V26.07.04 local release candidate closeout; code-review subagent blocked by stale agent concurrency limit, so local read-only review found and fixed the schema/version documentation inconsistency and migration 028 filename mismatch; final verification passed).
