# Task 2 Report: Independent Opportunity URL Page

## Status

Completed and committed.

## Commit

`ab33b60 feat: route opportunities to independent detail pages`

## Delivered Behavior

- Added `react-router-dom` as the only new dependency.
- Wrapped the application in `BrowserRouter` and replaced tab-owned page rendering with URL-owned `Routes`.
- Added canonical `TAB_PATHS` and `tabFromPath`, including `/opportunities/:id` resolving to the pipeline tab.
- Added `OpportunityDetailPage`, which reads `id` through `useParams`, owns loading and not-found states, and renders a full-page detail view with a `/opportunities` back link.
- Replaced pipeline card selection state and the opportunity portal with navigation to `/opportunities/:id` for active, lost, and won cards.
- Kept opportunity editing, stage updates, win/loss/restore/archive actions, follow-up creation, and activity creation in reusable embedded detail content.
- Added `invalidateOpportunityQueries` and verified mutation refreshes invalidate `['opportunity', id]`, `['opportunity', id, 'activities']`, and `['opportunities']`.

## TDD Evidence

1. RED: `npm.cmd run test:frontend -- src/routing/AppRoutes.test.tsx` failed because `src/routing/appRoutes.ts` did not yet exist.
2. GREEN: `npm.cmd run test:frontend -- src/routing/AppRoutes.test.tsx src/hooks/useCrmQueries.test.tsx` passed with 2 files and 7 tests.

## Verification

- Focused tests: 2 files, 7 tests passed.
- `npm.cmd run build`: passed.
- `npm.cmd run lint`: passed.
- `git diff --check` passed before staging.

## Concerns

- Vite continues to emit its existing non-blocking chunk-size warning during the successful production build.
- Pre-existing user-owned deletions and scratch/progress files were not staged, modified, or reverted.
