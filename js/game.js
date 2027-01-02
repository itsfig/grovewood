/* =========================================================
   GAME LOOP
   Times each swing, hands out rewards, catches up after the
   tab was hidden or the game was closed, and starts the game.
   ========================================================= */

let swingWas = 0, swingFrom = 0, hits = 0, start = 0, done = 0;           // swings on the current item, loop timing
let foe = null, mNext = 0, lastNow = 0;      // combat: monster's health left, when it attacks next, last frame
let downAt = 0, mAnim = 0;                   // when the monster was beaten (respawn timer), when its attack animation began
const IMPACT = .7;                          // point in the swing animation where the tool lands

/* How many of `tries` attempts succeed at chance p (exact for small counts, close enough for big ones) */
function rolls(tries, p) { if (p >= 1) return tries; if (tries <= 200) { let n = 0; for (let i = 0; i < tries; i++) if (Math.random() < p) n++; return n; } return Math.floor(tries * p + Math.random()); }

function castleShut() {   // 0.1.101a: in the castle from before its story opened it
  S.on = false; S.act.action = 'slime'; dunReset(); restart(); rScene(); rAll(); save(); toast(castleMsg());
}
function restart() { if (S.act.action === 'ebony') dunSettle(); start = performance.now(); done = 0; foe = null; mNext = start + monSpdMs(); downAt = 0; mAnim = 0; }
const monSpdMs = () => isCombat(S.act.skill) ? action().spd * 1000 / devK() : 0;

function after(r, quiet) {   // quiet: a catch-up; its report shows any level up
  rTop(); rStatus(); sheetLive(); checkAch(); liveActions();
  if (!quiet && r.x) xpDrop(r);   // "+10 XP" on the banner when you're on another screen
  if (r.plat && !quiet) platFound(r.plat);
  if (r.up && !quiet) { celebrate(S.act.skill, r.from, r.up); rPanel(); }
  else if (r.up) rPanel();
  else if (view === 'bag') rBag(true);
  else if (view === 'skills') rPanel();
}

/* One attack in combat: roll to hit, then see if the monster is beaten */
let lastWear = 0;
const foeStart = a => a.dun && S.dun?.hp > 0 ? Math.min(a.hp, S.dun.hp) : a.hp;   // the dungeon: carry on with whoever you were fighting
function attack(a, w) {
  if (foe == null || foe <= 0) foe = foeStart(a);
  { const now = performance.now(), dt = lastWear ? Math.min(10, (now - lastWear) / 1000) : 0; lastWear = now;   // the weapon wears as you fight
    const st = wearTick(dt); if (st && w) { float('Sharpened', 'heal', '22%', 0, px(heroMid())); rSegs(); } }
  if (S.act.skill === 'dexterity') { if (archerWhy()) { outOfAmmo(a); return; } shotUsed(); }
  const pm = perfTake(false);   // a Perfect always lands (0.1.65b)
  if (pm > 1 || Math.random() < hitChance(a)) { let d = Math.max(1, Math.round(rollHit(S.act.skill, a) * pm)); const crit = Math.random() < critChance(); if (crit) d = Math.round(d * critMult()); foe -= d; if (d > (S.stats.bestHit || 0)) S.stats.bestHit = d; warHit = { at: performance.now(), ok: true, crit }; if (w) { hitFx(d, crit ? 'crit' : d >= maxHit(S.act.skill, a) * .9); sfx(skill().hitSfx); shake(); } else hitPop(d, crit); }
  else if (warHit = { at: performance.now(), ok: false, crit: false }, w) { float('Miss', 'miss mmiss', '30%', 0, px(259)); sfx('miss'); } else hitPop(0);
  if (a.dun) dunState().hp = Math.max(0, foe);
  if (foe <= 0) {
    const king = a.dun && dunFoe().id === 'eb_king';
    foe = null; downAt = performance.now();   // beaten: it falls, then comes back after RESPAWN
    perfLoot = pm > 1 && perfUp() >= 4 ? PERF_LOOT : 0; let r; try { r = grant(a, 1); } finally { perfLoot = 0; }   // beaten with a Perfect hit
    if (w) {
      if (r.twice) float(r.twice, 'perf', '34%', 300, px(200));
      /* the loot drops from the beaten monster, and its numbers rise from it */
      const mt = monTop(a), ty = Math.max(parseFloat(mt.y), isUi3() ? VB.y / 2.4 + 22 + 9 * r.extra.length : 0) /* under the top edge, however tall it was */, hy = ty + 20 / 2.4, body = { x: mt.x - 6, y: ((hy + 204 / 2.4) / 2) + '%', fall: Math.max(4, 204 / 2.4 - (hy + 204 / 2.4) / 2 - 6) };
      if (isUi3()) lootOut([a.drop, ...r.extra.map(e => e.id)], mt.x); else dropItem(a.drop, body); if (!a.look.death && !a.look.sheet) killFx();
      float(`+${r.n} ${plural(a.drop, r.n)}`, '', (ty - 8) + '%', 150, px(mt.x));
      r.extra.forEach((e, i) => { if (!isUi3()) setTimeout(() => dropItem(e.id, { ...body, x: body.x + 10 * (i + 1) }), 150); float(`+${e.n} ${plural(e.id, e.n)}`, '', (ty - 8 - 9 * (i + 1)) + '%', 250, px(mt.x)); });
      float(`+${r.x} XP`, 'xp', ty + '%', 350, px(mt.x));
    }
    if (a.dun && S.dun.k >= dunAt().n) {
      if (king) { const n = S.stats.targets.ebony; if (n === 1) bigPop('Dungeon cleared', CASTLE.title, 'The Ebony King has fallen. Another guard is already forming at the gate.', TROPHY); else toast(`${CASTLE.title} cleared! Run ${fmt(n)}`); }
      else if (w) float('Room cleared!', 'perf', '34%', 500, px(230));
    }
    after(r);
  }
  if (w) rSegs();
}
/* The monster attacks you; Defense takes some of it off */
function struck(a, w) {
  if (devGod) return;   // God Mode: no damage
  const d = monHitRoll(a);
  if (!d) { if (w) float('Blocked', 'hurt', '30%', 0, px(heroMid())); return; }   // armor soaked it all
  S.hp = Math.max(0, S.hp - d);
  rSegs();
  if (w) { float(`-${d}`, 'hurt', '30%', 0, px(heroMid())); hurtFx(); }
  if (S.hp <= 0) { knockedOut(a); return; }
  if (S.hp < hpMax() * eatAt()) {   // auto-eat
    const id = eatOne();
    if (id) { if (w) float(`+${ITEMS[id].heal}`, 'heal', '22%', 250, px(heroMid())); rSegs(); liveActions(); }
  }
}
/* Being hit: the fighter flinches and flashes red, and the health pill flashes */
const heroMid = () => S.act.skill === 'dexterity' ? 100 : 150;   // archers stand further back
function hurtFx() {
  if (!S.set.fx) return;
  ['hero', 'phpTxt'].forEach(id => { const el = id === 'hero' ? $('hero') : $('phpTxt').parentElement; el.classList.remove('hurt'); el.getBoundingClientRect(); el.classList.add('hurt'); });
}
/* Archers: one arrow or bolt gone. Says so when a kind runs out and the next best takes over */
function shotUsed() {
  const id = ammoNow(); S.stats.shots = (S.stats.shots || 0) + 1; if (Math.random() < ammoBack()) return;   // the Hunter's Quiver
  S.inv[id] -= 1;
  if (S.inv[id] > 0) return; ammoGone(id); const next = ammoNow(); if (next) toast(`Out of ${plural(id, 2)}. Now using ${plural(next, 2)}`);
}
/* No bow, or nothing left to shoot: the Task queue or the AFK Assistant carries on, or the fight stops */
function outOfAmmo(a) {
  if (typeof tqRunning === 'function' && tqRunning() && (tqFinish() || tqBack())) { rAll(); save(); return; }
  if (typeof assistFallback === 'function' && assistFallback(false, archerWhy() === 'bow' ? '' : `Ran out of ${ammoKind()}s.`)) { rAll(); save(); return; }
  S.on = false; hits = 0; restart(); rScene(); rAll(); save(); ammoPop();
}
function knockedOut(a, quiet) {
  tally('kos');
  const who = a.name; if (a.dun) dunReset();   // the dungeon: back to the first room
  const dq = typeof tqRunning === 'function' && tqRunning() && !!tqHead().dq;
  S.on = false; S.hp = 0; restart(); rScene(); rAll(); save();
  if (dq && dqKo()) { rAll(); save(); return; }   // 0.1.99e: daily quests in the queue carry on with the next one
  if (typeof assistFallback === 'function' && assistFallback(quiet, `You were knocked out by the ${who}.`)) { rAll(); save(); return; }
  if (!quiet) toast(`Knocked out by the ${who}. Rest to heal, then ${a.dun ? 'start again from the gate. Bring plenty of food' : 'try again with better gear or an easier monster'}.`);
}
/* Health comes back over time: slowly while fighting, faster while resting */
function heal(sec) {
  const fighting = S.on && isCombat(S.act.skill), max = hpMax();
  if (S.hp >= max) { S.hp = max; return; }
  const before = Math.floor(S.hp);
  S.hp = Math.min(max, S.hp + max * (fighting ? REGEN_FIGHT * regenK(action()) : REGEN_REST) * sec * devK() * devRegen);
  if (Math.floor(S.hp) !== before) rSegs();
}
/* Fighting while the tab was hidden */
function bulkFight(sec) {
  const a = action();
  afkGrant = true; let f, r; try { ({ f, r } = fightRun(a, sec * devK())); } finally { afkGrant = false; }   // the tab was hidden: that counts as away
  if (r) after(r, true);
  if (f.kills || f.died) report({ sec, a, done: f.kills, r, died: f.died, tDie: f.t, ate: f.ate, shots: f.shots });
  if (f.out) { outOfAmmo(a); return; }
  if (f.died) knockedOut(a, true);
}

/* One swing lands */
/* A failed attempt: the top banner says so for a moment ("Burnt the Shrimp!"), so you know even on another screen */
let failText = '', failUntil = 0, failTimer = 0;
function failNote(a) {
  const nm = a.name.replace(/^Cooked /i, '').toLowerCase();
  failText = a.steal ? (a.look.mark ? `Caught by ${a.steal}!` : `Spotted at ${a.steal}!`) : a.fail ? `Burnt the ${nm}!` : S.act.skill === 'fishing' ? `${a.name} got away` : a.inputs ? `Failed to make ${nm}` : `No luck with the ${nm}`;
  failUntil = performance.now() + 1800; rNow();
  clearTimeout(failTimer); failTimer = setTimeout(() => { failUntil = 0; rNow(); }, 1800);
}
function impact() {
  const a = action();
  const w = watching(), fight = !!a.hp;
  if (fight) { attack(a, w); return; }
  hits++;
  if (w && !a.steal && !(actHas(S.act.skill) && ACTS[actLive(S.act.skill, a)].every === 'try' && !castMode()) && (!castMode() || hits >= swingsFor(a))) { if (fight) { hitFx(dmg(S.act.skill, a)); sfx(skill().hitSfx); } else { chips(skill().fx); sfx(skill().fx); } shake(); }   // casting a rod: just one splash, at the catch
  if (hits >= swingsFor(a)) {
    hits = 0;
    /* the full set of swings is done: one roll decides whether the log comes off */
    const pm = perfTake(true);   // a Perfect never fails (0.1.65a)
    if (pm === 1 && Math.random() >= successFor(a)) {   // failed: a recipe loses its materials
      actWon = { at: performance.now(), ok: false, id: '' };
      if (a.fail) S.stats.burnt = (S.stats.burnt || 0) + 1;
      if (a.steal) { S.stats.caught = (S.stats.caught || 0) + 1; caughtAt = performance.now(); }
      if (a.inputs) { spend(a, 1); liveActions(); }
      if (w) {
        if (a.look?.anvil) { anvilItem('fail'); const t = FORGE_TXT() || ANV_TOP(); float('Failed', 'miss mmiss' + (FORGE_TXT() ? ' side' : ''), t.y, 0, px(t.x)); }   // the metal crumbles off the anvil
        else if (a.steal) { float(a.look.mark ? 'Caught!' : 'Spotted!', 'miss mmiss', a.look.mark ? '17%' : '11%', 0, px(a.look.mark ? 236 : 252)); sfx('miss'); }
        else { const t = FORGE_TXT(); float(a.fail ? 'Burnt!' : S.act.skill === 'fishing' ? 'Missed' : 'Failed', 'miss mmiss' + (t ? ' side' : ''), t ? t.y : a.look?.pan ? '50%' : '16%', 0, t ? px(t.x) : a.look?.pan ? px(192) : undefined); }
        rSegs();
      }
      if (a.fail) { panOut = a.fail; panUntil = performance.now() + 700; }   // the burnt food shows in the pan
      failNote(a);   // the top banner says so too, on any screen
      if (a.inputs && canMake(a) < 1) outOf(a);
      return;
    }
    perfMult = pm; perfLoot = pm > 1 && perfUp() >= 4 ? PERF_LOOT : 0; let r; try { r = grant(a, 1); } finally { perfMult = 1; perfLoot = 0; }
    actWon = { at: performance.now(), ok: !r.none, id: r.drop || a.drop };
    if (w && r.twice) float(r.twice, 'perf', '37%', 300, px(256));
    if (a.steal) { caughtAt = 0; if (w) sfx(a.range ? 'coins' : 'swipe'); }
    if (r.none) { outOf(a); return; }
    if (w && SKILL[S.act.skill]?.doneSfx) sfx(SKILL[S.act.skill].doneSfx);   /* 0.1.91a: a sound when it's done (Faith: a chime as the offering is taken; Jewelcrafting: a sparkle as the piece is finished) */
    if (a.inputs && a.look?.pan) { panOut = a.drop; panUntil = performance.now() + 700; }   // the cooked food shows in the pan
    if (w) {
      const pan = a.look?.pan;   // pan cooking: no item dropping out (the pan shows it), and the numbers rise from the pan
      const anv = a.look?.anvil;   // smithing: what you made appears on the anvil instead of dropping
      const hold = S.act.skill === 'crafting' ? (story('crafting') ? STORY.crafting.spot(a) : null) || actPt('crafting', [414, 480]) : S.act.skill === 'fletching' && story('fletching') ? STORY.fletching.spot(a) : SKILL[S.act.skill]?.hold && holdPt();   // fletching: what you made falls out of the log in your hand
      /* 0.1.90d: Faith drops nothing (Favor isn't a thing you pick up), and the numbers rise from the basin; Jewelcrafting: what you
         made pops out of the gem on the bench, smaller, and falls to the floor */
      const sk = S.act.skill, spot = sk === 'faith' ? story('faith') ? { x: 236, y: 112 } : { x: BASIN.x + BASIN.w / 2, y: 128 } : sk === 'jewel' ? jewelSpot() : null;
      if (sk === 'faith') {}
      else if (a.steal) {   // it goes from the hand into his pocket, and the numbers rise over whoever (or whatever) he took it from
        const tx = px(a.look.mark ? 236 : story('pickpocketing') ? 262 : 252), up = a.look.mark && story('pickpocketing') ? 8 : 0;   // up: clear of the villager's head, who is taller in the storybook look
        if (!actHas(sk)) dropItem(r.drop, { x: STEAL_AT.x, y: STEAL_AT.y, fall: 0, dx: -58 }, 'grab');   // the new heroes hold it in their hand
        float(`+${r.n} ${plural(r.drop, r.n)}`, '', (a.look.mark ? 15 - up : 12) + '%', 80, tx); float(`+${r.x} XP`, 'xp', (a.look.mark ? 23 - up : 20) + '%', 240, tx);
        (r.extra || []).forEach((e, i) => float(`+${e.n} ${plural(e.id, e.n)}`, '', (a.look.mark ? 31 : 28) + 8 * i + '%', 320, tx));
      }
      else if (sk === 'jewel') dropItem(a.drop, { x: spot.x - 9, y: (spot.y - 8) / 2.4 + '%', fall: (206 - spot.y) / 2.4 - 3 }, 'small');
      else if (anv) anvilItem('made', a.drop); else if (hold) dropItem(a.drop, { x: hold.x, y: hold.y / 2.4 + '%', fall: (204 - hold.y) / 2.4 - 6 }); else if (!pan && !(sk === 'fishing' && actHas(sk))) dropItem(a.drop);   // the new heroes: the fish is in the net or on the line
      if (fight) killFx();
      const fishy = !pan && !a.steal && $('scene').classList.contains('fish');   // fishing: the numbers come off the fish once it's up in the air
      if (a.steal) {}
      else if (sk === 'fishing' && actHas(sk)) { const p = actSpot(sk, a), y = parseFloat(p.y) - 30; if (a.tool !== 'fish_net' && !(typeof story === 'function' && story('fishing'))) p.x += 42; float(`+${r.n} ${plural(a.drop, r.n)}`, '', y + '%', 200, px(p.x + 14)); float(`+${r.x} XP`, 'xp', (y + 9) + '%', 380, px(p.x + 14)); }   // over the net or the float
      else if (fishy) { float(`+${r.n} ${plural(a.drop, r.n)}`, '', FISH_END.y, 560, px(FISH_END.x)); float(`+${r.x} XP`, 'xp', (parseFloat(FISH_END.y) + 9) + '%', 760, px(FISH_END.x)); }
      else if (anv) { const t = FORGE_TXT() || ANV_TOP(), sd = FORGE_TXT() ? ' side' : ''; float(`+${r.n} ${plural(a.drop, r.n)}`, sd, t.y, 120, px(t.x)); float(`+${r.x} XP`, 'xp' + sd, (parseFloat(t.y) + 9) + '%', 300, px(t.x)); }   // rising from the new bar
      else if (pan || ['crafting', 'fletching', 'jewel'].includes(S.act.skill) && FORGE_TXT()) {
      const t = FORGE_TXT(), sd = t ? ' side' : '', x = px(t ? t.x : 192), y = t ? parseFloat(t.y) : 50;
      float(`+${r.n} ${plural(a.drop, r.n)}`, sd, y + '%', 0, x);
      float(`+${r.x} XP`, 'xp' + sd, y + (t ? 9 : 8) + '%', 250, x);
      }
      else if (spot) { const y = (spot.y - 14) / 2.4; float(`+${r.n} ${plural(a.drop, r.n)}`, '', y + '%', 300, px(spot.x)); float(`+${r.x} XP`, 'xp', (y + 9) + '%', 460, px(spot.x)); }   // over the basin, or over the gem
      else if (hold) { const y = 204 / 2.4 - 8; float(`+${r.n} ${plural(a.drop, r.n)}`, '', y + '%', 480, px(hold.x)); float(`+${r.x} XP`, 'xp', (y + 9) + '%', 640, px(hold.x)); }   // rising from where it landed
      else { const l = LAND(); float(`+${r.n} ${plural(a.drop, r.n)}`, '', l.y, 480, px(l.x)); float(`+${r.x} XP`, 'xp', (parseFloat(l.y) + 9) + '%', 640, px(l.x)); }   // rising from the log or ore where it lands
      (a.steal ? [] : r.extra || []).filter(e => e.id.startsWith('gem_')).forEach((e, i) => { const l = LAND(); setTimeout(() => dropItem(e.id), 200); float(`+${e.n} ${plural(e.id, e.n)}!`, 'gemf', (parseFloat(l.y) - 9 - 9 * i) + '%', 800, px(l.x)); });   // a gem pops out too
    }
    after(r);
    if (a.inputs && canMake(a) < 1) outOf(a);
  }
  if (w) rSegs();
}
/* A recipe ran out of materials: stop and say so */
function outOf(a) {
  if (a.once && onceWhy(a) === 'have') { onceMade(a); return; }
  if (restockFor(a)) { liveActions?.(); rAll(); save(); return; }   // Auto-Restock bought more bait: carry on
  const mx = typeof tqRunning === 'function' && tqRunning() && tqHead()?.max;   // Max in the Task queue: running out is how it finishes
  if (typeof tqRunning === 'function' && tqRunning()) { if (tqFinish() || tqBack()) { rAll(); save(); return; } }   // the Task queue moves on to the next task
  if (typeof assistFallback === 'function' && assistFallback()) { rAll(); save(); return; }   // the AFK Assistant takes over
  S.on = false; hits = 0; restart(); rScene(); rAll(); save();
  if (mx) { toast('Task queue finished'); return; }
  outPop(a);   // pop-up with a button to go and get more
}

/* 0.1.113: something you only make once is finished: a pop-up, then the Task queue carries on, or you stop */
function onceMade(a) {
  bigPop('You made it', ITEMS[a.drop].name, a.drop === 'hunter_quiver' ? `${pct(quiverBack())} of your arrows and bolts now come back` : 'One of a kind', itemIcon(a.drop), 'Tap to see it', a.drop === 'hunter_quiver' ? 'quiver' : 'bag');
  if (typeof tqRunning === 'function' && tqRunning() && (tqFinish() || tqBack())) { rAll(); save(); return; }
  if (typeof assistFallback === 'function' && assistFallback(false, `Your ${ITEMS[a.drop].name} ${isAre(ITEMS[a.drop].name)} finished.`)) { rAll(); save(); return; }
  S.on = false; onceTidy();
}

/* Many swings at once (the tab was in the background) */
function bulk(k) {
  const a = action(), tot = hits + k, n = swingsFor(a), tries = a.inputs ? Math.min(Math.floor(tot / n), canMake(a)) : Math.floor(tot / n), times = rolls(tries, successFor(a));
  spend(a, tries - times);   // failed attempts still use up materials
  hits = tot % n;
  if (times) { const r = grant(a, times); if (r.n) { after(r, true); report({ sec: tot * swingT() * devK(), a, done: times, failed: tries - times, r }); } }
  if (a.inputs && canMake(a) < 1) { outOf(a); return; }   // also when every attempt failed
  rSegs();
}

/* The hand-drawn character's frame comes straight from the swing clock, so the strike frame
   is always on screen when the hit lands (IMPACT sits inside the strike frame, 62-82%). */
const FRAME_AT = [0, .30, .48, .62, .82];
/* When each frame starts in a longer sheet, by frame count.
   7 (fishing): hold, wind back, cast, splash, wait (two frames), then pull back as the catch lands (IMPACT .7) */
const FRAME_AT_N = {};
/* Fishing with a rod or net: one cast for each catch, not one per swing. Frame 1 is standing still (not fishing);
   each catch plays its "in" frames, waits on the last one, then its "out" frames, finishing as the catch or miss lands.
   Rod: 2-5, wait on 5, then 4, 3. Net: 2-5 (crouch and dip), wait on 5, then 4, 3, 2, 1 (stand back up) */
const CAST_MS = 170;   // each moving frame
const castMode = () => !!ITEMS[loadout(S.act.skill).mainHand]?.look?.cast && S.act.skill === vs;
function castFrame(now) {
  if (!S.on || !watching() || downAt) return 0;
  const look = ITEMS[loadout(S.act.skill).mainHand]?.look || {}, seq = look.castSeq || { in: [1, 2, 3, 4], out: [3, 2] };
  const T = swingT() * 1000, sw = swingsFor(action());
  const catchAt = start + (done + (sw - hits) - 1 + IMPACT) * T, from = Math.max(start, catchAt - sw * T);
  const n = seq.in.length, m = seq.out.length, d = Math.min(CAST_MS, (catchAt - from) / (n + m + 1)), t = now - from, rem = catchAt - now;
  if (t < n * d) return seq.in[Math.max(0, Math.floor(t / d))];
  if (rem <= m * d) return seq.out[Math.min(m - 1, Math.max(0, Math.floor((m * d - rem) / d)))];
  return seq.in[n - 1];
}
/* 0.1.100: Pickpocketing: one grab for each try, not one per swing. He waits, leans in, reaches as the try lands, then pulls his hand
   back (or straightens up fast if he's caught). The person he's after turns round and stares when he notices */
let caughtAt = 0;
const STEAL_AT = { x: 208, y: '54%' };   // where his hand reaches
const NOTICE = [200, 360, 520, 700];     // when each frame of being noticed starts (ms), from the art's own timing
function stealFrame(now) {
  if (!S.on || !watching()) return 0;
  const T = swingT() * 1000, sw = swingsFor(action()), land = start + (done + (sw - hits) - 1 + IMPACT) * T, rem = land - now, since = now - (land - sw * T);
  const k = Math.min(1, sw * T / 1400), first = land - sw * T < start - 1;
  if (rem <= 260 * k) return 2;
  if (rem <= 520 * k) return 1;
  if (!first && since < (caughtAt ? 120 : 300) * k) return 3;
  return !first && since < 620 * k ? 4 : 0;
}
function markFrame(now) {
  const el = $('markPic'); if (!el) return;
  const t = caughtAt && S.on && watching() ? now - caughtAt : 1e9, hold = Math.min(1700, swingT() * swingsFor(action()) * 1000 - 700);
  const f = t < hold ? NOTICE.filter(x => t >= x * .7).length : t < hold + 160 ? 2 : t < hold + 320 ? 1 : 0;
  if (el.dataset.f != f) { el.dataset.f = f; el.setAttribute('x', -512 * f); }
}
function heroFrame(now) {
  if (actHas(vs)) { actFrame(now); return; }
  const els = document.querySelectorAll('#hero .frames'); if (!els.length) return;
  const p = S.on && watching() && !downAt ? (((now - start) / (swingT() * 1000)) % 1 + 1) % 1 : 0;
  let i = 0;
  els.forEach(el => {
    /* 5-frame sheets keep their tuned timing; longer sheets (like 7-frame fishing) use their own list, or even steps */
    const n = +el.dataset.n || 5, at = n === 5 ? FRAME_AT : FRAME_AT_N[n] || Array.from({ length: n }, (_, k) => k / n);
    const f = SKILL[vs]?.steal ? stealFrame(now) : el.dataset.mode === 'cast' ? castFrame(now) : p ? at.filter(x => p >= x).length - 1 : 0; if (n === 5 && !el.dataset.mode) i = f;
    if (el.dataset.f != f) { el.dataset.f = f; el.setAttribute('x', -(+el.dataset.w || 453) * f); }
  });
  panFood(i, now); holdItem(i);
}
/* Cooking: the raw food sits in the frying pan and follows it each frame, flips up on the toss,
   then shows what came out (cooked or burnt) for a moment after each cook */
const PAN_AT = [[358, 357, 0], [352, 301, 12], [354, 255, 28], [351, 323, 7], [358, 353, 0]];   // the pan's middle and tilt in each 512 x 512 frame (from the art's food_anchors.json)
let panOut = null, panUntil = 0;
function panFood(i, now) {
  const el = $('panFood'); if (!el) return;
  const a = shown(), raw = a?.inputs && Object.keys(a.inputs)[0];
  const cooking = S.on && S.act.skill === vs && !!raw;   // an empty pan unless you're cooking right now
  const id = !cooking ? null : panOut && now < panUntil ? panOut : raw;
  const src = id && ITEMS[id]?.look?.iconImg && stImg(id, ITEMS[id].look.iconImg) || '';
  if (el.getAttribute('href') !== src) el.setAttribute('href', src);
  /* The drumstick's meat sits up and right in its picture, so the picture is nudged left and down to put the meat in the middle of the pan */
  const [x, y, tilt] = PAN_AT[i], up = [0, 4, 26, 8, 0][i], spin = [0, 0, 150, 320, 0][i];   // flies up and flips on the toss, lands on the way down
  const cx = x - 4, cy = y - 4 - up;
  el.setAttribute('x', cx - 27 - 5); el.setAttribute('y', cy - 27 + 3);
  el.setAttribute('transform', `rotate(${spin - tilt} ${cx} ${cy})`);   // tilts with the pan
}

/* Fletching: the log (or whatever the recipe uses) is held in the empty fist and moves with it each frame */
const HOLD_AT = [[349, 276], [347, 275], [345, 276], [342, 278], [351, 276]];   // the empty fist's middle in each 512 x 512 frame
const HOLD_OFF = [10, -36];   // the log stands up out of the fist, which grips its lower end
function holdPt() { if (actHas('fletching')) return actPt('fletching', [449, 432]); const r = SKILL.fletching.heroRect || [98, 67, 144.5], k = r[2] / 512; return { x: r[0] + (349 + HOLD_OFF[0]) * k, y: r[1] + (276 + HOLD_OFF[1]) * k }; }   // in scene units
const holdSrc = id => ITEMS[id]?.look?.iconImg && stImg(id, ITEMS[id].look.iconImg) || ITEMS[id]?.look?.img || '';
/* 0.1.86a: Jewelcrafting: the gem being worked on sits on the bench's pad, under the chisel (it doesn't move with the hand) */
const JEWEL_GEM_AT = [274, 318];   /* 0.1.90d: on the pad, right under the chisel tip (the bench moved right) */
const jewelSpot = () => { if (story('jewel')) return STORY.jewel.spot(); if (actHas('jewel')) return actPt('jewel', [521, 484]); const r = SKILL.jewel.heroRect || [98, 67, 144.5], k = r[2] / 512; return { x: r[0] + JEWEL_GEM_AT[0] * k, y: r[1] + (JEWEL_GEM_AT[1] - 20) * k }; };   // 0.1.90d: the gem on the bench, in scene units
/* 0.1.90b: Faith: where the cupped palms are in each 512 x 512 frame (from the art's offering_anchors.json, moved with the frame); the bone's bottom middle sits there. Gone on the release (frames 4 and 5) */
const FAITH_HOLD_AT = [[273, 232], [276, 177], [334, 191], null, null];
function holdItem(i) {
  const g = $('holdItem'); if (!g) return;
  const a = shown(), ins = a?.inputs ? Object.keys(a.inputs) : [];
  if (vs === 'faith') {   // 0.1.90b: the bone being offered rests in the cupped hands, raised up, held out, then let go (gone on frames 4 and 5)
    const id = S.on && S.act.skill === vs ? ins[0] || null : null, at = FAITH_HOLD_AT[i];
    if (g.dataset.id !== (id || '')) { g.dataset.id = id || ''; const src = id ? holdSrc(id) : ''; g.innerHTML = src ? /* 0.1.90d: lower, resting in the palms */ `<image href="${src}" x="-24" y="-30" width="48" height="48"/>` : ''; }
    g.style.display = at ? '' : 'none';
    if (at) g.setAttribute('transform', `translate(${at[0]} ${at[1]})`);
    return;
  }
  g.style.display = '';
  if (vs === 'jewel') {
    const id = S.on && S.act.skill === vs ? ins.find(x => x.startsWith('gem_')) || null : null;
    if (g.dataset.id !== (id || '')) { g.dataset.id = id || ''; g.innerHTML = id ? `<svg x="-22" y="-40" width="44" height="44" viewBox="0 0 40 40" overflow="visible">${itemIcon(id).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>` : ''; }
    if (/<img/.test(g.innerHTML)) { const src = ITEMS[g.dataset.id]?.look?.iconImg; g.innerHTML = src ? `<image href="${src}" x="-22" y="-40" width="44" height="44"/>` : ''; }
    g.setAttribute('transform', `translate(${JEWEL_GEM_AT[0]} ${JEWEL_GEM_AT[1]})`); return;
  }
  const id = S.on && S.act.skill === vs ? ins.find(x => x.startsWith('log_')) || ins[0] : null;
  if (g.dataset.id !== (id || '')) {
    g.dataset.id = id || '';
    const log = id && !ITEMS[id]?.look?.iconImg;   // a log picture (long, cut end on the left): flipped so the cut end faces out
    g.innerHTML = !id ? '' : log ? `<image href="${holdSrc(id)}" x="-46" y="-22" width="92" height="44" transform="translate(${HOLD_OFF[0]} ${HOLD_OFF[1]}) rotate(-72) scale(-1 1)"/>`
      : `<image href="${holdSrc(id)}" x="-32" y="-32" width="64" height="64" transform="translate(${HOLD_OFF[0]} ${HOLD_OFF[1] + 6}) rotate(-8)"/>`;
  }
  const [x, y] = HOLD_AT[i] || HOLD_AT[0];
  g.setAttribute('transform', `translate(${x} ${y})`);
}

/* Painted monster: idle on frame 1, plays its attack sheet when it strikes, and its death sheet when beaten */
const MF = () => 110 / devK();   // ms per monster animation frame
/* 0.2.00, new design: a blow that lands. For a blink everything holds still (the hero too: see actFrame), the monster
   turns white, then it's knocked back and springs into place, in the first pose of its fall (a flinch) */
const blowOn = () => isUi3() && S.set.fx && !S.set.low && !mqStill.matches && isCombat(S.act.skill) && vs === S.act.skill;
function blow(now) {   // the last blow: how long ago, and how hard
  let dt = now - warHit.at; if (dt < 0 && dt > -50) dt = 0;   /* landed during this frame */ if (!warHit.ok || dt < 0 || dt > 1100 || !blowOn()) return null;
  const k = warKind(loadout(vs), vs).replace(/^st/, ''), two = k === 'gsword' || k === 'baxe' || k === 'crossbow', small = k === 'dagger' || k === 'shortbow', c = +warHit.crit;
  return { dt, crit: c, hold: (two ? [85, 130] : small ? [40, 70] : [60, 100])[c] / devK(), push: (c ? 520 : 300) * (two ? 1.3 : small ? .75 : 1) };
}
/* the hero's clock: it stops for the blow, then catches up so the next swing is still on time */
function blowClock(now) { const b = blow(now); if (!b || b.dt >= b.hold * 3) return now; return warHit.at + (b.dt < b.hold ? 0 : (b.dt - b.hold) * 1.5); }
/* new design: the killing blow drops it fast (flinch, tipping, halfway, landing), then it lies there until it fades */
const FALL_AT = [0, 35, 85, 140, 205], FALL_LIE = 800;
/* the flinch, all white, made once for each monster */
const monWhite = {};
function whiteOf(src, k) {
  if (monWhite[src] !== undefined) return monWhite[src]; monWhite[src] = '';
  LK.load(src).then(im => { const [w, h] = k.cell || [512, 512], c = LK.canvas(w, h), g = c.getContext('2d'); g.drawImage(im, 0, h, w, h, 0, 0, w, h); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); c.toBlob(b => { if (b) monWhite[src] = URL.createObjectURL(b); c.width = 0; }); }).catch(() => {});
  return '';
}
function monBlow(box, b, dead, back, toss = 0, fly = 0, now = 0, fell = 0) {   // fly: a ghost hovers this high, drifting gently up and down, and sinks when it's beaten   // back: how far a long attack stays away, so it stops at you
  const slide = box.closest('.mslide'), tip = box.closest('.mtip'); if (!slide) return;
  let x = 0, r = 0; if (b && dead) { if (b.dt > b.hold) x = (b.push * .042 + toss) * (1 - Math.exp(-(b.dt - b.hold) / 90)); if (fell) x = Math.min(x, Math.max(0, VB.x + VB.w - 4 - fell)); /* but not out of the picture */ }   // killed: thrown back, and it stays there
  else if (b && b.dt > b.hold) { const t = (b.dt - b.hold) / 1000, d = b.push / 9.68 * Math.exp(-7.5 * t) * Math.sin(9.68 * t); x = d * .42; r = Math.max(0, d / 380 * 57.3) * 1.3; }
  x += back; let y = 0; if (fly) y = -Math.max(0, dead ? fly * (1 - Math.max(0, now - downAt - (b ? b.hold : 0)) / 200) : fly + (S.set.low || mqStill.matches ? 0 : 2.6 * Math.sin(now / 620)));
  const k = Math.abs(x) + Math.abs(y) < .05 ? '' : x.toFixed(2) + ' ' + y.toFixed(1) + ' ' + r.toFixed(2); if (slide.dataset.k === k) return; slide.dataset.k = k;
  if (!k) { slide.removeAttribute('transform'); tip.removeAttribute('transform'); return; }
  slide.setAttribute('transform', `translate(${x.toFixed(2)} 0)`); tip.setAttribute('transform', `${y ? `translate(0 ${y.toFixed(1)}) ` : ''}rotate(${r.toFixed(2)} ${tip.dataset.x} 204)`);
}
function monFrame(now) {
  const box = document.querySelector('#tree .mon'); if (!box) return;
  const fighting = S.on && S.act.skill === vs && action().id === box.dataset.id, b = fighting ? blow(now) : null;
  const L = shown()?.look || {}, [cw, ch] = L.cell || [512, 512];
  let sheet = 'attack', i = 0, gone = false;
  if (fighting && downAt) { const k = Math.max(0, Math.floor((now - downAt - (b ? b.hold : 0)) / MF())); sheet = 'death'; i = Math.min(4, k); gone = k >= 7; if (isUi3()) { const t = (now - downAt - (b ? b.hold : 0)) * devK(); i = Math.max(0, FALL_AT.filter(v => t >= v).length - 1); gone = t >= FALL_LIE; } }
  else if (fighting && mAnim) { const k = Math.floor((now - mAnim) / MF()); if (k > 4) mAnim = 0; else i = Math.max(0, k); }
  if (b && !downAt && b.dt < (b.crit ? 420 : 280) && (!mAnim || now > mAnim + ((action().look.hitFrame ?? 2) + 1) * MF())) { sheet = 'death'; i = 0; }   // hurt (its own attack isn't stopped)
  const lit = b && b.dt < Math.max(70, b.hold) && sheet === 'death' && i === 0;
  if (isUi3() && fighting) { const im = box.querySelector('image'), src = im.dataset.s === 'both' && im.getAttribute('href'), w = src && blowOn() && whiteOf(src, L); if (w && !box.querySelector('.mwh')) { const e = document.createElementNS('http://www.w3.org/2000/svg', 'image'); for (const [k, v] of [['class', 'mwh'], ['width', cw], ['height', ch], ['href', w], ['opacity', 0]]) e.setAttribute(k, v); box.append(e); } const e = box.querySelector('.mwh'), o = lit ? '.7' : '0'; if (e && e.getAttribute('opacity') !== o) e.setAttribute('opacity', o); }
  if (L.idle && sheet === 'attack' && i === 0 && !mAnim && !S.set.low && !mqStill.matches) { let t = now % L.idle.reduce((a, v) => a + v, 0); while (t >= L.idle[i]) t -= L.idle[i++]; sheet = 'idle'; }   // breathing
  if (isUi3()) monBlow(box, b, fighting && downAt, sheet === 'attack' && L.back?.[i] || 0, L.toss, L.float, now, L.fell);
  const key = sheet + i + gone;
  if (box.dataset.k === key) return; box.dataset.k = key;
  box.querySelectorAll('image:not(.mwh)').forEach(im => { const both = im.dataset.s === 'both'; im.style.display = both || im.dataset.s === sheet ? '' : 'none'; im.setAttribute('x', -cw * i); if (both) im.setAttribute('y', -ch * (sheet === 'death' ? 1 : sheet === 'idle' ? 2 : 0)); });
  box.classList.toggle('gone', gone);
}

/* Combat: the top banner's bar is the enemy's health. It empties as you hit, and says when it died */
let foeKey = '';
function foeBar() {
  const a = action(), hp = downAt ? 0 : foe == null ? foeStart(a) : Math.max(0, Math.ceil(foe));
  const key = a.id + ':' + hp + ':' + !!downAt; if (key === foeKey) return; foeKey = key;
  setFill(hp / a.hp);
  $('now').classList.add('foehp'); $('now').classList.toggle('dead', !!downAt);
  if (downAt) nowName(`The ${a.name} died!`, 'Defeated!');
  else $('nowTxt').innerHTML = `<span class="fgt"><span>${isUi3() ? '<span class="vb">' + SKILL[S.act.skill].verb + ' </span>' : SKILL[S.act.skill].verb + ' '}${a.name}</span><span style="min-width:${String(a.hp).length * 2 + 3}ch">&nbsp;· ${hp} / ${a.hp} HP</span></span>`;   // the closed bar hides the health number when it doesn't fit (the bar shows it)
  if (isUi3()) nowFit(a.id + a.name + !!downAt);
}
function frame(now) {
  if (bgLoad) { bgOpen(); if (bgLoad) { requestAnimationFrame(frame); return; } }   // loaded in the background: nothing moves until it's on screen
  const wall = Date.now();
  if (liveAt && wall - liveAt > 15000 && !document.hidden) { const left = S.hiddenAt || liveAt; S.hiddenAt = 0; resumeAway(left, 'woke from sleep'); requestAnimationFrame(frame); return; }   // the device was asleep (a closed lid) without the page being hidden
  liveAt = wall;
  const gap = lastNow ? (now - lastNow) / 1000 : 0; lastNow = now;
  if (S.act.action === 'ebony' && !castleOpen()) castleShut();
  if (S.on && isCombat(S.act.skill)) {
    if (gap > 3) { bulkFight(gap); restart(); }   // the tab was hidden: work out the fight in one go
    else {
      const T = swingT() * 1000, w = watching();
      if (downAt) { if (now - downAt >= RESPAWN * 1000 / devK()) { const moved = action().dun && dunSettle(); restart(); if (moved) dunMoved(); rSegs(); } }   // waiting for the monster to come back
      else {
        const n = Math.floor((now - start) / T - IMPACT) + 1;
        if (n > done) { const k = Math.min(3, n - done); done = n; for (let i = 0; i < k && S.on && !downAt; i++) impact(); }
        if (!downAt) {
          const hf = action().look.hitFrame ?? 2; if (!mAnim && now >= mNext - hf * MF()) mAnim = mNext - hf * MF();   // start its attack so its lunge frame lands on the hit
          while (S.on && now >= mNext) { mNext += monSpdMs(); struck(action(), w); }
        }
      }
      foeBar();
    }
  } else if (S.on) {
    const T = swingT() * 1000; if (swingWas && swingWas !== T && swingFrom === start) start = now - (now - start) * T / swingWas;   // faster or slower from here on (an event started or ended): the swings already done stay as they were
    swingWas = T; swingFrom = start; const n = Math.floor((now - start) / T - IMPACT) + 1;
    if (n > done) { const k = n - done; done = n; k > 3 ? bulk(k) : Array.from({ length: k }).forEach(impact); }
    const e = (now - start) / T, f = e < IMPACT ? 0 : (e - IMPACT) % 1;
    setFill(Math.min(1, (hits + f) / swingsFor(action())));
  }
  perfFrame(now);
  heal(Math.min(gap, 1));
  if (typeof blessTick === 'function') blessTick(Math.min(gap, 1));   // 0.1.86: blessings use Favor (real time)
  heroFrame(now);
  monFrame(now); markFrame(now);
  if (S.set.low) setTimeout(() => requestAnimationFrame(frame), 250); else requestAnimationFrame(frame);
}

/* Progress while the game was closed, up to 8 hours */
function dur(s) { const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d}d\u00a0${h}h` : h ? `${h}h\u00a0${m}m` : m ? `${m}m` : `${Math.floor(s)}s`; }
let upkPending = 0;   // upkeep paid for the away time, until the Welcome back report shows it
/* 0.1.69: the time away is worked out with the clock standing still at the moment you came back, and with dice
   that are set by when you left and came back (seeded). So the server, given the same starting save and the same two
   times, works out exactly the same result, and can check it. What it started from and what came out are kept
   (awayReceipt) and sent with your next save to your account. opts.to: the server's replay sets the moment itself */
let awayReceipt = null;
function seededDice(a, b) {
  let h = 2166136261 >>> 0;
  for (const c of `${a}:${b}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function offline(opts = {}) {
  const to = opts.to ?? Date.now(), seen = S.seen, run = !!seen && to - seen >= 15000;
  if (!run) return offlineCore();
  const start = opts.replay || DEVSNAP ? null : JSON.stringify(S), rnd = Math.random, frozen = CLOCK.freeze;
  CLOCK.freeze = to; Math.random = seededDice(seen, to);
  try { offlineCore(); } finally { Math.random = rnd; CLOCK.freeze = frozen; }
  if (start && rep) {   // 0.1.101c: what you really came back with: things made and then used up along the way (bars into armor) don't count as loot
    const inv0 = JSON.parse(start).inv || {}; rep.net ||= {};
    for (const id of new Set([...Object.keys(inv0), ...Object.keys(S.inv)])) { const n = (S.inv[id] || 0) - (inv0[id] || 0); if (n) rep.net[id] = (rep.net[id] || 0) + n; }
    rAway();
  }
  if (start) awayReceipt = { start, to, end: JSON.stringify(S) };
  if (typeof dqTick === 'function') setTimeout(() => { dqEnsure(); dqTick(); save(); }, 0);   // 0.1.81: daily quests finished while away are counted now (after the receipt)
}
function offlineCore() {
  if (typeof finishBuilds === 'function') finishBuilds(false, true);   // Homestead builds that finished while you were away (saved after the catch-up)
  if (S.seen && typeof payUpkeep === 'function') { const sec = Math.min(Date.now() - S.seen, awayHours() * 3600e3) / 1000; if (sec > 60) { const paid = payUpkeep(sec); if (paid) { upkPending += paid; setTimeout(() => { if (upkPending) { toast(`Homestead upkeep while you were away: ${fmt(upkPending)} coins`); upkPending = 0; } }, 1500); } } }   // shown in Welcome back when there is one
  if (!S.seen || !S.on) return;
  afkGrant = true; try { offlineRun(); } finally { afkGrant = false; if (typeof evAway !== 'undefined') evAway = null; }   // everything earned while away is kept, even past your Inventory space
}
let awayRaw = 0;   // how long you were really gone (the work stops at the away limit)
function offlineRun() {
  awayRaw = (Date.now() - S.seen) / 1000;
  const away = Math.min(Date.now() - S.seen, (typeof awayHours === 'function' ? awayHours() : 8) * 3600e3) / 1000;   // the Home raises the cap
  if (away < 15) return;
  if (typeof evAway !== 'undefined') evAway = { from: Date.now() - away * 1000, to: Date.now() };   // 0.1.102: events count for the part of it they were on
  /* 0.1.86: blessings run while away if there's Favor for all of it; if not, they end now and the Favor stays */
  if (typeof blessCost === 'function' && blessCost() > 0) { const c = blessCost() * away; if ((S.inv.favor || 0) >= c) S.inv.favor -= c; else S.bless.on = []; }
  /* 0.1.57: the away time is worked through task by task. A task with a goal (from the Task queue) stops when it's met
     and the next queued one starts; crafting that runs out of materials moves on too */
  let left = away, n = 0, died = false; restSecs = 0;
  while (left > 1 && S.on && n++ < 400) {   // daily quests can take many short steps (0.1.99e)
    const g = typeof tqGoal === 'function' ? tqGoal() : null;
    const r = isCombat(S.act.skill) ? offlineFight(left, g, away) : offlineSeg(left, g, away);
    left -= Math.max(1, r.used) + restSecs; restSecs = 0; died = r.died;
    if (died && g?.dq && dqKo(true)) { died = false; continue; }   // daily quests: on to the next one
    if (died) { if (typeof assistFallback === 'function' && assistFallback(true, `Knocked out by the ${action().name}.`)) { died = false; continue; } break; }   // the AFK Assistant gathers for the rest of the time
    if (g && tqDone(g)) { if (!tqFinish(true) && !tqBack(true) && !(typeof assistFallback === 'function' && assistFallback(true, 'Your Task queue finished.', true))) { S.on = false; break; } continue; }
    if (!S.on) {
      if (r.out && restockFor(action(), true)) { S.on = true; continue; }   // Auto-Restock bought more bait
      if (r.out && g && (tqFinish(true) || tqBack(true))) continue;   // out of materials: next in the queue, if any
      if (r.out && typeof assistFallback === 'function' && assistFallback(true, action().hp ? `Ran out of ${ammoKind()}s.` : onceWhy(action()) === 'have' ? `Finished your ${action().name}.` : `Ran out of materials for ${action().name}.`)) continue;
      break;
    }
    if (!r.used || (!g && !r.more)) break;   // no goal: this task had all the time
  }
  S.stats.away += away;
  if (awayNotes.length || Object.keys(awayBuys).length) { if (rep) takeAwayNotes(rep); else { const t = takeAwayNotes({}); setTimeout(() => toast([...t.notes, ...buyLines(t.buys)].join(' · ')), 1500); } }
}
/* xp still needed for a level goal, and about how much one success gives */
const goalXp = g => Math.max(0, xpTo(g.target) - (S.skills[g.sk]?.xp || 0));
const xpEach = (a, sk) => Math.max(1, a.xp * xpGapK(a, sk) * (1 + (mods(sk).xp || 0)));
function offlineSeg(left, g, away) {
  const a = action(), swing = swingsFor(a) * swingT(), p = successFor(a);
  let tries = Math.floor(left / swing); const room = tries; if (a.inputs) tries = Math.min(tries, canMake(a));
  const need = !g ? Infinity : g.mode === 'lvl' ? Math.ceil(goalXp(g) / xpEach(a, g.sk)) : tqLeft(g);
  if (need < Infinity) tries = Math.min(tries, Math.max(1, Math.ceil(need / Math.max(p, .01))));
  let times = rolls(tries, p); if (times > need) times = need;
  spend(a, tries - times);
  if (!tries) { const out = !!a.inputs && canMake(a) < 1; if (out) S.on = false; return { used: out ? 0 : left, out }; }
  if (typeof xpBoostAvg === 'function') xpBoostOverride = xpBoostAvg(Date.now() - away * 1000, Date.now());   // double XP only for the part of the time it was on
  const r = times ? grant(a, times) : null;
  if (typeof xpBoostAvg === 'function') xpBoostOverride = null;
  const out = !!a.inputs && canMake(a) < 1; if (out) S.on = false;   // used up the materials while away
  const used = tries * swing;
  report({ sec: used, a, done: times, failed: tries - times, r, out: out && onceWhy(a) !== 'have' && !canRestock(a) && !g?.max && !(typeof tqRunning === 'function' && S.tq?.length > 1), ranFor: used, closed: true, capped: awayRaw > away + 60 ? awayRaw : 0 });
  return { used, out, more: !out && !!a.inputs && tries < room && canMake(a) >= 1 };   // more: some materials were kept (0.1.114: these used to be left lying there for the rest of the time away)
}

function offlineFight(left, g, away) {
  const a = action(); let sec = left;
  if (g && a.dun) sec = g.mode === 'lvl' ? Math.min(left, (goalXp(g) / Math.max(1, dunRun().x * (1 + (mods(g.sk).xp || 0))) + .2) * dunRun().t) : left;
  else if (g) { const need = g.mode === 'lvl' ? Math.ceil(goalXp(g) / xpEach(a, g.sk)) : tqLeft(g); sec = Math.min(left, Math.max(1, need) * killTime(a)); }
  wearOverride = wearSim(sec);   // the weapon wears (and is sharpened) over the stretch: fight at its average sharpness
  if (typeof xpBoostAvg === 'function') xpBoostOverride = xpBoostAvg(Date.now() - away * 1000, Date.now());
  const { f, r } = fightRun(a, sec, a.dun && g && g.mode !== 'lvl' ? Math.max(1, tqLeft(g)) : Infinity);
  if (typeof xpBoostAvg === 'function') xpBoostOverride = null;
  wearOverride = null; if ((a.dun || f.out) && !f.died) sec = f.t;
  if (f.died) { tally('kos'); S.on = false; S.hp = Math.min(hpMax(), hpMax() * REGEN_REST * (left - f.t)); }   // rested after being knocked out
  if (f.out) S.on = false;   // no ammo left
  if (!f.kills && !f.died && !f.out) return { used: sec };
  report({ sec: f.died ? f.t : sec, a, done: f.kills, r, died: f.died, tDie: f.t, ate: f.ate, shots: f.shots, out: f.out && !(typeof tqRunning === 'function' && S.tq?.length > 1), ranFor: sec, closed: true, capped: awayRaw > away + 60 ? awayRaw : 0 });
  return { used: f.died ? f.t : sec, died: f.died, out: f.out };
}

/* What raises the away limit, for the note when you were gone longer than it */
function capTip() {
  if (typeof homeOn !== 'function' || !homeOn()) return 'Later, your Homestead can raise this.';
  return levelOf('home') < H_MAX ? 'Upgrade your Home on the Homestead to raise it: every level adds 6 minutes.' : 'Check in before then to keep earning.';
}
/* ---------- Welcome back report ----------
   Shown in the middle of the screen after the game was closed or the tab was in the background
   for a while. Several catch-ups in a row (before Collect is tapped) add up into one report. */
let rep = null;
function report(o) {
  if (o.sec > 0) addSecs(S.act.skill, o.sec);
  if (o.a?.fail && o.failed > 0) S.stats.burnt = (S.stats.burnt || 0) + o.failed;   // food burnt while away or catching up
  if (o.a?.steal && o.failed > 0) S.stats.caught = (S.stats.caught || 0) + o.failed;
  const loot = o.r ? [{ id: o.r.drop || o.a.drop, n: o.r.n }, ...o.r.extra] : [];
  if (!o.closed && o.sec < 10 && !rep) return;   // a few seconds: the loot just lands in the bag
  const sk = SKILL[S.act.skill];
  if (!rep || rep.a.id !== o.a.id) {
    const chain = rep && o.closed && rep.closed ? [...(rep.chain || []), { a: rep.a, sk: rep.sk, done: rep.done, xp: rep.xp, up: rep.up, from: rep.from }] : null;   // the Task queue moved on while you were away
    const base = rep && chain ? { sec: rep.sec, capped: rep.capped, plat: rep.plat } : {};
    rep = { a: o.a, sk, sec: 0, done: 0, failed: 0, xp: 0, loot: chain ? rep.loot : {}, from: lvl(sk.id).L, up: 0, ...base };
    if (chain) rep.chain = chain;
  }
  if (o.closed) rep.closed = true; else rep.live = true;   // live: some of it was caught up without starting again, so there's no before and after to compare
  rep.sec += o.sec; rep.done += o.done || 0; rep.failed += o.failed || 0;
  if (upkPending) { rep.upk = (rep.upk || 0) + upkPending; upkPending = 0; }
  if (awayNotes.length || Object.keys(awayBuys).length) takeAwayNotes(rep);
  if (o.r?.plat) rep.plat = (rep.plat || 0) + o.r.plat;
  if (o.r) { rep.xp += o.r.x; rep.from = Math.min(rep.from, o.r.from); if (o.r.up) rep.up = o.r.up; }
  loot.forEach(e => rep.loot[e.id] = (rep.loot[e.id] || 0) + e.n);
  if (o.died) { rep.died = true; rep.tDie = o.tDie; }
  if (o.out) { rep.out = true; rep.ranFor = (rep.sec - o.sec) + (o.ranFor || o.sec); }
  if (o.capped) rep.capped = Math.max(rep.capped || 0, o.capped);
  for (const id in o.shots || {}) if (o.shots[id]) rep.shots = { ...rep.shots, [id]: (rep.shots?.[id] || 0) + o.shots[id] };
  for (const id in o.ate || {}) rep.ate = { ...rep.ate, [id]: (rep.ate?.[id] || 0) + o.ate[id] };
  rAway();
}
const heartIc = c => `<svg viewBox="0 0 24 24" width="26" height="26" fill="${c}"><path d="M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z"/></svg>`;
/* The same thing done more than once (topping up materials) shows as one line */
function chainSum(l) {
  const by = {}; for (const c of l) { const x = by[c.a.id]; if (!x) by[c.a.id] = { ...c }; else { x.done += c.done; x.xp += c.xp; if (c.up) { x.from = x.up ? x.from : c.from; x.up = c.up; } } }
  return Object.values(by);
}
let awAll = false;   // all the loot shown, or the best of it
const AW_LOOT = 9, AW_SHORT = 120; let awQuiet = 0;
/* 0.1.101c: made for long Task queues: the totals first, one row for each skill, the most valuable loot, and every task folded away
   underneath. Only the middle scrolls, so Collect is always on screen */
function rAway() {
  const R = rep, a = R.a, sk = R.sk, fight = !!a.hp, recipe = !!a.inputs, many = !!R.chain;
  const what = a.dun ? 'fighting through the Ebony Castle' : a.doing ? a.doing[0].toLowerCase() + a.doing.slice(1) : fight ? `fighting the ${a.name}` : recipe && !a.tool ? `making ${a.name.toLowerCase()}s` : `${sk.verb.toLowerCase()} ${a.name.toLowerCase()}s`;
  /* Each skill once, however many tasks it had */
  const all = [...(R.chain || []), { a, sk, done: R.done, xp: R.xp, up: R.up, from: R.from }], by = {};
  for (const c of all) { const x = by[c.sk.id] ||= { sk: c.sk, xp: 0, from: 0, up: 0 }; x.xp += c.xp || 0; if (c.up) { x.from = x.up ? Math.min(x.from, c.from) : c.from; x.up = Math.max(x.up, c.up); } }
  const skills = Object.values(by).filter(x => x.xp > 0).sort((x, y) => (y.up > 0) - (x.up > 0) || y.xp - x.xp), xp = skills.reduce((t, x) => t + x.xp, 0), ups = skills.reduce((t, x) => t + (x.up ? x.up - x.from : 0), 0);
  /* One thing the whole time: where you are now, and how far this trip took you */
  const l = lvl(sk.id), pctNow = l.max ? 100 : l.into / l.next * 100;
  const lvCard = `<div class="awlv${R.up ? ' up' : ''}">${skillIcon(sk)}<div><span class="awlvt"><b>${sk.name} ${R.up ? `Lv ${R.from} → ${R.up}` : `Lv ${l.L}`}</b>${R.up ? '<em>Level up!</em>' : ''}<span class="awxp">+${fmt(R.xp)} XP</span></span>
    <span class="nbar"><i style="width:${pctNow}%"></i></span><small>${l.max ? 'Max level' : `${fmt(l.into)} / ${fmt(l.next)} XP to Lv ${l.L + 1}`}</small></div></div>`;
  /* Loot: what you came back with, the most valuable first */
  const price = id => ITEMS[id].coin ? 1 : sellValue(id), net = !R.live && R.net;
  const got = Object.entries(R.loot).filter(([id]) => ITEMS[id]).map(([id, n]) => [id, net && !ITEMS[id].coin ? Math.min(n, net[id] || 0) : n]).filter(([, n]) => n > 0)
    .sort((x, y) => (ITEMS[y[0]].slot && ITEMS[y[0]].rarity === 'legendary') - (ITEMS[x[0]].slot && ITEMS[x[0]].rarity === 'legendary') || y[1] * price(y[0]) - x[1] * price(x[0]) || y[1] - x[1]);
  const worth = got.reduce((t, [id, n]) => t + n * price(id), 0);
  const show = awAll || got.length <= AW_LOOT + 1 ? got : got.slice(0, AW_LOOT);
  const tile = (id, n) => `<span class="awt" title="${plural(id, n)}">${itemIcon(id)}<b>+${fmt(n)}</b></span>`;
  const ate = Object.entries(R.ate || {}).filter(([, n]) => n > 0), ateN = ate.reduce((t, [, n]) => t + n, 0);
  /* Small notes underneath, one line each */
  const notes = [
    fight && !R.died && ['❤️', `${Math.ceil(S.hp)} / ${hpMax()} health left`],
    ateN && ['🍖', `Ate ${ate.length === 1 ? `${fmt(ateN)} ${plural(ate[0][0], ateN)}` : `${fmt(ateN)} pieces of food`}`],
    R.shots && ['🏹', `Used ${andList(Object.entries(R.shots).map(([id, n]) => `${fmt(n)} ${plural(id, n)}`))}`],
    R.upk && ['🏠', `${fmt(R.upk)} coins paid in Homestead upkeep`],
    ...[...new Set(R.notes || [])].map(t => ['•', t]), ...buyLines(R.buys).map(t => ['🛒', t]),
    typeof levelOf === 'function' && levelOf('home') > 0 && R.sec > 8 * 3600 && !R.capped && ['⏳', `Your ${B('home').stages[stageOf('home') - 1].name} (Level ${levelOf('home')}) lets you work up to ${hrs(awayHours())}`],
  ].filter(Boolean);
  const bad = [
    fight && R.died && `<div class="awbad">${heartIc('#8a7f76')}<span><b>Knocked out</b> after ${dur(R.tDie)}. ${a.dun ? 'Bring more food, then start again from room 1.' : 'Rest, then try an easier monster or better gear.'}</span></div>`,
    R.out && fight && `<div class="awbad"><span class="ic">${itemIcon(`fl_${ammoKind()}_bronze`)}</span><span><b>Ran out of ${ammoKind()}s</b>${R.ranFor ? ` after ${dur(R.ranFor)}` : ''}. Make more in Fletching to keep fighting.</span></div>`,
    R.out && !fight && `<div class="awbad"><span class="ic">${itemIcon(Object.keys(a.inputs || {})[0] || a.drop)}</span><span><b>Ran out of ${Object.keys(a.inputs || {}).filter(id => (S.inv[id] || 0) < a.inputs[id]).map(id => ITEMS[id].name.toLowerCase()).join(' and ') || 'materials'}</b>${R.ranFor ? ` after ${dur(R.ranFor)}` : ''}. Get more to keep going.</span></div>`,
    bagUsed() >= bagCap() && `<div class="awbad"><span class="ic">${BAG_IC}</span><span><b>Inventory ${bagUsed() > bagCap() ? `over by ${bagUsed() - bagCap()}` : 'full'}</b> (${bagUsed()} / ${bagCap()}). You kept everything, but new kinds of items can't be picked up until you sell some or buy more space.</span></div>`,
  ].filter(Boolean).join('');
  const tasks = many ? chainSum(all.filter(c => c.done > 0)) : [], open = !!document.querySelector('#away .awtasks[open]');
  $('away').innerHTML = `<p class="awaysub">Away for <b>${dur(R.sec)}</b>${many ? '' : ` · your character kept ${what}`}</p>
    ${bad}
    ${many ? `<div class="awsum"><div><b>+${fmt(xp)}</b><small>XP</small></div><div${ups ? ' class="up"' : ''}><b>${ups ? '+' + ups : '0'}</b><small>${ups === 1 ? 'Level' : 'Levels'}</small></div><div><b>${fmt(worth)}</b><small>Loot value</small></div></div>
    <div class="awsk"><div class="awhd"><span></span><b>Skill</b><span class="awlvn">Level</span><span class="awxp">XP</span></div>${skills.map(x => `<div${x.up ? ' class="up"' : ''}>${skillIcon(x.sk)}<b>${x.sk.name}</b><span class="awlvn">${x.up ? `${x.from} → ${x.up}` : lvl(x.sk.id).L}</span><span class="awxp">+${fmt(x.xp)}</span></div>`).join('')}</div>` : lvCard}
    ${got.length || R.plat ? `${many ? '<h3 class="awh">Loot</h3>' : ''}<div class="awloot">${R.plat ? `<span class="awt plat" title="Platinum">${PLAT}<b>+${fmt(R.plat)}</b></span>` : ''}${show.map(([id, n]) => tile(id, n)).join('')}${show.length < got.length ? `<button class="awt more" data-awmore="1" aria-label="Show ${got.length - show.length} more items">+${got.length - show.length}<small>more</small></button>` : ''}</div>` : ''}
    ${!many && worth ? `<p class="awworth">${COIN}Worth ${fmt(worth)} coins</p>` : ''}
    ${tasks.length ? `<details class="awtasks"${open ? ' open' : ''}><summary><b>Tasks finished</b><small>${tasks.length}</small></summary><div>${tasks.map(c => `<span>${skillIcon(c.sk)}<i>${c.a.title || c.a.name}</i><small>×${fmt(c.done)}</small></span>`).join('')}</div></details>` : ''}
    ${notes.length ? `<ul class="awnotes">${notes.map(([i, t]) => `<li><span>${i}</span><span>${t}</span></li>`).join('')}</ul>` : ''}
    ${typeof yuleReady === 'function' && yuleReady() ? `<div class="awyule"><span>🎄</span><span><b>Your daily ${YULE.hours} hours of Double XP are ready to use</b></span><button class="btn ghost awyb" data-awevent="1">Go to event</button></div>` : ''}
    ${R.capped ? `<div class="awcap"><span>⏳</span><span>You were gone <b>${dur(R.capped)}</b>, but your character only works <b>${typeof awayHours === 'function' ? hrs(awayHours()) : '8h'}</b> while you're away. ${capTip()}</span></div>` : ''}
    ${many && S.on ? `<p class="awnow">Now: ${a.doing || `${sk.verb} ${a.title || a.name}`}</p>` : ''}`;
  /* 0.1.104d: a moment away (switching apps, signing in) isn't worth a window: just say what it brought */
  if (R.sec < AW_SHORT && !R.died && !R.out && $('modal').hidden) { clearTimeout(awQuiet); awQuiet = setTimeout(() => { if (rep !== R || !$('modal').hidden) return; rep = null; if (xp > 0) toast(`Welcome back! +${fmt(xp)} XP while you were away`); save(); }, 500); return; }
  clearTimeout(awQuiet);
  $('modal').hidden = false;
  if (S.set.full) setFull(false);   // coming back always starts in the normal view
}
document.addEventListener('click', e => { if (e.target.closest('[data-awmore]')) { awAll = true; if (rep) rAway(); } });

/* Leaving the game open in the background: remember when, by the real clock. Phones pause the
   game's own timer while they sleep, so coming back works out the time away the same way as reopening
   the game, from that real time, instead of counting only the minutes the phone was awake */
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { S.hiddenAt = Date.now(); save(); awayLog('Left the game (hidden)'); return; }
  const left = S.hiddenAt; S.hiddenAt = 0;
  if (left) resumeAway(left, 'back from the background');
});
/* Coming back after 15 seconds or more (from the background or from sleep). If you're signed in, first ask the account
   whether another device saved since: if so, carry on from that progress instead of this device's older copy */
let resuming = false;   // one catch-up at a time (a phone can report coming back two ways at once)
function resumeAway(left, how = '') {
  liveAt = Date.now(); S.hiddenAt = 0;
  if (resuming) return;
  if (Date.now() - left < 15000) return save();
  resuming = true; awayFrom = left; restart(); lastNow = 0;   // the time away is worked out below, not by the animation catching up
  const mins = dur((Date.now() - left) / 1000);
  /* Everything up to this moment is about to be counted. If the game was hidden again meanwhile, that time is part of it, so it mustn't count a second time */
  const settle = () => { resuming = false; awayFrom = 0; if (S.hiddenAt) S.hiddenAt = document.hidden ? Date.now() : 0; };
  const here = why => { settle(); rkBase(); if (S.on) { S.seen = left; const x0 = totalXp(); offline(); restart(); lastNow = 0; rScene(); rAll(); awayLog(`Came back after ${mins} (${how}) · ${why} · counted +${fmt(totalXp() - x0)} XP`); } else awayLog(`Came back after ${mins} (${how}) · ${why} · nothing counted: no activity was running`); liveAt = Date.now(); save(); };
  if (typeof cloudNewer === 'function' && CLOUD.user) {
    /* At most 3 seconds: an iPhone waking the app can leave the account check hanging, and then the time away counts here as usual */
    let settled = false; CLOUD.hold = true;
    const done = (took, why) => { if (settled) return; settled = true; CLOUD.hold = false; if (!took) here(why); else { settle(); liveAt = Date.now(); awayLog(`Came back after ${mins} (${how}) · another device saved since: loaded that progress`); } };
    setTimeout(() => done(false, 'account check timed out'), 3000);
    cloudNewer().then(t => done(t, 'account check: nothing newer'), e => done(false, 'account check failed'));
  } else here(CLOUD?.user ? 'signed in' : 'not signed in');
}
setInterval(save, 5000);
setInterval(() => { if (!document.hidden) { S.stats.played++; if (S.on) addSecs(S.act.skill, 1); } }, 1000);
setInterval(rTime, 60000);

/* If an update raised the level of what you were doing, switch to the best one you can still do */
/* Locked (coming soon) combat styles: fall back to Strength */
if (SKILL[S.style]?.soon) S.style = 'strength';
if (SKILL[S.act.skill]?.soon) S.act.skill = 'strength';
S.last = { [S.act.skill]: S.act.action, ...S.last };   // older saves: remember the current one
if (action().lvl > lvl().L) { const ok = skill().actions.filter(x => x.lvl <= lvl().L); if (ok.length) S.act.action = ok[ok.length - 1].id; }
if (typeof S.hp !== 'number' || S.hp > hpMax()) S.hp = hpMax();   // your health in combat
applyLook(); preloadArt(S.act.skill);
devPill();
sceneRO.observe($('scene'));
S.hiddenAt = 0;
rkBase();   // a new week or month starts from before the catch-up, so time away counts toward it
const openGame = () => { const g = S.seen ? Date.now() - S.seen : 0, x0 = totalXp(); offline(); booted = true; save(); if (g > 15000) awayLog(`Opened the game after ${dur(g / 1000)} · counted +${fmt(totalXp() - x0)} XP${S.on ? '' : ' (no activity running)'}`); };
/* 0.1.105a: phones and tablets sometimes load the game by themselves, with nobody looking. That isn't opening it: nothing is counted, saved
   over or asked from your account until it's really on screen (until then booted stays false, so saves keep the time you left) */
let bgLoad = document.hidden === true && !!S.seen, bgWait = [];
const whenOpened = () => bgLoad ? new Promise(r => bgWait.push(r)) : Promise.resolve();
function bgOpen() {
  if (!bgLoad || document.hidden) return;
  bgLoad = false; rkBase(); openGame(); checkAch(true); restart(); lastNow = 0; liveAt = Date.now(); rScene(); rAll(); bgWait.splice(0).forEach(r => r());
}
if (bgLoad) { awayLog('Your device loaded the game in the background · nothing counted until you open it'); ['visibilitychange', 'pageshow', 'focus'].forEach(ev => (ev === 'visibilitychange' ? document : window).addEventListener(ev, bgOpen)); const t = setInterval(() => { bgOpen(); if (!bgLoad) clearInterval(t); }, 1000); }
else openGame();
/* (above) first, so nothing saves over the time you were away; then saved straight away, so a visit of a few seconds still counts */
addEventListener('pagehide', () => { if (booted && !document.hidden) save(); });   // iOS can close the app without saying it was hidden
if (S.set.full) setFull(true);
/* Patch notes once after an update (not for brand-new players) */
const curVer = GAME_VERSION.split(' ').pop();
/* They open by themselves after an update, and stay in the Inbox (js/inbox.js) for later. lastVer only moves on once they're read, so they come back if they were never seen */
try { if (localStorage.getItem('gw_notes') === curVer) S.lastVer = curVer; } catch (e) {}   // read on this device already
if (S.lastVer !== curVer) { const returning = S.stats.played > 0 || S.skills.logging.xp > 0; if (!returning) { S.lastVer = curVer; save(); } else if ($('modal').hidden) openNotes(true); else $('ok').addEventListener('click', () => openNotes(true), { once: true }); }
{ const had0 = new Set(Object.keys(S.ach || {}));
  checkAch(true);   // quietly mark anything already earned; the Quests tab shows a dot
  if (!S.mig?.ach160) {   // 0.1.60 added many achievements: one pop-up for the ones you'd already done
    S.mig = { ...S.mig, ach160: 1 };
    const got = ACHIEVEMENTS.filter(a => S.ach[a.id] && !had0.has(a.id));
    if (got.length) setTimeout(() => bigPop('New achievements', `${got.length} already earned`, `+${fmt(got.reduce((t, a) => t + a.pts, 0))} achievement points · ${PLAT}+${fmt(got.reduce((t, a) => t + platOf(a), 0))} Platinum`, picIcon('art/story/ic-trophy.webp'), 'You\'d already done these ones. Claim them in the Journal.', 'achtab'), 3500);
  } }
restart();
rScene();
rAll();
setCompact(false);
requestAnimationFrame(frame);
/* Loading screen (after an update): fill the bar, say it's ready, then fade into the game */
(function () {
  const sp = $('splash'); if (!sp || sp.hidden) return;
  const wait = Math.max(0, 1300 - (Date.now() - (window.SPLASH_AT || Date.now())));
  setTimeout(() => { sp.classList.add('done'); $('spMsg').textContent = 'Ready!'; setTimeout(() => { sp.classList.add('out'); setTimeout(() => { sp.hidden = true; }, 600); }, 450); }, wait);
})();

/* Effects that replay whenever an element is shown again (like the hurt flash after switching
   screens) are taken off as soon as they finish */
['hero'].forEach(id => $(id).addEventListener('animationend', e => { if (e.animationName === 'hurt') $(id).classList.remove('hurt'); }));
$('phpTxt').parentElement.addEventListener('animationend', e => { if (e.animationName === 'hurtpill') e.currentTarget.classList.remove('hurt'); });

/* ---------- Perfect hits (0.1.65) ----------
   While you watch a skill, a ring closes in on the spot just before the action lands: on the last swing of a
   gather or craft, or on every attack in a fight. Tap or click the scene (or press Space) as it closes for a
   Perfect: more XP for that action, or more damage for that attack (PERF_X in js/state.js: 1.2x, up to 1.5x with the Shop's upgrades).
   Five or more in a row: 0.1x more.
   Tap too early and that swing can't be Perfect, so mashing doesn't work. Away time is never affected. */
const PERF_SHOW = 900, PERF_LATE = 220, PERF_EARLY0 = 450;   // ms: ring shows, then the tap window opens; late = until the frame lands it
let perf = { key: '', armed: false, locked: false, ghost: false, tapped: false }, perfEl = null, perfHinted = false;
/* 0.1.102e: about one swing in four has no ring (never two in a row, and not before your very first Perfect).
   Tapping where a ring would have been breaks the streak and spoils the next ring; doing it time after time spoils more and more of them.
   Leaving one alone clears that again */
const PERF_GHOST = 1 / 3; let perfBad = 0, perfSpoil = 0;
/* the very first one is a little easier to land */
const perfEarly = () => S.stats.perfect > 0 ? PERF_EARLY0 : 600;
function perfNew(key) {
  if (perf.key === key) return;
  const was = perf.ghost; if (was && !perf.tapped) { perfBad = 0; perfSpoil = 0; }
  const ghost = S.stats.perfect > 0 && !was && Math.random() < PERF_GHOST;
  perf = { key, armed: false, locked: !ghost && perfSpoil > 0, ghost, tapped: false }; if (perf.locked) perfSpoil--;
}
function perfOn() { return S.set.perfect !== false && S.set.scene !== false && S.on && watching() && !document.hidden; }
/* the next impact that can be Perfect: { t: when it lands, key } */
function perfTarget() {
  if (!perfOn()) return null;
  const a = action(); if (!a) return null;
  if (a.hp) { if (downAt) return null; }
  else if (hits !== swingsFor(a) - 1) return null;   // only the swing that finishes the action
  return { t: start + (done + IMPACT) * swingT() * 1000, key: start + ':' + done };
}
function perfSpot() {
  const a = action(), hit = actSpot(S.act.skill, a);
  if (hit) return hit;
  if (a.hp) { const m = monTop(a), t = a.look.top || MONSTER_TOP[a.look.monster] || 150; if (isUi3()) return { x: m.x, y: (t + (204 - t) * .48) / 2.4 + '%' };   /* new design: the middle of its body */ return { x: m.x, y: (parseFloat(m.y) + 18) + '%' }; }
  if (a.look?.anvil) return ANV_TOP();
  if (a.look?.pan || S.act.skill === 'cooking') return { x: 204, y: '71%' };
  if (SKILL[S.act.skill]?.hold) { const h = holdPt(); return { x: h.x, y: (h.y / 2.4) + '%' }; }
  if (a.steal) return { x: STEAL_AT.x + 6, y: '57%' };
  if (S.act.skill === 'fishing') return { x: 196, y: '75%' };
  if (S.act.skill === 'mining') return { x: 232, y: '60%' };
  return { x: 228, y: '51%' };
}
function perfFrame(now) {
  const t = perfTarget(); if (t) perfNew(t.key);
  const show = t && !perf.ghost && now >= t.t - PERF_SHOW && now <= t.t + PERF_LATE;
  if (!show) { if (perfEl) perfEl.hidden = true; return; }
  if (!perfEl) { perfEl = document.createElement('div'); perfEl.className = 'perfring'; perfEl.innerHTML = '<i class="pr-out"></i><i class="pr-in"></i>'; $('scene').append(perfEl); }
  const sp = perfSpot(); perfEl.style.left = px(sp.x); perfEl.style.top = py(sp.y); perfEl.hidden = false;
  const k = Math.max(0, Math.min(1, (t.t - now) / PERF_SHOW));   // 1 when it appears, 0 when it lands
  perfEl.style.setProperty('--k', k.toFixed(3));
  perfEl.classList.toggle('open', now >= t.t - perfEarly() && !perf.locked && !perf.armed);
  perfEl.classList.toggle('armed', perf.armed); perfEl.classList.toggle('locked', perf.locked);
  if (!perfHinted && !S.perfHint) { perfHinted = true; S.perfHint = 1; save(); if (!(S.set.guide !== false && curQuest()?.id === 'g1')) setTimeout(() => toast(`New: tap as the ring closes for a Perfect hit. +${perfPct()} XP, or +${perfPct()} damage in fights`), 400); }
}
function perfTap(e) {
  if (!e?.isTrusted) return;
  const t = perfTarget(); if (!t) return;
  const now = performance.now();
  if (now < t.t - PERF_SHOW) return;   // no ring yet: taps don't count either way
  perfNew(t.key);
  if (e.cancelable && e.type === 'keydown') e.preventDefault();
  if (perf.ghost) {
    if (perf.tapped) return; perf.tapped = true; S.perfStreak = 0;
    perfSpoil = 2 ** Math.min(6, perfBad++); const sp = perfSpot(); float('No ring!', 'miss mmiss', (parseFloat(sp.y) - 10) + '%', 0, px(sp.x)); return;
  }
  if (perf.locked || perf.armed) return;
  if (now >= t.t - perfEarly() && now <= t.t + PERF_LATE) perf.armed = true;
  else { perf.locked = true; const sp = perfSpot(); float('Too early', 'miss mmiss', (parseFloat(sp.y) - 10) + '%', 0, px(sp.x)); }
}
/* when the action lands: was it Perfect? (counts the streak; misses reset it) */
function perfTake(isAction) {
  if (!watching() || S.set.perfect === false || S.set.scene === false) return 1;
  const key = start + ':' + (done - 1);
  if (perf.key !== key) return 1;   // this impact never had a ring on screen
  if (perf.ghost) return 1;   // no ring this time: the streak carries on
  const ok = perf.armed; perf.armed = false; perf.locked = true;
  if (!ok) { S.perfStreak = 0; return 1; }
  S.perfStreak = (S.perfStreak || 0) + 1; S.stats.perfect = (S.stats.perfect || 0) + 1; S.stats.bestPerf = Math.max(S.stats.bestPerf || 0, S.perfStreak);
  const big = S.perfStreak >= 5, sp = perfSpot();
  float(big ? `Perfect ×${S.perfStreak}!` : 'Perfect!', 'perf', (parseFloat(sp.y) - 16) + '%', 0, px(sp.x));
  if (perfEl) { perfEl.classList.remove('pop'); perfEl.getBoundingClientRect(); perfEl.classList.add('pop'); }
  return PERF_X[perfUp()] + (big ? PERF_STREAK : 0);
}
$('scene').addEventListener('pointerdown', perfTap);
document.addEventListener('keydown', e => { if (e.code !== 'Space' || e.repeat || /INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement?.tagName || '') || !perfTarget()) return; perfTap(e); });
if (S.act?.action === 'ebony' && dunSettle()) rScene();   // closed right after a room was cleared: on to the next one
