/* =========================================================
   EVENTS (Journal > Events)
   Limited-time events. The first is Yuletide: until the end of December 31, every player
   can start 2 hours of double XP once a day, whenever they like (it keeps running while away).
   S.yule = { day: 'YYYY-MM-DD' it was last started, start: when (ms) }
   ========================================================= */
const YULE = { id: 'yule2026', name: 'Yuletide', from: new Date(2026, 11, 16), to: new Date(2027, 0, 1), hours: 2, mult: 2 };   // to: the moment it ends (midnight after Dec 31)
const yuleOn = (t = Date.now()) => t >= +YULE.from && t < +YULE.to;
const yuleEnd = () => S.yule?.start ? S.yule.start + YULE.hours * 3600e3 : 0;
const yuleActive = (t = Date.now()) => !!S.yule?.start && t >= S.yule.start && t < yuleEnd();
const yuleReady = () => yuleOn() && !yuleActive() && S.yule?.day !== dayKey();   // today's 2 hours haven't been started yet
/* XP multiplier from events. While catching up after being away, the game sets xpBoostOverride to the average over that time */
let xpBoostOverride = null;
const xpBoostAt = t => yuleActive(t) ? YULE.mult : 1;
function xpBoostAvg(from, to) {   // average over a stretch of time: the part covered by the boost counts double
  if (!S.yule?.start || to <= from) return xpBoostAt(to);
  const over = Math.max(0, Math.min(to, yuleEnd()) - Math.max(from, S.yule.start));
  return 1 + (YULE.mult - 1) * over / (to - from);
}
const xpBoostMult = () => xpBoostOverride ?? xpBoostAt(Date.now());
function startYule() {
  if (!yuleReady()) return;
  S.yule = { day: dayKey(), start: Date.now() }; save();
  toast(`Double XP for ${YULE.hours} hours. Happy Yuletide!`);
  boostTick(); if (view === 'quests' && questTab === 'events') rQuests(); if (typeof liveActions === 'function') liveActions();
}
const hms = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const untilMidnight = () => { const d = new Date(); d.setHours(24, 0, 0, 0); return d - Date.now(); };

/* The Events page: today's daily reward as a slim banner, then the events */
const SNOW = '<span class="snow" aria-hidden="true">' + Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${-i * .9}s;animation-duration:${6 + (i % 5)}s"></i>`).join('') + '</span>';
function eventsHTML() {
  const ds = dailyState();
  const daily = `<div class="evdaily"><div class="evdtop">${WEALTH}<div><b>Daily reward</b><small>${ds.due ? `Day ${ds.day + 1} is ready${ds.streak ? ` · ${ds.streak + 1} days in a row` : ''}` : `Day ${ds.day + 1} claimed · next in <span data-evtimer="midnight">${hms(untilMidnight())}</span>`}</small></div>
    ${ds.due ? `<button class="btn" data-evdaily="1">Claim ${dailyGift(DAILY[ds.day])}</button>` : ''}</div>
    <div class="ddays">${dailyTiles(ds)}</div><small>Come back every day to keep your streak. Coins grow with your Total level.</small></div>`;
  if (!yuleOn()) return daily + soon(CAL, 'More events are on the way', 'Limited-time events with special monsters, bonus XP and seasonal rewards will appear here.');
  const active = yuleActive(), ready = yuleReady();
  const ends = new Date(+YULE.to - 1).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
  const state = active ? `<div class="evstate on"><b>2× XP is on</b><span data-evtimer="boost">${hms(yuleEnd() - Date.now())}</span><small>left today</small></div>`
    : ready ? `<button class="btn wide evgo" data-yule="1">Start ${YULE.hours} hours of 2× XP</button><small class="evhint">Start it whenever suits you. It keeps going while you're away.</small>`
    : `<div class="evstate"><b>Today's 2× XP is used up</b><small>Your next ${YULE.hours} hours are ready in <span data-evtimer="midnight">${hms(untilMidnight())}</span></small></div>`;
  return daily + `<div class="evcard yule">${SNOW}<div class="evtop"><span class="evtag">Event · until ${ends}</span><h3>Yuletide</h3><p>Happy holidays! Every day until the end of the year, get <b>${YULE.hours} hours of double XP</b> in every skill.</p></div>${state}</div>`;
}

/* The "2× XP" pill under the title while it's on (tap it for the Events page) */
function boostTick() {
  const p = $('boostPill'); if (!p) return;
  const on = yuleActive(), ready = !on && yuleReady();
  p.hidden = !on && !ready;
  p.classList.toggle('ready', ready);
  /* Not started yet today: the Journal tab and its Events tab glow as a reminder */
  document.querySelectorAll('[data-tab=quests], [data-qtab=events]').forEach(e => e.classList.toggle('yglow', ready));
  if (boostTick.ready !== ready && typeof rDots === 'function') rDots();
  p.innerHTML = on ? `2× XP · ${hms(yuleEnd() - Date.now())}` : ready ? '🎄 2× XP ready' : '';
  document.querySelectorAll('[data-evtimer=boost]').forEach(e => e.textContent = hms(yuleEnd() - Date.now()));
  document.querySelectorAll('[data-evtimer=midnight]').forEach(e => e.textContent = hms(untilMidnight()));
  if (view === 'quests' && questTab === 'events' && (boostTick.was !== on || boostTick.ready !== ready)) rQuests();   // started, ran out, or a new day
  boostTick.was = on; boostTick.ready = ready;
}
setInterval(boostTick, 1000); boostTick();
$('boostPill')?.addEventListener('click', () => { questTab = 'events'; go('quests'); });
document.addEventListener('click', e => {
  if (e.target.closest('[data-yule]')) { startYule(); document.querySelectorAll('.awyule').forEach(x => x.remove()); }
  if (e.target.closest('[data-awevent]')) { $('ok')?.click(); questTab = 'events'; go('quests'); }   // collect what you got while away, then open the event
  if (e.target.closest('[data-evdaily]')) openDaily();
});
/* Once a day, a heads-up when today's double XP is waiting (after the daily reward, when nothing else is open) */
setInterval(() => {
  if (!yuleReady() || S.yuleTold === dayKey() || document.hidden || (S.stats.played || 0) < 60 || dailyState().due) return;
  if (document.querySelector('.modal:not([hidden]), .sheet:not([hidden]), #splash:not([hidden]), .updwall:not([hidden])')) return;
  S.yuleTold = dayKey(); save();
  bigPop('Yuletide event', `${YULE.hours} hours of 2× XP`, 'Ready to start today', picIcon('art/logging/tree2-spruce.webp'), 'Tap to open Events and start it whenever you like.', 'events');
}, 3000);
