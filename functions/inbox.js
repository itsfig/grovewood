/* INBOX (0.1.97): messages and gifts from the developer.
   - Only an account on the admin list (admins/<id>, which only the Firebase console can change) can send anything,
     see the list of players or read replies. Every request here is checked again on the server.
   - Players can only answer the developer, only in their own conversation, and only while the developer has left it open.
     There is no way to name another player in a player's request, so players can't message each other.
   - Nothing here can be read or written straight from a browser: the database rules don't list these places.
   Where it's kept:
     mail/<id>              to everyone: { kind, title, body, coins, plat, at, until, gone }
     inbox/<player>         their conversation: { open, lastAt, last, lastFrom, unread (replies the developer hasn't read), made, sent: [reply times] }
     inbox/<player>/mail/<id>   each message in it: { from: 'dev' | 'player', body, coins, plat, at }
     private/inbox          { allAt: last message to everyone, playerAt: last reply }
   Gifts: a claimed gift is marked in the player's save (save.mail[id]) at the same moment its coins are added, so the two can't
   come apart. saveGame looks up what a newly marked gift was worth (giftsFor) and lets exactly that much through. */
const DAY = 864e5, MAX = { title: 80, body: 2000, reply: 500, coins: 10000000, plat: 100000, players: 100, perDay: 20 };
const ID = /^[bp][a-z0-9]{8,40}$/;   // b...: to everyone, p...: to one player
const text = (s, n) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const whole = (v, most) => { const n = Number(v ?? 0); return Number.isInteger(n) && n >= 0 && n <= most ? n : null; };
const marksOf = s => (s && typeof s.mail === 'object' && s.mail && !Array.isArray(s.mail) ? s.mail : {});

/* The gift marks a save has that the last accepted one didn't */
const newMarks = (prev, next) => Object.keys(marksOf(next)).filter(id => ID.test(id) && !marksOf(prev)[id]).slice(0, 60);
/* A mark the last accepted save had can't disappear (or the gift could be claimed twice). next is changed; returns the ones put back */
function keepMarks(prev, next) {
  const had = marksOf(prev), gone = Object.keys(had).filter(id => !marksOf(next)[id]);
  if (gone.length) next.mail = { ...marksOf(next), ...Object.fromEntries(gone.map(id => [id, had[id]])) };
  return gone;
}
/* What the gifts marked between two saves are worth. worth: from giftsFor */
const giftSum = (prev, next, worth) => newMarks(prev, next).reduce((t, id) => ({ coins: t.coins + (worth[id]?.coins || 0), plat: t.plat + (worth[id]?.plat || 0) }), { coins: 0, plat: 0 });

function makeInbox({ db, HttpsError, logger, now = Date.now }) {
  const stop = (code, msg) => { throw new HttpsError(code, msg); };
  const box = uid => db.doc(`inbox/${uid}`), mailOf = uid => db.collection(`inbox/${uid}/mail`), stampRef = db.doc('private/inbox');

  /* When something was last sent to everyone, or answered: looked at no more than every 20 seconds, because every save asks */
  let stamp = { at: 0, d: {} };
  async function stamps() {
    if (now() - stamp.at > 20000) { try { stamp = { at: now(), d: (await stampRef.get()).data() || {} }; } catch (e) { stamp.at = now(); } }
    return stamp.d;
  }
  /* For the answer to a save: changes whenever there's something new in this player's Inbox */
  const mailAt = async (own, admin) => { const s = await stamps(); return Math.max(own || 0, s.allAt || 0, admin ? s.playerAt || 0 : 0); };

  /* Look up what newly claimed gifts are worth. since: when this account's save was first made.
     If the database can't be reached this throws, so the save is tried again instead of being turned down */
  async function giftsFor(uid, prev, next, since) {
    const out = {}, ids = newMarks(prev, next); if (!ids.length) return out;
    const docs = await Promise.all(ids.map(id => (id[0] === 'b' ? db.doc(`mail/${id}`) : db.doc(`inbox/${uid}/mail/${id}`)).get()));
    docs.forEach((d, i) => { const m = d.exists ? d.data() : null; if (!m || (ids[i][0] === 'b' ? since && since > m.at : m.from !== 'dev')) return; out[ids[i]] = { coins: m.coins || 0, plat: m.plat || 0 }; });
    return out;
  }

  async function names(uids) {
    const out = {}; if (!uids.length) return out;
    (await db.getAll(...uids.map(u => db.doc(`ranks/${u}`)))).forEach(s => { if (s.exists && s.data().name) out[s.id] = s.data().name; });
    return out;
  }
  const show = (id, m) => ({ id, from: m.from || 'dev', kind: m.kind, title: m.title, body: m.body || '', coins: m.coins || 0, plat: m.plat || 0, at: m.at, until: m.until });
  const talk = async (uid, n) => (await mailOf(uid).orderBy('at', 'desc').limit(n).get()).docs.map(d => show(d.id, d.data())).reverse();
  const madeAt = async (uid, b) => { if (b.made) return b.made; const s = await db.doc(`saves/${uid}`).get(); const t = s.exists ? s.createTime?.toMillis?.() || 0 : 0; if (t) await box(uid).set({ made: t }, { merge: true }); return t || now(); };

  const PLAYER = {
    /* Everything in this player's Inbox */
    async list(uid, d, admin) {
      const b = (await box(uid).get()).data() || {}, t = now();
      const [all, mine, made] = await Promise.all([db.collection('mail').orderBy('at', 'desc').limit(40).get(), b.lastAt ? talk(uid, 60) : [], madeAt(uid, b)]);
      const news = all.docs.map(x => ({ id: x.id, m: x.data() })).filter(({ m }) => !m.gone && m.until > t && !((m.coins || m.plat) && made > m.at)).map(({ id, m }) => show(id, m));   // a gift is for players who were already here
      let replies = 0;
      if (admin) (await db.collection('inbox').where('unread', '>', 0).limit(50).get()).docs.forEach(x => { replies += x.data().unread || 0; });
      return { news, mine, open: !!b.open, admin, replies };
    },
    /* May this player have this gift? The coins are added by the game and checked when it saves */
    async claim(uid, d) {
      const id = String(d.id || ''); if (!ID.test(id)) stop('invalid-argument', 'No such gift');
      const [snap, sv] = await Promise.all([(id[0] === 'b' ? db.doc(`mail/${id}`) : db.doc(`inbox/${uid}/mail/${id}`)).get(), db.doc(`saves/${uid}`).get()]);
      const m = snap.exists ? snap.data() : null; if (!m || !(m.coins || m.plat) || (id[0] === 'p' && m.from !== 'dev')) stop('not-found', 'No such gift');
      let save = null; try { save = JSON.parse(sv.data().save); } catch (e) {}
      if (!save) stop('failed-precondition', 'Save first');
      if (marksOf(save)[id]) return { had: true };
      if (id[0] === 'b' && (m.gone || m.until <= now() || (sv.createTime?.toMillis?.() || 0) > m.at)) stop('not-found', 'No such gift');
      return { coins: m.coins || 0, plat: m.plat || 0 };
    },
    /* Answer the developer. Only in a conversation the developer started and left open */
    async reply(uid, d) {
      const body = text(d.body, MAX.reply); if (!body) stop('invalid-argument', 'Write something first');
      const t = now(), id = 'p' + t.toString(36) + Math.random().toString(36).slice(2, 10);
      await db.runTransaction(async tx => {
        const b = (await tx.get(box(uid))).data();
        if (!b?.open) stop('failed-precondition', 'closed');
        const sent = (b.sent || []).filter(x => t - x < DAY);
        if (sent.length >= MAX.perDay || t - (sent[sent.length - 1] || 0) < 2000) stop('resource-exhausted', 'slow');
        tx.set(mailOf(uid).doc(id), { from: 'player', body, at: t });
        tx.set(box(uid), { lastAt: t, last: body.slice(0, 120), lastFrom: 'player', unread: (b.unread || 0) + 1, sent: [...sent, t] }, { merge: true });
        tx.set(stampRef, { playerAt: t }, { merge: true });
      });
      return { mine: await talk(uid, 60), open: true };
    },
  };

  const DEV = {
    /* to: 'all' or a list of account ids. key: made once per message by the game, so a double tap can't send it twice */
    async send(uid, d) {
      const all = d.to === 'all', key = String(d.key || ''), t = now();
      if (!/^[a-z0-9]{10,30}$/.test(key)) stop('invalid-argument', 'Try again');
      const title = text(d.title, MAX.title).replace(/\n/g, ' '), body = text(d.body, MAX.body), coins = whole(d.coins, MAX.coins), plat = whole(d.plat, MAX.plat);
      if (coins == null) stop('invalid-argument', `Gold has to be a whole number, up to ${MAX.coins.toLocaleString('en-US')}`);
      if (plat == null) stop('invalid-argument', `Platinum has to be a whole number, up to ${MAX.plat.toLocaleString('en-US')}`);
      if (!body && !coins && !plat) stop('invalid-argument', 'Write a message or add a gift');
      if (all) {
        if (!title) stop('invalid-argument', 'Give it a title');
        const days = [3, 7, 14, 30].includes(d.days) ? d.days : 30, ref = db.doc(`mail/b${key}`);
        await db.runTransaction(async tx => {
          if ((await tx.get(ref)).exists) return;
          tx.set(ref, { kind: d.kind === 'event' ? 'event' : 'news', title, body, coins, plat, at: t, until: t + days * DAY, by: uid });
          tx.set(stampRef, { allAt: t }, { merge: true });
        });
        stamp.at = 0; logger.info('inbox: sent to everyone', { by: uid, title, coins, plat });
        return { sent: 'all' };
      }
      const to = [...new Set(Array.isArray(d.to) ? d.to.map(String) : [])];
      if (!to.length || to.length > MAX.players || to.some(u => !/^[A-Za-z0-9_-]{6,128}$/.test(u))) stop('invalid-argument', `Choose between 1 and ${MAX.players} players`);
      const known = await db.getAll(...to.map(u => db.doc(`saves/${u}`)), { fieldMask: ['total'] });
      if (known.some(s => !s.exists)) stop('not-found', 'One of those players has no saved game. Nothing was sent');
      const batch = db.batch(), last = body || 'Sent a gift';
      for (const u of to) {
        batch.set(mailOf(u).doc('p' + key), { from: 'dev', body, coins, plat, at: t, by: uid });   // the same key again only writes the same message over itself
        batch.set(box(u), { lastAt: t, last: last.slice(0, 120), lastFrom: 'dev', open: !!d.reply }, { merge: true });
        batch.set(db.doc(`audit/${u}`), { mailAt: t }, { merge: true });
      }
      await batch.commit(); logger.info('inbox: sent', { by: uid, to, coins, plat });
      return { sent: to.length };
    },
    /* Players to choose from: the most recently active first */
    async players() {
      const q = await db.collection('saves').orderBy('updated', 'desc').select('total', 'updated').limit(300).get(), n = await names(q.docs.map(x => x.id));
      return { players: q.docs.map(x => ({ uid: x.id, name: n[x.id] || '', total: x.data().total || 0, at: x.data().updated?.toMillis?.() || 0 })) };
    },
    /* 0.1.104e: Drop check. What the castle has given each player, to compare with its odds (Dev Menu > Account). Rubies are there as a yardstick: an ordinary drop */
    async drops(uid) {
      const q = await db.collection('saves').orderBy('updated', 'desc').select('save', 'updated').limit(300).get(), rows = [];
      const num = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0), ebony = l => Object.keys(l || {}).reduce((t, id) => t + (/_ebony$/.test(id) ? num(l[id]) : 0), 0);
      for (const x of q.docs) {
        let st = null; try { st = JSON.parse(x.data().save).stats; } catch (e) {}
        const kn = num(st?.targets?.eb_knight), ki = num(st?.targets?.eb_king); if (!kn && !ki) continue;
        rows.push({ uid: x.id, me: x.id === uid, kn, ki, dk: ebony(st.loot?.eb_knight), di: ebony(st.loot?.eb_king), ru: num(st.loot?.eb_knight?.gem_ruby) });
      }
      const n = await names(rows.map(r => r.uid));
      return { looked: q.docs.length, rows: rows.sort((a, b) => b.kn - a.kn).map(({ uid: u, ...r }) => ({ ...r, name: n[u] || '' })) };
    },
    async talks() {
      const q = await db.collection('inbox').orderBy('lastAt', 'desc').limit(100).get(), n = await names(q.docs.map(x => x.id));
      return { talks: q.docs.map(x => { const b = x.data(); return { uid: x.id, name: n[x.id] || '', last: b.last || '', from: b.lastFrom, at: b.lastAt, unread: b.unread || 0, open: !!b.open }; }) };
    },
    /* One conversation, and which gifts in it have been claimed. Opening it marks the replies as read */
    async talk(uid, d) {
      const who = String(d.uid || ''); if (!/^[A-Za-z0-9_-]{6,128}$/.test(who)) stop('invalid-argument', 'No such player');
      const [b, list, sv, n] = await Promise.all([box(who).get(), talk(who, 100), db.doc(`saves/${who}`).get(), names([who])]);
      if (b.data()?.unread) await box(who).set({ unread: 0 }, { merge: true });
      let got = {}; try { got = marksOf(JSON.parse(sv.data().save)); } catch (e) {}
      return { uid: who, name: n[who] || '', open: !!b.data()?.open, list: list.map(m => ({ ...m, got: !!got[m.id] })) };
    },
    async open(uid, d) { const who = String(d.uid || ''); if (!(await box(who).get()).exists) stop('not-found', 'No such conversation'); await box(who).set({ open: !!d.on }, { merge: true }); await db.doc(`audit/${who}`).set({ mailAt: now() }, { merge: true }); return { open: !!d.on }; },
    async sent() { return { list: (await db.collection('mail').orderBy('at', 'desc').limit(30).get()).docs.filter(x => !x.data().gone).map(x => show(x.id, x.data())) }; },
    /* Take back a message to everyone. It's only marked, so a gift claimed a moment ago still checks out */
    async unsend(uid, d) { const id = String(d.id || ''); if (!/^b[a-z0-9]+$/.test(id)) stop('invalid-argument', 'No such message'); const ref = db.doc(`mail/${id}`); if (!(await ref.get()).exists) stop('not-found', 'No such message'); await ref.set({ gone: true }, { merge: true }); await stampRef.set({ allAt: now() }, { merge: true }); stamp.at = 0; return { ok: true }; },
  };

  async function handle(req) {
    const uid = req.auth?.uid; if (!uid) stop('unauthenticated', 'Sign in first');
    const d = req.data && typeof req.data === 'object' ? req.data : {}, op = String(d.op || '');
    const own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null);
    const [ban, adm] = await Promise.all([db.doc(`bans/${uid}`).get(), db.doc(`admins/${uid}`).get()]);
    if (ban.exists) stop('permission-denied', 'banned');
    const dev = own(DEV, op);
    if (dev) { if (!adm.exists) { logger.warn('inbox: not the developer', { uid, op }); stop('permission-denied', 'Only the developer can do that'); } return { now: now(), ...(await dev(uid, d)) }; }
    const fn = own(PLAYER, op); if (!fn) stop('invalid-argument', 'Unknown request');
    return { now: now(), ...(await fn(uid, d, adm.exists)) };
  }
  return { handle, giftsFor, mailAt };
}
module.exports = { makeInbox, keepMarks, newMarks, giftSum, MAX };
