/* FIRST SAVES (0.1.70g)
   A new account has no accepted save to compare with, because guests bring their progress along when they sign up.
   So its first save is compared with the time it says was played (and away): could anyone have earned this much in it?
   One that couldn't be is still kept, and its owner can keep playing, but it stays off the Rankings (audit/<player>.held)
   until an admin has looked: set held to false in flags/<player> to let it in. */
const vm = require('vm');
const { ctx, withSave, bestRates, rewards } = require('./rules');
const { homeValue } = require('./home');
const { measures, upgrades, paidInCoins, UPGRADES } = require('./check');

const BEGAN = Date.UTC(2026, 11, 8);   // no save can be older than the game
const ROOM = 2.5;                      // faster than the steady best rate: 2x XP, Perfect hits, better XP in older versions
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/* The least time (seconds) to train every skill to where this save has it, with its gear from the very start, always
   doing the best thing for the level, and materials for free */
function leastTime(save) {
  return withSave(save, () => vm.runInContext(`(() => {
    let total = 0;
    for (const s of SKILLS) {
      if (!s.actions || s.soon) continue;
      const xp = S.skills[s.id]?.xp || 0, L1 = lvl(s.id).L; if (!xp) continue;
      let last = 0;
      for (let L = 1; L <= L1; L++) {
        S.skills[s.id].xp = xpTo(L);
        const m = mods(s.id); let best = 0;
        for (const a of s.actions) {
          if (a.soon || a.dev || a.disabled || (a.lvl || 1) > L) continue;
          let per, ok = 1;
          try { per = a.hp ? killTime(a, s.id) : swingsFor(a, s.id) * swingT(s.id); if (!a.hp) ok = successFor(a, s.id); } catch (e) { continue; }
          if (per > 0) best = Math.max(best, a.xp * (1 + (m.xp || 0)) * ok / per);
        }
        last = best || last;
        const upto = L < L1 ? xpTo(L + 1) : Math.max(xp, xpTo(L));
        if (last > 0) total += (upto - xpTo(L)) / last;
      }
      S.skills[s.id].xp = xp;
    }
    return total;
  })()`, ctx()));
}

/* Returns { ok, why: [...], detail } */
function checkFirst(save, now) {
  const since = Math.max(0, (now - BEGAN) / 1000), said = num(save.stats?.played) + num(save.stats?.away);
  const secs = Math.min(said * 1.1 + 3600, since), days = since / 86400, m = measures(save), why = [];
  m.plat += Math.max(0, upgrades(save) - paidInCoins(save) / UPGRADES.coins); m.wealth += paidInCoins(save) + homeValue(save);   // what its Shop upgrades and Homestead cost
  const least = leastTime(save) / ROOM;
  /* everything its quests, achievements, buildings and gifts were worth, and a daily reward for every day there's been */
  const blank = JSON.parse(vm.runInContext('JSON.stringify(fresh())', ctx())); blank.mig = {}; blank.plat = 0;
  const rw = rewards(blank, save, () => false), rate = bestRates(save), K = Math.max(1, vm.runInContext('MAX_LVL * SKILLS.length', ctx()) / 10);
  const mostWealth = Math.max(5, rate.value) * 3 * secs + rw.coins + 750 * K * days + 100000;
  const mostPlat = rw.plat + 5 * days + 4 * secs / 3600 + 50;
  if (said > since + 86400) why.push('more time played than the game has existed');
  if (least > secs) why.push('too much XP for the time played');
  if (m.wealth > mostWealth) why.push('too many coins and items for the time played');
  if (m.plat > mostPlat) why.push('too much Platinum');
  const h = s => Math.round(s / 360) / 10;
  return { ok: !why.length, why, detail: { hoursPlayed: h(num(save.stats?.played)), hoursAway: h(num(save.stats?.away)), hoursNeeded: h(least), xp: Math.round(m.xp), wealth: Math.round(m.wealth), mostWealth: Math.round(mostWealth), plat: Math.round(m.plat), mostPlat: Math.round(mostPlat) } };
}
module.exports = { checkFirst, leastTime };
