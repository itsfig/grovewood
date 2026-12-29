/* INBOX (0.1.97): update notes, event news, and messages and gifts from the developer.
   Update notes and events come with the game, so everyone sees them. Messages and gifts come from the server
   (functions/inbox.js) and need an account. The developer's own tabs (Send, Replies) only show for an admin account,
   and the server checks that again for every request.
   S.mail = { gift id: when it was claimed }, S.mailRead = { id: 1 } for what's been opened, S.talkSeen: newest message seen in the conversation */
const INBOX = { news: [], mine: [], open: false, replies: 0, at: 0, got: 0, busy: false, tab: 'in', openId: '', talks: null, talk: null, players: null, sent: null };
const MAIL_IC = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 4.5h16A2.5 2.5 0 0 1 22.5 7v.3L12 13.6 1.5 7.3V7A2.5 2.5 0 0 1 4 4.5zM1.5 9.7 12 16l10.5-6.3V17a2.5 2.5 0 0 1-2.5 2.5H4A2.5 2.5 0 0 1 1.5 17z"/></svg>';
const mailTile = `<span class="si mailic">${MAIL_IC}</span>`;
const inboxOn = () => typeof CLOUD !== 'undefined' && CLOUD.state === 'in' && !!CLOUD.user && !CLOUD.pending && !DEVSNAP;
const mailText = t => esc(t).replace(/\n/g, '<br>');
const mailDay = t => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(d.getFullYear() !== n.getFullYear() ? { year: 'numeric' } : {}) }); };
const giftChip = m => (m.coins ? `<span class="gch">${COIN}<b>${fmt(m.coins)}</b></span>` : '') + (m.plat ? `<span class="gch">${PLAT}<b>${fmt(m.plat)}</b></span>` : '');
const isGift = m => !!(m.coins || m.plat);
const giftLeft = m => m.from !== 'player' && isGift(m) && !S.mail?.[m.id];

/* ---------- what's in it ---------- */
const curNote = () => CHANGELOG[0];
/* Which update notes were read is kept in the save, and on this device too: loading the account's save right after reading them doesn't bring them back */
const notesHere = () => { try { return localStorage.getItem('gw_notes') === curVer; } catch (e) { return false; } };
function notesRead() { const was = S.lastVer !== curVer; S.lastVer = curVer; try { localStorage.setItem('gw_notes', curVer); } catch (e) {} if (was) save(); inboxDot(); if (view === 'inbox' && INBOX.tab === 'in') rInbox(); }
const notesNew = () => S.lastVer !== curVer && !notesHere() ? CHANGELOG.filter(c => verNum(c.v) > verNum(S.lastVer)).length || 1 : 0;
function inboxItems() {
  const out = [], n = notesNew(), c = curNote();
  out.push({ id: 'notes', at: c.at ? +new Date(c.at + 'T12:00') : Date.now(), ic: SCROLL, title: n > 1 ? `${n} new updates` : `Update ${c.v}`, sub: String(c.notes[0]).replace(/<[^>]*>/g, ''), fresh: n > 0, day: 1 });
  if (yuleOn()) out.push({ id: 'ev_' + YULE.id, at: +YULE.from, ic: picIcon('art/logging/tree2-spruce.webp'), title: `${YULE.name} event`, sub: `${YULE.hours} hours of double XP every day until the end of the year`, fresh: !S.mailRead?.['ev_' + YULE.id] && !S.yule?.start, day: 1 });   // already joined in: not news
  if (CLOUD.state === 'in') {
    for (const m of INBOX.news) out.push({ id: m.id, at: m.at, ic: isGift(m) ? WEALTH : m.kind === 'event' ? picIcon('art/icons/trophy.webp') : mailTile, title: m.title, sub: m.body.split('\n')[0] || 'A gift for you', gift: giftLeft(m) ? m : null, fresh: giftLeft(m) || !S.mailRead?.[m.id] });
    const l = INBOX.mine[INBOX.mine.length - 1], gifts = INBOX.mine.filter(giftLeft);
    if (l) out.push({ id: 'talk', at: l.at, ic: mailTile, title: 'Message from the Developer', sub: `${l.from === 'player' ? 'You: ' : ''}${l.body.split('\n')[0] || 'Sent you a gift'}`, gift: gifts.length ? { coins: gifts.reduce((t, m) => t + m.coins, 0), plat: gifts.reduce((t, m) => t + m.plat, 0) } : null, ...(n => ({ fresh: n > 0, n }))(INBOX.mine.filter(m => m.from === 'dev' && (giftLeft(m) || m.at > (S.talkSeen || 0))).length) });
  }
  return out.sort((a, b) => !!b.fresh - !!a.fresh || b.at - a.at);
}
const inboxNew = () => inboxItems().reduce((t, i) => t + (i.fresh ? i.n || 1 : 0), 0);   // everything unread, each message in the conversation counted
const cnt = n => n > 0 ? `<i class="ibn" aria-label="${n} unread">${n > 99 ? '99+' : n}</i>` : '';
function inboxDot() {
  const t = document.querySelector('.tabs [data-tab=inbox]'); if (!t) return;
  let n = 0; try { n = inboxNew() + (CLOUD.admin ? INBOX.replies : 0); } catch (e) {}
  if (t.dataset.count !== String(n > 9 ? '9+' : n)) t.dataset.count = n > 9 ? '9+' : n;
  if (t.classList.contains('badge') !== n > 0) t.classList.toggle('badge', n > 0);
  document.querySelectorAll('#p-inbox [data-ibtab]').forEach(b => { const k = b.dataset.ibtab, h = cnt(k === 'in' ? inboxNew() : k === 'talks' ? INBOX.replies : 0), o = b.querySelector('.ibn'); if ((o?.outerHTML || '') !== h) { o?.remove(); b.insertAdjacentHTML('beforeend', h); } });
}

/* ---------- getting it ---------- */
async function inboxLoad(quiet = true) {
  if (!inboxOn() || INBOX.busy || !fbFn) return; INBOX.busy = true;
  const who = CLOUD.user.uid;
  try {
    const r = await fnCall('inbox', { op: 'list' });
    if (CLOUD.user?.uid === who) { INBOX.news = r.news || []; INBOX.mine = r.mine || []; INBOX.open = !!r.open; INBOX.replies = r.replies || 0; INBOX.got = Date.now(); INBOX.err = ''; inboxTidy(); }
  } catch (e) { INBOX.err = 'Your messages couldn\'t load. Check your connection.'; if (!quiet) toast(INBOX.err); }
  INBOX.busy = false; inboxShow(); giftPopSoon();
}
/* The answer to every save says when something last changed */
function inboxPing(at) { if (at && at !== INBOX.at) { const first = !INBOX.at && INBOX.got; INBOX.at = at; if (!first) inboxLoad(); } }
/* Marks for messages that are long gone aren't kept (claimed gifts always are) */
function inboxTidy() { for (const k in S.mailPop || {}) if (![...INBOX.news, ...INBOX.mine].some(m => m.id === k)) delete S.mailPop[k]; const has = new Set([...INBOX.news.map(m => m.id), 'ev_' + YULE.id]); for (const k in S.mailRead || {}) if (!has.has(k)) delete S.mailRead[k]; }
function inboxShow() { inboxDot(); if (view === 'inbox' && INBOX.tab === 'in') rInbox(); if (INBOX.openId && !$('sheet').hidden && $('sheetBody').querySelector('[data-mailopen]') && document.activeElement?.id !== 'mailReply') openMail(INBOX.openId, true); }
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - INBOX.got > 60e3) inboxLoad(); });
setInterval(() => { if (!document.hidden && Date.now() - INBOX.got > 600e3) inboxLoad(); }, 60e3);
/* a conversation that's open on screen keeps up by itself */
setInterval(() => { if (!document.hidden && INBOX.openId === 'talk' && !$('sheet').hidden && $('sheetBody').querySelector('[data-mailopen]') && Date.now() - INBOX.got > 20e3) inboxLoad(); }, 5e3);

/* ---------- the screen ---------- */
function rInbox() {
  const dev = typeof CLOUD !== 'undefined' && CLOUD.admin; if (!dev) INBOX.tab = 'in';
  const seg = dev ? `<div class="seg seg3 ibtabs" role="tablist">${[['in', 'Inbox'], ['send', 'Send'], ['talks', 'Replies']].map(([k, t]) => `<button role="tab" data-ibtab="${k}" aria-selected="${INBOX.tab === k}">${t}${cnt(k === 'in' ? inboxNew() : k === 'talks' ? INBOX.replies : 0)}</button>`).join('')}</div>` : '';
  if (INBOX.tab === 'send') return rSend(seg);
  if (INBOX.tab === 'talks') return rTalks(seg);
  const list = inboxItems(), any = list.some(i => i.fresh && !i.gift);
  const rows = list.map(i => `<button class="card ibrow${i.fresh ? ' fresh' : ' read'}" data-mail="${i.id}">${i.ic}<span class="ibt"><b>${esc(i.title)}${i.fresh ? `<span class="newtag">${i.n > 1 ? i.n + ' ' : ''}NEW</span>` : ''}</b><small>${esc(i.sub)}</small></span><span class="ibr"><small>${i.day ? new Date(i.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : mailDay(i.at)}</small>${i.fresh ? '' : '<small class="ibrd">✓ Read</small>'}${i.gift ? `<span class="gchs">${giftChip(i.gift)}</span>` : ''}</span></button>`).join('');
  $('p-inbox').innerHTML = `<div class="ibhead"><h2>Inbox${dev ? '' : cnt(inboxNew())}</h2>${any ? '<button class="btn ghost" data-iball="1">Mark all as read</button>' : ''}</div>${seg}
    ${CLOUD.state === 'out' ? '<div class="tip acask"><b>Sign in to get messages and gifts</b><span>Gifts and messages from the developer are sent to your account.</span><button class="btn gold" data-acct="open">Sign in</button></div>' : ''}
    ${INBOX.err && CLOUD.state === 'in' ? `<p class="note">${INBOX.err}</p>` : ''}
    <div class="list">${rows}</div><button class="btn ghost iball" data-notes="1">See all past updates</button>`;
  inboxDot();
  if (Date.now() - INBOX.got > 15e3) inboxLoad();
}
const giftBox = (m, got) => `<div class="mgift"><span class="gchs">${giftChip(m)}</span>${got ? '<span class="pill ok">✓ Claimed</span>' : `<button class="btn gold" data-mailclaim="${m.id}">Claim</button>`}</div>`;
const bubble = (m, mine, tail) => `<div class="mbub ${mine ? 'me' : 'them'}">${m.body ? `<p>${mailText(m.body)}</p>` : ''}${isGift(m) ? tail : ''}<small>${mailDay(m.at)}</small></div>`;
function openMail(id, again) {
  if (id === 'notes') { openNotes(notesNew() > 0); notesRead(); return; }
  const keep = again ? $('mailReply')?.value || '' : '', y = $('sheetBody').querySelector('.mtalk')?.scrollTop;
  sheetId = null; monId = null; nodeId = null; sheetShop = false; INBOX.openId = id;
  const head = (ic, t, s) => `<div class="shead" data-mailopen="1"><span class="ic notesic">${ic}</span><div><b>${esc(t)}</b><small>${s}</small></div><button class="btn ghost" data-close="1">Close</button></div>`;
  if (id === 'talk') {
    const L = INBOX.mine; if (!L.length) return;
    S.talkSeen = Math.max(S.talkSeen || 0, L[L.length - 1].at);
    $('sheetBody').innerHTML = `${head(mailTile, 'The Developer', 'Private messages')}<div class="mtalk">${L.map(m => bubble(m, m.from === 'player', giftBox(m, !giftLeft(m)))).join('')}</div>
      ${INBOX.open ? '<form class="mform" id="mailForm"><textarea id="mailReply" rows="2" maxlength="500" placeholder="Write a reply" aria-label="Your reply"></textarea><button class="btn gold" type="submit">Send</button></form>' : '<p class="note">This conversation is closed.</p>'}`;
    if (keep) $('mailReply').value = keep;
    const t = $('sheetBody').querySelector('.mtalk'); t.scrollTop = again && y != null && y < t.scrollHeight - t.clientHeight - 120 ? y : t.scrollHeight;
  } else {
    const ev = id === 'ev_' + YULE.id, m = ev ? { title: `${YULE.name} event`, body: `Happy holidays! Every day until the end of the year, you can start ${YULE.hours} hours of double XP in every skill.\n\nStart it whenever suits you. It keeps going while you're away.`, at: +YULE.from } : INBOX.news.find(x => x.id === id);
    if (!m) return;
    (S.mailRead ||= {})[id] = 1; if (isGift(m)) S.mailPop = { ...S.mailPop, [id]: Date.now() };   // opened here: no need for the pop-up
    $('sheetBody').innerHTML = `${head(ev ? picIcon('art/logging/tree2-spruce.webp') : isGift(m) ? WEALTH : m.kind === 'event' ? picIcon('art/icons/trophy.webp') : mailTile, m.title, mailDay(m.at))}${m.body ? `<p class="mbody">${mailText(m.body)}</p>` : ''}${isGift(m) ? giftBox(m, !giftLeft(m)) : ''}${ev || m.kind === 'event' ? '<button class="btn gold sellq" data-mailgo="events">See Events</button>' : ''}`;
  }
  $('sheet').hidden = false; save(); inboxDot(); if (view === 'inbox') rInbox();
}
/* 0.1.112b: a gift gets a pop-up, once each (S.mailPop), as soon as nothing else is on screen. Later leaves it in the Inbox. Messages without a gift don't */
const giftNext = () => [...INBOX.news, ...INBOX.mine].filter(m => giftLeft(m) && !S.mailPop?.[m.id]).sort((a, b) => a.at - b.at)[0];
function giftPopSoon() { clearTimeout(giftPopSoon.t); if (inboxOn() && !DEVSNAP && giftNext()) giftPopSoon.t = setTimeout(giftPop, 2500); }
function giftPop() {
  const m = inboxOn() && !DEVSNAP && giftNext(); if (!m) return;
  const busy = !booted || document.hidden || !$('modal').hidden || !$('sheet').hidden || INBOX.busy || (typeof gReading === 'function' && gReading()) || document.querySelector('.fullpop, .lvlup, .modal:not([hidden]), #daily:not([hidden]), #welcome:not([hidden]), #splash:not([hidden]), #dev:not([hidden]), #moreMenu:not([hidden]), .updwall:not([hidden])');
  if (busy || view === 'inbox') { giftPopSoon.t = setTimeout(giftPop, 1500); return; }   // (already looking at the Inbox: it's right there)
  S.mailPop = { ...S.mailPop, [m.id]: Date.now() }; save(); openGift(m);
}
function openGift(m) {
  const got = !giftLeft(m); sheetId = null; monId = null; nodeId = null; sheetShop = false; tqOpen = false; INBOX.openId = null;
  $('sheetBody').innerHTML = `<div class="giftpop" data-giftpop="${m.id}"><small class="gpk">${got ? 'It\'s yours' : 'A gift for you'}</small><h2>${esc(m.title || 'From the Developer')}</h2>
    <div class="gpw">${m.plat ? `<span>${PLAT}<b>${fmt(m.plat)}</b><small>Platinum</small></span>` : ''}${m.coins ? `<span>${COIN}<b>${fmt(m.coins)}</b><small>Gold</small></span>` : ''}</div>
    ${m.body ? `<p class="mbody">${mailText(m.body)}</p>` : ''}
    ${got ? '<p class="slotdone">✓ Added to your account</p><button class="btn gold sellq" data-giftshop="1">Go to the Shop</button><button class="btn ghost sellq" data-close="1">Close</button>'
      : `<button class="btn gold sellq" data-mailclaim="${m.id}">Claim</button><button class="btn ghost sellq" data-close="1">Later</button><p class="note">It also waits for you in your Inbox.</p>`}</div>`;
  $('sheet').hidden = false; $('sheetBody').scrollTop = 0;
}
document.addEventListener('click', e => { if (e.target.closest('[data-giftshop]')) { closeSheet(); go('shop'); giftPopSoon(); } else if (e.target.closest('.giftpop [data-close]')) giftPopSoon(); });
/* The server says what the gift is; the coins and the "claimed" mark go into the save together, and it's sent straight away */
async function claimMail(id, btn) {
  if (!inboxOn()) { toast(DEVSNAP ? 'Turn off Dev Mode first' : 'Sign in first'); return; }
  if (S.mail?.[id] || claimMail.busy) return; claimMail.busy = true; if (btn) btn.disabled = true;
  try {
    const save0 = S, r = await fnCall('inbox', { op: 'claim', id });
    if (S !== save0) throw 0;   // another save was loaded meanwhile: ask again
    S.mail = { ...S.mail, [id]: Date.now() };
    if (r.had) toast('You already claimed this one');
    else {
      S.coins += r.coins; S.stats.coins += r.coins; S.stats.gave = (S.stats.gave || 0) + (r.coins || 0); if (S.plat == null && typeof platInit === 'function') platInit(); S.plat = (S.plat || 0) + r.plat; S.stats.plat = (S.stats.plat || 0) + r.plat;
      try { sfx('achievement'); } catch (e) {} toast([r.coins && `+${fmt(r.coins)} coins`, r.plat && `+${fmt(r.plat)} Platinum`].filter(Boolean).join(' · '));
    }
    save(); rTop(); checkAch(); CLOUD.dirty = true; cloudPush();
  } catch (e) { toast(/not-found/.test(e?.code || '') ? 'This gift isn\'t available any more' : 'Couldn\'t reach the server. Try again'); if (btn) btn.disabled = false; }
  claimMail.busy = false; inboxDot(); if (view === 'inbox') rInbox();
  const pop = !$('sheet').hidden && $('sheetBody').querySelector(`[data-giftpop="${CSS.escape(id)}"]`), m = pop && [...INBOX.news, ...INBOX.mine].find(x => x.id === id);
  if (m) openGift(m); else if (INBOX.openId && !$('sheet').hidden) openMail(INBOX.openId, true);
}

/* ---------- the developer's side ---------- */
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(36).padStart(2, '0')).join('').slice(0, 24);
const DRAFT = { to: 'all', who: {}, kind: 'news', title: '', body: '', coins: '', plat: '', days: 30, reply: true, key: '', q: '' };
const devErr = e => { const c = String(e?.code || '').replace('functions/', ''); return c === 'permission-denied' ? 'Only the developer account can do that' : /not-found|internal/.test(c) && !/players|message|conversation/.test(e.message) ? 'The server is still updating. Try again in a few minutes' : e?.message || 'Something went wrong. Try again'; };
const ago = t => t ? `${dur(Math.max(60, (Date.now() - t) / 1000))} ago` : 'never';
const nm = p => p.name || `No name (…${p.uid.slice(-5)})`;
async function devGet(op, d, then) { try { const r = await fnCall('inbox', { op, ...d }); then(r); } catch (e) { toast(devErr(e)); } }
function playerRows() {
  if (!INBOX.players) return '<p class="note">Loading players…</p>';
  const q = DRAFT.q.trim().toLowerCase(), l = INBOX.players.filter(p => !q || p.name.toLowerCase().includes(q) || p.uid.toLowerCase().includes(q));
  return l.slice(0, 60).map(p => `<button class="plpick" role="checkbox" aria-checked="${!!DRAFT.who[p.uid]}" data-ibpick="${esc(p.uid)}"><i></i><b>${esc(nm(p))}</b><small>Level ${fmt(p.total)} · ${ago(p.at)}</small></button>`).join('') || '<p class="note">No players match that.</p>';
}
function rSend(seg) {
  const D = DRAFT, all = D.to === 'all', n = Object.keys(D.who).length;
  if (!all && !INBOX.players) devGet('players', {}, r => { INBOX.players = r.players; if ($('ibPlayers')) $('ibPlayers').innerHTML = playerRows(); });
  if (all && !INBOX.sent) devGet('sent', {}, r => { INBOX.sent = r.list; if (view === 'inbox' && INBOX.tab === 'send' && $('ibSent')) $('ibSent').innerHTML = sentRows(); });
  $('p-inbox').innerHTML = `<div class="ibhead"><h2>Inbox</h2></div>${seg}<div class="ibform">
    <label>To</label><div class="seg" role="tablist"><button data-ibto="all" aria-selected="${all}">Everyone</button><button data-ibto="some" aria-selected="${!all}">Chosen players</button></div>
    ${all ? `<label>Type</label><div class="seg" role="tablist"><button data-ibkind="news" aria-selected="${D.kind === 'news'}">Message</button><button data-ibkind="event" aria-selected="${D.kind === 'event'}">Event</button></div>
      <label for="ibTitle">Title</label><input id="ibTitle" data-ibf="title" maxlength="80" placeholder="Thanks for testing!" value="${esc(D.title)}">`
    : `<input data-ibf="q" type="search" placeholder="Search players" aria-label="Search players" value="${esc(D.q)}"><div class="plpicks" id="ibPlayers">${playerRows()}</div><small class="note" id="ibWho">${whoText()}</small>`}
    <label for="ibBody">Message</label><textarea id="ibBody" data-ibf="body" rows="5" maxlength="2000" placeholder="Write your message">${esc(D.body)}</textarea>
    <div class="ibgift"><span><label for="ibCoins">${COIN} Gold</label><input id="ibCoins" data-ibf="coins" type="text" inputmode="numeric" placeholder="0" value="${esc(D.coins)}"></span><span><label for="ibPlat">${PLAT} Platinum</label><input id="ibPlat" data-ibf="plat" type="text" inputmode="numeric" placeholder="0" value="${esc(D.plat)}"></span></div>
    ${all ? `<label for="ibDays">Stays in the Inbox for</label><select id="ibDays" data-ibf="days">${[3, 7, 14, 30].map(x => `<option value="${x}"${+D.days === x ? ' selected' : ''}>${x} days</option>`).join('')}</select>`
    : `<button class="set" role="switch" aria-checked="${D.reply}" data-ibreply="1"><span><b>They can reply</b><small>Only you see their replies</small></span><span class="sw"></span></button>`}
    <button class="btn gold wide" data-ibreview="1">Review</button></div>
    ${all ? `<h3 class="psh">Sent to everyone</h3><div class="list" id="ibSent">${sentRows()}</div>` : ''}`;
}
const whoText = () => { const n = Object.values(DRAFT.who); return n.length ? `Sending to ${n.length}: ${n.map(p => esc(nm(p))).join(', ')}` : 'Nobody chosen yet'; };
const sentRows = () => !INBOX.sent ? '<p class="note">Loading…</p>' : INBOX.sent.map(m => `<div class="card ibrow"><span class="ibt"><b>${esc(m.title)}</b><small>${esc(m.body.split('\n')[0])}</small><small>${mailDay(m.at)}${m.until < Date.now() ? ' · ended' : ''}</small></span><span class="ibr"><span class="gchs">${giftChip(m)}</span>${m.until > Date.now() ? `<button class="btn ghost" data-ibunsend="${m.id}">${INBOX.sure === m.id ? 'Tap to confirm' : 'Remove'}</button>` : ''}</span></div>`).join('') || '<p class="note">Nothing sent yet.</p>';
const num0 = v => { const s = String(v).replace(/[,\s]/g, ''); return s === '' ? 0 : /^\d+$/.test(s) ? +s : NaN; };
function reviewSend() {
  const D = DRAFT, all = D.to === 'all', coins = num0(D.coins), plat = num0(D.plat), n = Object.keys(D.who).length;
  const bad = !all && !n ? 'Choose at least one player' : all && !D.title.trim() ? 'Give it a title' : Number.isNaN(coins) || coins > 1e7 ? 'Gold has to be a whole number, up to 10,000,000' : Number.isNaN(plat) || plat > 1e5 ? 'Platinum has to be a whole number, up to 100,000' : !D.body.trim() && !coins && !plat ? 'Write a message or add a gift' : '';
  if (bad) { toast(bad); return; }
  D.key = newKey(); sheetId = null; monId = null; nodeId = null; INBOX.openId = '';
  const m = { id: 'x', title: D.title.trim(), body: D.body.trim(), coins, plat, at: Date.now() }, who = all ? 'every player' : n === 1 ? nm(Object.values(D.who)[0]) : `${n} players`;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic notesic">${mailTile}</span><div><b>Send this?</b><small>To ${esc(who)}</small></div><button class="btn ghost" data-close="1">Back</button></div>
    <div class="ibprev">${all ? `<b>${esc(m.title)}</b>` : ''}${m.body ? `<p>${mailText(m.body)}</p>` : ''}${isGift(m) ? `<div class="mgift"><span class="gchs">${giftChip(m)}</span></div>` : ''}</div>
    <p class="note" style="text-align:left">${isGift(m) ? `${all ? 'Every player who already has an account' : n === 1 ? 'This player' : 'Each of them'} gets ${[coins && `${coins.toLocaleString('en-US')} gold`, plat && `${plat.toLocaleString('en-US')} Platinum`].filter(Boolean).join(' and ')}. They'll see it in a pop-up, and it stays in their Inbox until they claim it. Once claimed, it can't be taken back.` : all ? 'Everyone will see this message.' : D.reply ? 'They can reply to you.' : 'They can\'t reply.'}</p>
    <button class="btn gold wide" data-ibsend="1">Send to ${esc(who)}</button>`;
  $('sheet').hidden = false;
}
async function sendMail(btn) {
  const D = DRAFT, all = D.to === 'all'; btn.disabled = true; btn.textContent = 'Sending…';
  try {
    const r = await fnCall('inbox', { op: 'send', key: D.key, to: all ? 'all' : Object.keys(D.who), kind: D.kind, title: D.title, body: D.body, coins: num0(D.coins), plat: num0(D.plat), days: +D.days, reply: D.reply });
    closeSheet(); toast(all ? 'Sent to everyone' : `Sent to ${r.sent === 1 ? nm(Object.values(D.who)[0]) : `${r.sent} players`}`);
    Object.assign(D, { title: '', body: '', coins: '', plat: '', who: {}, q: '', key: '' }); INBOX.sent = null; INBOX.talks = null; rInbox(); inboxLoad();
  } catch (e) { toast(devErr(e)); btn.disabled = false; btn.textContent = 'Try again'; }   // the same key, so it can't arrive twice
}
function rTalks(seg) {
  devGet('talks', {}, r => { INBOX.talks = r.talks; if (view === 'inbox' && INBOX.tab === 'talks' && $('ibTalks')) $('ibTalks').innerHTML = rows(); });
  const rows = () => !INBOX.talks ? '<p class="note">Loading…</p>' : INBOX.talks.map(t => `<button class="card ibrow${t.unread ? ' fresh' : ''}" data-ibtalk="${esc(t.uid)}">${mailTile}<span class="ibt"><b>${esc(nm(t))}${t.unread ? `<span class="newtag">${t.unread} NEW</span>` : ''}</b><small>${t.from === 'dev' ? 'You: ' : ''}${esc(t.last)}</small></span><span class="ibr"><small>${mailDay(t.at)}</small>${t.open ? '' : '<small>Replies off</small>'}</span></button>`).join('') || '<p class="note">No conversations yet. Send a message to a player to start one.</p>';
  $('p-inbox').innerHTML = `<div class="ibhead"><h2>Inbox</h2></div>${seg}<p class="note" style="text-align:left">Players you've messaged. They can only reply to you.</p><div class="list" id="ibTalks">${rows()}</div>`;
}
function openTalk(uid) { devGet('talk', { uid }, r => { INBOX.talk = r; showTalk(); inboxLoad(); if (view === 'inbox' && INBOX.tab === 'talks') rInbox(); }); }
function showTalk() {
  const T = INBOX.talk, keep = $('talkReply')?.dataset.uid === T.uid ? $('talkReply').value : ''; sheetId = null; monId = null; nodeId = null; INBOX.openId = '';
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic notesic">${mailTile}</span><div><b>${esc(nm(T))}</b><small>${T.open ? 'They can reply' : 'Replies are off'}</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <div class="mtalk">${T.list.map(m => bubble(m, m.from === 'dev', `<div class="mgift"><span class="gchs">${giftChip(m)}</span><span class="pill${m.got ? ' ok' : ''}">${m.got ? '✓ Claimed' : 'Not claimed yet'}</span></div>`)).join('')}</div>
    <form class="mform" id="talkForm"><textarea id="talkReply" data-uid="${esc(T.uid)}" rows="2" maxlength="2000" placeholder="Write a message" aria-label="Your message"></textarea><button class="btn gold" type="submit">Send</button></form>
    <div class="row2 mrow2"><button class="btn ghost" data-ibgift="${esc(T.uid)}">Send a gift</button><button class="btn ghost" data-ibopen="${T.open ? '' : '1'}">${T.open ? 'Stop replies' : 'Allow replies'}</button></div>`;
  $('talkReply').value = keep; $('sheet').hidden = false;
  const t = $('sheetBody').querySelector('.mtalk'); t.scrollTop = t.scrollHeight;
}

/* ---------- taps and typing ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.mail) openMail(d.mail);
  else if (d.mailclaim) claimMail(d.mailclaim, b);
  else if (d.mailgo) { closeSheet(); go('events'); }
  else if (d.iball) { S.mailRead ||= {}; for (const i of inboxItems()) if (!i.gift) { if (i.id === 'notes') notesRead(); else if (i.id === 'talk') S.talkSeen = INBOX.mine[INBOX.mine.length - 1].at; else S.mailRead[i.id] = 1; } save(); inboxDot(); rInbox(); }
  else if (d.ibtab) { INBOX.tab = d.ibtab; INBOX.sent = null; INBOX.sure = ''; rInbox(); }
  else if (d.ibto) { DRAFT.to = d.ibto; rInbox(); }
  else if (d.ibkind) { DRAFT.kind = d.ibkind; rInbox(); }
  else if (d.ibreply) { DRAFT.reply = !DRAFT.reply; b.setAttribute('aria-checked', DRAFT.reply); }
  else if (d.ibpick) { const p = INBOX.players.find(x => x.uid === d.ibpick); if (DRAFT.who[p.uid]) delete DRAFT.who[p.uid]; else DRAFT.who[p.uid] = p; b.setAttribute('aria-checked', !!DRAFT.who[p.uid]); $('ibWho').innerHTML = whoText(); }
  else if (d.ibreview) reviewSend();
  else if (d.ibsend) sendMail(b);
  else if (d.ibunsend) { if (INBOX.sure !== d.ibunsend) { INBOX.sure = d.ibunsend; $('ibSent').innerHTML = sentRows(); return; } INBOX.sure = ''; devGet('unsend', { id: d.ibunsend }, () => { INBOX.sent = null; toast('Removed'); rInbox(); inboxLoad(); }); }
  else if (d.ibtalk) openTalk(d.ibtalk);
  else if (d.ibgift) { DRAFT.to = 'some'; DRAFT.who = { [d.ibgift]: { uid: d.ibgift, name: INBOX.talk.name } }; INBOX.tab = 'send'; closeSheet(); go('inbox'); }
  else if (d.ibopen != null) devGet('open', { uid: INBOX.talk.uid, on: !!d.ibopen }, r => { INBOX.talk.open = r.open; showTalk(); });
});
document.addEventListener('input', e => { const k = e.target.dataset?.ibf; if (!k) return; DRAFT[k] = e.target.value; if (k === 'q' && $('ibPlayers')) $('ibPlayers').innerHTML = playerRows(); });
document.addEventListener('submit', async e => {
  const mine = e.target.id === 'mailForm'; if (!mine && e.target.id !== 'talkForm') return;
  e.preventDefault(); const box = $(mine ? 'mailReply' : 'talkReply'), btn = e.target.querySelector('button'), body = box.value.trim(); if (!body || btn.disabled) return;
  btn.disabled = true;
  try {
    if (mine) { const r = await fnCall('inbox', { op: 'reply', body }); INBOX.mine = r.mine; INBOX.open = r.open; box.value = ''; openMail('talk', true); }
    else { const uid = box.dataset.uid; if (!box.dataset.key) box.dataset.key = newKey(); await fnCall('inbox', { op: 'send', key: box.dataset.key, to: [uid], body, coins: 0, plat: 0, reply: INBOX.talk.open }); box.value = ''; openTalk(uid); }
  } catch (x) { const c = x?.code || ''; toast(!mine ? devErr(x) : /failed-precondition/.test(c) ? 'This conversation is closed' : /resource/.test(c) ? 'Slow down a little. You can send up to 20 replies a day' : 'Couldn\'t send that. Try again'); btn.disabled = false; }
});
inboxDot(); setInterval(inboxDot, 5000);
