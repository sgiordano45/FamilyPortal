// Calendar dates are plain 'YYYY-MM-DD' strings, so nothing shifts between time zones.
const DAY = 86400000;
const toUTC = d => { const [y, m, n] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, n)); };
const fromUTC = d => d.toISOString().slice(0, 10);
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Today's date and wall-clock time in a time zone (the device's own when tz is omitted). */
export function now(tz, at = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz || undefined, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(at).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
export const today = tz => now(tz).date;
export const addDays = (d, n) => fromUTC(new Date(toUTC(d).getTime() + n * DAY));
export const diffDays = (a, b) => Math.round((toUTC(a) - toUTC(b)) / DAY);
export const weekday = d => toUTC(d).getUTCDay();
export const startOfWeek = d => addDays(d, -weekday(d));
export function addMonths(d, n) {
  const [y, m, day] = d.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return fromUTC(new Date(Date.UTC(y, m - 1 + n, Math.min(day, last))));
}
/** unit: day | week | month | year */
export const addUnit = (d, n, unit) => unit === 'day' ? addDays(d, n) : unit === 'week' ? addDays(d, 7 * n) : addMonths(d, unit === 'year' ? 12 * n : n);

export function label(d, from) {
  const n = diffDays(d, from);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (n > 1 && n < 7) return DAYS[weekday(d)];
  return short(d, from);
}
/** label() for the middle of a sentence. */
export const inline = (d, from) => label(d, from).replace(/^(Today|Tomorrow|Yesterday)$/, s => s.toLowerCase());
export function short(d, from) {
  const [y, m, n] = d.split('-').map(Number);
  return `${MONTHS[m - 1].slice(0, 3)} ${n}${from && !from.startsWith(String(y)) ? ', ' + y : ''}`;
}
export const long = d => `${DAYS[weekday(d)]}, ${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8)}`;
export const longDate = d => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8)}, ${d.slice(0, 4)}`;
export function clock(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

/** Finds a day named in speech ("by friday", "on march 3rd", "in two weeks"). Returns {date, rest}. */
export function parseDay(text, from) {
  const num = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  const tries = [
    [/\b(?:by |on |due |for )?(today|tonight)\b/i, () => from],
    [/\b(?:by |on |due |for )?tomorrow\b/i, () => addDays(from, 1)],
    [/\bin (a|one|two|three|four|five|six|\d+) (day|week|month)s?\b/i, m => addUnit(from, num[m[1].toLowerCase()] || +m[1], m[2].toLowerCase())],
    [/\b(?:by |due )?next week\b/i, () => addDays(startOfWeek(from), 8)],
    [/\b(?:by |on |due |for )?(?:the )?(this weekend)\b/i, () => addDays(from, (6 - weekday(from) + 7) % 7)],
    [/\b(?:by |on |due |for )?(next )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i, m => {
      const n = (DAYS.findIndex(d => d.toLowerCase() === m[2].toLowerCase()) - weekday(from) + 7) % 7 || 7;
      return addDays(from, n);
    }],
    [new RegExp(`\\b(?:by |on |due |for )?(${MONTHS.join('|')}) (\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i'), m => {
      const mo = MONTHS.findIndex(x => x.toLowerCase() === m[1].toLowerCase()) + 1;
      if (+m[2] < 1 || +m[2] > 31) return null;
      const mk = y => fromUTC(new Date(Date.UTC(y, mo - 1, +m[2])));
      const y = +from.slice(0, 4), d = mk(y);
      return d < from ? mk(y + 1) : d;
    }],
  ];
  for (const [re, f] of tries) {
    const m = text.match(re);
    const date = m && f(m);
    if (date) return { date, rest: text.replace(m[0], ' ').replace(/\s+/g, ' ').trim() };
  }
  return { date: null, rest: text };
}
