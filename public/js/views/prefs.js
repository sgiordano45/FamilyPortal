import { html, useState, useEffect, Head, Btn, Icon, Field, FormSheet, Sheet, AddBar, copy, plural } from '../ui.js';
import { store, kind, members, portals, settings, save, create, commit, remove, call, auth, notify, isDemo } from '../store.js';
import { TEMPLATES, COLORS, PEOPLE } from '../shared/templates.js';
import { DAYS, today, addUnit } from '../shared/dates.js';
import { Tiles } from './today.js';
import { sectionFor } from '../shared/aisles.js';
import { uid, go } from '../app-util.js';

export function newPortal(t, v) {
  const id = uid(), ops = [{ id, patch: { kind: 'portal', slug: '', type: t.type, name: v.name.trim(), icon: t.icon, color: v.color, order: Math.max(0, ...kind('portal').map(p => p.order || 0)) + 1, ...(t.blocks ? { blocks: t.blocks, itemsTitle: t.itemsTitle || '', targetTitle: t.targetTitle || '', target: v.target || '', notes: '' } : {}), ...(t.sections ? { sections: t.sections } : {}), ...(t.profile ? { profile: true } : {}) } }];
  (t.tasks || []).forEach(title => ops.push({ id: uid(), patch: { kind: 'task', portal: id, title, due: '', who: '', done: false } }));
  (t.items || []).forEach((name, i) => ops.push({ id: uid(), patch: { kind: 'item', portal: id, name, qty: '', section: '', checked: false, staple: false, sort: i } }));
  (t.care || []).forEach(([name, every, unit]) => ops.push({ id: uid(), patch: { kind: 'care', portal: id, name, every, unit, next: addUnit(today(), every, unit) } }));
  commit(ops, `${v.name} created`); go('p-' + id);
}
const colorField = { k: 'color', label: 'Color', type: 'pick', options: COLORS.map(c => [c, c.charAt(0).toUpperCase() + c.slice(1), c]) };
export function AllView() {
  const [pick, setPick] = useState(null), [manage, setManage] = useState(false), [edit, setEdit] = useState(null);
  const live = portals(), old = kind('portal').filter(p => p.archived);
  const mv = (i, d) => { const a = [...live]; if (!a[i + d]) return; [a[i], a[i + d]] = [a[i + d], a[i]]; commit(a.map((p, n) => ({ id: p.id, patch: { order: n } }))); };
  const erase = p => commit([...store.docs.filter(d => d.portal === p.id).map(d => ({ id: d.id, del: true })), { id: p.id, del: true }], `${p.name} deleted`);
  return html`<${Head} title="All portals" sub=${plural(live.length, 'portal')}><${Btn} kind="solid" icon="pencil" onClick=${() => setManage(!manage)}>${manage ? 'Done' : 'Arrange'}<//><${Btn} kind="solid" icon="settings" label="Settings" onClick=${() => go('prefs')}/><//>
  <main class="wrap">${manage ? html`<ul class="edit-list">${live.map((p, i) => html`<li key=${p.id}><span class="dot" data-c=${p.color}><${Icon} n=${p.icon}/></span><button type="button" class="line" onClick=${() => setEdit(p)}><b>${p.name}</b></button><${Btn} icon="chevron-up" label=${`Move ${p.name} up`} disabled=${!i} onClick=${() => mv(i, -1)}/><${Btn} icon="chevron-down" label=${`Move ${p.name} down`} disabled=${i === live.length - 1} onClick=${() => mv(i, 1)}/><${Btn} icon="archive" label=${`Archive ${p.name}`} onClick=${() => save(p.id, { archived: true }, `${p.name} archived`)}/></li>`)}</ul>` : html`<${Tiles} list=${live}/>`}
   <h2 class="h">Start a new portal</h2><div class="temps">${TEMPLATES.map(t => html`<button type="button" key=${t.key} data-c=${t.color} onClick=${() => setPick(t)}><span class="dot" data-c=${t.color}><${Icon} n=${t.icon}/></span><b>${t.name}</b><small>${t.hint}</small></button>`)}</div>
   ${old.length > 0 && html`<h2 class="h">Archived</h2><ul class="edit-list">${old.map(p => html`<li key=${p.id}><span class="dot" data-c=${p.color}><${Icon} n=${p.icon}/></span><b class="line">${p.name}</b><${Btn} icon="undo-2" onClick=${() => save(p.id, { archived: false }, `${p.name} is back`)}>Restore<//><${Btn} icon="trash-2" kind="danger" label=${`Delete ${p.name} for good`} onClick=${() => erase(p)}/></li>`)}</ul>`}</main>
  ${pick && html`<${FormSheet} title=${pick.name} saveText="Create portal" value=${{ name: pick.key === 'project' ? '' : pick.name, color: pick.color }} fields=${[{ k: 'name', label: 'Name', need: true, placeholder: 'New deck' }, ...(pick.targetTitle ? [{ k: 'target', label: pick.targetTitle, type: 'date' }] : []), colorField]} onClose=${() => setPick(null)} onSave=${v => newPortal(pick, v)}/>`}
  ${edit && html`<${FormSheet} title="Edit portal" value=${edit} fields=${[{ k: 'name', label: 'Name', need: true }, colorField]} onClose=${() => setEdit(null)} onSave=${v => save(edit.id, { name: v.name.trim(), color: v.color })}/>`}`;
}
function Siri() {
  const [tok, setTok] = useState(null), [busy, setBusy] = useState(false);
  const make = async () => { setBusy(true); try { setTok(await call('createVoiceKey', {})); } catch (e) { notify(e.message); } setBusy(false); };
  return html`<section class="set"><h2>Siri</h2><p>Make one Shortcut per phone, then say "Hey Siri, family list" and speak naturally: "milk and eggs", "paper towels to wholesale", "remind me to call the vet by Friday", "mark heartworm pill done".</p>
  ${tok ? html`<ol class="steps"><li>In Shortcuts, tap + and name it <b>Family list</b>.</li><li>Add <b>Dictate Text</b>.</li><li>Add <b>Get Contents of URL</b> and paste this address:<code>${tok.url}</code><${Btn} icon="copy" onClick=${async () => notify(await copy(tok.url) ? 'Copied' : 'Select the text to copy it')}>Copy address<//></li><li>Set Method to <b>POST</b>, Request Body to <b>JSON</b>, and add two text fields: <b>key</b> with the value below, and <b>text</b> with the <b>Dictated Text</b> variable.<code>${tok.key}</code><${Btn} icon="copy" onClick=${async () => notify(await copy(tok.key) ? 'Copied' : 'Select the text to copy it')}>Copy key<//></li><li>Add <b>Speak Text</b> with <b>Contents of URL</b>.</li></ol><p class="hint">The key is shown once. Making a new one turns the old one off.</p>` : html`<${Btn} icon="mic" disabled=${busy} onClick=${make}>Set up Siri on this phone<//>`}</section>`;
}
function Google() {
  const [list, setList] = useState(null), [busy, setBusy] = useState('');
  const run = (k, f) => async () => { setBusy(k); try { await f(); } catch (e) { notify(e.message); } setBusy(''); };
  const load = run('load', async () => setList((await call('listCalendars', {})).calendars));
  const shown = store.calendars, on = c => shown.some(x => x.id === c.id && x.account === c.account);
  const flip = c => run('save', async () => { const next = on(c) ? shown.filter(x => !(x.id === c.id && x.account === c.account)) : [...shown, { ...c, color: PEOPLE[shown.length % PEOPLE.length] }]; await call('chooseCalendars', { calendars: next }); });
  return html`<section class="set"><h2>Google Calendar</h2><p>Connect each account once, then choose which calendars everyone sees. They refresh every 15 minutes.</p><div class="tools"><${Btn} icon="link" onClick=${run('go', async () => { location.href = (await call('googleStart', {})).url; })}>Connect a Google account<//><${Btn} disabled=${!!busy} onClick=${load}>${busy === 'load' ? 'Loading…' : 'Choose calendars'}<//></div>${store.calendarProblem && html`<p class="err">${store.calendarProblem}</p>`}${list && (list.length ? html`<ul class="plain">${list.map(c => html`<li><${Field} f=${{ k: 'cal-' + c.id, label: c.name, type: 'toggle', hint: c.account }} v=${on(c)} set=${flip(c)}/></li>`)}</ul>` : html`<p>No accounts are connected yet.</p>`)}</section>`;
}
function Friends() {
  if (!store.owner) return null;
  const run = (e, on) => auth.invite(e, on).then(() => notify(on ? `${e} can now start a household` : `Invite for ${e} removed`)).catch(x => notify(x.message));
  return html`<section class="set"><h2>Friends</h2><p>Invite a friend to start their own household here. They can't see yours, and you can't see theirs. Send them this page's address after adding them.</p><${AddBar} placeholder="Their Google email" button="Invite" onAdd=${t => { run(t, true); }}/><ul class="plain">${store.invites.map(e => html`<li><span class="line">${e}<${Btn} icon="x" label=${`Remove invite for ${e}`} onClick=${() => run(e, false)}/></span></li>`)}</ul></section>`;
}
export function PrefsView() {
  const s = settings(), set = (k, v) => save('settings', { kind: 'settings', [k]: v }), [m, setM] = useState(null), [busy, setBusy] = useState(false), [add, setAdd] = useState(false);
  const backup = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(store.docs, null, 1)], { type: 'application/json' })); a.download = `family-portal-${today()}.json`; a.click(); };
  return html`<${Head} title="Settings"/><main class="wrap sets">
   <section class="set"><h2>Family</h2><ul class="plain">${members().map(x => html`<li><button type="button" class="line" onClick=${() => setM(x)}><span class="who" data-c=${x.color}>${x.name}</span><small>${x.email || ''}</small><${Icon} n="pencil" size=${18}/></button></li>`)}</ul><${Btn} icon="plus" onClick=${() => setAdd(true)}>Add a person<//></section>
   <${Friends}/>
   <section class="set"><h2>Digests</h2><${Field} f=${{ k: 'daily', label: 'Daily digest', type: 'toggle', hint: "Today's events, to-dos, care and dinner" }} v=${s.daily !== false} set=${v => set('daily', v)}/>${s.daily !== false && html`<${Field} f=${{ k: 'dailyAt', label: 'Send at', type: 'time' }} v=${s.dailyAt || '07:00'} set=${v => v && set('dailyAt', v)}/>`}<${Field} f=${{ k: 'weekly', label: 'Weekly digest', type: 'toggle', hint: 'The next 7 days, plus dinners still open' }} v=${s.weekly !== false} set=${v => set('weekly', v)}/>${s.weekly !== false && html`<div class="row2"><${Field} f=${{ k: 'weeklyDay', label: 'Day', type: 'select', options: DAYS.map((d, i) => [String(i), d]) }} v=${String(s.weeklyDay ?? 0)} set=${v => set('weeklyDay', +v)}/><${Field} f=${{ k: 'weeklyAt', label: 'Send at', type: 'time' }} v=${s.weeklyAt || '17:00'} set=${v => v && set('weeklyAt', v)}/></div>`}
    <${Field} f=${{ k: 'email', label: 'Also send by email', type: 'toggle' }} v=${s.email} set=${v => set('email', v)}/><${Btn} icon="bell" disabled=${busy} onClick=${async () => { setBusy(true); try { await auth.pushOn(); notify('Notifications are on for this device'); } catch (e) { notify(e.message); } setBusy(false); }}>Turn on notifications here<//><p class="hint">On iPhone, first add the portal to your Home Screen and open it from there.</p></section>
   <${Google}/><${Siri}/>
   <section class="set"><h2>Your data</h2>${isDemo ? html`<p>This preview keeps its sample data in this browser.</p><${Btn} icon="undo-2" onClick=${async () => (await import('../backend-demo.js')).resetDemo()}>Reset the sample data<//>` : html`<div class="tools"><${Btn} icon="download" onClick=${backup}>Download a backup<//><${Btn} onClick=${() => auth.signOut()}>Sign out<//></div>`}</section></main>
  ${add && html`<${FormSheet} title="Add a person" value=${{ color: 'green' }} saveText="Add" fields=${[{ k: 'name', label: 'Name', need: true }, ...(isDemo ? [] : [{ k: 'email', label: 'Google email', type: 'email', need: true, hint: 'They sign in with this and see everything in your household.' }]), { k: 'color', label: 'Color', type: 'pick', options: PEOPLE.map(c => [c, c.charAt(0).toUpperCase() + c.slice(1), c]) }]} onClose=${() => setAdd(false)} onSave=${v => { auth.addPerson(v).then(() => notify(`${v.name} added`)).catch(e => notify(e.message)); }}/>`}
  ${m && html`<${FormSheet} title="Edit person" value=${m} fields=${[{ k: 'name', label: 'Name', need: true }, { k: 'color', label: 'Color', type: 'pick', options: PEOPLE.map(c => [c, c.charAt(0).toUpperCase() + c.slice(1), c]) }]} onClose=${() => setM(null)} onSave=${v => save(m.id, { name: v.name.trim(), color: v.color })}/>`}`;
}
