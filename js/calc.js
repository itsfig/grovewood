/* =========================================================
   SKILL CALCULATOR (0.1.116): the calculator beside the Task queue at the top. Its own pop-up window since 0.1.118b.
   How much of something to do to reach a level, or the level you'd be after an amount. It uses the game's own numbers
   (success, speed, XP, gear, Blessings, Homestead) one level at a time, since most of them change as you level.
   ========================================================= */
let cSk = '', cId = '', cMode = 'lvl', cLvl = 0, cN = 1000, cAll = false;
const cActs = sk => SKILL[sk].actions.filter(a => !a.soon && !a.dev && !a.disabled && !a.dun && !a.once && !a.recipe && !(a.stage && STAGES.find(s => s.id === a.stage)?.soon));
/* what the amount counts: kills, times stolen, or things made or gathered */
const cPer = (sk, a, m) => a.hp || a.steal ? 1 : a.drop === 'favor' ? Object.values(a.inputs)[0] : (a.qty || 1) * (1 + m.dbl + (madeTwice(a, m) ? 1 : 0));
/* Go from the level you are now (or the level it unlocks at) up to level `to`, or through `n` of them */
function calcRun(sk, a, { to, n }) {
  const real = S.skills[sk], xp0 = Math.max(real?.xp || 0, xpTo(a.lvl)), away = evAway, over = xpBoostOverride;
  const r = { from: lvlFrom(xp0).L, xp: 0, wins: 0, tries: 0, secs: 0, count: 0, coins: 0, dmg: 0, ammo: 0, got: {}, used: {} }, add = (o, id, k) => { if (k) o[id] = (o[id] || 0) + k; };
  const goal = to ? xpTo(to) : Infinity; let xp = xp0;
  evAway = { from: 0, to: 0 }; xpBoostOverride = 1;   // events end, so they're left out
  try {
    for (let k = 0; k <= MAX_LVL; k++) {
      S.skills[sk] = { ...real, xp }; const L = lvlFrom(xp).L, m = mods(sk), p = Math.max(.01, successOwn(a, sk)), u = a.xp * xpGapK(a, sk) * (1 + m.xp), per = cPer(sk, a, m);
      const room = L >= MAX_LVL ? Infinity : (Math.min(goal, xpTo(L + 1)) - xp) / u, left = n ? (n - r.count) / per : Infinity, w = Math.min(room, left); if (!(w > 0) || w === Infinity) break;
      const tries = a.hp ? w : w / p, sec = a.hp ? w * killTime(a, sk) : tries * swingsFor(a, sk) * swingFor(sk), luck = 1 + faithFx(sk).luck;
      r.wins += w; r.tries += tries; r.secs += sec; r.count += w * per; r.xp += w * u;
      for (const id in a.inputs || {}) add(r.used, id, tries * a.inputs[id] * (1 - Math.min(.9, m.save || 0)));
      if (a.fail) add(r.got, a.fail, tries - w);
      const main = w * (a.qty || 1) * (1 + m.dbl + (madeTwice(a, m) ? 1 : 0));
      if (a.range) r.coins += main * coinRange(a, sk).reduce((t, x) => t + x, 0) / 2;
      else if (a.pool) { const tot = a.pool.reduce((t, [, x]) => t + x, 0); a.pool.forEach(([id, x]) => add(r.got, id, main * x / tot)); }
      else if (ITEMS[a.drop]) add(r.got, a.drop, main);
      for (const e of a.extra || []) add(r.got, e.id, w * e.p * (e.p < .01 ? luck : 1) * dropX(a, e.id) * (e.p >= .01 ? 1 + (m.loot2 || 0) : 1) * (e.amt ? e.amt.reduce((t, x, i) => t + x * (i + 1), 0) / e.amt.reduce((t, x) => t + x, 0) : 1));
      if (sk === 'mining' && typeof gemOdds === 'function') { const o = gemOdds(a), tot = o.reduce((t, [, x]) => t + x, 0); o.forEach(([id, x]) => add(r.got, id, main * Math.min(1, gemP(a) * (1 + faithFx(sk).gem)) * x / tot)); }
      if (a.hp) { r.dmg += Math.max(0, drainOf(a, sk)) * sec; if (sk === 'dexterity') r.ammo += w * killTime(a, sk) * ammoRate(a, sk); }
      xp += w * u; if (w >= room * .999999) xp = Math.max(xp, Math.min(goal, xpTo(L + 1)));   // no rounding dust between levels
      if (xp >= goal || n && r.count >= n * .999999) break;
    }
  } finally { if (real) S.skills[sk] = real; else delete S.skills[sk]; evAway = away; xpBoostOverride = over; }
  r.end = lvlFrom(xp); r.endXp = xp; r.late = xp0 > (real?.xp || 0); return r;
}
/* ---------- the window ---------- */
const cNo = n => Math.round(n).toLocaleString('en-US');   // the whole number: 21,248, not 21.2k
const cUp = x => Math.ceil(x - 1e-6), cFmt = x => cNo(cUp(x)), cTime = s => s < 60 ? 'Under a minute' : `About ${dur(s)}`;
const cName = a => a.hp || a.steal || !ITEMS[a.drop] || a.drop === 'favor' ? a.name : ITEMS[a.drop].name;
const cIcon = (sk, a) => a.hp || a.steal || GATHER_SKILLS.includes(sk) && a.look?.img ? `<div class="ic">${miniTarget(a.look)}</div>` : rIcon(a.drop === 'favor' ? Object.keys(a.inputs)[0] : a.drop);
/* “1,240 Oak logs”, “Defeat Wolf 300 times”, “Steal from Farmer 90 times”, “Offer 40 Bones” */
const cSay = (sk, a, r) => { const n = cUp(r.count), t = cUp(r.wins), x = k => `${cNo(k)} time${k === 1 ? '' : 's'}`;
  return a.hp ? `Defeat ${a.name} ${x(n)}` : a.steal ? `${a.name}: steal ${x(n)}` : a.drop === 'favor' ? `Offer ${cNo(n)} ${plural(Object.keys(a.inputs)[0], n)}` : `${{ logging: 'Chop', mining: 'Mine', fishing: 'Catch', cooking: 'Cook' }[sk] || 'Make'} ${cNo(n)} ${plural(a.drop, n).replace(sk === 'cooking' ? /^Cooked (.)/ : sk === 'fishing' ? /^Raw (.)/ : /^$/, (_, c) => (c || '').toUpperCase())}`; };
function cPick(sk, id) {   // the skill, and what to do in it: what you asked for, what you're doing, or the best you've unlocked
  cSk = wkSkills().some(s => s.id === sk) ? sk : wkSkills()[0].id; const l = cActs(cSk), L = lvl(cSk).L, now = S.act.skill === cSk && S.act.action;
  cId = (l.find(a => a.id === id) || l.find(a => a.id === now) || [...l].sort((x, y) => y.lvl - x.lvl).find(a => a.lvl <= L) || l[0]).id; cLvl = 0; cAll = false;
}
const cAct = () => cActs(cSk).find(a => a.id === cId), cFrom = () => Math.max(lvl(cSk).L, cAct().lvl);
const cGoal = () => Math.min(MAX_LVL, Math.max(cFrom() + 1, cLvl || cFrom() + 1));
const cStat = (t, v) => `<div><small>${t}</small><b>${v}</b></div>`;
function cItem(id, k, need) {   // one thing you need or get
  const have = S.inv[id] || 0, short = need ? Math.max(0, cUp(k) - have) : 0, x = short && dqSources(id).filter(y => cActs(y.sk).includes(y.a)).sort((p, q) => (lvl(p.sk).L < p.a.lvl) - (lvl(q.sk).L < q.a.lvl))[0];
  const txt = need ? short ? `You have ${cNo(have)}, so ${cNo(short)} more` : `You have ${cNo(have)}, enough` : k < 1 ? `${wkPct(1 - Math.exp(-k))} chance of getting one` : ITEMS[id].noSell || !sellValue(id) ? '' : `Sells for <span class="nw">${COIN}${cNo(Math.round(k) * sellValue(id))}</span>`;
  return `<div class="card wkmat">${rIcon(id).replace('<div class="ic rf"', `<div class="ic rf" data-item="${id}"`)}<div data-item="${id}"><b>${k >= 1 || need ? `${need ? cNo(cUp(k)) : cFmt(k)} ` : ''}${plural(id, k >= 1 && cUp(k) !== 1 ? 2 : 1)}</b><small>${txt}</small></div>${x ? `<button class="gothere" data-cgo="${x.sk}:${x.a.id}:${short}" aria-label="Calculate ${ITEMS[id].name}">Calculate</button>` : ''}</div>`;
}
function cOutHTML() {
  const a = cAct(), sk = cSk, s = SKILL[sk], L = lvl(sk).L;
  if (cMode === 'lvl' && cFrom() >= MAX_LVL) return `<p class="empty">You've reached level ${MAX_LVL}, the highest level in ${s.name}. Tap Do an amount to see what you'd get.</p>`;
  const lv = cMode === 'lvl', g = cGoal(), r = calcRun(sk, a, lv ? { to: g } : { n: Math.max(1, cN || 1) }), bait = Object.entries(r.used), got = Object.entries(r.got).filter(([, k]) => k > .0005).sort((x, y) => (y[1] >= 1) - (x[1] >= 1) || y[1] - x[1]);
  const miss = cUp(r.tries) - cUp(r.wins), toNext = r.end.max ? '' : ` and you'd be ${Math.floor(r.end.into / r.end.next * 100)}% of the way to level ${r.end.L + 1}`, food = r.dmg > 0 && allFoods()[0];
  const head = lv ? `<b>${cSay(sk, a, r)}</b><small>to go from level ${r.from} to level ${g}</small>`
    : `<b>${r.end.L > r.from ? `You'd be level ${r.end.L}` : `You'd still be level ${r.end.L}`}</b><small>${cSay(sk, a, r)} from level ${r.from}${toNext}.</small>`;
  const ways = lv ? cActs(sk).filter(x => x.lvl <= L).map(x => ({ a: x, r: calcRun(sk, x, { to: Math.max(g, L + 1) }) })).sort((x, y) => x.r.secs - y.r.secs) : [], show = cAll ? ways : ways.slice(0, 5);
  const ev = xpBoostMult(sk), canQ = skillOpen(sk) && L >= a.lvl && cUp(r.wins) <= 99999;
  return `<div class="card cres"><div class="crh">${cIcon(sk, a)}<div>${head}</div></div>
      ${r.late ? `<p class="crn">${LOCK} ${a.name} unlocks at level ${a.lvl}, so this starts from there.</p>` : ''}
      <div class="crg">${cStat('Time', cTime(r.secs))}${cStat('XP', cNo(Math.round(r.xp)))}${miss > 0 && !a.hp ? cStat('Tries', cNo(cUp(r.tries))) + cStat(a.fail ? 'Burnt' : 'Misses', `About ${cNo(miss)}`) : ''}${!a.hp && !a.steal && a.drop !== 'favor' && cUp(r.wins) !== cUp(r.count) && !(miss > 0) ? cStat('Times to make', cNo(cUp(r.wins))) : ''}${r.coins ? cStat('Coins', `<span class="nw">${COIN}About ${cNo(Math.round(r.coins))}</span>`) : ''}</div>
      ${ev > 1 ? `<p class="crn">${+ev.toFixed(1)}× ${s.name} XP is on right now, so you'll go faster than this until it ends.</p>` : ''}
      ${canQ ? `<button class="btn gold wide" data-cqueue="1">Add to Task queue</button>` : ''}</div>
    ${bait.length || food || r.ammo >= 1 ? `<h2 class="wkh">What you'll need</h2><div class="list">${bait.map(([id, k]) => cItem(id, k, true)).join('')}${food ? cItem(food, r.dmg / ITEMS[food].heal, true) : ''}${r.ammo >= 1 ? `<div class="card wkmat"><div class="ic">${skillIcon(SKILL.dexterity)}</div><div><b>${cNo(cUp(r.ammo))} ${ammoKind()}s</b><small>You have ${cNo(ammoHave())} you can use</small></div></div>` : ''}</div>` : ''}
    ${got.length ? `<h2 class="wkh">What you'll get</h2><div class="list">${got.map(([id, k]) => cItem(id, k)).join('')}</div>` : ''}
    ${ways.length > 1 ? `<h2 class="wkh">Ways to reach level ${g}</h2><p class="note cwn">Everything you've unlocked, fastest first. Tap one to see it.</p><div class="list">${show.map((w, i) => `<button class="card wkrow${w.a.id === cId ? ' cur' : ''}" data-cway="${w.a.id}">${cIcon(sk, w.a)}<div><b>${w.a.name}</b><small>${cSay(sk, w.a, w.r)}</small><small>${cTime(w.r.secs)}</small></div>${i ? '' : '<span class="wkok">Fastest</span>'}</button>`).join('')}</div>${ways.length > 5 ? `<button class="btn ghost wide cmore" data-call="1">${cAll ? 'Show fewer' : `Show all ${ways.length}`}</button>` : ''}` : ''}
    <p class="note">These are averages, using the gear, Blessings and Homestead you have right now. Perfect hits and events make it quicker, so they aren't counted.${food ? ` Food is counted as ${ITEMS[food].name}.` : ''}</p>`;
}
function cFormHTML() {
  const a = cAct(), l = cActs(cSk), groups = [...new Set(l.map(x => x.group || (x.stage ? STAGES.find(s => s.id === x.stage)?.name : '') || ''))], grp = x => x.group || (x.stage ? STAGES.find(s => s.id === x.stage)?.name : '') || '';
  const opt = x => `<option value="${x.id}"${x.id === cId ? ' selected' : ''}>${x.name} · Lv ${x.lvl}</option>`, lv = cMode === 'lvl', what = a.hp ? `How many times to defeat ${a.name}` : a.steal ? 'How many times to steal' : a.drop === 'favor' ? `How many ${plural(Object.keys(a.inputs)[0], 2)} to offer` : `How many ${plural(a.drop, 2)} to ${{ logging: 'chop', mining: 'mine', fishing: 'catch', cooking: 'cook' }[cSk] || 'make'}`;
  return `<div class="card cform"><label class="tqnum"><span>Skill</span><select id="cSk">${wkSkills().map(s => `<option value="${s.id}"${s.id === cSk ? ' selected' : ''}>${s.name} · Level ${lvl(s.id).L}</option>`).join('')}</select></label>
    <label class="tqnum"><span>What you'll do</span><select id="cId">${groups.length > 1 ? groups.map(g => `<optgroup label="${g || 'Other'}">${l.filter(x => grp(x) === g).map(opt).join('')}</optgroup>`).join('') : l.map(opt).join('')}</select></label>
    <div class="seg seg2" role="tablist"><button role="tab" data-cmode="lvl" aria-selected="${lv}">Reach a level</button><button role="tab" data-cmode="n" aria-selected="${!lv}">Do an amount</button></div>
    <label class="tqnum"><span>${lv ? `${SKILL[cSk].name} level to reach` : what}</span><input id="cNum" type="number" inputmode="numeric" min="1" max="${lv ? MAX_LVL : 9999999}" value="${lv ? cGoal() : cN}"></label></div>`;
}
const cUpNow = () => !$('sheet').hidden && !!$('sheetBody').querySelector('.calc-root');
const cDraw = () => { $('cForm').innerHTML = cFormHTML(); $('cOut').innerHTML = cOutHTML(); };
const cBox = () => $('sheetBody').closest('.sbox') || $('sheetBody'), cTop = () => { cBox().scrollTop = 0; };
/* cBack: an item or the Task queue was opened from here, so closing that comes back to where you were (its value: how far down) */
let cBack = null, cSig = '';
function openCalc(sk, id) {
  if (sk) cPick(sk, id); else if (!cSk || !wkSkills().some(s => s.id === cSk) || !cAct()) cPick(cSk || S.act.skill);
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false; cBack = null; cSig = cState();
  $('sheetBody').innerHTML = `<div class="shead calc-root"><span class="ic calcic">${CALC_IC}</span><div><b>Skill Calculator</b><small>Plan your next level</small></div><button class="btn ghost" data-close="1">Close</button></div><div id="cForm">${cFormHTML()}</div><div id="cOut">${cOutHTML()}</div>`;
  $('sheet').hidden = false; cTop();
}
function calcReturn() { if (cBack == null || cUpNow()) return false; const y = cBack; openCalc(); cBox().scrollTop = y; return true; }
/* while it's open: a level up, or more of what you need, changes the answer */
const cState = () => { const a = cAct(); return a ? [lvl(cSk).L, ...Object.keys(a.inputs || {}).map(id => S.inv[id] || 0), S.inv[a.drop] || 0, xpBoostMult(cSk)].join() : ''; };
setInterval(() => { if (document.hidden || !cUpNow()) return; const s = cState(); if (s === cSig) return; cSig = s; if (document.activeElement?.id !== 'cNum' && cMode === 'lvl') $('cNum').value = cGoal(); morph($('cOut'), cOutHTML()); }, 3000);
document.addEventListener('click', e => { if (cUpNow() && e.target.closest('#sheet [data-item],#sheet [data-cqueue]')) { const y = cBox().scrollTop; setTimeout(() => { if (!$('sheet').hidden && !cUpNow()) cBack = y; }, 0); } }, true);
document.addEventListener('click', e => {
  const t = e.target.closest('[data-cmode],[data-cway],[data-call],[data-cgo],[data-cqueue]'); if (!t) return; const d = t.dataset;
  if (d.cmode) { cMode = d.cmode; cDraw(); return; }
  if (d.call) { cAll = !cAll; $('cOut').innerHTML = cOutHTML(); return; }
  if (d.cway) { const g = cLvl; cId = d.cway; cLvl = g; cDraw(); cTop(); return; }
  if (d.cgo) { const [sk, id, n] = d.cgo.split(':'); cPick(sk, id); cMode = 'n'; cN = +n; cDraw(); cTop(); return; }
  if (d.cqueue) { const n = cMode === 'lvl' ? cGoal() : Math.max(1, cUp(calcRun(cSk, cAct(), { n: Math.max(1, cN || 1) }).wins));   // the queue counts goes: 334 of them for 5,000 arrows
    tqMode = cMode; openTqAdd(cSk, cId); const i = $('tqN'); if (i) i.value = n; }
});
document.addEventListener('focusin', e => { if (e.target.id === 'cNum') setTimeout(() => e.target.select(), 0); });   // tap and type over it
document.addEventListener('keydown', e => { if (e.target.id === 'cNum' && e.key === 'Enter') e.target.blur(); });
document.addEventListener('change', e => {
  if (e.target.id === 'cSk') { cPick(e.target.value); cDraw(); }
  else if (e.target.id === 'cId') { cId = e.target.value; cDraw(); }
  else if (e.target.id === 'cNum') { e.target.value = cMode === 'lvl' ? cGoal() : Math.max(1, cN || 1); }   // a level that's too low or too high settles when you're done typing
});
document.addEventListener('input', e => { if (e.target.id !== 'cNum') return; const v = Math.floor(+e.target.value) || 0; if (cMode === 'lvl') cLvl = v; else cN = Math.min(9999999, Math.max(0, v)); $('cOut').innerHTML = cOutHTML(); });
