/* CLOUD ACCOUNTS (Firebase): sign in with Google or email to keep your progress online and load it on any device.
   Uses FIREBASE_CONFIG from js/firebase-config.js. Where Firebase can't load (no config yet, or a host that blocks
   outside connections, like the claude.ai preview), the Account section says so and the game keeps saving in this
   browser exactly as before. One document per player: saves/<their account id>, which only they can read or write. */
const FB_VER = '10.12.2', SITE_URL = window.GROVEWOOD_SITE || '';
const CLOUD = { state: 'loading', user: null, last: 0, dirty: false, err: '', pending: null, mode: 'signin', name: null, sync: 'saved', acctOpen: false };
const SID = Math.random().toString(36).slice(2);   // this open copy of the game, so it can tell its own saves from another device's
let fbAuth = null, fbDb = null, fbFn = null, cloudTimer = 0, acEmail = '', acPass = '';

/* The Dev Menu is for admin accounts only: off until an admin signs in (so it's never left on for anyone else) */
/* S.hid (0.1.112a): this save belongs to a developer, so skills still hidden from players stay open while the game starts, before the account is checked.
   Without it, training one of them turned into cutting trees at every start. sure: the account really was checked */
function setDev(on, sure = true) { if (sure) { if (on) S.hid = 1; else delete S.hid; } if (!on && DEVSNAP) devModeOff(true); const was = !!S.set.dev; S.set.dev = !!on; devPill(); try { rememberDevAudio(); audioSessionSet(); } catch (e) {} if (was !== S.set.dev) { _saveLocal(); if (stageView()) rSkill(); if (view === 'settings') rSettings(); } }   // always redraws the button, whatever the save said
const _saveLocal = () => { if (DEVSNAP) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
S.set.dev = false; devPill();
/* ---------- starting up ---------- */
function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }); }
async function cloudStart() {
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey) { CLOUD.state = 'off'; return cloudUI(); }
  try {
    for (const m of ['app', 'auth', 'firestore', 'functions']) await loadScript(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-${m}-compat.js`);
    firebase.initializeApp(cfg);
    fbAuth = firebase.auth(); fbDb = firebase.firestore(); try { fbFn = firebase.functions(); } catch (e) {}
    try { await fbAuth.getRedirectResult(); } catch (e) { cloudErr(e); }   // coming back from a Google sign-in page
    fbAuth.onAuthStateChanged(async u => { CLOUD.user = u; CLOUD.state = u ? 'in' : 'out'; CLOUD.name = null; CLOUD.admin = false; if (typeof INBOX !== 'undefined') Object.assign(INBOX, { news: [], mine: [], open: false, replies: 0, at: 0, got: 0, tab: 'in', talks: null, talk: null, players: null, sent: null }); if (!u) setDev(false); cloudUI(); if (u) { await serverHello(); await cloudPull(); await loadProfile(); pushSync(); setTimeout(checkPrizes, 2500); if (typeof inboxLoad === 'function') { INBOX.got = 0; inboxLoad(); } } });
  } catch (e) { CLOUD.state = 'blocked'; cloudUI(); }   // this host doesn't allow Firebase (the claude.ai preview)
}

/* ---------- saving to your account ---------- */
/* Every normal save also marks the account copy as out of date; it's sent at most every 20 seconds,
   and right away when you leave or hide the game. */
const _localSave = save;
save = function () { if (DEVSNAP) return; _localSave(); if (CLOUD.user && !CLOUD.pending) { CLOUD.dirty = true; if (CLOUD.sync !== 'error') setSync('pending'); if (!cloudTimer) cloudTimer = setTimeout(cloudPush, 20000); } };
function setSync(s) { if (CLOUD.sync === s) return; CLOUD.sync = s; cloudChip(); }
/* 0.1.99n: has this device read the account's save since signing in? Until it has, nothing is sent, so a new game can't replace it */
const accountRead = () => !!CLOUD.user && CLOUD.readFor === CLOUD.user.uid;
const accountIsRead = () => { if (CLOUD.user) CLOUD.readFor = CLOUD.user.uid; };
async function cloudPush() {
  clearTimeout(cloudTimer); cloudTimer = 0;
  if (!CLOUD.user || CLOUD.pending || CLOUD.hold || !CLOUD.dirty || DEVSNAP || tabAsleep || CLOUD.banned) return;   // Dev Mode changes never reach your account
  if (!accountRead()) { if (CLOUD.badSave !== CLOUD.user.uid) { await cloudPull(); if (!accountRead() && !cloudTimer) cloudTimer = setTimeout(cloudPush, 20000); } return; }   // 0.1.99n: never save over progress this device hasn't been able to look at
  CLOUD.dirty = false; setSync('saving');
  try {
    if (Date.now() - (CLOUD.rsCheck || 0) > 60000) {   // an admin may have restored this account since: take that instead of saving over it
      CLOUD.rsCheck = Date.now();
      const snap = await fbDb.collection('saves').doc(CLOUD.user.uid).get(), d = snap.data();
      if (d && adminRestored(d)) { const cs = mergeSave(JSON.parse(d.save)); takeRestore(cs, d); return; }
      takeRkReset(d);
    }
    const r = await serverSave();
    if (r && !r.ok) return turnedDown(r);
    if (r && typeof inboxPing === 'function') inboxPing(r.mail);   // something new in the Inbox?
    if (r) CLOUD.held = !!r.held;   // a new account waiting to join the Rankings
    /* your row in the Rankings: the server fills in the numbers from the save it just accepted (0.1.67).
       Without the server, or if your row isn't there yet, send it from here (doesn't hold up the save) */
    if (CLOUD.name && !(r?.ok && r.ranked)) pushRank().catch(() => {}).then(() => { if (r?.ok && !r.ranked) { CLOUD.dirty = true; setTimeout(cloudPush, 1500); } });
    CLOUD.last = CLOUD.syncAt = Date.now(); CLOUD.err = ''; setSync(CLOUD.dirty ? 'pending' : 'saved'); if (view === 'settings') rSettings();
  } catch (e) { CLOUD.dirty = true; setSync('error'); cloudErr(e); }
}
/* Update backups: when a new version is installed, a copy of the save as it was goes to the account first.
   They live in their own place (backups/<player>/versions/<version>), which the server's rules make write-once:
   the game can add one, but nobody can change or delete it afterwards, so there's always a clean copy to roll back to.
   Each holds the server's own time it was made. One per version; they're tiny (a few KB), so all are kept. */
const bkCol = () => fbDb.collection('backups').doc(CLOUD.user.uid).collection('versions');
async function cloudBackup() {
  if (!CLOUD.user || CLOUD.pending || DEVSNAP || !fbDb || !accountRead()) return;
  const ver = GAME_VERSION.split(' ').pop(), ref = bkCol().doc('v' + ver.replace(/[^0-9a-z]/gi, '_'));
  if ((await ref.get()).exists) return;   // this version's backup is already made (and can't be replaced)
  await ref.set({ save: JSON.stringify(S), ver, total: totalLvl(), at: firebase.firestore.FieldValue.serverTimestamp(), atMs: Date.now() });
}
async function cloudBackups() {
  if (!CLOUD.user || !fbDb) return [];
  const q = await bkCol().orderBy('atMs', 'desc').limit(5).get();
  return q.docs.map(d => ({ k: d.id, ...d.data(), at: d.data().at?.toMillis?.() || d.data().atMs }));
}
async function restoreBackup(k) {
  const b = (await cloudBackups()).find(x => x.k === k); if (!b) return;
  const cs = mergeSave(JSON.parse(b.save)); cs.seen = Date.now(); useCloud(cs, { updated: null }); CLOUD.dirty = true; await cloudPush();
  restoredPop(`Your progress is back to how it was before ${b.ver}.`);
}
/* ---------- Admin: put back a player's backup ----------
   Finds the player by Rankings name (or account ID), lists their backups, and writes the one you pick over their save.
   The save is marked restoredAt, so their game takes it next time it checks (opening the game, or within a minute if it's open),
   even though their device's save is further along. Needs the admin rules: admins may read backups and write saves. */
/* A restore is a big change: say so in the middle of the screen, and wait for OK */
function restoredPop(msg) {
  document.querySelector('.fullpop.rspop')?.remove();
  const el = document.createElement('div'); el.className = 'fullpop rspop'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="fpbox"><span class="fpic rsic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 8v4l3 2"/></svg></span>
    <b>Your save was restored</b><p>${msg} Everything after that point was replaced.</p>
    <div class="fpbtns"><button class="btn gold" data-rs="ok">OK</button></div></div>`;
  el.addEventListener('click', e => { if (e.target.closest('[data-rs]')) el.remove(); });
  document.body.append(el);
}
const adminRestored = d => { const t = d.restoredAt?.toMillis?.() || 0; return t > (S.restoredSeen || 0); };
function takeRestore(cs, d) {
  const t = d.restoredAt.toMillis();
  /* 0.1.98a: the account's save has been played on since that restore, so it isn't news: this device just hadn't heard of it
     (a new phone, or the move to IdleGlade.com). Load it like any other save, with the time away counted */
  if ((cs.restoredSeen || 0) >= t) { useCloud(cs, d); return; }
  cs.restoredSeen = t; cs.seen = Date.now(); useCloud(cs, d);   // no away catch-up on top of a restore
  restoredPop(`The IdleGlade team restored your progress to how it was before ${d.ver || 'an update'}.`);
}
async function adminFind(q) {
  q = q.trim(); if (!q) throw new Error('Type a player name or account ID');
  let uid = q, name = '';
  const n = await fbDb.collection('names').doc(q.toLowerCase()).get();
  if (n.exists) { uid = n.data().uid; name = q; }
  const qs = await fbDb.collection('backups').doc(uid).collection('versions').orderBy('atMs', 'desc').limit(12).get();
  const rank = (await fbDb.collection('ranks').doc(uid).get().catch(() => null))?.data() || null;
  const banned = !!(await fbDb.collection('bans').doc(uid).get().catch(() => null))?.exists;
  if (rank?.name) name = rank.name;   // as it shows in the Rankings
  return { uid, name, rank, banned, list: qs.docs.map(x => ({ k: x.id, ...x.data(), at: x.data().at?.toMillis?.() || x.data().atMs })) };
}
/* Admin: set a player's XP for this week or month back to 0. Their game sees the note in their save within a minute
   and starts counting again from then, so the old number doesn't come back */
async function adminResetGains(uid, k) {
  const id = perNow(k), ts = firebase.firestore.FieldValue.serverTimestamp();
  const old = perOld(k, PER[k].start());
  await fbDb.collection('ranks').doc(uid).set({ ['g_' + id]: 0, ['l_' + id]: 0, ...(PER[k].start() < LABEL_SWITCH ? { ['g_' + old]: 0, ['l_' + old]: 0 } : {}) }, { merge: true });
  await fbDb.collection('saves').doc(uid).set({ rkReset: { [k]: id, at: ts } }, { merge: true });
}
/* Admin: ban (off the Rankings, no account saves, a banned screen on sign-in) or unban */
async function adminBan(uid, on, name) {
  if (on) { await fbDb.collection('bans').doc(uid).set({ name: name || '', by: CLOUD.user.uid, at: firebase.firestore.FieldValue.serverTimestamp() }); await fbDb.collection('ranks').doc(uid).delete().catch(() => {}); rankCache = {}; }
  else await fbDb.collection('bans').doc(uid).delete();
}
/* This player's side of a reset: start this week's / month's count again from now */
function takeRkReset(d) {
  const t = d?.rkReset?.at?.toMillis?.() || 0; if (!t || t <= (S.rkResetSeen || 0)) return;
  S.rkResetSeen = t; S.rk ||= {};
  for (const k of ['week', 'month']) if (d.rkReset[k] === perNow(k)) S.rk[k] = { id: perNow(k), x: allXp(), l: totalLvl(), cd: lateOn() };
  _localSave(); rankCache = {};
}
function bannedScreen() {
  if (document.querySelector('.banned')) return; CLOUD.banned = true;
  const d = document.createElement('div'); d.className = 'tabsleep banned';
  d.innerHTML = `<div class="tsbox"><b>This account has been banned</b><p>It can't be used to play IdleGlade or appear in the Rankings. If you think this is a mistake, contact us on Discord.</p><button class="btn ghost" type="button">Sign out</button></div>`;
  d.querySelector('button').onclick = async () => { try { await fbAuth.signOut(); } catch (e) {} location.reload(); };
  document.body.append(d);
}
async function adminRestore(uid, k) {
  const b = await fbDb.collection('backups').doc(uid).collection('versions').doc(k).get(); if (!b.exists) throw new Error('That backup is gone');
  const d = b.data(); let played = 0; try { played = Math.floor(JSON.parse(d.save).stats?.played || 0); } catch (e) {}
  await fbDb.collection('saves').doc(uid).set({ save: d.save, total: d.total || 0, played, ver: d.ver, updated: firebase.firestore.FieldValue.serverTimestamp(),
    restoredAt: firebase.firestore.FieldValue.serverTimestamp(), restoredBy: CLOUD.user.uid, restoredFrom: k }, { merge: true });
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cloudPush(); });
addEventListener('pagehide', () => cloudPush());

/* Another device saved after this one last saved or loaded: use that (it already includes everything up to when it was saved) */
async function cloudNewer() {
  if (!CLOUD.user || CLOUD.pending || DEVSNAP || !fbDb) return false;
  const asked = Date.now(), d = (await fbDb.collection('saves').doc(CLOUD.user.uid).get()).data();
  if (!d) return false;
  if (adminRestored(d)) { takeRestore(mergeSave(JSON.parse(d.save)), d); return true; }
  if (!d.by || d.by === SID || !(d.at > (CLOUD.syncAt || 0))) return false;
  if (Date.now() - asked > 3000) return false;   // answered too late: this device already counted its time away
  useCloud(mergeSave(JSON.parse(d.save)), d); return true;
}

/* ---------- loading from your account ---------- */
/* On sign-in: keep whichever save is further along (total level, then time played).
   A brand new game always gives way to the account's save. If one has the higher level and the other more
   play time, ask. */
const fresh0 = s => (s.stats?.played || 0) < 120 && Object.values(s.skills || {}).every(k => !k.xp);
let pulling = null;
const cloudPull = () => pulling ||= pullNow().finally(() => { pulling = null; });
async function pullNow() {
  if (typeof whenOpened === 'function') await whenOpened();   // 0.1.105a: loaded in the background: wait until it's on screen
  if (!CLOUD.user) return;
  try {
    const uid = CLOUD.user.uid;
    const snap = await fbDb.collection('saves').doc(uid).get();
    if (CLOUD.user?.uid !== uid) return;   // signed out or switched meanwhile
    if (!snap.exists) { accountIsRead(); CLOUD.dirty = true; return cloudPush(); }   // first sign-in: this browser's progress becomes the account's
    const d = snap.data(); let cs; try { cs = mergeSave(JSON.parse(d.save)); }
    catch (e) { CLOUD.badSave = uid; setSync('error'); crashBar(`Your account's save couldn't be opened: ${e?.message || e}`, String(e?.stack || '').split('\n').slice(1, 3).join(' | ')); return; }   // left as it is, and nothing is saved over it
    if (adminRestored(d)) return takeRestore(cs, d);   // an admin put back one of your backups: it wins over this device's save
    CLOUD.syncAt = Date.now(); accountIsRead();
    const lt = totalLvl(), lp = S.stats.played || 0, ct = d.total || 0, cp = d.played || 0;
    if (fresh0(S) || (ct >= lt && cp >= lp)) return useCloud(cs, d);
    if (lt >= ct && lp >= cp) { CLOUD.dirty = true; return cloudPush(); }
    CLOUD.pending = { cs, d }; cloudAsk();   // unclear: let the player pick
  } catch (e) { cloudErr(e); }
}
function useCloud(cs, d, test) {
  if (!test) accountIsRead();
  CLOUD.pending = null; if (DEVSNAP && !test) { DEVSNAP = null; devSpeed = devXp = devDmg = devLuck = devRegen = 1; devGod = false; document.body.removeAttribute('data-devmode'); }
  S = cs; hits = 0; vs = S.act.skill; S.set.dev = test ? true : !!CLOUD.admin; devPill(); try { rememberDevAudio(); audioSessionSet(); } catch (e) {}   // a save never turns the Dev Menu on; only an admin account does
  /* What your character did since that save, on any device. Count it before saving (a save marks "now" as the time you were last here),
     and drop any catch-up this device already showed for its own older copy, which has just been replaced */
  { const g = S.seen ? Date.now() - S.seen : 0, x0 = totalXp(); rep = null; $('modal').hidden = true; rkBase(); offline();   // rkBase first: a new week or month starts from before the time away
   
    awayLog(`Loaded your account's save (from ${dur(g / 1000)} ago) · counted +${fmt(totalXp() - x0)} XP${S.on || g < 15000 ? '' : ' (no activity running)'}`); }
  _localSave();
  if (!test) { CLOUD.last = d.updated?.toMillis?.() || Date.now(); CLOUD.syncAt = Date.now(); }
  if (!test && typeof gift157 === 'function') gift157();
  if (!test && typeof gift170 === 'function') gift170();
  if (!test && typeof gift182 === 'function') gift182();
  if (!test && typeof gift102 === 'function') gift102();
  if (!test && typeof huntGift === 'function') huntGift();
  if (!test && typeof retiredPop === 'function') setTimeout(retiredPop, 2500);
  if (typeof questSkip === 'function') questSkip();
  restart(); applyLook(); if (typeof audioSessionSet === 'function') audioSessionSet(); rScene(); rAll(); if (view === 'settings') rSettings();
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
/* 0.1.83: the Privacy policy, linked under the Account section */
const accountHTML = () => accountBody() + '<p class="privlink"><a href="privacy.html">Privacy policy</a></p>';
function accountBody() {
  const head = '<h2>Account</h2>';
  if (CLOUD.state === 'loading') return head + '<div class="set col"><span><b>Connecting…</b></span></div>';
  if (CLOUD.state === 'off' || CLOUD.state === 'blocked') return head + `<div class="set col"><span><b>Accounts aren't available here</b><small>${CLOUD.state === 'blocked' ? 'This preview can\'t connect to accounts. ' : ''}Your progress saves in this browser only. Use the save code under Save data in Settings to move it.${SITE_URL ? ` To save to an account, play on the ${GAME_NAME} site.` : ''}</small></span>${SITE_URL ? `<a class="btn" href="${SITE_URL}" target="_blank" rel="noopener">Open the IdleGlade site</a>` : ''}</div>`;
  const err = CLOUD.err ? `<p class="acerr" role="alert">${esc(CLOUD.err)}</p>` : '';
  if (CLOUD.state === 'in') {
    const u = CLOUD.user, ago = CLOUD.last ? (Date.now() - CLOUD.last < 60e3 ? 'just now' : `${dur((Date.now() - CLOUD.last) / 1000)} ago`) : 'not yet';
    return head + `<div class="set col"><span><b>${CLOUD.name ? esc(CLOUD.name) : 'Signed in'}</b><small>${esc(u.email || u.displayName || 'Your account')} · Last saved ${ago}</small><small>Your progress saves to your account automatically and loads on any device you sign in on.</small></span>${err}
      <span class="row2"><button class="btn" data-acct="push">Save now</button><button class="btn ghost" data-acct="name">${CLOUD.name ? 'Change name' : 'Pick a name'}</button><button class="btn ghost" data-acct="out">Sign out</button></span></div>`;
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
  if (view === 'skills') rSkills();
  if (view === 'rankings') rRankings();
  if (view === 'inbox' && typeof rInbox === 'function') rInbox();
  cloudChip(); if (acctSheetUp()) openProfile();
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
  if (acctSheetUp()) openProfile();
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
    else if (a === 'out') { CLOUD.dirty = true; await cloudPush(); await fbAuth.signOut(); closeSheet(); toast('Signed out. Your progress stays on this device too'); }
    else if (a === 'name') openName();
    else if (a === 'open') openAccount();
    else if (a === 'later') { S.set.acctAsk = 1; save(); rSkills(); }
    else if (a === 'signup') { CLOUD.mode = 'signup'; openAccount(); }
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

/* ---------- account chip in the top bar: who you are and whether your progress is saved ---------- */
const PERSON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5z"/></svg>';
function cloudChip() {
  const c = $('acctChip'); if (!c) return;
  const on = CLOUD.state === 'in' || CLOUD.state === 'out';
  c.hidden = !on; if (!on) return;
  const n = CLOUD.name || CLOUD.user?.displayName || CLOUD.user?.email || '';
  c.innerHTML = CLOUD.state === 'in' ? `${faceTag(myFace(), esc((n[0] || '?').toUpperCase()), 'acav')}<i class="acsync ${CLOUD.sync}"></i>` : `${PERSON}<b>Sign in</b>`;
  c.classList.toggle('in', CLOUD.state === 'in'); facesOn();
  c.setAttribute('aria-label', CLOUD.state === 'in' ? `Account: ${n}. ${{ saved: 'Progress saved', pending: 'Saving soon', saving: 'Saving', error: 'Not saved: offline or a problem' }[CLOUD.sync]}` : 'Sign in to save your progress');
}
const acctSheetUp = () => !$('sheet').hidden && !!$('sheetBody').querySelector('[data-acctsheet]');   // the account pop-up is the one showing
/* The account options in a pop-up (from the chip or the sign-up card) */
/* ---------- Profile pop-up (the profile button at the top, or Total Lv) ----------
   Who you are at the top, then tabs: Profile (hero, title, account) and Game Stats. Combat stats left in 0.1.116: they're on the Skills page and in Equipment */
let profTab = 'profile';
const profUp = () => !$('sheet').hidden && !!$('sheetBody').querySelector('[data-profile]');
function openProfile(tab) {
  if (tab) profTab = tab === 'records' || tab === 'titles' ? tab : 'profile';
  const signed = CLOUD.state === 'in', nm = signed ? (CLOUD.name || CLOUD.user?.displayName || 'Adventurer') : S.nick || 'Guest';
  const t = TITLES.find(x => x.id === S.title), y = $('sheetBody').scrollTop;
  const sync = signed ? { saved: 'Saved to your account', pending: 'Saving soon', saving: 'Saving…', error: 'Not saved yet' }[CLOUD.sync] : 'Saved on this device';
  const tabs = [['profile', 'Profile'], ['records', 'Game Stats']];
  const body = {
    profile: `<div class="phero" id="profHero"><button class="btn gold" type="button" data-look="1">Change look</button></div><h3 class="sth ttcap"><span>Title</span><small>${TITLES.filter(x => x.has()).length} of ${ttAll().length} earned</small></h3>${ttBanner(nm)}
      <button class="btn gold ttopen" type="button" data-ptab="titles">${S.title ? 'Change title' : 'Pick a title'}</button>
      ${typeof inviteRow === 'function' ? inviteRow() : ''}
      <h3 class="sth">Account</h3>${accountHTML().replace('<h2>Account</h2>', '')}`,
    records: statsHTML(),
    titles: profTab === 'titles' ? titlesHTML(nm) : '',
  }[profTab];
  sheetId = null;
  $('sheetBody').innerHTML = `<i data-profile data-acctsheet hidden></i>
    <div class="phead">${faceTag(myFace(), signed ? esc((nm[0] || '?').toUpperCase()) : PERSON, 'pav big')}
      <div><b>${esc(nm)}${t ? ` ${titleBadge(t)}` : ''}</b><small class="pst"><span><i>Total level ${totalLvl()}</i><i>${dur(S.stats.played || 0)} played</i></span></small><small class="psync ${signed ? CLOUD.sync : 'local'}">${sync}</small></div>
      ${S.set.dev ? `<button class="btn pfb" type="button" data-opendev="1" aria-label="Dev Menu"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.5 17.3a2 2 0 0 0 3.2 3.2l5.8-5.8a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg><span>Dev Menu</span></button>` : ''}<button class="btn ghost pclose" data-close="1" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg><span>Close</span></button></div>
    ${profTab === 'titles' ? '' : `<div class="seg ptabs" role="tablist">${tabs.map(([k, n]) => `<button role="tab" data-ptab="${k}" aria-selected="${profTab === k}">${n}</button>`).join('')}</div>`}
    <div class="pbody">${body}</div>`;
  $('sheet').hidden = false; profHero(); facesOn();
  if (!tab) $('sheetBody').scrollTop = y;   // a refresh keeps your place
}
/* ---------- Titles (0.1.118): their own page in the Profile. The ones you've earned to pick from, and every one there is to earn, as cards ---------- */
let ttTab = 'got';
const TT_SKILL = new Set(['forged2', ...TITLES.filter(t => /_l80$/.test(t.ach || '')).map(t => t.id)]);
const ttKind = t => !t.ach || t.id === YULE.id ? 'special' : TT_SKILL.has(t.id) ? 'skills' : 'big';
/* every title a player can see: { t, a: its achievement, p: 0 to 1, has, ready: earned, waiting in the Journal } */
const ttAll = () => TITLES.map(t => ({ t, a: t.ach && ACHIEVEMENTS.find(a => a.id === t.ach), has: !!t.has() })).filter(x => x.has || (x.a && !x.a.hidden)).map(x => ({ ...x, ready: !!x.a && S.ach[x.a.id] === 'ready', p: x.has ? 1 : Math.min(1, x.a.progress() / (typeof x.a.goal === 'function' ? x.a.goal() : x.a.goal)) }));
/* your row the way the Rankings show it */
const ttBanner = nm => { const t = TITLES.find(x => x.id === S.title); return `<div class="board ttban"><div class="brow${t ? ' plate' : ''}"${plateCss(t)}>${plateArt(t)}<span class="medal">You</span>${faceTag(myFace(), esc((nm[0] || 'Y').toUpperCase()))}<span class="who"><b>${esc(nm)}</b>${t ? `<span class="plt">${t.name}</span>` : '<small>No title</small>'}</span><span class="valbox"><span class="val">Lv ${fmt(totalLvl())}</span></span></div></div>`; };
function ttCard({ t, a, has, ready, p }) {
  const on = has && S.title === t.id, f = a?.fmtv || fmt, tag = has && !on ? 'button' : 'div';
  return `<${tag} class="ttc${has ? ' got' : ''}${on ? ' on' : ''}${ready ? ' rdy' : ''}"${plateCss(t)}${tag === 'button' ? ` data-title="${t.id}" aria-label="Wear the title ${t.name}"` : ''}>${t.id === YULE.id && !has ? '<i class="ttlim">Limited time</i>' : ''}<img src="${ttLook(t).R}" alt=""><b>${t.name}</b><small>${a ? a.desc : t.id === 'alpha' ? 'For everyone who plays during the Alpha' : 'Made this game'}</small>${on ? '<em class="ttw">✓ Wearing</em>' : has ? '<em class="ttw">Wear</em>' : ready ? `<button class="btn gold" data-ttgo="${a.id}">Claim</button>` : `<span class="mini"><i style="width:${p * 100}%"></i></span><em>${f(Math.min(a.goal, a.progress()))} / ${f(a.goal)}</em>`}</${tag}>`;
}
function titlesHTML(nm) {
  const all = ttAll(), of = k => all.filter(x => ttKind(x.t) === k), got = all.filter(x => x.has), by = l => [...l].sort((x, y) => y.ready - x.ready || y.has - x.has || y.p - x.p);
  const near = by(all.filter(x => !x.has)).slice(0, 4), tabs = [['got', 'Earned', got], ['skills', 'Skills', of('skills')], ['big', 'Goals', of('big')], ['special', 'Special', of('special')]];
  const grid = l => `<div class="ttg">${l.map(ttCard).join('')}</div>`;
  return `<button class="achback" data-ptab="profile">‹ Profile</button><h3 class="sth tth">Titles <small>${got.length} of ${all.length} earned</small></h3><p class="phint">This is how you look in the Rankings.</p>${ttBanner(nm)}
    <div class="seg ttabs" role="tablist">${tabs.map(([k, n, l]) => `<button role="tab" data-ttab="${k}" aria-selected="${ttTab === k}">${n}<small>${k === 'got' ? l.length : `${l.filter(x => x.has).length}/${l.length}`}</small></button>`).join('')}</div>
    ${ttTab === 'got' ? `${grid(got.sort((x, y) => (y.t.id === S.title) - (x.t.id === S.title)))}${S.title ? '<button class="btn ghost wide ttno" data-title="none">Wear no title</button>' : ''}${near.length ? `<h3 class="sth">Closest to earning</h3>${grid(near)}` : ''}`
      : `${ttTab === 'special' ? '<p class="phint">From events and special moments. Some can only be earned for a short time.</p>' : ttTab === 'skills' ? '<p class="phint">Show everyone what you\'re best at.</p>' : '<p class="phint">For the most determined players.</p>'}${grid(by(tabs.find(x => x[0] === ttTab)[2]))}`}`;
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-ttab],[data-ttgo]'); if (!t) return;
  if (t.dataset.ttab) { ttTab = t.dataset.ttab; openProfile(); return; }
  e.stopPropagation(); closeSheet(); openAch(t.dataset.ttgo);
});
function openAccount() { openProfile('account'); }
/* One gentle nudge on the Skills screen, after a few quest steps, until you sign up or say Not now */
function acctPromptHTML() {
  if (CLOUD.state !== 'out' || S.set.acctAsk || (S.qstep || 0) < 3) return '';
  return `<div class="tip acask"><b>Keep your progress safe</b><span>Create a free account to save your progress online, play on any device and show up in the Rankings.${typeof invCame === 'function' && invCame() ? ` ${esc(invCame().name)} invited you, so you'll both get 50 Platinum once you finish the story Arming Up.` : ''}</span><span class="row2"><button class="btn gold" data-acct="signup">Create account</button><button class="btn ghost" data-acct="later">Not now</button></span></div>`;
}

/* ---------- player name (shown in Rankings): unique, 3 to 16 letters, numbers, spaces, - or _ ---------- */
async function loadProfile() {
  try {
    try { if ((await fbDb.collection('bans').doc(CLOUD.user.uid).get()).exists) { bannedScreen(); return; } } catch (e) {}
    let fix = 0; try { const sv = (await fbDb.collection('saves').doc(CLOUD.user.uid).get()).data(); takeRkReset(sv); fix = sv?.nameFix || 0; } catch (e) {}
    const r = await fbDb.collection('ranks').doc(CLOUD.user.uid).get();
    CLOUD.name = r.exists ? r.data().name || null : null;
    /* Accounts marked admin in Firebase (admins/<their id>) get the Founder title on any device */
    let sure = true; try { CLOUD.admin = (await fbDb.collection('admins').doc(CLOUD.user.uid).get()).exists; } catch (e) { CLOUD.admin = false; sure = false; }
    setDev(CLOUD.admin, sure); setLook();   // the looks being tried out: only for accounts that may see them
    if (CLOUD.admin && !S.mig?.founder) { S.title = 'founder'; S.mig = { ...S.mig, founder: 1 }; save(); }   // switched on once; change it freely after
    cloudUI();
    /* 0.1.83: the server renamed this player because their name wasn't allowed: ask for a new one (once per rename) */
    if (fix && CLOUD.name && S.mig?.nameFix !== fix) { S.mig = { ...S.mig, nameFix: fix }; save(); nameErr = `Your name was changed to ${CLOUD.name} because the old one wasn't allowed. Please pick a new name.`; openName(true); }
    else if (!CLOUD.name && !CLOUD.pending) askName();
    else pushRank().catch(() => {});
    CLOUD.profFor = CLOUD.user.uid;   // 0.1.106: the welcome screens wait for this
  } catch (e) { cloudErr(e); }
}
let nameErr = '', nameVal = '';
const cleanName = t => t.replace(/\s+/g, ' ').trim();
function nameProblem(n) {
  if (n.length < 3) return 'Use at least 3 characters.';
  if (n.length > 16) return 'Use 16 characters or fewer.';
  if (!/^[A-Za-z0-9 _-]+$/.test(n)) return 'Use only letters, numbers, spaces, - and _.';
  if (typeof nameBad === 'function' && nameBad(n)) return "That name isn't allowed. Please pick another.";   // 0.1.83
  return '';
}
/* 0.1.104d: one window at a time: a new player is asked for a name once Welcome back (or any other full window) is closed */
function askName() {
  const who = CLOUD.user?.uid; if (askName.t) return;
  const go = () => { if (CLOUD.user?.uid !== who || CLOUD.name) return true; if (!$('modal').hidden || document.querySelector('.fullpop')) return false; openName(true); return true; };
  if (!go()) askName.t = setInterval(() => { if (go()) { clearInterval(askName.t); askName.t = 0; } }, 300);
}
function openName(first) {
  sheetId = null; nameVal = nameVal || CLOUD.name || S.nick || '';   // S.nick: the name a guest picked on the welcome screens (0.1.106)
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic notesic">${PERSON}</span><div><b>${first ? 'Pick your player name' : 'Change your name'}</b><small>Shown to other players in the Rankings</small></div>${first ? '' : '<button class="btn ghost" data-close="1">Close</button>'}</div>
    <form class="acform" id="nameForm"><input id="nameIn" maxlength="16" autocomplete="nickname" autocapitalize="words" placeholder="Player name" value="${esc(nameVal)}" required>
      <small class="acnote">3 to 16 letters, numbers, spaces, - or _. Each name can only be used by one player.</small>
      ${nameErr ? `<p class="acerr" role="alert">${esc(nameErr)}</p>` : ''}<button class="btn gold" type="submit">Save name</button>${first ? '<button class="linkbtn" type="button" data-close="1">Later</button>' : ''}</form>`;
  $('sheet').hidden = false;
  requestAnimationFrame(() => $('nameIn')?.focus());
}
document.addEventListener('input', e => { if (e.target.id === 'nameIn') nameVal = e.target.value; });
/* Takes the name for this account. Gives back '' when it worked, or what to tell the player */
async function claimName(n) {
  const uid = CLOUD.user.uid, key = n.toLowerCase(), old = CLOUD.name?.toLowerCase();
  if (!CLOUD.name && S.rk) { delete S.rk.week; delete S.rk.month; rkBase(); }   // first time on the board: this week's and month's XP count from here
  /* full: the whole Rankings entry. Otherwise just the name and title, so the name is never blocked by the Rankings numbers;
     those follow right after in a normal Rankings save, which reports its own problem on the Rankings screen */
  const claim = full => fbDb.runTransaction(async t => {
    const ref = fbDb.collection('names').doc(key), snap = await t.get(ref);
    if (snap.exists && snap.data().uid !== uid) throw { code: 'name-taken' };
    if (!snap.exists) t.set(ref, { uid });
    if (old && old !== key) t.delete(fbDb.collection('names').doc(old));
    const d = rankDoc(n);
    t.set(fbDb.collection('ranks').doc(uid), full ? rankLite(d) : { name: d.name, title: d.title === 'founder' ? '' : d.title, updated: d.updated }, { merge: true });
  });
  try {
    try { await claim(true); }
    catch (e) {
      if (e.code !== 'permission-denied') throw e;
      CLOUD.nameDiag = 'full entry refused'; try { localStorage.setItem('gw_namediag', CLOUD.nameDiag + ' (' + new Date().toLocaleString() + ')'); } catch (x) {}
      await claim(false);
      setTimeout(() => pushRank().catch(() => {}), 500);
    }
    CLOUD.name = n; delete S.nick; cloudUI(); rankCache = {};
    if (CLOUD.fnSeen) { CLOUD.dirty = true; setTimeout(cloudPush, 800); }   // the server fills in your Rankings numbers with the next save
    return '';
  } catch (er) {
    CLOUD.nameDiag = (CLOUD.nameDiag ? CLOUD.nameDiag + ', then ' : '') + (er.code || er.message || 'error'); try { localStorage.setItem('gw_namediag', CLOUD.nameDiag + ' (' + new Date().toLocaleString() + ')'); } catch (x) {}
    return er.code === 'name-taken' ? 'That name is taken. Try another.' : er.code === 'permission-denied' ? "That name couldn't be saved. Try another." : 'Something went wrong. Please try again.';
  }
}
document.addEventListener('submit', async e => {
  if (e.target.id !== 'nameForm') return;
  e.preventDefault();
  const n = cleanName(nameVal), bad = nameProblem(n);
  if (bad) { nameErr = bad; return openName(!CLOUD.name); }
  nameErr = await claimName(n); if (nameErr) return openName(!CLOUD.name);
  nameVal = ''; closeSheet(); toast(`Hello, ${n}!`);
});

/* ---------- your row in the Rankings ---------- */
const LIVE_SKILLS = () => SKILLS.filter(s => s.actions && !s.soon);
/* Wealth: your coins plus what everything in your Inventory would sell for */
const wealth = () => S.coins + worthOf(Object.keys(S.inv).filter(id => S.inv[id] > 0 && ITEMS[id]));
/* When you started playing: the save's start date, or for older saves (which didn't keep one) when the account was made */
function joinedAt() {
  let a = Date.parse(CLOUD.user?.metadata?.creationTime || '') || 0;
  if (S.born && (!a || S.born < a)) a = S.born;
  return a ? Math.round(a) : 0;
}
/* With the server on, the game only sets your name and title; the server writes the numbers */
/* The title on a Rankings row: picked by the player, or (tt) earned with an achievement and put there by the server */
const rowTitle = d => TITLES.find(x => x.id === (d.title || d.tt));
const myTitle = () => TITLES.find(t => t.id === S.title && t.has()) ? S.title : '';
const rankLite = d => CLOUD.fnSeen ? { name: d.name, title: d.title, updated: d.updated } : d;
function rankDoc(name) {
  const t = TITLES.find(x => x.id === S.title && x.has()), tx = LIVE_SKILLS().reduce((a, s) => a + (S.skills[s.id]?.xp || 0), 0), tl = totalLvl();
  const d = { name, title: t && !t.ach ? t.id : '', tl, tx, score: tl * 1e9 + Math.min(tx, 999999999), gold: wealth(), ap: achPoints(), updated: firebase.firestore.FieldValue.serverTimestamp() };
  LIVE_SKILLS().forEach(s => d['x_' + s.id] = S.skills[s.id]?.xp || 0);
  /* This week's and month's XP gained, in the same save as the totals */
  for (const k of ['week', 'month']) { const id = perNow(k), g = gained(k); d[k === 'week' ? 'wk' : 'mo'] = id; d['g_' + id] = g.x; d['l_' + id] = g.l; }
  d.wn = +perNow('week').slice(1);   // the week's number, so the server can check it with whole-number maths
  d.qd = S.qstep || 0;               // quests completed
  const jn = joinedAt(); if (jn) d.jn = jn;   // when they started playing
  return d;
}
async function pushRank() {
  if (!CLOUD.user || !CLOUD.name || DEVSNAP || CLOUD.banned) return;
  const ref = fbDb.collection('ranks').doc(CLOUD.user.uid), d = rankLite(rankDoc(CLOUD.name));
  if (d.title === 'founder' && !CLOUD.admin) d.title = '';   // Founder needs an admin mark in Firebase
  const note = m => { CLOUD.rankDiag = m; try { m ? localStorage.setItem('gw_rankdiag', m + ' (' + new Date().toLocaleString() + ')') : localStorage.removeItem('gw_rankdiag'); } catch (x) {} };
  try {
    await ref.set(d, { merge: true });
    CLOUD.rankErr = ''; CLOUD.perErr = ''; if (CLOUD.rankDiag) note('');
  } catch (e) {
    /* Refused: try again without this week's and month's numbers, so the all-time board still updates,
       and note which part was refused for Copy debug info */
    const code = e.code || 'error', strip = re => { const o = { ...d }; for (const key of Object.keys(o)) if (re.test(key)) delete o[key]; return o; };
    try { await ref.set(strip(/^(qd|jn)$/), { merge: true }); CLOUD.rankErr = ''; CLOUD.perErr = ''; note('player card extras refused (' + code + ')'); return; } catch (x) {}
    try { await ref.set(strip(/^(qd|jn|wk|mo|wn|g_.*|l_.*)$/), { merge: true }); CLOUD.rankErr = ''; CLOUD.perErr = code; note('weekly/monthly refused (' + code + '), all-time saved'); }
    catch (e2) { CLOUD.rankErr = e2.code || code; note('all refused (' + (e2.code || code) + ')'); }
  }
}
/* Top players for a week or month. Periods that began before 0.1.55c (this week of Dec 14 and December) also read
   the numbers saved under 0.1.55's labels, which can no longer change, so nobody drops off before they update */
const LABEL_SWITCH = Date.UTC(2026, 11, 19, 4, 22);
async function topFor(k, start, n) {
  const id = perId(k, start), fields = ['g_' + id], old = perOld(k, start);
  if (start < LABEL_SWITCH) fields.push('g_' + old);
  const by = {};
  for (const f of fields) {
    const q = await fbDb.collection('ranks').orderBy(f, 'desc').limit(n).get();
    q.docs.forEach(x => { const d = { id: x.id, ...x.data() }, v = d[f] || 0; if (!by[d.id] || v > (by[d.id]['g_' + id] || 0)) by[d.id] = { ...d, ['g_' + id]: v, ['l_' + id]: Math.max(d['l_' + id] || 0, d['l_' + old] || 0) }; });
  }
  return Object.values(by).filter(d => (d['g_' + id] || 0) > 0).sort((a, b) => b['g_' + id] - a['g_' + id]).slice(0, n);
}
/* Prizes: once a week or month is over, the top 3 get Platinum the next time they open the game (checked once each) */
async function checkPrizes() {
  if (!CLOUD.user || DEVSNAP || checkPrizes.busy || !fbDb) return; checkPrizes.busy = true;
  try {
    S.prz ||= {};
    for (const k of ['week', 'month']) {
      const id = perPrev(k); if (S.prz[id] != null) continue;
      const rows = (await topFor(k, PER[k].prev(PER[k].start()), 3)).map(d => ({ id: d.id, v: d['g_' + id] })), i = rows.findIndex(r => r.id === CLOUD.user.uid);
      S.prz[id] = i + 1;   // 0: didn't place
      if (i >= 0) { const p = PRIZES[k][i]; if (S.plat == null && typeof platInit === 'function') platInit(); S.plat = (S.plat || 0) + p; S.stats.plat = (S.stats.plat || 0) + p; prizePop(k, i, p, rows[i].v); rTop(); }
      save();
    }
  } catch (e) {}
  checkPrizes.busy = false;
}
function prizePop(k, i, p, xp) {
  const d = document.createElement('div'); d.className = 'tabsleep prizepop';
  d.innerHTML = `<div class="tsbox"><span class="medal big m${i + 1}">${i + 1}</span><b>You placed ${['1st', '2nd', '3rd'][i]} last ${k}!</b><p>You gained ${fmt(xp)} XP last ${k}, the ${['most of anyone', 'second most', 'third most'][i]}.</p>
    <div class="przgot"><img src="art/icons/platinum.webp" alt=""> +${p} Platinum</div><button class="btn gold" type="button">Collect</button></div>`;
  d.querySelector('button').onclick = () => d.remove();
  document.body.append(d); try { sfx('achievement'); } catch (e) {}
}

/* ---------- Rankings screen (live): top 50 of every board, you highlighted ---------- */
let rankCache = {}, rankBusy = '';
/* All-time boards, or this week's / this month's XP gained */
let rkScope = 'all', winners = {};
const perBoard = k => { const id = perNow(k); return { id: 'g_' + id, per: k, field: 'g_' + id, show: d => `+${fmt(d['g_' + id] || 0)} XP`, sub: d => `+${fmt(d['l_' + id] || 0)} levels`, mine: () => { const g = gained(k); return { ['g_' + id]: g.x, ['l_' + id]: g.l }; } }; };
function perHead(k) {
  const end = PER[k].next(PER[k].start()), p = PRIZES[k], g = gained(k);
  return `<div class="rkprize"><div class="rkptop"><b>${k === 'week' ? 'Weekly' : 'Monthly'} prizes</b><span class="rkend"><small>Ends in</small><span data-rkend="${end}">${dur((end - Date.now()) / 1000)}</span></span></div>
    <span class="przrow">${p.map((v, i) => `<span><span class="medal m${i + 1}">${i + 1}</span>${v}<img src="art/icons/platinum.webp" alt="Platinum"></span>`).join('')}</span>
    <small>Most XP gained this ${k} wins. Ends ${new Date(end).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}. You've gained ${fmt(g.x)} XP so far.</small>
    ${CLOUD.perErr || CLOUD.rankErr ? `<small class="rkwarn">Your ${k}'s XP couldn't be saved to the Rankings (${esc(String(CLOUD.perErr || CLOUD.rankErr))}), so others can't see it yet.</small>` : ''}</div>`;
}
async function lastWinners(k) {
  const id = perPrev(k);
  if (!winners[id]) { winners[id] = { rows: null }; try { winners[id].rows = await topFor(k, PER[k].prev(PER[k].start()), 3); } catch (e) { winners[id].rows = []; } }
  const w = winners[id].rows, el = document.querySelector('#p-rankings .board'); if (!w || !el || rkScope !== k) return;
  el.insertAdjacentHTML('afterend', `<div class="lastwin"><b>Last ${k}'s winners</b>${w.length ? w.map((d, i) => `<span><span class="medal m${i + 1}">${i + 1}</span>${esc(d.name || 'Adventurer')}<small>+${fmt(d['g_' + id])} XP</small></span>`).join('') : '<small>No winners yet. This is the first one!</small>'}</div>`);
}
setInterval(() => document.querySelectorAll('[data-rkend]').forEach(e => { const t = dur(Math.max(0, (+e.dataset.rkend - Date.now()) / 1000)); if (e.textContent !== t) e.textContent = t; }), 30e3);
document.addEventListener('click', e => { const t = e.target.closest('[data-rkscope]'); if (t) { rkScope = t.dataset.rkscope; rRankings(); if (rkScope !== 'all') checkPrizes(); } });
const BOARDS = () => [
  { id: 'total', name: 'Total level', field: 'score', show: d => `Lv ${fmt(d.tl || 0)}`, sub: d => `${fmt(d.tx || 0)} XP`, mine: () => ({ tl: totalLvl(), tx: LIVE_SKILLS().reduce((a, s) => a + (S.skills[s.id]?.xp || 0), 0) }) },
  { id: 'gold', name: 'Total Wealth', field: 'gold', coin: true, show: d => fmt(d.gold || 0), sub: () => 'Coins + items', mine: () => ({ gold: wealth() }) },
  { id: 'ach', name: 'Achievement points', field: 'ap', show: d => `${fmt(d.ap || 0)} pts`, mine: () => ({ ap: achPoints() }) },
  ...[...LIVE_SKILLS()].sort((a, b) => (b.group === 'combat') - (a.group === 'combat')).map(s => ({ id: s.id, name: s.name, icon: s, cat: s.group === 'combat' ? 'Combat' : 'Skills', kind: 'Skill', field: 'x_' + s.id, show: d => `Lv ${lvlFrom(d['x_' + s.id] || 0).L}`, sub: d => `${fmt(d['x_' + s.id] || 0)} XP`, mine: () => ({ ['x_' + s.id]: S.skills[s.id]?.xp || 0 }) })),
  ...CLEARS.map(c => ({ id: 'c_' + c.id, name: c.name, pic: c.pic, cat: 'Dungeons', kind: 'Dungeon', field: 'c_' + c.id, some: true, unit: ['clear', 'clears'], show: d => { const n = d['c_' + c.id] || 0; return `${fmt(n)} ${n === 1 ? 'clear' : 'clears'}`; }, mine: () => ({ ['c_' + c.id]: S.stats.targets[c.id] || 0 }) })),   // some: only players with at least one are on it
];
/* 0.1.105: what to rank by. Everything fits on screen: three overall boards, and one button that opens all the others at once (no row to swipe).
   To add a board: give it a cat (its section in the window), a kind (the small word on the button) and an icon or a pic in BOARDS */
const RK_LV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l7-7 7 7"/><path d="M5 20l7-7 7 7"/></svg>', RK_DOWN = '<svg class="rkdn" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const RK_GRID = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg>';
const RK_CATS = ['Combat', 'Skills', 'Dungeons'], rkIcon = b => b.icon ? skillIcon(b.icon) : `<span class="si"><img src="${b.pic}" alt="" draggable="false"></span>`;
function rkByHTML(list, b) {
  const one = (id, ic, t) => `<button data-rank="${id}" aria-pressed="${b.id === id}"><span class="rkic">${ic}</span><span>${t}</span></button>`;
  return `<div class="rkby" role="group" aria-label="Rank by">${one('total', RK_LV, 'Total level')}${one('gold', COIN, 'Wealth')}${one('ach', TROPHY, 'Achievements')}
    <button data-rkmore="1" aria-haspopup="dialog" aria-pressed="${!!b.cat}"><span class="rkic">${b.cat ? rkIcon(b) : RK_GRID}</span><span>${b.cat ? `<small>${b.kind} ${RK_DOWN}</small>${b.name}` : `<small>See all ${RK_DOWN}</small>Skills & more`}</span></button></div>`;
}
function openRkMore() {
  sheetId = null; monId = null; nodeId = null; sheetShop = false;
  const list = BOARDS(), tile = x => `<button data-rkpick="${x.id}" aria-pressed="${rankBy === x.id}">${rkIcon(x)}<b>${x.name}</b><small>You: ${x.show(x.mine())}</small></button>`;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic rkhd">${RK_GRID}</span><div><b>More Rankings</b><small>Pick one to see its top 50 players</small></div><button class="btn ghost" data-close="1">Close</button></div>
    ${RK_CATS.map(c => { const l = list.filter(x => x.cat === c); return l.length ? `<h3 class="fh">${c}</h3><div class="rkpick">${l.map(tile).join('')}</div>` : ''; }).join('')}`;
  $('sheet').hidden = false; $('sheetBody').scrollTop = 0;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-rkmore]')) return openRkMore();
  const p = e.target.closest('[data-rkpick]'); if (p) { rankBy = p.dataset.rkpick; closeSheet(); rRankings(); }
});
const _localRankings = rRankings;
rRankings = function () {
  if (CLOUD.state === 'off' || CLOUD.state === 'blocked') return _localRankings();   // no accounts here: the old one-player board
  const list = BOARDS(), per = rkScope !== 'all' ? perBoard(rkScope) : null, b = per || list.find(x => x.id === rankBy) || list[0];
  const scopes = `<div class="seg seg3 rkscope" role="tablist">${[['all', 'All-time'], ['week', 'This week'], ['month', 'This month']].map(([k, t]) => `<button role="tab" data-rkscope="${k}" aria-selected="${rkScope === k}">${t}</button>`).join('')}</div>`;
  const c = rankCache[b.id], me = CLOUD.user?.uid;
  if ((!c || Date.now() - c.t > 60e3) && rankBusy !== b.id && CLOUD.state !== 'loading') loadBoard(b);
  const medal = i => i < 3 ? `<span class="medal m${i + 1}">${i + 1}</span>` : `<span class="medal">#${i + 1}</span>`;
  const ttl = (d, pl) => { const t = rowTitle(d); return pl && TP[t?.id] ? `<span class="plt">${t.name}</span>` : titleBadge(t); };
  const row = (d, i, mine) => `<div class="brow${mine ? ' me' : ''}${TP[rowTitle(d)?.id] ? ' plate' : ''}"${plateCss(rowTitle(d))} ${mine ? '' : ` role="button" tabindex="0" data-rkp="${d.id}" aria-label="See ${esc(d.name || 'Adventurer')}'s stats"`}>${plateArt(rowTitle(d))}${i == null ? '<span class="medal">You</span>' : medal(i)}${faceTag(mine ? myFace() : rankHero(d)?.look, esc((d.name || 'A')[0].toUpperCase()))}<span class="who"><b>${esc(d.name || 'Adventurer')}</b>${ttl(d, 1)}</span><span class="valbox"><span class="val">${b.coin ? COIN : ''}${b.show(d)}</span>${b.sub ? `<small>${b.sub(d)}</small>` : ''}</span></div>`;
  let body;
  if (c?.err) body = `<p class="note">The Rankings couldn't load. Check your connection.</p><button class="btn ghost" data-rkreload="1">Try again</button>`;
  else if (!c) body = '<p class="note">Loading the Rankings…</p>';
  else if (!c.rows.length && !(b.some && me && CLOUD.name && b.mine()[b.field])) body = per ? `<p class="note">No one has gained XP this ${rkScope} yet. Get going!</p>` : '<p class="note">No one is ranked here yet. Be the first!</p>';
  else {
    /* You: always your live numbers, slotted into your real place (what Firebase has for you can be a minute behind) */
    let rows = c.rows;
    if (me && CLOUD.name) { const mine = { id: me, ...(rows.find(d => d.id === me) || { name: CLOUD.name }), title: myTitle(), tt: '', ...b.mine() };
      const key = d => b.field === 'score' ? (d.tl || 0) * 1e9 + Math.min(d.tx || 0, 999999999) : d[b.field] || 0;
      rows = [...rows.filter(d => d.id !== me), ...(!(per || b.some) || key(mine) > 0 ? [mine] : [])].sort((x, y) => key(y) - key(x)).slice(0, 50); }
    body = rows.map((d, i) => row(d, i, d.id === me)).join('');
    /* You, pinned above #1: your place and how far it is to the next one up */
    if (me && CLOUD.name) {
      const i = rows.findIndex(d => d.id === me), mine = i >= 0 ? rows[i] : { name: CLOUD.name, title: myTitle(), ...b.mine() };
      const up = i > 0 ? rows[i - 1] : i < 0 && rows.length >= 50 ? rows[rows.length - 1] : null, to = i > 0 ? i : 50;
      let gap = '';
      if (i === 0) gap = 'You\'re #1!';
      else if (up) {
        const unit = b.field === 'score' ? ((up.tl || 0) > (mine.tl || 0) ? ['tl', 'level', 'levels'] : ['tx', 'XP', 'XP']) : b.field === 'gold' ? ['gold', 'coin', 'coins'] : b.field === 'ap' ? ['ap', 'point', 'points'] : b.unit ? [b.field, ...b.unit] : [b.field, 'XP', 'XP'];
        const n = Math.max(1, Math.ceil((up[unit[0]] || 0) - (mine[unit[0]] || 0) + (unit[0] === 'tl' ? 0 : 1)));
        gap = `${fmt(n)} ${n === 1 ? unit[1] : unit[2]} to #${to}`;
      } else if (per && i < 0) gap = 'Gain XP to get on the board';
      if (b.some && !mine[b.field]) gap = 'Clear it once to get on the board';
      body = `<div class="brow me mepin" role="button" tabindex="0" data-rkp="me" aria-label="See your stats"><span class="medal mepos">${i >= 0 ? '#' + (i + 1) : rows.length >= 50 ? '50+' : '–'}</span>${faceTag(myFace(), esc((CLOUD.name || 'Y')[0].toUpperCase()))}<span class="who"><b>You</b><small class="megap">${gap}</small></span><span class="valbox"><span class="val">${b.coin ? COIN : ''}${b.show(mine)}</span>${b.sub ? `<small>${b.sub(mine)}</small>` : ''}</span></div>` + body;
    }
    if (per && !c.rows.length) body = `<p class="note">No one has gained XP this ${rkScope} yet. Get going!</p>`;
  }
  const foot = CLOUD.state === 'out' ? `<div class="tip acask"><b>Want to be on the board?</b><span>Sign in and pick a player name to appear in the Rankings.</span><button class="btn gold" data-acct="open">Sign in</button></div>`
    : CLOUD.state === 'in' && !CLOUD.name ? `<div class="tip acask"><b>Pick a player name</b><span>You need a name to appear in the Rankings.</span><button class="btn gold" data-acct="name">Pick a name</button></div>`
    : CLOUD.held ? `<div class="tip acask"><b>You're not on the board yet</b><span>We check some new accounts before they join the Rankings. Your progress is saved and you can keep playing as normal. Questions? Ask us on Discord.</span></div>`
    : `<p class="note" style="text-align:left">Top 50 players. Your place updates when your progress saves.${c ? ` Updated ${dur(Math.max(1, (Date.now() - c.t) / 1000))} ago.` : ''}</p>`;
  $('p-rankings').innerHTML = `<div class="rkhead"><h2>Rankings</h2><button class="btn ghost rkre" data-rkreload="1" aria-label="Refresh">↻</button></div>${scopes}${per ? perHead(rkScope) : rkByHTML(list, b)}<div class="board">${body}</div>${foot}`;
  facesOn();
  if (per) lastWinners(rkScope);
};
async function loadBoard(b) {
  rankBusy = b.id;
  try {
    if (CLOUD.user && CLOUD.name) await pushRank().catch(() => {});   // so your newest numbers are on it
    if (b.per) rankCache[b.id] = { t: Date.now(), rows: await topFor(b.per, PER[b.per].start(), 50) };
    else { const q = await fbDb.collection('ranks').orderBy(b.field, 'desc').limit(50).get(); rankCache[b.id] = { t: Date.now(), rows: q.docs.map(x => ({ id: x.id, ...x.data() })).filter(d => !b.some || d[b.field] > 0) }; }
  } catch (e) { rankCache[b.id] = { t: Date.now(), rows: [], err: true }; }
  rankBusy = '';
  if (view === 'rankings') rRankings();
}
document.addEventListener('click', e => { if (e.target.closest('[data-rkreload]')) { rankCache = {}; rRankings(); } });
/* Tap a player: everything the Rankings know about them */
function myRankDoc() { const tx = LIVE_SKILLS().reduce((a, s) => a + (S.skills[s.id]?.xp || 0), 0), d = { name: CLOUD.name || 'You', title: myTitle(), tl: totalLvl(), tx, gold: wealth(), ap: achPoints(), qd: S.qstep || 0, jn: joinedAt(), eq: rankLook(S) }; LIVE_SKILLS().forEach(s => d['x_' + s.id] = S.skills[s.id]?.xp || 0); CLEARS.forEach(c => d['c_' + c.id] = S.stats.targets[c.id] || 0); return d; }
/* 0.1.99: the player's character with the gear they show (see rankLook in state.js) */
const RANK_GEAR = false;   // false: players show as just their hero, in their own clothes. true: with the equipment they picked, too
function lookHTML(d, mine) {
  if (!RANK_GEAR) {
    const k = rankHero(d)?.k, hide = k === 'hide';
    const pick = mine ? `<label class="lkpick"><span>Others see</span><select id="lkPick" aria-label="What other players see"><option value=""${hide ? '' : ' selected'}>Your hero</option><option value="hide"${hide ? ' selected' : ''}>Nothing</option></select></label>` : '';
    if (hide) return mine ? pick + '<p class="note lknote">Your hero is hidden from other players.</p>' : '';
    return `<div class="eqm lkm"><div class="eqst lkone"><canvas class="lkidle" id="lkIdle" role="img" aria-label="${mine ? 'Your' : 'Their'} hero"></canvas></div></div>${pick}`;
  }
  const L = rankHero(d), look = (mine ? myFace() : L?.look) || cleanLook(null), k = L ? L.k : null, real = hasKey(SKILL, k || '') && SKILL[k].actions, sk = real ? k : 'strength';
  let pick = '';
  if (mine) {
    const list = eqSkills().filter(s => slotsOf(s.id).length), opt = (v, t) => `<option value="${v}"${v === k ? ' selected' : ''}>${t}</option>`;
    pick = `<label class="lkpick"><span>Others see</span><select id="lkPick" aria-label="What other players see">${list.map(s => opt(s.id, `${eqLabel(s)} equipment`)).join('')}${opt('none', 'No equipment')}${opt('hide', 'Nothing')}</select></label>
      ${real ? '<p class="note lknote">Tap a piece to hide it or show it again.</p>' : ''}`;
  }
  if (!k) return mine ? pick : '<p class="note lknote">Their character will show here after they next play.</p>';
  if (k === 'hide') return mine ? pick + '<p class="note lknote">Your character is hidden from other players.</p>' : '';
  const ok = (id, slot) => typeof id === 'string' && hasKey(ITEMS, id) && ITEMS[id].slot === slot;
  const gear = {}; if (real) for (const slot of LOOK_SLOTS) if (ok(L.s?.[slot], slot)) gear[slot] = L.s[slot];
  const all = mine && real ? lookGear(S, k, true) : gear;   // your own hidden pieces stay in the pop-up, faded, so you can bring them back
  const tile = slot => { const i = all[slot]; if (!i) return ''; const off = !gear[slot];
    return `<button class="eqs lks${off ? ' off' : ''}" data-look="${slot}" data-lookid="${i}" style="--rc:${rar(i).c}" aria-label="${esc(ITEMS[i].name)}${mine ? (off ? ', hidden. Tap to show' : '. Tap to hide') : ''}" title="${esc(ITEMS[i].name)}"><span class="iw">${itemIcon(i)}</span></button>`; };
  const col = l => `<div class="eqcol">${l.map(tile).join('')}</div>`, hero = real ? eqHero(sk, { gear, look }) : '<canvas class="lkidle" id="lkIdle" role="img" aria-label="Their hero"></canvas>';   // no equipment: the hero just stands there (openPlayer starts it)
  return `<div class="eqm lkm"><div class="eqst">${col(EQ_SIDES[0])}<div class="eqmid">${hero}${tile('feet')}</div>${col(EQ_SIDES[1])}</div></div>${pick}`;
}
document.addEventListener('change', e => { if (e.target.id !== 'lkPick') return; S.rkLook = { ...S.rkLook, k: e.target.value || undefined }; save(); openPlayer('me'); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-look]'); if (!b) return; const slot = b.dataset.look, it = ITEMS[b.dataset.lookid];
  if (!$('lkPick')) { if (it) toast(it.name); return; }
  const k = lookSkill(S), off = { ...S.rkLook?.off?.[k] }; if (off[slot]) delete off[slot]; else off[slot] = 1;
  S.rkLook = { ...S.rkLook, off: { ...S.rkLook?.off, [k]: off } }; save(); openPlayer('me');
});
function openPlayer(id) {
  const me = CLOUD.user?.uid, d = id === 'me' || id === me ? myRankDoc() : Object.values(rankCache).flatMap(c => c.rows || []).find(r => r.id === id); if (!d) return;
  sheetId = null; monId = null; nodeId = null;
  const t = rowTitle(d), own = id === 'me' || (!!me && id === me), stat = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
  const skills = [...LIVE_SKILLS()].sort((a, b) => (b.group === 'combat') - (a.group === 'combat')).map(s => { const x = d['x_' + s.id] || 0;
    return `<div class="card prow">${skillIcon(s)}<div><b>${s.name}</b><small>${fmt(x)} XP</small></div><span class="plv">Lv ${lvlFrom(x).L}</span></div>`; }).join('');
  $('sheetBody').innerHTML = `<div class="shead">${faceTag(own ? myFace() : rankHero(d)?.look, esc((d.name || 'A')[0].toUpperCase()), 'ic pav')}<div><b>${esc(d.name || 'Adventurer')}</b><small>${t ? titleBadge(t) : 'Player'}</small></div><button class="btn ghost" data-close="1">Close</button></div>
    ${lookHTML(d, own)}
    <div class="slist pstats">${stat('Date joined', d.jn ? new Date(d.jn).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—')}${stat('Total level', fmt(d.tl || 0))}${stat('Total XP', (d.tx || 0).toLocaleString('en-US'))}${stat('Total Wealth', `${COIN}${(d.gold || 0).toLocaleString()}`)}${stat('Achievement points', fmt(d.ap || 0))}${stat('Quests completed', d.qd != null ? fmt(d.qd) : '—')}${CLEARS.filter(c => d['c_' + c.id] > 0).map(c => stat(`${c.name} clears`, fmt(d['c_' + c.id]))).join('')}</div>
    <h3 class="psh">Skills</h3><div class="list pskills">${skills}</div>`;
  $('sheet').hidden = false; facesOn();
  const c = $('lkIdle'); if (c) heroStage(c, { bg: null, top: 6, foot: 14, quiet: popStill() }).show((own ? myFace() : rankHero(d)?.look) || cleanLook(null)).catch(() => {});
}
document.addEventListener('click', e => { const r = e.target.closest('[data-rkp]'); if (r && view === 'rankings') openPlayer(r.dataset.rkp); });
document.addEventListener('keydown', e => { if (e.key === 'Enter') { const r = e.target.closest?.('[data-rkp]'); if (r) openPlayer(r.dataset.rkp); } });

cloudStart();
document.getElementById('acctChip').addEventListener('click', () => openProfile('profile'));

/* ---------- the server (0.1.66) ----------
   Saves go through the server, which checks them against your last accepted save (see functions/check.js).
   Until the server code is deployed (it answers "not found"), saves go straight to the account as before;
   it's asked again every 10 minutes. */
const fnOn = () => fbFn && !(CLOUD.fnOff && Date.now() - CLOUD.fnOff < 600e3);
const fnMissing = e => /not-found|internal|unavailable|deadline/.test(e?.code || '') && !CLOUD.fnSeen;
async function fnCall(name, data, ms = 15000) {
  const t0 = Date.now();
  const r = (await fbFn.httpsCallable(name, { timeout: ms })(data)).data;
  CLOUD.fnSeen = true; CLOUD.fnOff = 0; CLOCK.from(r?.now, t0);
  return r;
}
/* The server's clock, and the key this device needs for notifications */
async function serverHello() {
  if (!fnOn()) { CLOCK.ok = true; return; }
  try { const r = await fnCall('hello', {}, 6000); CLOUD.vapid = r.vapid || ''; }
  catch (e) { if (fnMissing(e)) CLOUD.fnOff = Date.now(); CLOCK.ok = true; }   // no answer: carry on with this device's clock
}
async function serverSave() {
  const save = JSON.stringify(S), due = pushDue();   // due: when each notification should come, if they're on (0.1.104f: goes with the save, and the server keeps it)
  if (fnOn()) {
    const away = typeof awayReceipt !== 'undefined' && awayReceipt && awayReceipt.start.length < 900000 && awayReceipt.end.length < 900000 ? awayReceipt : null;   // the last time away, for the server to check (0.1.69)
    try {
      const r = await fnCall('saveGame', { save, total: totalLvl(), ver: GAME_VERSION, by: SID, ap: typeof achPoints === 'function' ? achPoints() : 0, away, ...(due ? { due, hidden: document.hidden } : {}) });
      if (r?.ok) pushPlanned(r, due);
      if (r?.ok && away && awayReceipt === away) awayReceipt = null;
      return r;
    }
    catch (e) { if (!fnMissing(e)) throw e; CLOUD.fnOff = Date.now(); }
  }
  await fbDb.collection('saves').doc(CLOUD.user.uid).set({
    save, total: totalLvl(), played: Math.floor(S.stats.played || 0), ver: GAME_VERSION, by: SID, at: Date.now(),
    updated: firebase.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });   // merge: keeps the update backups stored beside the save
  return null;
}
/* The server turned the save down: go back to the last save it accepted */
function turnedDown(r) {
  CLOUD.dirty = false;
  if (!r.save) { setSync('error'); return; }
  let cs; try { cs = mergeSave(JSON.parse(r.save)); } catch (e) { setSync('error'); return; }
  useCloud(cs, { ver: r.ver }); _localSave(); setSync('saved'); awayLog('Save turned down by the server: ' + (r.why || ''));
  document.querySelector('.fullpop.rspop')?.remove();
  const el = document.createElement('div'); el.className = 'fullpop rspop'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="fpbox"><span class="fpic rsic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 8v4l3 2"/></svg></span>
    <b>Progress set back</b><p>${r.clock ? "Your device's clock is set ahead of the real time, so the progress from that couldn't be saved." : "Your latest progress couldn't be checked by the server, so your last saved progress was loaded."} Anything since then was counted again from the real time that passed. If you think this is a mistake, tell us on Discord.</p>
    <div class="fpbtns"><button class="btn gold" data-rs="ok">OK</button></div></div>`;
  el.addEventListener('click', e => { if (e.target.closest('[data-rs]')) el.remove(); });
  document.body.append(el);
}

/* ---------- notifications (0.1.66) ----------
   Turned on per device, from Settings. The device's subscription is kept in push/<player>, with the times
   things will happen while you're away (worked out from your save each time it's sent to your account).
   The server sends them when they're due, unless you're playing at that moment. */
const PUSH_TYPES = [['afk', 'AFK time is full', 'Your adventurer has stopped working'],
  ['build', 'Building finished', 'A Homestead building is done'],
  ['queue', 'Task queue finished', 'The last queued task is done'],
  ['out', 'Out of supplies', 'No materials left to keep crafting'],
  ['daily', 'Daily reward ready', 'At 10 in the morning']];
const pushKey = () => { try { return localStorage.getItem('gw_push') || ''; } catch (e) { return ''; } };
const pushIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const pushApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/* what this device can do: 'ok', 'homescreen' (iPhone: add it to the Home Screen first), 'no' */
function pushCan() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return pushIOS() && !pushApp() ? 'homescreen' : 'no';
  return 'ok';
}
const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
/* 0.1.104f. iPhones only give a straight answer about permission right after a tap: asked at any other moment they can say "denied" while
   notifications are on. So permission is only asked for on a tap, before anything else happens, and "denied" is checked by trying.
   PN: help: show what to do about a phone that says no; sub: this device has a subscription, whatever it says about permission;
   st: what's planned and sent (from the server); srv: the server plans them */
const PN = { help: false, sub: false, st: null, at: 0, busy: false, srv: false, healed: 0 };
const pushIsOn = () => !!pushKey() && pushCan() === 'ok' && (Notification.permission === 'granted' || PN.sub);
/* quiet: checking an already signed-up device when the game opens, so nothing is asked or said */
async function pushOn(quiet) {
  if (!CLOUD.user) { if (!quiet) toast('Sign in first to get notifications'); return; }
  if (pushCan() !== 'ok') { if (!quiet) rSettings(); return; }
  let perm = quiet ? Notification.permission : await Notification.requestPermission();
  if (Notification.permission === 'granted') perm = 'granted';
  if (perm === 'default' && !quiet) { toast('Notifications stay off'); return; }
  try {
    if (!CLOUD.vapid) await serverHello();
    if (!CLOUD.vapid) { if (!quiet) toast("Notifications aren't ready yet. Try again later"); return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription(); PN.sub = !!sub;
    if (quiet && !sub && perm !== 'granted') { if (view === 'settings') rSettings(); return; }
    const key = b64(CLOUD.vapid), old = sub?.options?.applicationServerKey;
    if (sub && old && (old.byteLength !== key.length || new Uint8Array(old).some((v, i) => v !== key[i]))) { await sub.unsubscribe(); sub = null; }   // made for another key
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    PN.sub = true; PN.help = false;
    const id = 'd' + Array.from(sub.endpoint).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
    await fbDb.collection('push').doc(CLOUD.user.uid).set({ subs: { [id]: JSON.parse(JSON.stringify(sub)) }, active: Date.now() }, { merge: true });
    localStorage.setItem('gw_push', id); S.set.pn ||= {}; save(); PN.at = 0;
    if (!quiet) { toast('Notifications are on'); CLOUD.dirty = true; cloudPush(); } if (!quiet || view === 'settings') rSettings();
  } catch (e) { if (quiet) return; if (perm === 'granted') toast("Couldn't turn on notifications on this device"); else { PN.help = true; rSettings(); } }
}
/* 0.1.70a: a test notification to your own devices, with a plain answer if it didn't arrive */
async function pushTest() {
  if (!CLOUD.user || !fbFn) { toast('Sign in first'); return; }
  toast('Sending a test notification…');
  try {
    const r = await fnCall('testPush', { me: pushKey() }, 15000);
    if (r.wait) return toast('Give it 30 seconds between tests');
    if (!r.devices) return toast('This account has no devices for notifications. Turn them off and on again here');
    if (r.sent === r.devices) return toast(`Sent to ${r.devices === 1 ? 'your device' : `all ${r.devices} of your devices`}. It should arrive within a few seconds`);
    const e = r.errors[0] || {};
    toast(`${r.sent ? `Sent to ${r.sent} of ${r.devices} devices. ` : ''}Not delivered to ${e.device}: ${e.code === 403 ? 'refused by the phone\'s notification service' : e.code === 404 || e.code === 410 ? 'that device signed out of notifications, turn them on again there' : 'error ' + e.code}${e.why ? ` (${e.why.slice(0, 80)})` : ''}`);
  } catch (e) { toast(/not-found/.test(e?.code || '') ? 'The server is still updating. Try again in a few minutes' : `Couldn't reach the server. Try again (${String(e?.code || e?.message || 'unknown').replace('functions/', '')})`); }
}
async function pushOff() {
  const id = pushKey(); localStorage.removeItem('gw_push'); PN.sub = false; PN.st = null;
  try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
  if (CLOUD.user && id) try { await fbDb.collection('push').doc(CLOUD.user.uid).update({ [`subs.${id}`]: firebase.firestore.FieldValue.delete() }); } catch (e) {}
  toast('Notifications are off on this device'); rSettings();
}
/* Roughly how long the current task and the queue have left, in seconds */
function pushEst() {
  const r = {};
  try {
    const a = action(); if (!S.on || !a) return r;
    const sk = S.act.skill, per = (x, s) => x.hp ? killTime(x, s) : swingsFor(x, s) * swingT(s);
    if (typeof tqRunning === 'function' && tqRunning()) {
      r.queue = tqAllSecs();
    } else if (a.inputs && !(S.assistOwn && S.assist?.on !== false)) {
      const n = canMake(a), low = Object.keys(a.inputs).find(id => Math.floor((S.inv[id] || 0) / a.inputs[id]) === n);
      r.out = n * per(a, sk); r.item = ITEMS[low]?.name || '';
    }
  } catch (e) {}
  return r;
}
/* When each notification is due, as if you left right now: { type: { t, title?, body? } }, or null when they're off everywhere.
   Any of your devices can say so (S.set.pn is part of the save), so playing on one without notifications keeps the times right too */
function pushDue() {
  if (!CLOUD.user || !(pushKey() || S.set.pn) || DEVSNAP) return null;
  const now = Date.now(), want = k => (S.set.pn || {})[k] !== false, due = {};
  try {
    const cap = now + (typeof awayHours === 'function' ? awayHours() : 8) * 3600e3, est = pushEst();
    if (want('afk') && S.on) due.afk = { t: cap };
    if (want('queue') && est.queue != null && now + est.queue * 1000 < cap) due.queue = { t: now + est.queue * 1000 };
    if (want('out') && est.out != null && now + est.out * 1000 < cap) due.out = { t: now + est.out * 1000, title: 'Out of supplies', body: est.item ? `You ran out of ${est.item.toLowerCase()} and stopped.` : '' };
    if (want('build') && typeof hJobs === 'function') {
      const j = Object.entries(hJobs()).filter(([, x]) => x.end > now).sort((a, b) => a[1].end - b[1].end)[0];
      if (j) due.build = { t: j[1].end, body: `Your ${(BUILDINGS.find(b => b.id === j[0])?.name || 'building').toLowerCase()} is ready in your Homestead.` };
    }
    if (want('daily')) { const d = new Date(); d.setHours(10, 0, 0, 0); if (!dailyState().due || d <= now) d.setDate(d.getDate() + 1); due.daily = { t: +d }; }
  } catch (e) { return null; }
  return due;
}
/* The server's answer to a save: push is how many of your devices it can reach (nothing at all from an older server: then this device writes the times) */
function pushPlanned(r, due) {
  if (!due) return;
  if (r.push != null) { PN.srv = true; PN.at = 0; if (r.push === 0 && pushKey() && Date.now() - PN.healed > 600e3) { PN.healed = Date.now(); pushSync(); } return; }
  if (!pushKey()) return;
  const ts = Object.values(due).map(x => x.t);
  fbDb.collection('push').doc(CLOUD.user.uid).update({ due, next: ts.length ? Math.min(...ts) : null, active: Date.now() }).catch(() => {});
}
/* For Settings: what's coming and what went out */
async function pushStatus() {
  if (PN.busy || !PN.srv || !fbFn || Date.now() - PN.at < 20e3) return; PN.busy = true;
  try { PN.st = await fnCall('testPush', { op: 'status', me: pushKey() }); } catch (e) {}
  PN.at = Date.now(); PN.busy = false; const el = $('pnSt'); if (el) el.innerHTML = pushStHTML();
}
const pushWhen = t => { const d = new Date(t), day = x => new Date(x).toDateString(), hm = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return `${day(t) === day(Date.now()) ? 'today' : day(t) === day(Date.now() + 864e5) ? 'tomorrow' : day(t) === day(Date.now() - 864e5) ? 'yesterday' : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} at ${hm}`; };
const pushName = k => k === 'later' ? 'Test' : PUSH_TYPES.find(x => x[0] === k)?.[1] || k;
function pushStHTML() {
  const st = PN.st; if (!st) return '<small>Looking up what\'s coming…</small>';
  if (!st.devices) return '<small>None of your devices are signed up. Turn notifications off and on again here.</small>';
  const nx = st.next.filter(x => x.t > Date.now() - 6e5).slice(0, 3), sn = st.sent.slice(0, 3);
  return `<b>Coming up if you stop playing now</b>${nx.length ? nx.map(x => `<small>${pushName(x.type)}: ${pushWhen(x.t)}</small>`).join('') : '<small>Nothing planned right now</small>'}
    <b>Last sent</b>${sn.length ? sn.map(x => `<small>${pushName(x.type)}: ${pushWhen(x.at)}${x.ok ? '' : ` · not delivered${x.code ? ` (${x.code})` : ''}`}</small>`).join('') : '<small>None yet</small>'}`;
}
async function pushLater() {
  try { const r = await fnCall('testPush', { op: 'later', me: pushKey() }); toast(r.planned ? 'Close the game now. It should arrive within about 6 minutes' : 'This account has no devices for notifications. Turn them off and on again here'); PN.at = 0; pushStatus(); }
  catch (e) { toast('Couldn\'t reach the server. Try again in a moment'); }
}
/* Signed in on a device that had notifications on: make sure the account still has this device */
function pushSync() { if (pushKey() && pushCan() === 'ok') pushOn(true).catch(() => {}); }
/* one line for the closed Notifications row in Settings */
const pushSays = () => !CLOUD.user ? 'Sign in to use them' : pushIsOn() ? 'On for this device' : 'Off';
function pushHTML() {
  const can = pushCan(), on = pushIsOn();
  if (!CLOUD.user) return `<div class="set col"><span><b>Notifications</b><small>Sign in to get a notification when your adventurer stops, a building finishes and more.</small></span></div>`;
  if (can === 'homescreen') return `<div class="set col"><span><b>Notifications</b><small>On iPhone and iPad, add IdleGlade to your Home Screen first: tap Share, then Add to Home Screen. Open it from there and turn notifications on here.</small></span></div>`;
  if (can === 'no') return `<div class="set col"><span><b>Notifications</b><small>This browser can't show notifications.</small></span></div>`;
  if (!on) return `<button class="set" data-push="on"><span><b>Turn on notifications</b><small>Get told when your adventurer stops, a building finishes and more</small></span><span class="chev">›</span></button>`
    + (PN.help ? `<div class="set col"><span><b>Your ${pushIOS() ? 'device' : 'browser'} said no</b><small>${pushIOS() ? 'This can happen even when they\'re on. Open Settings, then Notifications, then IdleGlade, and turn Allow Notifications off and on again. Close the game completely, open it from your Home Screen and try once more. If you see two IdleGlade entries, check both.' : 'Allow notifications for idleglade.com in your browser\'s site settings, then try again.'}</small></span></div>` : '');
  const pn = S.set.pn || {}, dev = !!(CLOUD.admin && S.set.dev); if (PN.srv && dev) setTimeout(pushStatus, 0);   // the tests and what's planned are for developers only (0.2.01)
  return PUSH_TYPES.map(([k, t, d]) => `<button class="set" role="switch" aria-checked="${pn[k] !== false}" data-pn="${k}"><span><b>${t}</b><small>${d}</small></span><span class="sw"></span></button>`).join('')
    + (PN.srv && dev ? `<div class="set col pnst"><span id="pnSt">${pushStHTML()}</span></div>` : '')
    + (!dev ? '' : `<button class="set" data-push="test"><span><b>Send a test notification</b><small>To check it reaches this device. Close or leave the game first if your phone hides notifications from open apps</small></span><span class="chev">›</span></button>`)
    + (PN.srv && dev ? `<button class="set" data-push="later"><span><b>Send a test in about 5 minutes</b><small>It goes the same way as the real ones. Tap this, then close the game and wait</small></span><span class="chev">›</span></button>` : '')
    + `<button class="set" data-push="off"><span><b>Turn off on this device</b></span><span class="chev">›</span></button>`;
}
document.addEventListener('click', e => {
  const p = e.target.closest('[data-push]'); if (p) { const k = p.dataset.push; k === 'on' ? pushOn() : k === 'test' ? pushTest() : k === 'later' ? pushLater() : pushOff(); return; }
  const n = e.target.closest('[data-pn]'); if (n) { S.set.pn ||= {}; S.set.pn[n.dataset.pn] = S.set.pn[n.dataset.pn] === false; save(); rSettings(); }
});
