/**
 * Migration 016: Add completed column to weekly_focuses
 * Allows tracking whether a weekly focus item has been completed
 */
exports.up = function (db) {
  // Check if column already exists (idempotent)
  const columns = db.prepare("PRAGMA table_info('weekly_focuses')").all();
  const hasCompleted = columns.some(c => c.name === 'completed');
  
  if (!hasCompleted) {
    db.exec('ALTER TABLE weekly_focuses ADD COLUMN completed INTEGER DEFAULT 0');
    console.log('[Migration 016] Added completed column to weekly_focuses');
  } else {
    console.log('[Migration 016] Column completed already exists in weekly_focuses');
  }
};
