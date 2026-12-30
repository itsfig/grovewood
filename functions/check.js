/* Save checks (0.1.66): every save sent to the server is compared with the last one the server accepted.
   Progress can only grow as fast as the real time that passed between them, measured by the server's clock.

   How it works: each measure has a steady rate (the most an honest player can earn per second, with room to spare)
   and an allowance for one-off rewards (quests, daily rewards, prizes, rare drops). The allowance refills slowly,
   so a burst is fine, but a stream of impossible jumps empties it and the save is turned down.

   Keep the numbers generous: a turned-down save sends the player back to their last accepted one.
   Measured in 0.1.65 at level 70 with the best tools: the fastest XP is Smithing (about 1.7M XP an hour, so 475 a second);
   2x XP and a Perfect-hit streak can raise that to about 1,660 a second. The best coin value is about 118k an hour. */
const vm = require('vm'), fs = require('fs'), path = require('path');
const { DEFAULTS } = require('./limits');

const LIMITS = {
  //        per second    allowance (most saved up)   refills per hour
  xp:     { rate: 2000,   cap: 3000000,               refill: 1000000 },
  wealth: { rate: 120,    cap: 600000,                refill: 300000 },   // coins + what the Inventory sells for
  plat:   { rate: 0,      cap: 3000,                  refill: 150 },
};
const SLACK_SECS = 30;   // clocks and network delays
const CLOCK_AHEAD = 10 * 60e3;   // a device clock more than 10 minutes fast

/* The game's own item list, copied from js/data.js when the server code is deployed */
let GAME = null;
function game() {
  if (GAME) return GAME;
  const file = [path.join(__dirname, 'game', 'data.js'), path.join(__dirname, '..', 'js', 'data.js')].find(f => fs.existsSync(f));
  const r = vm.runInNewContext(fs.readFileSync(file, 'utf8') + '\n;({ ITEMS, SKILL, SKILLS, CLEARS })', { console });
  /* the same sale prices as sellValue() in js/state.js */
  const forged = {};
  for (const a of r.SKILL.smithing.actions) if (a.drop && a.inputs && r.ITEMS[a.drop] && r.ITEMS[a.drop].type !== 'resource')
    forged[a.drop] = Math.round(Object.entries(a.inputs).reduce((t, [i, q]) => t + q * (r.ITEMS[i]?.value || 0), 0) * 1.6);
  const sell = id => { const it = r.ITEMS[id]; if (!it) return 0; return it.noSell ? 0 : it.sell ? it.sell : it.type === 'resource' ? it.value : forged[id] ?? Math.floor((it.cost || 0) / 2); };
  return (GAME = { ITEMS: r.ITEMS, SKILLS: r.SKILLS, CLEARS: r.CLEARS, sell });
}

const num = v => typeof v === 'number' && Number.isFinite(v);
const totalXp = s => Object.values(s.skills || {}).reduce((t, k) => t + (num(k?.xp) ? k.xp : 0), 0);
const wealth = s => { const g = game(); return (num(s.coins) ? s.coins : 0) + Object.entries(s.inv || {}).reduce((t, [id, n]) => t + (num(n) && n > 0 ? g.sell(id) * n : 0), 0); };
/* 0.1.70f: coins and materials tied up in Homestead builds still count, so starting or cancelling one changes nothing,
   and a build that was never paid for can't be cancelled for a refund */
const itemsValue = cost => { const g = game(); return Object.entries(cost || {}).reduce((t, [id, n]) => t + (num(n) ? g.sell(id) * n : 0), 0); };
const inBuilds = s => { const g = game(); return Object.values(s.hbuild || {}).reduce((t, j) => t + (num(j?.coins) ? j.coins : 0) + Object.entries(j?.cost || {}).reduce((u, [id, n]) => u + (num(n) ? g.sell(id) * n : 0), 0), 0); };
const measures = s => ({ xp: totalXp(s), wealth: wealth(s) + inBuilds(s), plat: num(s.plat) ? s.plat : 0 });

/* 0.1.70h: what the Shop's Platinum upgrades in a save cost, in Platinum (test.js checks these prices against the game's).
   They can be paid for in coins instead, 1,000 for each Platinum; the save keeps count of those (stats.platCoins) */
/* 0.1.82: Inventory space and Task queue slots cost more each time (see the game's slotPrice and TQ_PRICES).
   What a save's upgrades are worth in Platinum; only the change from one save to the next is ever counted,
   so upgrades bought at older prices are never charged again */
const UPGRADES = { bagFrom: 50, bagAdd: 25, bag: n => n < 1 ? 50 : 250 * n, builder: 1000, builders: 1, queue: [100, 250, 500, 1000, 2000], queues: 5, assist: 2000, restock: 1000, autogear: 1000, feathers: 500, perf: [250, 500, 1000, 2000], quiver: [250, 500, 1000, 1500, 2000], coins: 1000 };
const upgrades = s => { const U = UPGRADES, n = v => (num(v) ? Math.max(0, v) : 0);
  const bags = Math.min(1e4, Math.floor(Math.max(0, (n(s.bagCap) || U.bagFrom) - U.bagFrom) / U.bagAdd)), qs = Math.min(U.queues, Math.floor(n(s.qslots)));
  let t = 0; for (let i = 0; i < bags; i++) t += U.bag(i);
  for (let i = 0; i < qs; i++) t += U.queue[i];
  for (let i = 0; i < Math.min(U.perf.length, Math.floor(n(s.perfUp))); i++) t += U.perf[i];   // 0.1.102c
  for (let i = 0; i < Math.min(U.quiver.length, Math.floor(n(s.quiver))); i++) t += U.quiver[i];   // 0.1.113
  return t + Math.min(U.builders, n(s.builders)) * U.builder + (s.assistOwn ? U.assist : 0) + (s.restockOwn ? U.restock : 0) + (s.autoGearOwn ? U.autogear : 0) + (s.featherOwn ? U.feathers : 0)
    + Object.entries(game().ITEMS).reduce((u, [id, it]) => u + (it.plat && n(s.inv?.[id]) > 0 ? it.plat * n(s.inv[id]) : 0), 0); };   // gathering gloves
const paidInCoins = s => (num(s.stats?.platCoins) ? Math.max(0, s.stats.platCoins) : 0);

/* Something no real save can hold */
function broken(s) {
  if (!s || typeof s !== 'object' || !s.skills || typeof s.skills !== 'object') return 'not a save';
  if (s.coins != null && (!num(s.coins) || s.coins < 0)) return 'bad coins';
  if (s.plat != null && (!num(s.plat) || s.plat < 0)) return 'bad platinum';
  for (const [id, k] of Object.entries(s.skills)) if (k && k.xp != null && (!num(k.xp) || k.xp < 0)) return 'bad xp: ' + id;
  for (const [id, n] of Object.entries(s.inv || {})) if (n != null && (!num(n) || n < 0)) return 'bad item count: ' + id;
  for (const k of ['bagCap', 'builders', 'qslots', 'perfUp', 'quiver']) if (s[k] != null && (!num(s[k]) || s[k] < 0)) return 'bad upgrade: ' + k;
  if (s.stats?.platCoins != null && !num(s.stats.platCoins)) return 'bad upgrade: coins';
  for (const [id, j] of Object.entries(s.hbuild || {})) if (j && ((j.coins != null && (!num(j.coins) || j.coins < 0)) || Object.values(j.cost || {}).some(n => !num(n) || n < 0))) return 'bad build: ' + id;
  return '';
}

/* 0.1.68: the limits for this player, from the game's own rules (functions/rules.js): how fast they can earn with
   their levels and gear, plus exactly what the rewards they collected were worth. Room on top for 2x XP,
   Perfect hits (x1.75) and luck. The allowances that are left cover only rare drops and Platinum finds.
   0.1.70c: how much room there is comes from private/limits (see limits.js). */
function limitsFor(x, tune = DEFAULTS) {
  if (!x) return LIMITS;
  return {
    xp:     { rate: Math.max(50, x.rates.xp * tune.xpRoom),     cap: tune.xpAllowance,   refill: tune.xpRefill,   bonus: (x.barXp || 0) * tune.xpRoom + (x.rw?.xp || 0) },   // rw.xp: daily quest XP (0.1.81)   // barXp: forging bars saved up earlier (0.1.72)
    wealth: { rate: Math.max(5, x.rates.value * tune.coinRoom), cap: tune.coinAllowance, refill: tune.coinRefill, bonus: x.rw.coins + (x.matValue || 0) },   // matValue: jewelry made from gems saved up (0.1.90f)   // room for a rare find or two (up to 25k each)
    plat:   { rate: 0,                                          cap: tune.platAllowance, refill: tune.platRefill, bonus: x.rw.plat },
  };
}

/* prev: the last accepted save (or null), next: the new one, secs: server seconds since prev was accepted,
   left: allowances left over from last time ({ xp, wealth, plat }), or null for full ones.
   now: the server's time, x: this player's limits from the game's rules ({ rates, rw }; without it, the general ones),
   tune: the numbers from private/limits.
   Returns { ok, why, detail, left } */
function checkSave(prev, next, secs, left, now, x, tune) {
  const bad = broken(next);
  if (bad) return { ok: false, why: bad, detail: {}, left };
  /* every save stamps the device's time (seen); one from the future means the device clock was moved ahead,
     which would also have counted extra AFK time */
  if (num(now) && num(next.seen) && next.seen - now > CLOCK_AHEAD) return { ok: false, why: 'device clock ahead', detail: { ahead: Math.round((next.seen - now) / 1000) }, left, clock: true };
  const LIM = limitsFor(x, tune), full = Object.fromEntries(Object.entries(LIM).map(([k, l]) => [k, l.cap]));
  if (!prev || secs == null || broken(prev)) return { ok: true, why: 'first', detail: measures(next), left: full };
  const t = Math.max(0, secs) + SLACK_SECS, a = measures(prev), b = measures(next), out = {}, detail = { secs: Math.round(secs) };
  /* new upgrades have to be paid for: they count as Platinum still held, less what was paid in coins, and those coins
     count as still held too. An honest purchase comes out at 0. (Fewer upgrades than before, after a reset or a backup, counts for nothing) */
  const bought = Math.max(0, upgrades(next) - upgrades(prev)), coins = Math.max(0, paidInCoins(next) - paidInCoins(prev));
  b.plat += bought - coins / UPGRADES.coins; b.wealth += coins;
  if (bought || coins) detail.upgrades = { bought, coins };
  /* 0.1.70i: Homestead levels, worked out in home.js */
  if (x?.home) {
    if (x.home.why) return { ok: false, why: x.home.why, detail: { ...detail, home: x.home.detail }, left };
    b.wealth += x.home.value + x.home.rushed;
    if (x.home.value || x.home.rushed) detail.home = { levels: x.home.detail, value: Math.round(x.home.value), rushed: Math.round(x.home.rushed) };
  }
  for (const [k, l] of Object.entries(LIM)) {
    const have = Math.min(l.cap, (left && num(left[k]) ? left[k] : l.cap) + l.refill * t / 3600);
    const gain = b[k] - a[k], need = Math.max(0, gain - l.rate * t - (l.bonus || 0));
    detail[k] = { gain: Math.round(gain), steady: Math.round(l.rate * t), rewards: Math.round(l.bonus || 0), allowance: Math.round(have) };
    if (need > have) return { ok: false, why: `${k} grew too fast`, detail, left };
    out[k] = have - need;
  }
  /* time played can't grow faster than real time (with room for clocks) */
  const pa = prev.stats?.played || 0, pb = next.stats?.played || 0;
  if (num(pa) && num(pb) && pb - pa > 2 * t + 600) return { ok: false, why: 'play time grew too fast', detail: { ...detail, played: pb - pa }, left };
  return { ok: true, why: '', detail, left: out };
}

module.exports = { checkSave, itemsValue, upgrades, paidInCoins, UPGRADES, measures, wealth, game, limitsFor, LIMITS };
