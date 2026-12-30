import { html, useState, Icon, Btn, Check, AddBar, plural, go, Sheet } from '../ui.js';
import { store, kind, get, commit, save, notify, portals, settings, isDemo } from '../store.js';
import { buildDigest } from '../shared/digest.js';
import { interpret } from '../shared/voice.js';
import { today, long, DAYS } from '../shared/dates.js';
import { finish } from './tasks.js';
import { logCare } from './care.js';

export function badge(p) {
  const n = k => kind(k, p.id), d = today();
  if (p.type === 'list') { const x = n('item').filter(i => !i.checked).length; return x ? `${x} to get` : 'Clear'; }
  if (p.type === 'tasks') { const x = n('task').filter(t => !t.done).length, l = n('task').filter(t => !t.done && t.due && t.due < d).length; return l ? `${l} overdue` : x ? `${x} open` : 'Clear'; }
  if (p.type === 'care') { const x = n('care').filter(c => c.next <= d).length; return x ? `${x} due` : 'Caught up'; }
  if (p.type === 'subs') return `${n('sub').filter(s => s.status !== 'paused').length} active`;
  if (p.type === 'recipes') return plural(kind('recipe').length, 'recipe');
  if (p.type === 'calendar') { const x = store.events.filter(e => e.start <= d && (e.end || e.start) >= d).length; return x ? `${x} today` : 'Free today'; }
  if (p.type === 'meals') return kind('meal').find(m => m.date === d)?.title || 'No dinner yet';
  const t = n('task'); return t.length ? `${t.filter(x => x.done).length} of ${t.length} done` : 'Open';
}
export const Tiles = ({ list }) => html`<div class="tiles">${list.map(p => html`<a key=${p.id} class="tile" data-c=${p.color} href=${'#p-' + p.id}><${Icon} n=${p.icon} size=${28}/><b>${p.name}</b><span>${badge(p)}</span></a>`)}</div>`;
export function quickAdd(text) { const r = interpret(text, store.docs, { me: store.me }); if (!r.ops.length) { notify(r.speech); return false; } commit(r.ops, r.speech); }

const LINKS = { calendar: 'calendar', meals: 'meals', 'meals-gap': 'meals', subs: 'subs' };
export function Digest({ kind: k }) {
  const g = buildDigest(store.docs, store.events, { kind: k, me: store.me, today: today() });
  if (!g.sections.length) return html`<div class="empty"><strong>${k === 'weekly' ? 'An open week' : 'Nothing due today'}</strong><p>Add something above and it shows up here.</p></div>`;
  return html`<div class="digest">${g.sections.filter(s => s.id !== 'lists' || k === 'weekly').map(s => html`<section key=${s.id} class=${'dg dg-' + s.id}><h2>${s.title}</h2><ul>${s.lines.map(l => { const doc = l.id && get(l.id), act = doc?.kind === 'task' ? () => finish(doc) : doc?.kind === 'care' ? () => logCare(doc) : null; const target = doc ? doc.portal : portals().find(p => p.type === LINKS[s.id])?.id; return html`<li key=${l.id || l.text + l.meta}>${act && html`<${Check} label=${`Mark ${l.text} done`} onChange=${act}/>`}<a href=${target ? '#p-' + target : '#all'}><b>${l.text}</b>${l.meta && html`<small class=${l.late ? 'late' : ''}>${l.meta}</small>`}</a></li>`; })}</ul></section>`)}</div>`;
}
export function TodayView() {
  const [k, setK] = useState('daily'); const d = today();
  return html`<header class="hero"><div class="wrap"><h1>${long(d)}</h1><${AddBar} placeholder="Add milk, or call the vet by Friday" onAdd=${quickAdd}/><p>Say where it goes, like "paper towels to wholesale" or "remind ${store.me?.name || 'me'} to book the vet".</p></div></header>
  <main class="wrap"><div class="seg" role="group" aria-label="Digest"><button type="button" aria-pressed=${k === 'daily'} onClick=${() => setK('daily')}>Today</button><button type="button" aria-pressed=${k === 'weekly'} onClick=${() => setK('weekly')}>Next 7 days</button></div>
  <${Digest} kind=${k}/><h2 class="h">Portals</h2><${Tiles} list=${portals()}/>${isDemo && html`<p class="hint">Preview with sample content. Changes stay in this browser only.</p>`}</main>`;
}
