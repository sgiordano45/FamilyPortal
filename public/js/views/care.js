import { html, useState, Head, Btn, Icon, FormSheet, Sheet, Empty, plural } from '../ui.js';
import { store, kind, save, create, remove, get } from '../store.js';
import { careDone } from '../shared/voice.js';
import { today, label, inline, addUnit } from '../shared/dates.js';

const every = c => c.every === 1 ? `Every ${c.unit}` : `Every ${c.every} ${c.unit}s`;
const PROFILE = [['petName', 'Name'], ['breed', 'Breed'], ['birthday', 'Birthday', 'date'], ['weight', 'Weight'], ['food', 'Food and amount'], ['meds', 'Medications and doses'], ['allergies', 'Allergies'], ['vet', 'Vet name and phone'], ['er', 'Emergency vet and phone'], ['chip', 'Microchip number'], ['groomer', 'Groomer'], ['sitter', 'Sitter notes']];
const fields = [{ k: 'name', label: 'What', need: true, placeholder: 'Heartworm pill' }, { k: 'rep', label: 'Repeat every', type: 'every' }, { k: 'next', label: 'Next due', type: 'date', need: true }, { k: 'note', label: 'Note', placeholder: 'With food' }];
export const logCare = c => { const patch = careDone(c, today(), store.me?.id); save(c.id, patch, `${c.name} logged. Next: ${label(patch.next, today())}`); };

export function CareView({ p }) {
  const [edit, setEdit] = useState(null), [prof, setProf] = useState(false), [hist, setHist] = useState(null);
  const d = today(), items = kind('care', p.id).sort((a, b) => (a.next || '9').localeCompare(b.next || '9'));
  const due = items.filter(c => c.next <= d), later = items.filter(c => !(c.next <= d));
  const filled = PROFILE.filter(([k]) => p.info?.[k]);
  const row = c => html`<li key=${c.id} class="item"><button type="button" class="item-t" onClick=${() => setEdit(c)}><b>${c.name}</b><small class="meta"><span class=${c.next < d ? 'late' : ''}>${c.next < d ? 'Due ' : ''}${label(c.next, d)}</span><span>${every(c)}</span>${c.note && html`<span>${c.note}</span>`}${c.last && html`<span>Last ${inline(c.last, d)}${get(c.lastBy) ? ` by ${get(c.lastBy).name}` : ''}</span>`}</small></button>${c.log?.length > 0 && html`<${Btn} icon="clock" label=${`History of ${c.name}`} onClick=${() => setHist(c)}/>`}<${Btn} kind=${c.next <= d ? 'main' : ''} onClick=${() => logCare(c)}>Done<//></li>`;
  const toDoc = v => ({ name: v.name.trim(), every: v.rep?.every || 1, unit: v.rep?.unit || 'month', next: v.next, note: v.note || '' });
  return html`<${Head} p=${p} sub=${due.length ? `${plural(due.length, 'thing')} due` : 'All caught up'}><${Btn} kind="solid" icon="plus" onClick=${() => setEdit({ rep: { every: 1, unit: 'month' }, next: addUnit(d, 1, 'month') })}>Add<//><//>
  <main class="wrap">${!items.length && html`<${Empty} title="Nothing tracked yet">Add anything that repeats. Marking it done sets the next date.<//>`}
    <div class="aisles">${due.length > 0 && html`<section class="aisle" data-c=${p.color}><h2>Due now<span>${due.length}</span></h2><ul>${due.map(row)}</ul></section>`}${later.length > 0 && html`<section class="aisle" data-c=${p.color}><h2>Coming up</h2><ul>${later.map(row)}</ul></section>`}
    ${p.profile && html`<section class="aisle" data-c=${p.color}><h2>Need to know</h2><div class="facts">${filled.length ? html`<dl>${filled.map(([k, n]) => html`<div><dt>${n}</dt><dd>${p.info[k]}</dd></div>`)}</dl>` : html`<p>Vet, food, medications and microchip in one place, ready to show a sitter.</p>`}<${Btn} icon="pencil" onClick=${() => setProf(true)}>${filled.length ? 'Edit details' : 'Fill in details'}<//></div></section>`}</div></main>
  ${edit && html`<${FormSheet} title=${edit.id ? 'Edit' : 'Add something that repeats'} value=${{ ...edit, rep: edit.rep || { every: edit.every, unit: edit.unit } }} fields=${fields} onClose=${() => setEdit(null)} onSave=${v => edit.id ? save(edit.id, toDoc(v)) : create({ kind: 'care', portal: p.id, ...toDoc(v) }, `${v.name} added`)} onDelete=${edit.id && (() => remove(edit.id, `${edit.name} deleted`))}/>`}
  ${prof && html`<${FormSheet} title="Need to know" value=${p.info || {}} fields=${PROFILE.map(([k, l, type]) => ({ k, label: l, type }))} onClose=${() => setProf(false)} onSave=${v => save(p.id, { info: Object.fromEntries(PROFILE.map(([k]) => [k, v[k] || ''])) })}/>`}
  ${hist && html`<${Sheet} title=${hist.name} onClose=${() => setHist(null)}><ul class="plain">${hist.log.map(l => html`<li>${label(l.date, d)}${get(l.by) ? `, ${get(l.by).name}` : ''}</li>`)}</ul><//>`}`;
}
export function SubsView({ p }) {
  const [edit, setEdit] = useState(null); const d = today();
  const subs = kind('sub', p.id).sort((a, b) => (a.status === 'paused') - (b.status === 'paused') || (a.next || '9').localeCompare(b.next || '9'));
  const roll = (s, msg) => { let n = s.next || d; do n = addUnit(n, s.every || 1, s.unit || 'month'); while (n <= d); save(s.id, { next: n }, `${msg}. Next: ${label(n, d)}`); };
  const f = [{ k: 'name', label: 'Item', need: true }, { k: 'qty', label: 'Amount', placeholder: '2 bags' }, { k: 'rep', label: 'Arrives every', type: 'every' }, { k: 'next', label: 'Next delivery', type: 'date', need: true }, { k: 'url', label: 'Amazon link', type: 'url' }, { k: 'status', label: 'Status', type: 'pick', options: [['active', 'Active'], ['paused', 'Paused']] }, { k: 'note', label: 'Note' }];
  const doc = v => ({ name: v.name.trim(), qty: v.qty || '', every: v.rep?.every || 1, unit: v.rep?.unit || 'month', next: v.next, url: v.url || '', status: v.status || 'active', note: v.note || '' });
  return html`<${Head} p=${p} sub=${`${plural(subs.filter(s => s.status !== 'paused').length, 'active subscription')}`}><${Btn} kind="solid" icon="plus" onClick=${() => setEdit({ rep: { every: 1, unit: 'month' }, next: addUnit(d, 1, 'month'), status: 'active' })}>Add<//><//>
  <main class="wrap">${!subs.length && html`<${Empty} title="No subscriptions yet">Add what Amazon sends you, and the digest will warn you before each box.<//>`}
   <div class="cards">${subs.map(s => html`<article key=${s.id} class=${'card' + (s.status === 'paused' ? ' off' : '')} data-c=${p.color}><button type="button" class="card-t" onClick=${() => setEdit(s)}><strong>${s.status === 'paused' ? 'Paused' : label(s.next, d)}</strong><b>${s.name}</b><small>${[s.qty, every(s).toLowerCase(), s.note].filter(Boolean).join(', ')}</small></button>${s.status !== 'paused' && html`<div class="card-a"><${Btn} icon="check" onClick=${() => roll(s, 'Marked as arrived')}>Arrived<//><${Btn} icon="skip-forward" onClick=${() => roll(s, 'Skipped here')}>Skip<//></div>`}</article>`)}</div>
   <p class="hint">Amazon has no way for other apps to read or change Subscribe & Save, so this is your own record. Skip or cancel on Amazon too. <a href="https://www.amazon.com/auto-deliveries" target="_blank" rel="noopener">Open Subscribe & Save</a></p></main>
  ${edit && html`<${FormSheet} title=${edit.id ? 'Edit subscription' : 'Add subscription'} value=${{ ...edit, rep: edit.rep || { every: edit.every, unit: edit.unit } }} fields=${f} onClose=${() => setEdit(null)} onSave=${v => edit.id ? save(edit.id, doc(v)) : create({ kind: 'sub', portal: p.id, ...doc(v) }, `${v.name} added`)} onDelete=${edit.id && (() => remove(edit.id, `${edit.name} deleted`))}/>`}`;
}
