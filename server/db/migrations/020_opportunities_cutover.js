// V26.07.15: opportunities canonical model and pipeline cutover
module.exports = {
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS opportunities (
        id INTEGER PRIMARY KEY,
        customer_id TEXT NOT NULL,
        name TEXT NOT NULL,
        stage TEXT DEFAULT '',
        amount TEXT DEFAULT '',
        pipe_stage INTEGER DEFAULT 1,
        note TEXT DEFAULT '',
        lost INTEGER DEFAULT 0,
        lost_reason TEXT DEFAULT '',
        lost_at TEXT DEFAULT '',
        won INTEGER DEFAULT 0,
        won_at TEXT DEFAULT '',
        expected_close_date TEXT DEFAULT '',
        status_description TEXT DEFAULT '',
        is_archived INTEGER DEFAULT 0,
        archived_at TEXT DEFAULT '',
        archive_reason TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_opportunities_customer_id
        ON opportunities(customer_id);
      CREATE INDEX IF NOT EXISTS idx_opportunities_active
        ON opportunities(customer_id, is_archived, lost, won, pipe_stage);
      CREATE INDEX IF NOT EXISTS idx_opportunities_stage
        ON opportunities(pipe_stage, is_archived);

      CREATE TABLE IF NOT EXISTS opportunity_activities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        opportunity_id INTEGER NOT NULL,
        customer_id TEXT NOT NULL,
        activity_type TEXT NOT NULL,
        detail TEXT DEFAULT '',
        metadata_json TEXT DEFAULT '{}',
        created_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_opportunity_activities_opportunity_id
        ON opportunity_activities(opportunity_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_opportunity_activities_customer_id
        ON opportunity_activities(customer_id, created_at DESC);
    `);

    const hasPipelineStages = db.prepare(`
      SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'pipeline_stages'
    `).get();

    if (!hasPipelineStages) {
      console.log('[DB] Opportunities cutover ready (no pipeline_stages table found)');
      return;
    }

    const legacyRows = db.prepare(`
      SELECT
        id, customer_id, name, stage, amount, pipe_stage, note,
        lost, lost_reason, lost_at, won, won_at,
        expected_close_date, status_description,
        is_archived, archived_at, archive_reason,
        created_at, updated_at
      FROM pipeline_stages
      ORDER BY id ASC
    `).all();

    const canonicalCount = db.prepare('SELECT COUNT(*) AS count FROM opportunities').get().count;
    if (legacyRows.length > 0 && canonicalCount > 0) {
      throw new Error(
        `Opportunities cutover conflict: canonical opportunities table is not empty (${canonicalCount} row(s))`
      );
    }

    const insertOpportunity = db.prepare(`
      INSERT INTO opportunities (
        id, customer_id, name, stage, amount, pipe_stage, note,
        lost, lost_reason, lost_at, won, won_at,
        expected_close_date, status_description,
        is_archived, archived_at, archive_reason,
        created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const hasActivities = db.prepare(`
      SELECT 1
      FROM opportunity_activities
      WHERE opportunity_id = ? AND activity_type = 'migrated'
      LIMIT 1
    `);

    const insertActivity = db.prepare(`
      INSERT INTO opportunity_activities (
        opportunity_id, customer_id, activity_type, detail, metadata_json, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const migratedColumns = [
      'id', 'customer_id', 'name', 'stage', 'amount', 'pipe_stage', 'note',
      'lost', 'lost_reason', 'lost_at', 'won', 'won_at',
      'expected_close_date', 'status_description',
      'is_archived', 'archived_at', 'archive_reason',
      'created_at', 'updated_at',
    ];
    const expectedRows = [];

    for (const row of legacyRows) {
      const expected = {
        id: row.id,
        customer_id: row.customer_id,
        name: row.name,
        stage: row.stage || '',
        amount: row.amount || '',
        pipe_stage: row.pipe_stage || 1,
        note: row.note || '',
        lost: row.lost || 0,
        lost_reason: row.lost_reason || '',
        lost_at: row.lost_at || '',
        won: row.won || 0,
        won_at: row.won_at || '',
        expected_close_date: row.expected_close_date || '',
        status_description: row.status_description || '',
        is_archived: row.is_archived || 0,
        archived_at: row.archived_at || '',
        archive_reason: row.archive_reason || '',
        created_at: row.created_at || '',
        updated_at: row.updated_at || '',
      };
      expectedRows.push(expected);
      insertOpportunity.run(
        ...migratedColumns.map((column) => expected[column])
      );

      if (!hasActivities.get(row.id)) {
        insertActivity.run(
          row.id,
          row.customer_id,
          'migrated',
          'Migrated from pipeline_stages during opportunities backend cutover',
          JSON.stringify({
            sourceTable: 'pipeline_stages',
            lost: !!row.lost,
            lostReason: row.lost_reason || '',
            won: !!row.won,
            archived: !!row.is_archived,
            archiveReason: row.archive_reason || '',
          }),
          row.updated_at || row.created_at || null
        );
      }
    }

    if (expectedRows.length > 0) {
      const placeholders = expectedRows.map(() => '?').join(', ');
      const migratedRows = db.prepare(`
        SELECT ${migratedColumns.join(', ')}
        FROM opportunities
        WHERE id IN (${placeholders})
        ORDER BY id ASC
      `).all(...expectedRows.map((row) => row.id));

      if (migratedRows.length !== expectedRows.length) {
        throw new Error(`Opportunities cutover verification failed: expected ${expectedRows.length} rows, found ${migratedRows.length}`);
      }

      for (let index = 0; index < expectedRows.length; index += 1) {
        const expected = expectedRows[index];
        const actual = migratedRows[index];
        for (const column of migratedColumns) {
          if (actual[column] !== expected[column]) {
            throw new Error(
              `Opportunities cutover verification failed for id ${expected.id}, column ${column}`
            );
          }
        }

        const migratedActivity = hasActivities.get(expected.id);
        if (!migratedActivity) {
          throw new Error(`Opportunities cutover verification failed: missing migration activity for id ${expected.id}`);
        }
      }
    }

    db.exec('DROP TABLE pipeline_stages');
    console.log(`[DB] Opportunities cutover migrated ${legacyRows.length} row(s) from pipeline_stages`);
  }
};
