// Opens the app 25 times: startup once raced with the first render and stuck on "Opening".
import { chromium } from 'playwright-core'; import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname } from 'node:path';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer(async (q, r) => { const p = q.url.split('?')[0]; try { const b = p === '/firebase-config.js' ? 'export const firebaseConfig = null, vapidKey = "", region = "", emulators = false;' : await readFile('public' + (p === '/' ? '/index.html' : p)); r.writeHead(200, { 'content-type': T[extname(p)] || (p === '/' ? 'text/html' : 'application/octet-stream') }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(5056);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const p = await b.newPage(); let bad = 0;
for (let i = 0; i < 25; i++) { await p.goto('http://localhost:5056/'); await p.waitForSelector('.hero', { timeout: 1500 }).catch(() => bad++); }
console.log('stuck opens:', bad, 'of 25'); await b.close(); srv.close(); process.exitCode = bad ? 1 : 0;
