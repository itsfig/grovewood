/* THE GAME'S RULES ON THE SERVER (0.1.68)
   The server runs the game's own rules code (js/data.js, state.js, content.js, daily.js, home.js, copied in when
   it's deployed), so it can work out, for any save:
   - how fast that player can possibly earn XP and coins with their levels and gear (bestRates)
   - which rewards a save may have collected since the last one, and what they were worth (rewards):
     quests, quest stories, achievements, the daily reward, Homestead levels, Rankings prizes.
   None of the game's screens run here: anything that would touch the page is a harmless stand-in. */
const vm = require('vm'), fs = require('fs'), path = require('path');

const FILES = ['data.js', 'state.js', 'content.js', 'daily.js', 'home.js', 'look.js'];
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
  vm.runInContext(`var isCombat = id => SKILL[id]?.group === 'combat', fmt = n => String(n), plural = s => s + 's';`, c);
  vm.runInContext(`var __use = s => { S = s; FORGE_SELL = null; if (typeof regInsc === 'function') regInsc(s); };`, c);
  /* 0.1.109 made the game slower. The limits still go by the XP before that (xpWas), so nobody on an older version, and no guest who
     levelled up under the old rates and signs up later, is taken for a cheater */
  vm.runInContext(`for (const s of SKILLS) for (const a of s.actions || []) if (a.xpWas) a.xp = a.xpWas; for (const f of DUN_FOES) if (f.xpWas) f.xp = f.xpWas;`, c);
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
        /* 0.1.90f: Jewelcrafting and Faith only run on what Mining and fights bring in (gems, bones), so they can't be done
           nonstop: they don't set the steady rate. What the gems and bones used up could give is counted by matXp */
        if (s.id === 'jewel' || s.id === 'faith') continue;
        const L = lvl(s.id).L, m = mods(s.id);
        for (const a of s.actions.flatMap(a => a.dun ? DUN_FOES.map(f => ({ ...f, lvl: a.lvl })) : [a])) {   // the dungeon: its knights and its king
          if (a.soon || a.dev || a.disabled || (a.lvl || 1) > L) continue;
          let per, ok = 1;
          try { per = a.hp ? killTime(a, s.id) : swingsFor(a, s.id) * swingT(s.id); if (!a.hp) ok = successFor(a, s.id); } catch (e) { continue; }
          if (!(per > 0)) continue;
          const out = dropWorth(a, s.id) * (1 + (m.dbl || 0))
            + (a.extra || []).reduce((t, e) => t + (ITEMS[e.id] ? sellValue(e.id) * e.p * (Array.isArray(e.amt) ? Math.max(...e.amt) : e.amt || 1) : 0), 0) * (1 + (m.loot2 || 0));
          const inp = Object.entries(a.inputs || {}).reduce((t, [i, q]) => t + q * (ITEMS[i]?.value || 0), 0) * (1 - (m.save || 0));
          let gain = a.xp * ok, time = per;
          /* 0.1.72: forging is quick but uses bars, and the bars take time too: count both. (Bars saved up earlier: see barXp) */
          if (s.id === 'smithing' && a.group !== 'Bars') for (const [i, q] of Object.entries(a.inputs || {})) {
            const b = s.actions.find(x => x.drop === i && x.group === 'Bars'); if (!b) continue;
            const n = q * (1 - (m.save || 0)); gain += n * b.xp; time += n * swingsFor(b, s.id) * swingT(s.id) / Math.max(.01, successFor(b, s.id));
          }
          __best.xp = Math.max(__best.xp, gain * (1 + (m.xp || 0)) / time);
          __best.value = Math.max(__best.value, (out * ok - inp) / per);
        }
      }`, c);
    ({ xp, value } = c.__best);
    return { xp, value };
  });
}

/* XP that bars saved up before the last accepted save could have given since: only the ones that are gone now count */
function barXp(prev, next) {
  return withSave(next, () => {
    const c = ctx(); c.__had = JSON.parse(JSON.stringify(prev?.inv || {}));
    return vm.runInContext(`(() => {
      const m = mods('smithing'), L = lvl('smithing').L; let t = 0;
      for (const b of RECIPES) {
        if (b.group !== 'Bars' || b.soon) continue;
        const used = Math.max(0, (__had[b.drop] || 0) - (S.inv?.[b.drop] || 0)); if (!used) continue;
        const best = Math.max(0, ...RECIPES.filter(a => a.inputs?.[b.drop] && !a.soon && (a.lvl || 1) <= L).map(a => a.xp / a.inputs[b.drop]));
        t += used * best * (1 + (m.xp || 0)) / (1 - Math.min(.5, m.save || 0));
      }
      return t;
    })()`, c);
  });
}

/* 0.1.90f: XP that gems (Jewelcrafting) and bones (Faith) used up since the last accepted save could have given:
   each uncut gem cut, then every cut gem set in the best piece the player can make; each bone offered */
function matXp(prev, next) {
  return withSave(next, () => {
    const c = ctx(); c.__had = JSON.parse(JSON.stringify(prev?.inv || {}));
    return vm.runInContext(`(() => {
      let t = 0; const has = id => S.inv?.[id] || 0, had = id => __had[id] || 0;
      if (typeof JEWEL_ACTIONS !== 'undefined') {
        const L = lvl('jewel').L, m = mods('jewel'), k = (1 + (m.xp || 0)) / (1 - Math.min(.5, m.save || 0));
        for (const g of GEM_LIST) {
          const cut = 'gem_cut_' + g.id.slice(4), cutA = JEWEL_ACTIONS.find(a => a.drop === cut);
          const best = Math.max(0, ...JEWEL_ACTIONS.filter(a => a.inputs?.[cut] && (a.lvl || 1) <= L).map(a => a.xp));
          const uncut = Math.max(0, had(g.id) - has(g.id)), cutUsed = Math.max(0, had(cut) + uncut - has(cut));
          t += (uncut * (cutA ? cutA.xp : 0) + cutUsed * best) * k;
        }
      }
      if (typeof FAITH_ACTIONS !== 'undefined') {
        const F = lvl('faith').L, k = 1 + (mods('faith').xp || 0);
        for (const a of FAITH_ACTIONS) if ((a.lvl || 1) <= F) for (const [i, q] of Object.entries(a.inputs || {})) t += Math.max(0, had(i) - has(i)) / q * a.xp * k;
      }
      return t;
    })()`, c);
  });
}

const DAILY_106 = [{ coins: 250 }, { coins: 500 }, { plat: 5 }, { coins: 1000 }, { plat: 10 }, { coins: 2000 }, { plat: 25 }];   // the daily reward since 0.1.106a
/* Rewards a save collected since the last accepted one, and what they're worth.
   prizeOk(periodId, place) says whether the player really placed there (checked against the Rankings). */
function rewards(prev, next, prizeOk) {
  const r = { coins: 0, plat: 0, xp: 0, why: [] }, c = ctx();
  const QUESTS = G('QUESTS'), LINES = G('QUEST_LINES'), ACH = G('ACHIEVEMENTS'), platOf = G('platOf'), STORY = G('PLAT_STORY');
  /* quests finished, and whole stories */
  /* stories that took a place before where they were (HUNT_MOVES, js/content.js): moving along pays nothing but the gift */
  let at0 = Math.max(0, prev.qstep || 0);
  for (const m of G('HUNT_MOVES')) {
    if (!prev.mig?.[m.mig] && next.mig?.[m.mig] && at0 > m.at && (next.qstep || 0) > m.at + m.n) at0 += m.n;
    if (next[m.owe] === 2 && prev[m.owe] !== 2 && next.mig?.[m.mig]) for (const [id, k] of Object.entries(m.gift)) r.coins += k * withSave(prev, () => vm.runInContext(`sellValue('${id}')`, c));
  }
  const q0 = at0, q1 = Math.min(QUESTS.length, next.qstep || 0);
  for (let i = q0; i < q1; i++) { r.coins += QUESTS[i]?.reward || 0; for (const v of Object.values(QUESTS[i]?.xp || {})) r.xp += v; for (const [id, k] of Object.entries(QUESTS[i]?.prize || {})) r.coins += k * withSave(prev, () => vm.runInContext(`sellValue('${id}')`, c)); }   // 0.1.92: quest XP too
  for (const L of LINES) { const end = L.start + L.quests.length; if (q0 < end && q1 >= end) r.plat += STORY; }
  /* 0.1.113: side quests, step by step */
  for (const q of G('SIDE_QUESTS')) { const n = q.steps.length, at = s => Math.max(0, Math.min(n, Math.floor(Number(s.side?.[q.id]?.k)) || 0)), a = at(prev), b = at(next);
    for (let i = a; i < b; i++) { r.coins += q.steps[i].reward; for (const v of Object.values(q.steps[i].xp || {})) r.xp += v; } if (a < n && b === n) r.plat += STORY; }
  /* achievements newly collected: only ones the new save really meets */
  /* 0.1.106a: 'ready' is earned but not collected yet, and pays when it's collected. Some can't be true any more by then (coins held, gear owned) */
  const paid = v => !!v && v !== 'ready', { PASSING } = require('./ach');
  const got = ACH.filter(a => paid(next.ach?.[a.id]) && !paid(prev.ach?.[a.id]) && !a.hidden);
  if (got.length) withSave(next, () => { for (const a of got) { let ok = true; try { ok = a.progress() >= a.goal || (prev.ach?.[a.id] === 'ready' && PASSING.test(a.id)); } catch (e) {} if (ok) r.plat += platOf(a); else r.why.push('ach ' + a.id); } });
  /* a save from before Platinum existed gets its starting Platinum */
  /* (counted from the last accepted save; any new achievements were checked above) */
  if (prev.plat == null && next.plat != null) withSave(prev, () => { r.plat += vm.runInContext(`ACHIEVEMENTS.filter(a => S.ach?.[a.id]).reduce((t, a) => t + platOf(a), 0) + QUEST_LINES.filter(L => (S.qstep || 0) >= L.start + L.quests.length).length * PLAT_STORY`, c); });
  /* the daily reward (which day of the week it was comes from the streak) */
  if (next.daily?.last && next.daily.last !== prev.daily?.last) {
    const DAILY = G('DAILY'), i = ((next.daily.streak || 1) - 1) % 7, g = DAILY[i] || {}, up = DAILY_106[i] || {};   // up: the bigger ones from 0.1.106a, so the server knows them before the game does
    if (g.plat) r.plat += Math.max(g.plat, up.plat || 0);
    if (g.coins) r.coins += withSave(next, () => G('dailyCoins')({ coins: Math.max(g.coins, up.coins || 0) }));
  }
  /* 0.1.81: daily quests. Each one newly finished is worked out again from what it asked for (the save's numbers for
     its rewards aren't trusted), and a full day or the weekly card only counts when the save really shows it.
     Within the same week a slot that was already paid never pays again; a new week starts over. */
  const P0 = prev.dq || {}, N0 = next.dq || {}, L0 = N0.old;
  const dqPay = (P, N) => {
    const same = P.wk === N.wk, dqReward = G('dqReward'), list = d => (Array.isArray(N.days[d]) ? N.days[d].slice(0, 7) : []);
    const full = d => { const l = list(d); return l.length > 0 && l.every(q => q && q.c); };
    for (let d = 0; d < 7; d++) {
      list(d).forEach((q, i) => { if (!q || !q.c || (same && P.days?.[d]?.[i]?.c)) return; const w = dqReward(q); r.coins += w.coins; r.xp += w.xp; });
      if (N.full?.[d] && !(same && P.full?.[d])) { if (full(d)) r.plat += G('DQ_DAY_PLAT'); else r.why.push('daily day ' + d); }
      else if (N.wk === '2026-12-21' && P.full?.[d] === 1 && N.full?.[d] === 10 && full(d)) r.plat += 8;   // 0.1.103: the days done before a full day went from 2 to 10
    }
    const fulls = [0, 1, 2, 3, 4, 5, 6].filter(full).length, CARD = G('DQ_CARD');
    for (const t in CARD) if (N.card?.[t] && !(same && P.card?.[t])) { if (fulls >= +t) r.plat += CARD[t]; else r.why.push('daily card ' + t); }
  };
  if (typeof N0.wk === 'string' && N0.days && typeof N0.days === 'object' && !(P0.wk && N0.wk < P0.wk) && N0.wk <= G('dqWeek')(new Date(Date.now() + 864e5))) dqPay(P0, N0);
  /* 0.1.106a: what was still waiting when a week ended is collected for the player, and that week is kept in dq.old.
     It only counts for a week the last accepted save knew about */
  if (typeof L0?.wk === 'string' && L0.days && typeof L0.days === 'object' && L0.wk < N0.wk) { const was = P0.wk === L0.wk ? P0 : P0.old?.wk === L0.wk ? P0.old : null; if (was) dqPay(was, L0); }
  /* Homestead: Platinum for big upgrades (a cancelled build's refund needs nothing: see inBuilds in check.js) */
  const B = G('BUILDINGS'), levelCost = G('levelCost');
  for (const b of B) {
    const l0 = prev.home?.[b.id] || 0, l1 = next.home?.[b.id] || 0;
    for (let L = l0 + 1; L <= l1; L++) { try { r.plat += levelCost(b, L)?.plat || 0; } catch (e) {} }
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
  /* 0.1.82a's thank-you for Alpha testers (Shop prices went up) */
  if (next.mig?.gift182 && !prev.mig?.gift182) r.plat += 2000;
  /* 0.1.102c: the first Perfect hits upgrade, free for everyone who was already playing */
  if (next.mig?.gift102 && !prev.mig?.gift102 && next.perfUp >= 1 && !(prev.perfUp >= 1)) r.plat += G('PERF_PRICES')[0];
  return r;
}

/* 0.1.90f: value added by Jewelcrafting since the last accepted save: cut gems and jewelry are worth more than what goes
   into them, and like the XP, it can come all at once from gems saved up earlier */
function matValue(prev, next) {
  return withSave(next, () => {
    const c = ctx(); c.__had = JSON.parse(JSON.stringify(prev?.inv || {}));
    return vm.runInContext(`(() => {
      if (typeof JEWEL_ACTIONS === 'undefined') return 0;
      let t = 0;
      for (const a of JEWEL_ACTIONS) {
        /* cut gems often get set straight away, so count cutting by the uncut gems used up; jewelry by what's new */
        const up = a.group === 'Gems' ? Object.keys(a.inputs || {})[0] : null;
        const made = up ? Math.max(0, (__had[up] || 0) - (S.inv?.[up] || 0)) : Math.max(0, (S.inv?.[a.drop] || 0) - (__had[a.drop] || 0)); if (!made) continue;
        const inp = Object.entries(a.inputs || {}).reduce((s, [i, q]) => s + q * (ITEMS[i]?.value || 0), 0);
        t += made * Math.max(0, sellValue(a.drop) - inp);
      }
      return t;
    })()`, c);
  });
}
module.exports = { DAILY_106, ctx, withSave, bestRates, barXp, matXp, matValue, rewards, G };
