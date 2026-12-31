import { store, changed, mergePatch } from './store.js';
import { demoData } from './demo-data.js';
import { fromText } from './shared/recipe.js';
import { uid } from './shared/voice.js';
const KEY = 'family-portal-demo-1';
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify({ docs: store.docs, events: store.events })); } catch {} };
export const resetDemo = () => { try { localStorage.removeItem(KEY); } catch {} location.reload(); };
export default {
  async start(today) {
    let saved; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
    const { docs, events } = saved?.docs?.length ? saved : demoData(today);
    changed({ docs, events, ready: true, auth: 'in', me: docs.find(d => d.kind === 'member') });
  },
  async write(ops) {
    let docs = store.docs;
    for (const { id, patch, del } of ops) {
      const i = docs.findIndex(d => d.id === id);
      docs = del ? docs.filter(d => d.id !== id) : i < 0 ? [...docs, mergePatch({ id }, patch)] : docs.with(i, mergePatch(docs[i], patch));
    }
    changed({ docs, me: docs.find(d => d.id === store.me?.id) || store.me }); persist();
  },
  async call(name, data) {
    if (name === 'addEvent') { changed({ events: [...store.events, { id: uid(), ...data, cal: data.calendarName, color: data.color }] }); persist(); return {}; }
    throw new Error({ importRecipe: 'Importing from a link starts working once the portal is live. In this preview, paste the recipe text instead.' }[name] || 'This starts working once the portal is live.');
  },
  async addPerson({ name, color }) { await this.write([{ id: uid(), patch: { kind: 'member', name: name.trim(), color, order: 9 } }]); },
  async invite() {},
  async signIn() {}, async signOut() {}, async startHousehold() {},
  async pushState() { return { state: 'off' }; },
  async pushOn() { throw new Error('Notifications start working once the portal is live and installed on your phone.'); },
};
