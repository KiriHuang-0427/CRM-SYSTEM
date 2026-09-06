# Task 8: Full-App ADMIN_TOKEN And CORS Contract Tests

**Files:**
- Modify: `server/tests/security-boundaries.test.js` or add it if missing.
- Modify only if tests expose gaps: `server/config/index.js`, `server/middleware/writeProtection.js`, `server/index.js`, `src/lib/api.ts`.

**Interfaces:**
- Backend production/default protected mode must reject write methods without a valid `ADMIN_TOKEN`.
- Accepted token carriers:
  - `Authorization: Bearer <ADMIN_TOKEN>`
  - `x-admin-token: <ADMIN_TOKEN>`
- Safe read methods must remain allowed without a token.
- CORS in production must require explicit `CORS_ORIGIN` and reject disallowed origins.
- Browser frontend bundle must not expose or depend on `VITE_ADMIN_TOKEN`.

- [ ] **Step 1: Write focused security boundary tests**

Create tests that load isolated server modules with fresh env:

- `REQUIRE_ADMIN_TOKEN=true`, `ADMIN_TOKEN=验收测试-admin-token`.
- A read route such as `GET /api/health` succeeds without token.
- A write route such as `POST /api/todos` returns 401 without token.
- Same write route returns 401 with wrong token.
- Same write route passes middleware with valid bearer token or `x-admin-token` and reaches normal route validation.
- Production config throws if `CORS_ORIGIN` is missing.
- Production CORS accepts an allowed origin and rejects a disallowed origin.
- Frontend source/env examples do not contain `VITE_ADMIN_TOKEN`.

- [ ] **Step 2: Run tests and observe RED if any contract is missing**

Run:

```powershell
npm.cmd run test:backend -- server/tests/security-boundaries.test.js
```

- [ ] **Step 3: Implement the minimal missing security behavior**

If tests reveal a gap, fix only the smallest relevant module. Do not change production deployment scripts or expose any real token.

- [ ] **Step 4: Verify and commit security boundary task**

Run:

```powershell
npm.cmd run test:backend -- server/tests/security-boundaries.test.js
npm.cmd run build
npm.cmd run lint
```

Commit:

```powershell
git add server/tests/security-boundaries.test.js server/config/index.js server/middleware/writeProtection.js server/index.js src/lib/api.ts .superpowers/sdd/task-8-brief.md .superpowers/sdd/task-8-report.md
git commit -m "test: lock CRM security boundary contracts"
```

---
