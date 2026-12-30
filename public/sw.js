// tools/stamp.mjs fills in the version and file list when the site is deployed.
const VERSION = 'dev', FILES = [];
const CACHE = 'portal-' + VERSION;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('portal-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !FILES.length) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json().data || {}; } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'Family portal', { body: d.body || '', icon: 'icons/icon-192.png', tag: d.tag || 'digest', data: { hash: d.hash || '#today' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL('./' + (e.notification.data?.hash || ''), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(ws => { const w = ws[0]; return w ? w.navigate(url).then(x => x?.focus()).catch(() => w.focus()) : self.clients.openWindow(url); }));
});
