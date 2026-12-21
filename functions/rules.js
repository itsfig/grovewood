/* THE GAME'S RULES ON THE SERVER (0.1.68)
   The server runs the game's own rules code (js/data.js, state.js, content.js, daily.js, home.js, copied in when
   it's deployed), so it can work out, for any save:
   - how fast that player can possibly earn XP and coins with their levels and gear (bestRates)
   - which rewards a save may have collected since the last one, and what they were worth (rewards):
     quests, quest stories, achievements, the daily reward, Homestead levels, cancelled builds, Rankings prizes.
   None of the game's screens run here: anything that would touch the page is a harmless stand-in. */
const vm = require('vm'), fs = require('fs'), path = require('path');

const FILES = ['data.js', 'state.js', 'content.js', 'daily.js', 'home.js'];
let CTX = null;
function ctx() {
  if (CTX) return CTX;
  const store = {};
  const stub = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : stub(), apply: () => stub(), construct: () => stub(), set: () => true });
  const c = {
    console: { log() {}, warn() {}, error() {} }, Math, JSON, Date, Promise, setTimeout: () => 0, setInterval: () => 0, clearTimeout() {}, clearInterval() {},
    performance: { now: () => 0 }, requestAnimationFrame() {}, ResizeObserver: class { observe() {} }, MutationObserver: class { observe() {} },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: stub(), navigator: { userAgent: 'server' }, location: { hostname: 'server', search: '', href: '' },
    addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
    innerWidth: 400, innerHeight: 800, devicePixelRatio: 1, $: stub, toast() {}, save() {}, rTop() {}, rHome() {},
    devK: () => 1, devLuck: 1, devXp: 1,
  };
  c.window = c; c.self = c; c.globalThis = c;
  vm.createContext(c);
  const dir = [__dirname + '/game', path.join(__dirname, '..', 'js')].find(d => fs.existsSync(path.join(d, 'state.js')));
  for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c, { filename: f });
  /* helpers the rules use that live in the game's screen code (js/ui.js): the same one-liners */
  vm.runInContext(`var isCombat = id => SKILL[id].group === 'combat', fmt = n => String(n), plural = s => s + 's';`, c);
  vm.runInContext(`var __use = s => { S = s; FORGE_SELL = null; };`, c);
  return (CTX = c);
}
/* Run fn inside the game with this save loaded (a copy, so nothing the rules do can change it) */
function withSave(save, fn) {
  const c = ctx();
  c.__use(JSON.parse(JSON.stringify(save)));
  c.__fn = fn;
  return vm.runInContext('__fn()', c);
}
const G = name => ctx()[name] ?? vm.runInContext(`typeof ${name} === 'undefined' ? undefined : ${name}`, ctx());

/* The fastest XP and coin value per second this save could earn: the best action in any skill it can do,
   with its levels, gear and Homestead bonuses. (Before 2x XP, Perfect hits and lucky rolls: callers add room.) */
function bestRates(save) {
  return withSave(save, () => {
    const c = ctx(); let xp = 0, value = 0;
    vm.runInContext(`
      __best = { xp: 0, value: 0 };
      for (const s of SKILLS) {
        if (!s.actions || s.soon) continue;
        const L = lvl(s.id).L, m = mods(s.id);
        for (const a of s.actions) {
          if (a.soon || a.dev || a.disabled || (a.lvl || 1) > L) continue;
          let per, ok = 1;
          try { per = a.hp ? killTime(a, s.id) : swingsFor(a, s.id) * swingT(s.id); if (!a.hp) ok = successFor(a, s.id); } catch (e) { continue; }
          if (!(per > 0)) continue;
          const out = (a.drop && ITEMS[a.drop] ? sellValue(a.drop) * (a.qty || 1) * (1 + (m.dbl || 0)) : 0)
            + (a.extra || []).reduce((t, e) => t + (ITEMS[e.id] ? sellValue(e.id) * e.p * (Array.isArray(e.amt) ? Math.max(...e.amt) : e.amt || 1) : 0), 0);
          const inp = Object.entries(a.inputs || {}).reduce((t, [i, q]) => t + q * (ITEMS[i]?.value || 0), 0) * (1 - (m.save || 0));
          __best.xp = Math.max(__best.xp, a.xp * (1 + (m.xp || 0)) * ok / per);
          __best.value = Math.max(__best.value, (out * ok - inp) / per);
        }
      }`, c);
    ({ xp, value } = c.__best);
    return { xp, value };
  });
}

/* Rewards a save collected since the last accepted one, and what they're worth.
   prizeOk(periodId, place) says whether the player really placed there (checked against the Rankings). */
function rewards(prev, next, prizeOk) {
  const r = { coins: 0, plat: 0, why: [] }, c = ctx();
  const QUESTS = G('QUESTS'), LINES = G('QUEST_LINES'), ACH = G('ACHIEVEMENTS'), platOf = G('platOf'), STORY = G('PLAT_STORY');
  /* quests finished, and whole stories */
  const q0 = Math.max(0, prev.qstep || 0), q1 = Math.min(QUESTS.length, next.qstep || 0);
  for (let i = q0; i < q1; i++) r.coins += QUESTS[i]?.reward || 0;
  for (const L of LINES) { const end = L.start + L.quests.length; if (q0 < end && q1 >= end) r.plat += STORY; }
  /* achievements newly collected: only ones the new save really meets */
  const got = ACH.filter(a => next.ach?.[a.id] && !prev.ach?.[a.id] && !a.hidden);
  if (got.length) withSave(next, () => { for (const a of got) { let ok = true; try { ok = a.progress() >= a.goal; } catch (e) {} if (ok) r.plat += platOf(a); else r.why.push('ach ' + a.id); } });
  /* a save from before Platinum existed gets its starting Platinum */
  /* (counted from the last accepted save; any new achievements were checked above) */
  if (prev.plat == null && next.plat != null) withSave(prev, () => { r.plat += vm.runInContext(`ACHIEVEMENTS.filter(a => S.ach?.[a.id]).reduce((t, a) => t + platOf(a), 0) + QUEST_LINES.filter(L => (S.qstep || 0) >= L.start + L.quests.length).length * PLAT_STORY`, c); });
  /* the daily reward (which day of the week it was comes from the streak) */
  if (next.daily?.last && next.daily.last !== prev.daily?.last) {
    const DAILY = G('DAILY'), g = DAILY[((next.daily.streak || 1) - 1) % 7] || {};
    if (g.plat) r.plat += g.plat;
    if (g.coins) r.coins += withSave(next, () => G('dailyCoins')(g));
  }
  /* Homestead: Platinum for big upgrades; coins back for a cancelled build */
  const B = G('BUILDINGS'), levelCost = G('levelCost');
  for (const b of B) {
    const l0 = prev.home?.[b.id] || 0, l1 = next.home?.[b.id] || 0;
    for (let L = l0 + 1; L <= l1; L++) { try { r.plat += levelCost(b, L)?.plat || 0; } catch (e) {} }
    const j = prev.hbuild?.[b.id];
    if (j && !next.hbuild?.[b.id] && l1 <= l0) r.coins += j.coins || 0;
  }
  /* Rankings prizes (Platinum for the top 3 of a week or month) */
  const PRIZES = G('PRIZES');
  for (const [id, place] of Object.entries(next.prz || {})) {
    if (prev.prz?.[id] != null || !(place >= 1 && place <= 3)) continue;
    const k = id[0] === 'w' ? 'week' : 'month';
    if (prizeOk(id, place)) r.plat += PRIZES[k][place - 1]; else r.why.push('prize ' + id);
  }
  /* 0.1.57d's thank-you gift */
  if (next.mig?.gift157 && !prev.mig?.gift157) r.plat += 100;
  /* 0.1.70e's sorry gift */
  if (next.mig?.gift170 && !prev.mig?.gift170) r.plat += 50;
  return r;
}

module.exports = { ctx, withSave, bestRates, rewards, G };
