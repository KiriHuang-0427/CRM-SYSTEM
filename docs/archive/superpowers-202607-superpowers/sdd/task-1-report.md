# Task 1 Report: Battle Overview Dashboard

## Status

DONE

## Scope Delivered

- Added `GET /api/dashboard/battle-overview` as a read-only route without AI-memory writes or admin-token requirements.
- Added deterministic `getBattleOverview()` aggregation for KPI values, ranked battle queue, action fallback, analytics, and optional-source errors.
- Refactored the dashboard into battle-first order: KPI strip, today battle queue, action fallback, then detailed analytics.
- Preserved todo create, edit, complete, and delete operations in the action fallback.
- Added typed frontend API contracts and a React Query battle-overview hook.

## Queue Rules

The backend ranks and deduplicates customer actions in this order:

1. Overdue customer follow-up todos.
2. Today customer follow-up todos.
3. Customer risk field or the latest battle-note risk signal.
4. Customers not visited for more than 30 days.
5. Active opportunities with a next action or an expected close date within 14 days.
6. High-priority customers only when an existing `customers.priority` column is present.

The queue is capped at 8 items and the action fallback at 12. Core customer and todo query failures are allowed to propagate as HTTP 500 errors. Notes, opportunities, and analytics failures are retained in `sourceErrors` while usable queue and fallback data continue to render.

## TDD Evidence

RED:

- `npm.cmd run test:backend -- server/tests/battle-overview.test.js` failed because `server/services/battleOverviewService.js` did not exist.
- `npm.cmd run test:frontend -- src/features/dashboard/DashboardPage.test.tsx` failed because the old dashboard did not render the battle overview heading, queue, or fallback.

GREEN:

- The backend ranking test now seeds an isolated database, verifies the required queue order, fallback records, KPI counts, AI-disabled deterministic output, and route response.
- A separate RED/GREEN assertion verifies that `7,500K` current-year revenue produces the existing `50%` fiscal-year progress against the `15,000K` target.
- The frontend test now verifies battle-first content, customer navigation, partial analytics warning behavior, and action fallback visibility when the queue is empty.

## Verification

All commands exited 0:

- `npm.cmd run test:backend -- server/tests/battle-overview.test.js` (46 backend tests passed; the script's glob runs the full backend suite).
- `npm.cmd run test:frontend -- src/features/dashboard/DashboardPage.test.tsx` (3 tests passed).
- `npm.cmd run test:frontend -- src/features/dashboard/DashboardPage.test.tsx src/features/query-errors.test.tsx` (5 tests passed).
- `npm.cmd run build`.
- `npm.cmd run lint`.
- `git diff --check`.

## Runtime

The Vite application is available at `http://127.0.0.1:5173` through the existing local development server.

## Notes

- The production build emits the pre-existing advisory that the main JavaScript chunk exceeds 500 kB after minification; this does not affect the build exit status.
- Unrelated `.cursor/**` and `V26.06.*.html` deletions remain untouched and unstaged.

## Review Fix: Action Fallback Deadline Coverage

- Fixed `getBattleOverview()` so active `internal` and `personal_review` todos always appear in `actionFallback`, including todos with no deadline and future deadlines.
- `overdue` is now true only when a todo has a deadline that is before today. Customer follow-up todo rules for `battleQueue` remain unchanged.
- Added a TDD regression test covering undated internal, future personal-review, and overdue internal action todos. The test failed RED before the predicate was changed, then passed GREEN after the narrow service fix.

### Review Fix Verification

- `npm.cmd run test:backend -- server/tests/battle-overview.test.js`: PASS (47 backend tests, 0 failures).
- `npm.cmd run lint`: PASS.
- `git diff --check`: PASS.
- Frontend files were not changed because the defect was entirely in the server response eligibility predicate.
