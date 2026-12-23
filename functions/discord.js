/* JOIN THE DISCORD (0.1.101e): 200 Platinum and the Alpha Tester role, once per player and once per Discord account.
   How it works:
     start    the game asks for a link to Discord's own approval page. The link carries a one-time code that belongs to this player.
     finish   Discord sends the player back to idleglade.com/discord, which passes on what Discord gave it. The server asks Discord
              who they are, adds them to the server, gives the role, and only then puts the gift aside.
     status   the game asks whether it's done. The gift is claimed and checked like any gift in the Inbox (see inbox.js).
   Needs two secrets in the repository (Settings > Secrets and variables > Actions), handed over when the server is deployed:
     DISCORD_CLIENT_SECRET  and  DISCORD_BOT_TOKEN   (both from the same app on Discord's developer page)
   Until everything on Discord's side is right, the button stays hidden for players, and admins are told what's missing.
   Where it's kept (players can't read or write any of it):
     discordWait/<code>   { uid, at }                      a link that hasn't been used yet
     discordOf/<player>   { id, name, at, role, code }     which Discord account belongs to this player
     discordUsers/<id>    { uid, at }                      and the other way around */
const GUILD = '1582562334486822975', ROLE = /alpha\s*tester/i, BACK = 'https://idleglade.com/discord', API = 'https://discord.com/api/v10';
const GIFT = 'pdiscordlink1', PLAT = 200, LINK_MS = 15 * 60e3;
const INVITE = 1n, ADMIN = 8n, MANAGE_ROLES = 1n << 28n;

function makeDiscord({ db, HttpsError, logger, now = Date.now, web = (...a) => fetch(...a), env = process.env, random = () => require('crypto').randomBytes(24).toString('hex') }) {
  const stop = (code, msg) => { throw new HttpsError(code, msg); };
  const secret = () => String(env.DISCORD_CLIENT_SECRET || '').trim(), bot = () => String(env.DISCORD_BOT_TOKEN || '').trim();
  const wait = c => db.doc(`discordWait/${c}`), of = uid => db.doc(`discordOf/${uid}`), user = id => db.doc(`discordUsers/${id}`);

  /* One request to Discord. form: sent as a form (their sign-in pages want that) */
  async function ask(method, path, { auth, json, form } = {}) {
    for (let i = 0; ; i++) {
      const r = await web(API + path, { method, headers: { 'User-Agent': 'DiscordBot (https://idleglade.com, 1.0)', ...(auth ? { Authorization: auth } : {}), ...(json ? { 'Content-Type': 'application/json' } : form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) }, body: json ? JSON.stringify(json) : form ? new URLSearchParams(form).toString() : undefined, signal: AbortSignal.timeout(8000) });
      let d = null; try { d = await r.json(); } catch (e) {}
      if (r.status === 429 && i < 2 && (d?.retry_after || 9) < 4) { await new Promise(ok => setTimeout(ok, d.retry_after * 1000 + 100)); continue; }
      return { status: r.status, ok: r.status >= 200 && r.status < 300, d };
    }
  }
  const asBot = (method, path, json) => ask(method, path, { auth: 'Bot ' + bot(), json });

  /* Is everything on Discord's side right? Looked at every 10 minutes (every 20 seconds while something is missing) */
  let state = { at: 0, ok: false, why: '' };
  async function look() {
    if (!secret() || !bot()) return { why: 'The two Discord secrets aren\'t on the server yet' };
    const app = await asBot('GET', '/applications/@me'); if (!app.ok) return { why: app.status === 401 ? 'Discord doesn\'t accept the bot token' : `Discord answered ${app.status}` };
    if (!(app.d.redirect_uris || []).includes(BACK)) return { why: `Add ${BACK} as a redirect on the app's OAuth2 page` };
    const id = app.d.id, cc = await ask('POST', '/oauth2/token', { auth: 'Basic ' + Buffer.from(`${id}:${secret()}`).toString('base64'), form: { grant_type: 'client_credentials', scope: 'identify' } });
    if (cc.status === 401 || (cc.status === 400 && cc.d?.error === 'invalid_client')) return { why: 'Discord doesn\'t accept the client secret' };
    const [me, roles] = [await asBot('GET', '/users/@me'), await asBot('GET', `/guilds/${GUILD}/roles`)];
    const mem = roles.ok && me.ok ? await asBot('GET', `/guilds/${GUILD}/members/${me.d.id}`) : null;
    if (!mem?.ok) return { why: 'The bot isn\'t in the Discord server yet' };
    const mine = roles.d.filter(r => r.id === GUILD || mem.d.roles.includes(r.id)), can = mine.reduce((t, r) => t | BigInt(r.permissions || 0), 0n), top = Math.max(0, ...mine.map(r => r.position));
    const role = roles.d.find(r => ROLE.test(r.name) && !r.managed);
    if (!role) return { why: 'There is no role called Alpha Tester' };
    if (!(can & ADMIN) && !(can & INVITE)) return { why: 'The bot needs the Create Invite permission' };
    if (!(can & ADMIN) && !(can & MANAGE_ROLES)) return { why: 'The bot needs the Manage Roles permission' };
    if (top <= role.position) return { why: 'In the server\'s role list, the bot\'s role has to be above Alpha Tester' };
    return { ok: true, app: id, role: role.id };
  }
  async function ready() {
    if (now() - state.at < (state.ok ? 600e3 : 20e3)) return state;
    let s; try { s = await look(); } catch (e) { s = { why: 'Discord couldn\'t be reached' }; logger.warn('discord: not reached', { e: String(e).slice(0, 200) }); }
    if (!s.ok && s.why !== state.why) logger.warn('discord: not ready', { why: s.why });
    return (state = { ok: false, why: '', ...s, at: now() });
  }
  const giveRole = async (id, role) => { const r = await asBot('PUT', `/guilds/${GUILD}/members/${id}/roles/${role}`); if (!r.ok) logger.warn('discord: role not given', { id, status: r.status, code: r.d?.code }); return r.ok; };

  const OPS = {
    async status(uid) {
      const s = await ready(); if (!uid) return { on: s.ok };
      const [mine, adm] = await Promise.all([of(uid).get(), db.doc(`admins/${uid}`).get()]), m = mine.data() || {};
      if (s.ok && m.id && m.role === false && now() - (m.tried || 0) > 600e3) { const role = await giveRole(m.id, s.role); await of(uid).set({ role, tried: now() }, { merge: true }); }   // the role didn't work last time: once more
      return { on: s.ok, name: m.id ? m.name : '', ...(adm.exists && !s.ok ? { why: s.why } : {}) };
    },
    async start(uid) {
      if (!uid) stop('unauthenticated', 'Sign in first');
      const s = await ready(); if (!s.ok) stop('failed-precondition', 'off');
      const [mine, sv] = await Promise.all([of(uid).get(), db.doc(`saves/${uid}`).get()]), m = mine.data() || {}, t = now();
      if (!sv.exists) stop('failed-precondition', 'nosave');
      if (m.id) return { name: m.name };
      let code = m.code; if (!code || t - (m.codeAt || 0) > LINK_MS / 3) {   // a fresh link, unless the last one is only minutes old
        code = random(); if (m.code) await wait(m.code).delete().catch(() => {});
        await wait(code).set({ uid, at: t }); await of(uid).set({ code, codeAt: t }, { merge: true });
      }
      return { url: 'https://discord.com/oauth2/authorize?' + new URLSearchParams({ response_type: 'code', client_id: s.app, scope: 'identify guilds.join', redirect_uri: BACK, state: code, prompt: 'consent' }) };
    },
    /* From the page Discord sends them back to. It may be open in another browser than the game (or in the Discord app's),
       so there is no sign-in here: the one-time code says which player this is */
    async finish(_, d) {
      const code = String(d.code || ''), st = String(d.state || '');
      if (!/^[A-Za-z0-9_-]{6,200}$/.test(code) || !/^[a-f0-9]{48}$/.test(st)) stop('invalid-argument', 'expired');
      const w = await db.runTransaction(async tx => { const x = await tx.get(wait(st)); if (x.exists) tx.delete(wait(st)); return x.exists ? x.data() : null; });
      if (!w || now() - w.at > LINK_MS) stop('not-found', 'expired');
      const uid = w.uid; await of(uid).set({ code: '', codeAt: 0 }, { merge: true });
      const [ban, s] = [await db.doc(`bans/${uid}`).get(), await ready()];
      if (ban.exists) stop('permission-denied', 'banned'); if (!s.ok) stop('unavailable', 'off');
      const basic = 'Basic ' + Buffer.from(`${s.app}:${secret()}`).toString('base64');
      const tk = await ask('POST', '/oauth2/token', { auth: basic, form: { grant_type: 'authorization_code', code, redirect_uri: BACK } });
      const token = tk.ok && String(tk.d.scope || '').includes('guilds.join') ? tk.d.access_token : '';
      if (!token) { logger.warn('discord: code not accepted', { uid, status: tk.status, error: tk.d?.error }); stop('not-found', 'expired'); }
      try {
        const me = await ask('GET', '/users/@me', { auth: 'Bearer ' + token }); if (!me.ok || !/^\d{5,25}$/.test(me.d?.id || '')) stop('unavailable', 'again');
        const id = me.d.id, name = String(me.d.global_name || me.d.username || 'Discord').slice(0, 60);
        const check = (a, b) => { if (a.data()?.uid && a.data().uid !== uid) stop('already-exists', 'taken'); if (b.data()?.id && b.data().id !== id) stop('already-exists', 'other'); };
        check(await user(id).get(), await of(uid).get());
        const j = await asBot('PUT', `/guilds/${GUILD}/members/${id}`, { access_token: token });   // 201: added now, 204: was already in
        if (!j.ok) { logger.warn('discord: not added', { uid, id, status: j.status, code: j.d?.code }); if (j.d?.code === 50013 || j.d?.code === 50001) state.at = 0; stop('failed-precondition', j.d?.code === 40007 ? 'dcban' : j.d?.code === 30001 ? 'full' : 'again'); }
        const role = await giveRole(id, s.role);
        await db.runTransaction(async tx => {
          const [a, b] = [await tx.get(user(id)), await tx.get(of(uid))]; check(a, b);
          if (b.data()?.id) return;
          const t = now();
          tx.set(user(id), { uid, at: t }); tx.set(of(uid), { id, name, at: t, role, tried: t }, { merge: true });
          tx.set(db.doc(`inbox/${uid}/mail/${GIFT}`), { from: 'dev', body: 'Thanks for joining our Discord!', coins: 0, plat: PLAT, at: t });
        });
        logger.info('discord: linked', { uid, id, joined: j.status === 201, role });
        return { name, role, joined: j.status === 201 };
      } finally { await ask('POST', '/oauth2/token/revoke', { auth: basic, form: { token, token_type_hint: 'access_token' } }).catch(() => {}); }   // nothing from Discord is kept but the id and name
    },
  };
  async function handle(req) {
    const d = req.data && typeof req.data === 'object' ? req.data : {}, op = String(d.op || ''), uid = req.auth?.uid || '';
    if (!Object.prototype.hasOwnProperty.call(OPS, op)) stop('invalid-argument', 'Unknown request');
    if (uid && op !== 'finish' && (await db.doc(`bans/${uid}`).get()).exists) stop('permission-denied', 'banned');
    return { now: now(), ...(await OPS[op](uid, d)) };
  }
  return { handle };
}
module.exports = { makeDiscord, GIFT, PLAT };
