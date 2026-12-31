import * as fb from './vendor-firebase.js';
import { firebaseConfig, vapidKey, region, emulators } from '../firebase-config.js';
import { store, changed } from './store.js';
import { starterPortals } from './demo-data.js';

const app = fb.initializeApp(firebaseConfig);
const auth = fb.getAuth(app), fns = fb.getFunctions(app, region);
// Everything is cached on the device, so lists open and can be checked off with no signal in the store.
const db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
if (emulators) { fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); fb.connectFirestoreEmulator(db, '127.0.0.1', 8080); fb.connectFunctionsEmulator(fns, '127.0.0.1', 5001); }
const at = (...path) => fb.doc(db, ...path), households = fb.collection(db, 'households');
let home = null, stops = [];
const ref = id => fb.doc(home, 'docs', id);
const newId = () => fb.doc(households).id;

function listen(user, hid) {
  stops.forEach(f => f()); home = at('households', hid);
  const docsRef = fb.collection(home, 'docs');
  const lost = e => { console.error(e); if (e.code === 'permission-denied') changed({ auth: 'denied', ready: false }); };
  stops = [
    fb.onSnapshot(docsRef, snap => {
      if (snap.metadata.fromCache && snap.empty) return;
      const docs = snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(d => d.kind);
      changed({ docs, ready: true, auth: 'in', me: docs.find(d => d.kind === 'member' && d.email === user.email.toLowerCase()) || null });
    }, lost),
    fb.onSnapshot(fb.doc(home, 'shared', 'calendar'), s => { const c = s.data() || {}; changed({ events: c.events || [], calendars: c.calendars || [], calendarProblem: c.problem || '' }); }, lost),
  ];
}
const can = p => p.then(d => d.exists(), e => { if (e.code === 'permission-denied') return false; throw e; });
async function enter(user) {
  stops.forEach(f => f()); stops = [];
  if (!user) return changed({ auth: 'out', user: null, docs: [], events: [], calendars: [], invites: [], owner: false, ready: false });
  changed({ user, error: '' });
  const email = user.email.toLowerCase(), key = 'home-' + user.uid;
  try {
    const mine = (await fb.getDocs(fb.query(households, fb.where('emails', 'array-contains', email)))).docs.sort((a, b) => (a.data().created || '').localeCompare(b.data().created || ''));
    if (mine.length) { localStorage.setItem(key, mine[0].id); listen(user, mine[0].id); }
    const owned = await fb.getDoc(at('config', 'main')).then(d => d.exists() ? 'me' : 'nobody', e => { if (e.code === 'permission-denied') return 'other'; throw e; });
    if (owned === 'me') { changed({ owner: true }); stops.push(fb.onSnapshot(fb.collection(db, 'invites'), s => changed({ invites: s.docs.map(d => d.id) }), console.error)); }
    if (!mine.length) changed({ auth: owned !== 'other' || await can(fb.getDoc(at('invites', email))) ? 'new' : 'denied', first: owned === 'nobody' });
  } catch (e) {
    console.error(e);
    // Anyone signed in may look for their own household, so a refusal means the rules aren't in place.
    if (e.code === 'permission-denied') return changed({ auth: 'setup' });
    const saved = localStorage.getItem(key);
    if (saved) { if (!store.ready) listen(user, saved); } else changed({ auth: 'wait', error: "You're offline. Open the portal again when you're connected." });
  }
}
async function device(reg) {
  const token = await fb.getToken(fb.getMessaging(app), { vapidKey, serviceWorkerRegistration: reg });
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))].slice(0, 10).map(b => b.toString(16).padStart(2, '0')).join('');
  return { token, id: 'device-' + hash };
}
const deviceName = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (/Mac/.test(u) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? 'Android phone' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'PC' : 'computer'; };
const MESSAGES = { 'auth/invalid-credential': "Google sign-in is set up with an old key. The portal's owner needs to update the Google client secret in Firebase (auth/invalid-credential).", 'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups and try again.', 'auth/unauthorized-domain': "This web address isn't on the Firebase project's list of authorized domains yet." };
export default {
  async start() { fb.onAuthStateChanged(auth, enter); },
  async signIn() {
    try { await fb.signInWithPopup(auth, new fb.GoogleAuthProvider()); }
    catch (e) { console.error(e); if (!/popup-closed|cancelled/.test(e.code)) throw new Error(MESSAGES[e.code] || `Sign-in didn't work (${e.code || e.message}).`); }
  },
  signOut: () => fb.signOut(auth),
  async startHousehold({ name1, name2, email2 }) {
    const mine = store.user.email.toLowerCase(), other = email2.trim().toLowerCase();
    if (mine === other) throw new Error("Enter your partner's email, not your own.");
    if (store.first) { await fb.setDoc(at('config', 'main'), { owner: mine }); }
    const hid = newId(); home = at('households', hid);
    await fb.setDoc(home, { emails: [mine, other], created: new Date().toISOString() });
    const b = fb.writeBatch(db), put = ({ id, ...d }) => b.set(ref(id), d);
    put({ id: 'member-1', kind: 'member', name: name1.trim(), email: mine, color: 'blue', order: 0 });
    put({ id: 'member-2', kind: 'member', name: name2.trim(), email: other, color: 'coral', order: 1 });
    put({ id: 'settings', kind: 'settings', daily: true, dailyAt: '07:00', weekly: true, weeklyDay: 0, weeklyAt: '17:00', email: true, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
    starterPortals().forEach(put);
    await b.commit(); await enter(store.user);
  },
  async addPerson({ name, email, color }) {
    const e = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) throw new Error('Enter their Google email address.');
    await fb.setDoc(home, { emails: fb.arrayUnion(e) }, { merge: true });
    await fb.setDoc(ref('member-' + newId()), { kind: 'member', name: name.trim(), email: e, color, order: 9 });
  },
  async invite(email, on) {
    const e = email.trim().toLowerCase(), b = fb.writeBatch(db);
    if (!/^\S+@\S+\.\S+$/.test(e)) throw new Error('Enter their Google email address.');
    if (on) b.set(at('invites', e), { on: true }); else b.delete(at('invites', e));
    await b.commit();
  },
  async write(ops) {
    // Not awaited one by one: offline, a commit waits for the connection while the screen updates at once.
    const jobs = [];
    for (let i = 0; i < ops.length; i += 400) {
      const b = fb.writeBatch(db);
      for (const { id, patch, del } of ops.slice(i, i + 400)) del ? b.delete(ref(id)) : b.set(ref(id), Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined).map(([k, v]) => [k, v === null ? fb.deleteField() : v])), { merge: true });
      jobs.push(b.commit());
    }
    await Promise.all(jobs);
  },
  async call(name, data) {
    try { return (await fb.httpsCallable(fns, name)({ ...data, hid: home.id })).data; }
    catch (e) { throw new Error(['functions/internal', 'functions/unavailable', 'functions/not-found'].includes(e.code) ? "The server didn't answer. Check your connection and try again." : e.message); }
  },
  async pushOn() {
    if (!(await fb.isSupported()) || !('Notification' in self)) throw new Error('On iPhone, add the portal to your Home Screen, open it from there, then try again.');
    if (await Notification.requestPermission() !== 'granted') throw new Error("Notifications are blocked for this app in your device's settings.");
    const { id, token } = await device(await navigator.serviceWorker.ready);
    await this.write([{ id, patch: { kind: 'device', member: store.me?.id || '', token, name: deviceName() } }]);
    return { state: 'granted', id };
  },
  /** What this device can do now, without asking for anything. `id` is set when it has a push address. */
  async pushState() {
    if (!('Notification' in self) || !(await fb.isSupported())) return { state: 'unsupported' };
    if (Notification.permission === 'denied') return { state: 'blocked' };
    // Only looks up an address that already exists, so opening Settings never creates one.
    const reg = await navigator.serviceWorker.getRegistration();
    if (Notification.permission !== 'granted' || !(await reg?.pushManager.getSubscription())) return { state: 'off' };
    const { id } = await device(reg), doc = store.docs.find(d => d.id === id);
    if (doc && !doc.name) await this.write([{ id, patch: { name: deviceName() } }]);
    return { state: 'granted', id };
  },
};
