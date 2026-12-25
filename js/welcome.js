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

/* ---------- the welcome screen ---------- */
(function () {
  const w = $('welcome'); if (!w) return;
  $('welVer').textContent = GAME_VERSION;
  /* nothing happens in the game until they tap Start: a new character would otherwise be chopping away behind this screen */
  const quiet = () => { if ($('welcome') === w && !w.classList.contains('out') && S.on) { S.on = false; hits = 0; restart(); rScene(); rAll(); } };
  quiet();
  /* the other scenes load once the game has, then they take turns */
  const more = () => { const l = [...w.querySelectorAll('image[data-href]')]; let n = l.length; l.forEach(i => { const im = new Image(); im.onload = im.onerror = () => { i.setAttribute('href', i.dataset.href); if (!--n) w.classList.add('turns'); }; im.src = i.dataset.href; }); };
  document.readyState === 'complete' ? more() : addEventListener('load', more);
  /* 0.1.105c: nobody starts chopping by themselves any more: the first quest shows how to start */
  const leave = () => { hits = 0; restart(); rScene(); rAll(); save();
     try { localStorage.removeItem('gw_new'); } catch (e) {} w.classList.add('out'); setTimeout(() => w.remove(), 450); };
  w.addEventListener('click', e => {
    const b = e.target.closest('[data-wel]'); if (!b) return;
    leave(); if (b.dataset.wel === 'in') openProfile('profile');
  });
  w.querySelectorAll('[data-wel]').forEach(b => { b.disabled = false; });
  $('welGo').textContent = 'Start playing';
})();
