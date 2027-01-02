/* ---------- Homestead ----------
   A clearing with five buildings. 0.1.55t: each building has levels 1-29 (30 is coming later), paid for with materials and coins.
   Every level adds a little to its bonus. Levels 10 and 20 rebuild it into its next look (Log cabin, Cottage...)
   and give Platinum. Skill buildings give more XP to their skill; the Home lets your character keep working longer while you're away.
   S.home holds each building's level (0 = empty plot). It opens when you finish the quest story "A Place to Call Home". */
/* 0.1.88a: the map pictures' own version. It used to be the game version, so every update downloaded all of them again.
   Change this only when homestead art changes (or give the new art a new file name) */
const HOME_V = 'h1';
const H_MAX = 29, H_SOON = 30;   // the top level you can reach now, and the one coming later
const H_BIG = { 10: 20, 20: 40 };   // levels that rebuild into the next look, and the Platinum each gives
/* stages: the looks (level 1, 10 and 20). mats: what each third of the levels is built from, with each material's share of the work */
const BUILDINGS = [
  { id: 'kitchen', name: 'Kitchen', skill: 'cooking', at: [528, 378], stages: [{ name: 'Campfire' }, { name: 'Cooking pot' }, { name: 'Kitchen' }],
    mats: [{ cooked_shrimp: .6, log_normal: .4 }, { cooked_trout: .6, log_oak: .2, bar_iron: .2 }, { cooked_ray: .6, log_maple: .2, bar_steel: .2 }] },
  { id: 'forge', name: 'Forge', skill: 'smithing', at: [378, 538], stages: [{ name: 'Anvil' }, { name: 'Forge' }, { name: 'Smithy' }],
    mats: [{ bar_bronze: .7, log_normal: .3 }, { bar_iron: .6, coal: .4 }, { bar_steel: .6, coal: .4 }] },
  { id: 'home', name: 'Home', home: true, at: [360, 392], stages: [{ name: 'Tent' }, { name: 'Log cabin' }, { name: 'Cottage' }],   // you start with the Tent (level 1)
    mats: [{ log_normal: .5, bar_bronze: .3, ore_copper: .2 }, { log_oak: .5, bar_iron: .3, coal: .2 }, { log_maple: .5, bar_steel: .3, coal: .2 }] },
  { id: 'woodshed', name: 'Woodshed', skill: 'logging', at: [356, 112], stages: [{ name: 'Log pile' }, { name: 'Woodshed' }, { name: 'Lumber shed' }],
    mats: [{ log_normal: .8, bar_bronze: .2 }, { log_oak: .75, bar_iron: .25 }, { log_maple: .7, bar_steel: .3 }] },
  { id: 'mine', name: 'Mine', skill: 'mining', at: [452, 82], stages: [{ name: 'Rock pile' }, { name: 'Mine cart' }, { name: 'Mine entrance' }],
    mats: [{ ore_copper: .4, ore_tin: .4, log_normal: .2 }, { ore_iron: .5, coal: .3, log_oak: .2 }, { coal: .5, bar_steel: .3, log_maple: .2 }] },
  { id: 'fishing', name: 'Fishing hut', soon: 'Fishing', soonText: 'Riverside', at: [744, 372], stages: [{ name: 'Fishing hut' }] },   // comes with the Fishing skill
];
/* What each level costs. Amounts come from how many of each material you get in an hour at the level it needs
   (bars and cooked food count the gathering behind them), so every level is real work, not pocket change:
   about 20h of gathering for levels 1-9, 32h for 11-19 and 48h for 21-29 per building, plus about 19h and 29h for the two rebuilds (~147h in all).
   Levels 21-29 use late-game materials (Maple logs, Steel bars, Coal, Cooked ray) so old stockpiles don't carry you */
const H_RATE = { log_normal: 873, log_oak: 604, log_willow: 442, log_maple: 334, ore_copper: 873, ore_tin: 873, ore_iron: 604, coal: 578,
  bar_bronze: 285, bar_iron: 227, bar_steel: 195, cooked_shrimp: 436, cooked_trout: 357, cooked_ray: 259 };
const H_COST_K = 3;   // 0.1.55u: everything x3, so a building to level 29 is about 120 hours of gathering
const H_HOURS = [.5, .8, 1.2];
const hTier = L => L < 10 ? 0 : L < 20 ? 1 : 2;   // which third a level is in (its look)
const nice = n => n < 100 ? Math.max(5, Math.round(n / 5) * 5) : n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 50) * 50;
function levelCost(b, L) {
  if (L < 1 || L > H_MAX) return null;
  if (b.home && L === 1) return { L, big: false, plat: 0, name: b.stages[0].name, lvl: 1, coins: 0, cost: { log_normal: 30 } };   // pitching your Tent: a quick first build
  const t = hTier(L), n = L - t * 10, big = !!H_BIG[L];
  const h = H_COST_K * (L === 1 ? .3 : big ? 8 * H_HOURS[t] : H_HOURS[t] * (1 + .12 * (n - 1)));
  const cost = {}; for (const [id, share] of Object.entries(b.mats[t])) cost[id] = nice(H_RATE[id] * h * share);
  const coins = nice(H_COST_K * 60 * 1.2 ** (L - 1) * (big ? 3 : 1));
  const lvl = b.home ? 10 + (L - 1) * 9 : L === 1 ? 5 : 5 + Math.round((L - 1) * 2);   // the Home needs Total level; the others their skill's level
  return { L, big, plat: H_BIG[L] || 0, name: b.stages[t].name, lvl, coins, cost };
}
/* Build times (0.1.55v): every level takes real time, counted while the game is closed too.
   Renovations (levels 1-9, 11-19, 21-29) grow from 5 min to 45 min, 1h to 3h and 3h to 8h; the upgrades at 10 and 20 take 2h and 6h */
const H_TIME = [[5, 45], [60, 180], [180, 480]], H_BIG_TIME = { 10: 120, 20: 360 };
let devFastBuild = false;   // Dev Menu: every build takes 10 seconds
function buildMins(L, b) {
  if (devFastBuild) return 1 / 6;
  if (H_BIG_TIME[L]) return H_BIG_TIME[L];
  if (L === 1 && b?.home) return 1;   // pitching your Tent: a minute
  const t = hTier(L), n = L - t * 10, [a, z] = H_TIME[t], k = t ? (n - 1) / 8 : (n - 1) / 8;
  return Math.round(a * (z / a) ** Math.min(1, Math.max(0, k)));
}
/* Builders: one to start, a second can be hired in the Shop. Each works on one building at a time */
const BUILDER_PLAT = 1000, BUILDERS_MAX = 2;   // 0.1.82: 1,000 Platinum or 1M coins
const builders = () => Math.min(BUILDERS_MAX, 1 + (S.builders || 0));
const hJobs = () => (S.hbuild ||= {});
const jobOf = id => hJobs()[id] || null;
const busyBuilders = () => Object.keys(hJobs()).length;
const freeBuilder = () => busyBuilders() < builders();
const B = id => BUILDINGS.find(b => b.id === id);
const HOME_LINE = () => QUEST_LINES.find(L => L.id === 'home1');
/* Each area of the map opens with its own quest story; the Clearing (the middle) opens the whole Homestead */
const areaOpen = k => !!AREAS[k]?.quest && lineDone(AREAS[k].quest);
const homeOn = () => areaOpen('center');   // the Dev Menu can reset or unlock it
const areaAt = (x, y) => ({ '0,0': 'nw', '1,0': 'north', '2,0': 'ne', '0,1': 'west', '1,1': 'center', '2,1': 'east', '0,2': 'sw', '1,2': 'south', '2,2': 'se' })[`${Math.floor(x / 300)},${Math.floor(y / 300)}`];
const bOpen = b => areaOpen(areaAt(...b.at));   // a building can only be built once its area is open
const levelOf = id => B(id).soon ? 0 : (S.home ||= {})[id] ?? 0;   // 0.1.55y: the Home starts as an empty plot too (you pitch your own Tent)
const lookOf = L => L < 1 ? 0 : hTier(L) + 1;   // 1 Tent, 2 Log cabin, 3 Cottage...
const stageOf = id => lookOf(levelOf(id));      // the building's look (its picture and name)
const homeBuilt = () => BUILDINGS.reduce((t, b) => t + (b.soon ? 0 : levelOf(b.id)), 0);   // everything you've built or upgraded
let homeBuild = null;   // { id, from }: a building going up right now (the old look shows while your character hammers)
const shownStage = id => homeBuild?.id === id ? lookOf(homeBuild.from) : stageOf(id);
/* Bonuses, used by the rest of the game */
const xpAt = L => L ? .02 + .004 * (L - 1) : 0;          // skill buildings: +2% at level 1, +0.4% a level (13.2% at 29)
const awayAt = L => 8 + .1 * Math.max(0, L);            // the Home: 8h, +6 minutes a level (9h at 10, 10h at 20, 10h 54m at 29)
/* 0.1.59 upkeep: each level past 20 costs 50 coins an hour, while you play and for your away time (never past your
   away limit, so a long break costs no more than one away session). Unpaid: bonuses past level 20 pause until paid */
const UPKEEP = 50, UPKEEP_FROM = 20;
const upkeepRate = () => BUILDINGS.filter(b => !b.soon).reduce((t, b) => t + Math.max(0, levelOf(b.id) - UPKEEP_FROM), 0) * UPKEEP;
const bonusLevel = id => S.upkOff ? Math.min(UPKEEP_FROM, levelOf(id)) : levelOf(id);
function payUpkeep(sec) {
  const rate = upkeepRate(); if (!rate || !(sec > 0)) { if (!rate) S.upkOff = false; return 0; }
  const due = rate * sec / 3600 + (S.upkFrac || 0), pay = Math.floor(due);
  if (S.coins >= pay) { S.coins -= pay; S.upkFrac = due - pay; S.stats.upkeep = (S.stats.upkeep || 0) + pay; if (S.upkOff) { S.upkOff = false; typeof toast === 'function' && toast('Homestead upkeep paid: all bonuses are back'); } return pay; }
  if (!S.upkOff && typeof toast === 'function') toast('Not enough coins for Homestead upkeep: bonuses past level 20 are paused');
  S.upkOff = true; S.upkFrac = 0; return 0;
}
setInterval(() => { if (!document.hidden && typeof S !== 'undefined') { payUpkeep(60); if (typeof rTop === 'function') rTop(); } }, 60e3);   // while you play
const homeXp = sk => { const b = BUILDINGS.find(x => x.skill === sk); return b ? xpAt(bonusLevel(b.id)) : 0; };
const awayHours = () => awayAt(bonusLevel('home'));
const hrs = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`; };
const pctX = x => `+${+(x * 100).toFixed(1)}%`;
const bonusAt = (b, L) => b.home ? hrs(awayAt(L)) : pctX(xpAt(L));
/* The level it needs: skill buildings use their skill's level, the Home your Total level */
const reqLvl = b => b.skill ? lvl(b.skill).L : totalLvl();
const reqName = b => b.skill ? SKILL[b.skill].name : 'Total level';
const bonusText = (b, L) => b.home ? `${hrs(awayAt(L))} AFK time while you're away` : `${pctX(xpAt(L))} ${SKILL[b.skill].name} XP`;
function canBuild(b) {
  if (b.soon) return { soon: true };
  if (!bOpen(b)) return { locked: true };
  if (jobOf(b.id)) return { building: true, job: jobOf(b.id) };
  const L = levelOf(b.id), next = levelCost(b, L + 1); if (!next) return { done: true };
  const lvOk = reqLvl(b) >= next.lvl, coinOk = S.coins >= (next.coins || 0), matOk = Object.entries(next.cost || {}).every(([id, q]) => (S.inv[id] || 0) >= q);
  const free = freeBuilder();
  return { next, lvOk, coinOk, matOk, free, ok: lvOk && coinOk && matOk && free };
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
const SCAF_W = 58, SCAF_H = SCAF_W * 384 / 269;
const scaffoldSVG = () => `<image href="art/home/scaffold.webp?v=${HOME_V}" x="${-SCAF_W / 2 + 6}" y="${12 - SCAF_H}" width="${SCAF_W}" height="${SCAF_H}" class="hscaf"/>`;
/* Your builder at work (0.1.55x): the smithing swing on a loop, hopping to a new spot around the building every few seconds */
const CREW_SPOTS = [[-40, 6, 1], [36, 6, -1], [-24, 16, 1], [22, 16, -1], [-6, 20, 1]];   // [x, y, facing]: 1 faces right (toward the building from the left)
const crewSVG = id => `<g class="hcrew" data-crew="${id}" transform="translate(${CREW_SPOTS[0][0]} ${CREW_SPOTS[0][1]})"><g class="hcrewf"><svg x="${-BLD.size / 2}" y="${-BLD.size * 470 / 512}" width="${BLD.size}" height="${BLD.size}" viewBox="0 0 512 512"><image href="${BLD.src}" width="2560" height="512"/></svg></g></g>`;
const crew = {};   // per building: { spot, from, hopAt, seed }
function crewTick(now) {
  const els = document.querySelectorAll('[data-crew]');
  els.forEach(g => {
    const id = g.dataset.crew, c = crew[id] ||= { spot: 0, from: 0, hopAt: now + 2500 + Math.random() * 2000, hop0: 0, seed: Math.random() * 1000 };
    let [x, y, f] = CREW_SPOTS[c.spot], lift = 0;
    if (now >= c.hopAt && !c.hop0) { c.from = c.spot; c.spot = (c.spot + 1 + Math.floor(Math.random() * (CREW_SPOTS.length - 1))) % CREW_SPOTS.length; c.hop0 = now; }
    if (c.hop0) {   // hopping over: a quick jump arc between the two spots
      const p = Math.min(1, (now - c.hop0) / 520), [x0, y0] = CREW_SPOTS[c.from], [x1, y1] = CREW_SPOTS[c.spot], e = p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      x = x0 + (x1 - x0) * e; y = y0 + (y1 - y0) * e; lift = -Math.sin(p * Math.PI) * 14; f = x1 >= x0 ? 1 : -1;
      if (p >= 1) { c.hop0 = 0; c.hopAt = now + 2600 + Math.random() * 2400; f = CREW_SPOTS[c.spot][2]; }
    }
    g.setAttribute('transform', `translate(${x.toFixed(1)} ${(y + lift).toFixed(1)})`);
    g.firstElementChild.setAttribute('transform', `scale(${f} 1)`);
    const sv = g.querySelector('svg'), ph = ((now + c.seed) % BLD.swing) / BLD.swing, fr = c.hop0 ? 0 : FRAME_AT.filter(v => ph >= v).length - 1;
    sv.setAttribute('viewBox', `${fr * 512} 0 512 512`);
  });
  if (els.length && typeof view !== 'undefined' && view === 'home') requestAnimationFrame(crewTick); else crewOn = false;
}
let crewOn = false;
function crewStart() { if (!crewOn && document.querySelector('[data-crew]')) { crewOn = true; requestAnimationFrame(crewTick); } }
const leftTxt = ms => { const m = Math.max(0, Math.ceil(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : ms >= 6e4 ? `${m}m` : `${Math.max(0, Math.ceil(ms / 1000))}s`; };
function plaque(b) {
  const st = shownStage(b.id), lv = homeBuild?.id === b.id ? homeBuild.from : levelOf(b.id), label = b.soon ? b.name : st ? `${b.stages[st - 1].name} · ${lv}` : b.name, w = label.length * 5.6 + 16, c = homeBuild?.id === b.id ? {} : canBuild(b);
  return `<g transform="translate(0 14)"><rect x="${-w / 2}" y="0" width="${w}" height="15" rx="4" fill="#5a3418" stroke="#2a1608" stroke-width="1.4"/><rect x="${-w / 2 + 1.5}" y="1.5" width="${w - 3}" height="12" rx="3" fill="none" stroke="#a06a34" stroke-width=".8"/>
    <text y="10.6" text-anchor="middle" class="hpl">${label}</text>${c.building ? `<g class="hup hcd"><rect x="-23" y="-10.5" width="46" height="9" rx="3" fill="#3a2a18" stroke="#f0b23a" stroke-width=".9"/><text y="-4" text-anchor="middle" data-hcd="${c.job.end}">⏱ ${leftTxt(c.job.end - Date.now())}</text></g>`
      : c.ok ? `<g class="hup"><rect x="-21" y="-10.5" width="42" height="9" rx="3" fill="#f0b23a" stroke="#5a3418" stroke-width=".9"/><text y="-4" text-anchor="middle">▲ ${st ? 'UPGRADE' : 'BUILD'}</text></g>` : ''}</g>`;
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
const MAP_TREE_AR = { normal: 529 / 464, oak: 516 / 626, willow: 566 / 574 };
const MAP_ROCKS = [['copper', 520, 104, 30], ['tin', 544, 72, 26], ['coal', 384, 40, 26]];
const MAP_ROCK_AR = { copper: 411 / 578, tin: 416 / 579, coal: 412 / 579 };
const lifeSVG = () => MAP_TREES.map(([k, x, y, w], i) => { const h = w * MAP_TREE_AR[k];
    return `<image href="art/logging/tree2-${k}.webp" x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" class="htree" style="animation-delay:${-i * 1.3}s"/>`; }).join('')
  + MAP_ROCKS.map(([k, x, y, w]) => { const h = w * MAP_ROCK_AR[k]; return `<image href="art/mining/rock2-${k}.webp" x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" class="hdeco"/>`; }).join('');
const decorSVG = () => DECOR.map(d => { const h = d.w * DECOR_H[d.id] / 640;
  const img = `<image href="art/home/deco/${d.id}.webp?v=${HOME_V}" x="${d.at[0] - d.w / 2}" y="${d.at[1] - h}" width="${d.w}" height="${h}" class="hdeco"/>`;
  return d.flip ? `<g transform="translate(${2 * d.at[0]} 0) scale(-1 1)">${img}</g>` : img; }).join('');
/* The ground for every area: grass, paths, river, hills, trees */
function landSVG() {
  const g = [];
  /* Your painted land: a 3 x 3 grid of areas */
  [['nw', 0, 0], ['north', 300, 0], ['ne', 600, 0], ['west', 0, 300], ['center', 300, 300], ['east', 600, 300], ['sw', 0, 600], ['south', 300, 600], ['se', 600, 600]]
    .forEach(([k, x, y]) => g.push(`<image href="art/home/tile-${k}.webp?v=${HOME_V}" x="${x}" y="${y}" width="301" height="301" preserveAspectRatio="none"/>`));
  g.push(lifeSVG(), decorSVG(), '<rect class="hnight" x="-300" y="-300" width="1500" height="1500"/>');   // (dark mode: dusk over the land)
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
    <rect x="-40" y="-66" width="80" height="96" fill="transparent"/>${jobOf(b.id) && !levelOf(b.id) ? '' : buildingArt(b, shownStage(b.id))}${jobOf(b.id) ? scaffoldSVG() + crewSVG(b.id) : ''}${plaque(b)}</g>`).join('');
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
/* Re-measure the map whenever the space for it may have changed. After reopening the app the screen size
   can settle a moment late, which left the map short (and zoomed out to the fog), so it's measured again a few times */
function homeRefit() { requestAnimationFrame(() => { homeFit(); homeVB(...(homeCam || AREAS[homeArea].at)); }); }
new ResizeObserver(() => { try { homeRefit(); } catch (e) {} }).observe(document.documentElement);
{ const ro = new ResizeObserver(() => { try { if (view === 'home') homeRefit(); } catch (e) {} }); const el = document.getElementById('main'); if (el) ro.observe(el); }
const homeLater = () => { try { if (view !== 'home') return; } catch (e) { return; } [60, 300, 900, 2000].forEach(t => setTimeout(homeRefit, t)); };
addEventListener('pageshow', homeLater); document.addEventListener('visibilitychange', () => { if (!document.hidden) homeLater(); }); addEventListener('orientationchange', homeLater);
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
  const chips = [`<button class="hbuff" data-hbonus="1" title="Your character keeps working up to ${hrs(awayHours())} while you're away">${house}<b>${hrs(awayHours())}</b></button>`,
    ...BUILDINGS.filter(b => b.skill && levelOf(b.id)).map(b => `<button class="hbuff" data-hbonus="1" title="${pctX(homeXp(b.skill))} ${SKILL[b.skill].name} XP">${skillIcon(SKILL[b.skill])}<b>${pctX(homeXp(b.skill))}</b></button>`)];
  return `<div class="hbuffs">${chips.join('')}</div>`;
}
/* Tapping a bonus: every bonus the Homestead gives, where it comes from and what's next */
function openBonuses() {
  const rows = BUILDINGS.filter(b => !b.soon).map(b => {
    const L = levelOf(b.id), j = jobOf(b.id), nx = L < H_MAX ? levelCost(b, L + 1) : null;
    const ic = b.skill ? skillIcon(SKILL[b.skill]) : `<span class="si hicon"><svg viewBox="-31 -44 62 58">${buildingArt(b, Math.max(1, lookOf(L)))}</svg></span>`;
    const what = b.home ? 'AFK time while you\'re away' : `${SKILL[b.skill].name} XP`;
    const now = L ? bonusAt(b, L) : b.home ? hrs(8) : '+0%';
    const src = !bOpen(b) ? `🔒 ${AREAS[areaAt(...b.at)].name} isn't open yet` : !L ? 'Not built yet' : `${b.name} · Level ${L} (${b.stages[lookOf(L) - 1].name})`;
    const more = j ? `<span class="hbnext">⏱ ${!L ? 'Building' : levelCost(b, j.to).big ? 'Upgrading' : 'Renovating'} to Level ${j.to}: <b data-hcd="${j.end}" data-pre="">${leftTxt(j.end - Date.now())}</b> → ${bonusAt(b, j.to)}</span>`
      : nx && bOpen(b) ? `<span class="hbnext">Next: Level ${nx.L} → ${bonusAt(b, nx.L)}</span>` : L >= H_MAX ? `<span class="hbnext">Max for now · Level ${H_SOON} coming soon</span>` : '';
    return `<button class="card hbrow" data-hbopen="${b.id}">${ic}<div><b>${what}</b><small>${src}</small>${more}</div><span class="hbval">${now}</span></button>`;
  }).join('');
  const base = `<p class="note" style="text-align:left;margin:4px 2px 10px">Skill buildings add XP to their skill. Your Home adds to the 8 hours your character keeps working while you're away (6 minutes a level).</p>`;
  const crew = `<div class="hbcrew"><img src="art/story/ic-builder.webp" alt=""><span><b>Builders: ${busyBuilders()} of ${builders()} working</b><small>${builders() < BUILDERS_MAX ? 'Hire a second builder in the Shop to build two things at once.' : 'You have every builder there is for now.'}</small></span></div>`;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic"><svg viewBox="0 0 24 24" width="36" height="36" fill="#e8b84a"><path d="M12 3l9 8h-2.5v9h-5v-6h-3v6h-5v-9H3z"/></svg></span><div><b>Homestead bonuses</b><small>What your buildings give you</small></div><button class="btn ghost" data-close="1">Close</button></div>
    ${base}${upkeepRate() ? `<div class="hbupk${S.upkOff ? ' off' : ''}">${COIN}<span><b>Upkeep: ${fmt(upkeepRate())} coins an hour</b><small>${S.upkOff ? 'Not paid: bonuses past level 20 are paused until you have enough coins.' : `50 coins an hour for each building level past 20, while you play and while you're away (up to your away limit).`}</small></span></div>` : ''}<div class="list">${rows}</div>${crew}`;
  $('sheet').hidden = false; homeOpen = '';
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-hbonus]')) { openBonuses(); return; }
  const o = e.target.closest('[data-hbopen]'); if (o) { const b = B(o.dataset.hbopen); if (bOpen(b)) openBuilding(b.id); else toast(`${AREAS[areaAt(...b.at)].name}: ${lockNote(areaAt(...b.at))}`); }
});

/* ---------- a building's pop-up: arrows step through every tier; the next one can be built ---------- */
const costChips = x => Object.entries(x.cost || {}).map(([it, q]) => { const short = (S.inv[it] || 0) < q;
    return `<${short ? 'button' : 'span'} class="ing${short ? ' short' : ''}" title="${ITEMS[it].name}"${short ? ` data-getmore="${it}"` : ''}>${itemIcon(it)}<b>${fmt(S.inv[it] || 0)}</b><small>/ ${fmt(q)}</small>${short ? '<i>›</i>' : ''}</${short ? 'button' : 'span'}>`; }).join('')
  + (x.coins ? (S.coins >= x.coins ? `<span class="ing">${COIN}<b>${fmt(x.coins)}</b></span>` : `<button class="ing short" data-getmore="coins">${COIN}<b>${fmt(x.coins)}</b><i>›</i></button>`) : '');
function openBuilding(id) {
  const b = B(id), L = levelOf(id), c = canBuild(b), look = lookOf(L);
  const icon = b.skill ? skillIcon(SKILL[b.skill]) : `<span class="si hicon"><svg viewBox="-31 -44 62 58">${buildingArt(b, Math.max(1, look))}</svg></span>`;   // the Home: a picture of your own home
  const bigFor = b.home ? 'AFK time while you\'re away' : `${SKILL[b.skill]?.name} XP`;
  let body;
  if (b.soon) body = `<svg viewBox="-56 -82 112 100" class="hpop-art">${buildingArt(b, 0)}</svg><p class="note" style="margin:6px 0 14px">${b.name} comes with ${b.soonText || `the ${b.soon} skill`} in a future update.</p>`;
  else {
    const nx = c.next, t = hTier(Math.max(1, L)), first = t * 10, nextBig = [10, 20, H_SOON].find(x => x > L);
    /* Where you are: level, look and bonus, and what the next level adds */
    const now = `<div class="hnow2"><div><small>${L ? `Level ${L} of ${H_MAX}` : 'Not built yet'}</small><b>${L ? b.stages[look - 1].name : b.name}</b></div>
      <div class="hnowb${L ? '' : ' none'}"><b>${L ? bonusAt(b, L) : '—'}</b><small>${L ? bigFor : 'No bonus yet'}</small></div></div>`;
    /* The levels in this look as pips, ending in the next rebuild */
    const pips = `<div class="hlvls">${Array.from({ length: 10 }, (_, k) => { const lv = first + k + 1;
        if (lv > H_SOON) return '';
        const done = lv <= L, nxt = lv === L + 1, big = H_BIG[lv] || lv === H_SOON;
        return `<i class="hpip${done ? ' on' : ''}${nxt ? ' nx' : ''}${big ? ' big' : ''}" title="Level ${lv}">${big ? '★' : ''}</i>`; }).join('')}</div>
      <div class="hlvlt"><span>Level ${first + 1}</span><span>${nextBig === H_SOON ? `Level ${H_SOON}: coming soon` : `Level ${nextBig}: ${b.stages[hTier(nextBig)].name} · ${PLAT}${H_BIG[nextBig]}`}</span></div>`;
    /* What the next level needs */
    let next;
    if (c.building) { const j = c.job, nx = levelCost(b, j.to);
      next = `<div class="hjob"><svg viewBox="-56 -82 112 100" class="hpop-art">${L ? buildingArt(b, look) : ''}${scaffoldSVG()}</svg>
        <b>${!L ? `Building the ${nx.name}` : nx.big ? `Upgrading to the ${nx.name}` : `Renovating to Level ${j.to}`}</b>
        <span class="hjbar"><i data-hbar="${j.start}:${j.end}" style="width:${Math.min(100, (Date.now() - j.start) / (j.end - j.start) * 100)}%"></i></span>
        <small data-hcd="${j.end}" data-pre="Ready in ">Ready in ${leftTxt(j.end - Date.now())}</small>
        <p class="note">When it's done: ${bonusText(b, j.to)}${nx.plat ? ` and ${nx.plat} Platinum` : ''}. It keeps building while the game is closed.</p>
        <button class="btn gold hrush" data-hrush="${id}">Finish now · ${COIN}${fmt(rushCost(j))}</button>
        <button class="linkbtn" data-hcancel="${id}">Cancel and get everything back</button></div>`; }
    else if (c.done) next = `<div class="hdone"><b>Level ${H_MAX} reached</b><p>Level ${H_SOON} and a new look are coming in a future update.</p></div>`;
    else {
      const rows = Object.entries(nx.cost).map(([it, q]) => { const have = S.inv[it] || 0, ok = have >= q;
        return `<div class="hneed${ok ? ' ok' : ''}"><span class="hni">${itemIcon(it)}</span><span class="hnn">${plural(it, 2)}</span><span class="hnq"><b>${fmt(have)}</b> / ${fmt(q)}</span>${ok ? '<span class="hnok">✓</span>' : `<button class="hnget" data-getmore="${it}">Get more</button>`}</div>`; });
      if (nx.coins) { const ok = S.coins >= nx.coins; rows.push(`<div class="hneed${ok ? ' ok' : ''}"><span class="hni">${COIN}</span><span class="hnn">Coins</span><span class="hnq"><b>${fmt(S.coins)}</b> / ${fmt(nx.coins)}</span>${ok ? '<span class="hnok">✓</span>' : '<button class="hnget" data-getmore="coins">Get more</button>'}</div>`); }
      { const lv = reqLvl(b), ok = lv >= nx.lvl; rows.push(`<div class="hneed${ok ? ' ok' : ''}"><span class="hni">${b.skill ? skillIcon(SKILL[b.skill]) : TROPHY}</span><span class="hnn">${reqName(b)}${b.skill ? ' level' : ''}</span><span class="hnq"><b>${lv}</b> / ${nx.lvl}</span>${ok ? '<span class="hnok">✓</span>' : b.skill ? `<button class="hnget" data-hskill="${b.skill}">Train</button>` : `<button class="hnget" data-hlvl="1">See levels</button>`}</div>`); }
      const m = rows.filter(r => !r.includes(' ok"')).length;
      const gain = `<div class="hgain"><small>${!L ? 'When it\'s built' : nx.big ? 'Upgrade' : 'Renovation'}</small><span>${L ? `<s>${bonusAt(b, L)}</s><i>→</i>` : ''}<b>${bonusAt(b, nx.L)}</b>${nx.plat ? `<em class="hplat">${PLAT}+${nx.plat}</em>` : ''}</span><small>${bigFor}</small></div>`;
      const label = `${!L ? `Build the ${nx.name}` : nx.big ? `Upgrade to the ${nx.name}` : `Renovate to Level ${nx.L}`} · ${leftTxt(buildMins(nx.L, b) * 60e3)}`;
      next = `${nx.big ? `<div class="hbigart"><svg viewBox="-50 -78 100 100" class="hpop-art ahead">${buildingArt(b, lookOf(nx.L))}</svg><p><b>Level ${nx.L}: ${nx.name}</b><br>A new look for your ${b.name.toLowerCase()}, and ${nx.plat} Platinum.</p></div>` : ''}
        ${gain}<b class="hneedh">To ${L ? (nx.big ? 'upgrade' : 'renovate') : 'build'}, you need</b><div class="hneeds">${rows.join('')}</div>
        <button class="btn wide${c.ok ? (nx.big ? ' gold' : '') : ' ghost'}" data-build="${id}"${c.ok ? '' : ' disabled'}>${c.ok ? label : c.locked ? `${AREAS[areaAt(...b.at)].name} is locked: ${lockNote(areaAt(...b.at))}` : m ? `${m} thing${m > 1 ? 's' : ''} still needed` : 'All your builders are busy'}</button>
        ${nx.L > UPKEEP_FROM ? `<p class="note">Upkeep: levels past ${UPKEEP_FROM} cost ${UPKEEP} coins an hour each while you play and while you're away. Level ${nx.L} brings this building to ${fmt((nx.L - UPKEEP_FROM) * UPKEEP)} an hour.</p>` : ''}
        ${!m && !c.free ? `<p class="note hbusy">Your builder${builders() > 1 ? 's are' : ' is'} working on ${Object.keys(hJobs()).map(k => `the ${B(k).name}`).join(' and ')}.${builders() < BUILDERS_MAX ? ' Hire a second builder in the Shop to work on two at once.' : ''}</p>` : ''}`;
    }
    body = `${now}<svg viewBox="-56 -82 112 100" class="hpop-art">${buildingArt(b, Math.max(1, look))}</svg>${L ? pips : ''}${next}`;
  }
  $('sheetBody').innerHTML = `<div class="shead">${icon}<div><b>${b.name}</b>${b.soon ? '<small>Coming soon</small>' : L ? `<small>Level ${L} · ${b.stages[look - 1].name}</small>` : ''}</div><button class="btn ghost" data-close="1">Close</button></div>
    <div class="hpop">${body}</div>`;
  $('sheet').hidden = false; homeOpen = id;
}
/* Tapping a material you're short of takes you to where you get it (and starts it if you can) */
function getMore(id) {
  closeSheet();
  const sold = typeof shopEntry === 'function' && shopEntry(id);
  if (sold && !(sold.daily && sourceOf(id))) { go('shop'); return; }   // bait and other supplies: bought in the Shop. Feathers only sell 500 a day, so those come from Chickens
  if (id === 'coins') { go('bag'); toast('Sell items in your Inventory for coins'); return; }
  const src = sourceOf(id); if (!src) { toast(`You can't get ${ITEMS[id].name} yet`); return; }
  showTab(src.sk, src.a); skillTab = 'actions'; openSkill(src.sk);
  if (lvl(src.sk).L < src.a.lvl) { toast(`${ITEMS[id].name}: needs ${SKILL[src.sk].name} level ${src.a.lvl}`); return; }
  if (src.a.inputs && canMake(src.a) < 1) outPop(src.a);   // short of what it's made from too: say where to get that
  else startAction(src.sk, src.a.id);
}
let homeOpen = '', homeSel;

/* ---------- the panel ---------- */
let homeLift = [];   // areas whose fog is lifting right now (just opened)
/* 0.1.88a: start loading and decoding the homestead's pictures in the background soon after the game opens,
   so they're ready by the time you open the Homestead instead of popping in one by one */
const homeWarmed = [];
function homeWarm() {
  if (homeWarmed.length) return;
  let svg = ''; try { svg = homeScene(); } catch (e) { return; }
  const urls = [...new Set([...svg.matchAll(/href="([^"]+\.webp[^"]*)"/g)].map(m => m[1]))];
  urls.forEach(u => { const im = new Image(); im.decoding = 'async'; im.src = u; homeWarmed.push(im); if (im.decode) im.decode().catch(() => {}); });
}
setTimeout(() => homeOn() && (window.requestIdleCallback || (f => setTimeout(f, 1)))(homeWarm), 4000);   // only once it's theirs: new players don't need its pictures yet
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
  homeJust = ''; homeFit(); homeVB(...AREAS[homeArea].at); crewStart(); homeLater();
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
    <b>Your own land awaits</b><p>${inLine ? `Finish the quest story <b>${L.name}</b> to claim it and start building.` : `Keep following the main quests. The quest story <b>${L.name}</b> will lead you here.`}</p>
    ${inLine ? `<span class="hlsteps">${L.quests.map((_, i) => `<i class="${i < k ? 'on' : i === k ? 'cur' : ''}"></i>`).join('')}</span>` : ''}${cur}</div></div>`;
}
function build(id) {
  const b = B(id), c = canBuild(b); if (!c.ok) return;
  for (const [it, q] of Object.entries(c.next.cost || {})) S.inv[it] -= q;
  S.coins -= c.next.coins || 0;
  const now = Date.now(); hJobs()[id] = { to: c.next.L, start: now, end: now + buildMins(c.next.L, b) * 60e3, cost: c.next.cost, coins: c.next.coins };
  save(); rTop(); sfx('hammer'); rHome(); openBuilding(id); homeTab();
  toast(`${levelOf(id) ? (c.next.big ? 'Upgrading' : 'Renovating') : 'Building'} the ${b.name.toLowerCase()}: ready in ${leftTxt(buildMins(c.next.L, b) * 60e3)}`);
}
/* Cancel: everything it cost comes back */
/* 0.1.59: rush a build with coins: 1,000 coins for each hour left (at least 100) */
const rushCost = j => Math.max(100, Math.ceil((j.end - Date.now()) / 3600e3 * 100) * 10);
function rushBuild(id) {
  const j = hJobs()[id]; if (!j) return;
  const c = rushCost(j); if (S.coins < c) { toast(`You need ${fmt(c)} coins to finish this now`); return; }
  S.coins -= c; S.stats.rushed = (S.stats.rushed || 0) + c; j.end = Date.now(); finishBuilds(); save(); rTop?.(); rHome?.(); if (typeof rSheet === 'function' && !$('sheet').hidden) closeSheet();
}
function cancelBuild(id) {
  const j = jobOf(id); if (!j) return;
  for (const [it, q] of Object.entries(j.cost || {})) S.inv[it] = (S.inv[it] || 0) + q;
  S.coins += j.coins || 0; delete hJobs()[id];
  save(); rTop(); rHome(); openBuilding(id); homeTab(); toast('Cancelled. Everything it cost is back');
}
/* Finished builds: the new level (and look) goes in, with its Platinum. Runs every second, on load and when you come back */
/* noSave: while the time away is being counted. A save marks "now" as when you were last here, which would wipe that time out */
function finishBuilds(quiet, noSave) {
  const done = Object.entries(hJobs()).filter(([, j]) => Date.now() >= j.end); if (!done.length) return;
  for (const [id, j] of done) {
    const b = B(id), from = levelOf(id), nx = levelCost(b, j.to);
    S.home[id] = j.to; delete hJobs()[id];
    if (nx?.plat) S.plat = (S.plat || 0) + nx.plat;
    if (!quiet && typeof toast === 'function') toast(!from ? `Your ${nx.name} is built!` : nx.big ? `Upgraded to the ${nx.name}! +${nx.plat} Platinum` : `${b.name} renovated to Level ${j.to}: ${bonusText(b, j.to)}`);
    if (!quiet) homeJust = id;
  }
  if (!noSave) save();
  if (typeof rTop === 'function') rTop();
  if (typeof view !== 'undefined' && view === 'home') { rHome(); done.forEach(([id]) => dustPuff(id)); if (homeOpen && !$('sheet').hidden) openBuilding(homeOpen); }
  homeTab();
}
setInterval(() => {
  if (typeof S === 'undefined' || !S) return;
  finishBuilds();
  document.querySelectorAll('[data-hcd]').forEach(el => { const t = leftTxt(+el.dataset.hcd - Date.now()); el.textContent = ('pre' in el.dataset ? el.dataset.pre : '⏱ ') + t; });
  document.querySelectorAll('[data-hbar]').forEach(el => { const [a, z] = el.dataset.hbar.split(':').map(Number); el.style.width = Math.min(100, (Date.now() - a) / (z - a) * 100) + '%'; });
}, 1000);
/* The builder: your character's smithing swing (5 frames), standing to the left of the building */
const BLD = { src: 'art/hero/builder2.webp', size: 62, swing: 760, swings: 3 };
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
  const hc = e.target.closest('[data-hcancel]'); if (hc) { cancelBuild(hc.dataset.hcancel); return; }
  const hr = e.target.closest('[data-hrush]'); if (hr) { rushBuild(hr.dataset.hrush); return; }
  const hs = e.target.closest('[data-hskill]'); if (hs) { closeSheet(); openSkill(hs.dataset.hskill); return; }
  const hb = e.target.closest('[data-hb]'); if (hb) openBuilding(hb.dataset.hb);
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-hb]')) { e.preventDefault(); openBuilding(e.target.closest('[data-hb]').dataset.hb); } });
/* The Homestead tab: a padlock until it's unlocked, then a red dot whenever something can be built */
/* The Homestead tutorial: a few short cards on the map, shown on your first visit (and from the ? in the bar) */
const HOME_TUT = [
  ['🏡', 'Welcome to your Homestead', 'This land is yours to build on. Your buildings stay here forever and help you on your journey.'],
  ['🪵', 'Build with resources', 'Tap a plot with a + to see what a building needs. Logs, ores, bars and coins from your skills pay for it. Tap a missing material to go and get more.'],
  ['⬆️', 'Upgrade for bigger bonuses', 'Every building has levels. Each level costs more and makes its bonus a little bigger. Upgrades take time to build, and keep going while you\'re away. At levels 10 and 20 a building gets a new look, and you get Platinum.'],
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
  const on = homeOn(); t.hidden = false; t.classList.toggle('tablock', !on); { const u = on && BUILDINGS.some(b => canBuild(b).ok); t.classList.toggle('dot', u); t.classList.toggle('up', u); }
  t.classList.toggle('hnew', on && !S.homeTut);   // just unlocked: the tab glows until you finish the Homestead guide
}
