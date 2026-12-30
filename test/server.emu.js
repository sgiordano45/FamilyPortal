// Runs inside the Firebase emulators: npm run test:server
import test, { before, beforeEach, after } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection } from 'firebase/firestore';
import * as core from '../functions/core.js'; import { STARTERS } from '../public/js/shared/templates.js';
const req = createRequire(new URL('../functions/index.js', import.meta.url));
const { initializeApp } = await import(req.resolve('firebase-admin/app')), { getFirestore } = await import(req.resolve('firebase-admin/firestore'));
initializeApp({ projectId: 'demo-family' }); const db = getFirestore(); let env;
const A = 'a@x.com', B = 'b@x.com', AT = new Date('2026-12-30T12:05:00Z'); // 7:05 AM in New York
const as = (e, v = true) => env.authenticatedContext(e, { email: e, email_verified: v }).firestore();
const H = core.home(db), put = (id, d) => H.collection('docs').doc(id).set(d), val = async id => (await H.collection('docs').doc(id).get()).data();
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-family', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } }); });
after(() => env.cleanup());
beforeEach(async () => { await env.clearFirestore(); });
async function seed() {
  await H.set({ emails: [A, B] }); for (const s of STARTERS) await put(s.slug, { ...s, kind: 'portal' });
  await put('member-1', { kind: 'member', name: 'Ann', email: A }); await put('member-2', { kind: 'member', name: 'Bo', email: B });
  await put('settings', { kind: 'settings', tz: 'America/New_York', dailyAt: '07:00', email: true });
  await put('milk', { kind: 'item', portal: 'grocery', name: 'Milk', section: 'dairy', sort: 3, checked: true, staple: true });
}
const res = (body, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
test('rules: first person creates the household, then it is closed', async () => {
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'family/main')));
  await assertSucceeds(getDoc(doc(as(A), 'family/main')));
  await assertFails(setDoc(doc(as(A), 'family/main'), { emails: [B] }));
  await assertFails(setDoc(doc(as(A, false), 'family/main'), { emails: [A] }));
  await assertSucceeds(setDoc(doc(as(A), 'family/main'), { emails: [A, B] }));
  await assertFails(setDoc(doc(as('c@x.com'), 'family/main'), { emails: ['c@x.com'] })); await assertFails(getDoc(doc(as('c@x.com'), 'family/main')));
});
test('rules: both members share docs, outsiders and unverified emails get nothing', async () => {
  await seed();
  for (const e of [A, B]) { await assertSucceeds(updateDoc(doc(as(e), 'family/main/docs/milk'), { checked: false })); await assertSucceeds(getDocs(collection(as(e), 'family/main/docs'))); }
  await assertFails(getDocs(collection(as('c@x.com'), 'family/main/docs'))); await assertFails(getDoc(doc(as(B, false), 'family/main/docs/milk'))); await assertFails(deleteDoc(doc(as('c@x.com'), 'family/main/docs/milk')));
  await H.collection('private').doc('p').set({ refresh: 's' }); await assertFails(getDoc(doc(as(A), 'family/main/private/p'))); await assertFails(getDocs(collection(as(A), 'family/main/private')));
  await assertSucceeds(getDoc(doc(as(B), 'family/main/shared/calendar'))); await assertFails(setDoc(doc(as(B), 'family/main/shared/calendar'), { events: [] }));
  await assertFails(setDoc(doc(as(A), 'other/x'), { a: 1 }));
});
test('siri key works, replaces the old one, and stops for removed people', async () => {
  await seed(); await assert.rejects(core.memberFor(db, { email: 'c@x.com', email_verified: true }), core.Oops); const me = await core.memberFor(db, { email: A, email_verified: true }); assert.equal(me.id, 'member-1');
  const k1 = await core.createVoiceKey(db, me), r = await core.voice(db, { key: k1, text: 'Milk and eggs' }, AT);
  assert.equal(r.speech, 'Added milk and eggs to Grocery.'); const m = await val('milk'); assert.deepEqual([m.checked, m.section, m.sort], [false, 'dairy', 3]);
  await core.voice(db, { key: k1, text: 'remind Bo to call the vet tomorrow' }, AT); const t = (await core.loadDocs(db)).find(d => d.kind === 'task'); assert.deepEqual([t.title, t.due, t.who], ['Call the vet', '2026-12-31', 'member-2']);
  const k2 = await core.createVoiceKey(db, me); assert.equal((await core.voice(db, { key: k1, text: 'x' })).status, 401); assert.equal((await core.voice(db, { key: k2, text: 'jam' })).status, 200);
  await H.set({ emails: [B] }); assert.equal((await core.voice(db, { key: k2, text: 'jam' })).status, 401); assert.equal((await core.voice(db, {})).status, 401);
});
test('google: connect, choose, sync, keep old events on failure, add an event', async () => {
  await seed(); let fail = false, sent;
  const idt = 'x.' + Buffer.from(JSON.stringify({ email: 'Cal@x.com' })).toString('base64url') + '.x';
  const g = { clientId: 'c', clientSecret: 's', redirect: 'https://r', fetch: async (u, o = {}) => { u = String(u);
    if (u.includes('/token')) return res(o.body.get('grant_type') === 'refresh_token' ? { access_token: 't' } : { refresh_token: 'rt', id_token: idt });
    if (u.includes('calendarList')) return res({ items: [{ id: 'fam', summary: 'Family', accessRole: 'owner' }, { id: 'hol', summary: 'Holidays', accessRole: 'reader' }] });
    if (o.method === 'POST') { sent = JSON.parse(o.body); return res({}); }
    if (fail) return res('no', 500);
    return res(u.includes('pageToken') ? { items: [{ id: '3', summary: 'Trip', start: { date: '2027-01-08' }, end: { date: '2027-01-11' } }] } : { nextPageToken: 'n', items: [{ id: '1', summary: 'Late show', location: 'Hall\nx', start: { dateTime: '2026-12-31T02:00:00Z' }, end: { dateTime: '2026-12-31T05:00:00Z' } }, { id: '2', status: 'cancelled' }] }); } };
  const me = { email: A, id: 'member-1' }, url = new URL(await core.googleStart(db, me, g)), state = url.searchParams.get('state'); assert.equal(url.searchParams.get('access_type'), 'offline');
  await assert.rejects(core.googleFinish(db, { code: 'c', state: 'bad' }, g), core.Oops); assert.equal(await core.googleFinish(db, { code: 'c', state }, g), 'cal@x.com'); await assert.rejects(core.googleFinish(db, { code: 'c', state }, g), core.Oops);
  const cals = await core.listCalendars(db, g); assert.deepEqual(cals.map(c => c.write), [true, false]);
  await core.chooseCalendars(db, [{ ...cals[0], color: 'blue' }], g); const read = async () => (await H.collection('shared').doc('calendar').get()).data(); let c = await read();
  assert.deepEqual(c.events.map(e => [e.title, e.start, e.end, e.time, e.endTime, e.where]), [['Late show', '2026-12-30', '2026-12-30', '21:00', '00:00', 'Hall'], ['Trip', '2027-01-08', '2027-01-10', '', '', '']]);
  fail = true; await core.syncCalendars(db, g); c = await read(); assert.equal(c.events.length, 2); assert.match(c.problem, /Family didn't update/); fail = false; await core.syncCalendars(db, g); assert.equal((await read()).problem, '');
  await core.addEvent(db, { calendarId: 'fam', title: 'Vet', start: '2027-01-02', time: '23:30' }, g); assert.deepEqual([sent.start.dateTime, sent.end.dateTime], ['2027-01-02T23:30:00', '2027-01-03T00:30:00']);
  await core.addEvent(db, { calendarId: 'fam', title: 'Off', start: '2027-01-02' }, g); assert.equal(sent.end.date, '2027-01-03'); await assert.rejects(core.addEvent(db, { calendarId: 'hol', title: 'x', start: '2027-01-02' }, g), core.Oops);
});
test('digest goes to each person once, and drops dead devices', async () => {
  await seed(); await put('t', { kind: 'task', portal: 'short', title: 'Fix <b>', due: '2026-12-30', who: 'member-1' }); await put('device-1', { kind: 'device', member: 'member-1', token: 'dead' }); await put('device-2', { kind: 'device', member: 'member-2', token: 'ok' });
  const mails = [], pushes = [], d = { url: 'https://p/', push: async (t, x) => (pushes.push([t, x.body]), t === 'dead'), email: async (...a) => mails.push(a) };
  const both = await Promise.all([core.sendDigests(db, d, AT), core.sendDigests(db, d, AT)]); assert.equal(both.flat().length, 1);
  assert.deepEqual(mails.map(m => m[0]).sort(), [A, B]); assert.match(mails[0][2], /Fix &lt;b&gt;/); assert.equal(pushes.length, 2); assert.equal(await val('device-1'), undefined); assert.ok(await val('device-2'));
  assert.deepEqual(await core.sendDigests(db, d, new Date(+AT + 864e5 + 5 * 36e5)), []);
});
test('recipe links cannot reach private addresses', async () => {
  const page = '<script type="application/ld+json">{"@type":"Recipe","name":"Pie","recipeIngredient":["1 apple"]}</script>', pub = async () => [{ address: '93.184.216.34' }];
  assert.equal((await core.importRecipe('https://x.com/a', { fetch: async () => res(page), resolve: pub })).title, 'Pie');
  for (const u of ['http://169.254.169.254/', 'http://[::1]/', 'file:///etc/passwd', 'nope']) await assert.rejects(core.importRecipe(u, { fetch: async () => { throw new Error('reached'); }, resolve: pub }), core.Oops);
  await assert.rejects(core.importRecipe('https://x.com', { fetch: async u => u.href.includes('10.0') ? assert.fail('reached') : new Response(null, { status: 302, headers: { location: 'http://10.0.0.1/' } }), resolve: pub }), core.Oops);
});
