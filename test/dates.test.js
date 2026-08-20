'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  addDays,
  startOfWeekMonday,
  formatLongDateVi,
  formatTime,
  timeRange,
  computeStreak,
  today,
} = require('../src/lib/dates');

test('addDays crosses month boundary', () => {
  assert.equal(addDays('2026-08-31', 1), '2026-09-01');
  assert.equal(addDays('2026-08-20', -1), '2026-08-19');
});

test('startOfWeekMonday is Monday of the containing week', () => {
  assert.equal(startOfWeekMonday('2026-08-20'), '2026-08-17'); // Thursday
  assert.equal(startOfWeekMonday('2026-08-17'), '2026-08-17'); // Monday
  assert.equal(startOfWeekMonday('2026-08-16'), '2026-08-10'); // Sunday
});

test('formatLongDateVi uses Vietnamese weekdays', () => {
  assert.equal(formatLongDateVi('2026-08-20'), 'Thứ Năm, 20 tháng 8');
});

test('timeRange formats start-end', () => {
  assert.equal(formatTime('08:00:00'), '08:00');
  assert.equal(timeRange('08:00:00', '09:30:00'), '08:00 - 09:30');
  assert.equal(timeRange(null, null), '');
});

test('computeStreak counts consecutive completed days', () => {
  assert.equal(computeStreak(['2026-08-20', '2026-08-19', '2026-08-18'], '2026-08-20'), 3);
  assert.equal(computeStreak(['2026-08-19', '2026-08-18'], '2026-08-20'), 2);
  assert.equal(computeStreak(['2026-08-18'], '2026-08-20'), 0);
  assert.equal(computeStreak([], '2026-08-20'), 0);
});

test('today returns YYYY-MM-DD', () => {
  assert.match(today('Asia/Ho_Chi_Minh'), /^\d{4}-\d{2}-\d{2}$/);
});
