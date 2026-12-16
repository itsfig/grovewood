/* =========================================================
   DEVELOPER PANEL (for testing; players won't find it)
   Open it by tapping the Grovewood title 5 times quickly and entering the developer code.
   ========================================================= */

let devSpeed = 1, devXp = 1, devTaps = [];

$('brand').addEventListener('click', () => {
  const now = Date.now();
  devTaps = devTaps.filter(t => now - t < 2000).concat(now);
  if (devTaps.length >= 5) { devTaps = []; S.set.dev ? openDev() : askDevCode(); }   // the Dev Menu needs the developer code the first time
});
/* Once unlocked, a DEV MENU button sits beside the title (it shows the current speed and XP boost) */
function devPill() {
  const on = !!S.set.dev, tags = [devSpeed > 1 && `×${devSpeed} speed`, devXp > 1 && `×${devXp} XP`].filter(Boolean);
  document.body.toggleAttribute('data-dev', on);
  $('devPill').textContent = 'DEV MENU' + (tags.length ? ' · ' + tags.join(' · ') : '');
}
$('devPill').addEventListener('click', openDev);

const devSkills = () => SKILLS.filter(s => s.actions);   // includes locked ones like Dexterity and Spirit, so their levels can be tested
let devSk = 'logging', devItem = Object.keys(ITEMS)[0];

function openDev() { rDev(); $('dev').hidden = false; }
function closeDev() { $('dev').hidden = true; }

function rDev() {
  const opt = (list, cur) => list.map(([v, t]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${t}</option>`).join('');
  $('devBody').innerHTML = `
  <div class="shead"><span class="ic devic">DEV</span><div><b>Developer panel</b><small>${GAME_VERSION} · Changes are saved like normal play.</small></div><button class="btn ghost" data-dev="close">Close</button></div>

  <h3>Game speed</h3>
  <div class="row2">${[1, 5, 20, 100].map(x => `<button class="btn${devSpeed === x ? '' : ' ghost'}" data-dev="speed:${x}">×${x}</button>`).join('')}</div>

  <h3>XP multiplier</h3>
  <div class="row2">${[1, 2, 5, 20, 100].map(x => `<button class="btn${devXp === x ? '' : ' ghost'}" data-dev="xp:${x}">×${x}</button>`).join('')}</div>

  <h3>Coins <span class="dim">(${fmt(S.coins)})</span></h3>
  <div class="row2">${[100, 1000, 10000, 100000].map(x => `<button class="btn ghost" data-dev="coins:${x}">+${fmt(x)}</button>`).join('')}<button class="btn ghost" data-dev="coins:0">Set 0</button></div>

  <h3>Skill level</h3>
  <div class="row2"><select id="devSk">${opt(devSkills().map(s => [s.id, `${s.name} (Lv ${lvl(s.id).L})${s.soon ? ' · locked' : ''}`]), devSk)}</select>
    <input id="devLv" type="number" min="1" max="${MAX_LVL}" value="${lvl(devSk).L}" aria-label="Level">
    <button class="btn" data-dev="setlvl">Set level</button><button class="btn ghost" data-dev="lvlup">+1 level</button></div>

  <h3>Give items</h3>
  <div class="row2"><select id="devItem">${opt(Object.keys(ITEMS).map(id => [id, ITEMS[id].name]), devItem)}</select>
    <input id="devQty" type="number" min="1" value="${ITEMS[devItem].slot ? 1 : 100}" aria-label="Amount">
    <button class="btn" data-dev="give">Give</button></div>
  <div class="row2"><button class="btn ghost" data-dev="allgear">Give all gear</button><button class="btn ghost" data-dev="allres">+100 of every resource</button></div>

  <h3>Time skip <span class="dim">(tests away progress)</span></h3>
  <div class="row2">${[['10 min', 600], ['1 hour', 3600], ['8 hours', 28800]].map(([t, s]) => `<button class="btn ghost" data-dev="skip:${s}">${t}</button>`).join('')}</div>

  <h3>Reset flags</h3>
  <div class="row2"><button class="btn ghost" data-dev="hide">Hide the DEV MENU button</button><button class="btn ghost" data-dev="tip">Show welcome tip again</button><button class="btn ghost" data-dev="flags">Clear New, seen and lock marks</button><button class="btn ghost" data-dev="celebrate">Test level-up</button><button class="btn ghost" data-dev="quests">Restart quests</button></div>`;
}

function devRefresh() { restart(); rScene(); rAll(); rDots(); save(); rDev(); }

$('dev').addEventListener('click', e => {
  if (e.target.id === 'dev') { closeDev(); return; }
  const b = e.target.closest('button[data-dev]'); if (!b) return;   // only the panel's buttons (the page itself carries data-dev once unlocked)
  const [a, v] = b.dataset.dev.split(':');
  if (a === 'close') { closeDev(); return; }
  if (a === 'speed') { devSpeed = +v; devPill(); devRefresh(); return; }
  if (a === 'xp') { devXp = +v; devPill(); rDev(); return; }
  if (a === 'hide') { S.set.dev = false; save(); devPill(); closeDev(); toast('Tap the title 5 times and enter the code to bring it back'); return; }
  if (a === 'coins') { S.coins = +v ? S.coins + +v : 0; }
  if (a === 'setlvl' || a === 'lvlup') {
    const sk = $('devSk').value, L = a === 'lvlup' ? Math.min(MAX_LVL, lvl(sk).L + 1) : Math.max(1, Math.min(MAX_LVL, +$('devLv').value || 1));
    S.skills[sk].xp = xpTo(L); toast(`${SKILL[sk].name} is now level ${L}`);
  }
  if (a === 'give') { const id = $('devItem').value, n = Math.max(1, +$('devQty').value || 1); addItem(id, ITEMS[id].slot ? 1 : n); toast(`Gave ${ITEMS[id].name}`); }
  if (a === 'allgear') Object.keys(ITEMS).filter(id => ITEMS[id].slot).forEach(id => { if (!(S.inv[id] > 0)) addItem(id, 1); });
  if (a === 'allres') Object.keys(ITEMS).filter(id => ITEMS[id].type === 'resource').forEach(id => addItem(id, 100));
  if (a === 'skip') { S.seen = Date.now() - +v * 1000; closeDev(); offline(); }
  if (a === 'tip') S.tipDone = false;
  if (a === 'quests') { S.qstep = 0; S.qbase = {}; toast('Quests restarted'); }
  if (a === 'flags') { S.newItems = {}; S.seenUp = {}; S.locked = {}; }
  if (a === 'celebrate') { closeDev(); celebrate(S.act.skill, lvl().L - 1, lvl().L); return; }
  devRefresh();
});
$('dev').addEventListener('change', e => {
  if (e.target.id === 'devSk') { devSk = e.target.value; $('devLv').value = lvl(devSk).L; }
  if (e.target.id === 'devItem') { devItem = e.target.value; $('devQty').value = ITEMS[devItem].slot ? 1 : 100; }
});
