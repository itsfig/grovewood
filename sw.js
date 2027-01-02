/* IdleGlade's offline cache (service worker).
   - The page itself: always asks the site first (skipping the browser's own copy), so an update shows up right away;
     with no signal, the last page you played opens instead.
   - Game code and styles (addresses ending ?v=version): kept once per version. A new version is a new address,
     so it is always fetched fresh, and older copies of that file are thrown away.
   - Art, sounds and icons: shown from the cache straight away and refreshed in the background.
   - version.json, other sites (fonts, sign-in) and streamed music: never cached here. */
const CACHE = 'grovewood-1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);   // a future change of cache name clears the old one
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/__/')) return;   // 0.1.104c: signing in with Google (tools/site-worker.js): never cached
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js')) return;
  if (req.headers.has('range') || req.destination === 'audio' || req.destination === 'video') return;   // music streams in pieces: leave it to the browser
  if (req.mode === 'navigate') { e.respondWith(page(req, url)); return; }
  if (url.searchParams.has('v')) { e.respondWith(versioned(req, url)); return; }
  if (url.searchParams.has('r')) { e.respondWith(again(req, url)); return; }
  e.respondWith(fresh(req, e));
});

/* The page: the site first, the saved copy when offline */
async function page(req, url) {
  const key = url.origin + url.pathname, c = await caches.open(CACHE);
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok) c.put(key, res.clone());
    return res;
  } catch (err) {
    return (await c.match(key)) || (await c.match(url.origin + url.pathname.replace(/[^/]*$/, ''))) || Response.error();
  }
}

/* 0.1.113: is this really the file the page asked for? The address carries its fingerprint (&h=..., tools/stamp.py). While an update is
   spreading, the site can send the old file under the new address for a moment, and that copy used to be kept for good */
async function right(res, url) {
  const h = url.searchParams.get('h'); if (!h || !self.crypto?.subtle) return true;
  try { const b = await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer()); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').startsWith(h); } catch (e) { return true; }
}
/* Code and styles for one version: fetched once, then kept; other versions of the same file are dropped */
async function versioned(req, url) {
  const c = await caches.open(CACHE), hit = await c.match(req);
  if (hit && await right(hit, url)) return hit;
  try {
    /* 0.1.93a: a failed download is tried again twice (phones often have no signal for a moment after waking). 0.1.113: so is a wrong file */
    let res, ok = false;
    for (let i = 0; ; i++) {
      try { res = await fetch(req, { cache: i ? 'reload' : 'no-cache' }); } catch (e) { if (i >= 2 || !navigator.onLine) throw e; await new Promise(r => setTimeout(r, 400 + i * 900)); continue; }
      ok = res.ok && await right(res, url); if (ok || !res.ok || i >= 3) break;
      await new Promise(r => setTimeout(r, 500 + i * 700));
    }
    if (ok) try {   // not being able to keep a copy (storage full) must not stop the game from loading
      await c.put(req, res.clone());
      for (const k of await c.keys()) { const u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) c.delete(k); }
    } catch (e) {}
    else if (hit) c.delete(req);   // still the wrong one: used this once, never kept
    return res;
  } catch (err) {
    /* offline and this version isn't saved: any saved version of the file beats nothing */
    if (hit) return hit;
    for (const k of await c.keys()) if (new URL(k.url).pathname === url.pathname) return c.match(k);
    return Response.error();
  }
}

/* 0.1.70l: a picture that didn't load, asked for again (?r=...): straight from the site, in case the saved copy is damaged,
   and saved under its normal address. With no signal, the saved copy is better than nothing */
async function again(req, url) {
  const c = await caches.open(CACHE); url.searchParams.delete('r'); const key = url.href;
  try {
    const res = await fetch(key, { cache: 'reload' });
    if (res.ok) await c.put(key, res.clone());
    return res;
  } catch (err) { return (await c.match(key)) || Response.error(); }
}

/* Art and sounds: the saved copy right away, refreshed in the background for next time */
async function fresh(req, e) {
  const c = await caches.open(CACHE), hit = await c.match(req);
  /* 0.1.70: a saved copy less than 12 hours old is used as it is; older ones are checked for a newer picture in the
     background (before, every picture was downloaded again each time it was shown, using data and battery) */
  const age = hit ? Date.now() - (Date.parse(hit.headers.get('date') || '') || 0) : Infinity;
  if (hit && age < 12 * 3600e3) return hit;
  /* 0.1.70o: an older copy is read in full before its replacement is saved over it */
  if (hit) { const body = await hit.blob(); if (body.size) { e.waitUntil(new Promise(r => setTimeout(r, 3000)).then(() => fetch(req)).then(res => res.ok && res.type === 'basic' ? c.put(req, res) : null).catch(() => null)); return new Response(body, { status: 200, headers: hit.headers }); } }
  const net = fetch(req).then(res => { if (res.ok && res.type === 'basic') c.put(req, res.clone()); return res; }).catch(() => null);
  return (await net) || Response.error();
}

/* Notifications (0.1.66): sent by the server when something happens while you're away.
   Tapping one opens the game (or brings it to the front if it's already open). */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'IdleGlade', {
    body: d.body || '', tag: d.tag || 'grovewood', renotify: !!d.tag, icon: 'icons/glade-192.png', badge: 'icons/glade-192.png', data: { url: d.url || './' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    for (const c of await clients.matchAll({ type: 'window', includeUncontrolled: true })) if ('focus' in c) return c.focus();
    return clients.openWindow(e.notification.data?.url || './');
  })());
});
