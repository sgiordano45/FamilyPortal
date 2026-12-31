// Reads a list pasted from another app (Cozi, Notes, a text message): aisle headings with bulleted items under them.
import { parseItem, norm } from './items.js';
import { sectionFor, readAisles, resort } from './aisles.js';

const BULLET = /^\s*(?:[-*•▢☐+]|\[[ x]?\])\s+/i;
const plain = s => s.replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');
const UNIT = '(?:oz|lbs?|c|cups?|g|kg|ml|cans?|bags?|boxes|packs?|packages?|jars?|bottles?)';

/** "Shredded Cheddar x2 (sharp)" becomes a name, an amount and a note, so voice can find it by its name. */
export function readItem(line) {
  const notes = [];
  let t = line.replace(BULLET, '').replace(/\s*\(([^)]*)\)?/g, (_, n) => { if (n.trim()) notes.push(n.trim()); return ' '; }).replace(/\s+/g, ' ').trim(), qty = '';
  const x = t.match(/^(.+?)\s+x\s?(\d+(?:-\d+)?(?:\s+or\s+\d+)?)\b\s*(.*)$/i);
  if (x) { t = x[1]; qty = x[2]; if (x[3]) notes.push(x[3]); }
  const end = t.match(new RegExp(`^(.+?)\\s+(\\d+(?:[./]\\d+)?(?:\\s?-\\s?\\d+(?:[./]\\d+)?)?)\\s?(${UNIT})$`, 'i'));
  if (end) { t = end[1]; const a = `${end[2]} ${end[3].toLowerCase()}`; qty = qty ? `${qty} × ${a}` : a; }
  const p = parseItem(t), name = p.name.replace(/[?\s]+$/, '');
  return { name, qty: [p.qty, qty].filter(Boolean).join(' × '), note: notes.join(', ') };
}
/** Plain lines are aisles and bulleted ones are items. With only one kind of line, every line is an aisle. */
export function readList(text, old, newId) {
  const lines = plain(text).split('\n').map(l => l.trimEnd()).filter(l => l.trim()), bulleted = lines.filter(l => BULLET.test(l)).length;
  if (!bulleted || bulleted === lines.length) return { sections: readAisles(lines.join('\n'), old, newId), items: [] };
  const heads = lines.filter((l, i) => !BULLET.test(l) && !(i === 0 && /^(my |our )?(grocer(y|ies)|shopping)( list)?:?$/i.test(l.trim())));
  const sections = readAisles(heads.join('\n'), old, newId), items = [];
  let at = null;
  for (const l of lines) {
    if (BULLET.test(l)) { const i = readItem(l); if (i.name && !items.some(o => o.at === at && norm(o.name) === norm(i.name))) items.push({ ...i, at }); }
    else at = sections.find(s => s.name.toLowerCase() === l.trim().slice(0, 80).toLowerCase())?.id || null;
  }
  return { sections, items };
}
/** The changes that bring a pasted list in. Items above the first aisle are still to get; `off` says if the rest come in checked. */
export function importOps(portal, items, { sections, items: add }, { off = true, by = '', newId }) {
  const after = { ...portal, sections }, ids = new Set(sections.map(s => s.id)), used = new Set(), ops = new Map(resort(portal, after, items).map(o => [o.id, o]));
  let sort = Math.max(0, ...items.map(i => i.sort || 0));
  for (const { at, ...i } of add) {
    const section = ids.has(at) ? at : sectionFor(after, i.name), old = items.find(o => !used.has(o.id) && norm(o.name) === norm(i.name));
    if (old) { used.add(old.id); ops.set(old.id, { id: old.id, patch: { section, ...(at ? {} : { checked: false }) } }); continue; }
    const id = newId(); ops.set(id, { id, patch: { kind: 'item', portal: portal.id, ...i, section, checked: at ? off : false, staple: false, sort: ++sort, by } });
  }
  return [{ id: portal.id, patch: { sections } }, ...ops.values()];
}
