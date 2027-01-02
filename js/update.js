/* UPDATE CHECK: version.json on the site names the latest version. When it differs from this copy's GAME_VERSION,
   play stops behind an "Update available" screen until you update. Updating saves first (to your account too),
   then loads the page fresh with the new version in the address, so no cached files are used.
   Checked when the game opens, every minute, when you switch screens and whenever you come back to it. Offline: no check, keep playing. */
const MY_VER = GAME_VERSION.split(' ').pop();
/* Version order: 0.1.30h < 0.1.31 < 0.1.31a, and after z comes aa. A cached version.json can be OLDER than this copy: that's never an update */
const verKey = v => v.split('.').map(p => { const m = /^(\d+)([a-z]*)$/.exec(p) || [0, 0, '']; return String(+m[1]).padStart(5, '0') + m[2].padStart(3, ' '); }).join('.');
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
  el.innerHTML = `<div class="updbox"><span class="ic notesic"><span class="si"><img class="siimg" src="art/story/ic-scroll.webp" alt="" draggable="false"></span></span><b>${tried ? 'Almost ready' : 'Update available'}</b>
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

/* ---------- THE MOVE TO IDLEGLADE.COM (0.1.93b) ----------
   Saves on a device belong to the web address, so the old address can't just send people over: guests would start again.
   The old address shows a screen instead: signed-in players are saved one last time and sign in at the new address;
   guests can make an account first, or take their save along in the link (#save=..., which is never sent to any server). */
const NEW_SITE = 'https://idleglade.com/';
const movedHere = () => (window.GAME_MOVED && /github\.io$/.test(location.hostname)) || (/^localhost$/.test(location.hostname) && /[?&]moved=1/.test(location.search));
function movedScreen() {
  let box = null, last = '', done = false; const t0 = Date.now();
  const close = () => { box?.remove(); box = null; last = ''; };
  const put = (key, html) => { if (last === key && box) return; close(); last = key; box = document.createElement('div'); box.className = 'tabsleep moved'; box.setAttribute('role', 'dialog');
    box.innerHTML = `<div class="tsbox"><img src="${LOGO}" alt="IdleGlade">${html}</div>`; box.addEventListener('click', act); document.body.append(box); };
  const freeze = () => { done = true; S.on = false; tabAsleep = true; };   // this copy stops here, so it can't save over the new address later
  async function act(e) {
    const k = e.target.closest('[data-mv]')?.dataset.mv; if (!k) return;
    if (k === 'signup') { close(); movedScreen.wait = Date.now() + 3000; openProfile('profile'); acctAction('signup'); }
    if (k === 'take') { save(); const u = NEW_SITE + '#save=' + encodeURIComponent(saveCode()); freeze(); location.href = u; }
    if (k === 'copy') { try { await navigator.clipboard.writeText(saveCode()); e.target.textContent = 'Copied ✓'; } catch (er) { prompt('Copy your save code:', saveCode()); } }
    if (k === 'go') location.href = NEW_SITE;
  }
  const install = '<p class="mvnote">On your Home Screen? Open IdleGlade.com, add it to your Home Screen, then remove this old one.</p>';
  async function tick() {
    if (done) return;
    if (CLOUD.pending) { close(); return; }   // choosing between two saves: let that finish first
    if (CLOUD.state === 'in') {
      if (movedScreen.busy) return; movedScreen.busy = true;
      put('saving', '<b>We\'ve moved!</b><p>Saving your progress to your account…</p>');
      try { save(); CLOUD.dirty = true; await Promise.race([cloudPush(), new Promise(r => setTimeout(r, 12000))]); } catch (er) {}
      movedScreen.busy = false;
      if (CLOUD.sync === 'error' || CLOUD.dirty) { put('fail', '<b>We\'ve moved!</b><p>Your progress couldn\'t be saved to your account yet. Check your connection. Trying again…</p>'); return; }
      const google = (CLOUD.user?.providerData || []).some(p => p?.providerId === 'google.com'), who = CLOUD.user?.email || '';
      put('in', `<b>We've moved!</b><p>The game now lives at <strong>IdleGlade.com</strong>. Everything is saved to your account.</p><p>Sign in there ${google ? 'with Google' : 'with your email and password'}${who ? ` (${updEsc(who)})` : ''} and carry on.</p><button class="btn gold" type="button" data-mv="go">Go to IdleGlade.com</button>${install}`);
      freeze(); return;
    }
    if (CLOUD.state === 'loading' && Date.now() - t0 < 10000) return;
    if (fresh0(S) && !(S.qstep > 0)) { done = true; location.replace(NEW_SITE); return; }   // nothing to bring
    if (!$('sheet').hidden || Date.now() < (movedScreen.wait || 0)) return;   // making an account
    put('out-' + CLOUD.state, `<b>We've moved!</b><p>The game now lives at <strong>IdleGlade.com</strong>. You're playing without an account, so bring your progress with you:</p>
      ${CLOUD.state === 'out' ? '<button class="btn gold" type="button" data-mv="signup">Create a free account</button><small>Best choice, and needed for the Home Screen app. Then sign in at IdleGlade.com.</small>' : ''}
      <button class="btn${CLOUD.state === 'out' ? ' ghost' : ' gold'}" type="button" data-mv="take">Bring my progress in the link</button><small>Opens IdleGlade.com in this browser with your save.</small>
      <button class="linkbtn" type="button" data-mv="copy">Copy my save code instead</button>`);
  }
  tick(); setInterval(tick, 1000);
}
if (movedHere()) movedScreen();

/* The new address: a save brought over in the link. Only offered to someone who isn't signed in, and only after they say yes */
async function takeSaveLink() {
  const m = /^#save=(.+)$/.exec(location.hash); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  let d = null; try { d = readCode(decodeURIComponent(m[1])); } catch (e) {}
  const plain = v => typeof v === 'string' ? !/[<>"`]/.test(v) : v && typeof v === 'object' ? Object.entries(v).every(([k, x]) => plain(k) && plain(x)) : true;   // a real save has no web code in it
  if (!d || !plain(d)) { toast("That link's progress couldn't be read. Go back and copy your save code instead"); return; }
  for (let i = 0; i < 40 && CLOUD.state === 'loading'; i++) await new Promise(r => setTimeout(r, 250));
  if (CLOUD.state === 'in') { toast('You\'re signed in, so your account\'s progress is used'); return; }
  const tl = s => SKILLS.reduce((t, k) => t + lvlFrom(s.skills?.[k.id]?.xp || 0).L, 0), has = !fresh0(S);
  const el = document.createElement('div'); el.className = 'tabsleep moved'; el.setAttribute('role', 'dialog');
  el.innerHTML = `<div class="tsbox"><img src="${LOGO}" alt="IdleGlade"><b>Welcome to the new home!</b><p>Bring your progress here? Total Level <strong>${fmt(tl(d))}</strong> · <strong>${fmt(Math.floor(d.coins || 0))}</strong> coins</p>${has ? `<p class="mvnote">This replaces the progress already on this device here (Total Level ${fmt(tl(S))}).</p>` : ''}
    <button class="btn gold" type="button" data-mv="yes">Bring my progress</button><button class="btn ghost" type="button" data-mv="no">Not now</button></div>`;
  el.addEventListener('click', e => {
    const k = e.target.closest('[data-mv]')?.dataset.mv; if (!k) return; el.remove(); if (k !== 'yes') return;
    S = d; S.set.dev = false; hits = 0; vs = S.act.skill; if (typeof regInsc === 'function') regInsc(S); if (S.seen) offline();
    save(); restart(); applyLook(); rScene(); rAll(); toast('Welcome! Your progress is here');
  });
  document.body.append(el);
}
takeSaveLink();
