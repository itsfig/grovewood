/* CLOUD ACCOUNTS (Firebase): sign in with Google or email to keep your progress online and load it on any device.
   Uses FIREBASE_CONFIG from js/firebase-config.js. Where Firebase can't load (no config yet, or a host that blocks
   outside connections, like the claude.ai preview), the Account section says so and the game keeps saving in this
   browser exactly as before. One document per player: saves/<their account id>, which only they can read or write. */
const FB_VER = '10.12.2', SITE_URL = window.GROVEWOOD_SITE || '';
const CLOUD = { state: 'loading', user: null, last: 0, dirty: false, err: '', pending: null, mode: 'signin' };
let fbAuth = null, fbDb = null, cloudTimer = 0, acEmail = '', acPass = '';

/* ---------- starting up ---------- */
function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }); }
async function cloudStart() {
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey) { CLOUD.state = 'off'; return cloudUI(); }
  try {
    for (const m of ['app', 'auth', 'firestore']) await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-${m}-compat.js`);
    firebase.initializeApp(cfg);
    fbAuth = firebase.auth(); fbDb = firebase.firestore();
    try { await fbAuth.getRedirectResult(); } catch (e) { cloudErr(e); }   // coming back from a Google sign-in page
    fbAuth.onAuthStateChanged(u => { CLOUD.user = u; CLOUD.state = u ? 'in' : 'out'; cloudUI(); if (u) cloudPull(); });
  } catch (e) { CLOUD.state = 'blocked'; cloudUI(); }   // this host doesn't allow Firebase (the claude.ai preview)
}

/* ---------- saving to your account ---------- */
/* Every normal save also marks the account copy as out of date; it's sent at most every 20 seconds,
   and right away when you leave or hide the game. */
const _localSave = save;
save = function () { _localSave(); if (CLOUD.user && !CLOUD.pending) { CLOUD.dirty = true; if (!cloudTimer) cloudTimer = setTimeout(cloudPush, 20000); } };
async function cloudPush() {
  clearTimeout(cloudTimer); cloudTimer = 0;
  if (!CLOUD.user || CLOUD.pending || !CLOUD.dirty) return;
  CLOUD.dirty = false;
  try {
    await fbDb.collection('saves').doc(CLOUD.user.uid).set({
      save: JSON.stringify(S), total: totalLvl(), played: Math.floor(S.stats.played || 0), ver: GAME_VERSION,
      updated: firebase.firestore.FieldValue.serverTimestamp(),
    });
    CLOUD.last = Date.now(); CLOUD.err = ''; if (view === 'settings') rSettings();
  } catch (e) { CLOUD.dirty = true; cloudErr(e); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cloudPush(); });
addEventListener('pagehide', () => cloudPush());

/* ---------- loading from your account ---------- */
/* On sign-in: keep whichever save is further along (total level, then time played).
   A brand new game always gives way to the account's save. If one has the higher level and the other more
   play time, ask. */
const fresh0 = s => (s.stats?.played || 0) < 120 && Object.values(s.skills || {}).every(k => !k.xp);
async function cloudPull() {
  try {
    const snap = await fbDb.collection('saves').doc(CLOUD.user.uid).get();
    if (!snap.exists) { CLOUD.dirty = true; return cloudPush(); }   // first sign-in: this browser's progress becomes the account's
    const d = snap.data(), cs = (() => { try { return mergeSave(JSON.parse(d.save)); } catch (e) { return null; } })();
    if (!cs) return;
    const lt = totalLvl(), lp = S.stats.played || 0, ct = d.total || 0, cp = d.played || 0;
    if (fresh0(S) || (ct >= lt && cp >= lp)) return useCloud(cs, d);
    if (lt >= ct && lp >= cp) { CLOUD.dirty = true; return cloudPush(); }
    CLOUD.pending = { cs, d }; cloudAsk();   // unclear: let the player pick
  } catch (e) { cloudErr(e); }
}
function useCloud(cs, d) {
  CLOUD.pending = null;
  S = cs; hits = 0; vs = S.act.skill;
  _localSave(); offline();   // what your character did since that save, on any device
  CLOUD.last = d.updated?.toMillis?.() || Date.now();
  restart(); rScene(); rAll(); if (view === 'settings') rSettings();
  toast('Loaded your saved progress');
}
/* Pick between this browser's save and the account's */
function cloudAsk() {
  const { d } = CLOUD.pending, card = (who, t, p, when, k) => `<button class="set col pick" data-acct="${k}"><span><b>${who}</b><small>Total level ${fmt(t)} · ${dur(p)} played${when ? ` · saved ${when}` : ''}</small></span><span class="btn">Use this one</span></button>`;
  sheetId = null;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic notesic">${TROPHY}</span><div><b>Which progress do you want?</b><small>This device and your account have different progress</small></div></div>
    <p class="note" style="text-align:left;margin:8px 0 12px">Pick one to keep. The other will be replaced.</p>
    <div class="list">${card('Saved in your account', d.total || 0, d.played || 0, d.updated?.toDate?.().toLocaleString() || '', 'cloud')}${card('On this device', totalLvl(), S.stats.played || 0, '', 'local')}</div>`;
  $('sheet').hidden = false;
}

/* ---------- the Account section in Settings ---------- */
function accountHTML() {
  const head = '<h2>Account</h2>';
  if (CLOUD.state === 'loading') return head + '<div class="set col"><span><b>Connecting…</b></span></div>';
  if (CLOUD.state === 'off' || CLOUD.state === 'blocked') return head + `<div class="set col"><span><b>Accounts aren't available here</b><small>${CLOUD.state === 'blocked' ? 'This preview can\'t connect to accounts. ' : ''}Your progress saves in this browser only. Use the save code under Backup to move it.${SITE_URL ? ' To save to an account, play on the Grovewood site.' : ''}</small></span>${SITE_URL ? `<a class="btn" href="${SITE_URL}" target="_blank" rel="noopener">Open the Grovewood site</a>` : ''}</div>`;
  const err = CLOUD.err ? `<p class="acerr" role="alert">${esc(CLOUD.err)}</p>` : '';
  if (CLOUD.state === 'in') {
    const u = CLOUD.user, ago = CLOUD.last ? (Date.now() - CLOUD.last < 60e3 ? 'just now' : `${dur((Date.now() - CLOUD.last) / 1000)} ago`) : 'not yet';
    return head + `<div class="set col"><span><b>Signed in</b><small>${esc(u.email || u.displayName || 'Your account')} · Last saved ${ago}</small><small>Your progress saves to your account automatically and loads on any device you sign in on.</small></span>${err}
      <span class="row2"><button class="btn" data-acct="push">Save now</button><button class="btn ghost" data-acct="out">Sign out</button></span></div>`;
  }
  const up = CLOUD.mode === 'signup';
  return head + `<div class="set col acbox"><span><b>${up ? 'Create an account' : 'Sign in to save your progress'}</b><small>Keep your progress safe and play on any device. Your current progress comes with you.</small></span>
    <button class="btn gbtn" data-acct="google"><svg viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z"/><path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3a11.5 11.5 0 0 0 10.2 6.3z"/><path fill="#FBBC05" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4z"/><path fill="#EA4335" d="M12 5c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3C6.5 7 9 5 12 5z"/></svg>Continue with Google</button>
    <span class="acor">or with email</span>
    <form class="acform" id="acForm"><input id="acEmail" type="email" autocomplete="email" placeholder="Email" value="${esc(acEmail)}" required>
      <input id="acPass" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" placeholder="${up ? 'Password (6+ characters)' : 'Password'}" value="${esc(acPass)}" required minlength="6">
      ${err}<button class="btn gold" type="submit">${up ? 'Create account' : 'Sign in'}</button></form>
    <span class="row2 aclinks"><button class="linkbtn" data-acct="${up ? 'mode-in' : 'mode-up'}">${up ? 'I already have an account' : 'New here? Create an account'}</button>${up ? '' : '<button class="linkbtn" data-acct="reset">Forgot password?</button>'}</span></div>`;
}
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function cloudUI() {
  if (view === 'settings') rSettings();
  const n = document.querySelector('main > .note');
  if (n) n.textContent = CLOUD.state === 'in' ? 'Progress saves to your account.' : 'Progress saves in this browser. Sign in under Settings to keep it safe.';
}
/* Friendlier words for Firebase's errors */
function cloudErr(e) {
  const c = e?.code || '', m = {
    'auth/invalid-email': "That email doesn't look right.", 'auth/missing-password': 'Enter your password.',
    'auth/invalid-credential': 'That email or password is wrong.', 'auth/wrong-password': 'That password is wrong.', 'auth/user-not-found': 'No account with that email. Create one?',
    'auth/email-already-in-use': 'There is already an account with that email. Sign in instead.', 'auth/weak-password': 'Use at least 6 characters for your password.',
    'auth/too-many-requests': 'Too many tries. Wait a minute and try again.', 'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '', 'auth/unauthorized-domain': 'Sign-in isn\'t set up for this site yet.',
    'permission-denied': "Your account couldn't be reached. Try signing out and back in.", 'unavailable': 'Offline: your progress will be saved to your account when you are back online.',
  };
  CLOUD.err = c in m ? m[c] : 'Something went wrong. Please try again.';
  if (view === 'settings') rSettings();
}
async function acctAction(a) {
  CLOUD.err = '';
  try {
    if (a === 'google') {
      const p = new firebase.auth.GoogleAuthProvider();
      try { await fbAuth.signInWithPopup(p); }
      catch (e) { if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') await fbAuth.signInWithRedirect(p); else throw e; }
    }
    else if (a === 'mode-up' || a === 'mode-in') { CLOUD.mode = a === 'mode-up' ? 'signup' : 'signin'; rSettings(); }
    else if (a === 'reset') {
      if (!acEmail) { CLOUD.err = 'Enter your email above first.'; rSettings(); return; }
      await fbAuth.sendPasswordResetEmail(acEmail); toast('Password reset email sent');
    }
    else if (a === 'push') { CLOUD.dirty = true; await cloudPush(); if (!CLOUD.err) toast('Saved to your account'); }
    else if (a === 'out') { CLOUD.dirty = true; await cloudPush(); await fbAuth.signOut(); toast('Signed out. Your progress stays on this device too'); }
    else if (a === 'cloud' && CLOUD.pending) { closeSheet(); useCloud(CLOUD.pending.cs, CLOUD.pending.d); }
    else if (a === 'local' && CLOUD.pending) { closeSheet(); CLOUD.pending = null; CLOUD.dirty = true; await cloudPush(); toast('Kept this device\'s progress'); }
  } catch (e) { cloudErr(e); }
}
document.addEventListener('input', e => { if (e.target.id === 'acEmail') acEmail = e.target.value.trim(); if (e.target.id === 'acPass') acPass = e.target.value; });
document.addEventListener('submit', async e => {
  if (e.target.id !== 'acForm') return;
  e.preventDefault(); CLOUD.err = '';
  try {
    if (CLOUD.mode === 'signup') await fbAuth.createUserWithEmailAndPassword(acEmail, acPass);
    else await fbAuth.signInWithEmailAndPassword(acEmail, acPass);
    acPass = '';
  } catch (er) { cloudErr(er); }
});
document.addEventListener('click', e => { const b = e.target.closest('[data-acct]'); if (b) { e.preventDefault(); e.stopPropagation(); acctAction(b.dataset.acct); } }, true);
setInterval(() => { if (view === 'settings' && CLOUD.state === 'in' && !document.querySelector('#p-settings :focus')) rSettings(); }, 30000);   // keep "last saved" fresh
cloudStart();
