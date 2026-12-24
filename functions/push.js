/* NOTIFICATIONS (0.1.66; moved here and made visible in 0.1.104f)
   push/<player>  { subs: { <device>: subscription }, due: { <type>: { t, title?, body? } }, next, active }
   - The game works out when each notification is due, as if you left right now, and sends that along with every save (plan).
     Before 0.1.104f each device wrote it to the database itself, and if that didn't work nobody could tell.
   - Every 5 minutes what's due is sent to all the player's devices (sendDue), unless they're playing at that moment.
   - audit/<player>.sent: the last few that went out and how that went, for Settings (status). */
const TEXT = {
  afk: ['Your adventurer has stopped', 'AFK time is full. Come back to collect your progress and keep going.'],
  build: ['Building finished', 'Something in your Homestead is ready.'],
  queue: ['Task queue finished', 'Your queued tasks are done.'],
  out: ['Out of supplies', 'Your adventurer ran out and stopped.'],
  daily: ['Daily reward ready', 'Your daily reward is waiting for you in the Shop.'],
  later: ['Notifications are working', 'This one took the same way as the real ones.'],
};
const HOUR = 3600e3, PLAYING = 120e3, KEEP = 5;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const clean = (s, n) => String(s || '').replace(/[<>]/g, '').slice(0, n);
const nextOf = due => { const t = Object.values(due).map(x => x?.t).filter(x => x > 0); return t.length ? Math.min(...t) : null; };

function makePush({ db, webpush, vapid, logger, site, del, now = Date.now }) {
  const doc = uid => db.doc(`push/${uid}`), audit = uid => db.doc(`audit/${uid}`);
  async function keys() { const k = await vapid(); webpush.setVapidDetails(site, k.publicKey, k.privateKey); }
  /* One notification to every device: what each answered. Devices that signed out are listed in gone */
  async function toAll(subs, type, x, opts) {
    const body = JSON.stringify({ title: clean(x.title, 60) || TEXT[type][0], body: clean(x.body, 140) || TEXT[type][1], tag: type, url: site });
    return Promise.all(Object.entries(subs).map(([id, sub]) => webpush.sendNotification(sub, body, opts).then(() => ({ id, ok: true }), e => ({ id, ok: false, code: e.statusCode || 0, why: String(e.body || e.message || '').slice(0, 160) }))));
  }
  const isGone = r => !r.ok && (r.code === 404 || r.code === 410);

  /* With a save: when each notification is due. away: the game is in the background, so they aren't playing */
  async function plan(uid, want, away) {
    const s = await doc(uid).get(); if (!s.exists) return null;
    const p = s.data(), t = now(), due = {};
    if (!Object.keys(p.subs || {}).length) return { devices: 0 };
    for (const type of Object.keys(TEXT)) {
      if (type === 'later') { if (p.due?.later?.t > t - HOUR) due.later = p.due.later; continue; }
      const x = want && own(want, type) ? want[type] : null, at = Number(x?.t);
      if (!x || !Number.isFinite(at) || at < t - HOUR || at > t + 60 * 24 * HOUR) continue;
      due[type] = { t: Math.round(at), ...(x.title ? { title: clean(x.title, 60) } : {}), ...(x.body ? { body: clean(x.body, 140) } : {}) };
    }
    await doc(uid).update({ due, next: nextOf(due), active: away ? 0 : t });
    return { devices: Object.keys(p.subs).length };
  }

  async function sendDue() {
    const t = now(), q = await db.collection('push').where('next', '<=', t).limit(400).get(); if (q.empty) return 0;
    await keys(); let n = 0;
    await Promise.all(q.docs.map(async d => { try {
      const p = d.data(), due = { ...(p.due || {}) }, subs = p.subs || {}, gone = new Set(), log = [], playing = t - (p.active || 0) < PLAYING;
      for (const [type, x] of Object.entries(p.due || {})) {
        if (!own(TEXT, type) || !x) { delete due[type]; continue; }
        if (!(x.t <= t) || (playing && type !== 'later')) continue;   // playing right now: the next save sets new times
        delete due[type]; if (t - x.t > 6 * HOUR) continue;   // too late to be useful
        const res = await toAll(subs, type, x, { TTL: 6 * 3600, urgency: 'high' }); n++;
        for (const r of res) if (isGone(r)) gone.add(r.id); else if (!r.ok) logger.warn('push failed', { uid: d.id, type, code: r.code, why: r.why });
        log.push({ type, at: t, ok: res.filter(r => r.ok).length, of: res.length, code: res.find(r => !r.ok)?.code || 0 });
      }
      if (Object.keys(due).length === Object.keys(p.due || {}).length) return;   // nothing happened: look again in 5 minutes
      const upd = { due, next: nextOf(due), sentAt: t }; for (const id of gone) upd[`subs.${id}`] = del();
      await d.ref.update(upd);
      if (log.length) { const a = await audit(d.id).get(); await audit(d.id).set({ sent: [...log.reverse(), ...(a.data()?.sent || [])].slice(0, KEEP) }, { merge: true }); }
    } catch (e) { logger.error('push not sent', { uid: d.id, e: String(e && e.stack || e).slice(0, 400) }); } }));
    logger.info('push: sent', { players: q.docs.length, n }); return n;
  }

  /* Settings: what's planned and what went out. Nothing is sent */
  async function status(uid, me) {
    const [s, a] = await Promise.all([doc(uid).get(), audit(uid).get()]), p = s.data() || {}, subs = p.subs || {};
    return { devices: Object.keys(subs).length, mine: !!me && own(subs, me), next: Object.entries(p.due || {}).filter(([k, x]) => own(TEXT, k) && x?.t > 0).map(([type, x]) => ({ type, t: x.t })).sort((x, y) => x.t - y.t), sent: a.data()?.sent || [] };
  }
  /* A test that waits its turn like the real ones: sent at the next 5-minute round after a minute */
  async function later(uid) {
    const s = await doc(uid).get(), p = s.data() || {}; if (!Object.keys(p.subs || {}).length) return { devices: 0 };
    const due = { ...(p.due || {}), later: { t: now() + 60e3 } };
    await doc(uid).update({ due, next: nextOf(due) }); return { devices: Object.keys(p.subs).length, planned: true };
  }
  /* A test right away. At most one every 30 seconds */
  async function test(uid, me) {
    const t = now(), [s, a] = await Promise.all([doc(uid).get(), audit(uid).get()]), subs = s.data()?.subs || {};
    if (t - (a.data()?.pushTestAt || 0) < 30000) return { wait: true };
    await audit(uid).set({ pushTestAt: t }, { merge: true });
    if (!Object.keys(subs).length) return { devices: 0, sent: 0, errors: [] };
    await keys();
    const res = await toAll(subs, 'later', { title: 'Test notification', body: 'Notifications are working. You\'ll hear from us when something\'s ready.' }, { TTL: 600, urgency: 'high' }), upd = {};
    for (const r of res) if (isGone(r)) upd[`subs.${r.id}`] = del();
    if (Object.keys(upd).length) await doc(uid).update(upd);
    return { devices: res.length, sent: res.filter(r => r.ok).length, errors: res.filter(r => !r.ok).map(r => ({ device: r.id === me ? 'this device' : 'another device', code: r.code, why: r.why })) };
  }
  return { plan, sendDue, status, later, test };
}
module.exports = { makePush, TEXT };
