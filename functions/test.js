/* Quick checks for check.js: run with `node test.js` (GitHub runs it before every deploy) */
const { checkSave } = require('./check');
let bad = 0;
const ok = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (!cond && info != null ? '  (' + info + ')' : '')); if (!cond) bad++; };
const save = (xp, coins, extra = {}) => ({ skills: { logging: { xp }, smithing: { xp: 0 } }, coins, inv: { log_normal: 10 }, plat: 5, stats: { played: 1000 }, ...extra });

ok('first save is accepted', checkSave(null, save(1e6, 1e6), null, null).ok);
ok('broken save is turned down', !checkSave(null, { skills: { a: { xp: -5 } } }, null, null).ok);
ok('NaN coins turned down', !checkSave(save(0, 0), save(0, NaN), 60, null).ok);
ok('honest hour of smithing (1.7M XP, 120k coins)', checkSave(save(0, 0), save(1.7e6, 120000, { stats: { played: 4600 } }), 3600, null).ok);
ok('8 hours away at the best rates', checkSave(save(0, 0), save(8 * 1.7e6, 8 * 118000), 8 * 3600, null).ok);
ok('a daily reward plus a quest in 20 s', checkSave(save(0, 0), save(0, 53000), 20, null).ok);
ok('+50M XP in 20 s is turned down', !checkSave(save(0, 0), save(5e7, 0), 20, null).ok);
ok('+10M coins in 20 s is turned down', !checkSave(save(0, 0), save(0, 1e7), 20, null).ok);
ok('+5,000 platinum is turned down', !checkSave(save(0, 0), save(0, 0, { plat: 5005 }), 20, null).ok);
ok('selling the whole bag keeps wealth the same', checkSave(save(0, 0, { inv: { log_normal: 100000 } }), save(0, 100000 * 1, { inv: {} }), 20, { xp: 0, wealth: 0, plat: 0 }).ok);
// many small jumps empty the allowance
let left = null, s = save(0, 0), last;
for (let i = 0; i < 40; i++) { const n = save(0, s.coins + 300000); last = checkSave(s, n, 20, left); if (!last.ok) break; left = last.left; s = n; }
ok('repeated +300k coin jumps run out of allowance', !last.ok);
ok('clock moved 8 h ahead (8 h of XP in 5 min) is turned down', !checkSave(save(0, 0), save(8 * 1e6, 0), 300, null).ok);
ok('play time jumping 10 h in 1 min is turned down', !checkSave(save(0, 0), save(0, 0, { stats: { played: 37000 } }), 60, null).ok);
const now = Date.now();
ok('save stamped 8 h in the future is turned down', !checkSave(save(0, 0), save(0, 0, { seen: now + 8 * 3600e3 }), 60, null, now).ok);
ok('save stamped 2 min ahead is fine', checkSave(save(0, 0), save(0, 0, { seen: now + 120e3 }), 60, null, now).ok);
const { rankFields } = require('./rank');
{ const t = Date.UTC(2026, 11, 20, 12), sv = { skills: { logging: { xp: 5000 } }, coins: 100, inv: {}, qstep: 7, born: t - 86400e3 };
  const a = rankFields(sv, null, null, null, t, 12);
  ok('rankings: level 1 everywhere except logging', a.fields.tl > 18 && a.fields.tx === 5000 && a.fields.gold === 100 && a.fields.qd === 7);
  ok('rankings: first count starts at 0 gained', a.fields['g_' + a.fields.wk] === 0);
  const b = rankFields({ ...sv, skills: { logging: { xp: 9000 } } }, null, a.base, null, t + 3600e3, 12);
  ok('rankings: gains counted from there', b.fields['g_' + b.fields.wk] === 4000);
  const c = rankFields({ ...sv, skills: { logging: { xp: 9000 } } }, { g_w2914: 1 }, b.base, { week: b.fields.wk, at: { toMillis: () => t + 7200e3 } }, t + 7300e3, 12);
  ok('rankings: an admin reset starts the week again', c.fields['g_' + c.fields.wk] === 0);
  const d = rankFields(sv, { ['g_' + a.fields.wk]: 2500 }, null, null, t, 12);
  ok('rankings: carries on from the gains already shown', d.fields['g_' + d.fields.wk] === 2500);
  /* 0.1.70r: a new week starts from the last save before it */
  { const mon = Date.UTC(2026, 11, 21), at = (x, rk) => ({ skills: { logging: { xp: x } }, coins: 0, inv: {}, qstep: 0, ...(rk ? { rk: { week: rk } } : {}) }), g = r => r.fields['g_' + r.fields.wk];
    const sun = rankFields(at(1e6), { name: 'x' }, null, null, mon - 3 * 3600e3, 0), back = rankFields(at(1.9e6), { name: 'x', ...sun.fields }, sun.base, null, mon + 5 * 3600e3, 0, at(1e6));
    ok('rankings: XP earned while away as the week began counts', g(back) === 9e5 && back.fields['l_' + back.fields.wk] > 0);
    ok('rankings: ...and the new month works the same way', (() => { const jan = Date.UTC(2027, 0, 1), r = rankFields(at(3e6), { name: 'x' }, back.base, null, jan + 3600e3, 0, at(2e6)); return r.fields['g_' + r.fields.mo] === 1e6; })());
    const late = { week: { id: 'w2972', x: 1.9e6, l: 40 }, month: { id: 'm202612', x: 0, l: 18 } }, fix = (c, most = 2e6, b = late, rst) => rankFields(at(2e6, c), { name: 'x' }, b, rst, mon + 6 * 3600e3, 0, at(1.95e6), most);
    const good = fix({ id: 'w2972', x: 1e6, l: 34 }); ok('rankings: this week\'s late start is put right, once', g(good) === 1e6 && g(rankFields(at(2.1e6, { id: 'w2972', x: 0, l: 18 }), { name: 'x' }, good.base, null, mon + 7 * 3600e3, 0, at(2e6), 1e9)) === 1.1e6);
    ok('rankings: an unbelievable starting point is ignored', g(fix({ id: 'w2972', x: 0, l: 18 }, 1e6)) === 1e5);
    ok('rankings: an admin\'s reset this week stays', g(fix({ id: 'w2972', x: 1e6, l: 34 }, 2e6, { ...late, week: { ...late.week, resetAt: mon + 3600e3 } })) === 1e5); }
  ok('rankings: week number matches the label', d.fields.wk === 'w' + d.fields.wn); }
/* 0.1.68: limits from the game's own rules */
{ const R = require('./rules'), vm = require('vm'), c = R.ctx();
  const base = JSON.parse(vm.runInContext('JSON.stringify(S)', c));
  const lim = (p, n) => ({ rates: (() => { const a = R.bestRates(p), b = R.bestRates(n); return { xp: Math.max(a.xp, b.xp), value: Math.max(a.value, b.value) }; })(), rw: R.rewards(p, n, () => true) });
  const at = (s, f) => { const o = JSON.parse(JSON.stringify(s)); f(o); return o; };
  const fresh = base, rate = R.bestRates(fresh);
  ok('rules: a new player can earn some XP', rate.xp > 10 && rate.value > 0);
  const hour = at(fresh, s => { s.skills.logging.xp += Math.round(rate.xp * 3600); s.coins = (s.coins || 0) + Math.round(rate.value * 3600); });
  ok('rules: a new player\'s honest hour passes', checkSave(fresh, hour, 3600, null, Date.now(), lim(fresh, hour)).ok);
  const big = at(fresh, s => { s.skills.logging.xp += 2e6; });
  ok('rules: a new player gaining 2M XP in a minute is turned down', !checkSave(fresh, big, 60, null, Date.now(), lim(fresh, big)).ok);
  ok('rules: ...which the general limits would have let through', checkSave(fresh, big, 60, null, Date.now(), null).ok);
  /* 0.1.81: daily quests */
  /* 0.1.105: Ebony Castle clears on the Rankings */
  { const cl = (xp, n) => rankFields({ skills: { strength: { xp } }, stats: { targets: { ebony: n } } }, null, null, null, Date.now(), 0).fields.c_ebony;
    ok('rankings: castle clears count', cl(3e6, 52) === 52 && cl(3e6, 0) === 0);
    ok('rankings: castle clears need the XP they give', cl(3e6, 99999) < 800 && cl(1000, 50) === 0 && cl(3e6, 'x') === 0); }
  /* 0.1.92: Faith and Jewelcrafting are out for everyone */
  { const live = R.G('liveSkills')().map(s => s.id);
    ok('release: the server counts Faith and Jewelcrafting as live skills', live.includes('faith') && live.includes('jewel'));
    ok('release: Silver and Gold are open on the server', ['silver', 'gold'].every(id => !R.G('SKILL').mining.actions.find(a => a.id === id).soon) && ['r_silver', 'r_gold'].every(id => !R.G('SKILL').smithing.actions.find(a => a.id === id).soon));
    const r = require('./rank').rankFields(at(fresh, s => { s.skills.jewel = { xp: 5000 }; s.skills.faith = { xp: 700 }; }), null, null, null, Date.now(), 0).fields;
    ok('release: the Rankings get Faith and Jewelcrafting XP', r.x_jewel === 5000 && r.x_faith === 700); }
  /* 0.1.95: the first fights' Strength XP, enough for the next monster */
  { const Q = R.G('QUESTS'), i = Q.findIndex(q => q.id === 'g10'), a = at(fresh, s => { s.qstep = i; }), b = at(a, s => { s.qstep = i + 2; }), rw = R.rewards(a, b, () => true), xpTo = R.G('xpTo');
    ok('quest XP: the first fights pay 150 and 950 Strength XP', rw.xp === 1100);
    ok('quest XP: 3 Slimes reach Strength 3, then 5 Chickens reach Strength 5', 30 + 150 >= xpTo(3) && 30 + 150 + 105 + 950 >= xpTo(5)); }
  /* 0.1.92: the Jewelcrafting story's XP reward */
  { const Q = R.G('QUESTS'), i = Q.findIndex(q => q.id === 'js2'), a = at(fresh, s => { s.qstep = i; }), b = at(a, s => { s.qstep = i + 1; s.coins = (s.coins || 0) + Q[i].reward; s.skills.jewel = { xp: 1000 }; });
    const rw = R.rewards(a, b, () => true);
    ok('quest XP: the Jewelcrafting story pays its 1,500 XP', rw.xp === 1500 && rw.coins === Q[i].reward && !rw.why.length); }
  { const wk = R.G('dqWeek')(new Date()), acts = R.G('SKILL').logging.actions.slice(0, 5).map(x => x.id), rwd = R.G('dqReward');
    const day = (c, n = 200) => acts.map(a => ({ s: 'logging', a, n, p: c ? n : 0, ...(c ? { c: 1 } : {}) }));
    const dq = (c, x = {}) => ({ wk, days: { 0: day(c) }, seen: {}, sw: {}, full: {}, card: {}, ...x });
    const want = day(1).reduce((t, q) => { const w = rwd(q); return { coins: t.coins + w.coins, xp: t.xp + w.xp }; }, { coins: 0, xp: 0 });
    const a = at(fresh, s => { s.dq = dq(0); }), b = at(fresh, s => { s.dq = dq(1, { full: { 0: 1 } }); s.coins = (s.coins || 0) + want.coins; s.skills.logging.xp += want.xp; s.plat = (s.plat || 0) + 2; });
    const rw = R.rewards(a, b, () => true);
    ok('daily quests: a finished day pays its quests and its Platinum', rw.coins === want.coins && rw.xp === want.xp && rw.plat === R.G('DQ_DAY_PLAT') && R.G('DQ_DAY_PLAT') === 10 && R.G('DQ_CARD')[7] === 50 && !rw.why.length);
    ok('daily quests: ...and that save passes', checkSave(a, b, 60, null, Date.now(), lim(a, b)).ok);
    { const wk = '2026-12-21', q = [{ s: 'logging', a: 'normal', n: 5, p: 5, c: 1 }], mk = v => at(a, s => { s.dq = { wk, days: { 0: q, 1: q }, full: { 0: v, 1: v }, card: {}, seen: {}, sw: {} }; }), pl = (x, y) => R.rewards(x, y, () => true).plat;
      ok('daily quests: days done at 2 Platinum get the other 8, once, only that week', pl(mk(1), mk(10)) === 16 && pl(mk(10), mk(10)) === 0 && pl(at(mk(1), s => { s.dq.wk = '2026-12-14'; }), at(mk(10), s => { s.dq.wk = '2026-12-14'; })) === 0); }
    ok('daily quests: the same quests don\'t pay twice', (() => { const r = R.rewards(b, at(b, s => { s.seen = 1; }), () => true); return r.coins === 0 && r.xp === 0 && r.plat === 0; })());
    ok('daily quests: a made-up huge goal pays no more than the most a quest can ask', (() => { const r = R.rewards(a, at(a, s => { s.dq.days[0][0] = { s: 'logging', a: acts[0], n: 1e12, p: 1e12, c: 1 }; }), () => true); return r.xp === rwd({ s: 'logging', a: acts[0], n: 1000 }).xp; })());
    ok('daily quests: a full day or weekly card that isn\'t really earned pays nothing', (() => { const r = R.rewards(a, at(a, s => { s.dq.full = { 0: 1 }; s.dq.card = { 7: 1 }; }), () => true); return r.plat === 0 && r.why.length === 2; })());
    /* 0.1.106a: rewards are collected by hand */
    { const done = at(a, s => { s.dq.days[0].forEach(q => { q.p = q.n; delete q.c; }); }), took = at(done, s => { s.dq.days[0].forEach(q => { q.c = 1; }); }), W = s => ({ ...s, dq: { ...s.dq } });
      const r0 = R.rewards(a, done, () => true), r1 = R.rewards(done, took, () => true), r2 = R.rewards(took, took, () => true);
      ok('collecting: a finished quest pays when it\'s collected, once', r0.coins === 0 && r0.xp === 0 && r1.coins > 0 && r1.xp > 0 && r2.coins === 0);
      const next = at(took, s => { s.dq = { wk: 'next', days: {}, seen: {}, sw: {}, full: {}, card: {}, old: { wk: done.dq.wk, days: s.dq.days, full: { 0: 10 }, card: {} } }; }), m = new Date(); m.setDate(m.getDate() - 7);
      const back = R.G('dqWeek')(m), D1 = at(done, s => { s.dq.wk = back; }), N1 = at(next, s => { s.dq.wk = wk; s.dq.old.wk = back; }), r3 = R.rewards(D1, N1, () => true);
      ok('collecting: what was waiting when the week ended is paid', r3.coins === r1.coins && r3.xp === r1.xp && r3.plat === R.G('DQ_DAY_PLAT'), JSON.stringify([r3, r1]));
      ok('collecting: ...once', (r => r.coins === 0 && r.plat === 0)(R.rewards(N1, N1, () => true)));
      ok('collecting: ...and only for a week the server knew about', (r => r.coins === 0 && r.plat === 0)(R.rewards(at(a, s => { delete s.dq; }), N1, () => true)));
      const id = 'log10', A = R.G('ACHIEVEMENTS').find(x => x.id === id), e0 = at(fresh, s => { s.skills.logging.xp = 5e4; }), e1 = at(e0, s => { s.ach = { ...s.ach, [id]: 'ready' }; }), e2 = at(e0, s => { s.ach = { ...s.ach, [id]: 'claimed' }; }), AP = require('./ach').achPoints;
      ok('collecting: an achievement gives its points and Platinum when it\'s collected', R.rewards(e0, e1, () => true).plat === 0 && R.rewards(e1, e2, () => true).plat === R.G('platOf')(A) && AP(e0, e1).ap === 0 && AP(e1, e2).ap === A.pts);
      ok('daily reward: the server\'s copy matches the game', JSON.stringify(R.DAILY_106) === JSON.stringify(R.G('DAILY'))); }
    ok('daily quests: a week that hasn\'t started yet pays nothing', R.rewards(a, at(b, s => { s.dq.wk = '2999-01-05'; }), () => true).coins === 0);
    ok('daily quests: a save that pockets the quests without the rewards being real is turned down', !checkSave(a, at(b, s => { s.coins += 5e6; }), 60, null, Date.now(), lim(a, b)).ok); }
  /* 0.1.72: Smithing pays for using bars */
  { const xpTo = L => vm.runInContext(`xpTo(${L})`, c), RE = R.G('RECIPES'), of = id => RE.find(x => x.id === id), H = 3600, none = { xp: 0, wealth: 0, plat: 0 };
    const smith = (L, bars) => at(fresh, s => { s.skills.smithing.xp = xpTo(L); s.stats.played = 1e6; s.inv = { ...s.inv, bar_steel: bars, hammer_bronze: 1 }; s.load.smithing.mainHand = 'hammer_bronze'; });
    const chk = (a, b, secs, x = {}) => checkSave(a, b, secs, none, Date.now(), { ...lim(a, b), barXp: R.barXp(a, b), ...x });
    ok('smithing: using bars gives most of the XP', ['bronze', 'iron', 'steel', 'mith', 'moon', 'ember', 'star'].every(m => of('f_helm_' + m).xp >= 4 * of('r_' + m).xp));
    ok('smithing: gear pays by its bars, platebodies the most', ['bronze', 'iron', 'steel', 'mith', 'moon', 'ember', 'star'].every(m => { const l = RE.filter(x => x.inputs['bar_' + m] && x.id.startsWith('f_') && x.id.endsWith('_' + m)), per = x => x.xp / x.inputs['bar_' + m]; return l.every(x => per(x) === per(l[0])) && l.every(x => x.id === 'f_plate_' + m || x.xp < of('f_plate_' + m).xp); }));
    ok('smithing: the same number of bars means the same time and XP', [1, 2, 3, 4, 5].every(n => ['bronze', 'iron', 'steel', 'mith', 'moon', 'ember', 'star'].every(m => { const l = RE.filter(x => x.inputs['bar_' + m] === n && x.id.endsWith('_' + m)); return l.length && l.every(x => x.xp === l[0].xp && x.swings === 1 + n * 2); })));
    ok('smithing: every weapon can be made, sold and equipped', ['dagger', 'whammer', 'gsword', 'baxe', 'sword'].every(p => ['bronze', 'iron', 'steel', 'mith', 'moon', 'ember', 'star'].every(m => { const id = p + '_' + m, s = at(fresh, s => { s.inv[id] = 1; s.skills.strength.xp = xpTo(70); }); c.__i = id; return !of('f_' + id).disabled && R.withSave(s, () => vm.runInContext('sellValue(__i) > 0 && equip(__i)', c)) === true; })));
    const a = smith(48, 1000), made = 200, secs = made * of('f_plate_steel').swings * 1.1, b = at(a, s => { s.inv.bar_steel = 0; s.inv.plate_steel = made; s.skills.smithing.xp += made * of('f_plate_steel').xp * 2; });
    ok('smithing: forging 1,000 saved-up bars with 2x XP passes', chk(a, b, secs).ok);
    ok('smithing: only bars that were used give that room', !chk(a, at(b, s => { s.inv.bar_steel = 1000; s.inv.plate_steel = 0; }), secs / 3).ok && chk(a, b, secs / 3).ok);
    ok('smithing: bars made in the same hour count too', (() => { const x = smith(70, 0), n = R.bestRates(x).xp * H; return chk(x, at(x, s => { s.skills.smithing.xp += n * 2; }), H).ok; })());
    ok('smithing: quick platebodies don\'t loosen the limit', R.bestRates(smith(69, 0)).xp * H < 1.4e6);
    ok('smithing: Starmetal (0.1.75) raises it no more than a new tier should', R.bestRates(smith(70, 0)).xp < 1.35 * R.bestRates(smith(69, 0)).xp); }
  /* 0.1.90f: Jewelcrafting runs on gems: its levels don't raise the steady limit, and saved-up gems give room when they're used */
  { const xpTo = L => vm.runInContext(`xpTo(${L})`, c), none = { xp: 0, wealth: 0, plat: 0 }, JA = R.G('JEWEL_ACTIONS');
    const cut = JA.find(a => a.id === 'jc_cut_diamond'), amu = JA.find(a => a.id === 'jc_amulet_gold_diamond');
    const jw = (L, n) => at(fresh, s => { s.skills.jewel = { xp: xpTo(L) }; s.stats.played = 1e6; s.inv = { ...s.inv, gem_diamond: n, bar_gold: n * 2 }; });
    const chk = (a, b, secs) => checkSave(a, b, secs, none, Date.now(), { ...lim(a, b), barXp: R.barXp(a, b) + R.matXp(a, b), matValue: R.matValue(a, b) });
    ok('jewelcrafting: XP and levels from Fig\'s table (0.1.91b)', cut.xp === 3000 && cut.lvl === 25 && amu.xp === 21600 && amu.lvl === 50);
    /* 0.1.100: Pickpocketing */
    { const pp = at(fresh, s => { s.skills.pickpocketing = { xp: xpTo(8) }; s.stats.played = 1e6; }), rate = R.bestRates(pp), base = R.bestRates(fresh);
      ok('pickpocketing: coins stolen count toward what a player can earn', rate.value > base.value || rate.value * 3600 > 6000);
      ok('pickpocketing: 8 hours of stolen coins and XP pass', chk(pp, at(pp, s => { s.coins = (s.coins || 0) + 9000 * 8; s.skills.pickpocketing.xp += 35000 * 8; }), 8 * 3600).ok);
      ok('pickpocketing: a fortune in a minute does not', !chk(pp, at(pp, s => { s.coins = (s.coins || 0) + 5e6; }), 60).ok); }
    /* 0.1.101a: The Black Gate */
    { const Q = R.G('QUESTS'), i = Q.findIndex(q => q.id === 'bg7'), a = at(fresh, s => { s.qstep = i; }), b = at(a, s => { s.qstep = i + 1; s.coins = (s.coins || 0) + Q[i].reward; s.inv.helm_ebony = 1; });
      ok('castle story: the last quest pays its coins and an Ebony helmet', Q[i].prize.helm_ebony === 1 && R.rewards(a, b, () => false).coins > Q[i].reward && chk(a, b, 60).ok);
      { const w = L => R.G(`(()=>{const o=S;S=fresh();S.skills.strength={xp:xpTo(${L})};const r=[DUN_FOES[0],CASTLE].map(a=>regenK(a,'strength')).concat(regenK(MONSTERS[0],'strength'));S=o;return JSON.stringify(r)})()`); ok('no level bonus to healing in dungeons, still there elsewhere', w(70) === '[1,1,4]'); }
      { const r = JSON.parse(R.G(`(()=>{const o=S;S=fresh();S.skills.strength={xp:xpTo(50)};const wear=k=>{S.load.strength={mainHand:'sword_'+k,offHand:'shield_'+k,head:'helm_'+k,body:'plate_'+k,legs:'legs_'+k,hands:'gloves_'+k,feet:'boots_'+k}};
        wear('ebony');const e=castleFx(CASTLE,'strength'),out=castleFx(MONSTERS[0],'strength'),kn=DUN_FOES[0],et=killTime(kn,'strength'),eh=monHit(kn,'strength');wear('moon');const m=castleFx(CASTLE,'strength'),r=[e.dmg,e.cut,out.dmg+out.cut,m.dmg+m.cut,et<killTime(kn,'strength'),eh<monHit(kn,'strength')];S=o;return JSON.stringify(r)})()`)); ok('Ebony gear is stronger in the castle only, and beats Moonsilver there', r[0] === .1 && Math.abs(r[1] - .09) < 1e-9 && r[2] === 0 && r[3] === 0 && r[4] && r[5]); }
      ok('castle story: the castle opens after A sharper edge', Q[R.G('CASTLE_QUEST')].id === 'bg3'); }
    ok('jewelcrafting: high levels don\'t raise the steady limit', R.bestRates(jw(70, 0)).xp === R.bestRates(fresh).xp);
    const a = jw(70, 100), b = at(a, s => { s.inv.gem_diamond = 0; s.inv.bar_gold = 0; s.inv.jw_amulet_gold_diamond = 100; s.skills.jewel.xp += 100 * (cut.xp + amu.xp) * 2; });
    ok('jewelcrafting: cutting and setting 100 saved-up diamonds with 2x XP passes', chk(a, b, 100 * (cut.swings + amu.swings) * 1.1).ok);
    ok('jewelcrafting: gems that weren\'t used give no room', !chk(a, at(b, s => { s.inv.gem_diamond = 100; s.inv.jw_amulet_gold_diamond = 0; }), 600).ok);
    ok('jewelcrafting: jewelry that wasn\'t really made adds no value room', R.matValue(a, at(a, s => { s.inv.jw_amulet_gold_diamond = 0; })) === 0);
    ok('mining: gems come about as often per hour at every rock (0.1.90f)', (() => { const M = R.G('SKILL').mining.actions.filter(x => !x.soon), gp = R.G('gemP'); const ph = M.map(x => gp(x) / x.swings); return Math.max(...ph) / Math.min(...ph) < 1.01; })()); }
  const quests = at(fresh, s => { s.qstep = 13; s.coins = (s.coins || 0) + R.G('QUESTS').slice(0, 13).reduce((t, q) => t + (q.reward || 0), 0); s.plat = (s.plat || 0) + 10; });
  ok('rules: finishing Getting Started pays its coins and Platinum', checkSave(fresh, quests, 30, null, Date.now(), lim(fresh, quests)).ok);
  const plat = at(fresh, s => { s.plat = (s.plat || 0) + 100; });
  ok('rules: +100 Platinum from nowhere is turned down', !checkSave(fresh, plat, 600, null, Date.now(), lim(fresh, plat)).ok);
  { const old = at(fresh, s => { s.plat = 5; delete s.mig.gift170; }), got = at(old, s => { s.mig.gift170 = 1; s.plat += 50; }), more = at(old, s => { s.mig.gift170 = 1; s.plat += 150; }), again = at(got, s => { s.plat += 50; });
    ok('rules: the 50 Platinum gift is accepted', checkSave(old, got, 20, { xp: 0, wealth: 0, plat: 0 }, Date.now(), lim(old, got)).ok);
    ok('rules: ...but not more than 50, and not twice', !checkSave(old, more, 20, null, Date.now(), lim(old, more)).ok && !checkSave(got, again, 20, null, Date.now(), lim(got, again)).ok); }
  { const old = at(fresh, s => { s.plat = 5; delete s.mig.gift182; }), got = at(old, s => { s.mig.gift182 = 1; s.plat += 2000; });
    ok('rules: the 2,000 Platinum Alpha gift is accepted', checkSave(old, got, 20, { xp: 0, wealth: 0, plat: 0 }, Date.now(), lim(old, got)).ok);
    ok('rules: ...but not more, and not twice', !checkSave(old, at(old, s => { s.mig.gift182 = 1; s.plat += 3000; }), 20, null, Date.now(), lim(old, at(old, s => { s.mig.gift182 = 1; s.plat += 3000; }))).ok && !checkSave(got, at(got, s => { s.plat += 2000; }), 20, null, Date.now(), lim(got, at(got, s => { s.plat += 2000; }))).ok);
    ok('rules: new players start without it', fresh.mig.gift182 === 1); }
  { const bad = R.G('nameBad');
    ok('names: rude names and pretend staff are blocked', ['F_u_c_k', 'fuuuck', 'Sh1t Lord', 'B1tch', 'Admin', 'The Mod', 'Big Ass'].every(bad));
    ok('names: ordinary names are fine', !['Fig', 'Glass Cannon', 'Cassidy', 'Grape Juice', 'Peacock', 'Essex', 'Assassin', 'Analyst', 'Devon', 'Spicy Taco', 'Official'].some(bad)); }
  /* 0.1.70f: refunds and one-time rewards */
  { const { keepGifts, track } = require('./once'), none = { xp: 0, wealth: 0, plat: 0 }, big = 5e6, chk = (a, b, l = none) => checkSave(a, b, 20, l, Date.now(), lim(a, b)).ok;
    const rich = at(fresh, s => { s.coins = big; s.inv.log_normal = 1e6; s.home = { ...s.home, forge: 3 }; }), job = { to: 4, end: Date.now() + 1e7, coins: big, cost: { log_normal: 1e6 } };
    const started = at(rich, s => { s.coins = 0; s.inv.log_normal = 0; s.hbuild = { forge: job }; }), done = at(started, s => { s.hbuild = {}; s.home.forge = 4; });
    ok('builds: starting, cancelling and finishing an expensive one is fine', chk(rich, started) && chk(started, rich) && chk(started, done));
    ok('builds: one that was never paid for is turned down', !chk(fresh, at(fresh, s => { s.hbuild = { forge: job }; }), null));
    ok('builds: a refund bigger than what was paid is turned down', !chk(started, at(rich, s => { s.coins = big * 2; }), null));
    ok('builds: a negative one is turned down', !chk(fresh, at(fresh, s => { s.hbuild = { forge: { to: 1, end: 1, coins: -5 } }; }), null));
    const g = at(fresh, s => { s.mig.gift170 = 1; s.plat = 55; }), cut = at(g, s => { delete s.mig.gift170; });
    ok('gifts: a removed mark is put back', keepGifts(g, cut).join() === 'gift170' && cut.mig.gift170 === 1 && !chk(cut, at(cut, s => { s.plat += 50; })));
    ok('gifts: an honest save is left alone', keepGifts(g, at(g, () => {})).length === 0 && keepGifts(at(g, s => { delete s.mig.gift170; }), g).length === 0);
    const p0 = at(fresh, s => { s.stats.played = 90000; s.qstep = 13; s.ach = { a1: 'claimed' }; s.home = { home: 5 }; s.daily = { last: '2026-12-20', streak: 3 }; s.skills.logging.xp = 1e6; });
    const p1 = at(p0, s => { s.qstep = 14; s.ach.a2 = 'claimed'; s.home.home = 6; s.daily.last = '2026-12-21'; }), t1 = track(null, p0, p1);
    ok('once: honest progress notes nothing', t1.again.length === 0 && track(t1.text, p1, at(p1, s => { s.ach.a3 = 'claimed'; s.qstep = 15; })).again.length === 0);
    const less = at(p1, s => { s.qstep = 0; s.ach = {}; s.home.home = 1; s.daily.last = '2026-12-19'; }), t2 = track(t1.text, p1, less), t3 = track(t2.text, less, p1);
    ok('once: rewards taken off and earned again are noted', t2.again.length === 1 && t3.again.length === 5);
    const zero = at(fresh, s => { s.stats.played = 5; }), t4 = track(t1.text, p1, zero);
    ok('once: starting over begins a new list', t4.again.length === 0 && track(t4.text, zero, at(zero, s => { s.ach = { a1: 'claimed' }; s.qstep = 2; s.stats.played = 100; })).again.length === 0);
    ok('once: an admin\'s restore begins a new list', track(t1.text, less, p1, 123).again.length === 0); }
  /* 0.1.70h: Platinum upgrades have to be paid for */
  { const { UPGRADES: U } = require('./check'), RP = require('./replay').ctx(), real = JSON.parse(vm.runInContext('JSON.stringify({ bagFrom: BAG_CAP, bagAdd: SLOT_UP.add, bag: [0,1,2,3,4,5,9,20].map(n => slotPrice(n)), builder: BUILDER_PLAT, builders: BUILDERS_MAX - 1, queue: TQ_PRICES, queues: TQ_MAX, assist: ASSIST_PLAT, restock: RESTOCK_PLAT, autogear: AUTOGEAR_PLAT, feathers: FEATHER_PLAT, perf: PERF_PRICES, quiver: QUIVER_PRICES, coins: PLAT_COINS })', RP));
    ok('upgrades: prices match the game\'s', JSON.stringify(real) === JSON.stringify({ ...U, bag: [0, 1, 2, 3, 4, 5, 9, 20].map(U.bag) }));
    ok('upgrades: Inventory space goes 50, 250, 500, 750, 1,000 and on by 250', JSON.stringify([0, 1, 2, 3, 4, 5].map(U.bag)) === '[50,250,500,750,1000,1250]');
    const none = { xp: 0, wealth: 0, plat: 0 }, chk = (a, b, l = none) => checkSave(a, b, 20, l, Date.now(), lim(a, b)).ok;
    const rich = at(fresh, s => { s.plat = 5000; s.coins = 5e6; });
    const all = { bag: [50, s => { s.bagCap = 75; }], builder: [1000, s => { s.builders = 1; }], queue: [100, s => { s.qslots = 1; }], assistant: [2000, s => { s.assistOwn = 1; }], restock: [1000, s => { s.restockOwn = 1; }], autoequip: [1000, s => { s.autoGearOwn = 1; }], feathers: [500, s => { s.featherOwn = 1; }], perfect: [250, s => { s.perfUp = 1; }], quiver: [250, s => { s.quiver = 1; }] };
    ok('upgrades: the third Inventory upgrade costs 500', (() => { const a2 = at(rich, s => { s.bagCap = 100; }); return chk(a2, at(a2, s => { s.bagCap = 125; s.plat -= 500; })) && !chk(a2, at(a2, s => { s.bagCap = 125; s.plat -= 50; }), null); })());
    ok('upgrades: upgrades bought at the old prices are never charged again', (() => { const old = at(rich, s => { s.bagCap = 150; s.qslots = 3; }); return chk(old, at(old, s => { s.coins += 10; })); })());
    for (const [name, [cost, f]] of Object.entries(all)) {
      ok(`upgrades: ${name} bought with Platinum or coins is fine`, chk(rich, at(rich, s => { f(s); s.plat -= cost; })) && chk(rich, at(rich, s => { f(s); s.coins -= cost * 1000; s.stats.platCoins = cost * 1000; })));
      ok(`upgrades: ${name} that wasn't paid for is turned down`, !chk(rich, at(rich, f), null)); }
    { const r = JSON.parse(vm.runInContext(`(() => { const was = S, o = {}; S = mergeSave(JSON.parse(${JSON.stringify(JSON.stringify(at(rich, s => { s.skills.strength.xp = 1e6; Object.assign(s.inv, { dagger_iron: 1, sword_iron: 1, gsword_iron: 1, shield_iron: 1 }); s.load.strength = { mainHand: 'dagger_iron', offHand: 'shield_iron' }; })))})); const L = () => S.load.strength; o.load = L().offHand; o.on = equip('shield_iron'); equip('sword_iron'); o.sword = equip('shield_iron') && L().offHand; equip('dagger_iron'); o.dagger = L().offHand; equip('sword_iron'); equip('shield_iron'); equip('gsword_iron'); o.two = L().offHand; o.kept = S.inv.shield_iron; S = was; return JSON.stringify(o); })()`, RP));
      ok('shields: not with a dagger or a two-handed weapon, and never lost', r.load === null && r.on === false && r.sword === 'shield_iron' && r.dagger === null && r.two === null && r.kept === 1); }
    { const r = JSON.parse(vm.runInContext(`(() => { const was = S; S = mergeSave(JSON.parse(${JSON.stringify(JSON.stringify(rich))})); const out = []; for (const [m, x, mon] of [['iron', 15, 'goblin'], ['mith', 35, 'skeleton'], ['ember', 65, 'wraith']]) { let lo = 0, hi = 1e8; while (hi - lo > 1) { const q = (lo + hi) / 2; S.skills.strength.xp = q; lvl('strength').L < x ? lo = q : hi = q; } S.skills.strength.xp = hi; const a = MONSTERS.find(z => z.id === mon), d = k => { S.load.strength = { mainHand: k + '_' + m }; return avgDmg('strength', a) * hitChance(a, 'strength') / weaponSpd('strength'); }; out.push([d('dagger') / d('sword'), Math.max(d('gsword'), d('baxe')) / d('sword')]); } S = was; return JSON.stringify(out); })()`, RP));
      ok('daggers: more damage than a sword, less than the best two-handed weapon', r.every(([d, g]) => d > 1.02 && d < g)); }
    /* gathering gloves: 1,000 Platinum each, double drops, the same XP */
    { const IT = R.G('ITEMS'), gl = Object.keys(IT).filter(id => IT[id].plat);
      ok('gloves: Fishing, Fletching and Crafting, 1,000 Platinum each, never sold and Logging, Mining, Cooking and Pickpocketing since 0.2.00', gl.length === 7 && gl.every(id => !IT[id].later) && gl.every(id => IT[id].plat === 1000 && IT[id].noSell));
      for (const id of gl) ok(`gloves: ${id} has to be paid for`, chk(rich, at(rich, s => { s.inv[id] = 1; s.plat -= 1000; })) && !chk(rich, at(rich, s => { s.inv[id] = 1; }), null) && !chk(rich, at(rich, s => { s.inv[id] = 1; s.plat -= 100; }), null));
      const run = on => JSON.parse(vm.runInContext(`(() => { const was = S; S = JSON.parse(${JSON.stringify(JSON.stringify(rich))}); S.act = { skill: 'fishing', action: 'f_herring' }; S.inv.worm_bait = 500; S.inv.fish_pole = 1; S.load.fishing = { mainHand: 'fish_pole' }; if (${on}) { S.inv.fish_gloves = 1; S.load.fishing.hands = 'fish_gloves'; } const x0 = S.skills.fishing.xp, r = grant(action(), 100); const o = { n: r.n, x: S.skills.fishing.xp - x0, left: S.inv.worm_bait }; S = was; return JSON.stringify(o); })()`, RP)), g0 = run(false), g1 = run(true);
      ok('gloves: twice as much, for the same XP and bait', g0.n > 0 && g1.n === g0.n * 2 && g1.x === g0.x && g1.left === g0.left); }
    ok('upgrades: saying it was paid in coins without paying is turned down', !chk(rich, at(rich, s => { s.assistOwn = 1; s.stats.platCoins = 250000; }), null));
    ok('upgrades: paying too little is turned down', !chk(rich, at(rich, s => { s.assistOwn = 1; s.plat -= 100; }), null));
    ok('upgrades: everything at once, paid both ways, is fine', chk(rich, at(rich, s => { for (const k in all) all[k][1](s); s.plat -= 3150; s.coins -= 3e6; s.stats.platCoins = 3e6; })));
    const owner = at(rich, s => { for (const k in all) all[k][1](s); s.stats.platCoins = 700000; });
    ok('upgrades: starting over is fine', chk(owner, fresh)); ok('upgrades: owning them already changes nothing', chk(owner, at(owner, s => { s.stats.played += 20; })));
    { const p2 = at(rich, s => { s.perfUp = 2; }); ok('upgrades: the third Perfect hits upgrade costs 1,000', chk(p2, at(p2, s => { s.perfUp = 3; s.plat -= 1000; })) && !chk(p2, at(p2, s => { s.perfUp = 3; s.plat -= 250; }), null));
      const old = at(rich, s => { delete s.mig.gift102; }), got = at(old, s => { s.mig.gift102 = 1; s.perfUp = 1; });
      ok('upgrades: the free first Perfect hits upgrade is fine, once, and only the first', chk(old, got) && !chk(old, at(got, s => { s.perfUp = 2; }), null) && !chk(got, at(got, s => { s.perfUp = 2; }), null)); }
    ok('upgrades: text or negative numbers are turned down', !chk(rich, at(rich, s => { s.qslots = '5'; }), null) && !chk(rich, at(rich, s => { s.bagCap = -1; }), null)); }
  /* 0.1.70i: Homestead levels */
  { const { checkHome, buildings } = require('./home'), { itemsValue } = require('./check'), none = { xp: 0, wealth: 0, plat: 0 }, H = 3600e3, now = Date.now(), forge = buildings().find(b => b.id === 'forge'), xp = L => vm.runInContext(`xpTo(${L})`, c);
    const go = (a, b, mins, l = none) => { const x = lim(a, b); x.home = checkHome(a, b, now - mins * 60e3, now); return checkSave(a, b, mins * 60, l, now, x); };
    const own = at(fresh, s => { for (const k in s.skills) s.skills[k].xp = xp(60); s.coins = 1e6; s.home = { home: 5, forge: 5 }; for (const b of buildings()) for (const x of b.L) for (const id in x.cost) s.inv[id] = 1e5; });
    const L6 = forge.L[5], pay = (s, x) => { s.coins -= x.coins; for (const id in x.cost) s.inv[id] -= x.cost[id]; }, job = (start, x = L6, to = 6) => ({ to, start, end: start + x.ms, coins: x.coins, cost: { ...x.cost } });
    const started = m => at(own, s => { pay(s, L6); s.hbuild = { forge: job(now - m * 60e3) }; }), done = s0 => at(s0, s => { s.hbuild = {}; s.home.forge = 6; });
    ok('home: starting a build is fine', go(own, started(0), 1).ok);
    ok('home: finishing it when its time is up is fine', go(started(60), done(started(60)), 1).ok);
    ok('home: started and finished between two saves is fine', go(own, done(started(60)), 60).ok);
    ok('home: finishing hours early is turned down', !go(at(started(0), s => { s.hbuild.forge.end = now + 5 * H; }), done(started(0)), 1, null).ok);
    ok('home: ...unless the rest was paid for', go(at(started(0), s => { s.hbuild.forge.end = now + 5 * H; }), at(done(started(0)), s => { s.coins -= 5000; s.stats.rushed = 5000; }), 1).ok);
    ok('home: saying it was paid for without paying is turned down', !go(at(started(0), s => { s.hbuild.forge.end = now + 500 * H; }), at(done(started(0)), s => { s.stats.rushed = 5e5; }), 1, null).ok);
    ok('home: a level from nowhere is turned down', !go(own, at(own, s => { s.home.forge = 29; }), 1, null).ok && !go(own, at(own, s => { s.home.forge = 29; }), 60 * 24 * 30).ok);
    ok('home: a level with its refund kept is turned down', (() => { const L29 = forge.L[28], o = at(own, s => { s.home.forge = 28; s.skills.smithing.xp = xp(70); }), st = at(o, s => { pay(s, L29); s.hbuild = { forge: job(now - 9 * H, L29, 29) }; });
      return go(st, at(st, s => { s.hbuild = {}; s.home.forge = 29; }), 1).ok && !go(st, at(o, s => { s.home.forge = 29; }), 1).ok; })());
    ok('home: a build that\'s too short, too cheap or skips levels is turned down', !go(own, at(started(0), s => { s.hbuild.forge.end = now; }), 1).ok && !go(own, at(own, s => { s.hbuild = { forge: { ...job(now), coins: 0, cost: {} } }; }), 1).ok && !go(own, at(own, s => { s.hbuild = { forge: job(now, forge.L[28], 29) }; }), 1, null).ok);
    ok('home: moving a build\'s end closer is turned down', !go(started(0), at(started(0), s => { s.hbuild.forge.end -= 15 * 60e3; }), 1, null).ok);
    ok('home: a level their skill can\'t have yet is turned down', !go(at(own, s => { s.skills.smithing.xp = 0; }), at(done(started(60)), s => { s.skills.smithing.xp = 0; }), 60).ok);
    const tiers = at(own, s => { s.home = { home: 2, forge: 2 }; delete s.mig.hlv155; }), after = at(own, s => { s.home = { home: 10, forge: 10 }; });
    ok('home: a save from before levels existed loads fine', go(tiers, after, 60).ok);
    ok('home: starting over is fine', go(started(0), fresh, 1).ok);
    const { achPoints } = require('./ach'), all = Object.fromEntries(R.G('ACHIEVEMENTS').map(a => [a.id, 'claimed'])), real = achPoints(null, at(own, s => { s.ach = { log10: 'claimed', log20: 'claimed' }; }));
    ok('points: earned ones count', real.ap === 25 && !real.unmet.length);
    const fakeS = at(fresh, s => { s.ach = all; }), f1 = achPoints(fresh, fakeS), f2 = achPoints(fakeS, fakeS, f1.unmet);
    ok('points: made-up ones don\'t, now or on the next save', f1.unmet.length > 100 && f1.ap === f2.ap && f2.ap < 700);   // only the ones held for a moment (full sets and the like) count unchecked
    ok('points: ones from an earlier save still count', achPoints(fakeS, fakeS).ap > 4000); }
  /* 0.1.70g: a new account's first save */
  { const { checkFirst } = require('./first'), at0 = Date.UTC(2026, 11, 21), xp = L => vm.runInContext(`xpTo(${L})`, c), H = 3600, blank = JSON.parse(vm.runInContext('JSON.stringify(fresh())', c));
    const first = f => checkFirst(at(blank, f), at0);
    ok('first save: a brand-new player is fine', first(() => {}).ok);
    ok('first save: a guest with an hour of play is fine', first(s => { s.stats.played = H; s.skills.logging.xp = xp(12); s.coins = 3000; }).ok);
    ok('first save: a guest who idled 60 hours to level 60 with rewards is fine', first(s => { s.stats.played = 8 * H; s.stats.away = 60 * H; s.skills.logging.xp = xp(60); s.skills.fletching.xp = xp(40); s.coins = 400000; s.qstep = 20; s.plat = 200; }).ok);
    ok('first save: every skill at 70 in 10 seconds is held', !first(s => { s.stats.played = 10; for (const k in s.skills) s.skills[k].xp = xp(70); }).ok);
    ok('first save: a billion coins is held', !first(s => { s.stats.played = 5 * H; s.coins = 1e9; }).ok);
    ok('first save: 100,000 Platinum is held', !first(s => { s.stats.played = 50 * H; s.plat = 1e5; }).ok);
    ok('first save: a guest with upgrades they could afford is fine', first(s => { s.stats.played = 10 * H; s.qstep = 20; s.qslots = 1; s.bagCap = 75; s.plat = 5; }).ok);
    ok('first save: 200 Inventory upgrades out of nowhere is held', !first(s => { s.stats.played = 10 * H; s.bagCap = 5050; }).ok);
    ok('first save: 1,000 hours played is held', !first(s => { s.stats.played = 1000 * H; }).ok); }
  const ach = R.G('ACHIEVEMENTS').find(a => a.id && !a.hidden && R.G('platOf')(a) >= 11);
  const fake = at(fresh, s => { s.ach = { ...(s.ach || {}), [ach.id]: 'claimed' }; s.plat = (s.plat || 0) + R.G('platOf')(ach); });
  ok('rules: an achievement that isn\'t met pays nothing', !checkSave(fresh, fake, 60, null, Date.now(), lim(fresh, fake)).ok);
  const coins = at(fresh, s => { s.coins = (s.coins || 0) + 200000; });
  ok('rules: +200k coins for a new player is turned down', !checkSave(fresh, coins, 60, null, Date.now(), lim(fresh, coins)).ok);
  const prize = at(fresh, s => { s.prz = { w2970: 1 }; s.plat = (s.plat || 0) + 30; });
  ok('rules: a real 1st place pays its prize', checkSave(fresh, prize, 60, null, Date.now(), { ...lim(fresh, prize), rw: R.rewards(fresh, prize, (id, p) => id === 'w2970' && p === 1) }).ok);
  ok('rules: a made-up 1st place does not', !checkSave(fresh, prize, 60, null, Date.now(), { ...lim(fresh, prize), rw: R.rewards(fresh, prize, () => false) }).ok);
}
/* 0.1.109: the slower pace: every action keeps what it gave before for the limits, and they still go by it */
{ const vm = require('vm'), c = require('./rules').ctx(), all = vm.runInContext("SKILLS.flatMap(s => s.actions || []).filter(a => !a.dun && a.xp).map(a => [a.id, a.xp, a.xpWas])", c), g = require('./replay').ctx(), now = Object.fromEntries(vm.runInContext("SKILLS.flatMap(s => s.actions || []).filter(a => !a.dun && a.xp).map(a => [a.id, a.xp])", g));
  ok('pace: the limits go by the XP from before', all.length > 100 && all.every(([id, x, w]) => x === w && now[id] <= w) && now.redwood < all.find(a => a[0] === 'redwood')[1] * .5, JSON.stringify(all.filter(([id, x, w]) => x !== w || now[id] > w).slice(0, 5))); }
/* 0.1.111: Crafting: out since 0.2.00, and its recipes hold together */
{ const vm = require('vm'), fs = require('fs'), path = require('path'), g = require('./replay').ctx(), run = x => vm.runInContext(x, g), A = run('CRAFT_ACTIONS'), I = run('ITEMS'), root = path.join(__dirname, '..');
  ok('crafting: out, with armor to make and sell but nothing to wear yet, and nothing of Dexterity', run('CR_LIVE') && (run('DEX_LIVE') || run("SKILL.crafting.actions.length === 29 && !SKILL.crafting.actions.some(a => a.id === 'cr_quiver') && Object.keys(HIDE_GEAR).length === 25 && Object.keys(HIDE_GEAR).every(i => ITEMS[i].type === 'resource' && !ITEMS[i].slot && !ITEMS[i].stats && ITEMS[i].value > 0 && sellValue(i) === ITEMS[i].value && COLLECT.includes(i) && /once Dexterity comes out/.test(ITEMS[i].desc)) && SKILL.dexterity.soon && !SKILL.fletching.actions.some(a => /Bolts|Crossbows/.test(a.group) || a.id === 'fl_xstring') && !COLLECT.some(i => /^(xbow|limbs|fl_bolt|fl_stock|cross_string|hunter_quiver)/.test(i))")));
  ok('crafting: the armor turns into gear with Dexterity, sells for the same, and turns back', run("(() => { try { craftLinks(true, true); const a = ITEMS.tunic_bear, on = a.slot === 'body' && a.skill === 'dexterity' && a.stats.def > 0, v = sellValue('tunic_bear'); craftLinks(true, false); return on && v === sellValue('tunic_bear') && !a.slot; } finally { craftLinks(CR_LIVE, DEX_LIVE); } })()"));
  { const go = (on, act, n) => JSON.parse(run(`(() => { const was = S, r0 = Math.random; let z = 7; Math.random = () => (z = z * 16807 % 2147483647) / 2147483647; S = fresh(); craftLinks(true); S.skills.pickpocketing.xp = xpTo(70); S.act = { skill: 'pickpocketing', action: '${act}' }; if (${on}) { S.inv.pick_gloves = 1; S.load.pickpocketing = { hands: 'pick_gloves' }; } const a = action(), x0 = S.skills.pickpocketing.xp, w = dropWorth(a, 'pickpocketing'); let n = 0, e = {}, two = 0; const C = ${n}; for (let i = 0; i < 20000 / C; i++) { const r = grant(a, C); n += r.n; r.extra.forEach(k => e[k.id] = (e[k.id] || 0) + k.n); if (r.twice) two++; } const o = { n, e, two, w, x: S.skills.pickpocketing.xp - x0 }; S = was; Math.random = r0; craftLinks(CR_LIVE, DEX_LIVE); return JSON.stringify(o); })()`));
    const a = go(0, 'pp_jewel', 1), b = go(1, 'pp_jewel', 1), c = go(1, 'pp_jewel', 100), g0 = go(0, 'pp_gem', 1), g = go(1, 'pp_gem', 1), N = (x, y, t, d = .03) => Math.abs(x / y - t) < d, J = 'jw_ring_silver_opal';
    ok('thief gloves: double loot 1 time in 10, live and away, coins and goods, the same XP', N(b.n, a.n, 1.1) && N(c.n, a.n, 1.1) && N(b.e[J], a.e[J], 1.1, .09) && N(c.e[J], a.e[J], 1.1, .09) && N(g.e.gem_opal, g0.e.gem_opal, 1.1, .09) && N(b.two, 20000, .1) && a.two === 0 && a.x === b.x && N(b.w, a.w, 1.1), JSON.stringify([a.n, b.n, c.n, a.e[J], b.e[J], c.e[J], b.two])); }
  ok('new targets: all there, and Farming\'s are locked', run("MARKS[0].name === 'Townsfolk' && MARKS.map(m => m.lvl).join() === '1,5,10,15,20,25,30,40,50,55,60,70' && ['pp_farmer', 'pp_seed', 'pp_potion'].every(k => MARKS.find(m => m.id === k).soon) && ['pp_jewel', 'pp_noble', 'pp_leather'].every(k => !MARKS.find(m => m.id === k).soon) && SKILL.pickpocketing.actions === MARKS"));
  ok('new tools and outfits: all there', run("SKILL.smithing.actions.filter(a => /^f_(knife|needle)_/.test(a.id)).length === 4 && ['knife_steel', 'knife_star', 'needle_steel', 'needle_star', 'fish_vest', 'jewel_apron', 'fletch_apron', 'craft_apron', 'craft_hat', 'wood_gloves'].every(id => COLLECT.includes(id) && !ITEMS[id].soon)"));
  ok('crafting: 4 leathers, 25 pieces and the quiver, all with real materials', A.length === 30 && new Set(A.map(a => a.id)).size === 30 && A.every(a => I[a.drop] && a.base === 1 && a.xp > 0 && Object.keys(a.inputs).every(i => I[i])));
  { const go = on => JSON.parse(run(`(() => { const was = S; S = fresh(); craftLinks(true); S.act = { skill: 'crafting', action: 'cr_wolf' }; Object.assign(S.inv, { needle_bone: 1, wolf_pelt: 500, cured_wolf: 500, sinew: 500, stitch_gloves: 1 }); S.load.crafting = { mainHand: 'needle_bone', hands: ${on} ? 'stitch_gloves' : null }; const r = grant(action(), 100), o = [r.n, r.x, S.inv.wolf_pelt]; S.act.action = 'cr_hood_wolf'; o.push(grant(action(), 50).n, S.inv.cured_wolf); craftLinks(CR_LIVE, DEX_LIVE); S = was; return JSON.stringify(o); })()`)), a = go(false), b = go(true);
    ok('crafting gloves: 2 leather a hide for the same XP and hides, one of each piece as before', a.join() === [100, a[1], 400, 50, 500].join() && b.join() === [200, a[1], 400, 50, 600].join(), a + ' ' + b); }
  { const go = (on, act) => JSON.parse(run(`(() => { const was = S; S = fresh(); craftLinks(true); S.act = { skill: 'fletching', action: '${act}' }; const A = action(); Object.assign(S.inv, { knife_bronze: 1, fletch_gloves: 1 }); for (const i in A.inputs) S.inv[i] = 9999; S.load.fletching = { mainHand: 'knife_bronze', hands: ${on} ? 'fletch_gloves' : null }; const r = grant(A, 10), o = [r.n, r.x, ...Object.keys(A.inputs).map(i => S.inv[i])]; craftLinks(CR_LIVE, DEX_LIVE); S = was; return JSON.stringify(o); })()`));
    const bad = [['fl_shafts', 2], ['fl_headless', 2], ['fl_steel', 2], ['fl_bshafts', 2], ['fl_b_mith', 2], ['fl_string', 1], ['fl_oak', 1], ['fl_x_iron', 1], ['fl_sinew_wolf', 1]].filter(([id, k]) => { const [n, ...x] = go(false, id), [m, ...y] = go(true, id); return m !== n * k || x.join() !== y.join(); });
    ok('fletching gloves: twice the shafts, arrows and bolts for the same XP and materials, nothing else', !bad.length, JSON.stringify(bad)); }
  ok('bolts: 7 metals and shafts, the same XP and time as arrows', run('BOLT_ACTIONS').length === 8 && run('BOLT_ACTIONS').every(b => { const k = run(`SKILL.fletching.actions.find(a => a.id === '${b.like}')`); return b.xp === k.xp && b.swings === k.swings && b.lvl === k.lvl && b.dq === k.dq && I[b.drop] && Object.keys(b.inputs).every(i => I[i]); }) && (run('DEX_LIVE') || !run("SKILL.fletching.actions.some(a => a.group === 'Bolts')")));
  ok('crafting: every picture is there', !fs.existsSync(path.join(root, 'art')) || [...A.map(a => I[a.drop]), ...run('BOLT_ACTIONS').map(a => I[a.drop]), I.needle_bone, I.needle_steel, I.stitch_gloves].every(it => fs.existsSync(path.join(root, it.look.iconImg))));
  /* 0.1.112: Dexterity */
  if (!run('DEX_LIVE')) ok('dexterity: hidden from players for now', run('SKILL.dexterity.soon') === true && !run("ITEMS.fl_yew_bow.slot") && run("ITEMS.fl_yew_bow.type") === 'resource' && !run("SKILL.fletching.actions.some(a => a.group === 'Crossbows')") && !run("DUN_FOES[0].extra.some(e => e.id === 'limbs_ebony')"));
  { const X = run('XBOW_ACTIONS'), all = [...X, ...run('LIMB_RECIPES')]; ok('dexterity: 8 stocks, 8 crossbows, 7 limbs, made from real things', X.length === 16 && all.length === 23 && all.every(a => I[a.drop] && a.xp > 0 && a.xpWas >= a.xp && Object.keys(a.inputs).every(i => I[i])));
    ok('dexterity: a crossbow never sells for more than about what went into it', run('XBOWS').every(([k]) => I['xbow_' + k].cost / 2 < 1.6 * Object.keys(X.find(a => a.id === 'fl_x_' + k).inputs).reduce((t, i) => t + I[i].value, 0)));
    ok('dexterity: every picture is there', !fs.existsSync(path.join(root, 'art')) || [...all.map(a => a.drop), 'fl_arrow_ebony', 'fl_bolt_ebony'].every(i => fs.existsSync(path.join(root, I[i].look.iconImg))));
    ok('dexterity: a better bow for every ten levels', ['shortbow', 'longbow', 'crossbow'].every(k => { const l = [...run('Object.values(BOW_GEAR)'), ...run('XBOWS').map(([m]) => I['xbow_' + m])].filter(b => b.wkind === k).sort((a, b) => a.req - b.req); return l.length === (k === 'crossbow' ? 8 : 6) && l.every((b, i) => !i || b.stats.atk > l[i - 1].stats.atk); })); }
  ok('crafting: every piece is better than the same piece of the set before it', run('CRAFT_SETS').every((s, i, l) => !i || (s.xp > l[i - 1].xp && s.def.every((d, k) => d >= l[i - 1].def[k] && s.acc[k] >= l[i - 1].acc[k] && d + s.acc[k] > l[i - 1].def[k] + l[i - 1].acc[k])))); }
/* 0.2.00: The Tanner's Trade (Crafting) is in its place after Into the Hills, The Hunter's Trade (Dexterity) waits for DEX_LIVE, and nobody loses theirs */
{ const vm = require('vm'), g = require('./replay').ctx(), run = x => vm.runInContext(x, g), dex = run('DEX_LIVE'), t = run('TAN_QUESTS').length, n = run('HUNT_QUESTS').length, at = run('HUNT_AT');
  const look = () => run("JSON.stringify([QUESTS.length, SKILL_QUEST, CASTLE_QUEST, QUEST_LINES.map(l => [l.id, l.start]), SKILLS.map(s => s.id)])"), was = look(), starts = "QUEST_LINES.every(l => QUESTS[l.start].id === l.quests[0].id)";
  if (!dex) ok('tanner story: in its place, and the bow quests are not there yet', t === 4 && run("QUESTS.slice(HUNT_AT, HUNT_AT + 5).map(q => q.id).join()") === 'ht1,ht2,ht3,ht6,fs1' && run(starts) && run("SKILL_QUEST.crafting") === at && run("SKILL_QUEST.dexterity") === undefined && !run("QUESTS.some(q => ['ht4', 'ht5', 'ht7'].includes(q.id)) || /bow|Dexterity/i.test(JSON.stringify(TAN_QUESTS))"));
  run('huntLinks(true)'); const on = look(); run('huntLinks(true)'); ok('hunter story: putting it in twice changes nothing', look() === on);
  ok('hunter story: both in the right place', n === 3 && run("QUESTS.slice(HUNT_AT, HUNT_AT + 8).map(q => q.id).join()") === 'ht1,ht2,ht3,ht6,ht4,ht5,ht7,fs1' && run(starts) && run("SKILL_QUEST.dexterity") === at + t);
  ok('hunter story: every reward and gift is a real thing', run("[...TAN_QUESTS, ...HUNT_QUESTS].every(q => Object.keys(q.prize || {}).every(i => ITEMS[i]) && Object.keys(q.xp || {}).every(s => SKILL[s])) && HUNT_MOVES.every(m => Object.keys(m.gift).every(i => ITEMS[i]))"));
  run('huntLinks(true, DEX_LIVE)'); ok('hunter story: taking it out puts everything back', look() === was);
  const all = t + (dex ? n : 0), mv = q => JSON.parse(run(`(() => { const s = { qstep: ${q}, mig: {} }; huntMove(s); huntMove(s); return JSON.stringify([s.qstep, s.hunter || 0]); })()`)).join();
  ok('tanner story: players past it keep their place and get the gift once, others play it', mv(at - 5) === [at - 5, 0].join() && mv(at) === [at, 0].join() && mv(at + 3) === [at + 3 + all, 1].join(), [mv(at - 5), mv(at), mv(at + 3)].join(' '));
  const R = require('./rules'), P = { ...JSON.parse(run('JSON.stringify(fresh())')), qstep: at + 3 }; delete P.mig.hunt; delete P.mig.hunt2; const N = JSON.parse(JSON.stringify(P)); N.mig.hunt = 1; if (dex) N.mig.hunt2 = 1; N.qstep += all; N.hunter = 2; const r = R.rewards(P, N, () => false), N2 = { ...N, qstep: N.qstep + 1 }, r2 = R.rewards(P, N2, () => false);
  ok('tanner story: moving along pays nothing but the gift, and the next quest still pays', r.plat === 0 && r.xp === 0 && r.coins > 0 && r.coins < 5000 && r2.coins > r.coins, JSON.stringify([r, r2])); }
/* 0.1.113a: daily quests for Dexterity and Crafting, and a queue that eats or rests before a fight instead of stopping */
{ const vm = require('vm'), { ctx, replay } = require('./replay'), g = ctx(), run = x => vm.runInContext(x, g), on = x => JSON.parse(run(`JSON.stringify((() => { const was = S, live = huntIn, liveB = bowIn; try { S = fresh(); huntLinks(true); craftLinks(true); S.qstep = 99; for (const k in S.skills) S.skills[k].xp = xpTo(45); S.skills.crafting = { xp: xpTo(45) }; ${x} } finally { craftLinks(CR_LIVE, DEX_LIVE); huntLinks(live, liveB); S = was; } })())`));
  const p = on("const f = () => dqPool().map(p => p.s); const a = f(); S.inv.fl_maple_short = 1; return [a, f()];");
  ok('daily quests: Crafting once it is open, Dexterity once you have a bow, Strength always', p[0].includes('crafting') && p[0].includes('strength') && !p[0].includes('dexterity') && p[1].includes('dexterity') && p[1].includes('strength'), JSON.stringify(p));
  const c = on("S.inv.fl_maple_short = 1; S.dq = { wk: dqWeek(), days: { 0: [{ s: 'dexterity', a: 'troll', n: 50, p: 0 }, { s: 'strength', a: 'wolf', n: 50, p: 0 }] }, seen: {}, sw: {}, full: {}, card: {} }; const l = S.dq.days[0]; l.forEach(dqSeen); const hit = (sk, id, n) => { S.act = { skill: sk, action: id }; grant(action(), n); dqTick(true); return l[0].p; }; return [hit('strength', 'troll', 20), hit('dexterity', 'troll', 20), (hit('dexterity', 'wolf', 10), l[1].p), dqText(l[0]), dqText({ s: 'crafting', a: 'cr_bear', n: 60 }), dqText({ s: 'crafting', a: 'cr_boots_bear', n: 80 })];");
  ok('daily quests: a Dexterity quest only counts what a bow beat, and they say what to do', c.join('|') === '0|20|10|Defeat 50 Trolls with Dexterity|Tan 60 Cured bear hides|Sew 80 Bear boots', c.join('|'));
  if (!run('DEX_LIVE')) ok('daily quests: Crafting for players, nothing of Dexterity yet', run("(() => { const w = S; S = fresh(); S.qstep = 60; for (const k in S.skills) S.skills[k].xp = xpTo(45); S.skills.crafting = { xp: xpTo(45) }; S.inv.fl_maple_short = 1; const r = dqPool().map(p => p.s); S = w; return !r.includes('dexterity') && r.includes('crafting') && r.includes('strength'); })()"));
  /* a hurt fighter with two fights queued and no food carries on */
  { const to = Date.now(), st = run(`(() => { const w = S; S = fresh(); S.qstep = 60; for (const k in S.skills) S.skills[k].xp = xpTo(30); S.inv.sword_steel = 1; S.load.strength.mainHand = 'sword_steel'; S.hp = 40; S.dq = { wk: dqWeek(), days: { 0: [{ s: 'strength', a: 'chicken', n: 30, p: 0 }, { s: 'strength', a: 'rat', n: 30, p: 0 }] }, seen: {}, sw: {}, full: {}, card: {} }; S.dq.days[0].forEach(dqSeen); S.act = { skill: 'logging', action: 'normal' }; S.on = false; afkGrant = true; S.tq = [{ sk: 'strength', id: 'chicken', mode: 'n', target: 30, done: 0, dq: { w: S.dq.wk, ds: [0], all: 1 } }]; tqStart(true); afkGrant = false; S.hp = 40; S.seen = ${to} - 3600e3; const j = JSON.stringify(S); S = w; return j; })()`), e = JSON.parse(replay(st, to));
    ok('task queue: low health and no food rests before the next fight instead of ending the queue', (e.stats.targets.chicken || 0) >= 30 && (e.stats.targets.rat || 0) >= 30, JSON.stringify(e.stats.targets)); } }
/* 0.1.113b: achievements for Crafting and Dexterity, and a picture for every achievement */
{ const vm = require('vm'), fs = require('fs'), path = require('path'), g = require('./replay').ctx(), run = x => vm.runInContext(x, g), root = path.join(__dirname, '..'), J = x => JSON.parse(run(`JSON.stringify((() => { const was = S; try { S = fresh(); ${x} } finally { S = was; } })())`));
  const mine = "ACHIEVEMENTS.filter(a => ['crafting', 'dexterity'].includes(a.cat) || ['q_hunt1', 'q_hunt2', 'q_side_quiver'].includes(a.id))", full = "S.skills.crafting = { xp: xpTo(80) }; S.skills.dexterity = { xp: xpTo(80) }; Object.assign(S.stats.acts, { crafting: 1e6, dexterity: 1e6 }); S.stats.shots = 1e6; S.stats.dexT = { vampire: 1e3, eb_king: 5 }; for (const a of CRAFT_ACTIONS) S.stats.targets[a.id] = 9; for (const i of ['needle_steel', 'hunter_quiver', 'xbow_ebony']) S.everHad[i] = 1; S.side = { quiver: { k: 3 } };";
  const n = J(`return ${mine}.length`), pl = J(`${full} return ${mine}.filter(a => a.progress() >= a.goal && !a.hidden).length`), dv = J(`${full} S.set.dev = true; return ${mine}.filter(a => !(a.progress() >= a.goal) || a.hidden).map(a => a.id)`), nw = J(`S.set.dev = true; return ${mine}.filter(a => a.progress() >= a.goal).map(a => a.id)`);
  ok('achievements: 39 for Crafting and Dexterity, all can be earned, none at the start', n === 39 && dv.filter(x => !/^q_hunt/.test(x)).length === 0 && nw.length === 0, JSON.stringify([n, dv, nw]));
  if (!run('DEX_LIVE')) ok('achievements: players see Crafting\'s, and nothing of Dexterity yet', pl > 10 && !run(`${mine}.some(a => !a.hidden && (a.cat === 'dexterity' || /quiver|q_hunt2/.test(a.id)))`), pl);
  const no = JSON.parse(run("JSON.stringify([...ACHIEVEMENTS, ...ACH_CATS].map(a => a.img).filter(Boolean))")).filter(p => !fs.existsSync(path.join(root, p))); ok('achievements: every picture is there', !fs.existsSync(path.join(root, 'art')) || !no.length, no.join(' ')); }
/* 0.1.113b: Double Feathers */
{ const vm = require('vm'), g = require('./replay').ctx(), f = (own, id = 'chicken') => vm.runInContext(`(() => { const w = S; S = fresh(); S.bagCap = 500; ${own ? 'S.featherOwn = 1;' : ''} S.act = { skill: 'strength', action: '${id}' }; const r = grant(action(), 4000), o = [S.inv.feather || 0, S.inv.small_bones || 0, S.inv.raw_chicken || 0]; S = w; return o.join(); })()`, g).split(',').map(Number), a = f(0), b = f(1);
  ok('double feathers: Chickens give twice as many, and nothing else changes', Math.abs(b[0] / a[0] - 2) < .08 && a[2] === b[2] && Math.abs(b[1] / a[1] - 1) < .1, a + ' / ' + b); }
/* 0.1.114: Rankings, the Collection Log and the Guide for Crafting and Dexterity */
{ const vm = require('vm'), { ctx } = require('./replay'), g = ctx(), run = x => vm.runInContext(x, g), live = run('CR_LIVE'), dex = run('DEX_LIVE'), { rankFields, perId } = require('./rank');
  /* XP from before they came out isn't XP gained this week, on the server and in the game */
  const now = Date.now(), D = new Date(now), wk = perId('week', Date.UTC(D.getUTCFullYear(), D.getUTCMonth(), D.getUTCDate() - (D.getUTCDay() + 6) % 7)), sv = (l, d) => ({ skills: { logging: { xp: l }, dexterity: { xp: d }, crafting: { xp: 100 } }, inv: {}, stats: {} });
  const a = rankFields(sv(6000, 9500), {}, { week: { id: wk, x: 5000, l: 20, resetAt: 0, fx: 1 } }, null, now, 0, sv(5500, 9000)), b = rankFields(sv(6000, 9900), {}, a.base, null, now, 0, sv(6000, 9500));
  const g0 = dex ? [1500, 1900] : [1000, 1000]; ok('rankings: this week counts new Crafting and Dexterity XP only', a.fields['g_' + wk] === g0[0] && b.fields['g_' + wk] === g0[1] && a.fields.x_crafting === 100 && a.fields.x_dexterity === (dex ? 9500 : undefined), JSON.stringify([a.fields['g_' + wk], b.fields['g_' + wk], a.fields.x_crafting, a.fields.x_dexterity]));
  const c = JSON.parse(run("JSON.stringify((() => { const was = S; try { craftLinks(false); S = fresh(); S.skills.logging.xp = 5000; S.skills.dexterity.xp = 9000; rkBase(); S.skills.logging.xp += 500; const o = [gained('week').x]; craftLinks(true); o.push(gained('week').x); S.skills.dexterity.xp += 70; o.push(gained('week').x); craftLinks(false); o.push(gained('week').x); return o; } finally { craftLinks(CR_LIVE, DEX_LIVE); S = was; } })())"));
  ok('rankings: the game counts it the same way', c.join() === '500,500,570,570', c.join());
  { const c = JSON.parse(run("JSON.stringify((() => { const was = S; try { craftLinks(false); S = fresh(); S.skills.logging.xp = 5000; S.skills.crafting = { xp: 7000 }; rkBase(); craftLinks(true, false); const o = [gained('week').x]; S.skills.crafting.xp += 90; o.push(gained('week').x); craftLinks(true, true); o.push(gained('week').x); return o; } finally { craftLinks(CR_LIVE, DEX_LIVE); S = was; } })())")); ok('rankings: Crafting on its own counts from the day it comes out', c.join() === '0,90,90', c.join()); }
  const col = on => JSON.parse(run(`JSON.stringify((() => { try { craftLinks(${on}); const o = {}; for (const [k, l] of colGroups()) { const S2 = COL_SECS[k]; o[k] = l.map(id => [id, S2 ? S2[1](id) || 'Other' : '']); } return [COLLECT.length, o, COL_GROUPS.map(g => g.name)]; } finally { craftLinks(CR_LIVE, DEX_LIVE); } })())`)), off = col(false), on = col(true), where = id => Object.entries(on[1]).flatMap(([k, l]) => l.filter(x => x[0] === id).map(x => k + ':' + x[1]))[0];
  ok('collection log: over 300 items once they are out, the same as before until then', on[0] > 320 && off[0] < 300 && !JSON.stringify(off).includes('hunter_quiver') && !JSON.stringify(off).includes('Crossbows'), on[0] + ' ' + off[0]);
  ok('collection log: everything new is in the right place', ['fl_yew_bow', 'fl_shortbow', 'xbow_ebony', 'tunic_bear', 'cured_wolf', 'fl_bolt_iron', 'fl_stock_oak', 'limbs_iron', 'hunter_quiver', 'needle_steel', 'fl_arrow_ebony', 'fl_bolt_shafts'].map(where).join() === 'bows:Longbows,bows:Shortbows,bows:Crossbows,armor:Bear,gather:Leather,bows:Bolts,bows:Parts,bows:Parts,bows:Other,tools:Steel,bows:Arrows,bows:Parts', ['fl_yew_bow', 'fl_shortbow', 'xbow_ebony', 'tunic_bear', 'cured_wolf', 'fl_bolt_iron', 'fl_stock_oak', 'limbs_iron', 'hunter_quiver', 'needle_steel', 'fl_arrow_ebony', 'fl_bolt_shafts'].map(where).join()); }
/* 0.1.113: every code file in index.html carries the right version and fingerprint (run tools/stamp.py before a release) */
{ const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
  if (fs.existsSync(path.join(root, 'index.html'))) { const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v, l = [...html.matchAll(/(?:src|href)="((?:js\/[\w.-]+\.js|styles\.css|story\.css))(\?[^"]*)?"/g)];
    const bad = l.filter(m => m[2] !== `?v=${ver}&amp;h=${require('crypto').createHash('sha256').update(fs.readFileSync(path.join(root, m[1]))).digest('hex').slice(0, 16)}`).map(m => m[1]);
    ok('release: every file in index.html has its version and fingerprint (tools/stamp.py)', l.length >= 25 && !bad.length, bad.join(', ')); } }
/* 0.1.113: side quests and the Hunter's Quiver */
{ const vm = require('vm'), g = require('./replay').ctx(), run = x => vm.runInContext(x, g), J = x => JSON.parse(run(`JSON.stringify((() => { const was = S; try { S = fresh(); craftLinks(true); ${x} } finally { craftLinks(CR_LIVE, DEX_LIVE); S = was; } })())`)), R = require('./rules');
  ok('side quests: every step counts something real, told by someone real', run("SIDE_QUESTS.every(q => NPCS[q.npc] && SKILL[q.sk] && CRAFT_ACTIONS.some(a => a.id === q.recipe && a.recipe === q.id) && q.steps.every(x => NPCS[x.npc] && x.goal > 0 && x.reward > 0 && (x.count[0] === 'crafting' ? CRAFT_ACTIONS : MONSTERS).some(a => a.id === x.count[1])))"));
  const mats = "Object.assign(S.inv, { needle_bone: 1, cured_bear: 100, troll_tusk: 100, ectoplasm: 100, bar_moon: 100, gem_diamond: 5 }); S.load.crafting = { mainHand: 'needle_bone' }; S.act = { skill: 'crafting', action: 'cr_quiver' };";
  const a = J(`${mats} const no = canMake(action()); S.side = { quiver: { k: 3, c: 0 } }; const can = canMake(action()), x0 = S.skills.crafting?.xp || 0; S.skills.crafting ||= { xp: 0 }; const r = grant(action(), 5); return [no, can, S.inv.hunter_quiver, S.inv.cured_bear, canMake(action()), CRAFT_ACTIONS.find(a => a.id === 'cr_quiver').xp, sellValue('hunter_quiver')];`);
  ok('quiver: needs the recipe, is made once, and gives 4,000 XP', a.slice(0, 5).join() === '0,1,1,75,0' && Math.abs(a[5] - 4000) < 5 && a[6] === 0, a.join());
  const b = J("S.side = { quiver: { k: 0, c: 0 } }; sideCount('strength', 'skeleton', 9); const s0 = S.side.quiver.c; sideCount('dexterity', 'skeleton', 9); sideCount('dexterity', 'vampire', 9); const s1 = S.side.quiver.c; sideCount('dexterity', 'skeleton', 900); return [s0, s1, S.side.quiver.c, S.side.quiver.k];");
  ok('side quests: only the right thing counts, and only with the right skill', b.join() === '0,9,75,0', b.join());
  const back = J("return [0, 1, 2, 3, 4, 5, 9, -2, 'x'].map(q => { S.quiver = q; S.inv.hunter_quiver = 1; return quiverBack(); }).concat((S.inv.hunter_quiver = 0, quiverBack()))"); ok('quiver: 25% to 75% comes back, nothing without it', back.join() === '0.25,0.35,0.45,0.55,0.65,0.75,0.75,0.25,0.25,0', back.join());
  const used = q => J(`S.skills.dexterity = { xp: xpTo(50) }; S.hp = 1e9; S.act = { skill: 'dexterity', action: 'slime' }; S.load.dexterity = { mainHand: 'fl_shortbow' }; S.inv.fl_shortbow = 1; S.inv.fl_arrow_iron = 1e6; S.inv.hunter_quiver = ${q == null ? 0 : 1}; S.quiver = ${q || 0}; fightPart(action(), 36000); return 1e6 - S.inv.fl_arrow_iron;`), n0 = used(null);
  ok('quiver: time away uses that much less ammo', n0 > 1000 && Math.abs(used(0) / n0 - .75) < .01 && Math.abs(used(5) / n0 - .25) < .01, [n0, used(0), used(5)].join());
  const P = JSON.parse(run('JSON.stringify(fresh())')), w = (k, x) => { const N = JSON.parse(JSON.stringify(P)); N.side = { quiver: { k, c: 0 } }; return R.rewards(P, N, () => false); }, all = w(3), junk = w('9e9'), neg = w(-5);
  ok('side quests: the server allows what they pay and no more', w(1).coins === 5000 && w(1).plat === 0 && all.coins === 20000 && all.xp === 9000 && all.plat === 10 && junk.coins === 20000 && neg.coins === 0, JSON.stringify([w(1), all, junk, neg]));
  ok('quiver: the server knows the upgrade prices', JSON.stringify(require('./check').UPGRADES.quiver) === run('JSON.stringify(QUIVER_PRICES)'));
  if (!run('DEX_LIVE')) ok('side quests: hidden from players for now', run("(() => { const w = S; S = fresh(); S.qstep = 60; const r = SIDE_QUESTS.some(sideShown) || COLLECT.includes('hunter_quiver'); S = w; return !r; })()")); }
/* 0.1.110: the quick start. Low levels go at the old speed, tiers keep their order, and Corin's 3 opals still reach level 5 for the ring */
{ const vm = require('vm'), g = require('./replay').ctx(), run = x => vm.runInContext(x, g), near = (a, b) => Math.abs(a / b - 1) < .06;
  const at = (sk, a, L) => run(`SKILL.${sk}.actions.find(a => a.id === '${a}').xp * (1 + quickAt('${sk}', ${L}))`), was = (sk, a) => run(`SKILL.${sk}.actions.find(a => a.id === '${a}').dq`);
  ok('quick start: full speed until level 20, gone by 35', [['logging', 'oak', 20], ['mining', 'iron', 12], ['pickpocketing', 'pp_gem', 20]].every(([s, a, L]) => near(at(s, a, L), was(s, a))) && run("['logging','smithing','strength','jewel'].every(s => quickAt(s, 35) === 0 && quickAt(s, 80) === 0)"));
  ok('quick start: 3 cut opals and the story reach Jewelcrafting 5', 3 * at('jewel', 'jc_cut_opal', 1) + run("QUESTS.find(q => q.id === 'js2').xp.jewel") >= run('xpTo(5)'));
  const qs = (xp, n, u) => run(`(() => { const w = S; S = fresh(); S.skills.logging.xp = ${xp}; const r = quickSum('logging', ${n}, ${u}, 1 + quickAt('logging', lvl('logging').L)); S = w; return r; })()`);
  ok('quick start: a long time away fades it level by level', near(qs(0, 10, 10), 150) && near(qs(run('xpTo(40)'), 1000, 90), 90000) && qs(0, 1e5, 60) > 6e6 && qs(0, 1e5, 60) < 6.6e6, [qs(0, 10, 10), qs(0, 1e5, 60)].join(' ')); }
/* 0.1.109d: daily quests for things of about the same level pay about the same, whichever skill they're for */
{ const vm = require('vm'), g = require('./replay').ctx(), f = (s, a, n) => vm.runInContext(`dqReward({ s: '${s}', a: '${a}', n: ${n} }).xp`, g);
  ok('daily quests: Silver, Gold and bars pay properly', f('mining', 'silver', 130) > f('mining', 'mith', 130) * .8 && f('mining', 'gold', 80) > 6000 && f('smithing', 'r_gold', 110) > 9000 && f('smithing', 'r_silver', 110) > 9000 && f('smithing', 'r_mith', 130) > 10000,
    [f('mining', 'silver', 130), f('mining', 'gold', 80), f('smithing', 'r_gold', 110), f('smithing', 'r_silver', 110)].join(' ')); }
/* 0.1.69: catch-ups recorded in the game (Chrome) come out the same when the server works them out again */
{ const { replay, differences } = require('./replay'), recs = require('./fixtures/away.json');
  recs.forEach((r, i) => ok(`replay: recorded catch-up ${i + 1} matches`, differences(JSON.parse(r.end), JSON.parse(replay(r.start, r.to))).length === 0));
  /* 0.1.70d: a Homestead build that finished while away must not wipe out the time away */
  { const s = JSON.parse(recs[0].start), plain = JSON.parse(replay(JSON.stringify({ ...s, hbuild: {} }), recs[0].to));
    const built = JSON.parse(replay(JSON.stringify({ ...s, hbuild: { forge: { to: (s.home?.forge || 0) + 1, end: recs[0].to - 60e3, coins: 10 } } }), recs[0].to));
    ok('replay: a build finishing while away keeps the time away', built.stats.away - s.stats.away > 15 && built.stats.away === plain.stats.away && built.home.forge === (s.home?.forge || 0) + 1); }
  const r = recs[0], e = JSON.parse(r.end); e.skills.strength.xp += 50000;
  { const d = require('./fixtures/away_daily.json'), o = JSON.parse(replay(d.start, d.to)), st = JSON.parse(d.start);
    ok('replay: a whole day of daily quests in one queue slot matches', differences(JSON.parse(d.end), o).length === 0);
    ok('replay: queued daily quests get their materials first and finish', st.tq.length === 1 && !st.inv.bar_steel && o.tq.length === 0 && (o.stats.targets.f_sword_steel || 0) - (st.stats.targets.f_sword_steel || 0) === 80 && Object.values(o.inv).every(n => n >= 0)); }
  ok('replay: a catch-up with extra XP added is spotted', differences(e, JSON.parse(replay(r.start, r.to))).length > 0); }
/* 0.1.102: rotating events */
{ const { ctx, replay, differences } = require('./replay'), vm = require('vm'), R = require('./rules'), c = ctx(), run = x => vm.runInContext(x, c), H = 3600e3, D = 24 * H, T0 = Date.UTC(2026, 11, 25, 16);
  const slots = JSON.parse(run('JSON.stringify(Array.from({ length: 40 }, (_, k) => { const x = evSlot(k); return { id: x.id, from: x.from, to: x.to }; }))'));
  ok('events: 2 days each, one right after the other, always at 16:00 UTC', slots[0].from === T0 && slots[1].from === T0 + 4 * D && slots.slice(1).every((x, k) => x.to - x.from === 2 * D && x.from === slots[1].from + k * 2 * D && new Date(x.from).getUTCHours() === 16));
  const plan = JSON.parse(run('JSON.stringify(EV_PLAN[EV_PLAN.length - 1])')), N = plan.list.length, evs = JSON.parse(run('JSON.stringify(Object.entries(EVENTS).map(([k, e]) => [k, !!e.soon]))')), many = JSON.parse(run('JSON.stringify(Array.from({ length: 70 }, (_, k) => evSlot(k).id))'));
  ok('events: every one gets a turn, not always on the same days of the week', N % 7 !== 0 && new Set(plan.list).size === N - (run('DEX_LIVE') ? 1 : 0) && evs.every(([k, soon]) => plan.list.includes(k) === (!soon || run('DEX_LIVE'))) && many[plan.from] === many[plan.from + N], N);
  ok('events: what was already announced stays, and no skill has two in a row', many.slice(0, 5).join() === 'lumber,gems,hunt,catch,forge' && many.slice(4, 60).every((id, i) => { const n = many[i + 5], of = id => JSON.parse(run(`JSON.stringify(SKILLS.filter(s => s.actions && !s.soon && !EVENTS['${id}'].fx.luck && evPerk(EVENTS['${id}'], s.id)).map(s => s.id))`)); return !of(id).some(s => of(n).includes(s)); }), many.slice(0, 26).join());
  ok('events: the clock finds the right one', slots.every(x => run(`evNow(${x.from})?.id`) === x.id && run(`evNow(${x.to - 1})?.id`) === x.id && (x === slots[0] ? !run(`evNow(${x.to})`) : run(`evNow(${x.to}).k`) === slots.indexOf(x) + 1)) && !run(`evNow(${T0 - 1})`) && run(`evNext(3, ${T0 - 5 * D}).map(x => x.k).join()`) === '0,1,2' && run(`evNext(2, ${T0 + H}).map(x => x.k).join()`) === '1,2');
  const at = id => slots.find(x => x.id === id), base = JSON.parse(require('./fixtures/away.json').map(r => r.start).sort((a, b) => b.length - a.length)[0]);
  /* a strong save, away for 8 hours at one thing, ending at a chosen moment */
  const away = (sk, act, to, hours = 8, more = {}) => { const s = JSON.parse(JSON.stringify(base)); for (const k in s.skills) s.skills[k].xp = Math.max(s.skills[k].xp, run('xpTo(60)')); Object.assign(s, { on: true, act: { skill: sk, action: act }, seen: to - hours * H, tq: [], bless: { on: [] }, qstep: 999, dq: null, yule: null, hbuild: {}, assist: null }, more); for (const t of ['pick_steel', 'axe_steel', 'fish_pole2', 'fish_net', 'fish_pole', 'hammer_bronze']) if (run(`!!ITEMS['${t}']`)) s.inv[t] = 1; s.inv.fish_bait = 1e5; s.inv.worm_bait = 1e5; const a = JSON.stringify(s); return { s, a, o: JSON.parse(replay(a, to)) }; };
  const xp = r => (r.o.skills[r.s.act.skill].xp - r.s.skills[r.s.act.skill].xp), near = (a, b, t = .12) => Math.abs(a / b - 1) < t, quiet = T0 - 3 * D;
  const plain = away('logging', 'oak', quiet), on = away('logging', 'oak', at('lumber').from + 10 * H), half = away('logging', 'oak', at('lumber').from + 4 * H), other = away('logging', 'oak', at('gems').from + 10 * H);
  ok('events: 2x XP while away', near(xp(on) / xp(plain), 2), `${xp(plain)} ${xp(on)}`); ok('events: only for the hours it was on', near(xp(half) / xp(plain), 1.5), xp(half) / xp(plain)); ok('events: not in other events', near(xp(other) / xp(plain), 1));
  const yl = to => ({ yule: { day: 'x', start: to - 8 * H } }), Y = 2 * H; { const to = at('lumber').from + 10 * H, both = away('logging', 'oak', to, 8, yl(to)), q = away('logging', 'oak', quiet, 8, yl(quiet)); ok('events: never more than 2x together with Yuletide', near(xp(both) / xp(plain), 2) && near(xp(q) / xp(plain), 1.25), `${xp(both) / xp(plain)} ${xp(q) / xp(plain)}`); }
  const gems = r => Object.keys(r.o.inv).filter(i => /^gem_/.test(i)).reduce((t, i) => t + (r.o.inv[i] || 0) - (r.s.inv[i] || 0), 0), sum = (n, f) => Array.from({ length: n }, (_, i) => f(i)).reduce((a, b) => a + b, 0);
  const g0 = sum(6, i => gems(away('mining', 'coal', quiet - i * 7e5))), g1 = sum(6, i => gems(away('mining', 'coal', at('gems').from + 10 * H + i * 7e5))); ok('events: twice the gems', g0 > 20 && near(g1 / g0, 2, .3), `${g0} ${g1}`);
  const fishA = run("SKILL.fishing.actions.filter(a => !a.soon && a.lvl <= 40).pop().id"), fishI = run(`SKILL.fishing.actions.find(a => a.id === '${fishA}').drop`), fi = r => (r.o.inv[fishI] || 0) - (r.s.inv[fishI] || 0), f0 = away('fishing', fishA, quiet), f1 = away('fishing', fishA, at('catch').from + 10 * H); ok('events: twice the fish, the same XP', fi(f0) > 100 && near(fi(f1) / fi(f0), 2) && near(xp(f1) / xp(f0), 1), `${fi(f0)} ${fi(f1)}`);
  const p0 = away('pickpocketing', 'pp_man', quiet), p1 = away('pickpocketing', 'pp_man', at('thieves').from + 10 * H); ok('events: twice the coins from pockets', p0.o.coins - p0.s.coins > 500 && near((p1.o.coins - p1.s.coins) / (p0.o.coins - p0.s.coins), 2, .15), `${p0.o.coins - p0.s.coins} ${p1.o.coins - p1.s.coins}`);
  const bn = r => ['small_bones', 'bones', 'big_bones'].reduce((t, i) => t + (r.o.inv[i] || 0) - (r.s.inv[i] || 0), 0), b0 = away('strength', 'cow', quiet), b1 = away('strength', 'cow', at('candles').from + 10 * H); ok('events: twice the bones', bn(b0) > 100 && near(bn(b1) / bn(b0), 2, .15), `${bn(b0)} ${bn(b1)}`);
  /* 0.1.114: the new ones, each away for 8 hours inside it and outside it */
  { const got = (r, i) => (r.o.inv[i] || 0) - (r.s.inv[i] || 0), pair = (ev, sk, act, i, more = {}) => { const x = away(sk, act, quiet, 8, more), y = away(sk, act, at(ev).from + 10 * H, 8, more); return [got(x, i), got(y, i), xp(x), xp(y), x, y]; }, inv = o => ({ inv: { ...base.inv, ...o } });
    const o = pair('lode', 'mining', 'coal', 'coal'), b = pair('lode', 'smithing', 'r_bronze', 'bar_bronze', inv({ ore_copper: 1e5, ore_tin: 1e5, hammer_bronze: 1 })), q = pair('quills', 'fletching', 'fl_shafts', 'fl_shafts', inv({ log_normal: 1e5, knife_bronze: 1 }));
    ok('events: twice the ore, bars and arrows, for the same XP', [o, b, q].every(p => p[0] > 100 && near(p[1] / p[0], 2, .1) && near(p[3] / p[2], 1, .06)), JSON.stringify([o, b, q].map(p => p.slice(0, 4))));
    const w = pair('quills', 'logging', 'oak', 'log_oak'), fe = pair('feast', 'fishing', fishA, fishI), fc = pair('feast', 'cooking', 'c_ray', 'cooked_ray', inv({ raw_ray: 1e5 })), hw = away('logging', 'oak', at('quills').from + 4 * H);
    ok('events: 50% faster: more logs, fish and food, and more XP', [w, fe, fc].every(p => p[0] > 100 && near(p[1] / p[0], 1.5, .06) && near(p[3] / p[2], 1.5, .06)) && near(xp(hw) / w[2], 1.25, .04), JSON.stringify([w, fe, fc].map(p => p.slice(0, 4)).concat(xp(hw) / w[2])));
    ok('events: daily quests stay the same size when a skill is faster', run(`(() => { const a = SKILL.logging.actions.find(x => x.id === 'oak'), f = CLOCK.freeze; CLOCK.freeze = ${quiet}; const x = dqTime(a, 'logging'), s = swingT('logging'); CLOCK.freeze = ${at('quills').from + H}; const y = dqTime(a, 'logging'), z = swingT('logging'); CLOCK.freeze = f; return x === y && Math.abs(s / z - 1.5) < 1e-9; })()`));
    const c = pair('pilgrim', 'cooking', 'c_ray', 'cooked_ray', inv({ raw_ray: 1e5 })), m = pair('moonlit', 'pickpocketing', 'pp_man', 'x'), burnt = r => got(r, 'burnt_ray'); ok('events: nothing burns and nobody is caught', burnt(c[4]) > 20 && burnt(c[5]) === 0 && c[3] / c[2] > 1.95 && m[3] / m[2] > 1.52, JSON.stringify([burnt(c[4]), burnt(c[5]), c[3] / c[2], m[3] / m[2]]));
    const j = pair('moonlit', 'jewel', 'jc_cut_opal', 'gem_cut_opal', inv({ gem_opal: 1000 })); ok('events: half of the gems are kept', near(j[1] / j[0], 2, .15), j.slice(0, 2).join());
    const f = pair('pilgrim', 'faith', run("SKILL.faith.actions[0].id"), 'favor', inv({ small_bones: 2e4 })); ok('events: twice the Favor', f[0] > 0 && near(f[1] / f[0], 2, .1), f.slice(0, 2).join());
    if (run('DEX_LIVE')) { const h = pair('hunters', 'strength', 'cow', 'cowhide'), ar = pair('hunters', 'dexterity', 'cow', 'fl_arrow_iron', { inv: { ...base.inv, fl_maple_short: 1, fl_arrow_iron: 1e6 }, load: { ...base.load, dexterity: { mainHand: 'fl_maple_short' } } }); ok('events: twice the hides, and half the arrows back', near(h[1] / h[0], 2, .1) && near(ar[1] / ar[0], .5, .1), JSON.stringify([h.slice(0, 2), ar.slice(0, 4)])); } }
  ok('events: working it out twice gives the same', [on, half, f1, p1, b1].every(r => differences(r.o, JSON.parse(replay(r.a, r.s.seen + 8 * H))).length === 0));
  /* and the save check lets every event through, for the best things to do in it */
  const { checkSave } = require('./check'), { DEFAULTS } = require('./limits'), lim = (p, n) => { const a = R.bestRates(p), b = R.bestRates(n), rw = R.rewards(p, n, () => false); return { rates: { xp: Math.max(a.xp, b.xp), value: Math.max(a.value, b.value) }, rw, home: null, barXp: R.barXp(p, n) + R.matXp(p, n), matValue: R.matValue(p, n) }; };
  const bad = []; for (const x of slots.slice(0, 5 + N)) for (const [sk, act] of [['logging', 'yew'], ['mining', 'gold'], ['mining', 'silver'], ['mining', 'moon'], ['fishing', fishA], ['cooking', 'c_ray'], ['pickpocketing', 'pp_man'], ['pickpocketing', 'pp_food'], ['pickpocketing', 'pp_smith'], ['pickpocketing', 'pp_gem'], ['pickpocketing', 'pp_lady'], ['strength', 'troll'], ['strength', 'giant'], ['strength', 'cow']]) {
    if (!run(`!!SKILL['${sk}'].actions.find(a => a.id === '${act}' && !a.soon)`)) continue;
    const to = x.from + 30 * H, r = away(sk, act, to, 11), v = checkSave(r.s, r.o, 11 * 3600, null, to, lim(r.s, r.o), DEFAULTS); if (!v.ok) bad.push(`${x.id} ${sk} ${act}: ${v.why} ${JSON.stringify(v.detail)}`); }
  ok('events: honest saves pass the check in every event', !bad.length, bad.join(' | ')); }
/* 0.1.70c: limits kept in Firestore */
(async () => {
  const { DEFAULTS, readLimits, limitsReader } = require('./limits'), { limitsFor } = require('./check');
  const x = { rates: { xp: 100, value: 10 }, rw: { coins: 7, plat: 3 } }, L = limitsFor(x);
  ok('limits: the starting numbers match 0.1.70b', JSON.stringify(L) === JSON.stringify({ xp: { rate: 437.5, cap: 200000, refill: 200000, bonus: 0 }, wealth: { rate: 30, cap: 60000, refill: 25000, bonus: 7 }, plat: { rate: 0, cap: 10, refill: 4, bonus: 3 } }));
  const odd = readLimits({ ...DEFAULTS, xpRoom: 0, coinRoom: '5', platAllowance: NaN, xpRefill: 300000 });
  ok('limits: typos are ignored, good values are used', odd.ignored.join() === 'xpRoom,coinRoom,platAllowance' && odd.tune.xpRoom === 4.375 && odd.tune.xpRefill === 300000);
  const a = save(0, 0), b = save(0, 100000), xs = { rates: { xp: 1, value: 1 }, rw: { coins: 0, plat: 0 } };
  ok('limits: changing one changes the check', !checkSave(a, b, 20, null, now, xs, DEFAULTS).ok && checkSave(a, b, 20, null, now, xs, { ...DEFAULTS, coinAllowance: 200000 }).ok);
  const log = { warn() {}, error() {} };
  let doc = null, down = false, t = 0, reads = 0;
  const ref = { get: async () => { reads++; if (down) throw new Error('down'); return { exists: !!doc, data: () => doc }; }, create: async d => { doc = { ...d }; } };
  const get = limitsReader(ref, log, () => t);
  ok('limits: a missing document is made with the starting numbers', JSON.stringify(await get()) === JSON.stringify(DEFAULTS) && JSON.stringify(doc) === JSON.stringify(DEFAULTS));
  doc.xpRoom = 4; await get();
  ok('limits: only looked up every 5 minutes', reads === 1);
  t += 5 * 60e3; ok('limits: a change in the console is picked up', (await get()).xpRoom === 4);
  down = true; t += 5 * 60e3; ok('limits: if Firestore can\'t be read, the last good ones stay', (await get()).xpRoom === 4);

  /* ---------- the Inbox (0.1.97), on a small stand-in for the database ---------- */
  const { makeInbox, keepMarks, giftSum, newMarks } = require('./inbox');
  class HttpsError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
  const store = new Map(), made = new Map(); let T = 1e12, fail = false;
  const snapOf = p => ({ exists: store.has(p), id: p.split('/').pop(), data: () => (store.has(p) ? JSON.parse(JSON.stringify(store.get(p))) : undefined), createTime: { toMillis: () => made.get(p) || 0 } });
  const put = (p, v, o) => { if (!store.has(p)) made.set(p, T); store.set(p, JSON.parse(JSON.stringify(o?.merge ? { ...(store.get(p) || {}), ...v } : v))); };
  const docRef = p => ({ path: p, get: async () => { if (fail) throw new Error('down'); return snapOf(p); }, set: async (v, o) => put(p, v, o) });
  const col = (p, ord, lim, wh) => ({ doc: id => docRef(`${p}/${id}`), orderBy: (f, dir) => col(p, [f, dir], lim, wh), limit: n => col(p, ord, n, wh), select: () => col(p, ord, lim, wh), where: (f, o, v) => col(p, ord, lim, [f, v]),
    get: async () => { let l = [...store.keys()].filter(k => k.startsWith(p + '/') && !k.slice(p.length + 1).includes('/')).map(snapOf); if (wh) l = l.filter(x => x.data()[wh[0]] > wh[1]); if (ord) l = l.filter(x => x.data()[ord[0]] != null).sort((a, b) => (a.data()[ord[0]] - b.data()[ord[0]]) * (ord[1] === 'desc' ? -1 : 1)); return { docs: l.slice(0, lim || 1e9) }; } });
  const fdb = { doc: docRef, collection: p => col(p), getAll: async (...r) => r.filter(x => x.path).map(x => snapOf(x.path)), runTransaction: fn => fn({ get: r => r.get(), set: (r, v, o) => put(r.path, v, o) }), batch: () => { const q = []; return { set: (r, v, o) => q.push([r.path, v, o]), commit: async () => q.forEach(x => put(...x)) }; } };
  const box = makeInbox({ db: fdb, HttpsError, logger: { info() {}, warn() {}, error() {} }, now: () => T });
  const ask = (uid, data) => box.handle({ auth: uid ? { uid } : null, data }).then(r => r, e => ({ err: e.code || String(e), msg: e.message }));
  const me = 'devdev1', p1 = 'player1', p2 = 'player2', game0 = x => JSON.stringify({ coins: 0, plat: 0, mail: {}, ...x });
  put('admins/' + me, {}); for (const u of [me, p1, p2]) put('saves/' + u, { save: game0(), total: 20, updated: T });
  put('ranks/' + p1, { name: 'Ann' }); T += 1000;
  const KEY = n => 'k' + String(n).padStart(12, '0');
  ok('inbox: nobody signed out can use it', (await ask(null, { op: 'list' })).err === 'unauthenticated');
  for (const op of ['send', 'players', 'talks', 'talk', 'open', 'sent', 'unsend']) ok(`inbox: a player can't use ${op}`, (await ask(p1, { op, to: [p2], uid: p2, id: 'b' + KEY(1), key: KEY(1), title: 'x', body: 'hi', coins: 5 })).err === 'permission-denied');
  ok('inbox: a player can\'t start a conversation', (await ask(p1, { op: 'reply', body: 'hello', uid: p2, to: p2 })).err === 'failed-precondition' && ![...store.keys()].some(k => k.includes('/mail/')));
  ok('inbox: made-up requests are turned down', (await ask(p1, { op: 'constructor' })).err === 'invalid-argument' && (await ask(p1, { op: '__proto__' })).err === 'invalid-argument');
  await ask(me, { op: 'send', to: 'all', key: KEY(2), title: 'Thanks', body: 'Enjoy', coins: 90000, plat: 40, days: 7 }); await ask(me, { op: 'send', to: 'all', key: KEY(2), title: 'Thanks', body: 'Enjoy', coins: 90000, plat: 40, days: 7 });
  const l1 = await ask(p1, { op: 'list' });
  ok('inbox: a message to everyone arrives once, even if it was sent twice', l1.news.length === 1 && l1.news[0].coins === 90000 && l1.admin === false && l1.mine.length === 0);
  T += 1000; put('saves/newbie1', { save: game0(), total: 9, updated: T });
  ok('inbox: a gift is only for players who were already here', (await ask('newbie1', { op: 'list' })).news.length === 0 && (await ask('newbie1', { op: 'claim', id: 'b' + KEY(2) })).err === 'not-found');
  await ask(me, { op: 'send', to: 'all', key: KEY(3), title: 'Event', kind: 'event', body: 'Soon' });
  ok('inbox: announcements reach new players too', (await ask('newbie1', { op: 'list' })).news.map(m => m.kind).join() === 'event');
  for (const [k, v] of [['coins', -5], ['coins', 1.5], ['coins', 1e12], ['plat', 'lots'], ['plat', NaN]]) ok(`inbox: ${k} ${v} can't be sent`, (await ask(me, { op: 'send', to: [p1], key: KEY(4), body: 'x', [k]: v })).err === 'invalid-argument');
  ok('inbox: one unknown player and nothing is sent to anyone', (await ask(me, { op: 'send', to: [p1, 'nobody99'], key: KEY(5), body: 'x' })).err === 'not-found' && !store.has(`inbox/${p1}/mail/p${KEY(5)}`));
  T += 1000; const s1 = await ask(me, { op: 'send', to: [p1], key: KEY(6), body: 'Got a minute?\n<b>hi</b>', coins: 1000000, reply: true });
  const l2 = await ask(p1, { op: 'list' }), l3 = await ask(p2, { op: 'list' });
  ok('inbox: a private message only reaches that player', s1.sent === 1 && l2.mine.length === 1 && l2.open && l3.mine.length === 0 && !l3.open);
  ok('inbox: nobody else can claim it', (await ask(p2, { op: 'claim', id: 'p' + KEY(6) })).err === 'not-found');
  const c1 = await ask(p1, { op: 'claim', id: 'p' + KEY(6) }); ok('inbox: the right player can', c1.coins === 1000000 && c1.plat === 0);
  T += 3000; const r1 = await ask(p1, { op: 'reply', body: '  Sure!  ', uid: p2 });
  ok('inbox: they can answer, and only in their own conversation', r1.mine.length === 2 && r1.mine[1].from === 'player' && r1.mine[1].body === 'Sure!' && (await ask(p2, { op: 'list' })).mine.length === 0);
  ok('inbox: not too quickly', (await ask(p1, { op: 'reply', body: 'again' })).err === 'resource-exhausted');
  for (let i = 0; i < 25; i++) { T += 3000; await ask(p1, { op: 'reply', body: 'n' + i }); }
  ok('inbox: and not more than 20 times a day', store.get('inbox/' + p1).unread === 20);
  ok('inbox: a reply can\'t carry a gift', (await ask(p1, { op: 'claim', id: [...store.keys()].filter(k => k.startsWith(`inbox/${p1}/mail/`) && store.get(k).from === 'player')[0].split('/').pop() })).err === 'not-found');
  const ld = await ask(me, { op: 'list' }), tk = await ask(me, { op: 'talks' }), t1 = await ask(me, { op: 'talk', uid: p1 });
  ok('inbox: the developer sees the replies, and opening them marks them read', ld.replies === 20 && tk.talks[0].name === 'Ann' && tk.talks[0].unread === 20 && t1.list.length === 21 && store.get('inbox/' + p1).unread === 0);
  await ask(me, { op: 'open', uid: p1, on: false }); T += 864e5 * 2; ok('inbox: closed means closed', (await ask(p1, { op: 'reply', body: 'hey' })).err === 'failed-precondition');
  ok('inbox: the developer can list players', (await ask(me, { op: 'players' })).players.length === 4);
  { const old = [p1, p2].map(u => [u, store.get('saves/' + u)]), sv = s => JSON.stringify({ ...JSON.parse(game0()), stats: s });
    put('saves/' + p1, { ...old[0][1], save: sv({ targets: { eb_knight: 1400, eb_king: 100 }, loot: { eb_knight: { helm_ebony: 2, plate_ebony: 1, gem_ruby: 30, bones: 1400 }, eb_king: { sword_ebony: 5 } } }) });
    put('saves/' + p2, { ...old[1][1], save: 'not a save' });
    const r = await ask(me, { op: 'drops' }), x = r.rows?.[0];
    ok('drop check: adds up each player who has been in the castle, and skips unreadable saves', r.rows?.length === 1 && x.kn === 1400 && x.ki === 100 && x.dk === 3 && x.di === 5 && x.ru === 30 && x.me === false && !('uid' in x));
    ok('drop check: only for the developer', /permission-denied/.test((await ask(p1, { op: 'drops' })).err) && !(await ask('', { op: 'drops' })).rows);
    for (const [u, v] of old) put('saves/' + u, v); }
  /* the save check: exactly the gift's worth goes through */
  { const base = save(0, 0), mk = (id, coins, plat = 5) => ({ ...save(0, coins), plat, mail: { [id]: 1 } }), id = 'p' + KEY(6), t0 = 1e12;
    const chk = async (uid, prev, next, since = 1) => { const g = giftSum(prev, next, await box.giftsFor(uid, prev, next, since)); return checkSave(prev, next, 20, null, t0, { rates: { xp: 1, value: 1 }, rw: { coins: g.coins, plat: g.plat } }).ok; };
    ok('inbox save: a claimed gift is accepted', await chk(p1, base, mk(id, 1000000)));
    ok('inbox save: the same coins without it aren\'t', !(await chk(p1, base, save(0, 1000000))));
    ok('inbox save: nor with more on top', !(await chk(p1, base, mk(id, 1200000))));
    ok('inbox save: nor with someone else\'s gift', !(await chk(p2, base, mk(id, 1000000))));
    ok('inbox save: nor with a made-up one', !(await chk(p1, base, mk('p' + KEY(99), 1000000))));
    ok('inbox save: nor a second time', !(await chk(p1, { ...base, mail: { [id]: 1 } }, mk(id, 1000000))));
    ok('inbox save: Platinum too', await chk(p1, base, mk('b' + KEY(2), 90000, 45)) && !(await chk(p1, base, mk('b' + KEY(2), 90000, 90))));
    ok('inbox save: a gift from before the account existed doesn\'t count', !(await chk('newbie1', base, mk('b' + KEY(2), 90000, 45), T)));
    const gone = { ...base, mail: {} }; ok('inbox save: a claimed mark can\'t be removed', keepMarks(mk(id, 0), gone).length === 1 && gone.mail[id] === 1 && newMarks(mk(id, 0), gone).length === 0);
    fail = true; ok('inbox save: if gifts can\'t be looked up it fails loudly', await box.giftsFor(p1, base, mk(id, 5), 1).then(() => false, () => true)); fail = false; }
  store.get('saves/' + p1).save = game0({ mail: { ['p' + KEY(6)]: 1 } }); ok('inbox: a claimed gift can\'t be claimed again', (await ask(p1, { op: 'claim', id: 'p' + KEY(6) })).had === true);
  await ask(me, { op: 'unsend', id: 'b' + KEY(3) }); ok('inbox: a message to everyone can be taken back', (await ask('newbie1', { op: 'list' })).news.length === 0);
  put('bans/' + p2, {}); ok('inbox: a banned player can\'t use it', (await ask(p2, { op: 'list' })).err === 'permission-denied');
  { const T = require('./rules').G('earnedTitle'), list = require('./rules').G('TITLES').filter(t => t.ach), A = require('./rules').G('ACHIEVEMENTS');
    ok('titles: every earned title has a real achievement', list.length > 0 && list.every(t => A.some(a => a.id === t.ach)));
    ok('titles: shown when earned, not without the achievement or when it was refused', T({ title: 'slayer2', ach: { kill100k: 'claimed' } }, []) === 'slayer2' && T({ title: 'slayer2', ach: { kill1k: 'claimed' } }, []) === '' && T({ title: 'slayer2', ach: { kill100k: 'claimed' } }, ['kill100k']) === '' && T({ title: 'slayer', ach: { kill1k: 'claimed' } }, []) === '' && T({ title: 'founder', ach: {} }) === '' && T({}) === '');
    ok('titles: an old easy title becomes Alpha Tester, a real one stays', require('./rules').G(`(()=>{const m=t=>{const d=JSON.parse(JSON.stringify(fresh()));d.mig={...d.mig,alpha010:1};d.title=t;return mergeSave(d).title};return [m('hero'),m('ebonyking'),m('alpha')].join()})()`) === 'alpha,ebonyking,alpha');
    ok('the castle gives full XP however far above it you are', require('./rules').G(`(()=>{const o=S;S=fresh();S.skills.strength={xp:xpTo(80)};const r=[xpGapK(CASTLE,'strength'),xpGapK(DUN_FOES[0],'strength'),xpGapK(MONSTERS[0],'strength')].join();S=o;return r})()`) === '1,1,0.5'); }
  { const R = require('./rules'), I = R.G('ITEMS'), look = s => JSON.parse(R.G('rankLook')(s)), pick = (sk, slot) => Object.keys(I).filter(i => I[i].skill === sk && I[i].slot === slot && !I[i].jewel)[0];
    const w = pick('strength', 'mainHand'), h = pick('strength', 'head'), ax = pick('logging', 'mainHand'), ring = Object.keys(I).find(i => I[i].jewel && I[i].slot === 'ring');
    const s0 = { load: { strength: { mainHand: w, head: h, ring: ring + '~x~1', body: 'nope', legs: '__proto__' }, logging: { mainHand: ax } }, inv: { [w]: 1, [h]: 1, [ax]: 1, [ring + '~x~1']: 1, nope: 1 } };
    ok('look: Strength equipment unless chosen, only real pieces', JSON.stringify(look(s0)) === JSON.stringify({ k: 'strength', s: { head: h, mainHand: w, ring } }));
    ok('look: gear a player doesn\'t own never shows', !look({ ...s0, inv: { [w]: 1 } }).s.head && !look({ load: { strength: { mainHand: ax } }, inv: { [ax]: 1 } }).s.mainHand);
    ok('look: a hidden piece is left out', !look({ ...s0, rkLook: { off: { strength: { head: 1 } } } }).s.head);
    ok('look: another skill, none, or hidden', look({ ...s0, rkLook: { k: 'logging' } }).s.mainHand === ax && JSON.stringify(look({ ...s0, rkLook: { k: 'none' } })) === '{"k":"none"}' && look({ ...s0, rkLook: { k: 'hide' } }).k === 'hide');
    { const L = { h: 'f', skin: '6', hair: 'pink', eyes: 'blue', cape: 'tan', tunic: 'gray', shirt: 'cream', pants: 'brown', leather: 'dark' };
      ok('look: the hero\'s own colours go with it', look({ ...s0, look: L }).l === 'f.6.pink.blue.tan.gray.cream.brown.dark' && look({ ...s0, look: L, rkLook: { k: 'none' } }).l.startsWith('f.6'));
      ok('look: colours that aren\'t earned, or don\'t exist, never show', look({ ...s0, look: { ...L, skin: 'vampire', cape: 'red', hair: '<b>', tunic: { a: 1 } }, looks: { 'skin:vampire': 1, 'cape:red': 1 } }).l === 'f.2.chestnut.blue.slate.brown.cream.brown.dark');
      ok('look: hidden, or no hero made yet, sends no colours', !look({ ...s0, look: L, rkLook: { k: 'hide' } }).l && !look(s0).l && !look({ ...s0, look: 'x' }).l); }
    ok('look: a made-up choice falls back to Strength', look({ ...s0, rkLook: { k: 'constructor' } }).k === 'strength' && look({}).k === 'strength'); }
  { const vm = require('vm'), { ctx } = require('./rules');   // 0.1.99m: an inscribed ring survives opening the game, whichever skill wears it
    const kept = sk => { const c = ctx(); c.__sk = sk; return vm.runInContext(`(() => { const id = 'jw_ring_gold_opal~scholar~7'; delete ITEMS[id]; const d = JSON.parse(JSON.stringify(fresh())); d.inv[id] = 1; d.load[__sk] = { ...d.load[__sk], ring: id }; const n = mergeSave(d); return n.inv[id] === 1 && n.load[__sk].ring === id; })()`, c); };
    for (const sk of ['strength', 'logging', 'cooking', 'jewel', 'faith']) { let r = false; try { r = kept(sk); } catch (e) {} ok('load: an inscribed ring worn for ' + sk + ' is kept', r); }
    let r = false; try { const c = ctx(); r = vm.runInContext(`(() => { const d = JSON.parse(JSON.stringify(fresh())); d.load.faith = { ring: 'gone_item' }; return mergeSave(d).load.faith.ring === null; })()`, c); } catch (e) {} ok('load: an unknown item worn for a skill without starting gear is dropped', r); }
  /* ---------- joining the Discord (0.1.101e), with a stand-in for Discord ---------- */
  { const { makeDiscord, GIFT } = require('./discord'), db2 = new Map(), G = '1582562334486822975'; let t = 1e12, n = 0;
    const snap = p => { const v = db2.has(p) ? { ...db2.get(p) } : undefined; return { exists: !!v, data: () => v }; }, dref = p => ({ p, get: async () => snap(p), set: async (v, o) => { db2.set(p, o?.merge ? { ...(db2.get(p) || {}), ...v } : v); }, delete: async () => { db2.delete(p); } });
    const d2 = { doc: dref, runTransaction: fn => fn({ get: r => r.get(), set: (r, v, o) => r.set(v, o), delete: r => r.delete() }) };
    const D = { users: { c1: { id: '111111', username: 'ann', global_name: 'Ann' }, c2: { id: '222222', username: 'bob' }, c3: { id: '333333', username: 'cat' } }, in: new Set(['222222']), roles: {}, botPos: 5, perms: String(1 | (1 << 28)), secretOk: true, redirect: ['https://idleglade.com/discord'], roleFails: false, joinCode: 0, calls: [] };
    const web = async (url, o) => { const p = url.replace('https://discord.com/api/v10', ''), A = o.headers.Authorization || '', f = o.body && !String(o.body).startsWith('{') ? Object.fromEntries(new URLSearchParams(o.body)) : null, R = (status, d) => ({ status, json: async () => { if (d === undefined) throw 0; return d; } }); D.calls.push(o.method + ' ' + p); let m;
      if (p === '/applications/@me') return A === 'Bot tok' ? R(200, { id: '999', redirect_uris: D.redirect }) : R(401, {});
      if (p === '/oauth2/token' && f.grant_type === 'client_credentials') return D.secretOk ? R(200, { access_token: 'x' }) : R(401, { error: 'invalid_client' });
      if (p === '/oauth2/token') return D.users[f.code.slice(0, 2)] && f.redirect_uri === D.redirect[0] ? R(200, { access_token: 'T' + f.code.slice(0, 2), scope: 'identify guilds.join' }) : R(400, { error: 'invalid_grant' });
      if (p === '/oauth2/token/revoke') return R(200, {});
      if (p === '/users/@me') return A.startsWith('Bearer') ? R(200, D.users[A.slice(8)]) : R(200, { id: '999' });
      if (p === `/guilds/${G}/roles`) return R(200, [{ id: G, name: '@everyone', position: 0, permissions: '0' }, { id: 'rA', name: 'Alpha Tester', position: 2, permissions: '0' }, { id: 'rB', name: 'IdleGlade', position: D.botPos, permissions: D.perms, managed: true }]);
      if (p === `/guilds/${G}/members/999`) return R(200, { roles: ['rB'] });
      if ((m = p.match(/members\/(\d+)\/roles\/(\w+)$/))) { if (D.roleFails) return R(403, { code: 50013 }); D.roles[m[1]] = m[2]; return R(204); }
      if ((m = p.match(/members\/(\d+)$/)) && o.method === 'PUT') { if (D.joinCode) return R(403, { code: D.joinCode }); if (D.in.has(m[1])) return R(204); D.in.add(m[1]); return R(201, {}); }
      return R(404, {}); };
    const mk = env => makeDiscord({ db: d2, HttpsError, logger: { info() {}, warn() {}, error() {} }, now: () => t, web, env, random: () => String(++n).padStart(48, 'a') });
    const go = (srv, uid, data) => srv.handle({ auth: uid ? { uid } : null, data }).then(r => r, e => ({ err: e.message }));
    const off = mk({}); db2.set('admins/boss', {});
    ok('discord: without the secrets it stays hidden, and only an admin hears why', (r => !r.on && !r.why)(await go(off, 'u1', { op: 'status' })) && !!(await go(off, 'boss', { op: 'status' })).why && (await go(off, 'u1', { op: 'start' })).err === 'off');
    const env = { DISCORD_CLIENT_SECRET: 'sec', DISCORD_BOT_TOKEN: 'tok' }, why = async ch => { const was = { ...D }; Object.assign(D, ch); const r = await go(mk(env), 'boss', { op: 'status' }); Object.assign(D, was); return r.why || ''; };
    ok('discord: says what is missing', /secret/.test(await why({ secretOk: false })) && /redirect/.test(await why({ redirect: [] })) && /above/.test(await why({ botPos: 1 })) && /Create Invite/.test(await why({ perms: String(1 << 28) })) && /Manage Roles/.test(await why({ perms: '1' })) && (await why({})) === '');
    const srv = mk(env), stateOf = u => new URL(u).searchParams.get('state'), link = async uid => stateOf((await go(srv, uid, { op: 'start' })).url), mail = uid => db2.get(`inbox/${uid}/mail/${GIFT}`);
    ok('discord: signed out can look but not start', (await go(srv, '', { op: 'status' })).on === true && (await go(srv, '', { op: 'start' })).err === 'Sign in first');
    ok('discord: needs a saved game first', (await go(srv, 'u1', { op: 'start' })).err === 'nosave');
    for (const u of ['u1', 'u2', 'u3', 'u4']) db2.set('saves/' + u, { save: '{}' });
    const s1 = await link('u1'); ok('discord: the same link while it is fresh', s1 === await link('u1'));
    ok('discord: a made-up link does nothing', (await go(srv, '', { op: 'finish', code: 'c1xxxxxx', state: 'b'.repeat(48) })).err === 'expired' && !mail('u1'));
    const f1 = await go(srv, '', { op: 'finish', code: 'c1xxxxxx', state: s1 });
    ok('discord: joining adds them, gives the role and 200 Platinum', f1.name === 'Ann' && f1.joined && f1.role && D.in.has('111111') && D.roles['111111'] === 'rA' && mail('u1').plat === 200 && mail('u1').from === 'dev' && D.calls.at(-1) === 'POST /oauth2/token/revoke');
    ok('discord: a link works once', (await go(srv, '', { op: 'finish', code: 'c1xxxxxx', state: s1 })).err === 'expired');
    ok('discord: the game hears about it', (await go(srv, 'u1', { op: 'status' })).name === 'Ann' && (await go(srv, 'u1', { op: 'start' })).name === 'Ann');
    ok('discord: one Discord account can\'t pay two players', (await go(srv, '', { op: 'finish', code: 'c1yyyyyy', state: await link('u2') })).err === 'taken' && !mail('u2'));
    const f2 = await go(srv, '', { op: 'finish', code: 'c2xxxxxx', state: await link('u2') }); ok('discord: someone already in the server gets both too', f2.joined === false && f2.role && D.roles['222222'] === 'rA' && mail('u2').plat === 200);
    ok('discord: a code Discord doesn\'t know pays nothing', (await go(srv, '', { op: 'finish', code: 'zzxxxxxx', state: await link('u3') })).err === 'expired' && !mail('u3'));
    D.joinCode = 40007; ok('discord: banned from the server pays nothing', (await go(srv, '', { op: 'finish', code: 'c3xxxxxx', state: await link('u3') })).err === 'dcban' && !mail('u3')); D.joinCode = 0;
    const s3 = await link('u3'); t += 16 * 60e3; ok('discord: old links run out', (await go(srv, '', { op: 'finish', code: 'c3xxxxxx', state: s3 })).err === 'expired');
    D.roleFails = true; const f3 = await go(srv, '', { op: 'finish', code: 'c3xxxxxx', state: await link('u3') }); D.roleFails = false; t += 11 * 60e3; await go(srv, 'u3', { op: 'status' });
    ok('discord: a role that failed is tried again later', f3.role === false && mail('u3').plat === 200 && D.roles['333333'] === 'rA');
    db2.set('bans/u4', {}); ok('discord: a banned player can\'t use it', (await go(srv, 'u4', { op: 'start' })).err === 'banned' && (await go(srv, 'u1', { op: '__proto__' })).err === 'Unknown request');
    const w = await box.giftsFor('u1', {}, { mail: { [GIFT]: 1 } }, 1); put('inbox/u1/mail/' + GIFT, mail('u1')); const w2 = await box.giftsFor('u1', {}, { mail: { [GIFT]: 1 } }, 1);
    ok('discord: the save check accepts exactly this gift', !w[GIFT] && w2[GIFT].plat === 200 && w2[GIFT].coins === 0); }
  /* ---------- inviting friends (0.1.104) ---------- */
  { const { makeInvites, dropFake, giftId, FRIEND_GIFT, MOST } = require('./invite'), rules = require('./rules'), db3 = new Map(), born = new Map(); let t = 1e12; const DAYS = 864e5;
    const put3 = (p, v, o) => { if (!db3.has(p)) born.set(p, t); db3.set(p, o?.merge ? { ...(db3.get(p) || {}), ...v } : v); };
    const snap = p => { const v = db3.has(p) ? { ...db3.get(p) } : undefined; return { id: p.split('/').pop(), exists: !!v, data: () => v, createTime: v ? { toMillis: () => born.get(p) } : undefined }; }, dref = p => ({ p, get: async () => snap(p), set: async (v, o) => put3(p, v, o) });
    const d3 = { doc: dref, getAll: async (...r) => r.map(x => snap(x.p)), collection: c => ({ where: (k, _, v) => ({ limit: n => ({ get: async () => ({ docs: [...db3.keys()].filter(p => p.startsWith(c + '/') && db3.get(p)[k] === v).slice(0, n).map(snap) }) }) }) }), runTransaction: fn => fn({ get: r => r.get(), set: (r, v, o) => put3(r.p, v, o) }) };
    const inv = makeInvites({ db: d3, HttpsError, rules, logger: { info() {}, warn() {}, error() {} }, now: () => t }), go = (uid, data) => inv.handle({ auth: uid ? { uid } : null, data }).then(r => r, e => ({ err: e.message }));
    const fresh = JSON.parse(rules.G('JSON').stringify(rules.G('fresh')())), L = rules.G('QUEST_LINES').find(l => l.id === 'main2'), end = L.start + L.quests.length, xp = l => rules.G('xpTo')(l);
    const at = (q, lv = 1) => ({ ...fresh, qstep: q, skills: Object.fromEntries(Object.keys(fresh.skills).map(k => [k, { xp: xp(lv) }])) });
    const player = (uid, name) => { put3('saves/' + uid, { save: '{}' }); if (name) { put3('names/' + name.toLowerCase(), { uid }); put3('ranks/' + uid, { name, tl: 40 }); } }, saved = (uid, s) => inv.progress(uid, s, db3.get('audit/' + uid)?.inv || 0), mail = (u, id) => db3.get(`inbox/${u}/mail/${id}`);
    player('fig', 'Fig'); t += DAYS; player('ann', 'Ann'); player('bob');
    ok('invite: the welcome screen can look up a name, in any case', (await go('', { op: 'look', name: 'fIG' })).name === 'Fig' && (await go('', { op: 'look', name: 'nobody1' })).name === '' && (await go('', { op: 'look', name: '../x' })).name === '');
    ok('invite: needs an account and a save', (await go('', { op: 'join', name: 'Fig' })).err === 'Sign in first' && (await go('nosave1', { op: 'join', name: 'Fig' })).err === 'nosave');
    ok('invite: not yourself, not a made-up name, not someone newer', (await go('ann', { op: 'join', name: 'ann' })).err === 'self' && (await go('ann', { op: 'join', name: 'Zed' })).err === 'nobody' && (await go('fig', { op: 'join', name: 'Ann' })).err === 'newer');
    ok('invite: a new player can', (await go('ann', { op: 'status' })).can === true && (await go('ann', { op: 'join', name: 'fig' })).name === 'Fig' && (await go('ann', { op: 'status' })).by.name === 'Fig');
    ok('invite: only once', (await go('ann', { op: 'join', name: 'Fig' })).err === 'had' && (await go('ann', { op: 'status' })).can === false);
    await saved('ann', at(end - 1, 20)); ok('invite: nothing is paid before Arming Up is finished, whatever the level', !mail('ann', FRIEND_GIFT) && !mail('fig', giftId(1, 'a')));
    await saved('ann', at(end)); ok('invite: finishing it pays both 50', mail('ann', FRIEND_GIFT)?.plat === 50 && mail('fig', giftId(1, 'a'))?.plat === 50 && !mail('fig', giftId(1, 'b')) && db3.get('audit/fig').mailAt === t);
    ok('invite: the gifts show in the Inbox and pass its id check', [FRIEND_GIFT, giftId(1, 'a'), giftId(10, 'b')].every(id => /^[bp][a-z0-9]{8,40}$/.test(id)) && db3.get('inbox/fig').lastAt === t);
    t += 5; await saved('ann', at(end)); ok('invite: not twice', mail('fig', giftId(1, 'a')).at === t - 5 && db3.get('invites/fig').n === 1);
    await saved('ann', at(end, 13)); ok('invite: total level 150 pays 100 more, then it is over', mail('fig', giftId(1, 'b'))?.plat === 100 && db3.get('audit/ann').inv === 0);
    const st = await go('fig', { op: 'status' }); ok('invite: the player sees their friends', st.friends.length === 1 && st.friends[0].name === 'Ann' && st.friends[0].a && st.friends[0].b && st.used === 1 && st.friends[0].lv === 40);
    for (let i = 0; i < 11; i++) { player('f' + i, 'Friend' + i); await go('f' + i, { op: 'join', name: 'Fig' }); await saved('f' + i, at(end, 13)); }
    ok('invite: 10 friends count, the 11th still gets theirs', db3.get('invites/fig').n === MOST && [...db3.keys()].filter(k => k.startsWith('inbox/fig/mail/')).length === 20 && mail('f10', FRIEND_GIFT)?.plat === 50 && db3.get('audit/f10').inv === 0);
    player('late1'); t += 8 * DAYS; ok('invite: only in the first week', (await go('late1', { op: 'join', name: 'Fig' })).err === 'old' && (await go('late1', { op: 'status' })).can === false);
    put3('bans/fig', {}); player('eve'); ok('invite: a banned player can\'t invite', (await go('eve', { op: 'join', name: 'Fig' })).err === 'nobody' && (await go('fig', { op: 'status' })).err === 'banned');
    const n1 = { mail: { [giftId(1, 'a')]: 1, [giftId(2, 'a')]: 1, [giftId(3, 'a')]: 1, pabcdefghij: 1 } }; ok('invite: made-up gift marks are taken out of a save, real ones stay', dropFake({ mail: { [giftId(1, 'a')]: 1 } }, n1, { [giftId(2, 'a')]: { plat: 50 } }).length === 1 && Object.keys(n1.mail).join() === [giftId(1, 'a'), giftId(2, 'a'), 'pabcdefghij'].join() && dropFake(null, {}, {}).length === 0); }
  /* ---------- notifications (0.1.104f) ---------- */
  { const { makePush } = require('./push'), P = new Map(), out = []; let t = 1.8e12, refuse = {}; const M = 60e3, H = 60 * M, DEL = {};
    const upd = (p, v) => { const o = P.get(p); if (!o) throw new Error('no document'); for (const k in v) { if (k.startsWith('subs.')) { if (v[k] === DEL) delete o.subs[k.slice(5)]; } else o[k] = JSON.parse(JSON.stringify(v[k])); } };
    const ref = p => ({ get: async () => ({ exists: P.has(p), data: () => (P.has(p) ? JSON.parse(JSON.stringify(P.get(p))) : undefined) }), set: async (v, o) => P.set(p, { ...(o?.merge ? P.get(p) || {} : {}), ...JSON.parse(JSON.stringify(v)) }), update: async v => upd(p, v) });
    const d = { doc: ref, collection: c => ({ where: (k, _, v) => ({ limit: () => ({ get: async () => { const l = [...P.keys()].filter(p => p.startsWith(c + '/') && P.get(p)[k] != null && P.get(p)[k] <= v).map(p => ({ id: p.split('/')[1], ref: ref(p), data: () => JSON.parse(JSON.stringify(P.get(p))) })); return { empty: !l.length, docs: l }; } }) }) }) };
    const push = makePush({ db: d, webpush: { setVapidDetails() {}, sendNotification: async (sub, body) => { if (refuse[sub.e]) throw Object.assign(new Error('no'), { statusCode: refuse[sub.e] }); out.push([sub.e, JSON.parse(body)]); } }, vapid: async () => ({ publicKey: 'a', privateKey: 'b' }), logger: { info() {}, warn() {}, error(m, x) { console.log('LOG', m, x); } }, site: 'https://x/', del: () => DEL, now: () => t });
    ok('notifications: no devices, nothing planned', (await push.plan('a', { afk: { t: t + H } }, false)) === null);
    P.set('push/a', { subs: { d1: { e: 'phone' }, d2: { e: 'pad' } }, active: t });
    await push.plan('a', { afk: { t: t + 8 * H }, build: { t: t + 10 * M, body: 'Your <b>home</b> is ready.' }, bad: { t: t + 1 }, out: { t: 'x' }, daily: { t: t + 900 * 24 * H } }, false);
    ok('notifications: planned with a save, only the kinds and times that make sense', Object.keys(P.get('push/a').due).join() === 'afk,build' && P.get('push/a').next === t + 10 * M);
    await push.sendDue(); ok('notifications: nothing before its time', out.length === 0);
    t += 11 * M; await push.sendDue(); ok('notifications: sent to every device when due, without tags in the text', out.length === 2 && out[0][1].title === 'Building finished' && out[0][1].body === 'Your bhome/b is ready.' && P.get('push/a').next === t - 11 * M + 8 * H);
    await push.sendDue(); ok('notifications: only once', out.length === 2);
    const st = await push.status('a', 'd1'); ok('notifications: Settings can show what is next and what went out', st.devices === 2 && st.mine && st.next[0].type === 'afk' && st.sent[0].type === 'build' && st.sent[0].ok === 2);
    await push.plan('a', { out: { t: t + M } }, false); t += 1.5 * M; await push.sendDue(); ok('notifications: not while they are playing', out.length === 2 && P.get('push/a').due.out);
    await push.plan('a', { out: { t: t + 1 } }, true); t += 2; await push.sendDue(); ok('notifications: right away once the game is in the background', out.length === 4 && out[3][1].tag === 'out');
    await push.later('a'); await push.plan('a', { afk: { t: t + 8 * H } }, false); t += 1.2 * M; await push.sendDue(); ok('notifications: the test that goes the real way survives a save, and arrives while playing', out.length === 6 && out[5][1].tag === 'later' && P.get('push/a').due.afk && !P.get('push/a').due.later);
    refuse = { pad: 410 }; await push.plan('a', { build: { t: t } }, true); await push.sendDue(); ok('notifications: a device that signed out is dropped', out.length === 7 && Object.keys(P.get('push/a').subs).join() === 'd1');
    refuse = { phone: 403 }; t += M; const r = await push.test('a', 'd1'); ok('notifications: a test says what went wrong, and waits 30 seconds', r.sent === 0 && r.errors[0].device === 'this device' && r.errors[0].code === 403 && (await push.test('a', 'd1')).wait);
    refuse = {}; await push.plan('a', { daily: { t: t } }, true); t += 7 * H; const n0 = out.length; await push.sendDue(); ok('notifications: more than 6 hours late is not sent', out.length === n0 && P.get('push/a').next === null); }
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
