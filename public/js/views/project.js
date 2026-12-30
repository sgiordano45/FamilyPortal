import { html, useState, Head, Btn, FormSheet, AddBar, plural, safeUrl } from '../ui.js';
import { kind, save, commit, remove, create, store } from '../store.js';
import { Row, ItemSheet, addTo } from './list.js';
import { TaskRow, TaskSheet, addTask } from './tasks.js';
import { today, diffDays, short } from '../shared/dates.js';

export function ProjectView({ p }) {
  const [task, setTask] = useState(null), [item, setItem] = useState(null), [link, setLink] = useState(null), [when, setWhen] = useState(false), [notes, setNotes] = useState(null);
  const d = today(), has = b => (p.blocks || []).includes(b), tasks = kind('task', p.id).sort((a, b) => !!a.done - !!b.done || (a.due || '9').localeCompare(b.due || '9')), items = kind('item', p.id).sort((a, b) => a.sort - b.sort), links = kind('link', p.id);
  const doneN = tasks.filter(t => t.done).length, left = p.target ? diffDays(p.target, d) : null;
  return html`<${Head} p=${p} sub=${has('tasks') && tasks.length ? `${doneN} of ${tasks.length} steps done` : ''}>${has('tasks') && html`<${Btn} kind="solid" icon="calendar" onClick=${() => setWhen(true)}>${p.target ? short(p.target, d) : 'Set a date'}<//>`}<//>
  <main class="wrap">${left != null && html`<p class="count" data-c=${p.color}><strong>${Math.abs(left)}</strong><span>${left < 0 ? `${left === -1 ? 'day' : 'days'} since ${(p.targetTitle || 'the date').toLowerCase()}` : left === 0 ? `${p.targetTitle || 'The date'} is today` : `${left === 1 ? 'day' : 'days'} to go`}</span></p>`}
  <div class="aisles">
   ${has('tasks') && html`<section class="aisle" data-c=${p.color}><h2>Steps<span>${tasks.length - doneN || ''}</span></h2><${AddBar} placeholder="Add a step" onAdd=${t => addTask(p, t)}/><ul>${tasks.map(t => html`<${TaskRow} key=${t.id} t=${t} open=${() => setTask(t)}/>`)}</ul></section>`}
   ${has('items') && html`<section class="aisle" data-c=${p.color}><h2>${p.itemsTitle || 'Things to get'}<span>${items.filter(i => !i.checked).length || ''}</span></h2><${AddBar} placeholder="Add items" onAdd=${t => addTo({ ...p, type: 'list' }, t)}/><ul>${items.map(i => html`<${Row} key=${i.id} i=${i} toggle=${x => save(x.id, { checked: !x.checked })} open=${() => setItem(i)}/>`)}</ul></section>`}
   ${has('links') && html`<section class="aisle" data-c=${p.color}><h2>Links and contacts</h2><ul>${links.map(l => { const u = safeUrl(l.url); return html`<li class="item" key=${l.id}><span class="item-t"><b>${u ? html`<a href=${u} target="_blank" rel="noopener">${l.name}</a>` : l.name}</b>${l.note && html`<small>${l.note}</small>`}</span><${Btn} icon="pencil" label=${`Edit ${l.name}`} onClick=${() => setLink(l)}/></li>`; })}</ul><div class="pad"><${Btn} icon="plus" onClick=${() => setLink({})}>Add a link or contact<//></div></section>`}
   ${has('notes') && html`<section class="aisle" data-c=${p.color}><h2>Notes</h2><div class="pad"><textarea class="notes" aria-label="Notes" rows="6" placeholder="Measurements, ideas, decisions" value=${notes ?? p.notes ?? ''} onInput=${e => setNotes(e.target.value)} onBlur=${() => { if (notes != null && notes !== (p.notes || '')) save(p.id, { notes }); setNotes(null); }}></textarea></div></section>`}
  </div></main>
  ${task && html`<${TaskSheet} t=${task} onClose=${() => setTask(null)}/>`}${item && html`<${ItemSheet} i=${item} p=${p} items=${items} onClose=${() => setItem(null)}/>`}
  ${link && html`<${FormSheet} title=${link.id ? 'Edit' : 'Link or contact'} value=${link} fields=${[{ k: 'name', label: 'Name', need: true, placeholder: 'Deck builder' }, { k: 'url', label: 'Link', type: 'url' }, { k: 'note', label: 'Phone, price, details' }]} onClose=${() => setLink(null)} onSave=${v => link.id ? save(link.id, { name: v.name, url: v.url || '', note: v.note || '' }) : create({ kind: 'link', portal: p.id, name: v.name, url: v.url || '', note: v.note || '' })} onDelete=${link.id && (() => remove(link.id, 'Deleted'))}/>`}
  ${when && html`<${FormSheet} title=${p.targetTitle || 'Date'} value=${p} fields=${[{ k: 'target', label: p.targetTitle || 'Date', type: 'date' }]} onClose=${() => setWhen(false)} onSave=${v => save(p.id, { target: v.target || '' })}/>`}`;
}
