const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const Database = require('better-sqlite3');

const scriptsDirectory = path.join(__dirname, '..', 'scripts');
const smokeScripts = [
  'acceptance-opportunity-smoke.ps1',
  'acceptance-phase5-smoke.ps1',
  'acceptance-phase6-memory-smoke.ps1',
];

for (const scriptName of smokeScripts) {
  test(`${scriptName} isolates its server, database, port, and cleanup`, () => {
    const source = fs.readFileSync(path.join(scriptsDirectory, scriptName), 'utf8');

    assert.match(source, /\[System\.IO\.Path\]::GetTempPath\(\)/);
    assert.match(source, /\[guid\]::NewGuid\(\)/i);
    assert.match(source, /\[System\.Net\.Sockets\.TcpListener\]/);
    assert.match(source, /\[System\.Net\.IPAddress\]::Loopback/);
    assert.match(source, /LocalEndpoint\)\.Port/);
    assert.match(source, /\$baseUri\s*=\s*"http:\/\/127\.0\.0\.1:\$port"/);
    assert.doesNotMatch(source, /127\.0\.0\.1:3001/);

    assert.match(source, /EnvironmentVariables\['PORT'\]\s*=\s*\[string\]\s*\$port/);
    assert.match(source, /EnvironmentVariables\['DB_PATH'\]\s*=\s*\$dbPath/);
    assert.match(source, /function Wait-CrmServer/);
    assert.match(source, /\$serverProcess\.HasExited/);
    assert.match(source, /Get-NetTCPConnection/);
    assert.match(source, /OwningProcess\s*-eq\s*\$serverProcess\.Id/);
    assert.match(source, /\$health\.Data\.schemaVersion/);
    assert.match(source, /schemaVersion\s+-ne\s+27/);
    assert.doesNotMatch(source, /schemaVersion\s*=\s*(24|26)/);

    assert.match(source, /function Remove-VerifiedTempDirectory/);
    assert.match(source, /Remove-Item\s+-LiteralPath\s+\$resolvedTempDirectory\s+-Recurse\s+-Force/);
    assert.doesNotMatch(source, /Remove-Item\s+[^\r\n]*\$env:TEMP/);
  });
}

test('goal closure smoke script is loopback-only, temporary, token-protected, and self-cleaning', () => {
  const source = fs.readFileSync(path.join(scriptsDirectory, 'acceptance-goal-closure-smoke.js'), 'utf8');

  assert.match(source, /fs\.mkdtempSync\(path\.join\(os\.tmpdir\(\), 'crm-goal-closure-'\)\)/);
  assert.match(source, /host:\s*'127\.0\.0\.1'/);
  assert.match(source, /DB_PATH/);
  assert.match(source, /ADMIN_TOKEN/);
  assert.match(source, /REQUIRE_ADMIN_TOKEN/);
  assert.match(source, /x-admin-token/);
  assert.match(source, /验收测试-/);
  assert.match(source, /fixtureAiServer/);
  assert.match(source, /schemaVersion !== 28/);
  assert.match(source, /PRAGMA integrity_check/);
  assert.match(source, /fs\.rmSync\(tempDir,\s*\{\s*recursive:\s*true,\s*force:\s*true\s*\}\)/);
  assert.doesNotMatch(source, /127\.0\.0\.1:3001/);
  assert.doesNotMatch(source, /0\.0\.0\.0/);
  assert.doesNotMatch(source, /crm\.db/);
  assert.doesNotMatch(source, /data[\\/]crm\.db/);
});

test('goal closure smoke executes against an isolated database and all checkpoints pass', () => {
  const result = spawnSync(process.execPath, [path.join(scriptsDirectory, 'acceptance-goal-closure-smoke.js')], {
    cwd: path.join(__dirname, '..'),
    encoding: 'utf8',
    timeout: 120000,
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /PASS createCustomerAndContact/);
  assert.match(result.stdout, /PASS assertCanonicalAndLegacyMemoryArchiveParity/);
  assert.match(result.stdout, /schemaVersion=28/);
  assert.match(result.stdout, /integrity_check=ok/);
});

test('backup script uses sqlite native backup and writes auditable manifest evidence', () => {
  const source = fs.readFileSync(path.join(scriptsDirectory, 'backup-database.js'), 'utf8');

  assert.match(source, /new Database\(sourcePath,\s*\{\s*readonly:\s*true,\s*fileMustExist:\s*true\s*\}\)/);
  assert.match(source, /await source\.backup\(destinationPath\)/);
  assert.match(source, /PRAGMA integrity_check/);
  assert.match(source, /schemaVersion/);
  assert.match(source, /active/);
  assert.match(source, /archived/);
  assert.match(source, /fs\.writeFileSync\(manifestPath/);
  assert.doesNotMatch(source, /copyFileSync/);
  assert.doesNotMatch(source, /Copy-Item/);
});

test('backup script creates a verified backup and manifest from a temporary sqlite database', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-backup-script-'));
  try {
    const sourcePath = path.join(tempDir, 'source.db');
    const destinationPath = path.join(tempDir, 'backup.db');
    const manifestPath = path.join(tempDir, 'manifest.json');
    const db = new Database(sourcePath);
    db.exec(`
      CREATE TABLE schema_versions (version INTEGER PRIMARY KEY, name TEXT);
      INSERT INTO schema_versions (version, name) VALUES (28, 'test');
      CREATE TABLE sample_records (id INTEGER PRIMARY KEY, name TEXT, is_archived INTEGER DEFAULT 0);
      INSERT INTO sample_records (name, is_archived) VALUES ('active', 0), ('archived', 1);
    `);
    db.close();

    const result = spawnSync(process.execPath, [
      path.join(scriptsDirectory, 'backup-database.js'),
      '--source', sourcePath,
      '--destination', destinationPath,
      '--manifest', manifestPath,
    ], {
      cwd: path.join(__dirname, '..'),
      encoding: 'utf8',
      timeout: 30000,
    });

    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.equal(fs.existsSync(destinationPath), true);
    assert.equal(fs.existsSync(manifestPath), true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(manifest.schemaVersion, 28);
    assert.equal(manifest.integrityCheck, 'ok');
    assert.deepEqual(manifest.before.tables.sample_records, { total: 2, active: 1, archived: 1 });
    assert.deepEqual(manifest.after.tables.sample_records, { total: 2, active: 1, archived: 1 });
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
