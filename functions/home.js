/* HOMESTEAD (0.1.70i): were the building levels a save gained since the last accepted one paid for, and was there time to build them?
   - Paying: checkSave counts what new levels cost (value) as still held, the way it counts builds in progress, so an honest build comes out at 0.
   - Time: a build in the last save has to have reached its end; levels started and finished since then need their full build time.
     Time that's missing must have been bought with coins (Finish now), which are counted as still held too (rushed). */
const vm = require('vm');
const { ctx } = require('./rules');
const { itemsValue } = require('./check');

const SLACK = 10 * 60e3;   // device clocks can be a little off (check.js allows the same)
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const rushed = s => Math.max(0, num(s?.stats?.rushed));
const jobValue = j => num(j?.coins) + itemsValue(j?.cost);

/* Run in the game's rules: cost, build time and the level needed for each level of each building */
const table = () => vm.runInContext(`BUILDINGS.filter(b => !b.soon).map(b => ({ id: b.id, need: b.home ? '' : b.skill, max: H_MAX,
  L: Array.from({ length: H_MAX }, (_, i) => { const c = levelCost(b, i + 1); return { coins: c.coins || 0, cost: c.cost || {}, lvl: c.lvl, ms: buildMins(i + 1, b) * 60e3 }; }) }))`, ctx());
let T = null;
const buildings = () => (T ||= JSON.parse(JSON.stringify(table())));
/* levels as the game would load them: older saves had 3 tiers instead of levels */
function load(s) { const c = ctx(); c.__h = JSON.parse(JSON.stringify(s)); return JSON.parse(vm.runInContext('JSON.stringify((({ home, hbuild }) => ({ home: home || {}, hbuild: hbuild || {} }))(mergeSave(__h)))', c)); }
const levels = s => { const c = ctx(); c.__s = s.skills || {}; return vm.runInContext(`(() => { const o = { '': 0 }; for (const k of SKILLS) { o[k.id] = lvlFrom(__s[k.id]?.xp || 0).L; o[''] += o[k.id]; } return o; })()`, c); };

/* prevAt, now: the server's times of the last accepted save and this one.
   Returns { why ('' if all is well), value: what the new levels cost, rushed: coins said to be paid to finish early, detail } */
function checkHome(prev, next, prevAt, now) {
  const p = load(prev), n = load(next), lv = levels(next), out = { why: '', value: 0, rushed: Math.max(0, rushed(next) - rushed(prev)), detail: [] };
  let short = 0;
  for (const b of buildings()) {
    const l0 = Math.floor(num(p.home[b.id])), l1 = num(n.home[b.id]), pj = p.hbuild[b.id], nj = n.hbuild[b.id];
    if (l1 !== Math.floor(l1) || l1 > b.max) return { ...out, why: 'impossible building level: ' + b.id };
    if (l1 > l0) {
      if (b.L[l1 - 1].lvl > (lv[b.need] || 0)) return { ...out, why: 'building level too high for their skill: ' + b.id };
      let from = prevAt, L = l0, ms = 0;
      if (pj && pj.to === l0 + 1) { out.value += jobValue(pj); ms += Math.max(0, num(pj.end) - Math.max(prevAt, 0)); L++; }   // it was being built already
      for (; L < l1; L++) { const x = b.L[L]; out.value += x.coins + itemsValue(x.cost); ms += x.ms; }
      const miss = ms - (now - from) - SLACK;
      if (miss > 0) short += miss;
      out.detail.push(`${b.id} ${l0}-${l1}`);
    }
    if (nj) {
      const same = pj && pj.to === nj.to && pj.start === nj.start;
      if (nj.to !== l1 + 1 || nj.to > b.max) return { ...out, why: 'impossible build: ' + b.id };
      const x = b.L[nj.to - 1];
      if (same) { if (num(nj.end) < num(pj.end) - 1000) return { ...out, why: 'build time changed: ' + b.id }; }
      else {
        if (num(nj.start) < prevAt - SLACK || num(nj.end) - num(nj.start) < x.ms - 1000) return { ...out, why: 'build time too short: ' + b.id };
        if (num(nj.coins) < x.coins || Object.entries(x.cost).some(([id, q]) => num(nj.cost?.[id]) < q)) return { ...out, why: 'build costs too little: ' + b.id };
        if (x.lvl > (lv[b.need] || 0)) return { ...out, why: 'building level too high for their skill: ' + b.id };
      }
    }
  }
  /* Finish now costs 1,000 coins for each hour left */
  const owed = short / 3600e3 * 1000;
  if (owed > out.rushed) return { ...out, why: 'buildings finished too fast', detail: [...out.detail, `${Math.round(short / 60e3)} min short`] };
  return out;
}
/* What every level in a save cost, for a new account's first save */
const homeValue = s => { const h = load(s).home; return buildings().reduce((t, b) => t + b.L.slice(0, Math.min(b.max, num(h[b.id]))).reduce((u, x) => u + x.coins + itemsValue(x.cost), 0), 0); };
module.exports = { checkHome, homeValue, buildings };
