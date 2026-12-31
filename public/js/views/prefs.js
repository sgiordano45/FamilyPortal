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
  const [tok, setTok] = useState(null), [busy, setBusy] = useState(false), [open, setOpen] = useState(false);
  // Kept on the person, because the key is theirs: one of you finishing doesn't hide the steps from the other.
  const me = store.me, done = !!me?.siri, mark = on => { save(me.id, { siri: on }); setTok(null); setOpen(false); };
  if (done && !open) return html`<section class="set"><h2>Siri</h2><div class="row-b"><${Status} on>Set up for ${me.name}<//><${Btn} label="Show Siri setup" onClick=${() => setOpen(true)}>Show<//></div></section>`;
  const make = async () => { setBusy(true); try { setTok(await call('createVoiceKey', {})); } catch (e) { notify(e.message); } setBusy(false); };
  const cp = (v, label) => html`<${Btn} icon="copy" onClick=${async () => notify(await copy(v) ? 'Copied' : 'Select the text to copy it')}>${label}<//>`;
  return html`<section class="set"><h2>Siri</h2><p>Make one Shortcut per phone, then say "Hey Siri, family list" and speak naturally: "milk and eggs", "paper towels to wholesale", "remind me to call the vet by Friday", "mark heartworm pill done".</p>
  ${tok ? html`<ol class="steps"><li>In the Shortcuts app, tap + and rename the new shortcut <b>Family list</b>. Siri listens for that name.</li>
   <li>Search for <b>Get Contents of URL</b> and add it. Replace the gray <b>URL</b> with this address:<code>${tok.url}</code>${cp(tok.url, 'Copy address')}</li>
   <li>Tap the arrow next to the address. Set Method to <b>POST</b> and Request Body to <b>JSON</b>.</li>
   <li>Tap <b>Add new field</b>, then <b>Text</b>. Type <b>key</b> on the left, in lowercase, and paste this on the right:<code>${tok.key}</code>${cp(tok.key, 'Copy key')}</li>
   <li>Add a second Text field. Type <b>text</b> on the left and leave the right side empty for now.</li>
   <li>Search for <b>Speak Text</b> and add it. It should say <b>Speak Contents of URL</b>.</li>
   <li>Search for <b>Dictate Text</b>, add it, then press and hold it and drag it to the very top.</li>
   <li>Tap the empty right side of <b>text</b> and pick <b>Dictated Text</b> from the suggestions above the keyboard. It shows as a bubble with a microphone.</li>
   <li>Press play, allow what it asks for, and say "milk and eggs". Both should land on your grocery list.</li></ol><p class="hint">Keep this page open until you finish, because the key is shown once. Making a new one turns the old one off.</p>${me && html`<${Btn} kind="main" icon="check" onClick=${() => mark(true)}>Siri is set up<//>`}` : html`<${Btn} icon="mic" disabled=${busy} onClick=${make}>${done ? 'Make a new key' : 'Set up Siri on this phone'}<//><p class="hint">${done ? 'Your Shortcut stops working until you put the new key in it.' : 'Already working? Check it off below instead, because a new key turns your old one off.'}</p>${me && html`<div class="tools">${done ? html`<${Btn} onClick=${() => setOpen(false)}>Hide<//><${Btn} onClick=${() => mark(false)}>Not set up anymore<//>` : html`<${Btn} icon="check" onClick=${() => mark(true)}>Siri is set up<//>`}</div>`}`}</section>`;
}
const Status = ({ on, children }) => html`<p class=${'status' + (on ? ' on' : '')}><${Icon} n=${on ? 'check' : 'bell'} size=${20}/><span>${children}</span></p>`;
/** Notifications are set up per device, so this says what is true of the one in your hand. */
export function Push() {
  const [st, setSt] = useState({ state: 'checking' }), [busy, setBusy] = useState(false);
  useEffect(() => { auth.pushState().then(setSt, e => { console.error(e); setSt({ state: 'off' }); }); }, []);
  const devices = kind('device'), on = st.state === 'granted' && devices.some(d => d.id === st.id), rest = devices.filter(d => !on || d.id !== st.id);
  const owner = d => members().find(m => m.id === d.member)?.name || 'Someone';
  const turnOn = async () => { setBusy(true); try { setSt(await auth.pushOn()); notify('Notifications are on for this device'); } catch (e) { notify(e.message); } setBusy(false); };
  const turnOff = d => remove(d.id, `Notifications are off for ${d.name ? `${owner(d)}'s ${d.name}` : 'that device'}`);
  return html`<h3>Notifications</h3>${st.state === 'checking' ? html`<p class="hint">Checking this device…</p>` : on ? html`<div class="row-b"><${Status} on>On for this device<//><${Btn} onClick=${() => turnOff(devices.find(d => d.id === st.id))}>Turn off<//></div>`
    : st.state === 'unsupported' ? html`<${Status}>${/iPhone|iPad/.test(navigator.userAgent) ? 'Off here. Add the portal to your Home Screen and open it from there to turn them on.' : "This browser can't show notifications."}<//>`
    : st.state === 'blocked' ? html`<${Status}>Blocked on this device. Allow notifications for the portal in its settings.<//>`
    : html`<${Status}>Off for this device<//><${Btn} icon="bell" disabled=${busy} onClick=${turnOn}>${busy ? 'Turning on…' : 'Turn on for this device'}<//>`}
   ${rest.length > 0 && html`<p class="hint">${on ? 'Also on for' : 'On for'}</p><ul class="plain">${rest.map(d => html`<li key=${d.id}><span class="line"><span class="grow">${owner(d)}'s ${d.name || 'device'}</span><${Btn} icon="x" label=${`Turn off notifications for ${owner(d)}'s ${d.name || 'device'}`} onClick=${() => turnOff(d)}/></span></li>`)}</ul>`}`;
}
export function Google() {
  const [list, setList] = useState(null), [pick, setPick] = useState([]), [busy, setBusy] = useState('');
  const run = (k, f) => async () => { setBusy(k); try { await f(); } catch (e) { notify(e.message); } setBusy(''); };
  const shown = store.calendars, accounts = [...new Set(shown.map(c => c.account))];
  const load = run('load', async () => { const all = (await call('listCalendars', {})).calendars; setPick(store.calendars.map(c => c.id)); setList(all); });
  // Coming back from Google's sign-in, go straight to choosing.
  useEffect(() => { if (sessionStorage.getItem('google-back')) { sessionStorage.removeItem('google-back'); load(); } }, []);
  const connect = run('go', async () => { const { url } = await call('googleStart', {}); sessionStorage.setItem('google-back', '1'); location.href = url; });
  const done = run('save', async () => {
    const next = list.filter(c => pick.includes(c.id)).map(c => ({ ...c, color: shown.find(x => x.id === c.id)?.color || '' })), used = next.map(c => c.color);
    next.forEach((c, i) => { if (!c.color) used.push(c.color = PEOPLE.find(p => !used.includes(p)) || PEOPLE[i % PEOPLE.length]); });
    await call('chooseCalendars', { calendars: next }); setList(null); notify('Calendars updated');
  });
  const groups = (cals, row) => [...new Set(cals.map(c => c.account))].map(a => html`<h3 key=${a}>${a}</h3><ul class="plain">${cals.filter(c => c.account === a).map(row)}</ul>`);
  return html`<section class="set"><h2>Google Calendar</h2>${list ? html`${list.length ? html`<p>Turn on the calendars everyone should see.</p>${groups(list, c => html`<li key=${c.id}><${Field} f=${{ k: 'cal-' + c.id, label: c.name, type: 'toggle' }} v=${pick.includes(c.id)} set=${on => setPick(p => on ? [...p, c.id] : p.filter(x => x !== c.id))}/></li>`)}` : html`<p>No Google account is connected yet.</p>`}<div class="tools">${list.length > 0 && html`<${Btn} kind="main" disabled=${!!busy} onClick=${done}>${busy === 'save' ? 'Saving…' : 'Save calendars'}<//>`}<${Btn} disabled=${busy === 'save'} onClick=${() => setList(null)}>${list.length ? 'Cancel' : 'Close'}<//></div>`
   : shown.length ? html`<${Status} on>Syncing ${plural(shown.length, 'calendar')} from ${plural(accounts.length, 'account')}. They refresh every 15 minutes.<//>${groups(shown, c => html`<li key=${c.id}><span class="line"><span class="dot s" data-c=${c.color}></span>${c.name}</span></li>`)}`
   : html`<p>Connect an account, then choose which calendars everyone sees.</p>`}
   ${store.calendarProblem && html`<p class="err">${store.calendarProblem}</p>`}
   ${!list && html`<div class="tools">${shown.length > 0 && html`<${Btn} icon="pencil" disabled=${!!busy} onClick=${load}>${busy === 'load' ? 'Loading…' : 'Change calendars'}<//>`}<${Btn} icon="link" disabled=${!!busy} onClick=${connect}>${shown.length ? 'Connect another account' : 'Connect a Google account'}<//>${!shown.length && html`<${Btn} disabled=${!!busy} onClick=${load}>${busy === 'load' ? 'Loading…' : 'Choose calendars'}<//>`}</div>`}</section>`;
}
function Friends() {
  if (!store.owner) return null;
  const run = (e, on) => auth.invite(e, on).then(() => notify(on ? `${e} can now start a household` : `Invite for ${e} removed`)).catch(x => notify(x.message));
  return html`<section class="set"><h2>Friends</h2><p>Invite a friend to start their own household here. They can't see yours, and you can't see theirs. Send them this page's address after adding them.</p><${AddBar} placeholder="Their Google email" button="Invite" onAdd=${t => { run(t, true); }}/><ul class="plain">${store.invites.map(e => html`<li><span class="line">${e}<${Btn} icon="x" label=${`Remove invite for ${e}`} onClick=${() => run(e, false)}/></span></li>`)}</ul></section>`;
}
export function PrefsView() {
  const s = settings(), set = (k, v) => save('settings', { kind: 'settings', [k]: v }), [m, setM] = useState(null), [add, setAdd] = useState(false);
  const backup = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(store.docs, null, 1)], { type: 'application/json' })); a.download = `family-portal-${today()}.json`; a.click(); };
  return html`<${Head} title="Settings"/><main class="wrap sets">
   <section class="set"><h2>Family</h2><ul class="plain">${members().map(x => html`<li><button type="button" class="line" onClick=${() => setM(x)}><span class="who" data-c=${x.color}>${x.name}</span><small>${x.email || ''}</small><${Icon} n="pencil" size=${18}/></button></li>`)}</ul><${Btn} icon="plus" onClick=${() => setAdd(true)}>Add a person<//></section>
   <${Friends}/>
   <section class="set"><h2>Digests</h2><${Field} f=${{ k: 'daily', label: 'Daily digest', type: 'toggle', hint: "Today's events, to-dos, care and dinner" }} v=${s.daily !== false} set=${v => set('daily', v)}/>${s.daily !== false && html`<${Field} f=${{ k: 'dailyAt', label: 'Send at', type: 'time' }} v=${s.dailyAt || '07:00'} set=${v => v && set('dailyAt', v)}/>`}<${Field} f=${{ k: 'weekly', label: 'Weekly digest', type: 'toggle', hint: 'The next 7 days, plus dinners still open' }} v=${s.weekly !== false} set=${v => set('weekly', v)}/>${s.weekly !== false && html`<div class="row2"><${Field} f=${{ k: 'weeklyDay', label: 'Day', type: 'select', options: DAYS.map((d, i) => [String(i), d]) }} v=${String(s.weeklyDay ?? 0)} set=${v => set('weeklyDay', +v)}/><${Field} f=${{ k: 'weeklyAt', label: 'Send at', type: 'time' }} v=${s.weeklyAt || '17:00'} set=${v => v && set('weeklyAt', v)}/></div>`}
    <${Field} f=${{ k: 'email', label: 'Also send by email', type: 'toggle' }} v=${s.email} set=${v => set('email', v)}/><${Push}/></section>
   <${Google}/><${Siri}/>
   <section class="set"><h2>Your data</h2>${isDemo ? html`<p>This preview keeps its sample data in this browser.</p><${Btn} icon="undo-2" onClick=${async () => (await import('../backend-demo.js')).resetDemo()}>Reset the sample data<//>` : html`<div class="tools"><${Btn} icon="download" onClick=${backup}>Download a backup<//><${Btn} onClick=${() => auth.signOut()}>Sign out<//></div>`}</section></main>
  ${add && html`<${FormSheet} title="Add a person" value=${{ color: 'green' }} saveText="Add" fields=${[{ k: 'name', label: 'Name', need: true }, ...(isDemo ? [] : [{ k: 'email', label: 'Google email', type: 'email', need: true, hint: 'They sign in with this and see everything in your household.' }]), { k: 'color', label: 'Color', type: 'pick', options: PEOPLE.map(c => [c, c.charAt(0).toUpperCase() + c.slice(1), c]) }]} onClose=${() => setAdd(false)} onSave=${v => { auth.addPerson(v).then(() => notify(`${v.name} added`)).catch(e => notify(e.message)); }}/>`}
  ${m && html`<${FormSheet} title="Edit person" value=${m} fields=${[{ k: 'name', label: 'Name', need: true }, { k: 'color', label: 'Color', type: 'pick', options: PEOPLE.map(c => [c, c.charAt(0).toUpperCase() + c.slice(1), c]) }]} onClose=${() => setM(null)} onSave=${v => save(m.id, { name: v.name.trim(), color: v.color })}/>`}`;
}
