const { spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..', '..');

function readHost(env) {
  const result = spawnSync(
    process.execPath,
    ['-e', "process.stdout.write(require('./server/config').HOST)"],
    { cwd: root, env: { ...process.env, ...env }, encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test('production backend binds to loopback unless HOST is explicitly overridden', () => {
  assert.equal(readHost({
    NODE_ENV: 'production',
    CORS_ORIGIN: 'https://crm.example.com',
    HOST: '',
  }), '127.0.0.1');
});

test('development backend retains the local network bind default', () => {
  assert.equal(readHost({ NODE_ENV: 'development', HOST: '' }), '0.0.0.0');
});
