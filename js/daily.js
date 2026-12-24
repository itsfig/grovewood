/* =========================================================
   DAILY REWARD
   Come back each day for a gift. Days in a row build a streak through a 7-day week
   (the bigger gifts come later in the week), then the week starts again. Missing a day
   starts the streak over. Days follow the player's own clock (midnight to midnight).
   S.daily = { last: 'YYYY-MM-DD' of the last claim, streak: days in a row, best: longest streak }
   ========================================================= */
const DAILY = [{ coins: 100 }, { coins: 200 }, { plat: 1 }, { coins: 400 }, { plat: 2 }, { coins: 750 }, { plat: 5 }];
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function dailyState() {
  const D = S.daily || {}, today = dayKey(), y = new Date(); y.setDate(y.getDate() - 1);
  const due = D.last !== today && !(D.last > today) && !(typeof CLOUD !== 'undefined' && CLOUD.user && !CLOCK.ok), kept = D.last === dayKey(y);
  const streak = due ? (kept ? D.streak || 0 : 0) : D.streak || 1;   // days in a row before today's claim
  return { due, streak, broke: due && !!D.last && !kept && (D.streak || 0) > 1, day: (due ? streak : streak - 1) % 7 };   // day: today's spot in the week (0-6)
}
/* 0.1.61: coin days grow with your Total level (x1 below 20, then x Total level / 10), so the streak stays worth keeping */
const dailyK = () => Math.max(1, Math.floor(totalLvl() / 10));
const dailyCoins = g => g.coins * dailyK();
const dailyGift = g => g.plat ? `${PLAT}<b>${g.plat}</b>` : `${COIN}<b>${fmt(dailyCoins(g))}</b>`;
/* The 7 days as tiles. After today's claim, the next one is outlined (day 7's next is a new week's day 1) */
const dailyTiles = st => { const done = st.due ? st.day : st.day + 1, next = st.due ? st.day : (st.day + 1) % 7;
  return DAILY.map((g, i) => `<div class="dday${i < done ? ' got' : i === next ? st.due ? ' today' : ' next' : ''}${g.plat ? ' pt' : ''}"><small>Day ${i + 1}</small><span class="dgift">${dailyGift(g)}</span>${i < done ? '<i>✓</i>' : ''}</div>`).join(''); };
/* 0.1.102: it lives at the top of the Shop. The whole week always shows, claimed or not (0.1.102a) */
function dailyCard() {
  const st = dailyState(), days = n => `${n} ${n === 1 ? 'day' : 'days'} in a row`;
  return `<div class="dlycard${st.due ? '' : ' got'}"><div class="dlytop">${WEALTH}<span><b>Daily reward</b><small>${!st.due ? `${days(st.streak)}<br><span class="nx1">Next in <span data-evtimer="midnight">${hms(untilMidnight())}</span></span>` : st.broke ? 'Your streak started over. Come back every day' : st.streak ? days(st.streak + 1) : 'Come back every day for bigger rewards'}</small></span>${st.due ? `<button class="btn" data-daily="claim">Claim ${dailyGift(DAILY[st.day])}</button>` : '<span class="pill ok">✓ Claimed</span>'}</div><div class="ddays">${dailyTiles(st)}</div></div>`;
}
/* A brand-new player's very first one still comes as a pop-up, and says where to find it from then on */
function openDaily() {
  const st = dailyState(); if (!st.due) return;
  let el = $('daily');
  if (!el) { el = document.createElement('div'); el.id = 'daily'; el.className = 'modal'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Daily reward'); document.body.append(el); }
  el.innerHTML = `<div class="box dailybox">${WEALTH}<h2>Daily reward</h2>
    <p>Come back every day for bigger rewards. From tomorrow, you'll find it at the top of the Shop.</p>
    <div class="ddays">${dailyTiles(st)}</div>
    <button class="btn wide" data-daily="claim">Claim ${dailyGift(DAILY[st.day])}</button></div>`;
  el.hidden = false;
}
function claimDaily(btn) {
  const st = dailyState(), pop = $('daily'); if (!st.due) { if (pop) pop.hidden = true; return; }
  const g = DAILY[st.day], streak = st.streak + 1;
  const c = g.coins ? dailyCoins(g) : 0; if (c) { S.coins += c; S.stats.coins += c; S.stats.gave = (S.stats.gave || 0) + c; }
  if (g.plat) S.plat = (S.plat || 0) + g.plat;
  S.daily = { last: dayKey(), streak, best: Math.max(streak, S.daily?.best || 0) };
  const box = btn?.closest('.dailybox, .dlycard'); box?.querySelector('.dday.today')?.classList.add('claimed'); if (btn) btn.disabled = true;
  toast(g.plat ? `+${g.plat} Platinum` : `+${fmt(c)} coins`); try { sfx('coins'); } catch (e) {}
  rTop(); checkAch(); save(); dailyDot();
  setTimeout(() => { if (pop) pop.hidden = true; if (view === 'shop') rShop(); }, 900);
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-daily=claim]'); if (b) claimDaily(b); });
/* The Shop's red number (and More's, when the Shop is in there) while today's is waiting */
function dailyDot() {
  const t = document.querySelector('.tabs [data-tab=shop]'); if (!t) return;
  const due = dailyState().due && !!S.daily?.last; if (t.dataset.count !== '1') t.dataset.count = '1';
  if (t.classList.contains('badge') !== due) { t.classList.toggle('badge', due); if (view === 'shop' && !document.querySelector('.dlycard .claimed')) rShop(); }
}
setInterval(() => {
  dailyDot();
  if (document.hidden || S.daily?.last || !dailyState().due || (S.stats.played || 0) < 60) return;
  if (document.querySelector('.modal:not([hidden]), .sheet:not([hidden]), #splash:not([hidden]), .updwall:not([hidden]), #moreMenu:not([hidden]), #welcome, #pagePop')) return;
  openDaily();
}, 2000);

/* =========================================================
   DAILY QUESTS (0.1.81)
   7 new quests every day, picked from what you can do in your open skills, each about 12 minutes of that
   action at your speed. A day's quests stay open until the week ends (Monday to Sunday, your own clock), so
   missed days can be caught up. Time away counts: progress comes from the same counters as story quests.
   When quests on different days ask for the same thing, each one done counts for all of them (0.1.96).
   Rewards: coins and XP in the quest's skill (worked out from the quest alone, so the server can check them),
   Platinum for finishing all of a day's quests, and more on the weekly card for 3, 5 and 7 full days.
   S.dq = { wk: Monday's date, days: { 0-6: [{ s: skill, a: action, n: goal, p: progress, c: 1 once paid }] },
            seen: { action: its counter when last looked at }, sw: { day: swaps used }, full: { day: 1 }, card: { 3/5/7: 1 } }
   ========================================================= */
const DQ_PER_DAY = 7, DQ_DAY_PLAT = 10, DQ_CARD = { 3: 5, 5: 5, 7: 50 }, DQ_MINS = 12, DQ_SWAPS = 1, DQ_MAX = 1000;
const DQ_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dqWeek = (d = new Date()) => { const m = new Date(d); m.setHours(12, 0, 0, 0); m.setDate(m.getDate() - (m.getDay() + 6) % 7); return dayKey(m); };
const dqDay = (d = new Date()) => (d.getDay() + 6) % 7;
const dqAct = q => SKILL[q?.s]?.actions?.find(a => a.id === q.a);
/* What a quest pays: only from what it asks for (the server works it out the same way) */
function dqReward(q) {
  const a = dqAct(q); if (!a) return { coins: 0, xp: 0 };
  const L = a.lvl || 1, n = Math.max(0, Math.min(DQ_MAX, Math.floor(q.n) || 0));
  return { coins: 100 + L * L * 3, xp: Math.round(n * (a.xp || 0) * .25) };
}
const dqNice = n => n < 20 ? Math.round(n) : n < 100 ? Math.round(n / 5) * 5 : n < 500 ? Math.round(n / 10) * 10 : Math.round(n / 50) * 50;
function dqRng(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
/* Everything that gives an item: gathering or making it, or the easiest monster if only monsters have it */
function dqSources(it) {
  const out = [], style = S.style && !SKILL[S.style]?.soon ? S.style : 'strength';
  SKILLS.forEach(s => { if (s.actions && !s.soon && s.group !== 'combat') s.actions.forEach(a => { if (a.drop === it && !a.pool && !a.soon && !a.dev && !a.disabled) out.push({ sk: s.id, a }); }); });
  if (!out.length) MONSTERS.filter(m => !m.dun && !m.dev && !m.soon && !m.disabled && !STAGES.find(t => t.id === m.stage)?.soon && (m.drop === it || (m.extra || []).some(x => x.id === it && x.p >= .25))).sort((x, y) => x.lvl - y.lvl).forEach(a => out.push({ sk: style, a }));
  return out;
}
/* 0.1.99f: have you got the levels for it, and for everything it's made from? (Cooking bass needs the Fishing level to catch bass) */
function dqCan(sk, a, seen = []) {
  if (!a || a.soon || a.dev || a.disabled || !skillOpen(sk) || lvl(sk).L < (a.lvl || 1)) return false;
  return Object.keys(a.inputs || {}).every(id => BAITS.includes(id) || (!seen.includes(id) && dqSources(id).some(x => dqCan(x.sk, x.a, [...seen, id]))));
}
/* What quests can ask for: the best few things you can do in each open skill (fighting: the style you use) */
function dqPool() {
  const out = [];
  for (const s of SKILLS) {
    if (['jewel', 'faith'].includes(s.id)) continue;   // 0.1.92: they run on gems and bones, so 12 minutes' worth would be far too many
    if (!s.actions || s.soon || !skillOpen(s.id) || (s.group === 'combat' && s.id !== (S.style || 'strength'))) continue;
    const L = lvl(s.id).L;
    const list = s.actions.filter(a => !a.dun && !a.soon && !a.dev && !a.disabled && (a.lvl || 1) <= L && dqCan(s.id, a) && !(a.stage && STAGES.find(t => t.id === a.stage)?.soon))
      .sort((a, b) => (b.lvl || 1) - (a.lvl || 1));   // best first: quests pick from the top few
    if (list.length) out.push({ s: s.id, list });
  }
  return out;
}
function dqTime(a, sk) { try { const t = a.hp ? killTime(a, sk) : swingsFor(a, sk) * swingT(sk); return t > 0 ? t : 3; } catch (e) { return 3; } }
const dqPick = (rand, list) => list[Math.floor(rand() * list.length)];
function dqMake(rand, day) {
  const pool = dqPool(); if (!pool.length) return null;
  const usedS = day.map(q => q.s), usedA = day.map(q => q.a);
  const left = pool.map(p => ({ s: p.s, list: p.list.filter(a => !usedA.includes(a.id)) })).filter(p => p.list.length);
  if (!left.length) return null;   // never the same thing twice in a day (a new player has fewer quests)
  const fresh = left.filter(p => !usedS.includes(p.s)), P = dqPick(rand, fresh.length ? fresh : left), a = dqPick(rand, P.list.slice(0, 4));
  return { s: P.s, a: a.id, n: Math.max(5, Math.min(DQ_MAX, dqNice(DQ_MINS * 60 / Math.max(.5, dqTime(a, P.s))))), p: 0 };
}
const dqClockOk = () => !(typeof CLOUD !== 'undefined' && CLOUD.user && typeof CLOCK !== 'undefined' && !CLOCK.ok);
const dqSeen = id => { if (S.dq.seen[id] == null) S.dq.seen[id] = S.stats.targets[id] || 0; };
/* This week's quests, up to today's (a new week starts fresh) */
function dqEnsure() {
  if (!S.stats || !dqClockOk()) return S.dq;
  const wk = dqWeek(), today = dqDay();
  if (!S.dq || !S.dq.days || S.dq.wk < wk) S.dq = { wk, days: {}, seen: {}, sw: {}, full: {}, card: {} };
  if (S.dq.wk !== wk) return S.dq;   // a save from a later week than this clock: leave it alone
  let made = false;
  for (let d = 0; d <= today; d++) if (!S.dq.days[d]) {
    if (!made) dqTick(true);   // what was done before these quests doesn't count for them
    const rand = dqRng(`${wk}|${d}|${S.uid || ''}`), list = [];
    for (let i = 0; i < DQ_PER_DAY; i++) { const q = dqMake(rand, list); if (q) list.push(q); }
    S.dq.days[d] = list; list.forEach(q => dqSeen(q.a)); made = true;
  }
  dqFix();
  return S.dq;
}
/* 0.1.99f: quests from before that need a level you don't have (for the materials) are changed for ones you can do.
   Finished ones stay, and so do ones you already have everything for. It doesn't use up the day's swap */
function dqFix() {
  let ticked = false;
  for (const d in S.dq.days) S.dq.days[d].forEach((q, i, l) => {
    const a = dqAct(q); if (q.c || !a || dqCan(q.s, a) || (a.inputs && lvl(q.s).L >= (a.lvl || 1) && canMake(a) >= q.n - q.p)) return;
    if (!ticked) { dqTick(true); ticked = true; if (q.c) return; }
    const n = dqMake(dqRng(`${S.dq.wk}|${d}|fix${i}|${S.uid || ''}`), l); if (n) { l[i] = n; dqSeen(n.a); }
  });
  if (ticked) for (const id in S.dq.seen) if (!Object.values(S.dq.days).some(l => l.some(q => q.a === id && !q.c))) delete S.dq.seen[id];
}
/* 0.1.103: a full day went from 2 to 10 Platinum in the middle of this week: the days already done get the rest, once (the server knows: functions/rules.js) */
const DQ_TOPUP = { wk: '2026-12-21', from: 2 };
function dqTopUp() {
  const D = S.dq; if (!D?.full || D.wk !== DQ_TOPUP.wk || !dqClockOk()) return 0;
  let n = 0; for (const d in D.full) if (D.full[d] === 1 && dqFull(d)) { D.full[d] = DQ_DAY_PLAT; n += DQ_DAY_PLAT - DQ_TOPUP.from; }
  if (n) S.plat = (S.plat || 0) + n; return n;
}
const dqFull = d => { const l = S.dq?.days?.[d]; return !!(l && l.length && l.every(q => q.c)); };
/* Count what's been done since last time (time away too) and pay for finished quests */
function dqTick(quiet) {
  const D = S.dq; if (!D?.days || !S.stats) return;
  const paid = [];
  for (const id in D.seen) {
    const cur = S.stats.targets[id] || 0, did = cur - D.seen[id]; D.seen[id] = cur;
    if (did > 0) for (let d = 0; d < 7; d++) for (const q of D.days[d] || []) {
      if (q.a !== id || q.c) continue;
      q.p = Math.min(q.n, q.p + did);
      if (q.p >= q.n) { q.c = 1; const r = dqReward(q); S.coins += r.coins; S.stats.coins += r.coins; S.stats.gave = (S.stats.gave || 0) + r.coins; if (S.skills[q.s]) S.skills[q.s].xp += r.xp; paid.push({ q, r }); }
    }
  }
  for (const id in D.seen) if (!Object.values(D.days).some(l => l.some(q => q.a === id && !q.c))) delete D.seen[id];
  if (!paid.length) return;
  let plat = 0;
  for (let d = 0; d < 7; d++) if (dqFull(d) && !D.full[d]) { D.full[d] = DQ_DAY_PLAT; plat += DQ_DAY_PLAT; }   // 0.1.102e: what it paid (1: from when it was 2)
  const fulls = Object.keys(D.full).length;
  for (const t in DQ_CARD) if (fulls >= +t && !D.card[t]) { D.card[t] = 1; plat += DQ_CARD[t]; }
  if (plat) S.plat = (S.plat || 0) + plat;
  if (typeof dqPaid === 'function') dqPaid(paid, plat, quiet);
}
/* Swap a quest you'd rather not do for another (once a day) */
function dqSwap(d, i) {
  const D = S.dq, l = D?.days?.[d], q = l?.[i]; if (!q || q.c || (D.sw[d] || 0) >= DQ_SWAPS) return false;
  dqTick(true);
  const n = dqMake(dqRng(`${D.wk}|${d}|swap${D.sw[d] || 0}|${S.uid || ''}`), l); if (!n) return false;   // anything not already on this day (this one included)
  l[i] = n; D.sw[d] = (D.sw[d] || 0) + 1; dqSeen(n.a);
  for (const id in D.seen) if (!Object.values(D.days).some(x => x.some(y => y.a === id && !y.c))) delete D.seen[id];
  return true;
}
/* What it asks, in words */
function dqText(q) {
  const a = dqAct(q); if (!a) return 'Quest';
  if (a.hp) return `Defeat ${q.n} ${q.n === 1 ? a.name : a.name.replace(/f$/, 've') + 's'}`;
  if (a.steal) return `Steal from ${a.steal} ${q.n} times`;
  const v = { logging: 'Chop', mining: 'Mine', fishing: 'Catch', cooking: 'Cook', fletching: 'Make', smithing: a.group === 'Bars' ? 'Smelt' : 'Forge' }[q.s] || 'Make';
  const it = ITEMS[a.drop], nm = it ? (q.n === 1 ? it.name : it.pl ?? it.name.replace(/([^aeiou])y$/, '$1ie') + 's') : a.name;
  return `${v} ${q.n} ${nm}`;
}
