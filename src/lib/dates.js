'use strict';

const WEEKDAYS_VI = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];
const MONTHS_VI = [
  '',
  'tháng 1',
  'tháng 2',
  'tháng 3',
  'tháng 4',
  'tháng 5',
  'tháng 6',
  'tháng 7',
  'tháng 8',
  'tháng 9',
  'tháng 10',
  'tháng 11',
  'tháng 12',
];

function partsInTz(date = new Date(), tz = 'Asia/Ho_Chi_Minh') {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const bag = Object.fromEntries(
    fmt.formatToParts(date).map((p) => [p.type, p.value])
  );
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    weekday: weekdayMap[bag.weekday],
    hour: Number(bag.hour),
    minute: Number(bag.minute),
  };
}

function toDateStr(p) {
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, '0')}-${String(
    utc.getUTCDate()
  ).padStart(2, '0')}`;
}

function today(tz) {
  return toDateStr(partsInTz(new Date(), tz));
}

function startOfWeekMonday(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const weekday = utc.getUTCDay(); // 0 Sun
  const offset = weekday === 0 ? -6 : 1 - weekday;
  return addDays(dateStr, offset);
}

function formatLongDateVi(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const weekday = utc.getUTCDay();
  return `${WEEKDAYS_VI[weekday]}, ${d} ${MONTHS_VI[m]}`;
}

function formatTime(time) {
  if (!time) return '';
  return String(time).slice(0, 5);
}

function timeRange(startTime, endTime) {
  const a = formatTime(startTime);
  const b = formatTime(endTime);
  if (a && b) return `${a} - ${b}`;
  if (a) return a;
  return '';
}

function computeStreak(dateStrs, todayStr) {
  const set = new Set(dateStrs.map((s) => String(s).slice(0, 10)));
  let streak = 0;
  let cursor = todayStr;
  // If nothing done today, still count from yesterday.
  if (!set.has(cursor)) cursor = addDays(cursor, -1);
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatar_url,
    avatarEmoji: row.avatar_emoji,
    role: row.role,
    points: row.points,
    onboarded: Boolean(row.onboarded),
  };
}

module.exports = {
  WEEKDAYS_VI,
  partsInTz,
  today,
  addDays,
  startOfWeekMonday,
  formatLongDateVi,
  formatTime,
  timeRange,
  computeStreak,
  publicUser,
};
