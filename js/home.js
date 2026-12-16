/* ---------- Homestead (prototype, placeholder shapes until the art is made) ----------
   A clearing with five buildings. Each has 3 stages, built in order with materials you've gathered (plus coins).
   Skill buildings give +3% XP per stage to their skill; the Home lets your character keep working longer while you're away.
   S.home holds each building's stage (0 = empty plot). Only shown to the developer on the live site for now. */
const HOME_XP = .03;   // per stage, for a skill building
const BUILDINGS = [
  { id: 'kitchen', name: 'Kitchen', skill: 'cooking', x: 46, stages: [
    { name: 'Campfire', lvl: 5, coins: 100, cost: { log_normal: 60 } },
    { name: 'Cooking pot', lvl: 15, coins: 800, cost: { bar_bronze: 15, cooked_chicken: 20 } },
    { name: 'Kitchen', lvl: 30, coins: 4000, cost: { log_oak: 120, bar_iron: 20, cooked_beef: 40 } }] },
  { id: 'forge', name: 'Forge', skill: 'smithing', x: 124, stages: [
    { name: 'Anvil', lvl: 5, coins: 150, cost: { bar_bronze: 10, log_normal: 40 } },
    { name: 'Forge', lvl: 20, coins: 1200, cost: { bar_iron: 20, coal: 40 } },
    { name: 'Smithy', lvl: 35, coins: 6000, cost: { bar_steel: 30, log_oak: 150 } }] },
  { id: 'home', name: 'Home', home: true, x: 204, stages: [
    { name: 'Tent' },   // you start with it
    { name: 'Log cabin', lvl: 40, coins: 1000, cost: { log_normal: 150, log_oak: 50 } },
    { name: 'Cottage', lvl: 100, coins: 8000, cost: { log_oak: 200, log_willow: 100, bar_iron: 20 } }] },
  { id: 'woodshed', name: 'Woodshed', skill: 'logging', x: 284, stages: [
    { name: 'Log pile', lvl: 5, coins: 100, cost: { log_normal: 50 } },
    { name: 'Woodshed', lvl: 20, coins: 1000, cost: { log_oak: 100, bar_bronze: 10 } },
    { name: 'Lumber shed', lvl: 35, coins: 5000, cost: { log_willow: 150, bar_iron: 25 } }] },
  { id: 'mine', name: 'Mine', skill: 'mining', x: 362, stages: [
    { name: 'Rock pile', lvl: 5, coins: 100, cost: { ore_copper: 40, ore_tin: 40 } },
    { name: 'Mine cart', lvl: 20, coins: 1000, cost: { log_oak: 60, bar_bronze: 20 } },
    { name: 'Mine entrance', lvl: 35, coins: 5000, cost: { log_willow: 100, bar_iron: 40, coal: 50 } }] },
];
const B = id => BUILDINGS.find(b => b.id === id);
const homeOn = () => !!S.set.dev || !/github\.io$/.test(location.hostname);   // live site: developer only while it's a prototype
const stageOf = id => (S.home ||= {})[id] ?? (B(id).home ? 1 : 0);
/* Bonuses, used by the rest of the game */
const homeXp = sk => { const b = BUILDINGS.find(x => x.skill === sk); return b ? stageOf(b.id) * HOME_XP : 0; };
const awayHours = () => 8 + (stageOf('home') - 1) * 2;   // Tent 8h, Log cabin 10h, Cottage 12h
/* The level a stage needs: skill buildings use their skill's level, the Home your Total level */
const reqLvl = b => b.skill ? lvl(b.skill).L : totalLvl();
const reqName = b => b.skill ? SKILL[b.skill].name : 'Total level';
const bonusText = (b, st) => b.home ? `Works up to ${8 + (st - 1) * 2}h while you're away` : `+${Math.round(st * HOME_XP * 100)}% ${SKILL[b.skill].name} XP`;
function canBuild(b) {
  const st = stageOf(b.id), next = b.stages[st]; if (!next) return { done: true };
  const lvOk = reqLvl(b) >= next.lvl, coinOk = S.coins >= (next.coins || 0), matOk = Object.entries(next.cost || {}).every(([id, q]) => (S.inv[id] || 0) >= q);
  return { next, lvOk, coinOk, matOk, ok: lvOk && coinOk && matOk };
}
function build(id) {
  const b = B(id), c = canBuild(b); if (!c.ok) return;
  for (const [it, q] of Object.entries(c.next.cost || {})) S.inv[it] -= q;
  S.coins -= c.next.coins || 0; S.home[id] = stageOf(id) + 1; save();
  homeJust = id; rHome(); rTop(); toast(`Built the ${c.next.name}!`);
}

/* ---------- the scene: placeholder shapes for each building and stage ---------- */
let homeJust = '';
const P = { wood: '#8a5a2e', wood2: '#6b4423', roof: '#9a3b2e', roof2: '#7a2e24', stone: '#8a8478', stone2: '#6e6a62', canvas: '#e8d9b0', metal: '#5a6069', ol: '#2a1a0c' };
function buildingSVG(b, st) {
  const s = `stroke="${P.ol}" stroke-width="1.4" stroke-linejoin="round"`;
  if (!st) return `<g class="plot"><ellipse cx="0" cy="0" rx="24" ry="6" fill="none" stroke="#f4ead6" stroke-opacity=".55" stroke-width="1.4" stroke-dasharray="4 3"/><path d="M0 -10v8M-4 -6h8" stroke="#f4ead6" stroke-opacity=".7" stroke-width="1.8" stroke-linecap="round"/></g>`;
  const art = {
    home: [`<path d="M-24 0L0-34L24 0z" fill="${P.canvas}" ${s}/><path d="M0-34L-6 0h12z" fill="#5a4a30" ${s}/>`,
      `<rect x="-26" y="-26" width="52" height="26" fill="${P.wood}" ${s}/><path d="M-30-24L0-46L30-24z" fill="${P.roof}" ${s}/><rect x="-6" y="-16" width="12" height="16" fill="${P.wood2}" ${s}/><rect x="10" y="-20" width="9" height="8" fill="#ffd77a" ${s}/>`,
      `<rect x="-32" y="-32" width="64" height="32" fill="#e8dcc0" ${s}/><path d="M-37-30L0-56L37-30z" fill="${P.roof}" ${s}/><rect x="16" y="-62" width="8" height="16" fill="${P.stone}" ${s}/><rect x="-7" y="-18" width="14" height="18" fill="${P.wood2}" ${s}/><rect x="-26" y="-24" width="10" height="9" fill="#ffd77a" ${s}/><rect x="15" y="-24" width="10" height="9" fill="#ffd77a" ${s}/>`],
    woodshed: [`${[[-12, -6], [0, -6], [12, -6], [-6, -16], [6, -16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#c9a06a" ${s}/>`).join('')}`,
      `<rect x="-24" y="-28" width="48" height="28" fill="${P.wood2}" ${s}/><path d="M-28-26L28-34v6L-28-20z" fill="${P.roof2}" ${s}/>${[-14, -2, 10].map(x => `<circle cx="${x}" cy="-8" r="5" fill="#c9a06a" ${s}/>`).join('')}`,
      `<rect x="-30" y="-34" width="60" height="34" fill="${P.wood}" ${s}/><path d="M-34-32L34-42v7L-34-25z" fill="${P.roof}" ${s}/>${[-20, -8, 4, 16].map(x => `<circle cx="${x}" cy="-8" r="5" fill="#c9a06a" ${s}/><circle cx="${x + 6}" cy="-18" r="5" fill="#b88c58" ${s}/>`).join('')}`],
    mine: [`<path d="M-22 0q2-14 10-16q6-10 14-4q10-2 12 8q8 4 8 12z" fill="${P.stone}" ${s}/><circle cx="-4" cy="-8" r="2.5" fill="#d98a4a"/><circle cx="8" cy="-6" r="2.5" fill="#c9c9c9"/>`,
      `<path d="M-18-6h36l-4 14h-28z" fill="${P.metal}" ${s} transform="translate(0 -8)"/><circle cx="-10" cy="0" r="4" fill="#3a3a3a" ${s}/><circle cx="10" cy="0" r="4" fill="#3a3a3a" ${s}/><path d="M-14-16q4-6 10-2q6-6 12 0" fill="#d98a4a" ${s}/>`,
      `<path d="M-30 0v-26q0-14 30-14t30 14v26z" fill="${P.stone2}" ${s}/><path d="M-14 0v-18q14-10 28 0v18z" fill="#1e1a16" ${s}/><rect x="-18" y="-24" width="36" height="5" fill="${P.wood}" ${s}/><rect x="-18" y="-24" width="5" height="24" fill="${P.wood}" ${s}/><rect x="13" y="-24" width="5" height="24" fill="${P.wood}" ${s}/>`],
    forge: [`<path d="M-16-10h32l-6 6h-20z" fill="${P.metal}" ${s}/><rect x="-6" y="-4" width="12" height="4" fill="${P.metal}" ${s}/><rect x="-12" y="0" width="24" height="3" fill="${P.wood2}" ${s}/>`,
      `<rect x="-24" y="-26" width="34" height="26" fill="${P.stone}" ${s}/><rect x="-14" y="-14" width="14" height="10" fill="#ff8a3a" ${s}/><rect x="-18" y="-40" width="10" height="14" fill="${P.stone2}" ${s}/><path d="M14-10h16l-4 4h-8z" fill="${P.metal}" ${s}/>`,
      `<rect x="-32" y="-34" width="64" height="34" fill="${P.stone}" ${s}/><path d="M-36-32L36-32L28-46h-56z" fill="${P.roof2}" ${s}/><rect x="-22" y="-20" width="16" height="12" fill="#ff8a3a" ${s}/><rect x="18" y="-58" width="9" height="18" fill="${P.stone2}" ${s}/><rect x="4" y="-18" width="10" height="18" fill="${P.wood2}" ${s}/>`],
    kitchen: [`<path d="M-12 0l24 0M-10-2l20-6M-10-8l20 6" stroke="${P.wood2}" stroke-width="4" stroke-linecap="round"/><path d="M0-6q-8-6-3-16q2 6 5 6q1-6-1-11q10 8 6 21z" fill="#ff8a3a"/>`,
      `<path d="M-14-24v24M14-24v24M-16-24h32" stroke="${P.wood2}" stroke-width="3"/><path d="M-10-14q0 10 10 10t10-10z" fill="#2e2e2e" ${s}/><path d="M-4 0q-4-3 0-8q1 3 3 3q0-3-1-5q6 4 2 10z" fill="#ff8a3a"/>`,
      `<rect x="-28" y="-30" width="56" height="30" fill="${P.wood}" ${s}/><path d="M-32-28L0-48L32-28z" fill="${P.roof}" ${s}/><rect x="14" y="-54" width="8" height="16" fill="${P.stone}" ${s}/><rect x="-20" y="-20" width="12" height="10" fill="#ffd77a" ${s}/><rect x="2" y="-18" width="12" height="18" fill="${P.wood2}" ${s}/>`],
  };
  return `<g class="bld${homeJust === b.id ? ' just' : ''}">${art[b.id][st - 1]}</g>`;
}
function homeScene() {
  const sky = `<defs><linearGradient id="hsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd0e8"/><stop offset="1" stop-color="#d8eecf"/></linearGradient></defs>
    <rect width="360" height="170" fill="url(#hsky)"/><circle cx="300" cy="34" r="14" fill="#fff4c2"/>
    <path d="M0 108q60-24 120-6t120-8t120 4v72H0z" fill="#8fc27a"/>${[[18, 104], [62, 98], [300, 98], [342, 104]].map(([x, y]) => `<path d="M${x} ${y - 26}l-12 26h24z" fill="#4f8a4a"/>`).join('')}
    <rect y="120" width="360" height="50" fill="#79b062"/><path d="M0 150q180-14 360 0v20H0z" fill="#6aa155"/>`;
  const blds = BUILDINGS.map(b => `<g transform="translate(${b.x} 142)" class="hb" data-hb="${b.id}" role="button" aria-label="${b.name}">${buildingSVG(b, stageOf(b.id))}
    <text y="18" text-anchor="middle" class="hbl">${stageOf(b.id) ? b.stages[stageOf(b.id) - 1].name : b.name}</text></g>`).join('');
  return `<svg viewBox="0 0 408 170" class="homesvg" aria-label="Your homestead"><g transform="scale(${408 / 360} 1)">${sky}</g>${blds}</svg>`;   // the clearing is stretched a little wider so fully built homes have room
}
/* ---------- the panel ---------- */
function homeCard(b) {
  const st = stageOf(b.id), c = canBuild(b), max = b.stages.length;
  const dots = b.stages.map((_, i) => `<i class="${i < st ? 'on' : ''}"></i>`).join('');
  const icon = b.skill ? skillIcon(SKILL[b.skill]) : `<span class="si" style="--c:#8a5a2e"><svg viewBox="0 0 24 24" fill="#fff"><path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z"/></svg></span>`;
  const now = st ? bonusText(b, st) : 'Not built yet';
  let body = '';
  if (c.done) body = `<span class="pill ok">✓ Fully built</span>`;
  else {
    const ing = Object.entries(c.next.cost || {}).map(([id, q]) => `<span class="ing${(S.inv[id] || 0) < q ? ' short' : ''}" title="${ITEMS[id].name}">${itemIcon(id)}<b>${fmt(S.inv[id] || 0)}</b><small>/ ${fmt(q)}</small></span>`).join('')
      + (c.next.coins ? `<span class="ing${c.coinOk ? '' : ' short'}">${COIN}<b>${fmt(c.next.coins)}</b></span>` : '');
    body = `<small class="hnext">Next: <b>${c.next.name}</b> · ${bonusText(b, st + 1)}</small><span class="ings hings">${ing}</span>
      ${c.lvOk ? '' : `<small class="hreq">Needs ${reqName(b)} ${c.next.lvl}</small>`}`;
  }
  const btn = c.done ? '' : `<button class="btn${c.ok ? '' : ' ghost'}" data-build="${b.id}"${c.ok ? '' : ' disabled'}>${st ? `Upgrade to ${c.next.name}` : `Build ${c.next.name}`}</button>`;
  return `<div class="card hcard" id="hc-${b.id}">${icon}<div class="hbody"><div class="hhead"><b>${b.name}</b><span class="hdots" aria-label="Stage ${st} of ${max}">${dots}</span></div>
    <small class="hnow${st ? '' : ' no'}">${now}</small>${body}${btn}</div></div>`;
}
function rHome() {
  const el = $('p-home'); if (!el) return;
  el.innerHTML = `<h2>Homestead <span class="pill dim">Prototype</span></h2><div class="homescene">${homeScene()}</div>
    <p class="note" style="text-align:left;margin:10px 2px 12px">Build and upgrade with what you gather. Each skill building gives a small XP boost; your Home lets your character keep working longer while you're away.</p>
    <div class="list">${BUILDINGS.map(homeCard).join('')}</div>`;
  homeJust = '';
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-build]'); if (t && !t.disabled) { build(t.dataset.build); return; }
  const hb = e.target.closest('[data-hb]'); if (hb) document.getElementById('hc-' + hb.dataset.hb)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
/* The Home tab only shows when the homestead is on */
function homeTab() { const t = document.querySelector('.tabs [data-tab=home]'); if (t) t.hidden = !homeOn(); if (!homeOn() && view === 'home') go('skills'); }
