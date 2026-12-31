import { html, useState, Head, Btn, Icon, FormSheet, Sheet, Empty, plural } from '../ui.js';
import { store, kind, commit, save, create, remove, get, uid } from '../store.js';
import { careDone } from '../shared/voice.js';
import { norm } from '../shared/items.js';
import { petsOf, petFor, careName, savePetOps, noun } from '../shared/pets.js';
import { PEOPLE } from '../shared/templates.js';
import { today, label, inline, addUnit, longDate } from '../shared/dates.js';

const every = c => c.every === 1 ? `Every ${c.unit}` : `Every ${c.every} ${c.unit}s`;
const PROFILE = [['breed', 'Breed'], ['birthday', 'Birthday', 'date'], ['weight', 'Weight'], ['food', 'Food and amount'], ['meds', 'Medications and doses'], ['allergies', 'Allergies'], ['vet', 'Vet name and phone'], ['er', 'Emergency vet and phone'], ['chip', 'Microchip number'], ['groomer', 'Groomer'], ['sitter', 'Sitter notes']];
const SHARED = ['vet', 'er', 'groomer', 'sitter'];
const fields = [{ k: 'name', label: 'What', need: true, placeholder: 'Heartworm pill' }, { k: 'rep', label: 'Repeat every', type: 'every' }, { k: 'next', label: 'Next due', type: 'date', need: true }, { k: 'note', label: 'Note', placeholder: 'With food' }];
export const logCare = c => { const patch = careDone(c, today(), store.me?.id); save(c.id, patch, `${careName(store.docs, c)} logged. Next: ${label(patch.next, today())}`); };

export function CareView({ p }) {
  const [edit, setEdit] = useState(null), [prof, setProf] = useState(null), [hist, setHist] = useState(null), [only, setOnly] = useState('');
  const pets = p.profile ? petsOf(store.docs, p) : [], many = pets.length > 1, one = many && pets.find(x => x.id === only), n = noun(p), Noun = n[0].toUpperCase() + n.slice(1);
  const d = today(), all = kind('care', p.id).sort((a, b) => (a.next || '9').localeCompare(b.next || '9'));
  const items = one ? all.filter(c => { const x = petFor(store.docs, c); return x.id === one.id || x.id === 'all'; }) : all;
  const due = items.filter(c => c.next <= d), later = items.filter(c => !(c.next <= d));
  const tag = c => { const x = petFor(store.docs, c); return x && (x.id === 'all' ? html`<span class="qty">${x.name}</span>` : html`<span class="who" data-c=${x.color}>${x.name}</span>`); };
  const row = c => html`<li key=${c.id} class="item"><button type="button" class="item-t" onClick=${() => setEdit(c)}><b>${c.name}</b>${tag(c)}<small class="meta"><span class=${c.next < d ? 'late' : ''}>${c.next < d ? 'Due ' : ''}${label(c.next, d)}</span><span>${every(c)}</span>${c.note && html`<span>${c.note}</span>`}${c.last && html`<span>Last ${inline(c.last, d)}${get(c.lastBy) ? ` by ${get(c.lastBy).name}` : ''}</span>`}</small></button>${c.log?.length > 0 && html`<${Btn} icon="clock" label=${`History of ${careName(store.docs, c)}`} onClick=${() => setHist(c)}/>`}<${Btn} kind=${c.next <= d ? 'main' : ''} label=${`Mark ${careName(store.docs, c)} done`} onClick=${() => logCare(c)}>Done<//></li>`;
  const toDoc = v => ({ name: v.name.trim(), every: v.rep?.every || 1, unit: v.rep?.unit || 'month', next: v.next, note: v.note || '' });
  const whose = ({ k: 'pet', label: `Which ${n}`, type: 'pick', options: [...pets.map(x => [x.id, x.name, x.color]), ['all', 'One for all of them'], ['each', 'Each gets their own']] });
  const saveCare = v => {
    if (!many) return edit.id ? save(edit.id, toDoc(v)) : create({ kind: 'care', portal: p.id, ...toDoc(v) }, `${v.name} added`);
    if (edit.id && v.pet !== 'each') return save(edit.id, { ...toDoc(v), pet: v.pet });
    if (edit.id) {
      // Splitting one job: this one keeps its history, and every other pet without the same job gets a copy.
      const own = pets.some(x => x.id === edit.pet) ? edit.pet : pets[0].id, rest = pets.filter(x => x.id !== own && !all.some(c => c.pet === x.id && norm(c.name) === norm(v.name)));
      return commit([{ id: edit.id, patch: { ...toDoc(v), pet: own } }, ...rest.map(x => ({ id: uid(), patch: { kind: 'care', portal: p.id, pet: x.id, ...toDoc(v) } }))], `${v.name} is now separate for each ${n}`);
    }
    commit((v.pet === 'each' ? pets.map(x => x.id) : [v.pet]).map(pet => ({ id: uid(), patch: { kind: 'care', portal: p.id, pet, ...toDoc(v) } })), `${v.name} added${v.pet === 'each' ? ` for ${pets.map(x => x.name).join(' and ')}` : ''}`);
  };
  const newPet = () => setProf({ color: PEOPLE.find(c => !pets.some(x => x.color === c)) || PEOPLE[0], ...(pets[0] ? Object.fromEntries(SHARED.map(k => [k, pets[0].info?.[k] || ''])) : {}) });
  const from = one || pets[0], copyable = prof && !prof.id && from && all.some(c => !c.pet || c.pet === from.id);
  const savePet = v => { const name = v.name.trim(); commit(savePetOps(store.docs, p, { id: prof.id, name, color: v.color, info: Object.fromEntries(PROFILE.map(([k]) => [k, v[k] || ''])) }, { copyFrom: v.copy ? from.id : '', newId: uid }), prof.id ? `${name} saved` : `${name} added`); };
  const dropPet = x => { setOnly(''); commit([...all.filter(c => c.pet === x.id).map(c => ({ id: c.id, del: true })), ...(x.old ? [{ id: p.id, patch: { info: null } }] : [{ id: x.id, del: true }])], `${x.name} removed`); };
  const card = x => { const filled = PROFILE.filter(([k]) => x.info?.[k]); return html`<section key=${x.id} class="aisle" data-c=${many ? x.color : p.color}><h2>${x.name}</h2><div class="facts">${filled.length ? html`<dl>${filled.map(([k, l, type]) => html`<div key=${k}><dt>${l}</dt><dd>${type === 'date' ? longDate(x.info[k]) : x.info[k]}</dd></div>`)}</dl>` : html`<p>Vet, food, medications and microchip in one place, ready to show a sitter.</p>`}<${Btn} icon="pencil" label=${`Edit ${x.name}'s details`} onClick=${() => setProf({ ...x.info, id: x.id, old: x.old, name: x.name, color: x.color })}>${filled.length ? 'Edit details' : 'Fill in details'}<//></div></section>`; };
  return html`<${Head} p=${p} sub=${due.length ? `${plural(due.length, 'thing')} due` : 'All caught up'}><${Btn} kind="solid" icon="plus" onClick=${() => setEdit({ pet: one?.id || (many ? 'each' : ''), rep: { every: 1, unit: 'month' }, next: addUnit(d, 1, 'month') })}>Add<//><//>
  <main class="wrap">${many && html`<div class="seg" role="group" aria-label=${`Show ${n}`}><button type="button" aria-pressed=${!one} onClick=${() => setOnly('')}>All ${n}s</button>${pets.map(x => html`<button type="button" key=${x.id} class="cal-b" data-c=${x.color} aria-pressed=${one?.id === x.id} onClick=${() => setOnly(x.id)}>${x.name}</button>`)}</div>`}
    ${!items.length && html`<${Empty} title="Nothing tracked yet">Add anything that repeats. Marking it done sets the next date.<//>`}
    <div class="aisles">${due.length > 0 && html`<section class="aisle" data-c=${p.color}><h2>Due now<span>${due.length}</span></h2><ul>${due.map(row)}</ul></section>`}${later.length > 0 && html`<section class="aisle" data-c=${p.color}><h2>Coming up</h2><ul>${later.map(row)}</ul></section>`}
    ${(one ? [one] : pets).map(card)}</div>
    ${p.profile && html`<div class="tools"><${Btn} icon="plus" onClick=${newPet}>${pets.length ? `Add another ${n}` : `Add your ${n}`}<//></div>`}</main>
  ${edit && html`<${FormSheet} title=${edit.id ? 'Edit' : 'Add something that repeats'} value=${{ ...edit, pet: edit.id && many ? petFor(store.docs, edit).id : edit.pet, rep: edit.rep || { every: edit.every, unit: edit.unit } }} fields=${many ? [fields[0], whose, ...fields.slice(1)] : fields} onClose=${() => setEdit(null)} onSave=${saveCare} onDelete=${edit.id && (() => remove(edit.id, `${careName(store.docs, edit)} deleted`))}/>`}
  ${prof && html`<${FormSheet} title=${prof.id ? `Edit ${prof.name}` : `Add a ${n}`} value=${prof} fields=${[{ k: 'name', label: 'Name', need: true }, { k: 'color', label: 'Color', type: 'pick', options: PEOPLE.map(c => [c, c[0].toUpperCase() + c.slice(1), c]) }, ...(copyable ? [{ k: 'copy', label: `Same care items as ${from.name}`, type: 'toggle', hint: 'Copies what repeats and when. You can change each one after.' }] : []), ...PROFILE.map(([k, l, type]) => ({ k, label: l, type }))]} onClose=${() => setProf(null)} onSave=${savePet} onDelete=${prof.id && pets.length > 1 && (() => dropPet(pets.find(x => x.id === prof.id)))}/>`}
  ${hist && html`<${Sheet} title=${careName(store.docs, hist)} onClose=${() => setHist(null)}><ul class="plain">${hist.log.map(l => html`<li>${label(l.date, d)}${get(l.by) ? `, ${get(l.by).name}` : ''}</li>`)}</ul><//>`}`;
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
