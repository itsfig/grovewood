/* ---------- Homestead (prototype, placeholder shapes until the art is made) ----------
   A clearing with five buildings. Each has 3 stages, built in order with materials you've gathered (plus coins).
   Skill buildings give +3% XP per stage to their skill; the Home lets your character keep working longer while you're away.
   S.home holds each building's stage (0 = empty plot). Only shown to the developer on the live site for now. */
const HOME_XP = .03;   // per stage, for a skill building
const BUILDINGS = [
  { id: 'kitchen', name: 'Kitchen', skill: 'cooking', at: [528, 378], stages: [
    { name: 'Campfire', lvl: 5, coins: 100, cost: { log_normal: 60 } },
    { name: 'Cooking pot', lvl: 15, coins: 800, cost: { bar_bronze: 15, cooked_chicken: 20 } },
    { name: 'Kitchen', lvl: 30, coins: 4000, cost: { log_oak: 120, bar_iron: 20, cooked_beef: 40 } }] },
  { id: 'forge', name: 'Forge', skill: 'smithing', at: [372, 210], stages: [
    { name: 'Anvil', lvl: 5, coins: 150, cost: { bar_bronze: 10, log_normal: 40 } },
    { name: 'Forge', lvl: 20, coins: 1200, cost: { bar_iron: 20, coal: 40 } },
    { name: 'Smithy', lvl: 35, coins: 6000, cost: { bar_steel: 30, log_oak: 150 } }] },
  { id: 'home', name: 'Home', home: true, at: [384, 378], stages: [
    { name: 'Tent' },   // you start with it
    { name: 'Log cabin', lvl: 40, coins: 1000, cost: { log_normal: 150, log_oak: 50 } },
    { name: 'Cottage', lvl: 100, coins: 8000, cost: { log_oak: 200, log_willow: 100, bar_iron: 20 } }] },
  { id: 'woodshed', name: 'Woodshed', skill: 'logging', at: [378, 538], stages: [
    { name: 'Log pile', lvl: 5, coins: 100, cost: { log_normal: 50 } },
    { name: 'Woodshed', lvl: 20, coins: 1000, cost: { log_oak: 100, bar_bronze: 10 } },
    { name: 'Lumber shed', lvl: 35, coins: 5000, cost: { log_willow: 150, bar_iron: 25 } }] },
  { id: 'mine', name: 'Mine', skill: 'mining', at: [450, 100], stages: [
    { name: 'Rock pile', lvl: 5, coins: 100, cost: { ore_copper: 40, ore_tin: 40 } },
    { name: 'Mine cart', lvl: 20, coins: 1000, cost: { log_oak: 60, bar_bronze: 20 } },
    { name: 'Mine entrance', lvl: 35, coins: 5000, cost: { log_willow: 100, bar_iron: 40, coal: 50 } }] },
  { id: 'fishing', name: 'Fishing hut', soon: 'Fishing', at: [688, 400], stages: [{ name: 'Fishing hut' }] },   // comes with the Fishing skill
];
const B = id => BUILDINGS.find(b => b.id === id);
const homeOn = () => !!S.set.dev || !/github\.io$/.test(location.hostname);   // live site: developer only while it's a prototype
const stageOf = id => B(id).soon ? 0 : (S.home ||= {})[id] ?? (B(id).home ? 1 : 0);
/* Bonuses, used by the rest of the game */
const homeXp = sk => { const b = BUILDINGS.find(x => x.skill === sk); return b ? stageOf(b.id) * HOME_XP : 0; };
const awayHours = () => 8 + (stageOf('home') - 1) * 2;   // Tent 8h, Log cabin 10h, Cottage 12h
/* The level a stage needs: skill buildings use their skill's level, the Home your Total level */
const reqLvl = b => b.skill ? lvl(b.skill).L : totalLvl();
const reqName = b => b.skill ? SKILL[b.skill].name : 'Total level';
const bonusText = (b, st) => b.home ? `Works up to ${8 + (st - 1) * 2}h while you're away` : `+${Math.round(st * HOME_XP * 100)}% ${SKILL[b.skill].name} XP`;
function canBuild(b) {
  if (b.soon) return { soon: true };
  const st = stageOf(b.id), next = b.stages[st]; if (!next) return { done: true };
  const lvOk = reqLvl(b) >= next.lvl, coinOk = S.coins >= (next.coins || 0), matOk = Object.entries(next.cost || {}).every(([id, q]) => (S.inv[id] || 0) >= q);
  return { next, lvOk, coinOk, matOk, ok: lvOk && coinOk && matOk };
}

/* ---------- the map: a top-down village, one area on screen at a time ----------
   The land is a 3 x 3 grid of 300 x 300 areas; the Clearing is the middle one. Arrows slide the view to the next area.
   Everything is placeholder shapes until the art is made. */
const AREAS = {
  center: { name: 'The Clearing', at: [300, 300] },
  north:  { name: 'Rocky Hills',  at: [300, 0] },
  east:   { name: 'Riverside',    at: [600, 300] },
  west:   { name: 'Old Woods',    at: [0, 300], locked: true },
  south:  { name: 'Farmlands',    at: [300, 600], locked: true },
};
const AREA_NEXT = { center: { n: 'north', e: 'east', w: 'west', s: 'south' }, north: { s: 'center' }, east: { w: 'center' }, west: { e: 'center' }, south: { n: 'center' } };
let homeArea = 'center', homeJust = '';
const C = { grass: '#7cbf5e', grass2: '#6aad50', path: '#d9b47a', path2: '#c49a5e', tree: '#3f8a45', tree2: '#2f6e37', water: '#4a9fd8', water2: '#3a86c0',
  rock: '#9a948a', rock2: '#7a756c', wall: '#e8d9b8', wood: '#8a5a2e', wood2: '#6b4423', roof: '#b0482f', roof2: '#8c3624', thatch: '#e0b44a', thatch2: '#c2952f', stone: '#a7a196', ol: '#2a1a0c' };
const OL = `stroke="${C.ol}" stroke-width="1.6" stroke-linejoin="round"`;
const tree = (x, y, r = 12) => `<circle cx="${x + 2}" cy="${y + 3}" r="${r}" fill="#000" opacity=".18"/><circle cx="${x}" cy="${y}" r="${r}" fill="${C.tree}" ${OL}/><circle cx="${x - r * .3}" cy="${y - r * .3}" r="${r * .45}" fill="#5aa65a"/>`;
const rock = (x, y, r = 9) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .75}" fill="${C.rock}" ${OL}/><ellipse cx="${x - r * .3}" cy="${y - r * .25}" rx="${r * .35}" ry="${r * .22}" fill="#c4beb2"/>`;
/* A house seen from above and a little in front: roof on top, front wall below */
const house = (w, h, roof, roof2, opt = {}) => `<rect x="${-w / 2}" y="${-h * .35}" width="${w}" height="${h * .35}" fill="${opt.wall || C.wall}" ${OL}/>
  <path d="M${-w / 2 - 3} ${-h * .35}L${-w / 2 + 4} ${-h}h${w - 8}L${w / 2 + 3} ${-h * .35}z" fill="${roof}" ${OL}/><path d="M0 ${-h}V${-h * .35}" stroke="${roof2}" stroke-width="2"/>
  <rect x="-5" y="${-h * .3}" width="10" height="${h * .3}" fill="${C.wood2}" ${OL}/>
  ${opt.win ? `<rect x="${-w / 2 + 5}" y="${-h * .28}" width="8" height="7" fill="#ffd77a" ${OL}/><rect x="${w / 2 - 13}" y="${-h * .28}" width="8" height="7" fill="#ffd77a" ${OL}/>` : ''}
  ${opt.chim ? `<rect x="${w / 4}" y="${-h - 6}" width="7" height="12" fill="${C.stone}" ${OL}/><circle cx="${w / 4 + 4}" cy="${-h - 12}" r="4" fill="#ddd" opacity=".6" class="smoke"/>` : ''}`;
const fire = (x, y) => `<g transform="translate(${x} ${y})">${[0, 60, 120, 180, 240, 300].map(a => `<circle cx="${Math.cos(a / 57.3) * 9}" cy="${Math.sin(a / 57.3) * 6}" r="3.2" fill="${C.rock}" ${OL}/>`).join('')}<path d="M0 2q-7-4-3-12q1 4 3 4q1-5-1-8q8 6 4 16z" fill="#ff8a3a" class="flick"/></g>`;
function buildingArt(b, st) {
  if (b.soon) return `<rect x="-26" y="-22" width="52" height="30" rx="4" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.5" stroke-dasharray="4 3"/><text y="-3" text-anchor="middle" class="hsoon">Soon</text>`;
  if (!st) return `<rect x="-24" y="-24" width="48" height="30" rx="4" fill="${C.path}" fill-opacity=".45" stroke="#fff" stroke-opacity=".7" stroke-width="1.5" stroke-dasharray="4 3"/><path d="M0 -15v12M-6 -9h12" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`;
  const art = {
    home: [`<ellipse cx="0" cy="2" rx="22" ry="5" fill="#000" opacity=".15"/><path d="M-20 0L0-30L20 0z" fill="#efe2c2" ${OL}/><path d="M0-30L-5 0h10z" fill="#5a4a30" ${OL}/>`,
      house(48, 40, C.roof, C.roof2, { win: 1 }), house(60, 48, C.thatch, C.thatch2, { win: 1, chim: 1 })],
    kitchen: [fire(0, -6), `${fire(-8, -4)}<path d="M-20-24v26M4-24v26M-22-24h28" stroke="${C.wood2}" stroke-width="3"/><circle cx="-8" cy="-12" r="7" fill="#333" ${OL}/>`,
      house(50, 40, C.roof, C.roof2, { win: 1, chim: 1 })],
    woodshed: [[[-10, -4], [0, -4], [10, -4], [-5, -12], [5, -12]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="#c9a06a" ${OL}/><circle cx="${x}" cy="${y}" r="2" fill="#a27c4a"/>`).join(''),
      `${house(44, 34, C.wood, C.wood2, { wall: '#8a5a2e' })}${[-14, 14].map(x => `<circle cx="${x + (x > 0 ? 12 : -12)}" cy="-4" r="5" fill="#c9a06a" ${OL}/>`).join('')}`,
      `${house(58, 42, C.roof, C.roof2, { wall: '#9a6a3a' })}${[-36, -28, 28, 36].map(x => `<circle cx="${x}" cy="-5" r="5" fill="#c9a06a" ${OL}/>`).join('')}`],
    forge: [`<path d="M-12-10h24l-5 5h-14z" fill="#5a6069" ${OL}/><rect x="-4" y="-5" width="8" height="5" fill="#5a6069" ${OL}/>`,
      `<rect x="-20" y="-30" width="30" height="30" fill="${C.stone}" ${OL}/><rect x="-12" y="-16" width="14" height="10" fill="#ff8a3a" ${OL} class="flick"/><path d="M14-8h14l-4 4h-6z" fill="#5a6069" ${OL}/>`,
      house(60, 46, '#6e6a62', '#55524c', { wall: C.stone, chim: 1, win: 1 })],
    mine: [`${rock(-8, -6, 10)}${rock(8, -4, 8)}<circle cx="-6" cy="-8" r="2" fill="#d98a4a"/><circle cx="9" cy="-5" r="2" fill="#ccc"/>`,
      `<path d="M-24 2h48M-24-6h48" stroke="${C.wood2}" stroke-width="2"/>${[-18, -6, 6, 18].map(x => `<rect x="${x - 1.5}" y="-8" width="3" height="12" fill="${C.wood}"/>`).join('')}<rect x="-12" y="-18" width="24" height="12" rx="2" fill="#5a6069" ${OL}/><path d="M-9-18q4-6 9-2q5-5 9 2" fill="#d98a4a" ${OL}/>`,
      `<path d="M-34 0q-2-30 34-34q36 4 34 34z" fill="${C.rock}" ${OL}/><path d="M-12 0v-14q12-10 24 0v14z" fill="#1e1a16" ${OL}/><path d="M-14-16h28M-14-16v16M14-16v16" stroke="${C.wood}" stroke-width="3"/>`],
  };
  return art[b.id][st - 1];
}
/* A wooden sign with the name; a red dot when you can build or upgrade it now */
function plaque(b) {
  const st = stageOf(b.id), label = b.soon ? b.name : st ? b.stages[st - 1].name : b.name, w = label.length * 5.6 + 16, c = canBuild(b);
  return `<g transform="translate(0 14)"><rect x="${-w / 2}" y="0" width="${w}" height="15" rx="4" fill="#5a3418" stroke="#2a1608" stroke-width="1.4"/><rect x="${-w / 2 + 1.5}" y="1.5" width="${w - 3}" height="12" rx="3" fill="none" stroke="#a06a34" stroke-width=".8"/>
    <text y="10.6" text-anchor="middle" class="hpl">${label}</text>${c.ok ? `<circle cx="${w / 2 - 1}" cy="1" r="3.6" fill="#e0473a" stroke="#fff" stroke-width="1"/>` : ''}</g>`;
}
/* The ground for every area: grass, paths, river, hills, trees */
function landSVG() {
  const g = [];
  g.push(`<rect x="0" y="0" width="900" height="900" fill="${C.grass}"/>`);
  for (let i = 0; i < 140; i++) { const x = (i * 97) % 900, y = (i * 173) % 900; g.push(`<path d="M${x} ${y}l2-5l2 5" stroke="${C.grass2}" stroke-width="1.4" fill="none"/>`); }   // grass tufts
  /* Rocky Hills (north): stony ground and cliffs */
  g.push(`<rect x="300" y="0" width="300" height="300" fill="#a9a17e"/><path d="M300 0h300v70q-40 18-80 0q-50-20-90 6q-60 24-130-4z" fill="${C.rock}" ${OL}/><path d="M330 30l30-26l26 26zM470 34l40-30l32 30z" fill="${C.rock2}" ${OL}/>`);
  [[330, 150], [560, 160], [520, 250], [330, 270], [580, 90]].forEach(([x, y]) => g.push(rock(x, y, 11)));
  /* Riverside (east): a river running north to south with a bridge */
  g.push(`<path d="M760 300q-30 80 10 150q40 70 0 150v0h60q40-80 0-150q-40-70-10-150z" fill="${C.water}" ${OL}/><path d="M780 340q-10 40 8 80M790 480q16 40 0 80" stroke="#8cc8ef" stroke-width="2" fill="none"/>`);
  g.push(`<path d="M722 384h24v24h-24z" fill="${C.wood}" ${OL}/><path d="M746 390h38v12h-38z" fill="${C.wood}" ${OL}/>`);   // dock
  /* Paths: a crossroads in the Clearing out to each area */
  g.push(`<path d="M450 70V900M0 450H900" stroke="${C.path2}" stroke-width="30" fill="none"/><path d="M450 70V900M0 450H900" stroke="${C.path}" stroke-width="24" fill="none"/>`);
  g.push(`<rect x="757" y="436" width="66" height="28" fill="${C.wood}" ${OL}/>${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${764 + i * 10} 436v28" stroke="${C.wood2}" stroke-width="1"/>`).join('')}`);   // bridge
  g.push(`<circle cx="450" cy="450" r="34" fill="${C.path}" stroke="${C.path2}" stroke-width="3"/><circle cx="450" cy="450" r="9" fill="${C.stone}" ${OL}/><circle cx="450" cy="450" r="5" fill="${C.water2}"/>`);   // village square and well
  /* Trees, kept off paths and buildings */
  [[318, 330], [340, 312], [585, 320], [565, 300], [318, 590], [345, 585], [585, 585], [560, 595], [600, 600], [312, 470], [590, 520], [480, 600], [420, 600],
   [620, 330], [660, 320], [650, 560], [690, 590], [870, 330], [880, 560], [620, 520], [700, 330]].forEach(([x, y]) => g.push(tree(x, y)));
  /* Not explored yet: fog over the locked areas and corners */
  [[0, 0], [600, 0], [0, 600], [600, 600], [0, 300], [300, 600]].forEach(([x, y]) => g.push(`<rect x="${x}" y="${y}" width="300" height="300" fill="#1c2a20" opacity=".72"/>`));
  [['west', 150, 450], ['south', 450, 750]].forEach(([k, x, y]) => g.push(`<text x="${x}" y="${y}" text-anchor="middle" class="hfog">${AREAS[k].name}</text><text x="${x}" y="${y + 16}" text-anchor="middle" class="hfog sm">Explore in a future update</text>`));
  return g.join('');
}
function homeScene() {
  const blds = BUILDINGS.map(b => `<g transform="translate(${b.at[0]} ${b.at[1]})" class="hb${homeJust === b.id ? ' just' : ''}" data-hb="${b.id}" role="button" tabindex="0" aria-label="${b.name}">
    <rect x="-34" y="-50" width="68" height="80" fill="transparent"/>${buildingArt(b, stageOf(b.id))}${plaque(b)}</g>`).join('');
  const [x, y] = AREAS[homeArea].at;
  return `<svg viewBox="${x} ${y} 300 300" class="homesvg" id="homeSvg" aria-label="Your homestead: ${AREAS[homeArea].name}">${landSVG()}${blds}</svg>`;
}
/* Arrows to the next areas, named; locked ones are greyed out */
function homeArrows() {
  const nx = AREA_NEXT[homeArea] || {}, dirs = [['n', '▲', 'top'], ['e', '▶', 'right'], ['s', '▼', 'bottom'], ['w', '◀', 'left']];
  return dirs.filter(([d]) => nx[d]).map(([d, ch, pos]) => { const a = AREAS[nx[d]]; return `<button class="harrow ${pos}${a.locked ? ' locked' : ''}" data-go-area="${nx[d]}" aria-label="Go to ${a.name}">${pos === 'left' || pos === 'top' ? `<i>${ch}</i>` : ''}<span>${a.name}</span>${pos === 'right' || pos === 'bottom' ? `<i>${ch}</i>` : ''}</button>`; }).join('');
}
/* Slide the view to another area */
function goArea(k) {
  if (AREAS[k].locked) { toast(`${AREAS[k].name} opens in a future update`); return; }
  const svg = $('homeSvg'); if (!svg) return;
  const [x0, y0] = AREAS[homeArea].at, [x1, y1] = AREAS[k].at, t0 = performance.now(), D = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 450;
  homeArea = k; $('homeArea').textContent = AREAS[k].name; $('homeArrows').innerHTML = homeArrows();
  const step = now => { const p = Math.min(1, (now - t0) / D), e = p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
    svg.setAttribute('viewBox', `${x0 + (x1 - x0) * e} ${y0 + (y1 - y0) * e} 300 300`); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ---------- top summary: every bonus you're getting ---------- */
function homeSummary() {
  const chips = [`<span class="hchip">🏠 Away up to <b>${awayHours()}h</b></span>`,
    ...BUILDINGS.filter(b => b.skill && stageOf(b.id)).map(b => `<span class="hchip">${skillIcon(SKILL[b.skill])}<b>+${Math.round(stageOf(b.id) * HOME_XP * 100)}%</b> ${SKILL[b.skill].name} XP</span>`)];
  const can = BUILDINGS.filter(b => canBuild(b).ok).length;
  return `<div class="hsum">${chips.join('')}${can ? `<span class="hchip go">${can} ready to build</span>` : ''}</div>`;
}

/* ---------- a building's pop-up ---------- */
function openBuilding(id) {
  const b = B(id), st = stageOf(id), c = canBuild(b), max = b.stages.length;
  let body;
  if (b.soon) body = `<p class="note" style="margin:6px 0 14px">${b.name} arrives with the ${b.soon} skill in a future update.</p>`;
  else {
    const dots = b.stages.map((_, i) => `<i class="${i < st ? 'on' : ''}"></i>`).join('');
    const ing = c.done ? '' : Object.entries(c.next.cost || {}).map(([it, q]) => `<span class="ing${(S.inv[it] || 0) < q ? ' short' : ''}" title="${ITEMS[it].name}">${itemIcon(it)}<b>${fmt(S.inv[it] || 0)}</b><small>/ ${fmt(q)}</small></span>`).join('')
      + (c.next.coins ? `<span class="ing${c.coinOk ? '' : ' short'}">${COIN}<b>${fmt(c.next.coins)}</b></span>` : '');
    body = `<div class="hpop-st"><span class="hdots">${dots}</span><small>Stage ${st} of ${max}</small></div>
      <p class="hnow${st ? '' : ' no'}">${st ? bonusText(b, st) : 'Not built yet'}</p>
      ${c.done ? `<span class="pill ok">✓ Fully built</span>` : `<div class="hnextbox"><small>Next: <b>${c.next.name}</b></small><p>${bonusText(b, st + 1)}</p><span class="ings hings">${ing}</span>
        ${c.lvOk ? '' : `<small class="hreq">Needs ${reqName(b)} ${c.next.lvl}</small>`}
        <button class="btn wide${c.ok ? '' : ' ghost'}" data-build="${id}"${c.ok ? '' : ' disabled'}>${st ? `Upgrade to ${c.next.name}` : `Build ${c.next.name}`}</button></div>`}`;
  }
  const icon = b.skill ? skillIcon(SKILL[b.skill]) : `<span class="si" style="--c:#8a5a2e"><svg viewBox="0 0 24 24" fill="#fff"><path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z"/></svg></span>`;
  const art = `<svg viewBox="-40 -56 80 76" class="hpop-art">${buildingArt(b, st)}</svg>`;
  $('sheetBody').innerHTML = `<div class="shead">${icon}<div><b>${b.name}</b><small>${b.soon ? 'Coming soon' : st ? b.stages[st - 1].name : 'Empty plot'}</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <div class="hpop">${art}${body}</div>`;
  $('sheet').hidden = false; homeOpen = id;
}
let homeOpen = '';

/* ---------- the panel ---------- */
function rHome() {
  const el = $('p-home'); if (!el) return;
  el.innerHTML = `<h2>Homestead <span class="pill dim">Prototype</span></h2>${homeSummary()}
    <div class="harea"><span>📍</span><b id="homeArea">${AREAS[homeArea].name}</b></div><div class="homescene">${homeScene()}<div id="homeArrows">${homeArrows()}</div></div>
    <p class="note" style="text-align:left;margin:10px 2px 0">Tap a building to build or upgrade it. Use the arrows to explore.</p>`;
  homeJust = '';
}
function build(id) {
  const b = B(id), c = canBuild(b); if (!c.ok) return;
  for (const [it, q] of Object.entries(c.next.cost || {})) S.inv[it] -= q;
  S.coins -= c.next.coins || 0; S.home[id] = stageOf(id) + 1; save();
  homeJust = id; closeSheet(); rHome(); rTop(); toast(`Built the ${c.next.name}!`);
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-build]'); if (t && !t.disabled) { build(t.dataset.build); return; }
  const ar = e.target.closest('[data-go-area]'); if (ar) { goArea(ar.dataset.goArea); return; }
  const hb = e.target.closest('[data-hb]'); if (hb) openBuilding(hb.dataset.hb);
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-hb]')) { e.preventDefault(); openBuilding(e.target.closest('[data-hb]').dataset.hb); } });
/* The Home tab only shows when the homestead is on */
function homeTab() { const t = document.querySelector('.tabs [data-tab=home]'); if (t) t.hidden = !homeOn(); if (!homeOn() && view === 'home') go('skills'); }
