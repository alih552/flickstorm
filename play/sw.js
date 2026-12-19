/* Flickstorm offline cache.
   Network first so updates always win. A cached copy is used only when the network fails, times out,
   or the tunnel answers with a 5xx (PC asleep). Only the game's own root page and files are handled. */
'use strict';
const C = 'flickstorm-cache-v3';
const CORE = ['./', './manifest.json', './icon-180.png', './icon-192.png', './icon-512.png', './fonts/rubik-400.woff2', './fonts/rubik-500.woff2', './fonts/rubik-700.woff2', './fonts/rubik-800.woff2', './fonts/rubik-cyrillic-400.woff2', './fonts/rubik-cyrillic-500.woff2', './fonts/rubik-cyrillic-700.woff2', './fonts/rubik-cyrillic-800.woff2', './fonts/lilita-one-latin-400.woff2', './fonts/lilita-one-latin-ext-400.woff2'];
const ROOT = new URL(self.registration.scope).pathname; // e.g. '/'

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil((async () => {
    try {
      const c = await caches.open(C);
      await c.addAll(CORE.filter(x => x !== './'));
      // the page goes in only together with its scripts, so a first visit works offline and a failed install never leaves half an update
      const r = await fetch('./', { cache: 'no-cache' });
      if (r.ok && r.type === 'basic') await storePage(c, r);
    } catch (err) {}
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== C && k.startsWith('flickstorm-')) await caches.delete(k);
    await self.clients.claim();
  })());
});

let staleUntil = 0; // while a cached page is loading, serve its scripts from the cache too
// Save a page only once every script it needs is cached, then drop script versions it no longer uses.
async function storePage(c, res) {
  const html = await res.clone().text(), urls = []; const re = /src="([^"]+\.js\?v=\d+)"/g; let m;
  while ((m = re.exec(html))) urls.push(new URL(m[1], self.location).href);
  if (!urls.length) return; // not the game page: keep the old page and scripts
  const miss = []; for (const s of urls) if (!(await c.match(s))) miss.push(s);
  if (miss.length) await c.addAll(miss); // offline or failing: throws, so the old page and scripts stay
  await c.put('./', res);
  for (const k of await c.keys()) if (/\.js\?v=/.test(k.url) && urls.indexOf(k.url) === -1) await c.delete(k);
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;
  const nav = req.mode === 'navigate';
  // pages: only the game's own root page; everything else (other games, typos, redirects) goes to the browser
  if (nav && u.pathname !== ROOT && u.pathname !== ROOT + 'index.html') return;
  if (!nav) {
    // files: only the game's own top-level files, never the update check
    if (u.searchParams.has('t')) return;
    const rel = u.pathname.slice(ROOT.length);
    if (rel.indexOf('/') !== -1 && !/^fonts\/[\w.-]+\.woff2$/.test(rel)) return;
    if (!/\.(js|json|png|woff2)$/.test(u.pathname) || u.pathname.endsWith('/sw.js')) return;
  }
  e.respondWith((async () => {
    const c = await caches.open(C);
    const key = nav ? './' : req;
    const cached = await c.match(key);
    if (!nav && cached && Date.now() < staleUntil) return cached;
    const net = fetch(req); net.catch(() => {});
    try {
      // with nothing to fall back to, never give up early
      const res = await (cached ? Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 6000))]) : net);
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        if (nav) e.waitUntil(new Promise(r => setTimeout(r, 4000)).then(() => storePage(c, copy)).catch(() => {}));
        else e.waitUntil(c.put(key, copy).catch(() => {}));
        return res;
      }
      if (res && res.status >= 500 && cached) { if (nav) staleUntil = Date.now() + 20000; return cached; }
      return res;
    } catch (err) {
      const fb = (await c.match(key)) || cached;
      if (fb) {
        if (nav) {
          staleUntil = Date.now() + 20000;
          // store the late page only once its scripts are cached too, so an offline launch never gets a half update
          e.waitUntil(net.then(r => { if (r && r.ok && r.type === 'basic') return storePage(c, r); }).catch(() => {}));
        }
        return fb;
      }
      throw err;
    }
  })());
});
