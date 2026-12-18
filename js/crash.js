/* Crash catcher: if something in the game breaks, say so (instead of a frozen screen) with the details to send in.
   Kept here, apart from the game's code, so it still works when the rest fails to start. */
let crashShown = false;
function crashBar(msg, where) {
  if (crashShown || !msg) return;
  if (/^Script error\.?$|ResizeObserver loop|Load failed|NetworkError|Failed to fetch|AbortError|without an in-progress transaction|database connection is closing|IDBDatabase|indexedDB/i.test(msg)) return;   // noise from other sites, the network or the browser (iOS closes Firebase's sign-in storage while the app sleeps; it retries on its own)
  crashShown = true;
  const det = [`Grovewood ${typeof GAME_VERSION !== 'undefined' ? GAME_VERSION : '?'}`, `Error: ${msg}`, where ? `At: ${where}` : '', `Screen: ${innerWidth}x${innerHeight} @${devicePixelRatio}x · ${matchMedia('(display-mode: standalone)').matches ? 'installed app' : 'browser'}`, `Device: ${navigator.userAgent}`, `Time: ${new Date().toISOString()}`].filter(Boolean).join('\n');
  const el = document.createElement('div'); el.className = 'crashbar'; el.setAttribute('role', 'alert');
  el.innerHTML = `<b>Something went wrong</b><span>Your progress is saved. Reloading usually fixes it. If it keeps happening, copy the details and send them to us on Discord.</span>
    <div class="cbb"><button class="btn gold" data-cb="reload">Reload</button><button class="btn ghost" data-cb="copy">Copy details</button><button class="btn ghost" data-cb="x">Close</button></div>`;
  el.addEventListener('click', async e => {
    const k = e.target.closest('[data-cb]')?.dataset.cb; if (!k) return;
    if (k === 'reload') { try { if (typeof save === 'function') save(); } catch (er) {} location.reload(); }
    if (k === 'x') el.remove();
    if (k === 'copy') { try { await navigator.clipboard.writeText(det); e.target.textContent = 'Copied ✓'; } catch (er) { prompt('Copy these details:', det); } }
  });
  (document.body || document.documentElement).append(el);
}
addEventListener('error', e => { if (e.target && e.target !== window) return; crashBar(e.message, e.filename ? `${e.filename.split('/').pop()}:${e.lineno}:${e.colno}` : '' + (e.error?.stack ? '' : '')); });
addEventListener('unhandledrejection', e => { const r = e.reason; if (!r || r instanceof Event) return;   // a script or picture that didn't load: not a crash
  crashBar(r?.message || String(r || ''), r?.stack ? String(r.stack).split('\n').slice(0, 2).join(' | ') : ''); });
