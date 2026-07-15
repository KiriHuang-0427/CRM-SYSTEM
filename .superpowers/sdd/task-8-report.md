# Task 8 Report: Security Boundary Contracts

## Status

DONE_WITH_CONCERNS

## Changes

- Added focused security boundary coverage in `server/tests/security-boundaries.test.js`.
- Covered write protection behavior:
  - read requests reach `/api/health` without an admin token.
  - write requests are rejected with `401` when token is missing.
  - write requests are rejected with `401` when token is wrong.
  - write requests pass middleware and reach route validation with either `Authorization: Bearer <ADMIN_TOKEN>` or `x-admin-token`.
- Covered production CORS behavior:
  - production config throws when `CORS_ORIGIN` is absent.
  - configured allowed origins pass.
  - disallowed origins fail.
  - server-to-server/no-origin calls remain allowed.
- Covered frontend boundary:
  - `src/lib/api.ts` does not depend on `VITE_ADMIN_TOKEN`.
  - `.env.example` does not expose `VITE_ADMIN_TOKEN`.

## Concern

- The brief originally asked for a Chinese `ADMIN_TOKEN` value in HTTP headers. Node `fetch` requires header values to be ByteString-compatible, so the test token was changed to ASCII: `acceptance-admin-token`.
- This is a test-data compatibility adjustment only. It does not weaken the contract being tested: both accepted carriers still require an exact token match.
- No production code changes were required.

## Verification

- `npm.cmd run test:backend -- server/tests/security-boundaries.test.js`
  - Exit code: `0`
  - Result: backend suite reported `64` tests, `64` pass, `0` fail.
- `npm.cmd run build`
  - Exit code: `0`
  - Result: TypeScript and Vite build passed.
  - Note: existing Vite chunk-size warning remains non-blocking.
- `npm.cmd run lint`
  - Exit code: `0`
  - Result: ESLint completed without errors.

## Self Review

- The test file uses isolated config loading to avoid polluting global `process.env`.
- The write-protection test asserts middleware behavior without depending on a full app boot.
- The CORS test exercises the configured `CORS_OPTIONS.origin` function directly.
- The frontend exposure check stays intentionally narrow to the public API/env contract and does not scan unrelated local secrets.
