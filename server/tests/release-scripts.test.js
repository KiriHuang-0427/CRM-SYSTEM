const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..', '..');

function readScript(name) {
  return fs.readFileSync(path.join(root, name), 'utf8');
}

test('deployment script fails closed and configures production access boundaries', () => {
  const source = readScript('deploy_server.py');

  for (const variable of [
    'CRM_ALLOW_PRODUCTION_DEPLOY',
    'CRM_PUBLIC_HOST',
    'CRM_CERTBOT_EMAIL',
    'CRM_ADMIN_TOKEN',
    'CRM_BASIC_AUTH_USER',
    'CRM_BASIC_AUTH_HASH',
    'CRM_SSH_KNOWN_HOSTS',
  ]) {
    assert.match(source, new RegExp(variable));
  }

  assert.match(source, /auth_basic/);
  assert.match(source, /auth_basic_user_file/);
  assert.match(source, /chown root:www-data \{REMOTE_HTPASSWD\}/);
  assert.match(source, /chmod 640 \{REMOTE_HTPASSWD\}/);
  assert.match(source, /proxy_set_header X-Admin-Token/);
  assert.match(source, /EnvironmentFile=/);
  assert.match(source, /environment_line\('CORS_ORIGIN'/);
  assert.match(source, /environment_line\('REQUIRE_ADMIN_TOKEN', 'true'\)/);
  assert.match(source, /environment_line\('ADMIN_TOKEN'/);
  assert.match(source, /environment_line\('HOST', '127\.0\.0\.1'\)/);
  assert.match(source, /\.backup\(/);
  assert.match(source, /load_host_keys/);
  assert.match(source, /RejectPolicy/);
  assert.doesNotMatch(source, /AutoAddPolicy/);
  assert.doesNotMatch(source, /cp \{REMOTE_DATA\}\/crm\.db/);
  assert.doesNotMatch(source, /\| tail/);
  assert.doesNotMatch(source, /def deploy\(\):[\s\S]*?\n    import time/);
});

test('production import script requires authorization and a consistent SQLite backup', () => {
  const source = readScript('import_to_server.py');

  assert.match(source, /CRM_ALLOW_PRODUCTION_IMPORT/);
  assert.match(source, /CRM_SSH_KNOWN_HOSTS/);
  assert.match(source, /load_host_keys/);
  assert.match(source, /RejectPolicy/);
  assert.doesNotMatch(source, /AutoAddPolicy/);
  assert.match(source, /\.backup\(/);
  assert.match(source, /integrity_check/);
  assert.match(source, /def run_required/);
  assert.match(source, /json\.loads\(out1\)/);
  assert.match(source, /json\.loads\(out2\)/);
  assert.match(source, /first_counts\['memories'\]\s*!=\s*second_counts\['memories'\]/);
  assert.match(source, /raise RuntimeError\([^\n]*idempot/i);
  assert.doesNotMatch(source, /cp \{REMOTE_DATA\}\/crm\.db/);
  assert.doesNotMatch(source, /\| tail/);
});

test('production browser bundle cannot receive the server write token', () => {
  const apiSource = readScript(path.join('src', 'lib', 'api.ts'));
  const envExample = readScript('.env.example');

  assert.doesNotMatch(apiSource, /VITE_ADMIN_TOKEN/);
  assert.doesNotMatch(envExample, /VITE_ADMIN_TOKEN/);
});

test('the default test command runs frontend and backend gates', () => {
  const pkg = JSON.parse(readScript('package.json'));

  assert.match(pkg.scripts.test, /test:frontend/);
  assert.match(pkg.scripts.test, /test:backend/);
  assert.match(pkg.scripts['test:frontend'], /vitest run/);
  assert.match(pkg.scripts['test:backend'], /node --test server\/tests\/\*\.test\.js/);
});

test('local one-click deploy wrapper loads private env without printing secret values', () => {
  const source = readScript(path.join('scripts', 'deploy-local.ps1'));
  const gitignore = readScript('.gitignore');

  assert.match(source, /\.env\.deploy\.local/);
  assert.match(source, /C:\\Users\\tt\\.crm-deploy\.env/);
  assert.match(source, /CRM_ALLOW_PRODUCTION_DEPLOY/);
  assert.match(source, /CRM_SERVER_HOST/);
  assert.match(source, /CRM_ADMIN_TOKEN/);
  assert.match(source, /CRM_BASIC_AUTH_HASH/);
  assert.match(source, /deploy_server\.py/);
  assert.match(source, /npm\.cmd run test/);
  assert.match(source, /npm\.cmd run build/);
  assert.match(source, /npm\.cmd run lint/);
  assert.match(source, /py -3 -m py_compile/);
  assert.match(source, /Invoke-WebRequest/);
  assert.match(source, /ValidateOnly/);
  assert.match(source, /401/);
  assert.match(source, /V26\.07\.04/);
  assert.doesNotMatch(source, /Write-Host\s+\$value/);
  assert.doesNotMatch(source, /Write-Output\s+\$value/);
  assert.match(gitignore, /\.env\.deploy\.local/);
  assert.match(gitignore, /\.crm-deploy\.env/);
});
