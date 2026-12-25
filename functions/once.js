/* ONE-TIME REWARDS (0.1.70f)
   The save checks compare a save with the one before it, so a mark that disappeared and came back would look like a new reward.
   - Gifts: a mark the last accepted save had can't disappear (keepGifts puts it back in the save that's kept).
   - Everything else (achievements, quests, building levels, prizes, daily rewards): the server keeps its own list of
     what each player has been paid for (audit/<player>.once, as text) and notes repeats on the player's flag. Watch only:
     starting over or going back to a backup really does take marks away, so nobody is set back for it. */
const GIFTS = ['gift157', 'gift170', 'gift182', 'gift102'];

/* Returns the names of the gift marks that had to be put back (next is changed) */
function keepGifts(prev, next) {
  const gone = GIFTS.filter(g => prev?.mig?.[g] && !next.mig?.[g]);
  if (gone.length) next.mig = { ...next.mig, ...Object.fromEntries(gone.map(g => [g, 1])) };
  return gone;
}

const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
function marks(s) {
  return {
    ach: Object.keys(s?.ach || {}).filter(k => s.ach[k] && s.ach[k] !== 'ready'), q: num(s?.qstep), day: typeof s?.daily?.last === 'string' ? s.daily.last.slice(0, 10) : '',
    home: Object.fromEntries(Object.entries(s?.home || {}).filter(([, l]) => num(l) > 0)), prz: Object.keys(s?.prz || {}).filter(k => s.prz[k] > 0),
  };
}
const join = (a, b) => ({
  ach: [...new Set([...a.ach, ...b.ach])], q: Math.max(a.q, b.q), day: a.day > b.day ? a.day : b.day, prz: [...new Set([...a.prz, ...b.prz])],
  home: Object.fromEntries([...new Set([...Object.keys(a.home), ...Object.keys(b.home)])].map(k => [k, Math.max(a.home[k] || 0, b.home[k] || 0)])),
});
/* A new game: hardly played, and next to nothing earned */
const startedOver = s => num(s.stats?.played) < 900 && Object.values(s.skills || {}).reduce((t, k) => t + num(k?.xp), 0) < 50000 && num(s.plat) < 60 && !Object.keys(s.prz || {}).length;

/* text: the list kept so far, restoredAt: when an admin last put a backup back (0 if never).
   Returns the new list (text), and which rewards this save was paid for a second time */
function track(text, prev, next, restoredAt = 0) {
  let had = null; try { had = text ? JSON.parse(text) : null; } catch (e) {}
  const p = marks(prev), n = marks(next);
  if (!had || had.r !== restoredAt) had = { ...p, r: restoredAt };   // the first time, or after an admin's restore: from the save as it is now
  if (startedOver(next) && num(next.stats?.played) < num(prev?.stats?.played)) return { text: JSON.stringify({ ...n, r: restoredAt }), again: [] };
  const again = [];
  for (const a of n.ach) if (!p.ach.includes(a) && had.ach.includes(a)) again.push('ach ' + a);
  if (n.q > p.q && had.q > p.q) again.push(`quests ${p.q}-${Math.min(n.q, had.q)}`);
  for (const [k, l] of Object.entries(n.home)) { const l0 = p.home[k] || 0; if (l > l0 && (had.home[k] || 0) > l0) again.push(`${k} ${l0}-${Math.min(l, had.home[k])}`); }
  for (const z of n.prz) if (!p.prz.includes(z) && had.prz.includes(z)) again.push('prize ' + z);
  if (n.day && n.day !== p.day && n.day <= had.day) again.push('daily ' + n.day);
  return { text: JSON.stringify({ ...join(had, n), r: restoredAt }), again };
}

module.exports = { GIFTS, keepGifts, marks, track, startedOver };
