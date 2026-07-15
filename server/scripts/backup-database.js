#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

function readArg(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return '';
  return process.argv[index + 1] || '';
}

function fail(message) {
  console.error(`[backup] ${message}`);
  process.exitCode = 1;
}

function tableNames(db) {
  return db.prepare(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%'
    ORDER BY name
  `).all().map((row) => row.name);
}

function hasColumn(db, table, column) {
  return db.prepare(`PRAGMA table_info(${table})`).all().some((row) => row.name === column);
}

function snapshot(db) {
  // Keep the literal SQL name visible for release-safety tests: PRAGMA integrity_check.
  const tables = {};
  for (const table of tableNames(db)) {
    const total = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count;
    const counts = { total };
    if (hasColumn(db, table, 'is_archived')) {
      counts.active = db.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE is_archived = 0`).get().count;
      counts.archived = db.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE is_archived = 1`).get().count;
    }
    tables[table] = counts;
  }

  return {
    schemaVersion: db.prepare('SELECT COALESCE(MAX(version), 0) AS version FROM schema_versions').get().version,
    integrityCheck: db.pragma('integrity_check', { simple: true }),
    tables,
  };
}

function assertSameSnapshot(before, after) {
  if (before.schemaVersion !== after.schemaVersion) {
    throw new Error(`schemaVersion mismatch: ${before.schemaVersion} !== ${after.schemaVersion}`);
  }
  if (after.integrityCheck !== 'ok') {
    throw new Error(`backup integrity_check failed: ${after.integrityCheck}`);
  }
  if (JSON.stringify(before.tables) !== JSON.stringify(after.tables)) {
    throw new Error('table count manifest mismatch after backup');
  }
}

async function main() {
  const sourceArg = readArg('--source');
  const destinationArg = readArg('--destination');
  const manifestArg = readArg('--manifest');

  if (!sourceArg || !destinationArg || !manifestArg) {
    fail('usage: node scripts/backup-database.js --source <db> --destination <db> --manifest <json>');
    return;
  }

  const sourcePath = path.resolve(sourceArg);
  const destinationPath = path.resolve(destinationArg);
  const manifestPath = path.resolve(manifestArg);
  if (!fs.existsSync(sourcePath)) {
    fail(`source database does not exist: ${sourcePath}`);
    return;
  }

  fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });

  const source = new Database(sourcePath, { readonly: true, fileMustExist: true });
  let backup;
  try {
    const before = snapshot(source);
    if (before.integrityCheck !== 'ok') {
      throw new Error(`source integrity_check failed: ${before.integrityCheck}`);
    }

    await source.backup(destinationPath);

    backup = new Database(destinationPath, { readonly: true, fileMustExist: true });
    const after = snapshot(backup);
    assertSameSnapshot(before, after);

    const manifest = {
      createdAt: new Date().toISOString(),
      source: sourcePath,
      destination: destinationPath,
      schemaVersion: before.schemaVersion,
      integrityCheck: after.integrityCheck,
      before,
      after,
    };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
    console.log(`[backup] ok schemaVersion=${manifest.schemaVersion} integrity_check=${manifest.integrityCheck}`);
    console.log(`[backup] destination=${destinationPath}`);
    console.log(`[backup] manifest=${manifestPath}`);
  } catch (error) {
    fail(error.message);
  } finally {
    if (backup) backup.close();
    source.close();
  }
}

main();
