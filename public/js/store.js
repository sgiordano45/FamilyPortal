// The app reads one flat list of documents and writes small patches. Where they are kept is the backend's job.
import { firebaseConfig } from '../firebase-config.js';
import { today } from './shared/dates.js';
import { uid } from './shared/voice.js';
export { uid };

export const isDemo = !firebaseConfig;
export const store = { ready: false, auth: 'loading', docs: [], events: [], calendars: [], me: null, household: null, error: '', invites: [], owner: false };
const subs = new Set();
export const subscribe = f => (subs.add(f), () => subs.delete(f));
let queued = false;
export function changed(part) {
  Object.assign(store, part);
  if (queued) return; queued = true;
  queueMicrotask(() => { queued = false; subs.forEach(f => f()); });
}
export const get = id => store.docs.find(d => d.id === id);
export const kind = (k, portal) => store.docs.filter(d => d.kind === k && (!portal || d.portal === portal));
export const portals = () => kind('portal').filter(p => !p.archived).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
export const members = () => kind('member').sort((a, b) => (a.order ?? 9) - (b.order ?? 9));
export const settings = () => get('settings') || {};

export function mergePatch(old, patch) {
  const d = { ...old, ...patch };
  for (const k in patch) if (patch[k] === null) delete d[k];
  return d;
}
let backend, toast = () => {};
export const onToast = f => { toast = f; };
export const notify = (text, undo) => toast({ text, undo, key: Math.random() });

/** ops: [{id, patch}] or [{id, del: true}]. A message shows a toast with Undo. */
export function commit(ops, message) {
  if (!ops.length) return;
  const back = ops.map(({ id, patch, del }) => {
    const old = get(id);
    if (del) return { id, patch: old && (({ id: _, ...rest }) => rest)(old) };
    if (!old) return { id, del: true };
    return { id, patch: Object.fromEntries(Object.keys(patch).map(k => [k, old[k] ?? null])) };
  }).filter(o => o.del || o.patch).reverse();
  backend.write(ops).catch(e => { console.error(e); notify("That change didn't save. Check that you're signed in, then try again."); });
  if (message) notify(message, () => backend.write(back));
}
export const save = (id, patch, message) => commit([{ id, patch }], message);
export const create = (patch, message) => { const id = uid(); commit([{ id, patch }], message); return id; };
export const remove = (id, message) => commit([{ id, del: true }], message);
export const call = (name, data) => backend.call(name, data);
export const auth = { signIn: () => backend.signIn(), signOut: () => backend.signOut(), start: d => backend.startHousehold(d), pushOn: () => backend.pushOn(), pushState: () => backend.pushState(), addPerson: v => backend.addPerson(v), invite: (e, on) => backend.invite(e, on) };

export async function boot() {
  backend = isDemo ? (await import('./backend-demo.js')).default : (await import('./backend-firebase.js')).default;
  await backend.start(today());
}
