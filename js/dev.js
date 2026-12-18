/* =========================================================
   DEVELOPER PANEL (for testing; players won't find it)
   Only for admin accounts (marked admin in Firebase): the DEV MENU button shows beside the title whenever one
   is signed in, on any device. Everyone else never sees it.
   ========================================================= */

let devSpeed = 1, devXp = 1, devAt = 0;
/* The DEV button beside the title: shows when Dev Mode is on, and any boosts */
function devPill() {
  const on = !!S.set.dev, tags = [devSpeed > 1 && `×${devSpeed}`, devXp > 1 && `×${devXp} XP`].filter(Boolean);
  document.body.toggleAttribute('data-dev', on);
  document.body.toggleAttribute('data-devmode', !!DEVSNAP);
  $('devPill').textContent = (DEVSNAP ? 'DEV MODE ON' : 'DEV MENU') + (tags.length ? ' · ' + tags.join(' · ') : '');
}
$('devPill').addEventListener('click', openDev);

const devSkills = () => SKILLS.filter(s => s.actions);   // includes locked ones like Dexterity and Spirit, so their levels can be tested
let devTab = 'tools';   // Dev Menu tab: test tools, or your account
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
  const real = mergeSave(JSON.parse(DEVSNAP));
  DEVSNAP = null; devSpeed = devXp = 1;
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
  try { const r = await adminFind(admWho); admUid = r.uid; const who = r.name || 'this player';
    admList = `<small class="dim">${r.name ? `${r.name} · ` : ''}ID ${r.uid}</small>` + (r.list.length ? r.list.map(x => bkRow(x, 'admrestore', who.replace(/"/g, ''))).join('') : '<small class="dim">No backups for this player yet. They get one each time they update.</small>');
  } catch (e) { admUid = ''; admList = `<small class="dim">${e.code === 'permission-denied' ? 'Not allowed: check the admin rules in Firebase' : e.message}</small>`; }
  if ($('admBk')) $('admBk').innerHTML = admList;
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

  <div class="dvgrid${on ? '' : ' dvlock'}"${on ? '' : ' inert'}>
    <section class="dvcard"><h3>Boosts</h3>
      <label>Game speed</label>${seg('speed', [1, 5, 20, 100], devSpeed)}
      <label>XP</label>${seg('xp', [1, 2, 5, 20, 100], devXp)}</section>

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

    <section class="dvcard"><h3>Time skip <span class="dim">tests away progress</span></h3>
      <div class="dvbtns">${[['10 min', 600], ['1 hour', 3600], ['8 hours', 28800]].map(([t, s]) => `<button class="btn ghost" data-dev="skip:${s}">${t}</button>`).join('')}</div></section>

    <section class="dvcard"><h3>Homestead <span class="dim">${homeOn() ? 'unlocked' : 'locked'}</span></h3>
      <div class="dvbtns"><button class="btn ghost" data-dev="homereset">Reset homestead</button><button class="btn ghost" data-dev="homequest">Start its quests</button><button class="btn ghost" data-dev="homeunlock">Unlock Clearing</button><button class="btn ghost" data-dev="hillsunlock">Unlock Rocky Hills</button></div></section>

    <section class="dvcard"><h3>Test and reset</h3>
      <div class="dvbtns"><button class="btn ghost" data-dev="celebrate">Level-up pop-up</button><button class="btn ghost" data-dev="rare">Rare drop pop-up</button><button class="btn ghost" data-dev="fullpop">Inventory full pop-up</button><button class="btn ghost" data-dev="rspop">Save restored pop-up</button><button class="btn ghost" data-dev="tip">Welcome tip</button><button class="btn ghost" data-dev="flags">Clear New marks</button><button class="btn ghost" data-dev="quests">Restart quests</button><button class="btn ghost" data-dev="dailynext">Daily: next day</button><button class="btn ghost" data-dev="dailyreset">Daily: reset streak</button></div></section>
  </div>

` : `
  <p class="dvnote">Real changes to your account. These work without Dev Mode, and turning Dev Mode off doesn't undo them.</p>
  <div class="dvgrid dvone">
    <section class="dvcard real"><h3>Your update backups<span class="dim">The 5 most recent · one is saved each time you update</span></h3>
      <div id="devBk" class="dvbk"><small class="dim">${typeof CLOUD !== 'undefined' && CLOUD.user ? 'Loading…' : 'Sign in to an account to see its backups'}</small></div></section>
    <section class="dvcard real"><h3>Away log<span class="dim">The last 10 times you left or came back on this device, newest first</span></h3>
      <div class="dvbk awlog">${(() => { let L = []; try { L = JSON.parse(localStorage.getItem('gw_awaylog') || '[]'); } catch (e) {} return L.length ? L.slice(-10).reverse().map(([t, m]) => `<div><b>${new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</b> ${m}</div>`).join('') : '<small class="dim">Nothing yet. Leave the game for a minute and come back.</small>'; })()}</div>
      <div class="dvbtns"><button class="btn ghost" data-dev="awcopy">Copy log</button></div></section>
    ${typeof CLOUD !== 'undefined' && CLOUD.admin ? `<section class="dvcard real"><h3>Restore a player's save<span class="dim">Admins only · find them by Rankings name or account ID</span></h3>
      <div class="dvrow"><input id="admWho" type="text" placeholder="Player name or ID" autocomplete="off" autocapitalize="off" spellcheck="false" value="${admWho.replace(/"/g, '&quot;')}"><button class="btn" data-dev="admfind">Find</button></div>
      <div id="admBk" class="dvbk">${admList}</div></section>` : ''}
  </div>`}`;
  if (devTab === 'account') devBackups();
}

function devRefresh() { restart(); rScene(); rAll(); rDots(); save(); rDev(); }

$('dev').addEventListener('click', e => {
  if (e.target.id === 'dev') { closeDev(); return; }
  if (e.target.closest('[data-dev=awcopy]')) { const t = [...document.querySelectorAll('.awlog div')].map(d => d.innerText).join('\n'); navigator.clipboard?.writeText(`Grovewood ${GAME_VERSION}\n${t}`).then(() => toast('Copied'), () => toast('Couldn\'t copy')); return; }
  const b = e.target.closest('[data-dev]'); if (!b || b === document.body) return;   // only the panel's controls (the page itself carries data-dev)
  const [a, v] = b.dataset.dev.split(':');
  if (a === 'close') { closeDev(); return; }
  if (a === 'tab') { devTab = v; rDev(); $('devBody').scrollTop = 0; return; }
  if (a === 'mode') { DEVSNAP ? devModeOff() : devModeOn(); return; }
  if (a === 'admfind') { admWho = $('admWho').value; admFind(); return; }
  if (a === 'admrestore') { const who = b.dataset.who; if (confirm(`Replace ${who}'s progress with their save from before ${b.dataset.ver}? Their game picks it up the next time it opens (or within a minute if it's open). This can't be undone.`)) adminRestore(admUid, v).then(() => { toast(`Restored ${who}'s save`); }).catch(e => toast('Restore failed: ' + (e.code || e.message))); return; }
  if (a === 'bkrestore') { if (confirm(`Replace your current progress with the save from before ${b.dataset.ver}? This can't be undone.`)) { closeDev(); restoreBackup(v); } return; }   // real: changes your account
  if (!DEVSNAP) return;   // every tool needs Dev Mode, so your real progress can't be changed by accident
  if (a === 'speed') { devSpeed = +v; devPill(); devRefresh(); return; }
  if (a === 'xp') { devXp = +v; devPill(); rDev(); return; }
  if (a === 'coins') { S.coins = +v ? S.coins + +v : 0; }
  if (a === 'setlvl' || a === 'lvlup') {
    const sk = $('devSk').value, L = a === 'lvlup' ? Math.min(MAX_LVL, lvl(sk).L + 1) : Math.max(1, Math.min(MAX_LVL, +$('devLv').value || 1));
    S.skills[sk].xp = xpTo(L); toast(`${SKILL[sk].name} is now level ${L}`);
  }
  if (a === 'give') { const id = $('devItem').value, n = Math.max(1, +$('devQty').value || 1); addItem(id, ITEMS[id].slot ? 1 : n, true); toast(`Gave ${ITEMS[id].name}`); }
  if (a === 'allgear') Object.keys(ITEMS).filter(id => ITEMS[id].slot).forEach(id => { if (!(S.inv[id] > 0)) addItem(id, 1, true); });
  if (a === 'allres') Object.keys(ITEMS).filter(id => ITEMS[id].type === 'resource').forEach(id => addItem(id, 100, true));
  if (a === 'skip') { S.seen = Date.now() - +v * 1000; closeDev(); offline(); }
  if (a === 'tip') S.tipDone = false;
  if (a === 'quests') { S.qstep = 0; S.qbase = {}; toast('Quests restarted'); }
  /* Homestead: reset takes away every building and locks it again (back to the start of its quest story if you'd finished it) */
  if (a === 'homereset') { S.home = {}; S.homeSeen = 0; S.hAreas = []; homeArea = 'center'; homeCam = null; const L = HOME_LINE(); if ((S.qstep || 0) > L.start) S.qstep = L.start; S.qbase = {}; homeTab(); toast('Homestead reset'); }
  if (a === 'homequest') { S.qstep = HOME_LINE().start; S.qbase = {}; homeTab(); toast(`Started ${HOME_LINE().name}`); }
  if (a === 'hillsunlock') { const L = QUEST_LINES.find(x => x.id === 'home2'); S.qstep = Math.max(S.qstep || 0, L.start + L.quests.length); S.qbase = {}; homeTab(); toast('Rocky Hills unlocked'); }
  if (a === 'homeunlock') { const L = HOME_LINE(); S.qstep = L.start + L.quests.length; S.qbase = {}; homeTab(); toast('Homestead unlocked'); }
  /* Daily reward: pretend a day has passed (streak kept), or start over */
  if (a === 'dailynext') { const y = new Date(); y.setDate(y.getDate() - 1); S.daily = { ...S.daily, last: dayKey(y) }; closeDev(); setTimeout(openDaily, 300); return; }
  if (a === 'dailyreset') { S.daily = {}; toast('Daily streak reset'); }
  if (a === 'flags') { S.newItems = {}; S.seenUp = {}; S.locked = {}; }
  /* Fill to the limit leaves out what you're gathering now, so its next drop shows the pop-up */
  if (a === 'fill') { const skip = [action().drop, ...(action().extra || []).map(e => e.id)], free = Object.keys(ITEMS).filter(id => ITEMS[id].type === 'resource' && !(S.inv[id] > 0) && !skip.includes(id)); free.slice(0, Math.max(0, bagCap() - bagUsed())).forEach(id => addItem(id, 1, true)); bagFullShown = false; toast(`Inventory filled: ${bagUsed()} / ${bagCap()}. Gather something new to see the pop-up`); }
  if (a === 'slots') { const n = Math.round((bagCap() - BAG_CAP) / SLOT_UP.add), k = +v === 0 ? 0 : Math.max(0, n + +v); S.bagCap = BAG_CAP + k * SLOT_UP.add; if (view === 'bag') rBag(); if (view === 'shop') rShop(); }
  if (a === 'rspop') { closeDev(); setTimeout(() => restoredPop(`The Grovewood team restored your progress to how it was before ${GAME_VERSION.split(' ').pop()}.`), 250); return; }   // shows it only: nothing is restored
  if (a === 'fullpop') { closeDev(); bagFullShown = false; setTimeout(() => bagFull('feather'), 250); return; }   // shows it only
  if (a === 'rare') { closeDev(); const r = Object.keys(ITEMS).filter(id => ITEMS[id].drop || ITEMS[id].rarity === 'legendary'); setTimeout(() => rareFound(r[Math.floor(Math.random() * r.length)] || 'body_flannel'), 250); return; }   // shows it only: nothing is added
  if (a === 'celebrate') { closeDev(); celebrate(S.act.skill, lvl().L - 1, lvl().L); return; }
  devRefresh();
});
$('dev').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'admWho') { admWho = e.target.value; admFind(); } });
$('dev').addEventListener('change', e => {
  if (e.target.id === 'devSk') { devSk = e.target.value; $('devLv').value = lvl(devSk).L; }
  if (e.target.id === 'devItem') { devItem = e.target.value; $('devQty').value = ITEMS[devItem].slot ? 1 : 100; }
});
