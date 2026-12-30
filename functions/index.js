import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret, defineString } from 'firebase-functions/params';
import * as core from './core.js';

const REGION = 'us-east1'; // keep in step with public/firebase-config.js
setGlobalOptions({ region: REGION, maxInstances: 3, memory: '256MiB' });
initializeApp(); const db = getFirestore();

const PORTAL_URL = defineString('PORTAL_URL', { description: 'Where the portal lives, such as https://you.github.io/FamilyPortal/' });
const GOOGLE_CLIENT_ID = defineString('GOOGLE_CLIENT_ID', { default: '' });
const MAIL_FROM = defineString('MAIL_FROM', { default: '', description: 'Sender on a domain verified in Resend, such as Family portal <family@example.com>' });
const GOOGLE_CLIENT_SECRET = defineSecret('GOOGLE_CLIENT_SECRET');
const RESEND_KEY = defineSecret('RESEND_KEY');

const fnUrl = name => `https://${REGION}-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/${name}`;
const google = () => ({ clientId: GOOGLE_CLIENT_ID.value(), clientSecret: GOOGLE_CLIENT_SECRET.value(), redirect: fnUrl('googleCallback'), fetch });
const G = { secrets: [GOOGLE_CLIENT_SECRET] };

/** A callable that only household members can use. */
const member = (opts, f) => onCall(opts, async req => {
  try { return await f(await core.memberFor(db, req.auth?.token, req.data?.hid), req.data || {}); }
  catch (e) { if (e instanceof core.Oops) throw new HttpsError('failed-precondition', e.message); console.error(e); throw new HttpsError('internal', 'Something went wrong on the server.'); }
});
export const createVoiceKey = member({}, async me => ({ key: await core.createVoiceKey(db, me), url: fnUrl('siri') }));
export const importRecipe = member({ timeoutSeconds: 60 }, async (_, d) => ({ recipe: await core.importRecipe(d.url, { fetch }) }));
export const googleStart = member(G, async me => ({ url: await core.googleStart(db, me, google()) }));
export const listCalendars = member(G, async me => ({ calendars: await core.listCalendars(db, me.hid, google()) }));
export const chooseCalendars = member({ ...G, timeoutSeconds: 120 }, async (me, d) => { await core.chooseCalendars(db, me.hid, d.calendars, google()); return {}; });
export const addEvent = member(G, async (me, d) => { await core.addEvent(db, me.hid, d, google()); return {}; });

export const googleCallback = onRequest({ ...G, invoker: 'public' }, async (req, res) => {
  try { await core.googleFinish(db, { code: String(req.query.code || ''), state: String(req.query.state || '') }, google()); res.redirect(PORTAL_URL.value() + '#prefs'); }
  catch (e) { console.error(e); res.status(400).type('text/plain').send(e instanceof core.Oops ? e.message : "Google sign-in didn't finish. Start again from Settings in the portal."); }
});
// The Siri shortcut posts {key, text} here and speaks whatever comes back.
export const siri = onRequest({ invoker: 'public' }, async (req, res) => {
  res.type('text/plain');
  if (req.method !== 'POST') return void res.status(405).send('Set the shortcut to use POST.');
  try { const r = await core.voice(db, req.body || {}); res.status(r.status).send(r.speech); }
  catch (e) { console.error(e); res.status(500).send("The portal had a problem, so nothing was added."); }
});
// One schedule does both jobs, because each Cloud Scheduler job counts toward the free three.
export const tick = onSchedule({ schedule: 'every 15 minutes', secrets: [GOOGLE_CLIENT_SECRET, RESEND_KEY], timeoutSeconds: 300 }, async () => {
  const deliver = {
    url: PORTAL_URL.value(),
    async push(token, data) {
      try { await getMessaging().send({ token, data, webpush: { headers: { Urgency: 'high', TTL: '21600' } } }); return false; }
      catch (e) { if (e.code === 'messaging/registration-token-not-registered') return true; throw e; }
    },
    async email(to, subject, html) {
      if (!MAIL_FROM.value()) throw new Error('MAIL_FROM is not set');
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${RESEND_KEY.value()}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: MAIL_FROM.value(), to: [to], subject, html }) });
      if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
    },
  };
  await core.everyHousehold(db, [hid => core.syncCalendars(db, hid, google()), hid => core.sendDigests(db, hid, deliver)]);
});
