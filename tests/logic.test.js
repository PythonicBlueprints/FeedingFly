const test = require('node:test');
const assert = require('node:assert');
const F = require('../logic.js');
const run = (from, n) => Array.from({ length: n }, (_, i) => F.addDays(from, i));

test('steps across months, leap days and years', () => {
  assert.equal(F.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(F.addDays('2026-12-31', 1), '2027-01-01');
});
test('cleanDays drops duplicates, bad and future dates, and caps at 108', () => {
  assert.deepEqual(F.cleanDays(['2026-01-02', '2026-01-01', '2026-01-02', '2026-02-30', '<b>', 5, '2027-01-01'], '2026-06-01'),
    ['2026-01-01', '2026-01-02']);
  assert.equal(F.cleanDays(run('2026-01-01', 120), '2026-12-31').length, 108);
  assert.deepEqual(F.cleanDays(null, '2026-01-01'), []);
});
test('stats counts misses, but not today', () => {
  const s = F.stats(['2026-01-01', '2026-01-03'], '2026-01-04');
  assert.deepEqual([s.fed, s.left, s.missed, s.streak], [2, 106, 1, 1]);
  assert.equal(s.finish, F.addDays('2026-01-04', 105));
});
test('stats when empty and when complete', () => {
  assert.equal(F.stats([], '2026-01-01').missed, 0);
  assert.equal(F.stats([], '2026-01-01').finish, F.addDays('2026-01-01', 107));
  const s = F.stats(run('2026-01-01', 108), F.addDays('2026-01-01', 107));
  assert.deepEqual([s.left, s.streak, s.finish], [0, 108, '2026-04-18']);
});
test('calendar reminder starts at the next useful time and covers the days left', () => {
  const now = new Date(2026, 0, 10, 7, 0);
  assert.match(F.buildIcs(['2026-01-09'], '08:00', now), /DTSTART:20260110T080000\r\n[^]*COUNT=107\r\n/);
  assert.match(F.buildIcs(['2026-01-10'], '08:00', now), /DTSTART:20260111T080000/);
  assert.match(F.buildIcs([], '06:30', now), /DTSTART:20260111T063000/);
  const u = new URL(F.googleCalendarUrl([], '23:55', now, 'Asia/Kolkata'));
  assert.equal(u.searchParams.get('dates'), '20260110T235500/20260111T000500');
  assert.equal(u.searchParams.get('recur'), 'RRULE:FREQ=DAILY;COUNT=108');
});
