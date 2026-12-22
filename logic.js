// Pure date and progress helpers. No DOM access, so they can be tested in Node.
(function (root) {
  const GOAL = 108;
  const pad = (n) => String(n).padStart(2, '0');

  // Days are stored as local calendar dates ("2026-01-31"), never as UTC instants.
  const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  // Noon avoids daylight-saving jumps when stepping between days.
  const fromKey = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d, 12);
  };
  const addDays = (key, n) => {
    const d = fromKey(key);
    d.setDate(d.getDate() + n);
    return toKey(d);
  };
  const isKey = (s) =>
    typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toKey(fromKey(s)) === s;
  const isTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

  // Unique, valid, not in the future, at most GOAL entries, oldest first.
  function cleanDays(days, today) {
    if (!Array.isArray(days)) return [];
    return [...new Set(days.filter((k) => isKey(k) && k <= today))].sort().slice(0, GOAL);
  }

  // Consecutive days up to today. Today not being logged yet does not break it.
  function streak(days, today) {
    const set = new Set(days);
    let key = set.has(today) ? today : addDays(today, -1);
    let n = 0;
    while (set.has(key)) { n++; key = addDays(key, -1); }
    return n;
  }

  function stats(days, today) {
    const fed = days.length;
    const left = GOAL - fed;
    const fedToday = days.includes(today);
    const span = fed ? Math.round((fromKey(today) - fromKey(days[0])) / 864e5) + 1 : 0;
    return {
      fed, left, fedToday,
      streak: streak(days, today),
      // Today only counts as missed once it is over.
      missed: fed ? Math.max(0, span - fed - (fedToday ? 0 : 1)) : 0,
      finish: left ? addDays(today, fedToday ? left : left - 1) : days[days.length - 1],
    };
  }

  // First calendar alarm: today if it is still ahead and needed, otherwise tomorrow.
  function firstReminder(days, time, now) {
    const today = toKey(now);
    const nowTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    return !days.includes(today) && nowTime < time ? today : addDays(today, 1);
  }

  function eventTimes(key, time) {
    const [h, m] = time.split(':').map(Number);
    const start = fromKey(key);
    start.setHours(h, m, 0, 0);
    const end = new Date(start.getTime() + 10 * 60000);
    const f = (d) => `${toKey(d).replace(/-/g, '')}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    return [f(start), f(end)];
  }

  const TITLE = 'Feed the birds bajra';

  function buildIcs(days, time, now) {
    const [start, end] = eventTimes(firstReminder(days, time, now), time);
    const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
    return [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FeedingFly//EN', 'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:feedingfly-${stamp}@feedingfly`, `DTSTAMP:${stamp}`,
      // No time zone: the alarm follows the phone's local time.
      `DTSTART:${start}`, `DTEND:${end}`,
      `RRULE:FREQ=DAILY;COUNT=${GOAL - days.length}`,
      `SUMMARY:${TITLE}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${TITLE}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR', '',
    ].join('\r\n');
  }

  function googleCalendarUrl(days, time, now, zone) {
    const [start, end] = eventTimes(firstReminder(days, time, now), time);
    const q = new URLSearchParams({
      action: 'TEMPLATE', text: TITLE, dates: `${start}/${end}`,
      recur: `RRULE:FREQ=DAILY;COUNT=${GOAL - days.length}`, trp: 'false',
    });
    if (zone) q.set('ctz', zone);
    return `https://calendar.google.com/calendar/render?${q}`;
  }

  const api = { GOAL, toKey, fromKey, addDays, isKey, isTime, cleanDays, streak, stats,
    firstReminder, buildIcs, googleCalendarUrl };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Feeding = api;
})(this);
