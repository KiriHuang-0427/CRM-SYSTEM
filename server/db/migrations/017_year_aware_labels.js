/**
 * Migration 017: Year-aware weekly labels
 * - Same year: 6/22 - 6/26
 * - Cross-year week: 12/29 - '27/1/2
 * - Non-current year: '25/12/22 - 12/26
 */
exports.up = function (db) {
  const reports = db.prepare('SELECT id, week_id FROM weekly_reports').all();
  const currentYear = new Date().getFullYear();

  for (const report of reports) {
    const [yearStr, wStr] = report.week_id.split('-W');
    const year = parseInt(yearStr);
    const week = parseInt(wStr);

    const jan4 = new Date(year, 0, 4);
    const mondayOffset = -((jan4.getDay() + 6) % 7);
    const monday = new Date(year, 0, 4 + mondayOffset + (week - 1) * 7);
    const friday = new Date(monday);
    friday.setDate(monday.getDate() + 4);

    const monYear = monday.getFullYear();
    const friYear = friday.getFullYear();

    let label;
    if (monYear !== friYear) {
      // 跨年周
      const monPrefix = monYear === currentYear ? '' : `'${String(monYear).slice(2)}/`;
      label = `${monPrefix}${monday.getMonth() + 1}/${monday.getDate()} - '${String(friYear).slice(2)}/${friday.getMonth() + 1}/${friday.getDate()}`;
    } else if (monYear !== currentYear) {
      // 非当年
      label = `'${String(monYear).slice(2)}/${monday.getMonth() + 1}/${monday.getDate()} - ${friday.getMonth() + 1}/${friday.getDate()}`;
    } else {
      // 当年常规
      label = `${monday.getMonth() + 1}/${monday.getDate()} - ${friday.getMonth() + 1}/${friday.getDate()}`;
    }

    db.prepare('UPDATE weekly_reports SET label = ? WHERE id = ?').run(label, report.id);
  }

  console.log(`[Migration 017] Updated ${reports.length} weekly report labels with year-aware format`);
};
