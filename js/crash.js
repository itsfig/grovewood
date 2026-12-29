/* SERVER CLOCK (0.1.66): the game asks the server what time it really is, and from then on every clock reading
   in the game (Date.now() and new Date()) is corrected by the difference. So moving the device's clock ahead
   doesn't add AFK time or bring the daily reward early. The difference is kept for next time, too.
   A difference under a minute counts as none. Before the server has answered, CLOCK.ok is false. */
(() => {
  const D = Date, devNow = D.now.bind(D);
  let skew = 0; try { skew = +localStorage.getItem('gw_skew') || 0; } catch (e) {}
  /* CLOCK.freeze (0.1.69): while the time away is worked out, the clock stands still at the moment you came back,
     so the server can work it out again from the same moment and get the same result */
  const now = () => window.CLOCK && window.CLOCK.freeze != null ? window.CLOCK.freeze : devNow() + skew;
  function GDate(...a) { if (!new.target) return D(); return a.length ? new D(...a) : new D(now()); }
  GDate.prototype = D.prototype; Object.setPrototypeOf(GDate, D);
  GDate.now = now;
  window.Date = GDate;
  window.CLOCK = {
    ok: false, freeze: null, get skew() { return skew; },
    /* the server's time, and when (by this clock) the question was sent */
    from(serverNow, askedAt) {
      if (typeof serverNow !== 'number') return;
      const mid = askedAt + (GDate.now() - askedAt) / 2, s = skew + (serverNow - mid);
      skew = Math.abs(s) < 60e3 ? 0 : Math.round(s); this.ok = true;
      try { localStorage.setItem('gw_skew', String(skew)); } catch (e) {}
    },
  };
})();
/* Crash catcher: if something in the game breaks, say so (instead of a frozen screen) with the details to send in.
   Kept here, apart from the game's code, so it still works when the rest fails to start. */
let crashShown = false;
function crashBar(msg, where) {
  if (crashShown || !msg || window.BOOT_FAIL) return;
  if (typeof GAME_VERSION === 'undefined' && window.bootRetry) { window.bootRetry(); return; }   // 0.1.93a: a file is missing, so nothing has started yet: load again
  if (/^Script error\.?$|ResizeObserver loop|Load failed|NetworkError|Failed to fetch|AbortError|without an in-progress transaction|database connection is closing|IDBDatabase|indexedDB/i.test(msg)) return;   // noise from other sites, the network or the browser (iOS closes Firebase's sign-in storage while the app sleeps; it retries on its own)
  crashShown = true;
  const det = [`IdleGlade ${typeof GAME_VERSION !== 'undefined' ? GAME_VERSION : '?'}`, `Error: ${msg}`, where ? `At: ${where}` : '', `Screen: ${innerWidth}x${innerHeight} @${devicePixelRatio}x · ${matchMedia('(display-mode: standalone)').matches ? 'installed app' : 'browser'}`, `Device: ${navigator.userAgent}`, `Time: ${new Date().toISOString()}`].filter(Boolean).join('\n');
  const el = document.createElement('div'); el.className = 'crashbar'; el.setAttribute('role', 'alert');
  el.innerHTML = `<b>Something went wrong</b><span>Your progress is saved. Reloading usually fixes it. If it keeps happening, copy the details and send them to us on Discord.</span>
    <div class="cbb"><button class="btn gold" data-cb="reload">Reload</button><button class="btn ghost" data-cb="copy">Copy details</button><button class="btn ghost" data-cb="x">Close</button></div>`;
  el.addEventListener('click', async e => {
    const k = e.target.closest('[data-cb]')?.dataset.cb; if (!k) return;
    if (k === 'reload') { try { if (typeof save === 'function') save(); } catch (er) {}
      try { await Promise.race([(async () => { for (const n of await caches.keys()) { const c = await caches.open(n); for (const r of await c.keys()) if (/\.(js|css)$/.test(new URL(r.url).pathname)) await c.delete(r); } })(), new Promise(r => setTimeout(r, 2000))]); } catch (er) {}   // 0.1.113: and fetch the game's code again (the save isn't in there)
      location.reload(); }
    if (k === 'x') el.remove();
    if (k === 'copy') { try { await navigator.clipboard.writeText(det); e.target.textContent = 'Copied ✓'; } catch (er) { prompt('Copy these details:', det); } }
  });
  (document.body || document.documentElement).append(el);
}
addEventListener('error', e => { if (e.target && e.target !== window) return; crashBar(e.message, e.filename ? `${e.filename.split('/').pop()}:${e.lineno}:${e.colno}` : '' + (e.error?.stack ? '' : '')); });
addEventListener('unhandledrejection', e => { const r = e.reason; if (!r || r instanceof Event) return;   // a script or picture that didn't load: not a crash
  crashBar(r?.message || String(r || ''), r?.stack ? String(r.stack).split('\n').slice(0, 2).join(' | ') : ''); });
