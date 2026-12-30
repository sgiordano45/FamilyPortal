import { html, useState, Head, Btn, Check, Who, FormSheet, AddBar, Empty, whoField, plural } from '../ui.js';
import { store, kind, commit, save, remove, portals, members, uid } from '../store.js';
import { taskDone } from '../shared/voice.js';
import { today, label, inline, addDays, parseDay } from '../shared/dates.js';

const HORIZON = [['season', 'This season'], ['year', 'This year'], ['someday', 'Someday']];
export const finish = t => save(t.id, t.done ? { done: false, doneOn: null, doneBy: null } : taskDone(t, today(), store.me?.id), t.done ? null : t.repeat ? `Done. Next one is ${label(taskDone(t, today()).due, today())}` : `${t.title} done`);
export function addTask(p, text, more = {}) {
  const { date, rest } = parseDay(text, today());
  const title = rest || text;
  commit([{ id: uid(), patch: { kind: 'task', portal: p.id, title: title.charAt(0).toUpperCase() + title.slice(1), due: date || '', who: '', done: false, by: store.me?.id || '', ...more } }]);
}
export function TaskRow({ t, open }) {
  const d = today();
  return html`<li class=${'item' + (t.done ? ' off' : '')}><${Check} on=${t.done} label=${`${t.done ? 'Reopen' : 'Finish'} ${t.title}`} onChange=${() => finish(t)}/><button type="button" class="item-t" onClick=${open}><b>${t.title}</b><small class="meta">${t.due && !t.done && html`<span class=${t.due < d ? 'late' : ''}>${label(t.due, d)}</span>`}${t.done && t.doneOn && html`<span>Finished ${inline(t.doneOn, d)}</span>`}${t.repeat && html`<span>Every ${t.repeat}</span>`}${t.note && html`<span>${t.note}</span>`}</small></button><${Who} id=${t.who}/></li>`;
}
export function TaskSheet({ t, onClose }) {
  const p = portals().find(x => x.id === t.portal), short = portals().find(x => x.slug === 'short');
  const fields = [{ k: 'title', label: 'What needs doing', need: true }, whoField(), { k: 'due', label: 'Deadline', type: 'date' }, ...(p?.horizon ? [{ k: 'horizon', label: 'When', type: 'pick', options: HORIZON }] : [{ k: 'repeat', label: 'Repeat', type: 'pick', options: [['', 'Never'], ['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']] }]), { k: 'note', label: 'Note', type: 'area', rows: 2 }];
  return html`<${FormSheet} title="Edit to-do" value=${t} fields=${fields} onClose=${onClose} onDelete=${() => remove(t.id, 'To-do deleted')} onSave=${v => save(t.id, { title: v.title.trim(), who: v.who || '', due: v.due || '', repeat: v.repeat || '', horizon: v.horizon || '', note: v.note || '' })}
    extra=${(v, close) => p?.horizon && short && html`<${Btn} onClick=${() => { save(t.id, { portal: short.id, horizon: null }, `Moved to ${short.name}`); close(); }}>Move to ${short.name}<//>`}/>`;
}
export function TasksView({ p }) {
  const [who, setWho] = useState('all'), [edit, setEdit] = useState(null), [showDone, setShowDone] = useState(false);
  const d = today(), all = kind('task', p.id).filter(t => who === 'all' || t.who === who || !t.who);
  const open = all.filter(t => !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')), done = all.filter(t => t.done).sort((a, b) => (b.doneOn || '').localeCompare(a.doneOn || ''));
  const wk = addDays(d, 7);
  const groups = p.horizon ? HORIZON.map(([k, n]) => [n, open.filter(t => (t.horizon || 'someday') === k)]) : [['Overdue', open.filter(t => t.due && t.due < d)], ['Today', open.filter(t => t.due === d)], ['Next 7 days', open.filter(t => t.due > d && t.due <= wk)], ['Later', open.filter(t => t.due > wk)], ['No deadline', open.filter(t => !t.due)]];
  return html`<${Head} p=${p} sub=${`${plural(open.length, 'open item')}`}/>
  <main class="wrap"><${AddBar} placeholder=${p.horizon ? 'Add something for later' : 'Call the vet by Friday'} onAdd=${t => addTask(p, t, { ...(p.horizon ? { horizon: 'someday' } : {}), who: who === 'all' ? '' : who })}/>
    <div class="seg" role="group" aria-label="Show">${[['all', 'Everyone'], ...members().map(m => [m.id, m.name])].map(([k, n]) => html`<button type="button" aria-pressed=${who === k} onClick=${() => setWho(k)}>${n}</button>`)}</div>
    ${!open.length && html`<${Empty} title="Nothing open">Add the next thing above. A day in the text, like "by Friday", becomes the deadline.<//>`}
    <div class="aisles">${groups.map(([n, ts]) => ts.length > 0 && html`<section key=${n} class=${'aisle' + (n === 'Overdue' ? ' overdue' : '')} data-c=${p.color}><h2>${n}<span>${ts.length}</span></h2><ul>${ts.map(t => html`<${TaskRow} key=${t.id} t=${t} open=${() => setEdit(t)}/>`)}</ul></section>`)}</div>
    ${done.length > 0 && html`<section class="cart"><${Btn} icon=${showDone ? 'chevron-up' : 'chevron-down'} onClick=${() => setShowDone(!showDone)}>${showDone ? 'Hide' : 'Show'} finished (${done.length})<//>${showDone && html`<ul>${done.slice(0, 50).map(t => html`<${TaskRow} key=${t.id} t=${t} open=${() => setEdit(t)}/>`)}</ul>`}</section>`}
  </main>${edit && html`<${TaskSheet} t=${edit} onClose=${() => setEdit(null)}/>`}`;
}
