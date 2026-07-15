const fs = require('fs');
const path = require('path');
const express = require('express');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..', '..');

function freshConfig(env) {
  const previous = { ...process.env };
  for (const key of ['NODE_ENV', 'CORS_ORIGIN', 'ADMIN_TOKEN', 'REQUIRE_ADMIN_TOKEN']) {
    if (env[key] === undefined) delete process.env[key];
    else process.env[key] = env[key];
  }
  delete require.cache[require.resolve('../config')];
  try {
    return require('../config');
  } finally {
    process.env = previous;
    delete require.cache[require.resolve('../config')];
  }
}

async function invokeMiddleware(middleware, { method = 'GET', headers = {} } = {}) {
  const app = express();
  app.use(express.json());
  app.use('/api', middleware);
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.post('/api/todos', (_req, res) => res.status(422).json({ error: 'route validation reached' }));

  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  try {
    const response = await fetch(`http://127.0.0.1:${port}${method === 'GET' ? '/api/health' : '/api/todos'}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: method === 'GET' ? undefined : JSON.stringify({}),
    });
    return { status: response.status, body: await response.json() };
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

function callCorsOrigin(config, origin) {
  return new Promise((resolve) => {
    config.CORS_OPTIONS.origin(origin, (error, allowed) => {
      resolve({ error, allowed });
    });
  });
}

test('write protection allows reads and rejects writes without a valid admin token', async () => {
  const writeProtection = require('../middleware/writeProtection');
  const middleware = writeProtection({
    REQUIRE_ADMIN_TOKEN: true,
    ADMIN_TOKEN: 'acceptance-admin-token',
  });

  assert.equal((await invokeMiddleware(middleware, { method: 'GET' })).status, 200);

  const missing = await invokeMiddleware(middleware, { method: 'POST' });
  assert.equal(missing.status, 401);
  assert.match(missing.body.error, /Invalid or missing admin token/);

  const wrong = await invokeMiddleware(middleware, {
    method: 'POST',
    headers: { Authorization: 'Bearer wrong-token' },
  });
  assert.equal(wrong.status, 401);

  const bearer = await invokeMiddleware(middleware, {
    method: 'POST',
    headers: { Authorization: 'Bearer acceptance-admin-token' },
  });
  assert.equal(bearer.status, 422);
  assert.match(bearer.body.error, /route validation reached/);

  const header = await invokeMiddleware(middleware, {
    method: 'POST',
    headers: { 'x-admin-token': 'acceptance-admin-token' },
  });
  assert.equal(header.status, 422);
  assert.match(header.body.error, /route validation reached/);
});

test('production config requires explicit CORS origin and enforces allowlist', async () => {
  assert.throws(
    () => freshConfig({ NODE_ENV: 'production', CORS_ORIGIN: undefined }),
    /CORS_ORIGIN must be configured in production/,
  );

  const config = freshConfig({
    NODE_ENV: 'production',
    CORS_ORIGIN: 'https://crm.example.com,https://ops.example.com',
  });

  const allowed = await callCorsOrigin(config, 'https://crm.example.com');
  assert.equal(allowed.error, null);
  assert.equal(allowed.allowed, true);

  const disallowed = await callCorsOrigin(config, 'https://evil.example.com');
  assert.match(disallowed.error.message, /Not allowed by CORS/);
  assert.equal(disallowed.allowed, undefined);

  const serverToServer = await callCorsOrigin(config, undefined);
  assert.equal(serverToServer.error, null);
  assert.equal(serverToServer.allowed, true);
});

test('frontend sources do not expose a browser admin token contract', () => {
  const apiSource = fs.readFileSync(path.join(root, 'src', 'lib', 'api.ts'), 'utf8');
  const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf8');

  assert.doesNotMatch(apiSource, /VITE_ADMIN_TOKEN/);
  assert.doesNotMatch(envExample, /VITE_ADMIN_TOKEN/);
});
