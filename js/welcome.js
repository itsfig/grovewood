/* 0.1.99h: the welcome screen for new players, and pages (About, Privacy policy) that open inside the game.
   The welcome screen itself is in index.html, so it's there before the game has loaded; the little script beside it decides who
   sees it (nobody with progress on this device) and removes it for everyone else. */

/* ---------- pages inside the game ----------
   They used to open on their own, and an app added to an iPhone's Home Screen has no Back button to leave them with */
const PAGES = { 'about.html': 'About IdleGlade', 'privacy.html': 'Privacy policy' };
const pageOf = a => { const h = (a?.getAttribute('href') || '').replace(/^.*\//, '').split(/[?#]/)[0]; return PAGES[h] ? h : ''; };
let pageBack = null;
function closePage() { const p = $('pagePop'); if (!p) return; p.remove(); try { pageBack?.focus({ preventScroll: true }); } catch (e) {} pageBack = null; }
async function openPage(file) {
  let p = $('pagePop');
  if (!p) { pageBack = document.activeElement; p = document.createElement('div'); p.id = 'pagePop'; p.className = 'pagepop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); document.body.append(p); }
  p.setAttribute('aria-label', PAGES[file]);
  p.innerHTML = `<div class="ppbox"><div class="pphead"><b>${PAGES[file]}</b><button class="btn ghost" type="button" data-pageclose="1">Close</button></div><div class="ppbody"><p class="note">Loading…</p></div></div>`;
  p.querySelector('[data-pageclose]').focus({ preventScroll: true });
  const body = p.querySelector('.ppbody');
  try {
    const r = await fetch(file); if (!r.ok) throw 0;
    const m = new DOMParser().parseFromString(await r.text(), 'text/html').querySelector('main');
    m.querySelectorAll('.back, h1, .solo, script').forEach(x => x.remove());
    if (body.isConnected) body.replaceChildren(...m.childNodes);
  } catch (e) { if (body.isConnected) body.innerHTML = '<p>This page couldn\'t load. Check your connection, then try again.</p>'; }
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'), f = a && pageOf(a);
  if (f) { e.preventDefault(); openPage(f); return; }
  if (e.target.closest('[data-pageclose]') || e.target.id === 'pagePop') closePage();
});
addEventListener('keydown', e => { if (e.key === 'Escape' && $('pagePop')) { e.stopPropagation(); closePage(); } }, true);

/* ---------- the welcome screens (0.1.106) ----------
   Welcome, then: make your hero, name them, save your progress (or Later), and Elder Bram says hello. "I already have an account" goes straight
   to signing in: an account with progress opens right away, a new one carries on with the name.
   Which screen they're on is kept (gw_wel) for signing in with Google, which can leave the page and come back.
   Making your hero (js/look.js) comes between the welcome and the name */
(function () {
  const w = $('welcome'); if (!w) return;
  $('welVer').textContent = GAME_VERSION;
  /* nothing happens in the game behind these screens */
  const quiet = () => { if ($('welcome') === w && !w.classList.contains('out') && S.on) { S.on = false; hits = 0; restart(); rScene(); rAll(); } };
  quiet();
  /* the other scenes load once the game has, then they take turns */
  const more = () => { const l = [...w.querySelectorAll('image[data-href]')]; let n = l.length; l.forEach(i => { const im = new Image(); im.onload = im.onerror = () => { i.setAttribute('href', i.dataset.href); if (!--n) w.classList.add('turns'); }; im.src = i.dataset.href; }); };
  document.readyState === 'complete' ? more() : addEventListener('load', more);

  const card = w.querySelector('.welcard'), box = document.createElement('div'); box.className = 'welstep'; box.hidden = true; card.append(box);
  const F = { step: '', from: '', err: '', busy: false, val: S.nick || '', key: '' };
  const keep = v => { try { v ? sessionStorage.setItem('gw_wel', v) : sessionStorage.removeItem('gw_wel'); } catch (e) {} };
  /* 0.1.105c: nobody starts chopping by themselves: the first quest shows how to start */
  const leave = () => { keep(''); F.step = 'done'; hits = 0; restart(); rScene(); rAll(); save();
    try { localStorage.removeItem('gw_new'); } catch (e) {} w.classList.add('out'); setTimeout(() => w.remove(), 450); };
  const signed = () => CLOUD.state === 'in', known = () => signed() && CLOUD.profFor === CLOUD.user?.uid && accountRead(), can = () => CLOUD.state === 'out' || CLOUD.state === 'in' || CLOUD.state === 'loading';
  const dots = n => `<div class="weldots" aria-label="Step ${n} of 4">${[1, 2, 3, 4].map(i => `<i class="${i === n ? 'on' : i < n ? 'ok' : ''}"></i>`).join('')}</div>`;
  const back = to => `<button class="welback" type="button" data-wel="${to}" aria-label="Back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>`;
  let since = 0; const slow = () => signed() && !known() && since && Date.now() - since > 12000;   // the account won't open: a button to try again
  const err = () => F.err ? `<p class="acerr" role="alert">${esc(F.err)}</p>` : '';

  const VIEWS = {
    name: () => `${back('hero')}${dots(2)}<h2>Name your hero</h2><p>Other players see this name in the Rankings.</p>
      <form class="acform" id="welName"><input id="welNameIn" maxlength="16" autocomplete="nickname" autocapitalize="words" enterkeyhint="next" placeholder="Hero name" aria-label="Hero name" value="${esc(F.val)}">
      <small class="acnote">3 to 16 letters, numbers, spaces, - or _. You can change it later.</small>${err()}<button class="btn gold" type="submit"${F.busy ? ' disabled' : ''}>${F.busy ? 'Checking…' : 'Next'}</button></form>`,
    save: () => {
      const head = F.from === 'in' ? `${back('start')}<h2>Welcome back</h2><p>Sign in to pick up where you left off.</p>` : `${back('name')}${dots(3)}<h2>Keep ${esc(S.nick || 'your hero')} safe</h2><p>A free account saves your progress on every device and puts you in the Rankings.</p>`;
      if (signed()) return head.replace(/<button class="welback".*?<\/button>/s, '') + `<p class="welwait" role="status">${CLOUD.err ? esc(CLOUD.err) : 'Opening your account…'}</p>` + (slow() ? '<button class="btn ghost" type="button" data-wel="again">Try again</button>' : '');
      if (CLOUD.state === 'loading') return head + '<p class="welwait" role="status">Connecting…</p>' + (F.from === 'in' ? '' : '<button class="btn ghost" type="button" data-wel="later">Later</button>');
      return head + `<div class="welacct">${accountBody().replace(/^<h2>.*?<\/h2>/, '').replace(/<span><b>.*?<\/span>/s, '')}</div>` + (F.from === 'in' ? '' : '<button class="btn ghost" type="button" data-wel="later">Later</button><small class="welnote">Without an account, your name isn\'t reserved and your progress stays on this device.</small>');
    },
    hello: () => `${dots(4)}<div class="welbram"><img src="${NPCS.bram.img}" alt="Elder Bram" draggable="false"><div><small>Elder Bram</small><p>New in Grovewood, ${esc(CLOUD.name || S.nick || 'friend')}? Good, I need hands. Take this axe and fell me a few trees. Your arms will do the rest.</p></div></div>
      <div class="welrow"><img src="${storyOn() ? 'art/story/ui-quests.webp' : 'art/icons/journal.webp'}" alt=""><span><b>Follow the Story Quests.</b> They show you how to play, and finishing them unlocks new skills and places.</span></div>
      <button class="btn gold" type="button" data-wel="play">Let's go</button>`,
  };
  function show(step, focus = true) {
    if (step !== F.step) F.err = ''; F.step = step;
    if (step === 'start') { maker?.end(); maker = null; keep(''); box.hidden = true; w.classList.remove('step'); F.key = ''; return; }
    keep(step + '|' + F.from); w.classList.add('step'); box.hidden = false; box.className = 'welstep w-' + step; draw(); card.scrollTop = 0;
    if (focus && step === 'name' && !matchMedia('(pointer:coarse)').matches) $('welNameIn').focus();
  }
  let maker = null, me = null;
  /* the hero they just made looks on while they pick a name and save */
  const mine = () => { const pic = w.querySelector('.welpic'); if (me || !S.look) { if (me) me.show(cleanLook(S.look)).catch(() => {}); return; }
    const c = document.createElement('canvas'); c.className = 'welme'; c.setAttribute('aria-hidden', 'true'); pic.querySelector('svg').after(c); me = heroStage(c, { top: 6, at: .27, face: 1, near: 150 }); me.show(cleanLook(S.look)).then(() => pic.classList.add('mine')).catch(() => {}); };
  function draw() {
    maker?.end(); maker = null; F.key = stamp();
    if (F.step !== 'hero') { box.innerHTML = VIEWS[F.step](); mine(); return; }
    maker = heroMaker(box, { look: S.look || null, head: (signed() ? '' : back('start')) + dots(1), done: l => { S.look = l; save(); show('name'); } });
  }
  const stamp = () => F.step === 'save' ? [CLOUD.state, CLOUD.mode, CLOUD.err, signed() && known(), slow()].join('|') : '';

  /* The name: free? Asked before there's an account too; if the server can't say in time, it's settled when they sign up */
  async function taken(n) {
    if (!fbFn || CLOUD.state === 'loading') return false;
    try { return !!(await Promise.race([fnCall('invite', { op: 'look', name: n }), new Promise(ok => setTimeout(() => ok({}), 3500))])).name; } catch (e) { return false; }
  }
  async function named() {
    if (F.busy) return; const n = cleanName(F.val), bad = nameProblem(n);
    if (bad) { F.err = bad; draw(); $('welNameIn').focus(); return; }
    F.busy = true; F.err = ''; draw(); let e = '';
    if (known()) e = await claimName(n);
    else if (await taken(n)) e = 'That name is taken. Try another.';
    F.busy = false; if (F.step !== 'name') return;
    if (e) { F.err = e; draw(); return; }
    if (!signed()) { S.nick = n; save(); }
    if (signed() || !can()) return show('hello'); CLOUD.mode = 'signup'; CLOUD.err = ''; F.from = 'new'; show('save');
  }
  /* Signed in: an account that's been played opens right away. A new one takes the name they picked, or asks for it */
  let settling = false;
  async function settle() {
    if (settling) return; settling = true;
    try {
      if (CLOUD.name || !fresh0(S)) { const n = CLOUD.name; leave(); if (n) setTimeout(() => toast(`Welcome back, ${n}!`), 600); return; }
      const n = cleanName(F.val || S.nick || ''); if (!S.look) { F.from = 'in'; return show('hero'); } if (!n || nameProblem(n)) { F.from = 'in'; return show('name'); }
      const e = await claimName(n); if (e) { show('name'); F.err = e; draw(); } else show('hello');
    } finally { settling = false; }
  }
  const timer = setInterval(() => {
    if (!w.isConnected || F.step === 'done') return clearInterval(timer);
    if (known() && (F.step === 'save' || F.step === 'start' || F.step === '')) return settle();
    if (!signed()) since = 0; else if (!since) since = Date.now();
    if (F.step === 'save' && !can()) { if (F.from === 'in') return; return show('hello'); }
    if (F.step === 'save' && stamp() !== F.key) { const a = document.activeElement?.id; draw(); if (a && $(a)) $(a).focus(); }
  }, 250);

  w.addEventListener('click', e => {
    const b = e.target.closest('[data-wel]'), k = b?.dataset.wel; if (!k) return;
    if (k === 'go') show('hero');
    else if (k === 'in') { F.from = 'in'; CLOUD.mode = 'signin'; CLOUD.err = ''; show('save'); }
    else if (k === 'later') show('hello');
    else if (k === 'again') location.reload();
    else if (k === 'play') { S.qSaid = 'g1'; S.tipDone = true; leave(); }   // Bram has just said his line for the first quest
    else show(k);
  });
  w.addEventListener('input', e => { if (e.target.id === 'welNameIn') F.val = e.target.value; });
  w.addEventListener('submit', e => { if (e.target.id === 'welName') { e.preventDefault(); named(); } });
  w.querySelectorAll('[data-wel]').forEach(b => { b.disabled = false; });
  $('welGo').textContent = 'New game';
  /* back from a Google sign-in page */
  try { const [s, from] = (sessionStorage.getItem('gw_wel') || '').split('|'); if (VIEWS[s] || s === 'hero') { F.from = from || ''; show(s, false); } } catch (e) {}
})();
