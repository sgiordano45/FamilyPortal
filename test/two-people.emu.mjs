// Two signed-in browsers against the emulators: sync, offline use, access, Siri endpoint.
import { chromium } from 'playwright-core'; import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname } from 'node:path';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const conf = `export const firebaseConfig={apiKey:'x',authDomain:'localhost',projectId:'demo-family',appId:'1:1:web:1',messagingSenderId:'1'};export const vapidKey='';export const region='us-east1';export const emulators=true;`;
const srv = http.createServer(async (q, r) => { const p = q.url.split('?')[0]; try { const b = p === '/firebase-config.js' ? conf : await readFile('public' + (p === '/' ? '/index.html' : p)); r.writeHead(200, { 'content-type': T[extname(p)] || (p === '/' ? 'text/html' : 'application/octet-stream') }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(5055);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--proxy-bypass-list=<-loopback>', '--no-proxy-server'] });
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) process.exitCode = 1; };
const open = async email => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => ok(false, email + ' page error ' + e.message)); await p.goto('http://localhost:5055/'); await p.waitForSelector('text=Sign in with Google');
  await p.evaluate(async e => { const fb = await import('/js/vendor-firebase.js'); await fb.signInWithCredential(fb.getAuth(), fb.GoogleAuthProvider.credential(JSON.stringify({ sub: e, email: e, email_verified: true, name: 'Ann Lee' }))); }, email); return { c, p }; };
try {
  const a = await open('ann@x.com'); await a.p.click('text=Set up the household'); ok(await a.p.inputValue('#f-name1') === 'Ann', 'name filled from Google'); await a.p.fill('#f-name2', 'Bo'); await a.p.fill('#f-email2', 'Bo@X.com'); await a.p.click('text=/^Create$/'); await a.p.waitForSelector('.hero'); ok(true, 'household created');
  const x = await open('eve@x.com'); await x.p.waitForSelector("text=isn't part of this household"); ok(true, 'outsider refused'); await x.c.close();
  const o = await open('bo@x.com'); await o.p.waitForSelector('.hero'); ok(true, 'partner gets in');
  for (const s of [a, o]) await s.p.goto('http://localhost:5055/#p-grocery');
  await a.p.fill('#add-box', 'milk, bananas'); await a.p.keyboard.press('Enter'); await o.p.waitForSelector('text=Bananas'); ok(true, "Ann's items appear for Bo");
  await o.p.click('[aria-label="Check off Milk"]'); await a.p.waitForSelector('[aria-label="Uncheck Milk"]'); ok(true, "Bo's check appears for Ann");
  await o.c.setOffline(true); await o.p.click('[aria-label="Check off Bananas"]'); await o.p.waitForSelector('[aria-label="Uncheck Bananas"]'); ok(true, 'checking off works offline');
  await a.p.click('[aria-label="Staple: Bananas"]'); await o.c.setOffline(false); await a.p.waitForSelector('[aria-label="Uncheck Bananas"]', { timeout: 20000 }); ok(await a.p.getAttribute('[aria-label="Staple: Bananas"]', 'aria-pressed') === 'true', 'offline check syncs later and keeps the other edit');
  await a.p.click('.toast >> text=Undo').catch(() => {});
  await a.p.goto('http://localhost:5055/#prefs'); await a.p.click('text=Set up Siri on this phone'); await a.p.waitForSelector('.steps code'); const key = await a.p.$$eval('.steps code', c => c[1].textContent); ok(key.length > 20, 'Siri key made through the server');
  const say = (body, m = 'POST') => fetch('http://127.0.0.1:5001/demo-family/us-east1/siri', { method: m, headers: { 'content-type': 'application/json' }, ...(m === 'POST' && { body: JSON.stringify(body) }) }).then(async r => [r.status, await r.text()]);
  const r = await say({ key, text: 'olive oil and two lemons' }); ok(r[0] === 200 && r[1] === 'Added olive oil and 2 lemons to Grocery.', 'Siri: ' + r); await o.p.waitForSelector('text=Olive oil'); ok(true, 'Siri items appear on both phones'); ok((await say({ key: 'wrong-key-wrong-key-wrong', text: 'x' }))[0] === 401, 'wrong key refused');
} catch (e) { ok(false, e.message); }
await b.close(); srv.close();
