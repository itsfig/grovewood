/* JOIN THE DISCORD (0.1.101e): a card in the Shop. Joining through it gives 200 Platinum and the Alpha Tester role, once.
   The server does the checking (functions/discord.js); the Platinum is a gift like the ones in the Inbox, claimed with claimMail().
   The card stays hidden until the server says everything on Discord's side is ready */
const DC = { on: false, name: '', why: '', at: 0, who: null, busy: false, url: '', urlAt: 0, err: '', waiting: 0, open: false };
const DC_GIFT = 'pdiscordlink1', DC_PLAT = 200;
const DC_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6.2L7.6 21.6A1 1 0 0 1 6 20.8V18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z"/><g fill="#4b55d6"><circle cx="7.6" cy="10.5" r="1.5"/><circle cx="12" cy="10.5" r="1.5"/><circle cx="16.4" cy="10.5" r="1.5"/></g></svg>';
const dcGot = () => !!S.mail?.[DC_GIFT];
try { DC.on = localStorage.getItem('gw_dcon') === '1'; DC.waiting = +localStorage.getItem('gw_dcwait') || 0; } catch (e) {}
const dcWait = t => { DC.waiting = t; try { t ? localStorage.setItem('gw_dcwait', t) : localStorage.removeItem('gw_dcwait'); } catch (e) {} };

/* Ask the server: is it on, and has this player joined? */
async function dcStatus(now) {
  const who = CLOUD.user?.uid || '';
  if (DC.busy || !fbFn || DEVSNAP || dcGot() || CLOUD.state === 'loading' || (!now && DC.who === who && Date.now() - DC.at < 600e3)) return;
  DC.busy = true; const was = [DC.on, DC.name, DC.why].join();
  try {
    const r = await fnCall('discord', { op: 'status' });
    if ((CLOUD.user?.uid || '') === who) { DC.on = !!r.on; DC.name = r.name || ''; DC.why = r.why || ''; try { localStorage.setItem('gw_dcon', r.on ? '1' : ''); } catch (e) {} }
  } catch (e) {}
  DC.who = who; DC.at = Date.now(); DC.busy = false;
  if (view === 'shop' && was !== [DC.on, DC.name, DC.why].join()) rShop();
  if (DC.name && DC.waiting && !dcGot()) { dcWait(0); await dcClaim(); }
}
/* The card in the Shop: gone once the Platinum is claimed */
function discordCard() {
  dcStatus();
  if (dcGot() || DEVSNAP) return '';
  if (DC.why) return `<div class="card dccard off">${DC_IC}<span><b>Discord button (only you see this)</b><small>Hidden from players for now. ${esc(DC.why)}.</small></span></div>`;
  if (!DC.on) return '';
  return `<button class="card dccard" data-dc="${DC.name ? 'claim' : 'open'}">${DC_IC}<span><b>${DC.name ? 'Thanks for joining our Discord' : 'Join our Discord'}</b><small>${PLAT}<i>${DC_PLAT} Platinum</i>${DC.name ? ' is ready for you' : ' and the Alpha Tester role'}</small></span><em class="btn gold">${DC.name ? 'Collect' : 'Join'}</em></button>`;
}
async function dcClaim(btn) {
  INBOX.openId = ''; await claimMail(DC_GIFT, btn);
  if (view === 'shop') rShop(); if (DC.open && !$('sheet').hidden) rDiscord();
}
function openDiscord() { sheetShop = false; sheetId = null; monId = null; nodeId = null; INBOX.openId = ''; DC.err = ''; rDiscord(); $('sheet').hidden = false; dcLink(); }
/* The link is fetched while they read, so the button is an ordinary link (phones block pages opened by themselves) */
async function dcLink() {
  if (!inboxOn() || dcGot() || DC.name || (DC.url && Date.now() - DC.urlAt < 240e3 && DC.who === CLOUD.user.uid)) return;
  DC.url = '';
  try { const r = await fnCall('discord', { op: 'start' }); if (r.name) { DC.name = r.name; await dcClaim(); } else { DC.url = r.url; DC.urlAt = Date.now(); } }
  catch (e) { DC.err = /nosave/.test(e?.message) ? 'Your game is still being saved to your account. Try again in a minute.' : 'We couldn\'t reach Discord. Close this and try again in a moment.'; }
  if (DC.open && !$('sheet').hidden) rDiscord();
}
function rDiscord() {
  DC.open = true; const inn = inboxOn();
  const head = `<div class="shead" data-dcsheet="1"><span class="ic dcic">${DC_IC}</span><div><b>Our Discord</b><small>Chat and bug reports</small></div><button class="btn ghost" data-close="1">Close</button></div>`;
  if (dcGot()) { $('sheetBody').innerHTML = `${head}<p class="slotdone">✓ You joined${DC.name ? ` as ${esc(DC.name)}` : ''}. +${DC_PLAT} Platinum</p><a class="btn gold sellq dcgo" href="${FEEDBACK_URL}" target="_blank" rel="noopener">Open our Discord</a>`; return; }
  $('sheetBody').innerHTML = `${head}
    <p class="sdesc">Join through this button and you get:</p>
    <div class="dcgets"><span>${PLAT}<b>${DC_PLAT} Platinum</b></span><span>${DC_IC}<b>The Alpha Tester role</b></span></div>
    <p class="sdesc">Already in our Discord? This works for you too.</p>
    ${!inn ? `<button class="btn gold sellq" data-acct="open">Sign in first</button><p class="note">The Platinum goes to your IdleGlade account, so you need to be signed in.</p>`
    : DC.err ? `<p class="note">${DC.err}</p>`
    : DC.waiting ? `<p class="dcwait" role="status">Waiting for Discord. Approve it there, then come back here.</p>${DC.url ? `<a class="btn ghost sellq dcgo" data-dcgo="1" href="${esc(DC.url)}" target="_blank" rel="noopener">Open Discord again</a>` : ''}`
    : DC.url ? `<a class="btn gold sellq dcgo" data-dcgo="1" href="${esc(DC.url)}" target="_blank" rel="noopener">Continue to Discord</a>` : '<button class="btn gold sellq" disabled>Getting your link…</button>'}
    ${inn ? '<p class="note">Discord asks for your OK, then adds you to the server. We only see your Discord name.</p>' : ''}`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-dc]'); if (b) { b.dataset.dc === 'claim' ? dcClaim() : openDiscord(); return; }
  if (e.target.closest('[data-dcgo]')) { dcWait(Date.now()); setTimeout(rDiscord, 400); return; }
  if (e.target.closest('[data-close]')) DC.open = false;
});
/* Back from Discord: look straight away, and every few seconds for a while */
const dcLook = () => { if (!DC.waiting || document.hidden || !inboxOn()) return; if (Date.now() - DC.waiting > 900e3) { dcWait(0); return; } dcStatus(true); };
document.addEventListener('visibilitychange', () => setTimeout(dcLook, 600)); setInterval(dcLook, 5000);
