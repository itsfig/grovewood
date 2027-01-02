/* Rankings entries (0.1.67): worked out by the server from the save it just accepted, so the numbers on the
   Rankings are always the ones in a checked save. Players can only set their own name and title.
   The formulas match the game's (js/state.js: need, lvlFrom, totalLvl, allXp, PER, perId); keep them in step. */
const { game, wealth } = require('./check');

const MAX_LVL = 80;
const need = L => Math.round(30 * L ** 2.25);
const level = xp => { let L = 1, x = xp || 0; while (L < MAX_LVL && x >= need(L)) { x -= need(L); L++; } return L; };
const PER = {
  week: t => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7); },
  month: t => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); },
};
const perId = (k, s) => { const d = new Date(s); return k === 'week' ? 'w' + Math.floor((s - 345600000) / 604800000) : 'm' + (d.getUTCFullYear() * 100 + d.getUTCMonth() + 1); };

/* save: the accepted save. rank: the player's Rankings entry as it is (or null). base: where this week's and month's
   counts started ({ week: { id, x, l, resetAt }, month: ... }, kept by the server). reset: an admin's reset of
   this week's or month's gains (saves/<player>.rkReset). ap: achievement points (ach.js).
   prev: the last accepted save. A new week or month starts from it, so what was earned while away over the changeover
   counts, as it does in the game (0.1.70r; before, it started from the first save after it, which left that out).
   most: the most XP that can come from one time away, for putting this week's late starts right (see FIX_WEEK).
   Returns { fields: what to write to the Rankings entry, base } */
const FIX_WEEK = 'w2972';   // Dec 21-27 2026: the week that started late for players who were away as it began
function rankFields(save, rank, base, reset, now, ap, prev = null, most = 0) {
  const { SKILLS, CLEARS } = game(), sk = save.skills || {};
  const live = SKILLS.filter(s => s.actions && !s.soon);
  const levels = k => SKILLS.reduce((t, s) => t + level(k[s.id]?.xp), 0), xpOf = k => live.reduce((t, s) => t + (k[s.id]?.xp || 0), 0);
  const tl = levels(sk), tx = xpOf(sk), ptl = prev ? levels(prev.skills || {}) : tl, ptx = prev ? xpOf(prev.skills || {}) : tx;
  const f = { tl, tx, score: tl * 1e9 + Math.min(tx, 999999999), gold: Math.round(wealth(save)), qd: Math.max(0, Math.floor(save.qstep || 0)) };
  live.forEach(s => f['x_' + s.id] = sk[s.id]?.xp || 0);
  /* 0.1.105: dungeon clears, never more than the player's combat XP allows */
  const cx = live.filter(s => s.group === 'combat').reduce((t, s) => t + (sk[s.id]?.xp || 0), 0);
  for (const c of CLEARS || []) {
    let from = 0; for (let L = 1; L < c.lvl; L++) from += need(L);
    f['c_' + c.id] = Math.max(0, Math.min(Math.floor(Number(save.stats?.targets?.[c.id]) || 0), cx < from ? 0 : 1 + Math.floor((cx - from) / (c.xp * .5))));
  }
  f.ap = Math.max(0, Math.min(100000, Math.floor(Number(ap) || 0)));
  const born = Number(save.born) || 0, jn = [born, Number(rank?.jn) || 0].filter(t => t > 1.6e12 && t <= now);
  if (jn.length) f.jn = Math.min(...jn);
  /* 0.1.114: Crafting and Dexterity start counting when they come out: XP from before that isn't XP gained this week (the game's rkLate, js/state.js) */
  const LATE = { crafting: 1, dexterity: 2 }, cd = live.reduce((t, s) => t + (LATE[s.id] || 0), 0);   // 1: Crafting counts, 2: Dexterity does
  const nb = { ...(base || {}) }, resetAt = reset?.at?.toMillis?.() || 0;
  for (const k of ['week', 'month']) {
    const id = perId(k, PER[k](now)); if (nb[k] && nb[k].id === id && (nb[k].cd || 0) !== cd) { const o = nb[k].cd || 0, ks = prev?.skills || sk; let x = nb[k].x; for (const id of Object.keys(LATE)) x += ((cd & LATE[id] ? 1 : 0) - (o & LATE[id] ? 1 : 0)) * (ks[id]?.xp || 0); nb[k] = { ...nb[k], x, cd }; }
    const b = nb[k];
    if (b && b.id !== id) nb[k] = { id, x: Math.min(tx, ptx), l: Math.min(tl, ptl), resetAt: b.resetAt || 0, fx: 1, ...(cd ? { cd } : {}) };   // a new week or month: from the last save before it
    else if (!b) {
      /* a new week or month, or the first time the server counts it: carry on from what the Rankings show */
      nb[k] = { id, x: tx - (Number(rank?.['g_' + id]) || 0), l: tl - (Number(rank?.['l_' + id]) || 0), resetAt: 0, ...(cd ? { cd } : {}) };
    }
    /* This week only, once for each player: the game kept the right starting point (save.rk), so use it if it's believable */
    if (k === 'week' && id === FIX_WEEK && !nb[k].fx) {
      const c = save.rk?.week, w = nb[k];
      if (c && c.id === id && !(w.resetAt >= PER.week(now)) && c.x >= 0 && c.x < w.x && w.x - c.x <= most && c.l >= 0 && c.l <= w.l) nb[k] = { ...w, x: c.x, l: c.l };
      nb[k] = { ...nb[k], fx: 1 };
    }
    if (reset && reset[k] === id && resetAt > (nb[k].resetAt || 0)) nb[k] = { id, x: tx, l: tl, resetAt, fx: 1, ...(cd ? { cd } : {}) };   // an admin set it back to 0
    f[k === 'week' ? 'wk' : 'mo'] = id;
    f['g_' + id] = Math.max(0, tx - nb[k].x); f['l_' + id] = Math.max(0, tl - nb[k].l);
  }
  f.wn = +f.wk.slice(1);
  return { fields: f, base: nb };
}
module.exports = { rankFields, level, perId };
