# Task 5 Report

Status: DONE

Implemented exact battle-note memory previews and stale confirmation protection.

- Added a shared preview builder that derives domain and layer from configured memory types.
- Added a read-only preview route and required expected-version confirmation guard.
- Confirmation recomputes candidates inside its transaction and writes them through `memoryService.createMemory`.
- Preserved confirmed and rejected idempotency behavior.
- Added client preview types, untruncated candidate rendering, preview invalidation on AI draft edits, and 409 preview refresh.
- Added backend and frontend regression coverage.

Verification:

- `npm.cmd run test:backend -- server/tests/customer-battle-memory-preview.test.js server/tests/memory-api-compat.test.js`
- `npm.cmd run test:frontend -- src/features/customers/CustomerDetailModal.test.tsx`
- `npm.cmd run build`
- `npm.cmd run lint`

## Review Fix: Exact Candidate Version Binding

Status: DONE

- Changed battle-memory preview versions to SHA-256 hashes of the complete normalized candidate array returned by `buildCandidates`.
- The same candidate-derived version is recomputed inside the confirm transaction before any write, preserving the existing 409 stale guard and idempotency behavior.
- Added backend regressions proving that confirmation returns 409 without writing memories when:
  - a preview generated with `includeAiDraft=false` is confirmed with `includeAiDraft=true`; or
  - the customer name changes after preview, changing the memory title.
- The preview GET route remains read-only. No frontend changes were required.

Verification:

- `npm.cmd run test:backend -- server/tests/customer-battle-memory-preview.test.js server/tests/memory-api-compat.test.js` (53 passed)
- `npm.cmd run test:frontend -- src/features/customers/CustomerDetailModal.test.tsx` (4 passed)
- `npm.cmd run build` (passed; existing bundle-size advisory)
- `npm.cmd run lint` (passed)

## Review Fix 2: Required Note Version Inputs

Status: DONE

- Added backend regressions proving confirmation returns 409 without writing memories when `structured_summary` or `updated_at` changes after preview.
- Changed battle-memory preview versions to hash both the complete candidate array and the required note version inputs: raw content, structured summary, AI draft, and `updated_at`.
- Normalized the customer-name stale regression fixture to use `验收测试-` data.

Verification:

- `npm.cmd run test:backend -- server/tests/customer-battle-memory-preview.test.js server/tests/memory-api-compat.test.js` (54 passed)
- `npm.cmd run test:frontend -- src/features/customers/CustomerDetailModal.test.tsx` (4 passed)
- `npm.cmd run build` (passed; existing bundle-size advisory)
- `npm.cmd run lint` (passed)
