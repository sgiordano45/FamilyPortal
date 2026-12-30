// The server work, with outside services passed in so it can be tested without them.
import { createHash, randomBytes } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { interpret } from './shared/voice.js';
import { buildDigest, dueDigests } from './shared/digest.js';
import { fromHtml } from './shared/recipe.js';
import { now, addDays, weekday } from './shared/dates.js';

export class Oops extends Error {} // message is safe to show
export const home = (db, hid) => db.collection('households').doc(hid);
const priv = (db, hid, id) => home(db, hid).collection('private').doc(id);
const calRef = (db, hid) => home(db, hid).collection('shared').doc('calendar');
const sha = s => createHash('sha256').update(s).digest('hex');
export const loadDocs = async (db, hid) => (await home(db, hid).collection('docs').get()).docs.map(d => ({ ...d.data(), id: d.id })).filter(d => d.kind);
const tzOf = docs => docs.find(d => d.id === 'settings')?.tz || 'America/New_York';

export async function memberFor(db, token, hid) {
  const email = token?.email_verified && token.email?.toLowerCase();
  const h = email && typeof hid === 'string' && /^[\w-]{1,60}$/.test(hid) && (await home(db, hid).get()).data();
  if (!h?.emails?.includes(email)) throw new Oops("You aren't part of this household.");
  const docs = (await home(db, hid).collection('docs').where('email', '==', email).get()).docs;
  return { id: docs[0]?.id || '', email, hid };
}

/* Siri */
export async function createVoiceKey(db, me) {
  const key = randomBytes(24).toString('base64url'), keys = db.collection('voiceKeys');
  const old = (await keys.where('email', '==', me.email).get()).docs.filter(d => d.data().hid === me.hid);
  const b = db.batch(); old.forEach(d => b.delete(d.ref)); b.set(keys.doc(sha(key)), { email: me.email, member: me.id, hid: me.hid }); await b.commit();
  return key;
}
export async function voice(db, { key, text, list }, at = new Date()) {
  const no = { status: 401, speech: 'This shortcut needs a new key from the portal settings.' };
  if (typeof key !== 'string' || key.length < 20) return no;
  const hit = (await db.collection('voiceKeys').doc(sha(key)).get()).data();
  if (!hit || !(await home(db, hit.hid).get()).data()?.emails?.includes(hit.email)) return no;
  const docs = await loadDocs(db, hit.hid);
  const r = interpret(String(text || '').slice(0, 500), docs, { me: docs.find(d => d.id === hit.member) || null, defaultPortal: docs.find(d => d.kind === 'portal' && (d.slug === list || d.id === list))?.id, today: now(tzOf(docs), at).date });
  if (r.ops.length) { const b = db.batch(); r.ops.forEach(o => b.set(home(db, hit.hid).collection('docs').doc(o.id), o.patch, { merge: true })); await b.commit(); }
  return { status: 200, speech: r.speech };
}

/* Google Calendar */
const G = 'https://www.googleapis.com/calendar/v3';
export const SCOPES = 'openid email https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.events';
export async function googleStart(db, me, { clientId, redirect }) {
  if (!clientId) throw new Oops("Google Calendar isn't set up on the server yet.");
  const state = randomBytes(24).toString('base64url');
  await db.collection('oauth').doc(sha(state)).set({ email: me.email, hid: me.hid, exp: Date.now() + 600000 });
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: clientId, redirect_uri: redirect, response_type: 'code', scope: SCOPES, access_type: 'offline', prompt: 'consent', state })}`;
}
async function json(r, what) { if (!r.ok) { const e = new Error(`${what}: ${r.status} ${(await r.text()).slice(0, 200)}`); e.status = r.status; throw e; } return r.json(); }
export async function googleFinish(db, { code, state }, { clientId, clientSecret, redirect, fetch }) {
  const ref = db.collection('oauth').doc(sha(String(state || ''))), s = (await ref.get()).data();
  await ref.delete();
  if (!s || s.exp < Date.now() || !code) throw new Oops('That sign-in link expired. Start again from Settings.');
  const t = await json(await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirect, grant_type: 'authorization_code' }) }), 'token');
  if (!t.refresh_token) throw new Oops('Google did not grant lasting access. Start again from Settings.');
  const email = JSON.parse(Buffer.from(t.id_token.split('.')[1], 'base64url')).email.toLowerCase();
  await priv(db, s.hid, 'google-' + sha(email).slice(0, 16)).set({ google: true, email, refresh: t.refresh_token, by: s.email });
  return email;
}
async function accounts(db, hid) { return (await home(db, hid).collection('private').where('google', '==', true).get()).docs.map(d => d.data()); }
async function access(acc, { clientId, clientSecret, fetch }) {
  return (await json(await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: acc.refresh, grant_type: 'refresh_token' }) }), 'refresh')).access_token;
}
export async function listCalendars(db, hid, g) {
  const out = [], seen = new Set();
  for (const a of await accounts(db, hid)) {
    const token = await access(a, g).catch(() => { throw new Oops(`Google signed ${a.email} out. Connect it again.`); });
    const r = await json(await g.fetch(`${G}/users/me/calendarList?maxResults=250&fields=items(id,summary,summaryOverride,accessRole)`, { headers: { authorization: `Bearer ${token}` } }), 'calendarList');
    for (const c of r.items || []) if (!seen.has(c.id)) { seen.add(c.id); out.push({ id: c.id, name: c.summaryOverride || c.summary || c.id, account: a.email, write: ['owner', 'writer'].includes(c.accessRole) }); }
  }
  return out;
}
export function toEvent(e, cal, tz) {
  if (e.status === 'cancelled' || !e.start) return null;
  const base = { id: e.id, title: e.summary || 'Busy', where: (e.location || '').split('\n')[0].slice(0, 80), cal: cal.name, calId: cal.id, color: cal.color };
  if (e.start.date) return { ...base, start: e.start.date, end: addDays(e.end?.date || addDays(e.start.date, 1), -1), time: '', endTime: '' };
  const a = now(tz, new Date(e.start.dateTime)), b = now(tz, new Date(e.end?.dateTime || e.start.dateTime));
  const end = b.time === '00:00' && b.date > a.date ? addDays(b.date, -1) : b.date;
  return { ...base, start: a.date, end, time: a.time, endTime: end === a.date && b.time !== a.time ? b.time : '' };
}
export async function syncCalendars(db, hid, g, at = new Date()) {
  const cur = (await calRef(db, hid).get()).data() || {}, cals = cur.calendars || [];
  if (!cals.length) { if (cur.events?.length) await calRef(db, hid).set({ calendars: [], events: [], problem: '' }); return; }
  const tz = (await home(db, hid).collection('docs').doc('settings').get()).data()?.tz || 'America/New_York', accs = await accounts(db, hid), tokens = {}, bad = [];
  let events = [];
  for (const c of cals) {
    try {
      const acc = accs.find(a => a.email === c.account); if (!acc) throw new Error('no account');
      const token = tokens[c.account] ??= await access(acc, g);
      let page = '', got = [];
      do {
        const q = new URLSearchParams({ singleEvents: 'true', orderBy: 'startTime', maxResults: '500', timeMin: new Date(at.getTime() - 31 * 864e5).toISOString(), timeMax: new Date(at.getTime() + 200 * 864e5).toISOString(), fields: 'nextPageToken,items(id,status,summary,location,start,end)', ...(page && { pageToken: page }) });
        const r = await json(await g.fetch(`${G}/calendars/${encodeURIComponent(c.id)}/events?${q}`, { headers: { authorization: `Bearer ${token}` } }), 'events');
        got.push(...(r.items || [])); page = r.nextPageToken || '';
      } while (page && got.length < 2000);
      events.push(...got.map(e => toEvent(e, c, tz)).filter(Boolean));
    } catch (e) { console.error('calendar sync failed:', e.message); bad.push(c.name); events.push(...(cur.events || []).filter(x => x.calId === c.id)); }
  }
  events = events.sort((a, b) => (a.start + a.time).localeCompare(b.start + b.time)).slice(0, 2500); // one document holds at most 1 MB
  const problem = bad.length ? `${bad.join(', ')} didn't update. If this stays, connect the Google account again.` : '';
  if (JSON.stringify(events) !== JSON.stringify(cur.events || []) || problem !== (cur.problem || '')) await calRef(db, hid).update({ events, problem });
}
export async function chooseCalendars(db, hid, list, g) {
  if (!Array.isArray(list) || list.length > 30) throw new Oops('Choose up to 30 calendars.');
  const s = (x, n) => String(x || '').slice(0, n);
  await calRef(db, hid).set({ calendars: list.map(c => ({ id: s(c.id, 300), name: s(c.name, 100), account: s(c.account, 200), color: s(c.color, 20), write: c.write === true })) }, { merge: true });
  await syncCalendars(db, hid, g);
}
export async function addEvent(db, hid, v, g) {
  const cal = ((await calRef(db, hid).get()).data()?.calendars || []).find(c => c.id === v.calendarId && c.write);
  const D = /^\d{4}-\d\d-\d\d$/, T = /^\d\d:\d\d$/;
  if (!cal) throw new Oops("That calendar can't be edited.");
  if (!v.title || !D.test(v.start) || (v.time && !T.test(v.time))) throw new Oops('The event needs a name and a date.');
  const tz = (await home(db, hid).collection('docs').doc('settings').get()).data()?.tz || 'America/New_York';
  const last = D.test(v.end || '') && v.end >= v.start ? v.end : v.start;
  let when;
  if (!v.time) when = { start: { date: v.start }, end: { date: addDays(last, 1) } };
  else {
    let end = T.test(v.endTime || '') ? v.endTime : '', day = last;
    if (!end) { const h = +v.time.slice(0, 2) + 1; end = String(h % 24).padStart(2, '0') + v.time.slice(2); if (h > 23) day = addDays(v.start, 1); }
    else if (day === v.start && end <= v.time) day = addDays(v.start, 1);
    when = { start: { dateTime: `${v.start}T${v.time}:00`, timeZone: tz }, end: { dateTime: `${day}T${end}:00`, timeZone: tz } };
  }
  const acc = (await accounts(db, hid)).find(a => a.email === cal.account); if (!acc) throw new Oops('Connect that Google account again.');
  const token = await access(acc, g);
  await json(await g.fetch(`${G}/calendars/${encodeURIComponent(cal.id)}/events`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ summary: String(v.title).slice(0, 300), location: String(v.where || '').slice(0, 300), ...when }) }), 'insert');
  await syncCalendars(db, hid, g);
}

/* Recipes */
const privateIp = ip => /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1?$|f[cd]|fe[89ab]|::ffff:)/i.test(ip);
export async function importRecipe(url, { fetch, resolve = lookup }) {
  let u; try { u = new URL(url); } catch { throw new Oops("That doesn't look like a web address."); }
  for (let hop = 0; hop < 5; hop++) {
    const host = u.hostname.replace(/^\[|\]$/g, '');
    const ips = !/^https?:$/.test(u.protocol) ? [] : isIP(host) ? [{ address: host }] : await resolve(host, { all: true }).catch(() => []);
    if (!ips.length || ips.some(i => privateIp(i.address))) throw new Oops("I couldn't open that address.");
    const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(12000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; RecipeImport/1.0)', accept: 'text/html' } }).catch(() => { throw new Oops("That site didn't answer. Try pasting the recipe text."); });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue; }
    if (!r.ok) throw new Oops('That site blocks importing. Copy the recipe text and paste it instead.');
    let html = '', size = 0; const dec = new TextDecoder();
    for await (const c of r.body) { size += c.length; if (size > 4e6) break; html += dec.decode(c, { stream: true }); }
    const recipe = fromHtml(html, u.href);
    if (!recipe) throw new Oops("I couldn't find a recipe on that page. Copy the text and paste it instead.");
    return recipe;
  }
  throw new Oops("I couldn't open that address.");
}

/* Digests */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function digestHtml(d, url) {
  return `<div style="font:16px/1.5 -apple-system,Segoe UI,sans-serif;color:#1e1a29;max-width:560px;margin:auto"><div style="background:#ffd43b;padding:22px 24px;border-radius:14px"><h1 style="margin:0;font-size:28px;line-height:1.15">${esc(d.title)}</h1><p style="margin:6px 0 0">${esc(d.body)}</p></div>${d.sections.map(s => `<h2 style="font-size:18px;margin:24px 0 6px;padding-top:10px;border-top:3px solid #1e1a29">${esc(s.title)}</h2>${s.lines.map(l => `<p style="margin:0 0 8px"><b>${esc(l.text)}</b>${l.meta ? `<br><span style="font-size:14px;color:${l.late ? '#b8210f' : '#5f596d'}">${esc(l.meta)}</span>` : ''}</p>`).join('')}`).join('')}${url ? `<p style="margin:28px 0"><a href="${esc(url)}" style="background:#1e1a29;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none">Open the portal</a></p>` : ''}</div>`;
}
export async function sendDigests(db, hid, { push, email, url }, at = new Date()) {
  // Reads one document on most runs. Loading everything every 15 minutes would use up the free daily reads.
  const set = (await home(db, hid).collection('docs').doc('settings').get()).data(); if (!set) return [];
  const t = now(set.tz || 'America/New_York', at), ref = priv(db, hid, 'digest');
  if (!dueDigests(set, t, weekday(t.date)).length) return [];
  // Claimed in a transaction first, so an overlapping run can't send the same digest twice.
  const kinds = await db.runTransaction(async tx => { const sent = (await tx.get(ref)).data() || {}, due = dueDigests(set, t, weekday(t.date), sent); if (due.length) tx.set(ref, { ...sent, ...Object.fromEntries(due.map(k => [k, t.date])) }); return due; });
  if (!kinds.length) return [];
  const docs = await loadDocs(db, hid);
  const events = (await calRef(db, hid).get()).data()?.events || [], jobs = [];
  for (const kind of kinds) for (const me of docs.filter(d => d.kind === 'member')) {
    const d = buildDigest(docs, events, { kind, me, today: t.date });
    for (const dev of docs.filter(x => x.kind === 'device' && x.member === me.id)) jobs.push(push(dev.token, { title: d.title, body: d.body, tag: kind, hash: '#today' }).then(gone => gone && home(db, hid).collection('docs').doc(dev.id).delete()));
    if (set.email && me.email) jobs.push(email(me.email, d.title, digestHtml(d, url)));
  }
  for (const r of await Promise.allSettled(jobs)) if (r.status === 'rejected') console.error('digest delivery failed', r.reason?.message);
  return kinds;
}

/** One household's trouble never stops another's. */
export async function everyHousehold(db, work) {
  for (const h of (await db.collection('households').get()).docs) for (const f of work) await f(h.id).catch(e => console.error('household run failed:', e.message));
}
