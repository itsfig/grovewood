/* ---------- Homestead ----------
   A clearing with five buildings. Each has 3 stages, built in order with materials you've gathered (plus coins).
   Skill buildings give +3% XP per stage to their skill; the Home lets your character keep working longer while you're away.
   S.home holds each building's stage (0 = empty plot). It opens when you finish the quest story "A Place to Call Home". */
const HOME_V = GAME_VERSION.split(' ').pop();   // added to the map pictures' addresses so an update never shows old cached ones
const HOME_XP = .03;   // per stage, for a skill building
const BUILDINGS = [
  { id: 'kitchen', name: 'Kitchen', skill: 'cooking', at: [528, 378], stages: [
    { name: 'Campfire', lvl: 5, coins: 100, cost: { log_normal: 60 } },
    { name: 'Cooking pot', lvl: 15, coins: 800, cost: { bar_bronze: 15, cooked_chicken: 20 } },
    { name: 'Kitchen', lvl: 30, coins: 4000, cost: { log_oak: 120, bar_iron: 20, cooked_beef: 40 } }] },
  { id: 'forge', name: 'Forge', skill: 'smithing', at: [378, 538], stages: [
    { name: 'Anvil', lvl: 5, coins: 150, cost: { bar_bronze: 10, log_normal: 40 } },
    { name: 'Forge', lvl: 20, coins: 1200, cost: { bar_iron: 20, coal: 40 } },
    { name: 'Smithy', lvl: 35, coins: 6000, cost: { bar_steel: 30, log_oak: 150 } }] },
  { id: 'home', name: 'Home', home: true, at: [360, 392], stages: [
    { name: 'Tent' },   // you start with it
    { name: 'Log cabin', lvl: 40, coins: 1000, cost: { log_normal: 150, log_oak: 50 } },
    { name: 'Cottage', lvl: 100, coins: 8000, cost: { log_oak: 200, log_willow: 100, bar_iron: 20 } }] },
  { id: 'woodshed', name: 'Woodshed', skill: 'logging', at: [356, 112], stages: [
    { name: 'Log pile', lvl: 5, coins: 100, cost: { log_normal: 50 } },
    { name: 'Woodshed', lvl: 20, coins: 1000, cost: { log_oak: 100, bar_bronze: 10 } },
    { name: 'Lumber shed', lvl: 35, coins: 5000, cost: { log_willow: 150, bar_iron: 25 } }] },
  { id: 'mine', name: 'Mine', skill: 'mining', at: [452, 82], stages: [
    { name: 'Rock pile', lvl: 5, coins: 100, cost: { ore_copper: 40, ore_tin: 40 } },
    { name: 'Mine cart', lvl: 20, coins: 1000, cost: { log_oak: 60, bar_bronze: 20 } },
    { name: 'Mine entrance', lvl: 35, coins: 5000, cost: { log_willow: 100, bar_iron: 40, coal: 50 } }] },
  { id: 'fishing', name: 'Fishing hut', soon: 'Fishing', soonText: 'Riverside', at: [744, 372], stages: [{ name: 'Fishing hut' }] },   // comes with the Fishing skill
];
const B = id => BUILDINGS.find(b => b.id === id);
const HOME_LINE = () => QUEST_LINES.find(L => L.id === 'home1');
/* Each area of the map opens with its own quest story; the Clearing (the middle) opens the whole Homestead */
const areaOpen = k => !!AREAS[k]?.quest && lineDone(AREAS[k].quest);
const homeOn = () => areaOpen('center');   // the Dev Menu can reset or unlock it
const areaAt = (x, y) => ({ '0,0': 'nw', '1,0': 'north', '2,0': 'ne', '0,1': 'west', '1,1': 'center', '2,1': 'east', '0,2': 'sw', '1,2': 'south', '2,2': 'se' })[`${Math.floor(x / 300)},${Math.floor(y / 300)}`];
const bOpen = b => areaOpen(areaAt(...b.at));   // a building can only be built once its area is open
const homeBuilt = () => BUILDINGS.reduce((t, b) => t + (b.soon ? 0 : stageOf(b.id) - (b.home ? 1 : 0)), 0);   // everything you've built or upgraded
const stageOf = id => B(id).soon ? 0 : (S.home ||= {})[id] ?? (B(id).home ? 1 : 0);
let homeBuild = null;   // { id, from }: a building going up right now (the old stage shows while your character hammers)
const shownStage = id => homeBuild?.id === id ? homeBuild.from : stageOf(id);
/* Bonuses, used by the rest of the game */
const homeXp = sk => { const b = BUILDINGS.find(x => x.skill === sk); return b ? stageOf(b.id) * HOME_XP : 0; };
const awayHours = () => 8 + (stageOf('home') - 1) * 2;   // Tent 8h, Log cabin 10h, Cottage 12h
/* The level a stage needs: skill buildings use their skill's level, the Home your Total level */
const reqLvl = b => b.skill ? lvl(b.skill).L : totalLvl();
const reqName = b => b.skill ? SKILL[b.skill].name : 'Total level';
const bonusText = (b, st) => b.home ? `${8 + (st - 1) * 2}h AFK time while you're away` : `+${Math.round(st * HOME_XP * 100)}% ${SKILL[b.skill].name} XP`;
function canBuild(b) {
  if (b.soon) return { soon: true };
  if (!bOpen(b)) return { locked: true };
  const st = stageOf(b.id), next = b.stages[st]; if (!next) return { done: true };
  const lvOk = reqLvl(b) >= next.lvl, coinOk = S.coins >= (next.coins || 0), matOk = Object.entries(next.cost || {}).every(([id, q]) => (S.inv[id] || 0) >= q);
  return { next, lvOk, coinOk, matOk, ok: lvOk && coinOk && matOk };
}

/* ---------- the map: a top-down village, one area on screen at a time ----------
   The land is a 3 x 3 grid of 300 x 300 areas; the Clearing is the middle one. Arrows slide the view to the next area.
   */
const AREAS = {
  center: { name: 'The Clearing', at: [300, 300], quest: 'home1' },
  north:  { name: 'Rocky Hills',  at: [300, 0], quest: 'home2' },
  east:   { name: 'Riverside',    at: [600, 300] },   // opens with Fishing
  west:   { name: 'Old Woods',    at: [0, 300] },
  south:  { name: 'Farmlands',    at: [300, 600] },
};
const lockNote = k => { const q = AREAS[k]?.quest && QUEST_LINES.find(L => L.id === AREAS[k].quest); return q ? `Finish “${q.name}”` : 'Explore in a future update'; };
const AREA_NEXT = { center: { n: 'north', e: 'east', w: 'west', s: 'south' }, north: { s: 'center' }, east: { w: 'center' }, west: { e: 'center' }, south: { n: 'center' } };
let homeArea = 'center', homeJust = '', homeAnim = 0;
const BS = 104;   // a building picture's size on the map (the pictures are 512 x 512, standing on a line 455 down)
function buildingArt(b, st) {
  if (b.soon) return `<rect x="-26" y="-22" width="52" height="30" rx="4" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.5" stroke-dasharray="4 3"/><text y="-3" text-anchor="middle" class="hsoon">Soon</text>`;
  if (!st) return `<rect x="-24" y="-24" width="48" height="30" rx="4" fill="#d9b47a" fill-opacity=".45" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-dasharray="4 3"/><path d="M0 -15v12M-6 -9h12" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`;
  return `<image href="art/home/b/${b.id}-${st}.webp?v=${HOME_V}" x="${-BS / 2}" y="${12 - BS * 455 / 512}" width="${BS}" height="${BS}"/>`;
}
/* A wooden sign with the name; a gold ▲ UPGRADE (or ▲ BUILD) tag above it when you can do that now */
function plaque(b) {
  const st = shownStage(b.id), label = b.soon ? b.name : st ? b.stages[st - 1].name : b.name, w = label.length * 5.6 + 16, c = homeBuild?.id === b.id ? {} : canBuild(b);
  return `<g transform="translate(0 14)"><rect x="${-w / 2}" y="0" width="${w}" height="15" rx="4" fill="#5a3418" stroke="#2a1608" stroke-width="1.4"/><rect x="${-w / 2 + 1.5}" y="1.5" width="${w - 3}" height="12" rx="3" fill="none" stroke="#a06a34" stroke-width=".8"/>
    <text y="10.6" text-anchor="middle" class="hpl">${label}</text>${c.ok ? `<g class="hup"><rect x="-21" y="-10.5" width="42" height="9" rx="3" fill="#f0b23a" stroke="#5a3418" stroke-width=".9"/><text y="-4" text-anchor="middle">▲ ${st ? 'UPGRADE' : 'BUILD'}</text></g>` : ''}</g>`;
}
/* Scenery: buildings that are just there to make the village feel lived in (not tappable).
   The Farmhouse and the Blacksmith wait under the fog in the Farmlands and the Old Woods. [x, y] is where the bottom middle stands. */
const DECOR = [
  { id: 'chapel', at: [524, 576], w: 64 },
  { id: 'cottage', at: [538, 266], w: 72, flip: true },
  { id: 'tavern', at: [692, 572], w: 88 },
  { id: 'farmhouse', at: [372, 770], w: 104 },
  { id: 'blacksmith', at: [150, 540], w: 92 },
];
const DECOR_H = { cottage: 687, blacksmith: 528, tavern: 560, farmhouse: 471, chapel: 787 };   // picture heights (all 640 wide)
/* Trees from the Logging screen (they sway a little) and ore rocks from the Mining screen around the mine */
const MAP_TREES = [['normal', 392, 248, 34], ['oak', 568, 340, 40], ['normal', 640, 348, 32], ['willow', 664, 424, 36], ['oak', 316, 286, 36]];
const MAP_TREE_AR = { normal: 640 / 579, oak: 640 / 716, willow: 640 / 642 };
const MAP_ROCKS = [['copper', 520, 104, 30], ['tin', 544, 72, 26], ['coal', 384, 40, 26]];
const MAP_ROCK_AR = { copper: 316 / 420, tin: 325 / 420, coal: 381 / 420 };
const lifeSVG = () => MAP_TREES.map(([k, x, y, w], i) => { const h = w * MAP_TREE_AR[k];
    return `<image href="art/logging/tree-${k}.webp" x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" class="htree" style="animation-delay:${-i * 1.3}s"/>`; }).join('')
  + MAP_ROCKS.map(([k, x, y, w]) => { const h = w * MAP_ROCK_AR[k]; return `<image href="art/mining/rock-${k}.webp" x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" class="hdeco"/>`; }).join('');
const decorSVG = () => DECOR.map(d => { const h = d.w * DECOR_H[d.id] / 640;
  const img = `<image href="art/home/deco/${d.id}.webp?v=${HOME_V}" x="${d.at[0] - d.w / 2}" y="${d.at[1] - h}" width="${d.w}" height="${h}" class="hdeco"/>`;
  return d.flip ? `<g transform="translate(${2 * d.at[0]} 0) scale(-1 1)">${img}</g>` : img; }).join('');
/* The ground for every area: grass, paths, river, hills, trees */
function landSVG() {
  const g = [];
  /* Your painted land: a 3 x 3 grid of areas */
  [['nw', 0, 0], ['north', 300, 0], ['ne', 600, 0], ['west', 0, 300], ['center', 300, 300], ['east', 600, 300], ['sw', 0, 600], ['south', 300, 600], ['se', 600, 600]]
    .forEach(([k, x, y]) => g.push(`<image href="art/home/tile-${k}.webp?v=${HOME_V}" x="${x}" y="${y}" width="301" height="301" preserveAspectRatio="none"/>`));
  g.push(lifeSVG(), decorSVG());
  /* Fog of war over the areas you haven't opened yet: two cloud layers drifting slowly past each other */
  /* Fog over every area that isn't open yet: one soft cloud per area, spilling a little over its edges. An area that just opened has its fog lift away */
  ['nw', 'north', 'ne', 'west', 'center', 'east', 'sw', 'south', 'se'].forEach((k, i) => {
    if (areaOpen(k) && !homeLift.includes(k)) return;
    const x = (i % 3) * 300 - 45, y = Math.floor(i / 3) * 300 - 45, flip = i % 2 ? ` transform="translate(${2 * x + 390} 0) scale(-1 1)"` : '';
    g.push(`<g${flip}><image href="art/home/fog-tile.webp?v=${HOME_V}" x="${x}" y="${y}" width="390" height="390" class="hfogt${homeLift.includes(k) ? ' lift' : ''}" style="animation-delay:${-i * 4}s"/></g>`);
  });
  ['north', 'east', 'west', 'south'].filter(k => !areaOpen(k) && homeOn()).forEach(k => { const [x, y] = AREAS[k].at;
    g.push(`<text x="${x + 150}" y="${y + 150}" text-anchor="middle" class="hfog">${AREAS[k].name}</text><text x="${x + 150}" y="${y + 167}" text-anchor="middle" class="hfog sm">${lockNote(k)}</text>`); });
  return g.join('');
}
function homeScene() {
  const blds = BUILDINGS.filter(bOpen).map(b => `<g transform="translate(${b.at[0]} ${b.at[1]})" class="hb${homeJust === b.id ? ' just' : ''}" data-hb="${b.id}" role="button" tabindex="0" aria-label="${b.name}">
    <rect x="-40" y="-66" width="80" height="96" fill="transparent"/>${buildingArt(b, shownStage(b.id))}${homeBuild?.id === b.id ? builderSVG() : ''}${plaque(b)}</g>`).join('');
  const [x, y] = AREAS[homeArea].at;
  return `<svg viewBox="${x} ${y} 300 300" class="homesvg" id="homeSvg" aria-label="Your homestead: ${AREAS[homeArea].name}">${landSVG()}${blds}</svg>`;
}
/* Arrows to the next areas, named; locked ones are greyed out */
function homeArrows() {
  const nx = AREA_NEXT[homeArea] || {}, dirs = [['n', '▲', 'top'], ['e', '▶', 'right'], ['s', '▼', 'bottom'], ['w', '◀', 'left']];
  return dirs.filter(([d]) => nx[d]).map(([d, ch, pos]) => { const a = AREAS[nx[d]]; return `<button class="harrow ${pos}${areaOpen(nx[d]) ? '' : ' locked'}" data-go-area="${nx[d]}" aria-label="Go to ${a.name}">${pos === 'left' || pos === 'top' ? `<i>${ch}</i>` : ''}<span>${areaOpen(nx[d]) ? a.name : a.quest ? 'Locked' : 'Coming soon'}</span>${pos === 'right' || pos === 'bottom' ? `<i>${ch}</i>` : ''}</button>`; }).join('');
}
/* The part of the land on screen: the whole area, widened (or made taller) to match the map's shape */
let homeCam = null;
function homeFit() {
  const sc = document.querySelector('.homescene'); if (!sc || $('p-home').hidden) return;
  const tabs = document.querySelector('.tabs'), tr = tabs?.getBoundingClientRect(), bottomBar = tr && tr.top > innerHeight / 2 ? innerHeight - tr.top : 0;
  const top = sc.getBoundingClientRect().top + (document.scrollingElement.scrollTop || 0) + ($('main').scrollTop || 0);
  const avail = Math.max(320, innerHeight - top - bottomBar), w = sc.clientWidth;
  const fill = avail <= w * 1.9;   // fill the space down to the menu, unless that would make the map very tall and narrow
  sc.style.height = (fill ? avail : w) + 'px';
  if (fill) {   // trim any leftover space under the map so the page can't scroll past it
    const m = $('main'), se = document.scrollingElement;
    const over = Math.max(m.scrollHeight - m.clientHeight, se.scrollHeight - innerHeight, 0);
    if (over > 0) sc.style.height = Math.max(320, avail - over) + 'px';
  }
}
function homeVB(x, y) {
  const svg = $('homeSvg'); if (!svg) return;
  const w = svg.clientWidth || 1, h = svg.clientHeight || 1, ar = w / h;
  const vw = ar >= 1 ? 300 * ar : 300, vh = ar >= 1 ? 300 : 300 / ar;
  homeCam = [x, y];
  const cl = (v, size) => size >= 900 ? (900 - size) / 2 : Math.max(0, Math.min(900 - size, v));   // never show past the edge of the land
  svg.setAttribute('viewBox', `${cl(x + 150 - vw / 2, vw)} ${cl(y + 150 - vh / 2, vh)} ${vw} ${vh}`);
}
new ResizeObserver(() => { homeFit(); homeCam && homeVB(...homeCam); }).observe(document.documentElement);
/* Slide the view to another area */
function goArea(k) {
  if (!areaOpen(k)) { const q = AREAS[k].quest && QUEST_LINES.find(L => L.id === AREAS[k].quest); toast(q ? `${AREAS[k].name}: finish the quest story “${q.name}”` : `${AREAS[k].name} opens in a future update`); return; }
  const svg = $('homeSvg'); if (!svg) return;
  const [x0, y0] = homeCam || AREAS[homeArea].at, [x1, y1] = AREAS[k].at, t0 = performance.now(), D = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 450;
  homeArea = k; $('homeArea').textContent = AREAS[k].name; $('homeArrows').innerHTML = homeArrows();
  cancelAnimationFrame(homeAnim);   // a quick second tap takes over from wherever the map is
  const step = now => { const p = Math.min(1, (now - t0) / D), e = p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
    homeVB(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); if (p < 1) homeAnim = requestAnimationFrame(step); };
  homeAnim = requestAnimationFrame(step);
}

/* ---------- top summary: every bonus you're getting ---------- */
function homeSummary() {
  const house = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M12 3l9 8h-2.5v9h-5v-6h-3v6h-5v-9H3z"/></svg>`;
  const chips = [`<span class="hbuff" title="Your character keeps working up to ${awayHours()}h while you're away">${house}<b>${awayHours()}h</b></span>`,
    ...BUILDINGS.filter(b => b.skill && stageOf(b.id)).map(b => `<span class="hbuff" title="+${Math.round(stageOf(b.id) * HOME_XP * 100)}% ${SKILL[b.skill].name} XP">${skillIcon(SKILL[b.skill])}<b>+${Math.round(stageOf(b.id) * HOME_XP * 100)}%</b></span>`)];
  return `<div class="hbuffs">${chips.join('')}</div>`;
}

/* ---------- a building's pop-up: arrows step through every tier; the next one can be built ---------- */
const costChips = x => Object.entries(x.cost || {}).map(([it, q]) => { const short = (S.inv[it] || 0) < q;
    return `<${short ? 'button' : 'span'} class="ing${short ? ' short' : ''}" title="${ITEMS[it].name}"${short ? ` data-getmore="${it}"` : ''}>${itemIcon(it)}<b>${fmt(S.inv[it] || 0)}</b><small>/ ${fmt(q)}</small>${short ? '<i>›</i>' : ''}</${short ? 'button' : 'span'}>`; }).join('')
  + (x.coins ? (S.coins >= x.coins ? `<span class="ing">${COIN}<b>${fmt(x.coins)}</b></span>` : `<button class="ing short" data-getmore="coins">${COIN}<b>${fmt(x.coins)}</b><i>›</i></button>`) : '');
function openBuilding(id, sel) {
  const b = B(id), st = stageOf(id), c = canBuild(b), max = b.stages.length;
  const icon = b.skill ? skillIcon(SKILL[b.skill]) : `<span class="si hicon"><svg viewBox="-31 -44 62 58">${buildingArt(b, Math.max(1, st))}</svg></span>`;   // the Home: a picture of your own home
  const what = b.home ? 'Boosts how long you work while away' : b.skill ? `Boosts ${SKILL[b.skill].name} XP` : '';
  /* The bonus as a short headline: "+6%" or "10h", with what it's for underneath */
  const big = n => b.home ? `${8 + (n - 1) * 2}h` : `+${Math.round(n * HOME_XP * 100)}%`;
  const bigFor = b.home ? 'AFK time while you\'re away' : b.skill ? `${SKILL[b.skill].name} XP` : '';
  let body;
  if (b.soon) body = `<svg viewBox="-56 -82 112 100" class="hpop-art">${buildingArt(b, 0)}</svg><p class="note" style="margin:6px 0 14px">${b.name} comes with ${b.soonText || `the ${b.soon} skill`} in a future update.</p>`;
  else {
    const t = sel ?? Math.min(max, st + 1), x = b.stages[t - 1];   
    homeSel = t;   // opens on the next tier to build (or the last one when it's all built)
    /* Where you are: today's tier and bonus */
    const now = `<div class="hnow2"><div><small>Current</small><b>${st ? `Tier ${st} · ${b.stages[st - 1].name}` : 'Not built yet'}</b></div><div class="hnowb${st ? '' : ' none'}"><b>${st ? big(st) : '—'}</b><small>${st ? bigFor : 'No bonus yet'}</small></div></div>`;
    /* Every tier as a step: built, next, or locked. Tap one to look at it */
    const track = `<div class="htrack">${b.stages.map((y, k) => { const n = k + 1, state = n <= st ? 'done' : n === st + 1 ? 'next' : 'later';
      return `${k ? '<i class="hline' + (n <= st ? ' on' : '') + '"></i>' : ''}<button class="hstep ${state}${n === t ? ' sel' : ''}" data-htier="${id}:${n}" aria-label="Tier ${n}: ${y.name}"><span>${n <= st ? '✓' : n}</span><small>${state === 'done' ? 'Built' : state === 'next' ? 'Next' : `Tier ${n}`}</small></button>`; }).join('')}</div>`;
    const side = (n, dir) => n < 1 || n > max ? `<span class="harr off"></span>` : `<button class="harr" data-htier="${id}:${n}" aria-label="Tier ${n}: ${b.stages[n - 1].name}"><i>${dir < 0 ? '‹' : '›'}</i><small>Tier ${n}</small></button>`;
    /* What a tier needs, one line each, with a way to get more of anything you're short of */
    const need = y => {
      const rows = Object.entries(y.cost || {}).map(([it, q]) => { const have = S.inv[it] || 0, ok = have >= q;
        return `<div class="hneed${ok ? ' ok' : ''}"><span class="hni">${itemIcon(it)}</span><span class="hnn">${plural(it, 2)}</span><span class="hnq"><b>${fmt(have)}</b> / ${fmt(q)}</span>${ok ? '<span class="hnok">✓</span>' : `<button class="hnget" data-getmore="${it}">Get more</button>`}</div>`; });
      if (y.coins) { const ok = S.coins >= y.coins; rows.push(`<div class="hneed${ok ? ' ok' : ''}"><span class="hni">${COIN}</span><span class="hnn">Coins</span><span class="hnq"><b>${fmt(S.coins)}</b> / ${fmt(y.coins)}</span>${ok ? '<span class="hnok">✓</span>' : '<button class="hnget" data-getmore="coins">Get more</button>'}</div>`); }
      const L = reqLvl(b), lok = L >= y.lvl;
      rows.push(`<div class="hneed${lok ? ' ok' : ''}"><span class="hni">${b.skill ? skillIcon(SKILL[b.skill]) : TROPHY}</span><span class="hnn">${b.skill ? `${SKILL[b.skill].name} level` : 'Total level'}</span><span class="hnq"><b>${L}</b> / ${y.lvl}</span>${lok ? '<span class="hnok">✓</span>' : b.skill ? `<button class="hnget" data-gothere="skill:${b.skill}">Train</button>` : '<button class="hnget" data-hlvl="1">How</button>'}</div>`);
      return `<div class="hneeds">${rows.join('')}</div>`;
    };
    const missing = y => Object.entries(y.cost || {}).filter(([it, q]) => (S.inv[it] || 0) < q).length + (S.coins < (y.coins || 0) ? 1 : 0) + (reqLvl(b) < y.lvl ? 1 : 0);
    const detailOf = n => { const y = b.stages[n - 1];
      const head = `<div class="hthead"><b>Tier ${n} · ${y.name}</b>${n <= st ? '<span class="htag ok">✓ Built</span>' : n === st + 1 ? '<span class="htag next">Next upgrade</span>' : '<span class="htag lock">🔒 Later</span>'}</div>`;
      const gain = `<div class="hgain"><small>Bonus</small><span>${n > st && st ? `<s>${big(st)}</s><i>→</i>` : ''}<b>${big(n)}</b></span><small>${bigFor}</small></div>`;
      if (n <= st) return head + gain + `<p class="note" style="margin:0">${n === st ? 'This is the tier you have now.' : 'Already built: you\'re past this tier.'}</p>`;
      const m = missing(y);
      return head + gain + `<b class="hneedh">To ${st ? 'upgrade' : 'build'}, you need</b>` + need(y)
        + (n === st + 1 ? `<button class="btn wide${c.ok ? '' : ' ghost'}" data-build="${id}"${c.ok ? '' : ' disabled'}>${c.ok ? (st ? `Upgrade to Tier ${n}: ${y.name}` : `Build the ${y.name}`) : c.locked ? `${AREAS[areaAt(...b.at)].name} is locked: ${lockNote(areaAt(...b.at))}` : `${m} thing${m > 1 ? 's' : ''} still needed`}</button>`
          : `<small class="hreq dim">Build Tier ${n - 1} (${b.stages[n - 2].name}) first</small>`); };
    /* every tier's box is drawn in the same spot (only the one on show is visible), so the pop-up never changes height */
    const boxes = b.stages.map((_, k) => `<div class="hnextbox${k + 1 === t ? '' : ' ghostbox'}"${k + 1 === t ? '' : ' aria-hidden="true"'}>${detailOf(k + 1)}</div>`).join('');
    body = track + `<div class="hstage">${side(t - 1, -1)}<svg viewBox="-56 -82 112 100" class="hpop-art${t > st ? ' ahead' : ''}">${buildingArt(b, t)}</svg>${side(t + 1, 1)}</div>
      <div class="hboxes">${boxes}</div>`;
  }
  $('sheetBody').innerHTML = `<div class="shead">${icon}<div><b>${b.name}</b>${b.soon ? '<small>Coming soon</small>' : ''}</div><button class="btn ghost" data-close="1">Close</button></div>
    <div class="hpop">${body}</div>`;
  $('sheet').hidden = false; homeOpen = id;
}
/* Tapping a material you're short of takes you to where you get it (and starts it if you can) */
function getMore(id) {
  closeSheet();
  if (typeof shopEntry === 'function' && shopEntry(id)) { go('shop'); return; }   // bait and other supplies: bought in the Shop
  if (id === 'coins') { go('bag'); toast('Sell items in your Inventory for coins'); return; }
  const src = sourceOf(id); if (!src) { toast(`You can't get ${ITEMS[id].name} yet`); return; }
  openSkill(src.sk);
  if (lvl(src.sk).L < src.a.lvl) { toast(`${ITEMS[id].name}: needs ${SKILL[src.sk].name} level ${src.a.lvl}`); return; }
  if (src.a.inputs && canMake(src.a) < 1) outPop(src.a);   // short of what it's made from too: say where to get that
  else startAction(src.sk, src.a.id);
}
let homeOpen = '', homeSel;

/* ---------- the panel ---------- */
let homeLift = [];   // areas whose fog is lifting right now (just opened)
function rHome() {
  const el = $('p-home'); if (!el) return;
  if (!homeOn()) {   // locked: the whole land under fog, with what to do on top
    homeArea = 'center'; homeLift = [];
    el.innerHTML = `<div class="hbar"><b class="hbarea" id="homeArea">Homestead</b><span class="hbuff">🔒 Locked</span></div><div class="homescene hlocked">${homeScene()}${homeLockedHTML()}</div>`;
    homeFit(); homeVB(...AREAS.center.at); return;
  }
  /* Areas opened since you last looked: their fog lifts, and the map starts there */
  const seen = S.hAreas || (S.homeSeen ? ['center'] : []), fresh = Object.keys(AREAS).filter(k => areaOpen(k) && !seen.includes(k));
  if (fresh.length) { S.hAreas = [...seen, ...fresh]; save(); homeLift = fresh; homeArea = fresh[fresh.length - 1]; homeCam = null; S.homeSeen = 1; }
  const reveal = fresh.length ? (fresh.includes('center') ? ['Your land is ready', 'Welcome to your Homestead'] : ['New land unlocked', AREAS[homeArea].name]) : null;
  el.innerHTML = `<div class="hbar"><b class="hbarea" id="homeArea">${AREAS[homeArea].name}</b>${homeSummary()}<button class="hhelp" data-htut="0" aria-label="How the Homestead works">?</button></div><div class="homescene">${homeScene()}<div id="homeArrows">${homeArrows()}</div>${reveal ? `<div class="hreveal"><p><small>${reveal[0]}</small><b>${reveal[1]}</b></p></div>` : ''}</div>`;
  homeJust = ''; homeFit(); homeVB(...AREAS[homeArea].at);
  if (homeTutAt !== null) homeTut(homeTutAt);
  if (!S.homeTut && homeTutAt === null && !homeTutSoon) { homeTutSoon = 1; setTimeout(() => { homeTutSoon = 0; if (view === 'home' && !S.homeTut) homeTut(0); }, fresh.includes('center') ? 2600 : 300); }   // first visit: how it works (until you finish it)
  if (fresh.length) { const lifted = homeLift; setTimeout(() => { if (homeLift === lifted) homeLift = []; }, 3500); }   // once it has lifted, later redraws leave the fog off
}
/* Before it's open: what to do to unlock it, over the fogged map */
function homeLockedHTML() {
  const L = HOME_LINE(), qs = S.qstep || 0, q = curQuest(), inLine = qs >= L.start;
  const k = inLine ? qs - L.start : 0, p = q ? Math.min(q.goal, qProg(q)) : 0;
  const cur = q ? `<button class="qbar" data-qgo="${q.go}"><span class="qlbl">${inLine ? `Step ${k + 1} of ${L.quests.length}` : 'Current quest'}</span><b>${q.name}</b><small>${q.desc}${q.goal > 1 ? ` (${fmt(p)} / ${fmt(q.goal)})` : ''}</small><span class="qprog"><i style="width:${p / q.goal * 100}%"></i></span><span class="qgo">Go ›</span></button>` : '';
  return `<div class="hlockover"><div class="hlock"><span class="hlockic">🔒</span>
    <b>Your own land awaits</b><p>${inLine ? `Finish the quest story <b>${L.name}</b> to claim it and start building.` : `Finish <b>Getting started</b>, then the quest story <b>${L.name}</b> will lead you here.`}</p>
    ${inLine ? `<span class="hlsteps">${L.quests.map((_, i) => `<i class="${i < k ? 'on' : i === k ? 'cur' : ''}"></i>`).join('')}</span>` : ''}${cur}</div></div>`;
}
function build(id) {
  const b = B(id), c = canBuild(b); if (!c.ok || homeBuild) return;
  for (const [it, q] of Object.entries(c.next.cost || {})) S.inv[it] -= q;
  const from = stageOf(id); S.coins -= c.next.coins || 0; S.home[id] = from + 1; save();
  closeSheet(); rTop();
  /* Your character hammers away for a few swings, then the new building pops up in a puff of dust */
  homeBuild = { id, from }; rHome(); builderRun(() => { homeBuild = null; homeJust = id; rHome(); dustPuff(id); homeTab(); toast(`Built the ${c.next.name}!`); });
}
/* The builder: your character's smithing swing (5 frames), standing to the left of the building */
const BLD = { src: 'art/hero/smith-hammer-bronze.webp', size: 62, swing: 760, swings: 3 };
const builderSVG = () => `<svg id="hBuilder" x="${-BS / 2 - 30}" y="${12 - BLD.size * 470 / 512}" width="${BLD.size}" height="${BLD.size}" viewBox="0 0 512 512"><image href="${BLD.src}" width="2560" height="512"/></svg>`;
function builderRun(done) {
  const t0 = performance.now(), total = BLD.swing * BLD.swings; let lastHit = -1;
  const step = now => {
    const el = $('hBuilder'), t = now - t0, sw = Math.floor(t / BLD.swing), p = (t % BLD.swing) / BLD.swing, f = FRAME_AT.filter(x => p >= x).length - 1;
    if (el) el.setAttribute('viewBox', `${f * 512} 0 512 512`);
    if (f >= 3 && sw !== lastHit && sw < BLD.swings) { lastHit = sw; sfx('hammer'); dustPuff(homeBuild?.id, true); }   // the hammer lands
    if (t < total) requestAnimationFrame(step); else done();
  };
  requestAnimationFrame(step);
}
/* A puff of dust at a building's base (small for each hammer hit, big when it's done) */
function dustPuff(id, small) {
  const g = document.querySelector(`[data-hb="${id}"]`); if (!g || !S.set.fx) return;
  const n = small ? 3 : 9, NS = 'http://www.w3.org/2000/svg';
  for (let i = 0; i < n; i++) {
    const c = document.createElementNS(NS, 'circle'), a = small ? -.5 - Math.random() * 2 : (i / n) * Math.PI * 2;
    c.setAttribute('cx', small ? -36 : 0); c.setAttribute('cy', 8); c.setAttribute('r', small ? 3 : 5 + Math.random() * 3); c.setAttribute('class', 'hdust');
    c.style.setProperty('--dx', (Math.cos(a) * (small ? 10 : 34)) + 'px'); c.style.setProperty('--dy', (Math.sin(a) * (small ? 6 : 12) - (small ? 6 : 4)) + 'px');
    g.append(c); setTimeout(() => c.remove(), 900);
  }
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-build]'); if (t && !t.disabled) { build(t.dataset.build); return; }
  if (e.target.closest('[data-hlvl]')) { closeSheet(); openLevels(); return; }
  const tu = e.target.closest('[data-htut]'); if (tu) { homeTut(tu.dataset.htut === 'end' ? 99 : +tu.dataset.htut); return; }
  const ar = e.target.closest('[data-go-area]'); if (ar) { goArea(ar.dataset.goArea); return; }
  const gm = e.target.closest('[data-getmore]'); if (gm) { getMore(gm.dataset.getmore); return; }
  const ht = e.target.closest('[data-htier]'); if (ht) { const [bid, n] = ht.dataset.htier.split(':'); openBuilding(bid, +n); return; }
  const hb = e.target.closest('[data-hb]'); if (hb) openBuilding(hb.dataset.hb);
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-hb]')) { e.preventDefault(); openBuilding(e.target.closest('[data-hb]').dataset.hb); } });
/* The Homestead tab: a padlock until it's unlocked, then a red dot whenever something can be built */
/* The Homestead tutorial: a few short cards on the map, shown on your first visit (and from the ? in the bar) */
const HOME_TUT = [
  ['🏡', 'Welcome to your Homestead', 'This land is yours to build on. Your buildings stay here forever and help you on your journey.'],
  ['🪵', 'Build with resources', 'Tap a plot with a + to see what a building needs. Logs, ores, bars and coins from your skills pay for it. Tap a missing material to go and get more.'],
  ['⬆️', 'Upgrade for bigger bonuses', 'Every building has tiers. Each upgrade costs more but makes its bonus bigger. Use the arrows in a building to see what the next tiers give.'],
  ['✨', 'Bonuses for your journey', 'Buildings give your skills more XP, like the Woodshed for Logging and the Mine for Mining. Your home lets your character keep working longer while you\'re away. Your bonuses show in the bar at the top.'],
  ['🗺️', 'Explore more land', 'The fog hides more of your land. Finish quest stories to clear it and open new areas to build in.'],
];
let homeTutAt = null, homeTutSoon = 0;   // the open card, kept when the map redraws
function homeTut(i) {
  document.querySelector('.htut')?.remove();
  if (i >= HOME_TUT.length) { homeTutAt = null; if (!S.homeTut) { S.homeTut = 1; save(); homeTab(); } return; }   // finished or skipped: the tab stops glowing
  homeTutAt = i;
  const [ic, t, p] = HOME_TUT[i], box = document.querySelector('#p-home .homescene'); if (!box) return;
  const d = document.createElement('div'); d.className = 'htut';
  d.innerHTML = `<div class="htutc" role="dialog" aria-label="${t}"><span class="htutic">${ic}</span><b>${t}</b><p>${p}</p>
    <div class="htutdots">${HOME_TUT.map((_, k) => `<i${k === i ? ' class="on"' : ''}></i>`).join('')}</div>
    <div class="htutb">${i ? `<button class="btn ghost" data-htut="${i - 1}">Back</button>` : `<button class="btn ghost" data-htut="end">Skip</button>`}<button class="btn gold" data-htut="${i + 1 < HOME_TUT.length ? i + 1 : 'end'}">${i + 1 < HOME_TUT.length ? 'Next' : 'Start building'}</button></div></div>`;
  box.append(d);
}
function homeTab() {
  const t = document.querySelector('.tabs [data-tab=home]'); if (!t) return;
  const on = homeOn(); t.hidden = false; t.classList.toggle('tablock', !on); { const u = on && !homeBuild && BUILDINGS.some(b => canBuild(b).ok); t.classList.toggle('dot', u); t.classList.toggle('up', u); }
  t.classList.toggle('hnew', on && !S.homeTut);   // just unlocked: the tab glows until you finish the Homestead guide
}
