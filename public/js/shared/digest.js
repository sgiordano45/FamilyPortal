// The same digest feeds the Today screen, the phone notification and the email.
import { careName } from './pets.js';
import { addDays, diffDays, label, inline, long, clock, today as todayIn } from './dates.js';

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const eventsOn = (events, d) => events.filter(e => e.start <= d && (e.end || e.start) >= d).sort((a, b) => (a.time || '').localeCompare(b.time || ''));

export function buildDigest(docs, events, { kind = 'daily', me = null, today = todayIn() } = {}) {
  const live = new Set(docs.filter(d => d.kind === 'portal' && !d.archived).map(d => d.id));
  const of = k => docs.filter(d => d.kind === k && live.has(d.portal));
  const names = Object.fromEntries(docs.filter(d => d.kind === 'member').map(m => [m.id, m.name]));
  const portals = Object.fromEntries(docs.filter(d => d.kind === 'portal').map(p => [p.id, p]));
  const weekly = kind === 'weekly', last = addDays(today, weekly ? 6 : 0);
  const sections = [];
  const add = (id, title, lines, count = lines.length) => lines.length && sections.push({ id, title, lines, count });
  const when = d => d < today ? `Overdue since ${inline(d, today)}` : label(d, today);

  const ev = [];
  for (let d = today; d <= last; d = addDays(d, 1)) for (const e of eventsOn(events, d)) {
    if (weekly && d > today && e.start < d) continue;
    ev.push({ text: e.title, meta: [weekly && label(d, today), e.time ? clock(e.time) : 'All day', e.where].filter(Boolean).join(', ') });
  }
  add('calendar', weekly ? 'This week' : 'On the calendar', ev);

  const due = of('task').filter(t => !t.done && t.due && t.due <= last).sort((a, b) => (b.who === me?.id) - (a.who === me?.id) || a.due.localeCompare(b.due));
  add('tasks', 'To do', due.map(t => ({ id: t.id, text: t.title, meta: [when(t.due), t.who && (t.who === me?.id ? 'you' : names[t.who])].filter(Boolean).join(', '), late: t.due < today })));

  const care = of('care').filter(c => c.next && c.next <= last).sort((a, b) => a.next.localeCompare(b.next));
  add('care', 'Care', care.map(c => ({ id: c.id, text: careName(docs, c), meta: [when(c.next), portals[c.portal]?.name].join(', '), late: c.next < today })));

  const meals = docs.filter(d => d.kind === 'meal' && d.date >= today && d.date <= last && d.slot === 'dinner').sort((a, b) => a.date.localeCompare(b.date));
  add('meals', weekly ? 'Dinners' : 'Dinner tonight', meals.map(m => ({ text: m.title, meta: weekly ? label(m.date, today) : '' })));
  if (weekly && meals.length < 7) add('meals-gap', 'Still open', [{ text: `${plural(7 - meals.length, 'night')} without a dinner planned`, meta: '' }]);

  const subs = of('sub').filter(s => s.status !== 'paused' && s.next && s.next >= today && s.next <= addDays(today, weekly ? 10 : 3)).sort((a, b) => a.next.localeCompare(b.next));
  add('subs', 'Subscriptions arriving', subs.map(s => ({ id: s.id, text: s.name, meta: label(s.next, today) })));

  const lists = docs.filter(d => d.kind === 'portal' && !d.archived && d.type === 'list').map(p => [p, docs.filter(i => i.kind === 'item' && i.portal === p.id && !i.checked).length]).filter(x => x[1]);
  add('lists', 'To buy', lists.map(([p, n]) => ({ text: p.name, meta: plural(n, 'item') })));

  if (weekly) {
    const dates = docs.filter(d => d.kind === 'portal' && !d.archived && d.target && d.target >= today && diffDays(d.target, today) <= 60);
    add('projects', 'Coming up', dates.map(p => ({ text: p.name, meta: `in ${plural(diffDays(p.target, today), 'day')}` })));
  }
  const bits = [ev.length && plural(ev.length, 'event'), due.length && `${plural(due.length, 'to-do')} due`, care.length && plural(care.length, 'care item'), !weekly && meals[0] && `dinner is ${meals[0].title}`].filter(Boolean);
  const body = bits.length ? bits.join(', ') : weekly ? 'Nothing scheduled this week yet.' : 'Nothing due today.';
  return { title: weekly ? 'Your week ahead' : long(today), body: body.charAt(0).toUpperCase() + body.slice(1), sections };
}
/** Which digests should go out now. `sent` holds the last date each was sent. */
export function dueDigests(set, nowParts, dayOfWeek, sent = {}) {
  const out = [];
  // Only within two hours of the chosen time, so changing the setting mid-day doesn't send a stale digest.
  const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const hit = t => { const late = mins(nowParts.time) - mins(t); return late >= 0 && late < 120; };
  if (set.weekly !== false && dayOfWeek === (set.weeklyDay ?? 0) && hit(set.weeklyAt || '17:00') && sent.weekly !== nowParts.date) out.push('weekly');
  if (set.daily !== false && hit(set.dailyAt || '07:00') && sent.daily !== nowParts.date) out.push('daily');
  return out;
}
