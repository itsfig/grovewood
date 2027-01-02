let devHb = 'woodshed', devHl = 10;   // the Homestead tools' building and level, kept while the menu redraws
/* =========================================================
   DEVELOPER PANEL (for testing; players won't find it)
   Only for admin accounts (marked admin in Firebase): the Dev Menu button is in their Profile, on any device
   they sign in on. Everyone else never sees it.
   ========================================================= */

let devSpeed = 1, devXp = 1, devAt = 0;
/* The DEV button beside the title: shows when Dev Mode is on, and any boosts */
function devPill() {
  if (typeof devJewelFaith === 'function') devJewelFaith(JF_LIVE || !!S.set.dev);   // 0.1.86: Jewelcrafting and Faith are on for Dev accounts only
  if (typeof craftOn === 'function') craftOn(hidOn(), dexOn());   // 0.1.111: Crafting too
  const on = !!S.set.dev, tags = [devSpeed > 1 && `×${devSpeed}`, devXp > 1 && `×${devXp} XP`, devDmg > 1 && `×${devDmg} damage`, devLuck > 1 && `×${devLuck} luck`, devRegen > 1 && `×${devRegen} regen`, devGod && 'God Mode'].filter(Boolean);
  document.body.toggleAttribute('data-dev', on);
  document.body.toggleAttribute('data-devmode', !!DEVSNAP);
  $('devPill').textContent = (DEVSNAP ? 'DEV MODE ON' : 'DEV MENU') + (tags.length ? ' · ' + tags.join(' · ') : '');
}
$('devPill').addEventListener('click', openDev);   // 0.1.99i: only shows as a reminder while Dev Mode is on; the way in is the Dev Menu button in the Profile
document.addEventListener('click', e => { if (e.target.closest('[data-opendev]') && S.set.dev) { closeSheet(); openDev(); } });

const devSkills = () => SKILLS.filter(s => s.actions);   // includes locked ones like Dexterity and Spirit, so their levels can be tested
let devTab = (() => { try { return localStorage.getItem('gw_devtab') || 'tools'; } catch (e) { return 'tools'; } })();   // Dev Menu tab (remembered): test tools, or your account
let devPullAsk = false;   // "Load from account" asks for a second tap
let devSk = 'logging', devItem = Object.keys(ITEMS)[0];

function openDev() { rDev(); $('dev').hidden = false; }
function closeDev() { $('dev').hidden = true; }

/* ---------- Dev Mode: test freely, then everything goes back ----------
   Turning it on saves your real progress first and keeps a copy. While it's on, nothing is saved to this
   device, your account or the Rankings. Turning it off (or refreshing the page) puts the copy back. */
function devModeOn() {
  save(); if (typeof cloudPush === 'function' && CLOUD.user) { CLOUD.dirty = true; cloudPush(); }   // your real progress is safe first
  DEVSNAP = JSON.stringify(S); devAt = Date.now(); devPill(); rDev();
  toast('Dev Mode on. Nothing you do now is kept');
}
function devModeOff(quiet) {
  if (!DEVSNAP) return;
  huntLinks(CR_LIVE, DEX_LIVE); const real = mergeSave(JSON.parse(DEVSNAP));
  DEVSNAP = null; evDev = ''; devSpeed = devXp = devDmg = devLuck = devRegen = 1; devGod = false; devFastBuild = false;
  S = real; S.seen = Date.now(); hits = 0; vs = S.act.skill;
  save(); restart(); rScene(); rAll(); rDots(); devPill();
  if (!$('dev').hidden) rDev();
  if (!quiet) toast('Dev Mode off. Your progress is back to how it was');
}

/* Admin restore: who you searched for and their backups (kept while the panel redraws) */
let admWho = '', admList = '', admUid = '';
const bkRow = (x, act, who) => `<div class="dvbkrow"><span><b>Before ${x.ver}</b><small>${new Date(x.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · Total level ${x.total}</small></span><button class="btn ghost" data-dev="${act}:${x.k}" data-ver="${x.ver}"${who ? ` data-who="${who}"` : ''}>Restore</button></div>`;
async function devBackups() {
  const el = $('devBk'); if (!el || typeof cloudBackups !== 'function' || !CLOUD.user) return;
  try { const list = await cloudBackups();
    el.innerHTML = list.length ? list.map(x => bkRow(x, 'bkrestore')).join('') : '<small class="dim">No backups yet. One is made each time you update.</small>';
  } catch (e) { el.innerHTML = '<small class="dim">Couldn\'t load backups</small>'; }
}
async function admFind() {
  const el = $('admBk'); if (el) el.innerHTML = '<small class="dim">Looking…</small>';
  try { const r = await adminFind(admWho); admUid = r.uid; const who = r.name || 'this player', wk = perNow('week'), mo = perNow('month'), me = r.uid === CLOUD.user?.uid;
    admList = `<small class="dim">${r.name ? `${r.name} · ` : ''}ID ${r.uid}</small>
      <div class="admp"><span>This week <b>+${fmt(r.rank?.['g_' + wk] || 0)} XP</b></span><span>This month <b>+${fmt(r.rank?.['g_' + mo] || 0)} XP</b></span>${r.banned ? '<span class="admban">Banned</span>' : ''}</div>
      <div class="dvbtns"><button class="btn ghost" data-dev="admreset:week" data-who="${esc(who)}">Reset week</button><button class="btn ghost" data-dev="admreset:month" data-who="${esc(who)}">Reset month</button>${me ? '' : `<button class="btn ${r.banned ? 'ghost' : 'danger'}" data-dev="${r.banned ? 'admunban' : 'admban'}" data-who="${esc(who)}">${r.banned ? 'Unban' : 'Ban'}</button>`}</div>
      <small class="dim">Save backups</small>` + (r.list.length ? r.list.map(x => bkRow(x, 'admrestore', who.replace(/"/g, ''))).join('') : '<small class="dim">No backups for this player yet. They get one each time they update.</small>');
  } catch (e) { admUid = ''; admList = `<small class="dim">${e.code === 'permission-denied' ? 'Not allowed: check the admin rules in Firebase' : e.message}</small>`; }
  if ($('admBk')) $('admBk').innerHTML = admList;
}
/* 0.1.104e: Drop check: every player's Ebony drops next to the listed odds. The numbers come from the server, which only answers an admin account */
let dropGot = null, dropBusy = false;
function dropTail(k, e) { let p = Math.exp(-e), lo = 0; for (let i = 0; i < k; i++) { lo += p; p *= e / (i + 1); } return { hi: Math.max(0, 1 - lo), lo: Math.min(1, lo + p) }; }   // how often luck alone gives this many or more, and this many or fewer
function dropLine(name, l) {
  const t = l.reduce((o, r) => { for (const k of ['kn', 'ki', 'dk', 'di', 'ru']) o[k] += r[k]; return o; }, { kn: 0, ki: 0, dk: 0, di: 0, ru: 0 });
  const [pk, pi] = [DUN_FOES[0].ebony, DUN_FOES[1].ebony], ruP = DUN_FOES[0].extra.find(x => x.id === 'gem_ruby').p, e = t.kn * pk + t.ki * pi, got = t.dk + t.di, q = dropTail(got, e), n1 = v => v < 10 ? v.toFixed(1) : fmt(Math.round(v));
  const say = e < 3 ? ['', 'Too few runs so far to tell'] : q.hi < .01 ? ['bad', 'Higher than expected'] : q.lo < .01 ? ['bad', 'Lower than expected'] : ['ok', 'Normal'];
  return `<div class="dvdrop"><div><b>${name}</b><em class="${say[0]}">${say[1]}</em></div>
    <table><tr><th></th><th>Beaten</th><th>Got</th><th>Expected</th></tr><tr><td>Ebony, knights</td><td>${fmt(t.kn)}</td><td>${fmt(t.dk)}</td><td>${n1(t.kn * pk)}</td></tr><tr><td>Ebony, kings</td><td>${fmt(t.ki)}</td><td>${fmt(t.di)}</td><td>${n1(t.ki * pi)}</td></tr><tr class="dim"><td>Rubies, knights</td><td>${fmt(t.kn)}</td><td>${fmt(t.ru)}</td><td>${n1(t.kn * ruP)}</td></tr></table></div>`;
}
function dropCard() {
  const r = dropGot?.rows || [], oth = r.filter(x => !x.me), me = r.filter(x => x.me);
  return `<section class="dvcard real"><h3>Drop check<span class="dim">Ebony gear, against its listed odds</span></h3>
      ${!dropGot ? '<small class="dim">Adds up every account that has fought in the Ebony Castle.</small>' : !r.length ? '<small class="dim">Nobody has fought in the castle yet.</small>' : `
      ${oth.length ? dropLine(`Everyone else (${oth.length} player${oth.length === 1 ? '' : 's'})`, oth) : '<small class="dim">No other player has fought in the castle yet.</small>'}${me.length ? dropLine('You', me) : ''}
      ${oth.length ? `<details class="dveach"><summary>Each player</summary>${oth.map(x => `<div><b>${esc(x.name || 'No name yet')}</b><span>${fmt(x.ki)} king${x.ki === 1 ? '' : 's'} · ${fmt(x.kn)} knights · ${fmt(x.dk + x.di)} Ebony (expected ${(x.kn * DUN_FOES[0].ebony + x.ki * DUN_FOES[1].ebony).toFixed(1)})</span></div>`).join('')}</details>` : ''}
      <small class="dim">Expected leaves out rare drop bonuses (emerald jewelry, Fortune's Favor, Lucky Stars), so a little above is fine. Looked at the ${fmt(dropGot.looked)} most recent accounts.</small>`}
      <div class="dvbtns"><button class="btn ghost" data-dev="drops"${dropBusy || !CLOUD.user ? ' disabled' : ''}>${dropBusy ? 'Checking…' : dropGot ? 'Check again' : 'Check drops'}</button></div></section>`;
}
function rDev() {
  const on = !!DEVSNAP, opt = (list, cur) => list.map(([v, t]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${t}</option>`).join('');
  const seg = (k, list, cur) => `<div class="dvseg">${list.map(x => `<button class="${cur === x ? 'on' : ''}" data-dev="${k}:${x}">×${x}</button>`).join('')}</div>`;
  const when = on ? new Date(devAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  $('devBody').innerHTML = `
  <div class="shead"><span class="ic devic">DEV</span><div><b>Developer menu</b><small>${GAME_VERSION}</small></div><button class="btn ghost" data-dev="close">Close</button></div>

  <div class="seg dvtabs" role="tablist">${[['tools', 'Dev tools'], ['account', 'Account']].map(([k, t]) => `<button role="tab" aria-selected="${devTab === k}" class="${devTab === k ? 'on' : ''}" data-dev="tab:${k}">${t}</button>`).join('')}</div>
  ${devTab === 'tools' ? `
  <button class="set dvmode${on ? ' live' : ''}" role="switch" aria-checked="${on}" data-dev="mode">
    <span><b>Dev Mode</b><small>${on ? `On since ${when}. Turn it off or refresh the page to put your progress back.` : 'Turn on to use the tools below. Your progress is copied first and put back afterwards, so nothing you test is kept.'}</small></span><span class="sw"></span></button>

  ${ui3Mine() ? `<button class="set dvmode${S.set.ui3 ? ' on' : ''}" type="button" data-dev="story" role="switch" aria-checked="${!!S.set.ui3}"><span><b>Storybook look</b><small>${S.set.ui3 ? 'On. Tap to go back to the normal game.' : 'The very experimental full overhaul. Only Developer accounts can see this switch, and it only changes how the game looks.'}</small></span><span class="sw"></span></button>` : ''}
  <div class="dvgrid${on ? '' : ' dvlock'}"${on ? '' : ' inert'}>
    <section class="dvcard"><h3>Test and reset</h3>
      <div class="dvbtns"><button class="btn ghost" data-dev="ko">Knock me out</button><button class="btn ghost" data-dev="celebrate">Level-up pop-up</button><button class="btn ghost" data-dev="rare">Rare drop pop-up</button><button class="btn ghost" data-dev="fullpop">Inventory full pop-up</button><button class="btn ghost" data-dev="rspop">Save restored pop-up</button><button class="btn ghost" data-dev="tip">Welcome tip</button><button class="btn ghost" data-dev="flags">Clear New marks</button><button class="btn ghost" data-dev="quests">Restart quests</button><button class="btn ghost" data-dev="sklock">${S.skAll ? 'Lock skills (new player)' : 'Unlock all skills'}</button><button class="btn ghost" data-dev="dailynext">Daily: next day</button><button class="btn ghost" data-dev="dailyreset">Daily: reset streak</button></div></section>

    <section class="dvcard"><h3>Boosts</h3>
      <label>Game speed</label>${seg('speed', [1, 5, 20, 100], devSpeed)}
      <label>XP</label>${seg('xp', [1, 2, 5, 20, 100], devXp)}
      <label>Damage</label>${seg('dmg', [1, 2, 5, 10, 100], devDmg)}
      <label>Luck <span class="dim">(chance of extra and rare drops, and gems)</span></label>${seg('luck', [1, 2, 5, 10, 100], devLuck)}
      <label>Health regen</label>${seg('regen', [1, 2, 5, 10, 100], devRegen)}
      <button class="set dvgod${devGod ? ' live' : ''}" role="switch" aria-checked="${devGod}" data-dev="god"><span><b>God Mode</b><small>Monsters can't hurt you</small></span><span class="sw"></span></button></section>

    <section class="dvcard"><h3>Coins <span class="dim">${fmt(S.coins)}</span></h3>
      <div class="dvbtns">${[100, 1000, 10000, 100000].map(x => `<button class="btn ghost" data-dev="coins:${x}">+${x >= 1000 ? x / 1000 + 'k' : x}</button>`).join('')}<button class="btn ghost" data-dev="coins:0">Set 0</button></div></section>

    <section class="dvcard"><h3>Skill level</h3>
      <div class="dvrow"><select id="devSk" aria-label="Skill">${opt(devSkills().map(s => [s.id, `${s.name} · Lv ${lvl(s.id).L}${s.soon ? ' (locked)' : ''}`]), devSk)}</select>
        <input id="devLv" type="number" min="1" max="${MAX_LVL}" value="${lvl(devSk).L}" aria-label="Level"></div>
      <div class="dvbtns"><button class="btn" data-dev="setlvl">Set level</button><button class="btn ghost" data-dev="lvlup">+1 level</button></div></section>

    <section class="dvcard"><h3>Items</h3>
      <div class="dvrow"><select id="devItem" aria-label="Item">${opt(Object.keys(ITEMS).map(id => [id, ITEMS[id].name]), devItem)}</select>
        <input id="devQty" type="number" min="1" value="${ITEMS[devItem].slot ? 1 : 100}" aria-label="Amount"></div>
      <div class="dvbtns"><button class="btn" data-dev="give">Give</button><button class="btn ghost" data-dev="allgear">All gear</button><button class="btn ghost" data-dev="allres">+100 resources</button></div></section>

    <section class="dvcard"><h3>Inventory space <span class="dim">${fmt(bagCap())} spaces · ${(bagCap() - BAG_CAP) / SLOT_UP.add} upgrade${(bagCap() - BAG_CAP) / SLOT_UP.add === 1 ? '' : 's'}</span></h3>
      <div class="dvbtns"><button class="btn ghost" data-dev="slots:1">+1 upgrade</button><button class="btn ghost" data-dev="slots:-1">−1 upgrade</button><button class="btn ghost" data-dev="slots:0">Remove all</button><button class="btn ghost" data-dev="fill">Fill to the limit</button></div></section>

    <section class="dvcard"><h3>Events <span class="dim">try one out</span></h3>
      <div class="dvrow"><select id="dvEv" aria-label="Event">${opt([['', 'The real calendar'], ...Object.entries(EVENTS).map(([k, e]) => [k, e.name])], evDev)}</select><button class="btn" data-dev="event">Turn on</button></div></section>

    <section class="dvcard"><h3>Time skip <span class="dim">tests away progress</span></h3>
      <label>Left in the background, then came back</label>
      <div class="dvbtns">${[['10 min', 600], ['1 hour', 3600], ['8 hours', 28800]].map(([t, s]) => `<button class="btn ghost" data-dev="skip:${s}">${t}</button>`).join('')}</div>
      <label>Closed fully, then reopened (loads your account's copy too, like a real reopen)</label>
      <div class="dvbtns">${[['10 min', 600], ['1 hour', 3600], ['8 hours', 28800]].map(([t, s]) => `<button class="btn ghost" data-dev="reopen:${s}">${t}</button>`).join('')}</div></section>

    <section class="dvcard"><h3>Homestead <span class="dim">${homeOn() ? 'unlocked' : 'locked'}</span></h3>
      <div class="dvbtns"><button class="btn ghost" data-dev="homereset">Reset homestead</button><button class="btn ghost" data-dev="homequest">Start its quests</button><button class="btn ghost" data-dev="homeunlock">Unlock Clearing</button><button class="btn ghost" data-dev="hunt">Play Hunter story</button><button class="btn ghost" data-dev="huntgift">See Hunter gift</button><button class="btn ghost" data-dev="sideq">Play Quiver quest</button><button class="btn ghost" data-dev="sidestep">Finish Quiver step</button><button class="btn ghost" data-dev="story:faith1">Start Shrine story</button><button class="btn ghost" data-dev="story:jewel1">Start Jewel story</button><button class="btn ghost" data-dev="story:thief1">Start Market story</button><button class="btn ghost" data-dev="story:castle1">Start Castle story</button><button class="btn ghost" data-dev="storylock">Faith, Jewelcrafting, Pickpocketing: ${S.devStoryOpen ? 'open for testing' : 'follow the story'}</button><button class="btn ghost" data-dev="hillsunlock">Unlock Rocky Hills</button></div>
      <div class="dvrow"><select id="dvHb">${BUILDINGS.filter(b => !b.soon).map(b => `<option value="${b.id}"${devHb === b.id ? ' selected' : ''}>${b.name} (Lv ${levelOf(b.id)}${jobOf(b.id) ? ', building' : ''})</option>`).join('')}</select>
        <input id="dvHl" type="number" min="0" max="${H_MAX}" value="${devHl}" style="width:70px" aria-label="Level"><button class="btn" data-dev="hset">Set level</button></div>
      <div class="dvbtns"><button class="btn ghost" data-dev="hmats:1">Give materials: next level</button><button class="btn ghost" data-dev="hmats:10">Give materials: next 10</button><button class="btn ghost" data-dev="hall">Every building to this level</button></div>
      <div class="dvbtns"><button class="btn ghost" data-dev="hfinish">Finish all builds</button><button class="btn ghost" data-dev="hcancelall">Clear all builds</button><button class="btn ghost" data-dev="hplat">+500 Platinum</button></div>
      <button class="set dvgod${devFastBuild ? ' live' : ''}" role="switch" aria-checked="${devFastBuild}" data-dev="hfast"><span><b>Fast builds</b><small>Every build started now takes 10 seconds</small></span><span class="sw"></span></button>
      <div class="dvbtns"><span class="dim">Builders: ${builders()} of ${BUILDERS_MAX}</span><button class="btn ghost" data-dev="hbuilders:1">Use 1</button><button class="btn ghost" data-dev="hbuilders:2">Use 2</button></div></section>


  </div>

` : `
  <p class="dvnote">Real changes to your account. These work without Dev Mode, and turning Dev Mode off doesn't undo them.</p>
  <div class="dvgrid dvone">
    <section class="dvcard real"><h3>Sync<span class="dim">Your progress on this device and in your account</span></h3>
      <div id="devSync" class="dvbk"><small class="dim">${typeof CLOUD !== 'undefined' && CLOUD.user ? 'Loading…' : 'Not signed in. Your progress is only on this device.'}</small></div>
      ${typeof CLOUD !== 'undefined' && CLOUD.user ? `<div class="dvbtns"><button class="btn ghost" data-dev="syncpush"${DEVSNAP ? ' disabled' : ''}>Save to account now</button><button class="btn ${devPullAsk ? 'danger' : 'ghost'}" data-dev="syncpull"${DEVSNAP ? ' disabled' : ''}>${devPullAsk ? 'Tap again to replace this device\'s progress' : 'Load from account'}</button></div>${DEVSNAP ? '<small class="dim">Turn Dev Mode off to save or load.</small>' : ''}` : ''}</section>
    ${dropCard()}
    <section class="dvcard real"><h3>Version<span class="dim">This device has ${MY_VER}</span></h3>
      <div class="dvbtns"><button class="btn ghost" data-dev="updcheck">Check for update</button><button class="btn ghost" data-dev="hardreload">Clear cache and reload</button></div>
      <small class="dim">Clear cache and reload saves first, then loads every file fresh. Use it when a device seems stuck on an old version.</small></section>
    <section class="dvcard real"><h3>Debug info<span class="dim">For bug reports</span></h3>
      <div class="dvbtns"><button class="btn ghost" data-dev="dbgcopy">Copy debug info</button></div>
      <small class="dim">Version, device, sign-in and sync state, save size and the Away log, ready to paste.</small></section>
    <section class="dvcard real"><h3>Your update backups<span class="dim">The 5 most recent · one is saved each time you update</span></h3>
      <div id="devBk" class="dvbk"><small class="dim">${typeof CLOUD !== 'undefined' && CLOUD.user ? 'Loading…' : 'Sign in to an account to see its backups'}</small></div></section>
    <section class="dvcard real"><h3>Away log<span class="dim">The last 10 times you left or came back on this device, newest first</span></h3>
      <div class="dvbk awlog">${(() => { let L = []; try { L = JSON.parse(localStorage.getItem('gw_awaylog') || '[]'); } catch (e) {} return L.length ? L.slice(-10).reverse().map(([t, m]) => `<div><b>${new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</b> ${m}</div>`).join('') : '<small class="dim">Nothing yet. Leave the game for a minute and come back.</small>'; })()}</div>
      <div class="dvbtns"><button class="btn ghost" data-dev="awcopy">Copy log</button></div></section>
    ${typeof CLOUD !== 'undefined' && CLOUD.admin ? `<section class="dvcard real"><h3>Player tools<span class="dim">Admins only · find a player by Rankings name or account ID to reset their weekly or monthly ranking, ban them, or restore a save</span></h3>
      <div class="dvrow"><input id="admWho" type="text" placeholder="Player name or ID" autocomplete="off" autocapitalize="off" spellcheck="false" value="${admWho.replace(/"/g, '&quot;')}"><button class="btn" data-dev="admfind">Find</button></div>
      <div id="admBk" class="dvbk">${admList}</div></section>` : ''}
  </div>`}`;
  if (devTab === 'account') { devBackups(); devSync(); }
}

/* Sync card: what's in your account and which device put it there */
async function devSync() {
  const el = $('devSync'); if (!el || typeof CLOUD === 'undefined' || !CLOUD.user || !fbDb) return;
  const ago = t => t ? `${dur(Math.max(0, (Date.now() - t) / 1000))} ago` : 'not yet';
  try {
    const d = (await fbDb.collection('saves').doc(CLOUD.user.uid).get()).data();
    if (!$('devSync')) return;
    const at = d?.updated?.toMillis?.() || d?.at || 0, from = !d ? '' : d.by === SID ? 'this device' : d.by ? 'another device' : 'an older version';
    el.innerHTML = `<div><b>Account</b> ${CLOUD.name ? `${CLOUD.name} · ` : ''}${d ? `saved ${ago(at)} from ${from} · ${d.ver || ''} · Total level ${fmt(d.total || 0)}` : 'nothing saved yet'}</div>
      <div><b>This device</b> last saved to the account ${ago(CLOUD.last)} · ${({ saved: 'up to date', pending: 'changes waiting to save', saving: 'saving…', error: 'last save failed' })[CLOUD.sync] || CLOUD.sync}${CLOUD.err ? ` (${CLOUD.err})` : ''}</div>`;
  } catch (e) { el.innerHTML = '<small class="dim">Couldn\'t reach your account</small>'; }
}
/* Save, then load every file fresh: drops the offline copy (service worker and its cache) */
async function devHardReload() {
  toast('Saving, then reloading…');
  try { save(); } catch (e) {}
  try { if (typeof CLOUD !== 'undefined' && CLOUD.user) { CLOUD.dirty = true; await Promise.race([cloudPush(), new Promise(r => setTimeout(r, 4000))]); } } catch (e) {}
  try { for (const r of (await navigator.serviceWorker?.getRegistrations()) || []) await r.unregister(); } catch (e) {}
  try { for (const k of await caches.keys()) await caches.delete(k); } catch (e) {}
  const u = new URL(location.href); u.searchParams.set('t', Date.now()); location.replace(u.toString());
}
/* Everything useful for a bug report in one block */
function debugInfo() {
  let L = [], size = 0; try { L = JSON.parse(localStorage.getItem('gw_awaylog') || '[]'); size = (localStorage.getItem(KEY) || '').length; } catch (e) {}
  const c = typeof CLOUD !== 'undefined' ? CLOUD : {}, t = x => x ? new Date(x).toLocaleString() : 'never';
  return [`IdleGlade ${GAME_VERSION}`, `Time: ${new Date().toLocaleString()}`,
    `Device: ${navigator.userAgent}`, `Scene: ${vs} ${$('scene').className} · ${[...$('scene').querySelectorAll('image')].filter(t => t.getAttribute('href')).map(t => `${t.getAttribute('href').split('/').pop().slice(0, 28)}=${t._artOk ? 'ok' : t._artBad ? 'failed' : 'waiting'}`).join(', ')}`, `Screen: ${innerWidth}x${innerHeight} @${devicePixelRatio}x · heights ${JSON.stringify(fitHeight.read || {})} · menu ${Math.round(document.querySelector('.tabs')?.getBoundingClientRect().height || 0)}px, bottom inset ${(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;bottom:0;height:env(safe-area-inset-bottom,0px)'; document.body.append(d); const h = d.offsetHeight; d.remove(); return h; })()}px · ${matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'installed app' : 'browser'} · text ${document.body.dataset.text}`,
    `Account: ${c.user ? `signed in${c.name ? ` as ${c.name}` : ''} (${c.user.uid.slice(0, 8)}…)${c.admin ? ' · admin' : ''}` : 'not signed in'} · this copy ${typeof SID !== 'undefined' ? SID : '?'}`,
    `Sync: ${c.sync || '?'} · last saved to account ${t(c.last)}${c.err ? ` · error: ${c.err}` : ''}${(() => { let d = c.nameDiag; try { d ||= localStorage.getItem('gw_namediag'); } catch (x) {} return d ? ` · name: ${d}` : ''; })()}${(() => { let d = c.rankDiag; try { d ||= localStorage.getItem('gw_rankdiag'); } catch (x) {} return d ? ` · rank save: ${d}` : ''; })()} · rankings ${c.rankErr ? `not saving (${c.rankErr})` : 'ok'} · weekly/monthly ${c.perErr ? `not saving (${c.perErr})` : 'ok'}`,
    `Save: ${(size / 1024).toFixed(1)} KB · last seen ${t(S.seen)} · doing ${S.on ? `${SKILL[S.act.skill]?.name} ${action()?.name}` : 'nothing'} · Dev Mode ${DEVSNAP ? 'on' : 'off'}`,
    '', 'Away log (newest first):', ...L.slice().reverse().map(([w, m]) => `${new Date(w).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} ${m}`)].join('\n');
}
/* Dev test of a full close and reopen: this device's copy is caught up first, then your account's copy is loaded and caught up, just like opening the app */
function devReopen(sec) {
  const t = Date.now() - sec * 1000, acct = JSON.parse(JSON.stringify(S)); acct.seen = t;
  S.seen = t; rep = null; booted = false;
  const x0 = totalXp(); offline(); booted = true; awayLog(`Dev test: reopened after ${dur(sec)} · this device's copy counted +${fmt(totalXp() - x0)} XP`);
  useCloud(mergeSave(acct), { updated: null }, true);
}

function devRefresh() { restart(); rScene(); rAll(); rDots(); save(); rDev(); }

$('dev').addEventListener('click', e => {
  if (e.target.id === 'dev') { closeDev(); return; }
  if (e.target.closest('[data-dev=awcopy]')) { const t = [...document.querySelectorAll('.awlog div')].map(d => d.innerText).join('\n'); navigator.clipboard?.writeText(`IdleGlade ${GAME_VERSION}\n${t}`).then(() => toast('Copied'), () => toast('Couldn\'t copy')); return; }
  const b = e.target.closest('[data-dev]'); if (!b || b === document.body) return;   // only the panel's controls (the page itself carries data-dev)
  const [a, v] = b.dataset.dev.split(':');
  if (a === 'close') { closeDev(); return; }
  if (a === 'tab') { devTab = v; devPullAsk = false; try { localStorage.setItem('gw_devtab', v); } catch (e) {} rDev(); $('devBody').scrollTop = 0; return; }
  if (a === 'story') { if (!ui3Mine()) return; S.set.ui3 = !S.set.ui3; if (DEVSNAP) { const d = JSON.parse(DEVSNAP); d.set.ui3 = S.set.ui3; DEVSNAP = JSON.stringify(d); } save(); setLook(); rAll(); rDev(); return; }   // looks only: works with Dev Mode off, and stays on after it
  if (a === 'mode') { DEVSNAP ? devModeOff() : devModeOn(); return; }
  if (a === 'drops') { if (dropBusy) return; dropBusy = true; rDev(); (async () => { try { dropGot = await fnCall('inbox', { op: 'drops' }); } catch (e) { toast(devErr(e)); } dropBusy = false; if (!$('dev').hidden) rDev(); })(); return; }
  if (a === 'admfind') { admWho = $('admWho').value; admFind(); return; }
  if (a === 'admreset') { const k = v, who = b.dataset.who; if (!admUid || !confirm(`Reset ${who}'s XP for this ${k} to 0 in the Rankings? Their game starts counting again from now.`)) return;
    (async () => { try { await adminResetGains(admUid, k); toast(`Reset ${who}'s ${k}`); } catch (e) { toast(e.code === 'permission-denied' ? 'Not allowed: update the Firebase rules' : 'Couldn\'t reset'); } admFind(); })(); return; }
  if (a === 'admban' || a === 'admunban') { const on = a === 'admban', who = b.dataset.who;
    if (!admUid || !confirm(on ? `Ban ${who}? They're removed from the Rankings, can't save to their account, and see a banned message when they sign in.` : `Unban ${who}?`)) return;
    (async () => { try { await adminBan(admUid, on, who); toast(on ? `Banned ${who}` : `Unbanned ${who}`); } catch (e) { toast(e.code === 'permission-denied' ? 'Not allowed: update the Firebase rules' : 'Couldn\'t change the ban'); } admFind(); })(); return; }
  if (a === 'admrestore') { const who = b.dataset.who; if (confirm(`Replace ${who}'s progress with their save from before ${b.dataset.ver}? Their game picks it up the next time it opens (or within a minute if it's open). This can't be undone.`)) adminRestore(admUid, v).then(() => { toast(`Restored ${who}'s save`); }).catch(e => toast('Restore failed: ' + (e.code || e.message))); return; }
  if (a === 'bkrestore') { if (confirm(`Replace your current progress with the save from before ${b.dataset.ver}? This can't be undone.`)) { closeDev(); restoreBackup(v); } return; }   // real: changes your account
  if (a === 'syncpush') { (async () => { CLOUD.dirty = true; await cloudPush(); toast(CLOUD.err ? 'Couldn\'t save to your account' : 'Saved to your account'); devSync(); })(); return; }
  if (a === 'syncpull') { if (!devPullAsk) { devPullAsk = true; rDev(); return; } devPullAsk = false; (async () => { try { const d = (await fbDb.collection('saves').doc(CLOUD.user.uid).get()).data(); if (!d) return toast('Nothing saved in your account yet'); closeDev(); useCloud(mergeSave(JSON.parse(d.save)), d); } catch (e) { toast('Couldn\'t load from your account'); } })(); return; }
  if (a === 'updcheck') { (async () => { try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }), latest = String((await r.json()).v || ''); if (latest && isNewer(latest)) { closeDev(); showUpdate(latest); } else toast(`You're on the latest version (${MY_VER})`); } catch (e) { toast('Couldn\'t check. Are you online?'); } })(); return; }
  if (a === 'hardreload') { devHardReload(); return; }
  if (a === 'dbgcopy') { navigator.clipboard?.writeText(debugInfo()).then(() => toast('Copied'), () => toast('Couldn\'t copy')); return; }
  if (!DEVSNAP) return;   // every tool needs Dev Mode, so your real progress can't be changed by accident
  if (a === 'speed') { devSpeed = +v; devPill(); devRefresh(); return; }
  if (a === 'xp') { devXp = +v; devPill(); rDev(); return; }
  if (a === 'dmg') { devDmg = +v; devPill(); rDev(); rAll(); return; }
  if (a === 'luck') { devLuck = +v; devPill(); rDev(); return; }
  if (a === 'regen') { devRegen = +v; devPill(); rDev(); rAll(); return; }
  if (a === 'god') { devGod = !devGod; if (devGod) S.hp = hpMax(); devPill(); rDev(); rAll(); rSegs(); return; }
  if (a === 'coins') { S.coins = +v ? S.coins + +v : 0; }
  if (a === 'setlvl' || a === 'lvlup') {
    const sk = $('devSk').value, L = a === 'lvlup' ? Math.min(MAX_LVL, lvl(sk).L + 1) : Math.max(1, Math.min(MAX_LVL, +$('devLv').value || 1));
    S.skills[sk].xp = xpTo(L); toast(`${SKILL[sk].name} is now level ${L}`);
  }
  if (a === 'give') { const id = $('devItem').value, n = Math.max(1, +$('devQty').value || 1); addItem(id, ITEMS[id].slot ? 1 : n, true); toast(`Gave ${ITEMS[id].name}`); }
  if (a === 'allgear') Object.keys(ITEMS).filter(id => ITEMS[id].slot).forEach(id => { if (!(S.inv[id] > 0)) addItem(id, 1, true); });
  if (a === 'allres') Object.keys(ITEMS).filter(id => ITEMS[id].type === 'resource').forEach(id => addItem(id, 100, true));
  if (a === 'skip') { closeDev(); liveAt = Date.now(); resumeAway(Date.now() - +v * 1000, 'Dev test'); return; }
  if (a === 'reopen') { closeDev(); devReopen(+v); return; }
  if (a === 'tip') S.tipDone = false;
  if (a === 'quests') { S.qstep = 0; S.qbase = {}; S.qSaid = ''; toast('Quests restarted'); }
  if (a === 'sklock') { if (S.skAll) delete S.skAll; else S.skAll = 1; toast(S.skAll ? 'Every skill unlocked' : 'Skills now unlock with the quests, like a new player'); }
  /* Homestead: reset takes away every building and locks it again (back to the start of its quest story if you'd finished it) */
  if (a.startsWith('h') && $('dvHb')) { devHb = $('dvHb').value; devHl = +$('dvHl').value || 0; }
  if (a === 'hset' || a === 'hall') { const L = Math.max(0, Math.min(H_MAX, +$('dvHl').value || 0)), ids = a === 'hall' ? BUILDINGS.filter(x => !x.soon).map(x => x.id) : [$('dvHb').value];
    ids.forEach(id => { S.home[id] = L; delete hJobs()[id]; }); save(); homeTab(); if (view === 'home') rHome(); rDev(); toast(`${ids.length > 1 ? 'Every building' : B(ids[0]).name} set to Level ${L}`); return; }
  if (a === 'hmats') { const bb = B($('dvHb').value), L0 = levelOf(bb.id); let n = 0;
    for (let L = L0 + 1; L <= Math.min(H_MAX, L0 + +v); L++) { const c = levelCost(bb, L); for (const [it, q] of Object.entries(c.cost)) S.inv[it] = (S.inv[it] || 0) + q; S.coins += c.coins; n++; }
    save(); rTop(); toast(n ? `Gave ${bb.name} materials and coins for ${n} level${n > 1 ? 's' : ''}` : 'Already at the top level'); return; }
  if (a === 'hcancelall') { S.hbuild = {}; save(); homeTab(); if (view === 'home') rHome(); rDev(); toast('All builds cleared (nothing refunded)'); return; }
  if (a === 'hplat') { S.plat = (S.plat || 0) + 500; save(); rTop(); toast('+500 Platinum'); return; }
  if (a === 'hfast') { devFastBuild = !devFastBuild; rDev(); toast(devFastBuild ? 'Builds now take 10 seconds' : 'Builds take their normal time'); return; }
  if (a === 'hbuilders') { S.builders = +v - 1; save(); rDev(); if (view === 'shop') rShop(); toast(`${v} builder${+v > 1 ? 's' : ''}`); return; }
  if (a === 'homereset') { S.home = {}; S.homeSeen = 0; S.hAreas = []; homeArea = 'center'; homeCam = null; const L = HOME_LINE(); if ((S.qstep || 0) > L.start) S.qstep = L.start; S.qbase = {}; homeTab(); toast('Homestead reset'); }
  if (a === 'homequest') { S.qstep = HOME_LINE().start; S.qbase = {}; homeTab(); toast(`Started ${HOME_LINE().name}`); }
  if (a === 'story') { const L = QUEST_LINES.find(x => x.id === v); S.qstep = L.start; S.qbase = {}; S.qSaid = ''; checkQuest(); npcSay(); toast(`Started ${L.name}`); }   // 0.1.92
  /* 0.1.113: try The Hunter's Trade before it's out. Only in Dev Mode (nothing is kept), since it isn't in anyone's real save yet */
  if (a === 'hunt' || a === 'huntgift') {
    if (!DEVSNAP) devModeOn(); huntLinks(true); S.skAll = 0; S.qbase = {}; S.qSaid = '';
    if (a === 'hunt') { S.qstep = HUNT_AT; for (const k of ['crafting', 'dexterity']) { S.skills[k] = { xp: 0 }; S.load[k] = {}; } for (const g in S.qGift || {}) if (/^ht/.test(g)) delete S.qGift[g];
      for (const c of CRAFT_ACTIONS) delete S.stats.targets[c.id]; delete S.stats.acts.dexterity; if (['crafting', 'dexterity'].includes(S.act.skill)) { S.on = false; S.act = { skill: 'logging', action: 'normal' }; } S.style = 'strength'; vs = S.act.skill;
      closeDev(); checkQuest(); restart(); rScene(); rAll(); go('quests'); npcSay(); toast('Dev Mode: playing The Hunter\'s Trade. Nothing you do now is kept'); }
    else { S.qstep = Math.max(S.qstep, HUNT_AT + TAN_QUESTS.length + HUNT_QUESTS.length + 1); S.hunter = 1; closeDev(); huntGift(); }
    return;
  }
  /* 0.1.113: the Bottomless Quiver, with the levels, a bow, ammo and materials for all of it. Dev Mode only: nothing is kept */
  if (a === 'sideq') {
    if (!DEVSNAP) devModeOn(); delete S.side; delete S.sideSaid; delete S.quiver; S.inv.hunter_quiver = 0; delete S.stats.targets.cr_quiver;
    for (const [k, L] of [['dexterity', 50], ['crafting', 50]]) { S.skills[k] ||= { xp: 0 }; S.skills[k].xp = Math.max(S.skills[k].xp, xpTo(L)); }
    for (const [id, n] of Object.entries({ fl_yew_bow: 1, fl_arrow_mith: 2000, bear_hide: 60, troll_tusk: 10, ectoplasm: 50, bar_moon: 10, gem_diamond: 1 })) S.inv[id] = Math.max(S.inv[id] || 0, n);
    S.plat = Math.max(S.plat || 0, 6000); (S.load.dexterity ||= {}).mainHand = 'fl_yew_bow'; delete S.load.dexterity.offHand;
    closeDev(); checkQuest(); rAll(); sideGo(); toast('Dev Mode: the Bottomless Quiver. Nothing you do now is kept'); return;
  }
  if (a === 'sidestep') { const q = SIDE_QUESTS[0], x = sideStep(q); if (!DEVSNAP) { toast('Tap Play Quiver quest first'); return; } if (!sideAt(q.id)) sideStart(q.id); else if (x) S.side[q.id].c = x.goal; closeDev(); checkQuest(); if (view === 'quests') rQuests(); save(); return; }
  if (a === 'storylock') { S.devStoryOpen = !S.devStoryOpen; toast(S.devStoryOpen ? 'Faith and Jewelcrafting open for testing' : 'Faith and Jewelcrafting now wait for their stories'); }
  if (a === 'hillsunlock') { const L = QUEST_LINES.find(x => x.id === 'home2'); S.qstep = Math.max(S.qstep || 0, L.start + L.quests.length); S.qbase = {}; homeTab(); toast('Rocky Hills unlocked'); }
  if (a === 'homeunlock') { const L = HOME_LINE(); S.qstep = L.start + L.quests.length; S.qbase = {}; homeTab(); toast('Homestead unlocked'); }
  /* Daily reward: pretend a day has passed (streak kept), or start over */
  if (a === 'dailynext') { const y = new Date(); y.setDate(y.getDate() - 1); S.daily = { ...S.daily, last: dayKey(y) }; closeDev(); go('shop'); dailyDot(); return; }
  if (a === 'event') { evDev = $('dvEv').value; closeDev(); go('events'); boostTick(); if (evNow()) { const x = evNow(); bigPop('New event', x.e.name, x.e.sum, x.e.fx.luck ? '<span class="si evall">✦</span>' : skillIcon(SKILLS.find(s => evPerk(x.e, s.id))), `Until ${evDay(x.to)}. Tap to see it.`, 'events'); } return; }   // 0.1.102
  if (a === 'dailyreset') { S.daily = {}; toast('Daily streak reset'); }
  if (a === 'flags') { S.newItems = {}; S.seenUp = {}; S.locked = {}; }
  /* Fill to the limit leaves out what you're gathering now, so its next drop shows the pop-up */
  if (a === 'fill') { const skip = [action().drop, ...(action().extra || []).map(e => e.id)], free = Object.keys(ITEMS).filter(id => ITEMS[id].type === 'resource' && !(S.inv[id] > 0) && !skip.includes(id)); free.slice(0, Math.max(0, bagCap() - bagUsed())).forEach(id => addItem(id, 1, true)); bagFullShown = false; toast(`Inventory filled: ${bagUsed()} / ${bagCap()}. Gather something new to see the pop-up`); }
  if (a === 'slots') { const n = Math.round((bagCap() - BAG_CAP) / SLOT_UP.add), k = +v === 0 ? 0 : Math.max(0, n + +v); S.bagCap = BAG_CAP + k * SLOT_UP.add; if (view === 'bag') rBag(); if (view === 'shop') rShop(); }
  if (a === 'rspop') { closeDev(); setTimeout(() => restoredPop(`The IdleGlade team restored your progress to how it was before ${GAME_VERSION.split(' ').pop()}.`), 250); return; }   // shows it only: nothing is restored
  if (a === 'fullpop') { closeDev(); bagFullShown = false; setTimeout(() => bagFull('feather'), 250); return; }   // shows it only
  if (a === 'rare') { closeDev(); const r = Object.keys(ITEMS).filter(id => ITEMS[id].drop || ITEMS[id].rarity === 'legendary'); setTimeout(() => rareFound(r[Math.floor(Math.random() * r.length)] || 'body_flannel'), 250); return; }   // shows it only: nothing is added
  if (a === 'hfinish') { const n = Object.keys(S.hbuild || {}).length; if (!n) { toast('Nothing is being built'); return; } for (const k in S.hbuild) S.hbuild[k].end = Date.now() - 1; finishBuilds(); toast(`Finished ${n} build${n > 1 ? 's' : ''}`); return; }
  if (a === 'ko') { if (!(S.on && isCombat(S.act.skill))) { toast('Start a fight first'); return; } closeDev(); knockedOut(action()); return; }
  if (a === 'celebrate') { closeDev(); celebrate(S.act.skill, lvl().L - 1, lvl().L); return; }
  devRefresh();
});
$('dev').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'admWho') { admWho = e.target.value; admFind(); } });
$('dev').addEventListener('change', e => {
  if (e.target.id === 'devSk') { devSk = e.target.value; $('devLv').value = lvl(devSk).L; }
  if (e.target.id === 'devItem') { devItem = e.target.value; $('devQty').value = ITEMS[devItem].slot ? 1 : 100; }
});
