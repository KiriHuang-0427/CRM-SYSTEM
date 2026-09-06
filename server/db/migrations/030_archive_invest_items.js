// Archive the invest_items table: the investment scoring feature was retired
// in V26.09.01 (route + frontend removed). The table is renamed so historical
// rows remain queryable without participating in the active schema.
module.exports = {
  up(db) {
    const exists = db.prepare(
      "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'invest_items'"
    ).get();
    if (!exists) return;

    const alreadyArchived = db.prepare(
      "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'invest_items_archived'"
    ).get();
    if (alreadyArchived) {
      db.exec('DROP TABLE invest_items');
      return;
    }

    db.exec('ALTER TABLE invest_items RENAME TO invest_items_archived');
  },
};
