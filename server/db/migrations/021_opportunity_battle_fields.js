// Add structured fields used by the opportunity battle view.
module.exports = {
  up(db) {
    const columns = new Set(
      db.prepare('PRAGMA table_info(opportunities)').all().map((column) => column.name),
    );

    const additions = [
      ['probability', 'INTEGER NOT NULL DEFAULT 0'],
      ['next_action', "TEXT NOT NULL DEFAULT ''"],
      ['blocker', "TEXT NOT NULL DEFAULT ''"],
    ];

    for (const [name, definition] of additions) {
      if (!columns.has(name)) {
        db.exec(`ALTER TABLE opportunities ADD COLUMN ${name} ${definition}`);
      }
    }
  },
};
