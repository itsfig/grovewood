/* Rankings entries (0.1.67): worked out by the server from the save it just accepted, so the numbers on the
   Rankings are always the ones in a checked save. Players can only set their own name and title.
   The formulas match the game's (js/state.js: need, lvlFrom, totalLvl, allXp, PER, perId); keep them in step. */
const { game, wealth } = require('./check');

const MAX_LVL = 70;
const need = L => Math.round(30 * L ** 2.25);
const level = xp => { let L = 1, x = xp || 0; while (L < MAX_LVL && x >= need(L)) { x -= need(L); L++; } return L; };
const PER = {
  week: t => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7); },
  month: t => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); },
};
const perId = (k, s) => { const d = new Date(s); return k === 'week' ? 'w' + Math.floor((s - 345600000) / 604800000) : 'm' + (d.getUTCFullYear() * 100 + d.getUTCMonth() + 1); };

/* save: the accepted save. rank: the player's Rankings entry as it is (or null). base: where this week's and month's
   counts started ({ week: { id, x, l, resetAt }, month: ... }, kept by the server). reset: an admin's reset of
   this week's or month's gains (saves/<player>.rkReset). ap: achievement points the game reported.
   Returns { fields: what to write to the Rankings entry, base } */
function rankFields(save, rank, base, reset, now, ap) {
  const { SKILLS } = game(), sk = save.skills || {};
  const live = SKILLS.filter(s => s.actions && !s.soon);
  const tl = SKILLS.reduce((t, s) => t + level(sk[s.id]?.xp), 0);
  const tx = live.reduce((t, s) => t + (sk[s.id]?.xp || 0), 0);
  const f = { tl, tx, score: tl * 1e9 + Math.min(tx, 999999999), gold: Math.round(wealth(save)), qd: Math.max(0, Math.floor(save.qstep || 0)) };
  live.forEach(s => f['x_' + s.id] = sk[s.id]?.xp || 0);
  f.ap = Math.max(0, Math.min(100000, Math.floor(Number(ap) || 0)));
  const born = Number(save.born) || 0, jn = [born, Number(rank?.jn) || 0].filter(t => t > 1.6e12 && t <= now);
  if (jn.length) f.jn = Math.min(...jn);
  const nb = { ...(base || {}) }, resetAt = reset?.at?.toMillis?.() || 0;
  for (const k of ['week', 'month']) {
    const id = perId(k, PER[k](now)), b = nb[k];
    if (!b || b.id !== id) {
      /* a new week or month, or the first time the server counts it: carry on from what the Rankings show */
      nb[k] = { id, x: tx - (Number(rank?.['g_' + id]) || 0), l: tl - (Number(rank?.['l_' + id]) || 0), resetAt: b?.resetAt || 0 };
    }
    if (reset && reset[k] === id && resetAt > (nb[k].resetAt || 0)) nb[k] = { id, x: tx, l: tl, resetAt };   // an admin set it back to 0
    f[k === 'week' ? 'wk' : 'mo'] = id;
    f['g_' + id] = Math.max(0, tx - nb[k].x); f['l_' + id] = Math.max(0, tl - nb[k].l);
  }
  f.wn = +f.wk.slice(1);
  return { fields: f, base: nb };
}
module.exports = { rankFields, level, perId };
