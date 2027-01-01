/* =========================================================
   DAILY REWARD
   Come back each day for a gift. Days in a row build a streak through a 7-day week
   (the bigger gifts come later in the week), then the week starts again. Missing a day
   starts the streak over. Days follow the player's own clock (midnight to midnight).
   S.daily = { last: 'YYYY-MM-DD' of the last claim, streak: days in a row, best: longest streak }
   ========================================================= */
const DAILY = [{ coins: 250 }, { coins: 500 }, { plat: 5 }, { coins: 1000 }, { plat: 10 }, { coins: 2000 }, { plat: 25 }];   // 0.1.106a: 2.5x the coins and 5x the Platinum (the server has these too: DAILY_106 in functions/rules.js)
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
  return DAILY.map((g, i) => `<div class="dday${i < done ? ' got' : i === next ? st.due ? ' today' : ' next' : ''}${g.plat ? ' pt' : ''}"><small>Day ${i + 1}</small><span class="dgift">${g.coins && dailyCoins(g) >= 1000 ? `${COIN}<b>${Math.floor(dailyCoins(g) / 100) / 10}k</b>` : dailyGift(g)}</span>${i < done ? '<i>✓</i>' : ''}</div>`).join(''); };
/* 0.1.102: it lives at the top of the Shop. The whole week always shows, claimed or not (0.1.102a) */
function dailyCard() {
  const st = dailyState(), days = n => `${n} ${n === 1 ? 'day' : 'days'} in a row`;
  return `<div class="dlycard${st.due ? '' : ' got'}"><div class="dlytop">${WEALTH}<span><b>Daily reward</b><small>${!st.due ? `${days(st.streak)}<br><span class="nx1">Next in <span data-evtimer="midnight">${hms(untilMidnight())}</span></span>` : st.broke ? 'Your streak started over. Come back every day' : st.streak ? days(st.streak + 1) : 'Come back every day for bigger rewards'}</small></span>${st.due ? `<svg class="dlyarr" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.2h9V4.4L21.4 12 12 19.6v-4.8H3z"/></svg><button class="btn dlyclaim" data-daily="claim">Claim ${dailyGift(DAILY[st.day])}</button>` : '<span class="pill ok">✓ Claimed</span>'}</div><div class="ddays">${dailyTiles(st)}</div></div>`;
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
/* The Shop's green DAILY tag (and More's, when the Shop is in there and nothing else is new) while today's is waiting (0.1.119y; before, a red 1) */
function dailyDot() {
  const t = document.querySelector('.tabs [data-tab=shop]'); if (!t) return;
  const due = dailyState().due && !!S.daily?.last; if (t.dataset.count !== 'Daily') t.dataset.count = 'Daily';
  if (t.classList.contains('badge') !== due) { t.classList.toggle('badge', due); t.classList.toggle('evbadge', due); if (view === 'shop' && !document.querySelector('.dlycard .claimed')) rShop(); }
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
   0.1.106a: rewards are collected by hand. A quest with p = n and no c is waiting to be collected; so is a full day not in
   'full', and a bonus not in 'card'. What's still waiting when the week ends is collected for you, and that week is kept in 'old' for the server.
   S.dq = { wk: Monday's date, days: { 0-6: [{ s: skill, a: action, n: goal, p: progress, c: 1 once collected }] },
            seen: { action: its counter when last looked at }, sw: { day: swaps used }, full: { day: 1 }, card: { 3/5/7: 1 } }
   ========================================================= */
const DQ_PER_DAY = 7, DQ_DAY_PLAT = 10, DQ_CARD = { 3: 5, 5: 5, 7: 50 }, DQ_MINS = 12, DQ_SWAPS = 1, DQ_MAX = 1000;
const DQ_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dqWeek = (d = new Date()) => { const m = new Date(d); m.setHours(12, 0, 0, 0); m.setDate(m.getDate() - (m.getDay() + 6) % 7); return dayKey(m); };
const dqDay = (d = new Date()) => (d.getDay() + 6) % 7;
const dqAct = q => SKILL[q?.s]?.actions?.find(a => a.id === q.a);
/* 0.1.109d: gathering quests pay a bigger share: 12 minutes of gathering gives far less XP than 12 minutes of making things from it */
const DQ_GATHER = ['logging', 'mining', 'fishing', 'pickpocketing'];
/* What a quest pays: only from what it asks for (the server works it out the same way) */
function dqReward(q) {
  const a = dqAct(q); if (!a) return { coins: 0, xp: 0 };
  const L = a.lvl || 1, n = Math.max(0, Math.min(DQ_MAX, Math.floor(q.n) || 0));
  return { coins: 100 + L * L * 3, xp: Math.round(n * (a.dq || a.xp || 0) * (DQ_GATHER.includes(q.s) ? .5 : .25)) };
}
const dqNice = n => n < 20 ? Math.round(n) : n < 100 ? Math.round(n / 5) * 5 : n < 500 ? Math.round(n / 10) * 10 : Math.round(n / 50) * 50;
function dqRng(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
/* Everything that gives an item: gathering or making it, or the easiest monster if only monsters have it */
function dqSources(it) {
  const out = [], style = matStyle();
  SKILLS.forEach(s => { if (s.actions && !s.soon && s.group !== 'combat') s.actions.forEach(a => { if (a.drop === it && !a.pool && !a.soon && !a.dev && !a.disabled) out.push({ sk: s.id, a }); }); });
  if (!out.length) MONSTERS.filter(m => !m.dun && !m.dev && !m.soon && !m.disabled && !STAGES.find(t => t.id === m.stage)?.soon && (m.drop === it || (m.extra || []).some(x => x.id === it && x.p >= .25))).sort((x, y) => x.lvl - y.lvl).forEach(a => out.push({ sk: style, a }));
  return out;
}
/* 0.1.99f: have you got the levels for it, and for everything it's made from? (Cooking bass needs the Fishing level to catch bass) */
function dqCan(sk, a, seen = []) {
  if (!a || a.soon || a.dev || a.disabled || a.once || !skillOpen(sk) || lvl(sk).L < (a.lvl || 1)) return false;
  return Object.keys(a.inputs || {}).every(id => BAITS.includes(id) || (!seen.includes(id) && dqSources(id).some(x => dqCan(x.sk, x.a, [...seen, id]))));
}
/* 0.1.114: Strength and Dexterity each get their own quests. Dexterity's start once you have a bow or crossbow you can use */
const dqBow = () => !SKILL.dexterity.soon && skillOpen('dexterity') && Object.keys(S.inv).some(id => S.inv[id] > 0 && ITEMS[id]?.wkind && ITEMS[id].skill === 'dexterity' && ITEMS[id].slot === 'mainHand' && meetsReq(id));
const dqFighter = id => id !== 'dexterity' || dqBow();
/* What a quest is counted by: its action's counter, or for Dexterity, only what you beat with a bow or crossbow */
const dqKey1 = q => q.s === 'dexterity' ? 'dex:' + q.a : q.a;
const dqCnt = k => (k.startsWith('dex:') ? S.stats.dexT?.[k.slice(4)] : S.stats.targets[k]) || 0;
/* What quests can ask for: the best few things you can do in each open skill */
function dqPool() {
  const out = [];
  for (const s of SKILLS) {
    if (['jewel', 'faith'].includes(s.id)) continue;   // 0.1.92: they run on gems and bones, so 12 minutes' worth would be far too many
    if (!s.actions || s.soon || !skillOpen(s.id) || (s.group === 'combat' && !dqFighter(s.id))) continue;
    const L = lvl(s.id).L;
    const list = s.actions.filter(a => !a.dun && !a.soon && !a.dev && !a.disabled && (a.lvl || 1) <= L && dqCan(s.id, a) && !(a.stage && STAGES.find(t => t.id === a.stage)?.soon))
      .sort((a, b) => (b.lvl || 1) - (a.lvl || 1));   // best first: quests pick from the top few
    if (list.length) out.push({ s: s.id, list });
  }
  return out;
}
function dqTime(a, sk) { try { const t = a.hp ? killTime(a, sk) : swingsFor(a, sk) * swingOwn(sk); return t > 0 ? t : 3; } catch (e) { return 3; } }
const dqPick = (rand, list) => list[Math.floor(rand() * list.length)];
function dqMake(rand, day) {
  const pool = dqPool(); if (!pool.length) return null;
  const usedS = day.map(q => q.s), usedA = day.map(q => q.a);
  const left = pool.map(p => ({ s: p.s, list: p.list.filter(a => !usedA.includes(a.id)) })).filter(p => p.list.length);
  if (!left.length) return null;   // never the same thing twice in a day (a new player has fewer quests)
  const fresh = left.filter(p => !usedS.includes(p.s)), P = dqPick(rand, fresh.length ? fresh : left), a = dqPick(rand, P.list.slice(0, 4));
  return { s: P.s, a: a.id, n: Math.max(5, Math.min(DQ_MAX, dqNice((P.s === 'crafting' ? DQ_MINS / 3 : DQ_MINS) * 60 / Math.max(.5, dqTime(a, P.s))))), p: 0 };
}
const dqClockOk = () => !(typeof CLOUD !== 'undefined' && CLOUD.user && typeof CLOCK !== 'undefined' && !CLOCK.ok);
const dqSeen = q => { const k = dqKey1(q); if (S.dq.seen[k] == null) S.dq.seen[k] = dqCnt(k); };
/* This week's quests, up to today's (a new week starts fresh) */
function dqEnsure() {
  if (!S.stats || !dqClockOk()) return S.dq;
  const wk = dqWeek(), today = dqDay();
  if (!S.dq || !S.dq.days || S.dq.wk < wk) { const old = dqSettle(S.dq); S.dq = { wk, days: {}, seen: {}, sw: {}, full: {}, card: {}, ...(old ? { old } : {}) }; }
  if (S.dq.wk !== wk) return S.dq;   // a save from a later week than this clock: leave it alone
  let made = false;
  for (let d = 0; d <= today; d++) if (!S.dq.days[d]) {
    if (!made) dqTick(true);   // what was done before these quests doesn't count for them
    const rand = dqRng(`${wk}|${d}|${S.uid || ''}`), list = [];
    for (let i = 0; i < DQ_PER_DAY; i++) { const q = dqMake(rand, list); if (q) list.push(q); }
    S.dq.days[d] = list; list.forEach(dqSeen); made = true;
  }
  dqFix(); for (const d in S.dq.days) for (const q of S.dq.days[d]) if (!dqMet(q)) dqSeen(q);
  return S.dq;
}
/* 0.1.99f: quests from before that need a level you don't have (for the materials) are changed for ones you can do.
   Finished ones stay, and so do ones you already have everything for. It doesn't use up the day's swap */
function dqFix() {
  let ticked = false;
  for (const d in S.dq.days) S.dq.days[d].forEach((q, i, l) => {
    const a = dqAct(q); if (dqMet(q) || !a || dqCan(q.s, a) || (a.inputs && lvl(q.s).L >= (a.lvl || 1) && canMake(a) >= q.n - q.p)) return;
    if (!ticked) { dqTick(true); ticked = true; if (dqMet(q)) return; }
    const n = dqMake(dqRng(`${S.dq.wk}|${d}|fix${i}|${S.uid || ''}`), l); if (n) { l[i] = n; dqSeen(n); }
  });
  if (ticked) for (const id in S.dq.seen) if (!Object.values(S.dq.days).some(l => l.some(q => dqKey1(q) === id && !dqMet(q)))) delete S.dq.seen[id];
}
/* 0.1.103: a full day went from 2 to 10 Platinum in the middle of this week: the days already done get the rest, once (the server knows: functions/rules.js) */
const DQ_TOPUP = { wk: '2026-12-21', from: 2 };
function dqTopUp() {
  const D = S.dq; if (!D?.full || D.wk !== DQ_TOPUP.wk || !dqClockOk()) return 0;
  let n = 0; for (const d in D.full) if (D.full[d] === 1 && dqFull(d)) { D.full[d] = DQ_DAY_PLAT; n += DQ_DAY_PLAT - DQ_TOPUP.from; }
  if (n) S.plat = (S.plat || 0) + n; return n;
}
const dqMet = q => !!q.c || q.p >= q.n;   // done, collected or not
const dqFull = d => { const l = S.dq?.days?.[d]; return !!(l && l.length && l.every(q => q.c)); };
const dqFulls = () => DQ_DAYS.filter((x, d) => dqFull(d)).length;
/* What's waiting to be collected */
const dqDue = (D = S.dq) => { const q = [], days = [], card = []; if (!D?.days) return { q, days, card, n: 0 };
  for (let d = 0; d < 7; d++) { (D.days[d] || []).forEach((x, i) => { if (!x.c && dqMet(x) && dqAct(x)) q.push([d, i]); }); if (D === S.dq && dqFull(d) && !D.full[d]) days.push(d); }
  if (D === S.dq) for (const t in DQ_CARD) if (dqFulls() >= +t && !D.card[t]) card.push(t);
  return { q, days, card, n: q.length + days.length + card.length }; };
/* Collect quests (a list of [day, which one]), a full day's Platinum, or a weekly bonus. Each gives back what it paid */
function dqCollect(list) {
  const got = { coins: 0, xp: {}, n: 0 };
  for (const [d, i] of list) { const q = S.dq?.days?.[d]?.[i]; if (!q || q.c || !dqMet(q)) continue;
    q.c = 1; const r = dqReward(q); got.n++; got.coins += r.coins; S.coins += r.coins; S.stats.coins += r.coins; S.stats.gave = (S.stats.gave || 0) + r.coins;
    if (S.skills[q.s]) { S.skills[q.s].xp += r.xp; got.xp[q.s] = (got.xp[q.s] || 0) + r.xp; } }
  return got;
}
function dqCollectDay(d) { if (!dqFull(d) || S.dq.full[d]) return 0; S.dq.full[d] = DQ_DAY_PLAT; S.plat = (S.plat || 0) + DQ_DAY_PLAT; return DQ_DAY_PLAT; }   // 0.1.102e: what it paid (1: from when it was 2)
function dqCollectCard(t) { if (!DQ_CARD[t] || S.dq.card[t] || dqFulls() < +t) return 0; S.dq.card[t] = 1; S.plat = (S.plat || 0) + DQ_CARD[t]; return DQ_CARD[t]; }
/* A week ended: collect what was still waiting, so nobody loses anything they earned. Gives back that week if it did */
function dqSettle(D) {
  if (!D?.days || !D.full || !D.card) return null;
  const g = dqCollect(dqDue(D).q); let plat = 0;
  for (let d = 0; d < 7; d++) plat += dqCollectDay(d);
  for (const t in DQ_CARD) plat += dqCollectCard(t);
  if (!g.n && !plat) return null;
  if (typeof bigPop === 'function') bigPop('Last week\'s daily quests', 'Collected for you', dqWords(g, plat), TROPHY, 'A new week of daily quests has started.', 'dq');
  return { wk: D.wk, days: D.days, full: D.full, card: D.card };
}
/* A reward in words: "+1,300 coins · +240 Logging XP · +10 Platinum" */
const dqWords = (g, plat = 0) => [g?.coins && `+${fmt(g.coins)} coins`, ...(x => x.length > 2 ? [`+${fmt(x.reduce((t, [, v]) => t + v, 0))} XP across ${x.length} skills`] : x.map(([k, v]) => `+${fmt(v)} ${SKILL[k].name} XP`))(Object.entries(g?.xp || {})), plat && `+${fmt(plat)} Platinum`].filter(Boolean).join(' · ');
/* Count what's been done since last time (time away too), and say so when a quest is finished */
function dqTick(quiet) {
  const D = S.dq; if (!D?.days || !S.stats) return;
  const met = [];
  for (const id in D.seen) {
    const cur = dqCnt(id), did = cur - D.seen[id]; D.seen[id] = cur;
    if (did > 0) for (let d = 0; d < 7; d++) for (const q of D.days[d] || []) {
      if (dqKey1(q) !== id || dqMet(q)) continue;
      q.p = Math.min(q.n, q.p + did);
      if (dqMet(q)) met.push({ q, d });
    }
  }
  for (const id in D.seen) if (!Object.values(D.days).some(l => l.some(q => dqKey1(q) === id && !dqMet(q)))) delete D.seen[id];
  if (met.length && typeof dqDone === 'function') dqDone(met);
}
/* Swap a quest you'd rather not do for another (once a day) */
function dqSwap(d, i) {
  const D = S.dq, l = D?.days?.[d], q = l?.[i]; if (!q || dqMet(q) || (D.sw[d] || 0) >= DQ_SWAPS) return false;
  dqTick(true); if (dqMet(q)) return false;
  const n = dqMake(dqRng(`${D.wk}|${d}|swap${D.sw[d] || 0}|${S.uid || ''}`), l); if (!n) return false;   // anything not already on this day (this one included)
  l[i] = n; D.sw[d] = (D.sw[d] || 0) + 1; dqSeen(n);
  for (const id in D.seen) if (!Object.values(D.days).some(x => x.some(y => dqKey1(y) === id && !dqMet(y)))) delete D.seen[id];
  return true;
}
/* What it asks, in words */
function dqText(q) {
  const a = dqAct(q); if (!a) return 'Quest';
  if (a.hp) return `Defeat ${q.n} ${q.n === 1 ? a.name : a.name.replace(/f$/, 've') + 's'}${q.s === 'dexterity' ? ' with Dexterity' : ''}`;
  if (a.steal) return `Steal from ${a.steal} ${q.n} times`;
  const v = { logging: 'Chop', mining: 'Mine', fishing: 'Catch', cooking: 'Cook', fletching: 'Make', smithing: a.group === 'Bars' ? 'Smelt' : 'Forge', crafting: a.group === 'Leather' ? 'Tan' : 'Sew' }[q.s] || 'Make';
  const it = ITEMS[a.drop], nm = it ? (q.n === 1 ? it.name : it.pl ?? it.name.replace(/([^aeiou])y$/, '$1ie') + 's') : a.name;
  return `${v} ${q.n} ${nm}`;
}
