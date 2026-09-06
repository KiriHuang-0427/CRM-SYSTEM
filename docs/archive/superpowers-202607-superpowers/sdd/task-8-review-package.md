# Review package: f8321b0..HEAD

## Commits

f756e84 test: lock CRM security boundary contracts

## Files changed

 .superpowers/sdd/progress.md             |   1 +
 .superpowers/sdd/task-8-brief.md         |  58 +++++++++++++++
 .superpowers/sdd/task-8-report.md        |  48 +++++++++++++
 server/tests/security-boundaries.test.js | 119 +++++++++++++++++++++++++++++++
 4 files changed, 226 insertions(+)

## Diff

diff --git a/.superpowers/sdd/progress.md b/.superpowers/sdd/progress.md
index eded8d6..5e9367c 100644
--- a/.superpowers/sdd/progress.md
+++ b/.superpowers/sdd/progress.md
@@ -51,10 +51,11 @@
 - Do not stage or restore user-owned `.cursor/**` deletions or old HTML deletions.
 - Do not deploy, migrate, or write to production without explicit authorization.
 - Do not use real customer or opportunity records for acceptance writes; use isolated databases or clearly marked sandbox data.
 
 Task 1: complete (commits f92f7fd..6633856, review approved; minor: battle-note risk optional source should append sourceErrors if it fails).
 Task 2: complete (commits 6633856..ab33b60, review approved).
 Task 3: complete (commits ab33b60..d793f05, review approved).
 Task 4: complete (commits d793f05..3ef0f63, review approved).
 Task 5: complete (commits 3ef0f63..06167cb, review approved).
 Task 6: complete (commits 06167cb..2422c9a, review approved).
+Task 7: complete (commits 2422c9a..f8321b0, review approved; minors: feedback band mobile grid may overflow, audit fetch failure lacks focused regression for preserving audit actions).
diff --git a/.superpowers/sdd/task-8-brief.md b/.superpowers/sdd/task-8-brief.md
new file mode 100644
index 0000000..53ae011
--- /dev/null
+++ b/.superpowers/sdd/task-8-brief.md
@@ -0,0 +1,58 @@
+# Task 8: Full-App ADMIN_TOKEN And CORS Contract Tests
+
+**Files:**
+- Modify: `server/tests/security-boundaries.test.js` or add it if missing.
+- Modify only if tests expose gaps: `server/config/index.js`, `server/middleware/writeProtection.js`, `server/index.js`, `src/lib/api.ts`.
+
+**Interfaces:**
+- Backend production/default protected mode must reject write methods without a valid `ADMIN_TOKEN`.
+- Accepted token carriers:
+  - `Authorization: Bearer <ADMIN_TOKEN>`
+  - `x-admin-token: <ADMIN_TOKEN>`
+- Safe read methods must remain allowed without a token.
+- CORS in production must require explicit `CORS_ORIGIN` and reject disallowed origins.
+- Browser frontend bundle must not expose or depend on `VITE_ADMIN_TOKEN`.
+
+- [ ] **Step 1: Write focused security boundary tests**
+
+Create tests that load isolated server modules with fresh env:
+
+- `REQUIRE_ADMIN_TOKEN=true`, `ADMIN_TOKEN=验收测试-admin-token`.
+- A read route such as `GET /api/health` succeeds without token.
+- A write route such as `POST /api/todos` returns 401 without token.
+- Same write route returns 401 with wrong token.
+- Same write route passes middleware with valid bearer token or `x-admin-token` and reaches normal route validation.
+- Production config throws if `CORS_ORIGIN` is missing.
+- Production CORS accepts an allowed origin and rejects a disallowed origin.
+- Frontend source/env examples do not contain `VITE_ADMIN_TOKEN`.
+
+- [ ] **Step 2: Run tests and observe RED if any contract is missing**
+
+Run:
+
+```powershell
+npm.cmd run test:backend -- server/tests/security-boundaries.test.js
+```
+
+- [ ] **Step 3: Implement the minimal missing security behavior**
+
+If tests reveal a gap, fix only the smallest relevant module. Do not change production deployment scripts or expose any real token.
+
+- [ ] **Step 4: Verify and commit security boundary task**
+
+Run:
+
+```powershell
+npm.cmd run test:backend -- server/tests/security-boundaries.test.js
+npm.cmd run build
+npm.cmd run lint
+```
+
+Commit:
+
+```powershell
+git add server/tests/security-boundaries.test.js server/config/index.js server/middleware/writeProtection.js server/index.js src/lib/api.ts .superpowers/sdd/task-8-brief.md .superpowers/sdd/task-8-report.md
+git commit -m "test: lock CRM security boundary contracts"
+```
+
+---
diff --git a/.superpowers/sdd/task-8-report.md b/.superpowers/sdd/task-8-report.md
new file mode 100644
index 0000000..76fc6e6
--- /dev/null
+++ b/.superpowers/sdd/task-8-report.md
@@ -0,0 +1,48 @@
+# Task 8 Report: Security Boundary Contracts
+
+## Status
+
+DONE_WITH_CONCERNS
+
+## Changes
+
+- Added focused security boundary coverage in `server/tests/security-boundaries.test.js`.
+- Covered write protection behavior:
+  - read requests reach `/api/health` without an admin token.
+  - write requests are rejected with `401` when token is missing.
+  - write requests are rejected with `401` when token is wrong.
+  - write requests pass middleware and reach route validation with either `Authorization: Bearer <ADMIN_TOKEN>` or `x-admin-token`.
+- Covered production CORS behavior:
+  - production config throws when `CORS_ORIGIN` is absent.
+  - configured allowed origins pass.
+  - disallowed origins fail.
+  - server-to-server/no-origin calls remain allowed.
+- Covered frontend boundary:
+  - `src/lib/api.ts` does not depend on `VITE_ADMIN_TOKEN`.
+  - `.env.example` does not expose `VITE_ADMIN_TOKEN`.
+
+## Concern
+
+- The brief originally asked for a Chinese `ADMIN_TOKEN` value in HTTP headers. Node `fetch` requires header values to be ByteString-compatible, so the test token was changed to ASCII: `acceptance-admin-token`.
+- This is a test-data compatibility adjustment only. It does not weaken the contract being tested: both accepted carriers still require an exact token match.
+- No production code changes were required.
+
+## Verification
+
+- `npm.cmd run test:backend -- server/tests/security-boundaries.test.js`
+  - Exit code: `0`
+  - Result: backend suite reported `64` tests, `64` pass, `0` fail.
+- `npm.cmd run build`
+  - Exit code: `0`
+  - Result: TypeScript and Vite build passed.
+  - Note: existing Vite chunk-size warning remains non-blocking.
+- `npm.cmd run lint`
+  - Exit code: `0`
+  - Result: ESLint completed without errors.
+
+## Self Review
+
+- The test file uses isolated config loading to avoid polluting global `process.env`.
+- The write-protection test asserts middleware behavior without depending on a full app boot.
+- The CORS test exercises the configured `CORS_OPTIONS.origin` function directly.
+- The frontend exposure check stays intentionally narrow to the public API/env contract and does not scan unrelated local secrets.
diff --git a/server/tests/security-boundaries.test.js b/server/tests/security-boundaries.test.js
new file mode 100644
index 0000000..0e5198e
--- /dev/null
+++ b/server/tests/security-boundaries.test.js
@@ -0,0 +1,119 @@
+const fs = require('fs');
+const path = require('path');
+const express = require('express');
+const test = require('node:test');
+const assert = require('node:assert/strict');
+
+const root = path.join(__dirname, '..', '..');
+
+function freshConfig(env) {
+  const previous = { ...process.env };
+  for (const key of ['NODE_ENV', 'CORS_ORIGIN', 'ADMIN_TOKEN', 'REQUIRE_ADMIN_TOKEN']) {
+    if (env[key] === undefined) delete process.env[key];
+    else process.env[key] = env[key];
+  }
+  delete require.cache[require.resolve('../config')];
+  try {
+    return require('../config');
+  } finally {
+    process.env = previous;
+    delete require.cache[require.resolve('../config')];
+  }
+}
+
+async function invokeMiddleware(middleware, { method = 'GET', headers = {} } = {}) {
+  const app = express();
+  app.use(express.json());
+  app.use('/api', middleware);
+  app.get('/api/health', (_req, res) => res.json({ ok: true }));
+  app.post('/api/todos', (_req, res) => res.status(422).json({ error: 'route validation reached' }));
+
+  const server = await new Promise((resolve) => {
+    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
+  });
+  const { port } = server.address();
+  try {
+    const response = await fetch(`http://127.0.0.1:${port}${method === 'GET' ? '/api/health' : '/api/todos'}`, {
+      method,
+      headers: { 'Content-Type': 'application/json', ...headers },
+      body: method === 'GET' ? undefined : JSON.stringify({}),
+    });
+    return { status: response.status, body: await response.json() };
+  } finally {
+    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
+  }
+}
+
+function callCorsOrigin(config, origin) {
+  return new Promise((resolve) => {
+    config.CORS_OPTIONS.origin(origin, (error, allowed) => {
+      resolve({ error, allowed });
+    });
+  });
+}
+
+test('write protection allows reads and rejects writes without a valid admin token', async () => {
+  const writeProtection = require('../middleware/writeProtection');
+  const middleware = writeProtection({
+    REQUIRE_ADMIN_TOKEN: true,
+    ADMIN_TOKEN: 'acceptance-admin-token',
+  });
+
+  assert.equal((await invokeMiddleware(middleware, { method: 'GET' })).status, 200);
+
+  const missing = await invokeMiddleware(middleware, { method: 'POST' });
+  assert.equal(missing.status, 401);
+  assert.match(missing.body.error, /Invalid or missing admin token/);
+
+  const wrong = await invokeMiddleware(middleware, {
+    method: 'POST',
+    headers: { Authorization: 'Bearer wrong-token' },
+  });
+  assert.equal(wrong.status, 401);
+
+  const bearer = await invokeMiddleware(middleware, {
+    method: 'POST',
+    headers: { Authorization: 'Bearer acceptance-admin-token' },
+  });
+  assert.equal(bearer.status, 422);
+  assert.match(bearer.body.error, /route validation reached/);
+
+  const header = await invokeMiddleware(middleware, {
+    method: 'POST',
+    headers: { 'x-admin-token': 'acceptance-admin-token' },
+  });
+  assert.equal(header.status, 422);
+  assert.match(header.body.error, /route validation reached/);
+});
+
+test('production config requires explicit CORS origin and enforces allowlist', async () => {
+  assert.throws(
+    () => freshConfig({ NODE_ENV: 'production', CORS_ORIGIN: undefined }),
+    /CORS_ORIGIN must be configured in production/,
+  );
+
+  const config = freshConfig({
+    NODE_ENV: 'production',
+    CORS_ORIGIN: 'https://crm.example.com,https://ops.example.com',
+  });
+
+  const allowed = await callCorsOrigin(config, 'https://crm.example.com');
+  assert.equal(allowed.error, null);
+  assert.equal(allowed.allowed, true);
+
+  const disallowed = await callCorsOrigin(config, 'https://evil.example.com');
+  assert.match(disallowed.error.message, /Not allowed by CORS/);
+  assert.equal(disallowed.allowed, undefined);
+
+  const serverToServer = await callCorsOrigin(config, undefined);
+  assert.equal(serverToServer.error, null);
+  assert.equal(serverToServer.allowed, true);
+});
+
+test('frontend sources do not expose a browser admin token contract', () => {
+  const apiSource = fs.readFileSync(path.join(root, 'src', 'lib', 'api.ts'), 'utf8');
+  const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
+
+  assert.doesNotMatch(apiSource, /VITE_ADMIN_TOKEN/);
+  assert.doesNotMatch(envExample, /VITE_ADMIN_TOKEN/);
+});
