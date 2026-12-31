// One interpreter for Siri and the in-app Add box, so both understand the same phrases.
import { parseDay, label, addUnit, today as todayIn } from './dates.js';
import { splitItems, parseItem, norm } from './items.js';
import { sectionFor } from './aisles.js';
import { petsOf, petFor, noun } from './pets.js';

export const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const of = (docs, kind) => docs.filter(d => d.kind === kind);

const TYPE_ALIASES = {
  grocery: ['grocery', 'groceries', 'food shopping', 'supermarket'],
  wholesale: ['wholesale', 'costco', "sam's club", 'sams club', "bj's", 'bjs', 'bulk'],
  target: ['target'],
  short: ['to do', 'to-do', 'todo', 'to dos', 'to-dos', 'todos', 'task', 'tasks', 'short term'],
  long: ['long term', 'long-term', 'someday', 'long term to do'],
};
function aliases(p) {
  const n = p.name.toLowerCase();
  return [n, n.replace(/\s+(list|project|portal|trip)$/, ''), ...(TYPE_ALIASES[p.slug] || [])];
}
const canTake = p => !p.archived && ['list', 'tasks', 'project'].includes(p.type);

function findPortal(text, portals) {
  const all = portals.filter(canTake).flatMap(p => aliases(p).map(a => [a, p])).sort((a, b) => b[0].length - a[0].length);
  const tail = '(?:\\s+(?:list|project|portal|trip|shopping list|shopping))?';
  for (const [a, p] of all) {
    const end = text.match(new RegExp(`\\s+(?:to|on|onto|in|for|from|at)\\s+(?:the\\s+|my\\s+|our\\s+)?${esc(a)}${tail}\\s*$`, 'i'));
    if (end) return { portal: p, rest: text.slice(0, end.index) };
    const start = text.match(new RegExp(`^(?:the\\s+|my\\s+|our\\s+)?${esc(a)}${tail}\\s*[:,]\\s*`, 'i'));
    if (start) return { portal: p, rest: text.slice(start[0].length) };
  }
  return { portal: null, rest: text };
}

/** Adds an item, or unchecks the one already there so it goes back to its own aisle. */
export function addItem(docs, portal, { name, qty = '', note = '' }, by) {
  const old = docs.find(d => d.kind === 'item' && d.portal === portal.id && norm(d.name) === norm(name));
  if (old) return { id: old.id, patch: { checked: false, qty: qty || old.qty || '', ...(note ? { note } : {}) }, again: true, open: !old.checked };
  const section = sectionFor(portal, name);
  const sort = Math.max(0, ...docs.filter(d => d.kind === 'item' && d.portal === portal.id).map(d => d.sort || 0)) + 1;
  return { id: uid(), patch: { kind: 'item', portal: portal.id, name, qty, note, section, checked: false, staple: false, sort, by: by || '' } };
}
/** Finds the care items someone means, by name and by pet: "Luna's heartworm pill", "heartworm pill for both dogs". */
function findCare(said, docs, cares, today) {
  const pets = of(docs, 'portal').filter(p => cares.some(c => c.portal === p.id)).flatMap(p => petsOf(docs, p));
  let t = ` ${said} `.replace(/\s+(?:as\s+)?(?:done|completed?|given|finished)(?=\s+(?:for|to)\s)/i, '');
  const named = pets.filter(x => { const re = new RegExp(`\\s(?:(?:for|to|and)\\s+)?${esc(x.name)}(?:'s|s'|s|')?(?=[\\s,])`, 'i'); const hit = re.test(t); if (hit) t = t.replace(re, ' '); return hit; });
  const every = /\s(?:(?:for|to)\s+)?(?:both|all|each|every)(?:\s+of)?(?:\s+(?:the|my|our|your))?\s+(?:dog|pet|one|them)s?(?:'s?)?(?=\s)|\s(?:for|to)\s+(?:both|all|each|everyone)(?=\s)/i, all = every.test(t);
  t = t.replace(every, ' ').replace(/^\s*(?:and|,|for|to)\s+/i, ' ').replace(/^\s*(?:his|her|their|the|a|an)\s+/i, ' ').replace(/\s+(?:and|for|to)\s*$/i, ' ');
  const want = norm(t); if (!want) return { hits: [] };
  const exact = cares.filter(c => norm(c.name) === want), near = exact.length ? exact : cares.filter(c => norm(c.name).includes(want));
  if (!near.length) return { hits: [] };
  const same = near.filter(c => norm(c.name) === norm(near[0].name));
  if (named.length) return { hits: same.filter(c => { const x = petFor(docs, c); return !x || x.id === 'all' || named.some(n => n.id === x.id); }), named };
  if (all || same.length === 1) return { hits: same };
  // Same job for several pets and none named: it's clear only if just one of them is due.
  const due = same.filter(c => c.next <= today);
  return due.length === 1 ? { hits: due } : { hits: [], ask: same };
}
/** Marks a recurring care item done and rolls it to its next date. */
export function careDone(c, date, by) {
  return { last: date, lastBy: by || '', next: addUnit(date, c.every || 1, c.unit || 'day'), log: [{ date, by: by || '' }, ...(c.log || [])].slice(0, 40) };
}
export function taskDone(t, date, by) {
  if (!t.repeat) return { done: true, doneOn: date, doneBy: by || '' };
  let due = t.due || date;
  do due = addUnit(due, 1, t.repeat); while (due <= date);
  return { due, doneOn: date, doneBy: by || '' };
}
const say = a => a.length < 2 ? a.join('') : a.length === 2 ? a.join(' and ') : `${a.slice(0, -1).join(', ')}, and ${a.at(-1)}`;

/**
 * @returns {{ops: {id:string, patch:object}[], speech: string, portal?: string}}
 */
export function interpret(input, docs, { me = null, defaultPortal = null, today = todayIn() } = {}) {
  let text = input.trim().replace(/[“”]/g, '"').replace(/’/g, "'").replace(/^(hey siri|ok|okay|please|can you|could you)[, ]+/i, '').replace(/[.!?]+$/, '');
  const none = speech => ({ ops: [], speech });
  if (!text) return none("I didn't catch that.");
  const portals = of(docs, 'portal'), members = of(docs, 'member');
  const shown = id => portals.some(p => p.id === id && !p.archived);

  // "log dinner" / "mark heartworm pill as done"
  const done = text.match(/^(?:log|mark(?: off)?|finished|complete[d]?|gave|check off)\s+(?:the\s+|my\s+)?(.+?)(?:\s+(?:as\s+)?(?:done|complete[d]?|given|finished))?$/i);
  if (done) {
    const want = norm(done[1]);
    const hit = list => list.find(d => norm(d.name || d.title) === want) || list.find(d => want && norm(d.name || d.title).includes(want));
    const cares = of(docs, 'care').filter(d => shown(d.portal)), { hits, ask } = findCare(done[1], docs, cares, today);
    if (ask) return none(`Which ${noun(docs.find(d => d.id === ask[0].portal))}? Say it again with ${ask.map(c => petFor(docs, c)?.name).filter(Boolean).join(' or ')}, or say all of them.`);
    if (hits.length) {
      const ops = hits.map(c => ({ id: c.id, patch: careDone(c, today, me?.id) })), who = hits.map(c => petFor(docs, c)).filter(x => x && x.id !== 'all').map(x => x.name);
      return { ops, portal: hits[0].portal, speech: `Logged ${hits[0].name}${who.length ? ` for ${say(who)}` : ''}. Next one is ${label(ops[0].patch.next, today)}.` };
    }
    const t = hit(of(docs, 'task').filter(d => !d.done && shown(d.portal)));
    if (t) return { ops: [{ id: t.id, patch: taskDone(t, today, me?.id) }], portal: t.portal, speech: `Marked ${t.title} done.` };
    const i = hit(of(docs, 'item').filter(d => !d.checked && shown(d.portal)));
    if (i) return { ops: [{ id: i.id, patch: { checked: true } }], portal: i.portal, speech: `Checked off ${i.name}.` };
    return none(`I couldn't find ${done[1]}.`);
  }

  const remind = /^(remind|tell|have|ask)\s+/i.test(text);
  let who = null;
  if (remind) {
    const names = members.map(m => m.name).sort((a, b) => b.length - a.length);
    const m = text.match(new RegExp(`^(?:remind|tell|have|ask)\\s+(me|us${names.map(n => '|' + esc(n)).join('')})\\s+(?:to\\s+)?`, 'i'));
    if (m) { who = /^me$/i.test(m[1]) ? me : members.find(x => x.name.toLowerCase() === m[1].toLowerCase()) || null; text = text.slice(m[0].length); }
  } else text = text.replace(/^(add|put|get|buy|grab|pick up|we need|i need|need|we're out of|we are out of)\s+/i, '');

  const found = findPortal(text, portals);
  const portal = found.portal || (remind ? portals.find(p => p.slug === 'short') : null) || portals.find(p => p.id === defaultPortal && canTake(p)) || portals.find(p => p.slug === 'grocery');
  if (!portal) return none("I couldn't find a list to add that to.");
  if (found.portal) text = found.rest;
  if (!text.trim()) return none(`What should I add to ${portal.name}?`);

  const asTask = portal.type === 'tasks' || (portal.type === 'project' && (remind || !/\b(buy|get|item|supplies)\b/i.test(input)));
  if (asTask) {
    const forWho = members.find(m => new RegExp(`\\s+(?:for|to)\\s+${esc(m.name)}$`, 'i').test(text));
    if (forWho) { who = forWho; text = text.replace(new RegExp(`\\s+(?:for|to)\\s+${esc(forWho.name)}$`, 'i'), ''); }
    const { date, rest } = parseDay(text, today);
    const title = (rest || text).replace(/^\w/, c => c.toUpperCase());
    return { ops: [{ id: uid(), patch: { kind: 'task', portal: portal.id, title, due: date || '', who: who?.id || '', done: false, by: me?.id || '' } }], portal: portal.id,
      speech: `Added ${title} to ${portal.name}${who ? ` for ${who.name}` : ''}${date ? `, due ${label(date, today)}` : ''}.` };
  }
  const work = [...docs], ops = [], added = [], open = [];
  for (const s of splitItems(text)) {
    const it = parseItem(s), op = addItem(work, portal, it, me?.id);
    ops.push({ id: op.id, patch: op.patch });
    if (!op.again) work.push({ id: op.id, ...op.patch });
    (op.open ? open : added).push([it.qty, it.name.toLowerCase()].filter(Boolean).join(' '));
  }
  return { ops, portal: portal.id, speech: [added.length && `Added ${say(added)} to ${portal.name}.`, open.length && `${say(open).replace(/^\w/, c => c.toUpperCase())} ${open.length > 1 ? 'were' : 'was'} already on it.`].filter(Boolean).join(' ') };
}
