/**
 * Migration 015: Update weekly report labels to date-only format
 * Remove "W{nn}" prefix from labels, keeping only date ranges
 */
exports.up = function (db) {
  // Get all weekly reports and update their labels
  const reports = db.prepare('SELECT id, week_id FROM weekly_reports').all();
  
  for (const report of reports) {
    const weekId = report.week_id;
    // Parse YYYY-WNN
    const [yearStr, wStr] = weekId.split('-W');
    const year = parseInt(yearStr);
    const week = parseInt(wStr);
    
    // Calculate Monday of this ISO week
    const jan4 = new Date(year, 0, 4);
    const mondayOffset = -((jan4.getDay() + 6) % 7);
    const monday = new Date(year, 0, 4 + mondayOffset + (week - 1) * 7);
    const friday = new Date(monday);
    friday.setDate(monday.getDate() + 4);
    
    const fmt = d => `${d.getMonth() + 1}/${d.getDate()}`;
    const newLabel = `${fmt(monday)} - ${fmt(friday)}`;
    
    db.prepare('UPDATE weekly_reports SET label = ? WHERE id = ?').run(newLabel, report.id);
  }
  
  console.log(`[Migration 015] Updated ${reports.length} weekly report labels to date-only format`);
};
