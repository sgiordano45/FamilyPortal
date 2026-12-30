import * as fb from './vendor-firebase.js';
import { firebaseConfig, vapidKey, region, emulators } from '../firebase-config.js';
import { store, changed } from './store.js';
import { starterPortals } from './demo-data.js';

const app = fb.initializeApp(firebaseConfig);
const auth = fb.getAuth(app), fns = fb.getFunctions(app, region);
// Everything is cached on the device, so lists open and can be checked off with no signal in the store.
const db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
if (emulators) { fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); fb.connectFirestoreEmulator(db, '127.0.0.1', 8080); fb.connectFunctionsEmulator(fns, '127.0.0.1', 5001); }
const home = fb.doc(db, 'family', 'main'), docsRef = fb.collection(home, 'docs'), ref = id => fb.doc(docsRef, id);
let stops = [];

function listen(user) {
  stops.forEach(f => f());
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
async function enter(user) {
  if (!user) { stops.forEach(f => f()); stops = []; return changed({ auth: 'out', user: null, docs: [], events: [], calendars: [], ready: false }); }
  changed({ user, error: '' });
  try { const h = await fb.getDoc(home); if (h.exists()) listen(user); else changed({ auth: 'new' }); }
  catch (e) { if (e.code === 'permission-denied') changed({ auth: 'denied' }); else { listen(user); if (!store.ready) changed({ error: "You're offline. The portal will open when you reconnect." }); } }
}
const MESSAGES = { 'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups and try again.', 'auth/unauthorized-domain': "This web address isn't on the Firebase project's list of authorized domains yet." };
export default {
  async start() { fb.onAuthStateChanged(auth, enter); },
  async signIn() {
    try { await fb.signInWithPopup(auth, new fb.GoogleAuthProvider()); }
    catch (e) { if (!/popup-closed|cancelled/.test(e.code)) throw new Error(MESSAGES[e.code] || `Sign-in didn't work (${e.code || e.message}).`); }
  },
  signOut: () => fb.signOut(auth),
  async startHousehold({ name1, name2, email2 }) {
    const mine = store.user.email.toLowerCase(), other = email2.trim().toLowerCase();
    if (mine === other) throw new Error("Enter your partner's email, not your own.");
    await fb.setDoc(home, { emails: [mine, other] });
    const b = fb.writeBatch(db), put = ({ id, ...d }) => b.set(ref(id), d);
    put({ id: 'member-1', kind: 'member', name: name1.trim(), email: mine, color: 'blue', order: 0 });
    put({ id: 'member-2', kind: 'member', name: name2.trim(), email: other, color: 'coral', order: 1 });
    put({ id: 'settings', kind: 'settings', daily: true, dailyAt: '07:00', weekly: true, weeklyDay: 0, weeklyAt: '17:00', email: true, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
    starterPortals().forEach(put);
    await b.commit(); listen(store.user);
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
    try { return (await fb.httpsCallable(fns, name)(data)).data; }
    catch (e) { throw new Error(['functions/internal', 'functions/unavailable', 'functions/not-found'].includes(e.code) ? "The server didn't answer. Check your connection and try again." : e.message); }
  },
  async pushOn() {
    if (!(await fb.isSupported()) || !('Notification' in self)) throw new Error('On iPhone, add the portal to your Home Screen, open it from there, then try again.');
    if (await Notification.requestPermission() !== 'granted') throw new Error("Notifications are blocked for this app in your device's settings.");
    const token = await fb.getToken(fb.getMessaging(app), { vapidKey, serviceWorkerRegistration: await navigator.serviceWorker.ready });
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))].slice(0, 10).map(b => b.toString(16).padStart(2, '0')).join('');
    await this.write([{ id: 'device-' + hash, patch: { kind: 'device', member: store.me?.id || '', token } }]);
  },
};
