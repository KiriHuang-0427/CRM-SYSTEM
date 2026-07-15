function formatSqliteUtc(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function getTimezoneOffsetMinutes() {
  const configured = Number(process.env.CRM_TIMEZONE_OFFSET_MINUTES ?? 480);
  return Number.isInteger(configured) && configured >= -840 && configured <= 840 ? configured : 480;
}

function getIsoWeekCount(year) {
  const dec28 = new Date(Date.UTC(year, 11, 28));
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const weekOneMonday = new Date(jan4);
  weekOneMonday.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7));
  return Math.floor((dec28 - weekOneMonday) / 604800000) + 1;
}

function getIsoWeekRange(weekId) {
  const match = /^(\d{4})-W(\d{2})$/.exec(String(weekId || ''));
  if (!match) {
    throw new Error(`Invalid ISO week ID: ${weekId}`);
  }

  const year = Number(match[1]);
  const week = Number(match[2]);
  if (year < 1 || week < 1 || week > getIsoWeekCount(year)) {
    throw new Error(`Invalid ISO week ID: ${weekId}`);
  }

  const jan4 = new Date(Date.UTC(year, 0, 4));
  const localStart = new Date(jan4);
  localStart.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7) + ((week - 1) * 7));
  const start = new Date(localStart.getTime() - (getTimezoneOffsetMinutes() * 60000));
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 7);

  return { start: formatSqliteUtc(start), end: formatSqliteUtc(end) };
}

function getIsoWeekId(date) {
  const source = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(source.getTime())) {
    throw new Error(`Invalid date: ${date}`);
  }
  const local = new Date(source.getTime() + (getTimezoneOffsetMinutes() * 60000));
  const day = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
  day.setUTCDate(day.getUTCDate() + 3 - ((day.getUTCDay() + 6) % 7));
  const weekYear = day.getUTCFullYear();
  const weekOne = new Date(Date.UTC(weekYear, 0, 4));
  weekOne.setUTCDate(weekOne.getUTCDate() - ((weekOne.getUTCDay() + 6) % 7));
  const week = Math.floor((day - weekOne) / 604800000) + 1;
  return `${weekYear}-W${String(week).padStart(2, '0')}`;
}

function getNextIsoWeekId(weekId) {
  const { start } = getIsoWeekRange(weekId);
  const nextWeek = new Date(`${start.replace(' ', 'T')}Z`);
  nextWeek.setUTCDate(nextWeek.getUTCDate() + 7);
  return getIsoWeekId(nextWeek);
}

module.exports = { getIsoWeekId, getIsoWeekRange, getNextIsoWeekId };
