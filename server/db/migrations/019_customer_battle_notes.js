// V26.07.03: Structured customer battle notes
module.exports = {
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS customer_battle_notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id TEXT NOT NULL,
        note_type TEXT NOT NULL DEFAULT 'status',
        battle_status TEXT DEFAULT '',
        raw_content TEXT NOT NULL,
        structured_summary TEXT DEFAULT '',
        risk_signal TEXT DEFAULT '',
        next_action TEXT DEFAULT '',
        next_action_deadline TEXT DEFAULT '',
        ai_draft TEXT DEFAULT '',
        memory_write_status TEXT DEFAULT 'not_requested',
        confirmed_memory_ids TEXT DEFAULT '[]',
        is_archived INTEGER DEFAULT 0,
        archived_at TEXT DEFAULT '',
        archive_reason TEXT DEFAULT '',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_customer_battle_notes_customer_id
        ON customer_battle_notes(customer_id);
      CREATE INDEX IF NOT EXISTS idx_customer_battle_notes_active
        ON customer_battle_notes(customer_id, is_archived, created_at);
      CREATE INDEX IF NOT EXISTS idx_customer_battle_notes_type
        ON customer_battle_notes(note_type);
    `);

    console.log('[DB] Customer battle notes ready');
  }
};
