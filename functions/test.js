/* Quick checks for check.js: run with `node test.js` (GitHub runs it before every deploy) */
const { checkSave } = require('./check');
let bad = 0;
const ok = (name, cond) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) bad++; };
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
process.exit(bad ? 1 : 0);
