/* UPDATE CHECK: version.json on the site names the latest version. When it differs from this copy's GAME_VERSION,
   play stops behind an "Update available" screen until you update. Updating saves first (to your account too),
   then loads the page fresh with the new version in the address, so no cached files are used.
   Checked when the game opens, every minute, when you switch screens and whenever you come back to it. Offline: no check, keep playing. */
const MY_VER = GAME_VERSION.split(' ').pop();
/* Version order: 0.1.30h < 0.1.31 < 0.1.31a. A cached version.json can be OLDER than this copy: that's never an update */
const verKey = v => v.split('.').map(p => { const m = /^(\d+)([a-z]*)$/.exec(p) || [0, 0, '']; return String(+m[1]).padStart(5, '0') + m[2].padEnd(3, ' '); }).join('.');
const isNewer = v => verKey(v) > verKey(MY_VER);
let updWanted = '';
async function checkUpdate() {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const latest = String((await r.json()).v || '');
    if (latest && isNewer(latest)) showUpdate(latest);
    else { document.getElementById('updWall')?.remove(); updWanted = ''; }   // already up to date (a cached older version.json): drop a stale prompt
  } catch (e) {}   // offline or no version file: keep playing
}
/* Kept free of the rest of the game's code, so the update screen still works if a broken version can't start */
const updEsc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
function showUpdate(latest) {
  updWanted = latest;
  let el = document.getElementById('updWall');
  if (!el) { el = document.createElement('div'); el.id = 'updWall'; el.className = 'updwall'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); document.body.append(el); }
  /* Came back from an update but still got the old files (the site can take a minute to update everywhere) */
  const tried = new URLSearchParams(location.search).get('v') === latest;
  el.innerHTML = `<div class="updbox"><span class="ic notesic"><span class="si"><img class="siimg" src="art/icons/whats-new.webp" alt="" draggable="false"></span></span><b>${tried ? 'Almost ready' : 'Update available'}</b>
    <p>${tried ? `${GAME_NAME} ${updEsc(latest)} is still on its way to your device. Wait a minute, then try again.` : `${GAME_NAME} ${updEsc(latest)} is out! Update to keep playing. Your progress is saved first.`}</p>
    <button class="btn gold" id="updGo">${tried ? 'Try again' : 'Update now'}</button><small>You have ${updEsc(MY_VER)}</small></div>`;
  document.getElementById('updGo').onclick = doUpdate;
}
async function doUpdate() {
  const b = document.getElementById('updGo'); if (b) { b.disabled = true; b.textContent = 'Saving…'; }
  /* The loading screen comes up and fills partway while your progress saves, then the new version loads */
  const sp = document.getElementById('splash'), t0 = Date.now();
  if (sp) { document.getElementById('spMsg').textContent = 'Saving your progress…'; sp.hidden = false; sp.classList.add('saving'); document.getElementById('updWall')?.remove(); }
  try { save(); } catch (e) {}
  try { if (typeof cloudPush === 'function' && CLOUD.user) { CLOUD.dirty = true; await Promise.race([cloudPush(), new Promise(r => setTimeout(r, 4000))]); } } catch (e) {}
  try { if (typeof cloudBackup === 'function' && CLOUD.user) await Promise.race([cloudBackup(), new Promise(r => setTimeout(r, 4000))]); } catch (e) {}   // a backup of this version's save, in case the update goes wrong
  if (sp) { document.getElementById('spMsg').textContent = `Updating to Alpha ${updWanted}…`; await new Promise(r => setTimeout(r, Math.max(0, 1100 - (Date.now() - t0)))); }   // let the bar fill a little
  const u = new URL(location.href); u.searchParams.set('v', updWanted || Date.now()); u.searchParams.set('t', Date.now());   // t: a new address every try, so a copy saved before the update reached the site is never reused
  location.replace(u.toString());
}
/* After a good update, tidy the address (only on the game's own site; the claude.ai page keeps its own) */
if (/github\.io$|(^|\.)idleglade\.com$/.test(location.hostname) && new URLSearchParams(location.search).get('v') === MY_VER) history.replaceState(null, '', location.pathname + location.hash);
let updLast = 0;
const checkSoon = () => { if (Date.now() - updLast > 20000) { updLast = Date.now(); checkUpdate(); } };   // at most every 20 seconds
checkUpdate(); updLast = Date.now();
setInterval(() => { updLast = Date.now(); checkUpdate(); }, 60000);   // every minute while open
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkSoon(); });   // coming back to the game
addEventListener('pageshow', checkSoon); addEventListener('focus', checkSoon);
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', checkSoon));   // switching screens
/* Offline cache (sw.js): the game opens without signal, and each update's files arrive together.
   Only on the game's own site (the claude.ai preview runs in a frame of its own) */
if ('serviceWorker' in navigator && /github\.io$|(^|\.)idleglade\.com$|^localhost$|^127\.0\.0\.1$/.test(location.hostname)) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

