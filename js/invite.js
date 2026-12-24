/* INVITE FRIENDS (0.1.104): everyone has a link, idleglade.com/?invite=<name>. A new player who comes in through it is linked to
   whoever sent it (or types their name during the first week). The server decides everything (functions/invite.js):
   50 Platinum each once the friend finishes Arming Up, 100 more at total level 150. It arrives as gifts in the Inbox.
   gw_inv: the invite this device came in with, kept until there's an account to link it to */
const INV = { on: false, at: 0, who: null, busy: false, d: null, open: false, err: '', val: '', sent: 0 };
const INV_IC = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-3.9 0-7 1.9-7 4.4V20h14v-2.1c0-2.5-3.1-4.4-7-4.4z"/><path d="M19 7v3h3v2h-3v3h-2v-3h-3v-2h3V7z"/></svg>';
const INV_MAX = 10, invClean = n => { const t = String(n || '').replace(/\s+/g, ' ').trim(); return /^[A-Za-z0-9 _-]{3,16}$/.test(t) ? t : ''; };
const invCame = v => { try { if (v === undefined) return JSON.parse(localStorage.getItem('gw_inv') || 'null'); v ? localStorage.setItem('gw_inv', JSON.stringify(v)) : localStorage.removeItem('gw_inv'); } catch (e) {} return v || null; };
try { INV.on = localStorage.getItem('gw_invon') === '1'; } catch (e) {}
const invLink = () => `https://idleglade.com/?invite=${encodeURIComponent(CLOUD.name || '').replace(/%20/g, '+')}`;

/* Arriving with a link: remember who sent it, and take it out of the address */
(function () {
  const q = new URLSearchParams(location.search), n = invClean(q.get('invite'));
  if (q.has('invite')) { q.delete('invite'); try { history.replaceState(history.state, '', location.pathname + (q.size || String(q) ? '?' + q : '') + location.hash); } catch (e) {} }
  if (n) invCame({ name: n, at: Date.now() });
  const c = invCame(); if (c && !(Date.now() - c.at < 30 * 864e5)) invCame(null);
  const w = $('welcome'); if (w && invCame()) { w.querySelector('.weltxt h2')?.insertAdjacentHTML('afterend', '<div class="welrow winv" id="welInv"></div>'); invWel(); }
})();
function invWel() { const e = $('welInv'), c = invCame(); if (!e) return; if (!c) { e.remove(); return; } e.innerHTML = `<span class="invic">${PLAT}</span><span><b>${esc(c.name)} invited you!</b> Create a free account and finish the first two stories to get 50 Platinum.</span>`; }

/* Ask the server how it stands (and link the invite this device came in with, once there's an account with a save) */
async function invStatus(now) {
  const who = CLOUD.user?.uid || '';
  if (INV.busy || !fbFn || DEVSNAP || CLOUD.state === 'loading' || (!now && INV.who === who && Date.now() - INV.at < 300e3)) return;
  INV.busy = true;
  try {
    const c = invCame();
    if (c && !c.ok && !who) { const r = await fnCall('invite', { op: 'look', name: c.name }); invCame(r.name ? { ...c, name: r.name, ok: 1 } : null); invWel(); }
    if (c && inboxOn() && CLOUD.sync === 'saved') await invJoin(c.name, true);
    const r = await fnCall('invite', { op: 'status' });
    if ((CLOUD.user?.uid || '') === who) { INV.on = !!r.on; INV.d = who ? r : null; try { localStorage.setItem('gw_invon', r.on ? '1' : ''); } catch (e) {} }
  } catch (e) {}
  INV.who = who; INV.at = Date.now(); INV.busy = false;
  if (view === 'shop' && $('p-shop') && !!$('p-shop').querySelector('[data-inv]') !== INV.on) rShop();
  if (INV.open && !$('sheet').hidden && document.activeElement?.id !== 'invName') rInvite();
}
const INV_WHY = { nobody: 'There\'s no player with that name. Check the spelling.', self: 'That\'s you! Enter the name of the friend who invited you.', newer: 'That player joined after you, so they can\'t have invited you.', old: 'You can only do this in your first week.', had: 'You\'ve already said who invited you.' };
/* auto: from a link, so problems the player can't do anything about stay quiet */
async function invJoin(name, auto) {
  try {
    const r = await fnCall('invite', { op: 'join', name }); invCame(null);
    toast(`${r.name} invited you! Finish the story Arming Up and you'll both get 50 Platinum`); return '';
  } catch (e) {
    const w = String(e?.message || ''); if (auto) { if (INV_WHY[w]) invCame(null); return w; }
    return INV_WHY[w] || (w === 'nosave' ? 'Your game is still being saved to your account. Try again in a minute.' : 'Couldn\'t reach the server. Try again in a moment.');
  }
}
setInterval(() => { if (!document.hidden && invCame() && (inboxOn() ? CLOUD.sync === 'saved' : !invCame().ok)) invStatus(Date.now() - INV.at > 15e3); }, 4e3);

/* The card in the Shop, and the button in the Profile */
function inviteCard() {
  invStatus(); if (!INV.on || DEVSNAP) return '';
  return `<button class="card dccard invcard" data-inv="open"><span class="invic big">${INV_IC}</span><span><b>Invite friends</b><small>${PLAT}<i>50 Platinum each</i>, and 100 more for you later</small></span><em class="btn gold">Invite</em></button>`;
}
const inviteRow = () => { invStatus(); return INV.on && !DEVSNAP ? `<button class="btn ghost invrow" data-inv="open">${INV_IC}Invite friends<small>${PLAT}50 each</small></button>` : ''; };
function openInvite() { sheetShop = false; sheetId = null; monId = null; nodeId = null; INBOX.openId = ''; INV.err = ''; rInvite(); $('sheet').hidden = false; $('sheetBody').scrollTop = 0; invStatus(true); }
function rInvite() {
  INV.open = true; const inn = inboxOn(), d = inn && INV.who === CLOUD.user.uid ? INV.d : null, fr = d?.friends || [];
  const step = (ok, t) => `<span class="${ok ? 'ok' : ''}">${ok ? '✓ ' : ''}${t}</span>`;
  $('sheetBody').innerHTML = `<div class="shead" data-invsheet="1"><span class="ic invhd">${INV_IC}</span><div><b>Invite friends</b><small>Rewards for you both</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <div class="invsteps"><div><b>They finish the story Arming Up</b><span>${PLAT}50 for them</span><span>${PLAT}50 for you</span></div><div><b>They reach total level 150</b><span>${PLAT}100 more for you</span></div></div>
    ${!inn ? `<button class="btn gold sellq" data-acct="open">Sign in to invite</button><p class="note">Your link and rewards belong to your account.</p>`
    : !CLOUD.name ? `<button class="btn gold sellq" data-acct="name">Pick a player name</button><p class="note">Your link uses your player name, so pick one first.</p>`
    : `<h3 class="fh">Your link</h3><div class="invlink">${esc(invLink().replace('https://', ''))}</div><div class="invbtns"><button class="btn gold" data-inv="share">Share</button><button class="btn ghost" data-inv="copy">Copy link</button></div>`}
    ${inn ? `<h3 class="fh">Your friends${d ? ` <small>${d.used} of ${d.most} rewarded</small>` : ''}</h3>${!d ? '<p class="note">Loading…</p>' : fr.length ? `<div class="invfr">${fr.map(f => `<div><b>${esc(f.name || 'New player')}</b>${f.paid ? step(f.a, f.a ? 'Arming Up' : 'Arming Up: not yet') + step(f.b, f.b ? 'Level 150' : `Level ${fmt(f.lv || 0)} of 150`) : '<span>All 10 places were taken</span>'}</div>`).join('')}</div>` : '<p class="note">Nobody yet. Friends show up here once they create an account through your link.</p>'}` : ''}
    ${d?.by ? `<h3 class="fh">Who invited you</h3><p class="invby"><b>${esc(d.by.name)}</b> invited you. ${d.by.a ? 'You\'ve both been rewarded.' : 'Finish Arming Up and you\'ll both get 50 Platinum.'}</p>`
    : d?.can ? `<h3 class="fh">Did a friend invite you?</h3><form class="invform" id="invForm"><input id="invName" maxlength="16" autocomplete="off" placeholder="Their player name" aria-label="Their player name" value="${esc(INV.val)}"><button class="btn gold" type="submit">Add</button></form>${INV.err ? `<p class="acerr" role="alert">${INV.err}</p>` : '<p class="note">You can add this once, during your first week.</p>'}` : ''}
    <p class="note">Rewards arrive in your Inbox, for up to ${INV_MAX} friends. Extra accounts of your own don't count. If you change your name, share your new link.</p>`;
}
const invCopy = () => (navigator.clipboard ? navigator.clipboard.writeText(invLink()) : Promise.reject()).then(() => toast('Link copied'), () => prompt('Copy your link:', invLink()));
document.addEventListener('click', e => {
  const b = e.target.closest('[data-inv]'), k = b?.dataset.inv;
  if (k === 'open') return openInvite();
  if (k === 'copy') return invCopy();
  if (k === 'share') { if (!navigator.share) return invCopy(); navigator.share({ title: 'IdleGlade', text: 'Come play IdleGlade with me! Join with my link and we both get 50 Platinum.', url: invLink() }).catch(er => { if (er?.name !== 'AbortError') invCopy(); }); return; }
  if (e.target.closest('[data-close]')) INV.open = false;
});
document.addEventListener('input', e => { if (e.target.id === 'invName') INV.val = e.target.value; });
document.addEventListener('submit', async e => {
  if (e.target.id !== 'invForm') return; e.preventDefault();
  const n = invClean(INV.val), b = e.target.querySelector('button'); if (!n) { INV.err = 'Enter their player name: 3 to 16 letters or numbers.'; return rInvite(); }
  b.disabled = true; INV.err = await invJoin(n); if (!INV.err) INV.val = '';
  if (INV.open) rInvite(); if (!INV.err) { document.activeElement?.blur?.(); invStatus(true); }
});
