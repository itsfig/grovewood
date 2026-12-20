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
function openDaily() {
  const st = dailyState(); if (!st.due) return;
  let el = $('daily');
  if (!el) { el = document.createElement('div'); el.id = 'daily'; el.className = 'modal'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Daily reward'); document.body.append(el);
    el.addEventListener('click', e => { if (e.target.closest('[data-daily=claim]')) claimDaily(); }); }
  const tiles = DAILY.map((g, i) => `<div class="dday${i < st.day ? ' got' : i === st.day ? ' today' : ''}${g.plat ? ' pt' : ''}"><small>Day ${i + 1}</small><span class="dgift">${dailyGift(g)}</span>${i < st.day ? '<i>✓</i>' : ''}</div>`).join('');
  el.innerHTML = `<div class="box dailybox">${WEALTH}<h2>Daily reward</h2>
    <p>${st.streak ? `${st.streak + 1} days in a row! Come back tomorrow to keep your streak going.` : st.broke ? 'Your streak started over. Come back every day for bigger rewards.' : 'Come back every day for bigger rewards. Day 7 is the best!'}</p>
    <p class="note">Coin days grow with your Total level: ×${dailyK()} for you right now.</p>
    <div class="ddays">${tiles}</div>
    <button class="btn wide" data-daily="claim">Claim ${dailyGift(DAILY[st.day])}</button></div>`;
  el.hidden = false;
}
function claimDaily() {
  const st = dailyState(); if (!st.due) { $('daily').hidden = true; return; }
  const g = DAILY[st.day], streak = st.streak + 1;
  const c = g.coins ? dailyCoins(g) : 0; if (c) { S.coins += c; S.stats.coins += c; }
  if (g.plat) S.plat = (S.plat || 0) + g.plat;
  S.daily = { last: dayKey(), streak, best: Math.max(streak, S.daily?.best || 0) };
  const t = $('daily').querySelector('.dday.today'); t?.classList.add('claimed');
  $('daily').querySelector('[data-daily=claim]').disabled = true;
  toast(g.plat ? `+${g.plat} Platinum` : `+${fmt(c)} coins`);
  rTop(); checkAch(); save(); if (view === 'quests') rQuests();
  setTimeout(() => { $('daily').hidden = true; }, 900);
}
/* Shown when it's a new day and nothing else is open (after Welcome back, not over another pop-up).
   Brand-new players get it after their first minute, so it doesn't crowd the welcome. */
setInterval(() => {
  if (document.hidden || !dailyState().due || (S.stats.played || 0) < 60) return;
  if (document.querySelector('.modal:not([hidden]), .sheet:not([hidden]), #splash:not([hidden]), .updwall:not([hidden]), #moreMenu:not([hidden])')) return;
  openDaily();
}, 2000);
