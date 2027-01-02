/* =========================================================
   EVENTS (More > Events)
   Limited-time events: the rotating ones (below), and Yuletide: until the end of December 31, every player
   can start 2 hours of double XP once a day, whenever they like (it keeps running while away).
   S.yule = { day: 'YYYY-MM-DD' it was last started, start: when (ms) }
   ========================================================= */
const YULE = { id: 'yule2026', name: 'Yuletide', from: new Date(2026, 11, 16), to: new Date(2027, 0, 1), hours: 2, mult: 2 };   // to: the moment it ends (midnight after Dec 31)
const yuleOn = (t = Date.now()) => t >= +YULE.from && t < +YULE.to;
const yuleEnd = () => S.yule?.start ? S.yule.start + YULE.hours * 3600e3 : 0;
const yuleActive = (t = Date.now()) => !!S.yule?.start && t >= S.yule.start && t < yuleEnd();
/* 0.1.118: the Yuletide title: Spruce trees chopped from the moment this came out until Yuletide ends. S.yuleT = { id, base: how many you had
   chopped before, n: since then, at: when it was last counted }. Trees from time away that ran past the end count for the part before it */
function yuleCount() {
  if (navigator.userAgent === 'server') return;
  const c = S.stats?.targets?.spruce || 0, now = Date.now(); let y = S.yuleT;
  if (yuleOn(now)) { if (y?.id !== YULE.id || c < y.base) y = S.yuleT = { id: YULE.id, base: Math.max(0, c - (y?.id === YULE.id ? y.n : 0)), n: y?.id === YULE.id ? y.n : 0 }; y.n = Math.max(y.n, c - y.base); y.at = now; }
  else if (y?.id === YULE.id && !y.end && now >= +YULE.to) { const more = c - y.base - y.n; if (more > 0 && y.at < +YULE.to) y.n += Math.round(more * (+YULE.to - y.at) / (now - y.at)); y.end = 1; }
}
const yuleReady = () => yuleOn() && !yuleActive() && S.yule?.day !== dayKey();   // today's 2 hours haven't been started yet
/* ---------- ROTATING EVENTS (0.1.102) ----------
   The same for everyone at the same moment. Each one lasts 2 days and the next starts right after it, always changing at 16:00 UTC
   (11 in the morning in New York in winter). The very first was 3 days with a day's break after it: until 0.1.114 it was 3 days, then 2, with breaks.
   Which one is on comes only from the clock, so the server's copy of the game always agrees.
   To add or reorder events: add a line to EV_PLAN that starts at a FUTURE turn, and leave the old lines alone.
   fx (what it does; a list of skills, 'combat', or 1 for everything):
     xp: 2x XP   loot: twice what you get each time   gem: gems twice as often in Mining
     bones: monsters drop twice the bones   luck: rare drops (1 in 100 or rarer) twice as often
     0.1.114: sure: never fails (nothing burns, you're never caught)   save: half of the materials are kept
     bars: twice the bars from smelting   arrows: twice the arrows and bolts from Fletching
     hides: monsters drop twice the hides   ammo: half of what you shoot comes back   fast: 50% faster (not for fights)
   soon: waits for Crafting and Dexterity to come out (it's in no EV_PLAN line until then)
   2x XP doesn't stack with Yuletide's: the save checks leave room for 2x, not 4x */
const EV_DAY = 864e5, EV_T0 = Date.UTC(2026, 11, 25, 16), EV_K = 2, EV_FAST = .5;
const EVENTS = {
  lumber:  { name: 'Lumberjack Festival', bg: 'art/logging/bg2-redwood.webp', c: '#8fd16a', d: '#12300f', fall: 'leaf', fx: { xp: ['logging', 'fletching'] }, say: 'The whole forest is ringing with axes.', sum: '2× XP in Logging and Fletching' },
  gems:    { name: 'Gem Rush', bg: 'art/mining/bg2-star.webp', c: '#a9a2ff', d: '#15123f', fall: 'gem', fx: { gem: 1, xp: ['jewel'] }, say: 'Something is glittering deep in the mines.', sum: 'Twice the gems when Mining, and 2× Jewelcrafting XP' },
  hunt:    { name: 'Monster Hunt', bg: 'art/combat/bg-hills.webp', c: '#ffb070', d: '#35200f', fall: 'ember', fx: { xp: 'combat' }, say: 'Captain Hale is calling every sword he can find.', sum: '2× XP from every fight' },
  catch:   { name: 'The Big Catch', bg: 'art/fishing/bg-lake.webp', c: '#7fd4ff', d: '#0b2c44', fall: 'bubble', fx: { loot: ['fishing'] }, say: 'The lake is so full that the fish are queueing up.', sum: 'Twice the fish with every catch' },
  forge:   { name: 'Forge Fires', bg: 'art/smithing/bg-forge.webp', c: '#ffa04a', d: '#3a1707', fall: 'ember', fx: { xp: ['mining', 'smithing'] }, say: 'Marta has not let the forge go cold all week.', sum: '2× XP in Mining and Smithing' },
  stars:   { name: 'Lucky Stars', bg: 'art/mining/bg2-moon.webp', c: '#e3d2ff', d: '#231a45', fall: 'star', fx: { luck: 1 }, say: 'Make a wish. Tonight it might come true.', sum: 'Rare drops are twice as likely, everywhere' },
  feast:   { name: 'Harvest Feast', bg: 'art/cooking/bg-kitchen.webp', c: '#ffce7a', d: '#3a1f0a', fall: 'leaf2', fx: { fast: ['fishing', 'cooking'] }, say: 'Every table in the village needs filling.', sum: 'Fishing and Cooking are 50% faster' },   // 0.1.114: was 2x XP (it hadn't been on yet)
  thieves: { name: "Thieves' Fair", bg: 'art/pick/bg-market.webp', c: '#ffd76a', d: '#1c1a33', fall: 'coin', fx: { loot: ['pickpocketing'] }, say: 'The market is packed, and nobody is watching their purse.', sum: 'Twice the loot from Pickpocketing' },
  candles: { name: 'Festival of Candles', bg: 'art/faith/bg-shrine.webp', c: '#ffe3a0', d: '#33260f', fall: 'candle', fx: { xp: ['faith'], bones: 1 }, say: 'Sister Ilse lights a candle for everyone who comes.', sum: '2× Faith XP, and twice the bones from monsters' },
  /* 0.1.114: each one is for two skills that belong together */
  quills:  { name: 'A Thousand Arrows', bg: 'art/fletching/bg-range.webp', c: '#d9e79a', d: '#28300f', fall: 'leaf2', fx: { fast: ['logging'], arrows: 1 }, say: 'The watch wants a thousand arrows by Friday. Each.', sum: 'Logging is 50% faster, and you get twice the arrows in Fletching' },
  lode:    { name: 'The Motherlode', bg: 'art/mining/bg2-gold.webp', c: '#ffd98a', d: '#38260d', fall: 'gem', fx: { loot: ['mining'], bars: 1 }, say: 'Somebody hit a vein that just keeps going, and every furnace is lit.', sum: 'Twice the ore and coal, and twice the bars when you smelt' },
  pilgrim: { name: 'The Pilgrimage', bg: 'art/faith/bg-shrine.webp', c: '#fff0c2', d: '#2f2a18', fall: 'candle', fx: { loot: ['faith'], xp: ['cooking'], sure: ['cooking'] }, say: 'The road to the shrine is full, and everyone arrives hungry.', sum: 'Twice the Favor, 2× Cooking XP, and nothing ever burns' },
  moonlit: { name: 'Moonlit Market', bg: 'art/pick/bg-market.webp', c: '#b9b4ff', d: '#14132f', fall: 'star', fx: { fast: ['pickpocketing'], sure: ['pickpocketing'], save: ['jewel'] }, say: 'Corin is selling by lantern light. Mind your purse.', sum: 'Pickpocketing is 50% faster and you never get caught, and Jewelcrafting only uses half the gems and bars' },
  hunters: { soon: 1, name: "The Hunters' Fair", bg: 'art/combat/bg-woods.webp', c: '#a5e0a0', d: '#12301f', fall: 'leaf', fx: { fast: ['crafting'], hides: 1, ammo: 1 }, say: 'Archers on one side, tanners on the other. Stand with the archers.', sum: 'Twice the hides from monsters, Crafting is 50% faster, and half of your arrows and bolts come back' },
};
const EV_PLAN = [{ from: 0, list: ['lumber', 'gems', 'hunt', 'catch', 'forge', 'stars', 'feast', 'thieves', 'candles'] },
  { from: 5, list: ['stars', 'quills', 'thieves', 'lode', 'candles', 'catch', 'gems', 'pilgrim', 'lumber', 'moonlit', 'forge', 'feast', 'hunt'] }];   // 0.1.114: 13, from January 6 (the turns before that had already been announced). Not 7 or 14: then each one would always be on the same days of the week
/* The day Crafting and Dexterity come out: put the next turn here (evNext(1) says which). The Hunters' Fair goes first and comes twice */
if (DEX_LIVE) EV_PLAN.push({ from: 5, list: ['hunters', 'quills', 'thieves', 'lode', 'candles', 'catch', 'gems', 'hunters', 'pilgrim', 'lumber', 'moonlit', 'forge', 'feast', 'hunt', 'stars'] });
const EV_T1 = EV_T0 + 4 * EV_DAY, EV_LEN = 2 * EV_DAY;   // from the second event (December 29) on
const evSlot = k => { const P = EV_PLAN.filter(p => p.from <= k).pop(), id = P.list[(k - P.from) % P.list.length], from = k ? EV_T1 + (k - 1) * EV_LEN : EV_T0; return { k, id, e: EVENTS[id], from, to: from + (k ? EV_LEN : 3 * EV_DAY) }; };
const evTurn = t => t < EV_T0 ? -1 : t < EV_T1 ? 0 : 1 + Math.floor((t - EV_T1) / EV_LEN);   // the turn t is in
let evDev = '';   // Dev Mode: try one out
const evNow = (t = Date.now()) => { if (evDev && DEVSNAP) return { k: -1, id: evDev, e: EVENTS[evDev], from: t - 36e5, to: t + 2 * EV_DAY + 5 * 36e5 }; const k = evTurn(t), x = k < 0 ? null : evSlot(k); return x && t < x.to ? x : null; };
const evNext = (n = 3, t = Date.now()) => { const out = []; for (let k = Math.max(0, evTurn(t)); out.length < n; k++) { const x = evSlot(k); if (x.from > t) out.push(x); } return out; };
const evHas = (e, kind, sk) => { const v = e?.fx[kind]; return v === 1 || (v === 'combat' ? isCombat(sk) : Array.isArray(v) && v.includes(sk)); };
/* While the time away is worked out, evAway is that stretch of time, and an event counts for the part of it that it was on for */
let evAway = null;
const evOver = (x, from, to) => Math.max(0, Math.min(to, x.to) - Math.max(from, x.from));
function evShare(kind, sk) {   // 0 to 1: how much of the event's extra counts right now
  if (!evAway || (evDev && DEVSNAP)) { const x = evNow(); return x && evHas(x.e, kind, sk) ? 1 : 0; }
  return evPart(kind, sk, evAway.from, evAway.to);
}
function evPart(kind, sk, from, to) {   // the part of a stretch of time that an event with this effect is on
  if (!(to > from)) return 0;
  let ms = 0; for (let k = Math.max(0, evTurn(from)); k <= evTurn(to); k++) { const x = evSlot(k); if (evHas(x.e, kind, sk)) ms += evOver(x, from, to); }
  return ms / (to - from);
}
/* XP multiplier from events. While catching up after being away, the game sets xpBoostOverride to the average over that time */
let xpBoostOverride = null;
const xpBoostAt = (t, sk = S.act?.skill) => Math.max(yuleActive(t) ? YULE.mult : 1, evHas(evNow(t)?.e, 'xp', sk) ? EV_K : 1);
function xpBoostAvg(from, to, sk = S.act?.skill) {   // average over a stretch of time: the parts covered by 2x count double (once, if both are on)
  if (to <= from) return xpBoostAt(to, sk);
  const T = to - from, y = S.yule?.start ? { from: S.yule.start, to: yuleEnd() } : null;
  let sum = y ? evOver(y, from, to) * (YULE.mult - 1) : 0;
  if (evDev && DEVSNAP) return xpBoostAt(to, sk);
  const last = Math.min(evTurn(to), Math.max(0, evTurn(from)) + 60);
  for (let k = Math.max(0, evTurn(from)); k <= last; k++) {
    const x = evSlot(k); if (!evHas(x.e, 'xp', sk)) continue;
    sum += evOver(x, from, to) * (EV_K - 1);
    if (y) sum -= Math.max(0, Math.min(to, x.to, y.to) - Math.max(from, x.from, y.from)) * (Math.min(EV_K, YULE.mult) - 1);
  }
  return 1 + sum / T;
}
const xpBoostMult = (sk = S.act?.skill) => xpBoostOverride ?? xpBoostAt(Date.now(), sk);
/* How long something takes with 2x XP counted for as long as it lasts. t: seconds without any */
function boostSecs(t, sk, xp = true) {   // t: at the speed you have now. xp: false when it's a number of things to make, not XP
  const all = t * evFast(sk), test = evDev && DEVSNAP;
  for (let i = 0; i < 12; i++) { const now = Date.now(), to = now + t * 1000; t = (t + all / (xp ? Math.max(1, xpBoostAvg(now, to, sk)) : 1) / (test ? evFast(sk) : 1 + EV_FAST * (isCombat(sk) ? 0 : evPart('fast', sk, now, to)))) / 2; }
  return t;
}
/* In a few words, what the event does for one skill ('' if nothing) */
const evPerk = (e, sk) => evHas(e, 'xp', sk) ? '2× XP' : !isCombat(sk) && evHas(e, 'fast', sk) ? '50% faster' : sk === 'dexterity' && evHas(e, 'ammo', sk) ? '2× hides, half your ammo back' : evHas(e, 'loot', sk) ? ({ fishing: '2× fish', logging: '2× logs', mining: '2× ore', faith: '2× Favor' })[sk] || '2× loot' : sk === 'smithing' && evHas(e, 'bars', sk) ? '2× bars' : sk === 'fletching' && evHas(e, 'arrows', sk) ? '2× arrows' : evHas(e, 'save', sk) ? 'Keep half your materials' : isCombat(sk) && evHas(e, 'hides', sk) ? '2× hides' : sk === 'mining' && evHas(e, 'gem', sk) ? '2× gems' : isCombat(sk) && evHas(e, 'bones', sk) ? '2× bones' : evHas(e, 'luck', sk) ? '2× rare drops' : '';
const evLeft = ms => { const m = Math.max(0, Math.ceil(ms / 60e3)), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24; return d ? `${d}d${h ? ` ${h}h` : ''}` : h ? `${h}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`; };
function startYule() {
  if (!yuleReady()) return;
  S.yule = { day: dayKey(), start: Date.now() }; save();
  toast(`Double XP for ${YULE.hours} hours. Happy Yuletide!`);
  boostTick(); if (view === 'events') rEvents(); if (typeof liveActions === 'function') liveActions();
}
const hms = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const untilMidnight = () => { const d = new Date(); d.setHours(24, 0, 0, 0); return d - Date.now(); };

/* The Events page: the event that's on, Yuletide, and what's coming up */
const SNOW = '<span class="snow" aria-hidden="true">' + Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${-i * .9}s;animation-duration:${6 + (i % 5)}s"></i>`).join('') + '</span>';
const evBits = kind => `<span class="evfx ${kind}" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="left:${(i * 41 + 7) % 100}%;top:${(i * 29 + 11) % 86}%;animation-delay:${-(i * 1.3).toFixed(1)}s;animation-duration:${5 + (i * 7) % 6}s"></i>`).join('')}</span>`;
const evDay = t => new Date(t).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const evHour = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
/* Its skills, each with what it gives and a way there (or the quest that opens it) */
function evSkills(e) {
  if (e.fx.luck) return '<li><span class="si evall">✦</span><span><b>Every skill and every fight</b><small>Anything rarer than 1 in 100</small></span><em>×2</em></li>';
  return SKILLS.filter(s => s.actions && !s.soon && evPerk(e, s.id)).map(s => { const open = skillOpen(s.id);
    return `<li>${skillIcon(s)}<span><b>${s.name}</b><small>${open ? evPerk(e, s.id) : `Opens with the quest ${skillLockQuest(s.id)?.name || ''}`}</small></span>${open ? `<button class="btn gold" data-evgo="${s.id}">Go</button>` : `<i class="evlk">${LOCK}</i>`}</li>`; }).join('');
}
const evCard = x => `<div class="evcard rot" style="--evc:${x.e.c};--evd:${x.e.d};--evbg:url('${x.e.bg}')">${evBits(x.e.fall)}<div class="evtop"><span class="evtag">Event · <span data-evtimer="event">${evLeft(x.to - Date.now())}</span> left</span><h3>${x.e.name}</h3><p>${x.e.say}</p></div><p class="evsum">${x.e.sum}</p><ul class="evsk">${evSkills(x.e)}</ul><small class="evends">Ends ${evDay(x.to)} at ${evHour(x.to)}. Time away counts too.</small></div>`;
function eventsHTML() {
  const x = evNow(); if (x && S.evSeen !== x.k && x.k >= 0) { S.evSeen = x.k; setTimeout(() => { save(); rDots(); boostTick(); }); }
  let yule = '';
  if (yuleOn()) {
    const active = yuleActive(), ready = yuleReady(), ends = new Date(+YULE.to - 1).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
    const state = active ? `<div class="evstate on"><b>2× XP is on</b><span data-evtimer="boost">${hms(yuleEnd() - Date.now())}</span><small>left today</small></div>`
      : ready ? `<button class="btn wide evgo" data-yule="1">Start ${YULE.hours} hours of 2× XP</button><small class="evhint">Start it whenever suits you. It keeps going while you're away.</small>`
      : `<div class="evstate"><b>Today's 2× XP is used up</b><small>Your next ${YULE.hours} hours are ready in <span data-evtimer="midnight">${hms(untilMidnight())}</span></small></div>`;
    yuleCount(); const T = TITLES.find(t => t.id === YULE.id), n = Math.min(YULE_TREES, S.yuleT?.n || 0), won = n >= YULE_TREES;
    const goal = `<div class="yutitle"><span class="yutop">${titleBadge(T)}<b>${fmt(n)} / ${fmt(YULE_TREES)}</b></span><span class="mini"><i style="width:${n / YULE_TREES * 100}%"></i></span><small>${T.has() ? 'You earned it. Nobody can ever earn this one again.' : won ? 'You did it! Collect your title in the Journal, under Achievements.' : `Chop ${YULE_TREES.toLocaleString('en-US')} Spruce trees before Yuletide ends for this title. It will never come back.${lvl('logging').L < 50 ? ' Spruce trees need Logging level 50.' : ''}`}</small></div>`;
    yule = `<div class="evcard yule">${SNOW}<div class="evtop"><span class="evtag">Event · until ${ends}</span><h3>Yuletide</h3><p>Happy holidays! Every day until the end of the year, get <b>${YULE.hours} hours of double XP</b> in every skill.</p></div>${state}${x?.e.fx.xp ? '<small class="evhint">Doesn\'t stack with other 2× XP, so save it for a skill that isn\'t in the event.</small>' : ''}${goal}</div>`;
  }
  const next = evNext(3), coming = `<h3 class="evh">Coming up</h3><div class="evlist">${next.map((n, i) => `<div class="evrow" style="--evc:${n.e.c};--evbg:url('${n.e.bg}')"><span class="evth" aria-hidden="true"></span><span><b>${n.e.name}</b><small>${n.e.sum}</small><em>${evDay(n.from)} to ${evDay(n.to)}${i || x ? '' : ` · starts in <span data-evtimer="next">${evLeft(n.from - Date.now())}</span>`}</em></span></div>`).join('')}</div>`;
  return (x ? evCard(x) : '') + yule + coming;
}
/* A strip at the top of a skill's screen while the event helps it */
/* In the storybook look, an event with its own art is a frame around the scene instead of a strip under it: what it gives at the top left, the time left at the top right (tap either for the Events page).
   Art for one: art/story/ev-<event>-{bl,br,gem}.webp, its colors in story.css (#evFrame.<event>), and its name in this list */
const EV_FRAMES = ['gems'];
const evFramed = sk => { const x = evNow(); return x && EV_FRAMES.includes(x.id) && document.documentElement.classList.contains('ui3') && evPerk(x.e, sk) ? x : null; };
function evFrame() {
  const st = document.querySelector('.stage'), sc = $('scene'); if (!st || !sc) return;
  const x = stageView() ? evFramed(vs) : null; let f = $('evFrame'); sc.classList.toggle('evf', !!x); if (!x) { f?.remove(); return; }
  if (!f) { f = document.createElement('div'); f.id = 'evFrame'; st.append(f); }
  const key = x.id + '|' + vs; if (f.dataset.k !== key) { f.dataset.k = key; f.className = x.id;
    f.innerHTML = ['bl', 'br'].map(c => `<img class="${c}" src="art/story/ev-${x.id}-${c}.webp" alt="" draggable="false">`).join('') + [[5, 74, 0], [15, 88, 1.6], [95, 72, .8], [86, 90, 2.5], [70, 3, 2]].map(([l, t, d]) => `<i style="left:${l}%;top:${t}%;animation-delay:-${d}s"></i>`).join('')
      + `<button class="evl" data-evopen="1" aria-label="${x.e.name}: ${evPerk(x.e, vs)}. Open Events"><b>${evPerk(x.e, vs)}</b><small>${x.e.name}</small></button><button class="evr" data-evopen="1" aria-label="Time left. Open Events"><b data-evtimer="event">${evLeft(x.to - Date.now())}</b><small>left</small></button>`; }
  const a = st.getBoundingClientRect(), b = sc.getBoundingClientRect(); f.style.cssText = `left:${(b.left - a.left).toFixed(1)}px;top:${(b.top - a.top).toFixed(1)}px;width:${b.width.toFixed(1)}px;height:${b.height.toFixed(1)}px`;
}
function evStrip(sk) { const x = evNow(), p = x && !evFramed(sk) && evPerk(x.e, sk); return p ? `<button class="evstrip" data-evopen="1" style="--evc:${x.e.c};--evd:${x.e.d};--evbg:url('${x.e.bg}')"><span><b>${p}</b><small>${x.e.name}</small></span><em><span data-evtimer="event">${evLeft(x.to - Date.now())}</span> left</em></button>` : ''; }
const evTag = sk => { const x = evNow(), p = x && !x.e.fx.luck && evPerk(x.e, sk); return p ? `<span class="pill evp" style="--evc:${x.e.c}">${p}</span>` : ''; };
const evFresh = () => { const x = evNow(); return !!x && x.k >= 0 && S.evSeen !== x.k; };   // one you haven't looked at yet

/* The pill under the title: Yuletide's 2× XP, or else the event that's on (tap it for the Events page) */
function boostTick() {
  const p = $('boostPill'); if (!p) return;
  const on = yuleActive(), ready = !on && yuleReady(), x = evNow(), ev = !on && !ready && x, fresh = evFresh();
  p.hidden = !on && !ready && !ev;
  p.classList.toggle('ready', ready); p.classList.toggle('ev', !!ev); if (ev) { p.style.setProperty('--evc', x.e.c); p.style.setProperty('--evd', x.e.d); }
  /* Not started yet today: Events glows in the menu as a reminder (and so does More, when Events is inside it) */
  document.querySelectorAll('.tabs [data-tab=events], .tabs [data-tab=more]').forEach(e => { e.classList.toggle('yglow', ready || fresh); e.classList.toggle('evnew', !ready && fresh); });
  const sig = `${on}|${ready}|${x ? x.id + x.k : ''}|${fresh}`, was = boostTick.sig; boostTick.sig = sig;
  if (was !== sig && typeof rDots === 'function') rDots();
  p.innerHTML = on ? `2× XP · ${hms(yuleEnd() - Date.now())}` : ready ? '🎄 2× XP ready' : ev ? `${x.e.name}<span class="evt"> · ${evLeft(x.to - Date.now())}</span>` : '';
  const fit = `${p.textContent.length}|${p.parentElement.clientWidth}|${innerWidth}`;   // not enough room for both: the event's name in full, without the time
  if (ev && boostTick.fit !== fit) { boostTick.fit = fit; p.classList.remove('short'); p.classList.toggle('short', p.scrollWidth > p.clientWidth + 1); }
  p.setAttribute('aria-label', ev ? `${x.e.name}: open Events` : 'Double XP: open Events');
  if (typeof evFrame === 'function') evFrame();
  const put = (k, t) => document.querySelectorAll(`[data-evtimer=${k}]`).forEach(e => { if (e.textContent !== t) e.textContent = t; });
  put('boost', hms(yuleEnd() - Date.now())); put('midnight', hms(untilMidnight())); if (x) put('event', evLeft(x.to - Date.now())); put('next', evLeft(evNext(1)[0].from - Date.now()));
  const day = dayKey(); if (boostTick.day && boostTick.day !== day && view === 'quests' && questSub === 'daily') { dqView = null; rQuests(); } boostTick.day = day;   // midnight: today's new daily quests
  if (was != null && was.replace(/\|\w+$/, '') !== sig.replace(/\|\w+$/, '')) {   // started, ran out, or a new day
    if (view === 'events') rEvents(); else if (view === 'skills') rSkills(); else if (stageView()) rSkill();
  }
}
setInterval(boostTick, 1000); boostTick();
$('boostPill')?.addEventListener('click', () => { go('events'); });
document.addEventListener('click', e => {
  if (e.target.closest('[data-yule]')) { startYule(); document.querySelectorAll('.awyule').forEach(x => x.remove()); }
  if (e.target.closest('[data-awevent]')) { $('ok')?.click(); go('events'); }   // collect what you got while away, then open the event
  const g = e.target.closest('[data-evgo]'); if (g) { go('skills'); openSkill(g.dataset.evgo); }
  if (e.target.closest('[data-evopen]')) { go('events'); }
});
/* A heads-up when a new event starts, and once a day when today's double XP is waiting (when nothing else is open) */
setInterval(() => {
  const x = evNow(), tell = x && x.k >= 0 && S.evTold !== x.k && (S.stats.played || 0) >= 300 && (x.e.fx.luck || SKILLS.some(s => s.actions && !s.soon && evPerk(x.e, s.id) && skillOpen(s.id)));
  const yule = yuleReady() && S.yuleTold !== dayKey() && (S.stats.played || 0) >= 60;
  if (document.hidden || (!tell && !yule)) return;
  if (document.querySelector('.modal:not([hidden]), .sheet:not([hidden]), #splash:not([hidden]), .updwall:not([hidden]), #welcome, #pagePop')) return;
  if (tell) { S.evTold = x.k; save(); const s = SKILLS.find(s => s.actions && !s.soon && evPerk(x.e, s.id)); bigPop('New event', x.e.name, x.e.sum, x.e.fx.luck ? '<span class="si evall">✦</span>' : skillIcon(s), `Until ${evDay(x.to)}. Tap to see it.`, 'events'); return; }
  S.yuleTold = dayKey(); save();
  bigPop('Yuletide event', `${YULE.hours} hours of 2× XP`, 'Ready to start today', picIcon('art/logging/tree2-spruce.webp'), 'Tap to open Events and start it whenever you like.', 'events');
}, 3000);
