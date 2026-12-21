/* The save-check limits (0.1.70c) are kept in Firestore, in private/limits, where no player can read them, and can be
   changed there without a deploy. The numbers below are only the starting point: the server fills the document in with
   them the first time, and uses them again for any value that is missing, isn't a number or is outside [lowest, highest]
   (the lowest ones still leave honest players room, so a typo there can't set anyone back). */
const START = {
  //              start    lowest   highest
  xpRoom:        [4.375,   3.5,     20],        // times the fastest XP this player can earn (3.5 = 2x XP with every hit Perfect)
  xpAllowance:   [200000,  100000,  5000000],   // most saved up
  xpRefill:      [200000,  50000,   5000000],   // per hour
  coinRoom:      [3,       2,       20],        // times the best coin value this player can earn
  coinAllowance: [60000,   50000,   2000000],   // room for a rare find or two
  coinRefill:    [25000,   10000,   1000000],
  platAllowance: [10,      5,       1000],
  platRefill:    [4,       2,       500],
};
const DEFAULTS = Object.fromEntries(Object.entries(START).map(([k, [v]]) => [k, v]));

/* Usable limits from whatever the document holds, and the names of the values that had to be ignored */
function readLimits(doc) {
  const tune = { ...DEFAULTS }, ignored = [];
  for (const [k, [, lo, hi]] of Object.entries(START)) {
    const v = doc?.[k];
    if (typeof v === 'number' && v >= lo && v <= hi) tune[k] = v; else ignored.push(k);
  }
  return { tune, ignored };
}

/* A function that gives the current limits. Looks at the document at most every 5 minutes (every minute after a
   failure) and never throws: if it can't be read, the last good limits are kept. */
function limitsReader(ref, logger, clock = Date.now) {
  let tune = { ...DEFAULTS }, until = 0;
  return async () => {
    if (clock() < until) return tune;
    try {
      const s = await ref.get();
      if (s.exists) {
        const r = readLimits(s.data()); tune = r.tune;
        if (r.ignored.length) logger.warn('private/limits: values ignored', { ignored: r.ignored });
      } else await ref.create(DEFAULTS).catch(() => {});   // another copy of the server may have just made it
      until = clock() + 5 * 60e3;
    } catch (e) { until = clock() + 60e3; logger.error('limits not read', { e: String(e).slice(0, 300) }); }
    return tune;
  };
}

module.exports = { DEFAULTS, readLimits, limitsReader };
