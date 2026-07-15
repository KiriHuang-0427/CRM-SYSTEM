const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');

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
