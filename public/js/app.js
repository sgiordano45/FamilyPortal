import { render } from './vendor-preact.js';
import { html, useState, useEffect, useStore, Icon, Btn, FormSheet, go } from './ui.js';
import { store, boot, get, portals, auth, onToast, isDemo } from './store.js';
import { TodayView } from './views/today.js';
import { ListView } from './views/list.js';
import { TasksView } from './views/tasks.js';
import { CareView, SubsView } from './views/care.js';
import { RecipesView, MealsView } from './views/food.js';
import { CalendarView } from './views/calendar.js';
import { ProjectView } from './views/project.js';
import { AllView, PrefsView } from './views/prefs.js';

const VIEWS = { list: ListView, tasks: TasksView, care: CareView, subs: SubsView, recipes: RecipesView, meals: MealsView, calendar: CalendarView, project: ProjectView };
const route = () => { try { return decodeURIComponent(location.hash.slice(1)) || 'today'; } catch { return 'today'; } };

function Toast() {
  const [t, set] = useState(null);
  useEffect(() => { let timer; onToast(x => { clearTimeout(timer); set(x); timer = setTimeout(() => set(null), 5000); }); }, []);
  return html`<div class="toast-at" role="status" popover="manual" ref=${el => { if (!el?.showPopover) return; if (t && !el.matches(':popover-open')) el.showPopover(); else if (t) { el.hidePopover(); el.showPopover(); } else if (el.matches(':popover-open')) el.hidePopover(); }}>${t && html`<div class="toast"><span>${t.text}</span>${t.undo && html`<button type="button" onClick=${() => { t.undo(); set(null); }}>Undo</button>`}</div>`}</div>`;
}
function Nav({ r }) {
  const ps = portals(), id = r.startsWith('p-') ? r.slice(2).split('--')[0] : r, g = ps.find(p => p.slug === 'grocery') || ps[0], t = ps.find(p => p.slug === 'short') || ps[1], c = ps.find(p => p.type === 'calendar') || ps[2];
  const tab = (to, icon, name, on, cls = '') => html`<a href=${'#' + to} class=${cls} aria-current=${on ? 'page' : null}><${Icon} n=${icon}/><span>${name}</span></a>`;
  const main = [g, t, c].filter(Boolean);
  return html`<nav aria-label="Main"><div class="nav-m">${tab('today', 'sun', 'Today', r === 'today')}${main.map(p => tab('p-' + p.id, p.icon, p.name, id === p.id))}${tab('all', 'layout-grid', 'All', r === 'all' || r === 'prefs' || (r.startsWith('p-') && !main.some(p => p.id === id)))}</div>
   <div class="nav-w">${tab('today', 'sun', 'Today', r === 'today')}${ps.map(p => tab('p-' + p.id, p.icon, p.name, id === p.id))}${tab('all', 'layout-grid', 'All portals', r === 'all')}${tab('prefs', 'settings', 'Settings', r === 'prefs')}</div></nav>`;
}
function Gate() {
  const [setup, setSetup] = useState(false), [err, setErr] = useState('');
  const act = f => async () => { setErr(''); try { await f(); } catch (e) { setErr(e.message); } };
  return html`<div class="gate"><div><h1>Family portal</h1>${store.auth === 'out' ? html`<p>Lists, plans and reminders for your household.</p><${Btn} kind="main" onClick=${act(() => auth.signIn())}>Sign in with Google<//>` : store.auth === 'new' ? html`<p>Set up your household. Only the Google accounts you list can get in.</p><${Btn} kind="main" onClick=${() => setSetup(true)}>Set up the household<//>` : store.auth === 'denied' ? html`<p>${store.user?.email} isn't part of a household here yet. Ask to be invited, or sign in with a different account.</p><${Btn} onClick=${() => auth.signOut()}>Use another account<//>` : store.auth === 'setup' ? html`<p>The database isn't ready. Its access rules still need to be installed.</p><${Btn} onClick=${() => location.reload()}>Try again<//>` : store.auth === 'wait' ? null : html`<p>Opening…</p>`}${(err || store.error) && html`<p class="err" role="alert">${err || store.error}</p>`}</div>
  ${setup && html`<${FormSheet} title="Your household" value=${{ name1: store.user?.displayName?.split(' ')[0] || '' }} saveText="Create" fields=${[{ k: 'name1', label: 'Your name', need: true }, { k: 'name2', label: "Your partner's name", need: true }, { k: 'email2', label: "Your partner's Google email", type: 'email', need: true }]} onClose=${() => setSetup(false)} onSave=${v => { act(() => auth.start(v))(); }}/>`}</div>`;
}
function App() {
  useStore(); const [r, setR] = useState(route());
  useEffect(() => { const f = () => { setR(route()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  // Roll "today" over when the app is reopened on a later day.
  useEffect(() => { const f = () => { if (!document.hidden) setR(x => x + ''), store.docs = [...store.docs]; }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  if (store.auth !== 'in' || !store.ready) return html`<${Gate}/><${Toast}/>`;
  const [pid, sub] = r.startsWith('p-') ? r.slice(2).split('--') : [], p = pid && get(pid), V = p && VIEWS[p.type];
  return html`<${Nav} r=${r}/><div class="page">${V ? html`<${V} key=${p.id} p=${p} sub=${sub}/>` : r === 'all' ? html`<${AllView}/>` : r === 'prefs' ? html`<${PrefsView}/>` : html`<${TodayView}/>`}</div>${r === 'today' ? html`<a class="gear" href="#prefs" aria-label="Settings"><${Icon} n="settings"/></a>` : null}<${Toast}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
boot().catch(e => { store.error = 'The portal could not open. Check your connection and reload.'; console.error(e); render(html`<${App}/>`, document.getElementById('app')); });
if (!isDemo && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.error);
