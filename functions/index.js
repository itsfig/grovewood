/* GROVEWOOD SERVER (Firebase Cloud Functions, 0.1.66)
   - hello:     the server's clock (so AFK time and daily rewards can't be won by changing the device's clock)
                and the public key players' devices need to sign up for notifications.
   - saveGame:  the only way a player's save reaches their account. Checked against the last accepted save
                (see check.js); a save that grew impossibly fast is turned down, the account is flagged for the
                admins (flags/<player>), and the player gets their last accepted save back.
   - sendPush:  every 5 minutes, sends the notifications that are due (push/<player>: AFK time full, building
                done, Task queue finished, out of supplies, daily reward ready).
   Deployed by GitHub (.github/workflows/functions.yml) whenever anything in functions/ changes. */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { setGlobalOptions, logger } = require('firebase-functions/v2');
const admin = require('firebase-admin');
const webpush = require('web-push');
const { checkSave } = require('./check');
const { limitsReader } = require('./limits');
const { keepGifts, track, startedOver } = require('./once');
const { checkFirst } = require('./first');
const { checkHome } = require('./home');
const { achPoints } = require('./ach');
const { rankFields, perId } = require('./rank');
const rules = require('./rules');
const { makeInbox, keepMarks, giftSum } = require('./inbox');
const { makeDiscord } = require('./discord');
const { makeInvites, dropFake } = require('./invite');
const { makePush } = require('./push');
const { replay, differences } = require('./replay');

/* 0.1.69: the server works out each time away again and compares (see replay.js). For now it only watches:
   mismatches are counted (stats/replay) and noted on the player's flag (flags/<player>.replay), and nobody is set back.
   Once it has been right for everyone for a while, it can start enforcing. */
const REPLAY_ENFORCE = false;
async function watchReplay(uid, a, prevS, ver) {
  const st = db.doc('stats/replay'), at = Date.now();
  try {
    if (!a || typeof a.start !== 'string' || typeof a.end !== 'string' || !Number.isFinite(a.to) || a.start.length > 900000 || a.end.length > 900000) return;
    if (a.to > at + 120000) { await st.set({ future: INC(1) }, { merge: true }); return; }
    const t0 = Date.now(), out = replay(a.start, a.to), ms = Date.now() - t0;
    const start = JSON.parse(a.start), diffs = differences(JSON.parse(a.end), JSON.parse(out));
    const sameStart = !!prevS && differences(start, prevS).length === 0;
    await st.set({ [diffs.length ? 'mismatched' : 'matched']: INC(1), [sameStart ? 'startSame' : 'startDiffers']: INC(1), lastAt: TS() }, { merge: true });
    if (diffs.length) {
      const away = Math.round((a.to - (start.seen || a.to)) / 1000);
      await db.doc(`flags/${uid}`).set({ replays: INC(1), replay: { at: TS(), away, ver: String(ver || '').slice(0, 40), diffs, ms } }, { merge: true });
      logger.warn('away replay mismatch', { uid, away, diffs });
    }
  } catch (e) {
    logger.error('away replay failed', { uid, e: String(e && e.stack || e).slice(0, 600) });
    await st.set({ failed: INC(1) }, { merge: true }).catch(() => {});
  }
}

/* Rankings prizes the new save collected: did the player really place there? (the top 3 of that week or month) */
const LABEL_SWITCH = Date.UTC(2026, 11, 19, 4, 22);   // as in js/cloud.js: periods that began before it also kept 0.1.55's labels
const perStart = id => id[0] === 'w' ? +id.slice(1) * 604800000 + 345600000 : Date.UTC(Math.floor(+id.slice(1) / 100), +id.slice(1) % 100 - 1, 1);
async function prizeChecks(uid, prevS, next) {
  const out = {};
  for (const [id, place] of Object.entries(next?.prz || {})) {
    if (prevS?.prz?.[id] != null || !(place >= 1 && place <= 3) || !/^[wm]\d+$/.test(id)) continue;
    const start = perStart(id), fields = ['g_' + id];
    if (start < LABEL_SWITCH) fields.push('g_' + id[0] + new Date(start).toISOString().slice(0, 10).replace(/-/g, ''));
    const by = {};
    for (const f of fields) (await db.collection('ranks').orderBy(f, 'desc').limit(3).get()).docs.forEach(x => { by[x.id] = Math.max(by[x.id] || 0, x.data()[f] || 0); });
    const top = Object.entries(by).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
    out[id] = top.indexOf(uid) + 1;
  }
  return out;
}
/* This player's limits from the game's rules; if the rules ever fail, the general limits are used instead */
function limitsInfo(prevS, next, prizes, prevAt, now) {
  try {
    const a = rules.bestRates(prevS), b = rules.bestRates(next);
    const rw = rules.rewards(prevS, next, (id, place) => prizes[id] === place);
    let home = null; try { home = checkHome(prevS, next, prevAt, now); } catch (e) { logger.error('homestead not checked', { e: String(e && e.stack || e).slice(0, 400) }); }
    return { rates: { xp: Math.max(a.xp, b.xp), value: Math.max(a.value, b.value) }, rw, home, barXp: rules.barXp(prevS, next) + rules.matXp(prevS, next), matValue: rules.matValue(prevS, next) };   // 0.1.90f: plus gems and bones used up
  } catch (e) { logger.error('rules failed', { e: String(e && e.stack || e) }); return null; }
}

admin.initializeApp();
setGlobalOptions({ region: 'us-central1', maxInstances: 20, memory: '256MiB' });
const db = admin.firestore(); db.settings({ ignoreUndefinedProperties: true });
const TS = admin.firestore.FieldValue.serverTimestamp, INC = admin.firestore.FieldValue.increment;
const saveLimits = limitsReader(db.doc('private/limits'), logger);   // see limits.js
const INBOX = makeInbox({ db, HttpsError, logger });   // messages and gifts from the developer (0.1.97, see inbox.js)
const INVITES = makeInvites({ db, HttpsError, logger, rules });   // invite a friend (0.1.104, see invite.js)
const SITE = 'https://idleglade.com/';

/* The notification keys are made once, the first time they're needed, and kept where no player can read them */
let VAPID = null;
async function vapid() {
  if (VAPID) return VAPID;
  const ref = db.doc('private/vapid');
  VAPID = await db.runTransaction(async tx => {
    const s = await tx.get(ref);
    if (s.exists) return s.data();
    const k = webpush.generateVAPIDKeys(); tx.create(ref, { publicKey: k.publicKey, privateKey: k.privateKey, at: TS() });
    return k;
  });
  return VAPID;
}

const PUSH = makePush({ db, webpush, vapid, logger, site: SITE, del: admin.firestore.FieldValue.delete });   // notifications (see push.js)

exports.hello = onCall(async () => ({ now: Date.now(), vapid: (await vapid()).publicKey }));

exports.saveGame = onCall(async req => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first');
  const d = req.data || {};
  if (typeof d.save !== 'string' || d.save.length > 900000) throw new HttpsError('invalid-argument', 'No save');
  let next; try { next = JSON.parse(d.save); } catch (e) { throw new HttpsError('invalid-argument', 'Unreadable save'); }
  const [ban, adm] = await Promise.all([db.doc(`bans/${uid}`).get(), db.doc(`admins/${uid}`).get()]);
  if (ban.exists) throw new HttpsError('permission-denied', 'banned');
  const ref = db.doc(`saves/${uid}`), aref = db.doc(`audit/${uid}`), rref = db.doc(`ranks/${uid}`);
  let prizes = {}, gifts = {}, s0 = null, prev0 = null;
  try { s0 = await ref.get(); const p0 = s0.data(); prev0 = p0?.save ? JSON.parse(p0.save) : null; prizes = await prizeChecks(uid, prev0, next); } catch (e) {}
  /* 0.1.97: gifts from the Inbox claimed since the last save. If they can't be looked up, the game tries this save again */
  if (s0?.exists) try { gifts = await INBOX.giftsFor(uid, prev0, next, s0.createTime?.toMillis?.() || 0); } catch (e) { logger.error('gifts not looked up', { uid, e: String(e).slice(0, 300) }); throw new HttpsError('unavailable', 'Try again'); }
  const tune = await saveLimits();
  const fake = dropFake(prev0, next, gifts); if (fake.length) logger.warn('invite gifts that were never given', { uid, fake });
  let inv = 0;   // invited, and still on the way to a reward
  let prevKept = null, lower = null;   // lower: the save about to be replaced, when the new one is far behind it
  const res = await db.runTransaction(async tx => {
    const [snap, asnap, rsnap] = await Promise.all([tx.get(ref), tx.get(aref), tx.get(rref)]);
    const fsnap = asnap.exists && asnap.data().held ? await tx.get(db.doc(`flags/${uid}`)) : null;   // held: has an admin let them in?
    const now = Date.now(), prev = snap.exists ? snap.data() : null, au = asnap.exists ? asnap.data() : {};
    let prevS = null; try { prevS = prev?.save ? JSON.parse(prev.save) : null; } catch (e) {}
    prevKept = prevS; lower = prev?.save && (Number(prev.total) || 0) >= (Number(d.total) || 0) + 20 ? { save: prev.save, total: prev.total } : null;
    const prevAt = prev?.updated?.toMillis?.() || 0;
    const x = prevS && prevAt ? limitsInfo(prevS, next, prizes, prevAt, now) : null;
    const gift = prevS ? giftSum(prevS, next, gifts) : { coins: 0, plat: 0 };
    if (x) { x.rw.coins += gift.coins; x.rw.plat += gift.plat; } else if (gift.coins || gift.plat) throw new HttpsError('unavailable', 'Try again');
    const r = checkSave(prevS, next, prevAt ? (now - prevAt) / 1000 : null, au.left, now, x, tune);
    if (!r.ok && !adm.exists) {   // admins test freely
      tx.set(db.doc(`flags/${uid}`), { count: INC(1), last: { why: r.why, detail: r.detail, ver: String(d.ver || '').slice(0, 40), at: TS() }, first: au.flagged ? au.flagged : now }, { merge: true });
      tx.set(aref, { flagged: au.flagged || now }, { merge: true });
      logger.warn('save turned down', { uid, why: r.why, detail: r.detail });
      return { ok: false, why: r.why, clock: !!r.clock, save: prev?.save || null, ver: prev?.ver || '', now };
    }
    /* one-time rewards (see once.js): gift marks can't disappear; anything paid for a second time is noted */
    let keep = fake.length ? JSON.stringify(next) : d.save, once = null;
    try {
      const back = prevS ? keepGifts(prevS, next) : [];
      const mailBack = prevS ? keepMarks(prevS, next) : [];   // claimed gifts stay claimed
      if (back.length || mailBack.length) keep = JSON.stringify(next);
      if (prevS) once = track(au.once, prevS, next, prev?.restoredAt?.toMillis?.() || 0);
      if ((back.length || once?.again.length) && !adm.exists) {
        const note = [...back.map(g => 'gift mark removed: ' + g), ...(once?.again || [])].slice(0, 30);
        tx.set(db.doc(`flags/${uid}`), { repeats: INC(note.length), repeat: { what: note, played: [prevS.stats?.played || 0, next.stats?.played || 0], plat: [prevS.plat || 0, next.plat || 0], ver: String(d.ver || '').slice(0, 40), at: TS() } }, { merge: true });
        logger.warn('one-time rewards repeated', { uid, note });
      }
    } catch (e) { logger.error('one-time rewards not checked', { uid, e: String(e && e.stack || e).slice(0, 400) }); }
    tx.set(ref, {
      save: keep, total: Math.max(0, Math.min(99999, Number(d.total) || 0)), played: Math.max(0, Math.floor(Number(next.stats?.played) || 0)),
      ver: String(d.ver || '').slice(0, 40), by: String(d.by || '').slice(0, 24), at: now, updated: TS(),
    }, { merge: true });
    /* a first save that nobody could have earned stays off the Rankings until an admin has looked (see first.js) */
    let held = !!au.held && fsnap?.data()?.held !== false && !startedOver(next);
    if (r.why === 'first' && !adm.exists) {
      try {
        const f = checkFirst(next, now);
        if (!f.ok) {
          held = true;
          tx.set(db.doc(`flags/${uid}`), { held: true, first: au.flagged || now, firstSave: { why: f.why, ...f.detail, ver: String(d.ver || '').slice(0, 40), at: TS() } }, { merge: true });
          logger.warn('first save held off the Rankings', { uid, why: f.why, detail: f.detail });
        }
      } catch (e) { logger.error('first save not checked', { uid, e: String(e && e.stack || e).slice(0, 400) }); }
    }
    /* the Rankings entry, from this save (only once the player has picked a name for the Rankings) */
    let rk = au.rk || null, ap = null; try { ap = achPoints(prevS, next, au.unmet); } catch (e) { logger.error('achievement points not added up', { uid, e: String(e && e.stack || e).slice(0, 400) }); }
    const rank = rsnap.exists ? rsnap.data() : null;
    /* 0.1.83: a Rankings name that isn't allowed (it got past the game's own check) is replaced, and the player is asked for a new one */
    try {
      if (rank?.name && rules.G('nameBad')(rank.name)) {
        const old = String(rank.name).slice(0, 40), nn = 'Adventurer' + String(parseInt(uid.slice(-6), 36) % 100000).padStart(5, '0');
        rank.name = nn;
        tx.set(rref, { name: nn }, { merge: true });
        tx.delete(db.doc(`names/${old.toLowerCase()}`));
        tx.set(db.doc(`names/${nn.toLowerCase()}`), { uid });
        tx.set(ref, { nameFix: now }, { merge: true });
        tx.set(db.doc(`flags/${uid}`), { badName: { was: old, at: TS() } }, { merge: true });
        logger.warn('rankings name replaced', { uid, was: old, now: nn });
      }
    } catch (e) { logger.error('name not checked', { uid, e: String(e && e.stack || e).slice(0, 300) }); }
    if (rank?.name && !held) {
      const out = rankFields(next, rank, au.rk, prev?.rkReset, now, ap ? ap.ap : d.ap, prevS, (x?.rates.xp || 0) * 2 * 11 * 3600);   // one time away: 11 hours at most, with 2x XP
      let eq; try { eq = rules.G('rankLook')(next); } catch (e) { logger.error('look not worked out', { uid, e: String(e && e.stack || e).slice(0, 300) }); }   // 0.1.99: the character shown in the Rankings (text, so a piece taken off is gone)
      let tt = ''; try { tt = rules.G('earnedTitle')(next, ap?.unmet); } catch (e) {}   // 0.1.99i: a title earned with an achievement
      rk = out.base; tx.set(rref, { ...out.fields, tt, ...(eq ? { eq } : {}), updated: TS() }, { merge: true });
    }
    tx.set(aref, { left: r.left, at: now, rk, held, ...(ap && (ap.unmet.length || au.unmet?.length) ? { unmet: ap.unmet } : {}), ...(once && once.text !== au.once ? { once: once.text } : {}) }, { merge: true });
    inv = held ? 0 : au.inv || 0;
    return { ok: true, now, ranked: held || !!rank?.name, held, mail: au.mailAt || 0 };
  });
  if (res.ok && inv) await INVITES.progress(uid, next, inv).catch(e => logger.error('invite not looked at', { uid, e: String(e && e.stack || e).slice(0, 400) }));
  if (res.ok && d.due && typeof d.due === 'object') { try { const p = await PUSH.plan(uid, d.due, d.hidden === true); res.push = p ? p.devices : 0; } catch (e) { logger.error('notifications not planned', { uid, e: String(e && e.stack || e).slice(0, 300) }); } }
  if (res.ok) res.mail = await INBOX.mailAt(res.mail, adm.exists).catch(() => 0);   // changes when there's something new in their Inbox
  /* 0.1.99n: a save that drops 20 levels or more (a new game over an old one) keeps a copy of the old one with the player's backups */
  if (res.ok && lower) try {
    const now = Date.now(), ref2 = db.doc(`backups/${uid}/versions/low_${new Date(now).toISOString().slice(0, 10)}`), had = await ref2.get();
    if (!had.exists || (had.data().total || 0) < lower.total) await ref2.set({ ...lower, ver: 'a much lower save', at: TS(), atMs: now });
    logger.warn('save replaced by a much lower one', { uid, from: lower.total, to: d.total });
  } catch (e) { logger.error('old save not kept', { uid, e: String(e).slice(0, 300) }); }
  if (res.ok && d.away) await watchReplay(uid, d.away, prevKept, d.ver);
  return res;
});

/* The Inbox: a player's messages, gifts and answers, and the developer's side of it (0.1.97) */
exports.inbox = onCall(req => INBOX.handle(req));

/* Joining the Discord from the Shop (0.1.101e, see discord.js) */
const DISCORD = makeDiscord({ db, HttpsError, logger });
exports.discord = onCall(req => DISCORD.handle(req));

/* Inviting friends (0.1.104, see invite.js) */
exports.invite = onCall(req => INVITES.handle(req));

/* ---------- notifications (see push.js) ---------- */
exports.sendPush = onSchedule({ schedule: 'every 5 minutes', timeoutSeconds: 120 }, async () => {
  try { await PUSH.sendDue(); } catch (e) { logger.error('notifications failed', { e: String(e && e.stack || e).slice(0, 400) }); }
  try { await require('./rescue')(db, admin.firestore.Timestamp, logger); } catch (e) { logger.error('rescue failed', { e: String(e && e.stack || e).slice(0, 400) }); }   // Dec 23 2026: see rescue.js
});
/* From Settings: a test right away, a test the way the real ones go (op 'later'), or what's planned and sent (op 'status') */
exports.testPush = onCall(async req => {
  const uid = req.auth?.uid, me = String(req.data?.me || '').slice(0, 40), op = req.data?.op;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first');
  return op === 'status' ? PUSH.status(uid, me) : op === 'later' ? PUSH.later(uid) : PUSH.test(uid, me);
});
