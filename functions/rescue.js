/* RESCUE (Dec 23 2026): a save that was replaced by a much lower one goes back in that player's backups.
   The database can still be read as it was up to an hour ago, so this looks back in steps and keeps the furthest-along save it finds.
   It only ever adds a backup: nobody's save is changed. An admin picks it in the Dev Menu to put it back. */
const DROP = 20, UNTIL = Date.parse('2026-12-24T12:00:00Z'), BACK = [58, 50, 42, 34, 26, 18, 10, 5];
module.exports = async function rescue(db, Timestamp, logger, now = Date.now()) {
  if (now > UNTIL) return 0;
  const cur = await db.collection('saves').get(), best = {};
  for (const m of BACK) {
    try {
      const old = await db.runTransaction(tx => tx.get(db.collection('saves')), { readOnly: true, readTime: Timestamp.fromMillis(now - m * 60000) });
      old.forEach(d => { const x = d.data(); if (x.save && (x.total || 0) > (best[d.id]?.total || 0)) best[d.id] = x; });
    } catch (e) { logger.warn('rescue: could not look back', { m, e: String(e).slice(0, 200) }); }
  }
  let n = 0;
  for (const d of cur.docs) {
    const b = best[d.id], t = d.data().total || 0; if (!b || b.total < t + DROP) continue;
    const ref = db.doc(`backups/${d.id}/versions/rescue_1223`), had = await ref.get();
    if (had.exists && (had.data().total || 0) >= b.total) continue;
    await ref.set({ save: b.save, ver: 'the reset', total: b.total, at: Timestamp.fromMillis(now), atMs: now, rescued: true }); n++;
    logger.warn('rescue: kept a save', { uid: d.id, from: t, to: b.total });
  }
  logger.info('rescue: looked', { saves: cur.size, kept: n });
  return n;
};
