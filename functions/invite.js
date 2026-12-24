/* INVITE FRIENDS (0.1.104)
   A player shares idleglade.com/?invite=<their name>. A new player who arrives that way (or types the name in during their
   first week) is linked to them, once and for good. Nothing is paid for signing up, only for real progress, read from the
   friend's accepted saves:
     finishes the story Arming Up   50 Platinum for the friend, 50 for the player who invited them
     reaches total level 150        100 Platinum more for the player who invited them
   The first 10 friends to finish Arming Up count. The Platinum arrives as a gift in the Inbox (see inbox.js), so the save check
   lets exactly that much through.
   Where it's kept (players can't read or write any of it):
     inviteOf/<friend>   { by, name, at, a, b, slot }   who invited them; when each step was paid; which of the 10 places they have (0: none left)
     invites/<player>    { n }                          how many of the 10 places are taken
     audit/<friend>.inv  1: waiting for Arming Up, 2: waiting for total level 150. Read with every save anyway, so nobody else costs a thing */
const STORY = 'main2', LEVEL = 150, PAY = { friend: 50, story: 50, level: 100 }, MOST = 10, JOIN_MS = 7 * 864e5;
const FRIEND_GIFT = 'pinvitedby1', giftId = (slot, step) => `pinvite${String(slot).padStart(2, '0')}${step}`;
const NAME = /^[A-Za-z0-9 _-]{3,16}$/;
const madeAt = s => s.createTime?.toMillis?.() || 0;

function makeInvites({ db, HttpsError, logger, rules, now = Date.now }) {
  const stop = (code, msg) => { throw new HttpsError(code, msg); };
  const of = uid => db.doc(`inviteOf/${uid}`), mine = uid => db.doc(`invites/${uid}`), save = uid => db.doc(`saves/${uid}`), rank = uid => db.doc(`ranks/${uid}`), ban = uid => db.doc(`bans/${uid}`);
  /* How far a save is: has it finished the story, and its total level */
  function far(s) {
    const L = rules.G('QUEST_LINES').find(l => l.id === STORY);
    return { story: Math.floor(Number(s?.qstep) || 0) >= L.start + L.quests.length, level: rules.withSave(s, () => rules.G('totalLvl')()) };
  }
  async function find(name) {
    const n = String(name || '').replace(/\s+/g, ' ').trim(); if (!NAME.test(n)) return null;
    const d = (await db.doc(`names/${n.toLowerCase()}`).get()).data(); if (!d?.uid) return null;
    const [r, b] = await Promise.all([rank(d.uid).get(), ban(d.uid).get()]);
    return b.exists ? null : { id: d.uid, name: r.data()?.name || n };
  }

  const OPS = {
    /* Who does this link belong to? (for the welcome screen, before there's an account) */
    async look(uid, d) { const p = await find(d.name); return { name: p?.name || '' }; },
    async status(uid) {
      if (!uid) return { on: true };
      const [o, m, sv, q] = await Promise.all([of(uid).get(), mine(uid).get(), save(uid).get(), db.collection('inviteOf').where('by', '==', uid).limit(60).get()]), i = o.data();
      const fr = q.docs.map(x => ({ id: x.id, ...x.data() })).sort((a, b) => a.at - b.at), rk = fr.length ? await db.getAll(...fr.map(f => rank(f.id))) : [];
      return { on: true, used: m.data()?.n || 0, most: MOST, can: sv.exists && !i && now() - madeAt(sv) < JOIN_MS, by: i ? { name: i.name, a: !!i.a } : null,
        friends: fr.map((f, k) => ({ name: rk[k]?.data?.()?.name || '', lv: rk[k]?.data?.()?.tl || 0, a: !!f.a, b: !!f.b, paid: !f.a || f.slot > 0 })) };
    },
    /* A new player says who invited them. Only once, in their first week, and only by someone who was here before them */
    async join(uid, d) {
      if (!uid) stop('unauthenticated', 'Sign in first');
      const sv = await save(uid).get(); if (!sv.exists) stop('failed-precondition', 'nosave');
      if ((await of(uid).get()).exists) stop('already-exists', 'had');
      if (now() - madeAt(sv) >= JOIN_MS) stop('failed-precondition', 'old');
      const p = await find(d.name); if (!p) stop('not-found', 'nobody');
      if (p.id === uid) stop('invalid-argument', 'self');
      const theirs = await save(p.id).get(); if (!theirs.exists) stop('not-found', 'nobody');
      if (madeAt(theirs) >= madeAt(sv)) stop('failed-precondition', 'newer');
      await db.runTransaction(async tx => {
        if ((await tx.get(of(uid))).exists) stop('already-exists', 'had');
        tx.set(of(uid), { by: p.id, name: p.name, at: now(), a: 0, b: 0, slot: 0 });
        tx.set(db.doc(`audit/${uid}`), { inv: 1 }, { merge: true });
      });
      logger.info('invite: linked', { uid, by: p.id });
      return { name: p.name };
    },
  };

  /* After an accepted save of a player who was invited (inv: from audit/<player>) */
  async function progress(uid, next, inv) {
    if (inv !== 1 && inv !== 2) return;
    const f = far(next); if (inv === 1 ? !f.story : f.level < LEVEL) return;
    const done = await db.runTransaction(async tx => {
      const o = (await tx.get(of(uid))).data(); if (!o) { tx.set(db.doc(`audit/${uid}`), { inv: 0 }, { merge: true }); return null; }
      const [m, b, r] = [await tx.get(mine(o.by)), await tx.get(ban(o.by)), await tx.get(rank(uid))], t = now(), who = r.data()?.name || 'Your friend';
      const n = m.data()?.n || 0, out = { by: o.by, a: false, b: false }, upd = {}; let slot = o.slot || 0; const mails = [];
      if (!o.a && f.story) {
        if (!b.exists && n < MOST) { slot = n + 1; tx.set(mine(o.by), { n: slot }, { merge: true }); mails.push([o.by, giftId(slot, 'a'), `${who} joined with your invite and finished Arming Up. Thanks for bringing them along!`, PAY.story]); }
        mails.push([uid, FRIEND_GIFT, `You finished Arming Up! Here's your reward for joining with ${o.name}'s invite.`, PAY.friend]);
        Object.assign(upd, { a: t, slot }); out.a = true;
      }
      if ((o.a || upd.a) && !o.b && slot && f.level >= LEVEL) {
        if (!b.exists) mails.push([o.by, giftId(slot, 'b'), `${who}, who you invited, reached total level ${LEVEL}!`, PAY.level]);
        upd.b = t; out.b = true;
      }
      if (Object.keys(upd).length) tx.set(of(uid), upd, { merge: true });
      for (const [to, id, body, plat] of mails) {
        tx.set(db.doc(`inbox/${to}/mail/${id}`), { from: 'dev', body, coins: 0, plat, at: t });
        tx.set(db.doc(`inbox/${to}`), { lastAt: t, last: body.slice(0, 120), lastFrom: 'dev' }, { merge: true });
        tx.set(db.doc(`audit/${to}`), { mailAt: t }, { merge: true });
      }
      tx.set(db.doc(`audit/${uid}`), { inv: (o.b || upd.b || !slot) ? 0 : 2 }, { merge: true });
      return out;
    });
    if (done?.a || done?.b) logger.info('invite: paid', { uid, ...done });
  }

  async function handle(req) {
    const d = req.data && typeof req.data === 'object' ? req.data : {}, op = String(d.op || ''), uid = req.auth?.uid || '';
    if (!Object.prototype.hasOwnProperty.call(OPS, op)) stop('invalid-argument', 'Unknown request');
    if (uid && (await ban(uid).get()).exists) stop('permission-denied', 'banned');
    return { now: now(), ...(await OPS[op](uid, d)) };
  }
  return { handle, progress };
}
/* Invite gifts marked as claimed in a save count for the Recruiter title, so ones that were never given are taken out. next is changed */
function dropFake(prev, next, gifts) {
  const m = next?.mail, had = prev?.mail || {}, bad = m && typeof m === 'object' ? Object.keys(m).filter(id => /^pinvite/.test(id) && !had[id] && !gifts[id]) : [];
  for (const id of bad) delete m[id];
  return bad;
}
module.exports = { makeInvites, dropFake, giftId, FRIEND_GIFT, PAY, LEVEL, MOST };
