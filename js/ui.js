/* =========================================================
   SCREENS
   Builds each screen from the game data and state, plus the
   small effects (wood chips, hits, floating numbers, toasts)
   and every tap handler.
   ========================================================= */

const $ = id => document.getElementById(id);
/* Numbers: 1,234 below 10k, then 12.3k, 123k, 1.2M */
/* The real screen height, kept in --appH. iPhones launched from the Home Screen can report a short 100dvh until you rotate,
   which leaves a gap under the menu; measuring the window ourselves (and again a moment after launch) avoids it */
if (!/iPhone|iPod|iPad/.test(navigator.userAgent) && !(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) && matchMedia('(pointer:coarse)').matches) document.documentElement.classList.add('pin');
function fitHeight() {
  /* Browsers can report a window shorter than what's on screen at launch (iPhone Home Screen apps, Firefox, folding phones),
     so take the tallest of the readings that describe the window itself (the keyboard only shrinks innerHeight, so it still fits) */
  const app = navigator.standalone || matchMedia('(display-mode: standalone)').matches, ios = /iPhone|iPod|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let h = Math.max(innerHeight, document.documentElement.clientHeight || 0);
  if (app && outerHeight > h && outerHeight - h < 200) h = outerHeight;   // a Home Screen app has no browser bars, so its outer height is the screen it fills
  if (app && ios) {   // and an iPhone can still report a shorter window: its screen size, when that's close enough to be the same screen
    const portrait = innerHeight >= innerWidth, full = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    if (full > h && full - h < 200) h = full;
  }
  fitHeight.read = { inner: innerHeight, client: document.documentElement.clientHeight, outer: outerHeight, vv: Math.round(visualViewport?.height || 0), screen: `${screen.width}x${screen.height}`, used: h };
  const pinned = document.documentElement.classList.contains('pin') && document.querySelector('.app');
  if (pinned) { const a = pinned.getBoundingClientRect().height; if (a > 200) h = Math.round(a); fitHeight.read.pinned = h; }   // pinned: the app's own height is the true one (for pop-up sizes)
  document.documentElement.style.setProperty('--appH', h + 'px');
  try { if (view === 'home') homeRefit(); } catch (e) {}   // the Homestead map sizes itself to the space left (not yet at startup)
}
fitHeight();
['resize', 'orientationchange', 'pageshow'].forEach(ev => addEventListener(ev, () => { fitHeight(); setTimeout(fitHeight, 300); }));
visualViewport?.addEventListener('resize', fitHeight);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(fitHeight, 100); });
[100, 500, 1500, 3000, 6000, 10000].forEach(t => setTimeout(fitHeight, t));
addEventListener('pointerdown', fitHeight, { once: true, passive: true });   // the first tap: by then the real size is usually known
function fmt(n) {
  n = Math.round(n); const a = Math.abs(n);
  if (a >= 1e6) return +(n / 1e6).toFixed(a < 1e7 ? 1 : 0) + 'M';
  if (a >= 1e4) return +(n / 1e3).toFixed(a < 1e5 ? 1 : 0) + 'k';
  return n.toLocaleString('en-US');   // 0.1.105b: always 1,690, never 1.690 (some phones write thousands with a dot, which looks like one and a bit)
}
/* Even shorter, for tight spots like Bag tiles: 2.3k from 1,000 */
const short = n => Math.abs(n) >= 1000 && Math.abs(n) < 1e4 ? +(n / 1e3).toFixed(1) + 'k' : fmt(n);
const pct = v => `${Math.round(v * 100)}%`;
/* Plural name: an item can set `pl` (or `pl: ''` for words like beef that don't take an s) */
const plural = (id, n) => n === 1 ? ITEMS[id].name : ITEMS[id].pl ?? (isMany(ITEMS[id].name) ? ITEMS[id].name : ITEMS[id].name.replace(/([^aeiou])y$/, '$1ie') + (/ss$/.test(ITEMS[id].name) ? 'es' : 's'));   // platebody -> platebodies
const skImg = s => /^(strength|dexterity|logging|mining|fishing|smithing|cooking|crafting|fletching|faith|jewel|pickpocketing|spirit|taming|farming|alchemy|foraging|exploration)$/.test(s.id) && typeof story === 'function' && story('logging') ? `art/story/skill-${s.id}.webp` : s.iconImg;
const skillIcon = s => `<span class="si" style="--c:${s.c}">${skImg(s) ? `<img class="siimg" src="${skImg(s)}" alt="" draggable="false">` : `<svg viewBox="0 0 32 32" fill="#fff">${s.icon}</svg>`}</span>`;
const isCombat = id => SKILL[id]?.group === 'combat';   // 0.1.90e: rings and amulets belong to no one skill
/* Things that unlock in a skill between two levels (from, to] */
function unlocks(sk, from, to) {
  return [...SKILL[sk].actions.filter(a => !a.soon && !a.dev && !a.dun && a.lvl > from && a.lvl <= to).map(a => [a.lvl, a.name]),   // not "Coming soon" things: they can't be used yet
    ...Object.keys(ITEMS).filter(id => ITEMS[id].skill === sk && !ITEMS[id].soon && !ITEMS[id].disabled && !ITEMS[id].drop && !ITEMS[id].from && ITEMS[id].req > from && ITEMS[id].req <= to).map(id => [ITEMS[id].req, ITEMS[id].name])];
}
function nextUnlock(sk) {
  const L = lvl(sk).L, c = unlocks(sk, L, MAX_LVL);
  if (!c.length) return 'Everything is unlocked';
  const n = Math.min(...c.map(x => x[0]));
  return `Next unlock at Lv ${n}: ${c.filter(x => x[0] === n).map(x => x[1]).join(', ')}`;
}
/* Can the player buy a new upgrade for this skill (optionally one slot) right now? */
const canUpgrade = (sk, slot) => Object.keys(ITEMS).some(id => { const it = ITEMS[id];
  return it.skill === sk && !it.soon && !it.noBuy && (!slot || it.slot === slot) && !(S.inv[id] > 0) && !S.seenUp[id] && it.cost > 0 && lvl(sk).L >= it.req && S.coins >= it.cost; });
function rDots() {
  for (const id in S.newItems) if (!(S.inv[id] > 0) || !ITEMS[id] || ITEMS[id].offBag) delete S.newItems[id];   // gone before you looked (used up, sold, or an item that no longer exists): nothing to see
  const any = combat => SKILLS.some(s => s.actions && !s.soon && (s.group === 'combat') === combat && canUpgrade(s.id));
  { const t = document.querySelector('.tabs [data-tab=skills]'), u = any(false) || any(true); t.classList.toggle('dot', u); }   // combat lives on the Skills screen now
  document.querySelector('.tabs [data-tab=bag]').classList.toggle('dot', Object.values(S.newItems).includes(1));   // a new item you haven't looked at yet
  /* 0.1.107: each has its own place in the menu. Quests: quest news and daily quest rewards. Journal: achievements to claim. Events: today's 2x XP, or a new event */
  const put = (id, n, ev) => { const t = document.querySelector(`.tabs [data-tab=${id}]`), c = ev ? 'Event' : n > 9 ? '9+' : String(n); if (t.dataset.count !== c) t.dataset.count = c; t.classList.toggle('badge', n > 0 || !!ev); t.classList.toggle('evbadge', !!ev); };
  put('quests', (S.jNew || 0) + dqDue().n); put('journal', achDue().length);
  put('events', 0, (typeof yuleReady === 'function' && yuleReady()) || (typeof evFresh === 'function' && evFresh()));
}
const ammoWord = () => dexOn() ? '2x arrows, bolts and their parts' : '2x arrows and their parts';   // (bolts come out with Dexterity)
function modsText(m) {
  const t = [m.acc && `+${pct(m.acc)} success`, m.save && `${pct(m.save)} chance to keep materials`, m.speed && `+${pct(m.speed)} speed`, m.xp && `+${pct(m.xp)} XP`, m.hides && '2 leather from every hide', m.ammo2 && ammoWord(), m.loot2 && `${pct(m.loot2)} chance of double loot`, m.dbl && (m.dbl >= 1 ? '2x drops' : `${pct(m.dbl)} double drops`)].filter(Boolean);
  return t.length ? t.join(' · ') : 'No bonus';
}

/* view: which screen. vs: which skill the skill/combat screen is showing.
   Looking at a skill does not change what the character is doing;
   tapping Start or a tree/monster does. */
let view = 'skills', vs = 'logging', skillTab = 'actions', confirmReset = false;
const stageView = () => view === 'skill' || view === 'combat';
const watching = () => stageView() && vs === S.act.skill && !tabScene();   // looking at another tab's place isn't watching the work
/* What you last did in a skill, if you can still do it */
const lastFor = sk => { const a = SKILL[sk].actions?.find(x => x.id === S.last?.[sk]); return a && lvl(sk).L >= a.lvl && (!a.dun || castleOpen()) ? a : null; };
/* 0.1.99u: in a fighting skill, while you aren't fighting, the scene follows the area picked under Change area:
   what you last fought if it lives there, else the area's first monster (also for areas you can't fight in yet) */
const areaOf = () => STAGES.some(s => s.id === S.mstage && !s.soon) ? S.mstage : null;
const firstIn = st => MONSTERS.find(m => m.stage === st && !m.dev);
let areaPeek = null;   // an area you can't fight in yet, looked at while a fight is paused
/* The storybook look: the scene follows the tab you tap (Smithing's Bars: the furnace, Weapons: the anvil). Work goes on meanwhile, and its own place stays when the tab shares it.
   tabLook: the tab you're looking at in the skill you're training. Leaving the page or starting something ends it, and then the tab follows the work again */
let tabLook = null;
const tabKey = (sk, a) => sk === 'jewel' && a?.group ? (a.group === 'Gems' ? 'Gems' : 'Jewelry') : a?.group;
const tabNow = sk => S.act.skill !== sk ? S.rtab?.[sk] : tabLook?.sk === sk ? tabLook.tab : tabKey(sk, action());
const tabPlace = (sk, a) => ({ smithing: SMITH_AT, crafting: CRAFT_AT, fletching: FLETCH_AT })[sk]?.(a) || '';
function tabScene() {   // what the scene shows instead of the usual, or null
  if (isCombat(vs) || !story(vs)) return null;
  const on = S.act.skill === vs, mine = on ? action() : lastFor(vs), tab = tabNow(vs); if (!tab || tabKey(vs, mine) === tab) return null;
  const a = SKILL[vs].actions.find(x => tabKey(vs, x) === tab && !x.soon);
  return !a || on && tabPlace(vs, a) === tabPlace(vs, mine) ? null : a;
}
const shown = () => {   // target in the scene
  const t = tabScene(); if (t) return t;
  if (S.act.skill === vs) { if (S.on || !isCombat(vs)) areaPeek = null; return areaPeek ? firstIn(areaPeek) : action(); }   // a paused fight stays in view: Play carries on with it
  const a = lastFor(vs), st = isCombat(vs) ? areaOf() : null;
  return st && a?.stage !== st ? firstIn(st) : a || SKILL[vs].actions[0];
};

/* ---------- top, banner and scene ---------- */
let bgNow = '', tintNow = '';
/* The visible part of the scene. Normally x 0-360, y 0-240, always 240 tall so the characters keep the same size
   against the painting. A wider space shows more of the painting on the sides (up to all of it, 720 wide);
   a narrower one (tall landscape columns) trims the sides, staying centred on the action. */
const VB = { x: 0, w: 360, y: 0, h: 240 };
const px = x => ((x - VB.x) / VB.w * 100) + '%';   // scene x -> position on screen
const py = p => (((parseFloat(p) / 100 * 240) - VB.y) / VB.h * 100) + '%';   // a height given as % of the usual 240-tall scene -> % of the scene as shown
/* 0.1.70 smoother on phones: the scene is three see-through pictures stacked exactly on top of each other.
   At the back, the painted backdrop, which almost never changes. In the middle, the little moving things (leaves,
   birds, embers, wind). In front, everything else (you, the tree or monster). Each is drawn on its own, so a falling
   leaf no longer makes the phone redraw the whole painting sixty times a second */
const sceneSvg = $('scene').querySelector('svg');
function sceneLayer(id) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.id = id; s.setAttribute('class', 'sclayer'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('viewBox', sceneSvg.getAttribute('viewBox'));
  sceneSvg.before(s); return s;
}
if ($('bg')) {
  sceneLayer('sceneBg').append($('bg'));
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.id = 'bgfx'; sceneLayer('sceneFx').append(g);
}
function fitView() {
  const sc = $('scene'), svg = sceneSvg;
  const fit = stageView() && sc.clientHeight > 0, ar = fit ? sc.clientWidth / sc.clientHeight : 1.5;
  const w = Math.max(240, Math.min(720, 240 * ar));                 // the painting is 720 x 240
  /* Where the action is: from the character (x 107) to the far edge of the monster, tree, rock or anvil */
  const k = stageView() ? shown()?.look : null, far = k?.mark ? 270 : k?.stall ? (story('pickpocketing') ? STALL_AT.x + STALL_AT.w - 6 : 326) : k?.monster ? monFar(k) : k?.anvil ? ANV.x + ANV.w : k?.pan ? (story('cooking') ? 278 : 234) : k?.whittle ? (vs === 'crafting' && story('crafting') || (vs === 'fletching' || vs === 'jewel') && story(vs) ? 277 : 233) : k?.basin ? (story('faith') ? 277 : BASIN.x + BASIN.w) : 342,   // the anvil sits closer than trees and rocks; the cooking campfire is right under the pan; Fletching has no target, so the whittler sits in the middle
    A = (107 + far) / 2;
  const c = A;   // every view centres on the character and their target together
  /* new design: the view pulls back a little for the biggest monsters, so they keep their real size next to you and their name still fits above them (the painting stays as it is) */
  const tall = isUi3() && k?.cell ? 204 - k.top : 0, z = tall ? Math.max(1, Math.min(1.3, Math.max(tall / 168, (far - 72) / w))) : 1;
  VB.w = w * z; VB.h = 240 * z; VB.y = z > 1 ? 204 - 204 * z : 0; VB.x = Math.max(180 - 360 * z, Math.min(180 + 360 * z - VB.w, c - VB.w / 2));
  const edge = storyAtX(Math.max(480, VB.w)); if (edge != null) VB.x = Math.max(edge, Math.min(edge + Math.max(480, VB.w) - VB.w, c - VB.w / 2));
  sc.querySelectorAll(':scope>svg').forEach(s => s.setAttribute('viewBox', `${VB.x} ${VB.y} ${VB.w} ${VB.h}`));
  $('mhp').style.left = px(263);
  fitBg();
}
/* A painted background covers whatever part of the scene is showing, anchored to the ground */
const storyLow = h => { const g = story(vs)?.ground?.(shown()); return g ? (240 - h) * (1 - g) : 0; };   // Fishing on a wide screen: the painting grows from the ground the fisher stands on (minus: it hangs lower than the scene)
/* ...and sideways too (0.2.01c): the painting's left edge, so the end of the dock, the shore or the rock stays right where the fisher's feet are, however wide the screen. Other places: in the middle of the view */
const storyAtX = w => { const g = story(vs)?.groundX?.(shown()); return g ? g[0] + (g[1] - g[0]) * w / 480 : null; }, storyLeft = w => storyAtX(w) ?? VB.x + VB.w / 2 - w / 2;
let BG_BIG = 1.12, BG_LOW = .08;
function fitBg() {
  const im = $('bg').querySelector('.bgimg'); if (!im) return;
  if (story(vs)) { const w = Math.max(480, VB.w); for (const id of ['stBack', 'stFront']) if ($(id)) $(id).style.cssText = `left:${(storyLeft(w) - VB.x) / VB.w * 100}%;width:${w / VB.w * 100}%;bottom:${storyLow(w / 2) / 2.4}%`; }
  if (story(vs) && im.getAttribute('href')?.startsWith('art/story/')) { const w = Math.max(480, VB.w), h = w / 2; im.setAttribute('x', storyLeft(w)); im.setAttribute('width', w); im.setAttribute('y', 240 - h - storyLow(h)); im.setAttribute('height', h); return; }   // the storybook paintings are 2 to 1
  if (im.getAttribute('href')?.startsWith('art/story/bg-')) {   // new look: 2 to 1, in the middle of the view, a little of its ground below the edge so the fighters stand well inside it
    const w = Math.max(BG_BIG * 480 * VB.h / 240, VB.w), h = w / 2, x = VB.x + VB.w / 2 - w / 2, y = Math.min(VB.y, VB.y + VB.h - h + h * BG_LOW); im.setAttribute('x', x); im.setAttribute('width', w); im.setAttribute('y', y); im.setAttribute('height', h); return; }
  const w = Math.max(720 * VB.h / 240, VB.w), h = w / 3, low = VB.y + VB.h;   // the painting keeps its size (the view never goes past its edges)
  im.setAttribute('x', 180 - w / 2); im.setAttribute('width', w);
  im.setAttribute('y', low - h); im.setAttribute('height', h);
  const fx = ($('bgfx') || $('bg')).querySelector('.bgfx');   // effects painted onto the backdrop move with it
  if (fx) { fx.setAttribute('x', 180 - w / 2); fx.setAttribute('width', w); fx.setAttribute('y', low - h); fx.setAttribute('height', h); }
}
/* The (i) for this skill's Guide: next to the skill's name in the storybook look, on the scene in the normal one (and on a sideways phone, where that panel isn't shown) */
function infoSpot() {
  const i = $('sceneInfo'), k = $('skov'), n = $('skovName')?.parentElement; if (!i || !k || !n) return;
  const to = document.documentElement.classList.contains('ui3') && getComputedStyle(k).display !== 'none' ? n : $('scene'); if (i.parentElement !== to) to.append(i);
}
const sceneRO = new ResizeObserver(() => { infoSpot(); fitView(); placeMhp(); if (typeof evFrame === 'function') evFrame(); });
/* The monster's health bar sits just above its head and is about as wide as the monster,
   worked out from where the monster is drawn on screen (so full screen doesn't stretch it). */
function placeMhp() {
  const a = shown(), k = a?.look; if (!k?.monster) return;
  const svg = $('scene').querySelector('svg'), m = svg?.getScreenCTM(); if (!m) return;
  const top = k.top || MONSTER_TOP[k.monster], mid = monMid(k), half = k.fit ? (k.fit[2] - k.fit[0]) / 512 * k.box[2] * .625 : (k.box?.[2] || 100) * .32;   // half as wide as its health bar's measure
  const sr = $('scene').getBoundingClientRect(), pt = (x, y) => { const p = svg.createSVGPoint(); p.x = x; p.y = y; return p.matrixTransform(m); };
  const c = pt(mid, top - 6), l = pt(mid - half, top), r = pt(mid + half, top);
  const el = $('mhp');
  el.style.left = (c.x - sr.left) + 'px'; el.style.top = (c.y - sr.top) + 'px';
  const bw = Math.max(46, Math.min(84, (r.x - l.x) * .55)); el.style.width = bw + 'px';
  /* your health sits over your own head the same way */
  const hr = SKILL[vs].heroRect || [98, 67, 144.5], st = vs === 'strength' && typeof stWarOk === 'function' && WAR[warKind(loadout(vs), vs)]?.st ? WAR[warKind(loadout(vs), vs)] : null, h = st ? pt(st.x + 96, 57 - (STWAR_SETS[(loadout(vs).head || '').split('_').pop()]?.plume || 0)) : pt(hr[0] + hr[2] * .47, hr[1] - 3) /* above the storybook hero's head */, p = $('phpTxt').parentElement;
  const nw = (p.querySelector('b')?.offsetWidth || 0) + 5;   // centre the bar and its number together over your head
  p.style.left = Math.max(bw / 2 + 12, h.x - sr.left - nw / 2) + 'px'; p.style.top = (h.y - sr.top) + 'px'; p.style.width = bw + 'px';
}
/* Battery saver and text size live on the page itself */
/* Text size: Small (the old Normal), Large, Larger. Desktop starts on Large until the player picks one; the old Small became Small too */
/* Text size (0.1.99i): Default follows the screen (bigger on tablets and computers than on phones, where the bigger size leaves too
   little room). Smaller and Larger are one step either way. S.set.text is only kept when it isn't the default */
const bigScreen = matchMedia('(min-width:600px) and (min-height:600px)'), textDef = () => bigScreen.matches ? 'large' : 'normal';
const textSteps = () => bigScreen.matches ? ['normal', 'large', 'larger'] : ['tiny', 'normal', 'large'];
const textSize = () => { const t = S.set.text === 'small' ? 'normal' : S.set.text; return t || textDef(); };
const textPick = () => { const o = ['tiny', 'normal', 'large', 'larger'], d = o.indexOf(textSize()) - o.indexOf(textDef()); return d < 0 ? 0 : d ? 2 : 1; };
function applyLook() {
  document.body.toggleAttribute('data-low', !!S.set.low);
  document.body.toggleAttribute('data-noscene', S.set.scene === false);   // Scenery setting off
  document.body.dataset.text = textSize();
  setLook();
  if (typeof stackBox === 'function') applyStack();   // landscape layout (after loading a save too)
}
/* Day and night follow the player's clock */
function phase() {
  const d = new Date(), h = (window.__hour ?? d.getHours() + d.getMinutes() / 60);
  return h >= 21 || h < 5 ? 'night' : h < 6.5 ? 'dawn' : h < 17.5 ? 'day' : h < 19.5 ? 'dusk' : 'eve';
}
const TINTS = { dawn: ['#ff9a6a', .18], day: null, dusk: ['#ff7a3a', .24], eve: ['#2a3a7a', .4], night: ['#0b1838', .55] };
function rTime() {
  const p = 'day';   // day and night was removed in 0.0.95; the scene always shows daytime
  if (p === tintNow) return; tintNow = p;
  const t = TINTS[p], dark = p === 'night' || p === 'eve';
  $('tint').innerHTML = t ? `<rect x="${XL}" width="${XW}" height="240" fill=""${t[0]}" opacity="${t[1]}"/>${dark ? STARS : ''}${p === 'night' ? MOON : ''}` : '';
  $('scene').classList.toggle('night', dark);
}
/* Skill name, level and XP to the next level, over the top-left of the scene */
function skovLive() {
  if (!vs || !$('skov')) return;
  const l = lvl(vs);
  $('skovLv').textContent = `Lv. ${l.L}`;
  $('skovFill').style.width = (l.max ? 100 : l.into / l.next * 100) + '%'; if (document.documentElement.classList.contains('ui3')) { ui3Bits(); $('skovFill').parentNode.dataset.t = l.max ? 'Max level' : `${Math.floor(l.into).toLocaleString('en-US')} / ${Math.round(l.next).toLocaleString('en-US')} XP`; }
  $('skov').querySelector('.skbar').dataset.s = l.max ? 'Max' : `${fmt(Math.ceil(l.next - l.into))} to ${l.L + 1}`;   // small phones
  $('skov').querySelector('.skbar').dataset.w = l.max ? 'Max level' : `${Math.floor(l.into).toLocaleString('en-US')} / ${Math.round(l.next).toLocaleString('en-US')} XP · ${Math.ceil(l.next - l.into).toLocaleString('en-US')} to ${l.L + 1}`;
  $('skov').querySelector('.skbar').dataset.x = l.max ? 'Max level' : `${l.next - l.into >= 1e5 ? fmt(Math.ceil(l.next - l.into)) : Math.ceil(l.next - l.into).toLocaleString('en-US')} XP to ${l.L + 1}`;
  $('skovNext').textContent = l.max ? 'Max level' : `${Math.ceil(l.next - l.into).toLocaleString('en-US')} XP to ${l.L + 1}`;
}
/* In a fight, your health bar sits just under the title corner: the XP bar there ends before it, so both show */
function fitSkbar() {
  const bar = document.querySelector('#skov .skbar'), hp = document.querySelector('#scene.combat .php, .scene.combat .php'); if (!bar) return;
  bar.style.maxWidth = ''; if (hp) hp.style.marginTop = '';
  if (!hp || !hp.offsetWidth) return;
  const a = bar.getBoundingClientRect(), h = hp.getBoundingClientRect();
  if (h.left <= a.left + 8) { const d = a.bottom + 7 - h.top; if (d > 0 && h.bottom > a.top) hp.style.marginTop = Math.min(14, d) + 'px'; return; }   // an archer stands right under it: their health bar moves down a little instead (0.1.114a)
  if (h.left > a.left && h.top < a.bottom + 14 && h.bottom > a.top - 14) bar.style.maxWidth = Math.max(36, h.left - a.left - 10) + 'px';
}
addEventListener('resize', () => requestAnimationFrame(fitSkbar));
setInterval(fitSkbar, 1000);
/* Scene pictures that don't arrive (0.1.70l). A phone waking up or changing networks can drop a download, and the scenery
   used to stay missing after one quick retry. Now it keeps trying: soon at first, then every 30 seconds, and right away when
   you're back online or back in the game. One that stalls gets a second try beside it, without cancelling the first.
   Each try loads apart from the scene and is only put in once it's complete */
const ART_WAIT = [400, 1500, 4000, 10000, 30000];
const artSrc = t => t.getAttribute('href') || t.getAttribute('src') || '';
const artClean = u => u.replace(/([?&])r=\d+(&|$)/, (m, a, b) => b ? a : '');
function artRetry(t, now) {
  const u = artClean(artSrc(t)); if (!u || t._artOk || t._artTry) return;
  const n = t._artN || 0; t._artN = n + 1;
  t._artTry = setTimeout(() => {
    if (!t.isConnected || t._artOk || artClean(artSrc(t)) !== u) { t._artTry = 0; return; }   // you've moved on, or it came through after all
    const i = new Image(), src = u + (u.includes('?') ? '&' : '?') + 'r=' + Date.now(), end = ok => {
      if (!i.onload) return; i.onload = i.onerror = null; clearTimeout(slow); t._artTry = 0;
      if (!t.isConnected || t._artOk || artClean(artSrc(t)) !== u) return;
      if (ok) t.setAttribute(t.hasAttribute('href') ? 'href' : 'src', src); else artRetry(t);
    }, slow = setTimeout(() => end(false), 60000);
    i.onload = () => end(true); i.onerror = () => end(false); i.src = src;
  }, now ? 0 : ART_WAIT[Math.min(n, ART_WAIT.length - 1)]);
}
$('scene').addEventListener('error', e => { const t = e.target; if (!t.getAttribute || !artSrc(t)) return; t._artOk = 0; t._artBad = 1; artRetry(t); }, true);
$('scene').addEventListener('load', e => { const t = e.target; if (!t.getAttribute || !artSrc(t)) return; t._artOk = 1; t._artBad = 0; t._artN = 0; }, true);
/* the backdrop hasn't arrived after 12 seconds: try beside it */
setInterval(() => { const t = $('bg')?.querySelector('.bgimg'); if (!t || document.hidden || t._artOk || t._artBad) return; t._artAt ||= Date.now(); if (Date.now() - t._artAt > 12000) artRetry(t, true); }, 3000);
const artAgain = () => { if (document.hidden) return; $('scene').querySelectorAll('image, img').forEach(t => { if (!t._artBad) return; if (t._artTry) { clearTimeout(t._artTry); t._artTry = 0; } t._artN = 0; artRetry(t, true); }); };
addEventListener('online', artAgain); document.addEventListener('visibilitychange', artAgain);
/* Smithing: what you're working lies on the anvil (the ores or bars going in), turns into what you made, or crumbles away on a fail */
let anvTimer = 0;
const ANV_AT = { x: ANV.x + ANV.w * .43, y: ANV.y + 5.5 }, anvSpot = () => { if (!story('smithing') || vs !== 'smithing') return ANV_AT; const p = smithPt(SMITH_TO[SMITH_AT(shown())]); return { x: p.x + (SMITH_AT(shown()) === 'anvil' ? 6 : 2), y: p.y + 4 }; };   // where pieces rest on the anvil's face (their bottom centre), under the hammer's strike
function anvilItem(mode, id) {
  const el = document.getElementById('anvItem'), a = shown();
  if (!el || !a?.look?.anvil) return;
  const st = !!story('smithing'), sp = anvSpot(), ids = mode === 'made' ? [id] : st ? [] : Object.keys(a.inputs || {}), n = ids.length, u = st ? 24 : n > 1 ? 14 : 17;   // storybook: the hot bar and the ore are in the art, so only what you made appears
  el.setAttribute('class', 'anvitem ' + (mode || 'in')); el.style.setProperty('--glow', a.look.glow);
  el.innerHTML = ids.map((i, k) => {
    const x = sp.x - (n * u * .8) / 2 + k * u * .8, y = sp.y - u, src = ITEMS[i].look?.iconImg;
    return src ? `<image href="${src}" x="${x}" y="${y}" width="${u}" height="${u}"/>`
      : `<foreignObject x="${x}" y="${y}" width="${u}" height="${u}"><div xmlns="http://www.w3.org/1999/xhtml" class="anvfo">${itemIcon(i)}</div></foreignObject>`;
  }).join('');
  clearTimeout(anvTimer);
  if (mode === 'made' || mode === 'fail') anvTimer = setTimeout(() => anvilItem('in'), 750);
}
/* Where a reward's numbers rise from: the thing it came off (scene x, height as % of the 240-tall scene) */
const FORGE_TXT = () => story('jewel') && vs === 'jewel' ? { x: 226, y: '32%' } : story('fletching') && vs === 'fletching' ? { x: 222, y: '34%' } : story('crafting') && vs === 'crafting' ? { x: CRAFT_AT(shown()) === 'tan' ? 228 : 220, y: CRAFT_AT(shown()) === 'tan' ? '24%' : '36%' } : story('cooking') && vs === 'cooking' ? { x: 234, y: '30%' } : story('smithing') && vs === 'smithing' && { x: SMITH_AT(shown()) === 'anvil' ? 220 : 204, y: '32%' };   // storybook: the words rise beside the smith's face, over the wall, not over her
const ANV_TOP = () => { const p = anvSpot(); return { x: p.x, y: ((p.y - 24) / 240 * 100) + '%' }; };
/* a float's x for something centred at scene x */
const fxAt = x => px(x);
const LAND = () => story(vs) ? { x: story(vs).at, y: '60%' } : { x: 218, y: '73%' };   // a log or ore landing by the tree or rock
function monTop(a) { const k = a.look; return { x: monMid(k), y: (((k.top || MONSTER_TOP[k.monster] || 150) - 24) / 240 * 100) + '%' }; }
/* 0.1.70o: scene pictures are drawn whole. decoding="sync": the phone finishes unpacking a picture before drawing the scene,
   instead of drawing without it (iPhones didn't always come back to add it) */
const wholePic = h => h.replace(/<image /g, '<image decoding="sync" ');
/* When you open a scene whose pictures aren't here yet, it waits for all of them and is then drawn once, complete.
   After 5 seconds it shows whatever has come, and is drawn again when the rest arrives */
const dressed = h => typeof storyDress === 'function' ? storyDress(h) : h;   // your colours on the storybook hero (js/look.js; the server doesn't load it)
let waitKey = '', waitN = 0, waitPics = [];
function sceneWait() {
  if (!stageView()) return;
  const urls = [...new Set([...$('scene').querySelectorAll('image')].map(t => artClean(t.getAttribute('href') || '')).filter(u => u && !u.includes('art/icons/') && !u.startsWith('blob:')))], dress = typeof storyPics2 === 'undefined' ? [] : [...$('scene').querySelectorAll('[data-dress]')].map(e => storyPics2.get(e.dataset.dress)).filter(p => p && !p.url), key = urls.slice().sort().join('|') + dress.map(p => p.key);
  if (key === waitKey) return;
  waitKey = key; const n = ++waitN, sc = $('scene');
  const pics = waitPics = urls.map(u => { const i = new Image(); i.src = u; return i; }), left = pics.filter(i => !i.complete);
  if (!left.length && !dress.length) { sc.classList.remove('artwait'); return; }
  sc.classList.add('artwait');
  const show = () => { if (n !== waitN) return; clearTimeout(late); bgNow = ''; rScene(); sc.classList.remove('artwait'); };
  const late = setTimeout(() => { if (n === waitN) sc.classList.remove('artwait'); }, 5000);
  let todo = left.length + dress.length; dress.forEach(p => p.ready.finally(() => { if (!--todo) show(); }));   // your colours on the storybook hero (storyDress)
  left.forEach(i => { i.onload = i.onerror = () => { i.onload = i.onerror = null; if (!--todo) show(); }; });
}
let sceneOf = '';   // whose place the scene last drew
const sceneKey = () => `${vs}:${shown()?.id}:${watching()}`;
function rScene() {
  sceneOf = sceneKey();
  const tool = ITEMS[loadout(vs).mainHand]?.look?.tool, scene = SKILL[vs].scene || 'meadow';
  const G = story(vs), art = (typeof G?.bg === 'function' ? G.bg(shown()) : G?.bg) || shown().look.bg, bgKey = art || scene;
  if (bgKey !== bgNow) {
    const fxs = (art ? ART_FX[art] || '' : '') + (art && scene === 'arena' ? '' : G?.quiet ? '' : AMBIENT[scene]), fl = $('bgfx');
    if (fl) { $('bg').innerHTML = art ? wholePic(sceneImg(nightArt(art))) : SCENES[scene]; fl.innerHTML = fxs; $('sceneFx').classList.toggle('screen', !!ART_FX[art]); storyLive(G); }
    else $('bg').innerHTML = (art ? sceneImg(art) : SCENES[scene]) + fxs; /* painted battlefields bring their own effects */ bgNow = bgKey; fitBg(); }
  rTime(); $('scene').dataset.light = lightOf(art);
  $('tree').classList.remove('hit', 'kill');
  preloadArt(vs);
  $('tree').innerHTML = nightArt(wholePic(G ? storyTree(G, shown()) : targetSVG(shown().look, shown().id)));
  $('hero').innerHTML = nightArt(wholePic(G ? dressed(storyGirl(G, shown())) : heroSVG(vs)));
  sceneWait();
  $('skovName').textContent = SKILL[vs].name; $('skov').style.setProperty('--ski', `url("${document.baseURI.replace(/[^/]*$/, '')}${skImg(SKILL[vs]) || ''}")`); skovLive();
  anvilItem('in');
  $('scene').style.setProperty('--T', swingT() + 's');
  $('scene').classList.toggle('paused', !(S.on && watching()));
  $('scene').classList.toggle('aim', tool === 'bow' || tool === 'staff');
  $('scene').classList.toggle('fish', tool === 'rod' || tool === 'net'); $('scene').classList.toggle('spear', tool === 'harpoon'); $('scene').classList.toggle('whittle', tool === 'knife');
  $('scene').classList.toggle('combat', isCombat(vs)); $('scene').classList.toggle('archer', vs === 'dexterity');
  const m = shown().look.monster;
  if (m) { $('mhp').style.setProperty('--mt', py((((shown().look.top || MONSTER_TOP[m]) - 14) / 240 * 100) + '%')); $('mname').innerHTML = `${shown().name} <span class="mlv">Lv ${shown().mlvl || shown().lvl}</span>`; }
  infoSpot(); fitView(); requestAnimationFrame(placeMhp);   // re-centre on the new target
  if (typeof evFrame === 'function') evFrame();
  document.body.toggleAttribute('data-other', stageView() && vs !== S.act.skill);
  /* Redrawing does not reset the swing: start the new animation at the current point in it */
  const T = swingT() * 1000;
  $('scene').style.setProperty('--D', -(((performance.now() - start) % T + T) % T) / 1000 + 's');
}
/* "+10 XP" rises from the top middle of the banner's bar, so you know you're earning while on another screen.
   Not shown on the skill you're training (the scene shows it there) or with Floating numbers off. */
function xpDrop(r) {
  if (!r.x) return;
  const a = action(), got = [[r.drop || a.drop, r.n], ...(r.extra || []).map(e => [e.id, e.n])].filter(([id, n]) => n && ITEMS[id]);   // what came with it
  barPops([...got.map(([id, n]) => ({ html: `${itemIcon(id)}+${fmt(n)}` })), { html: `+${fmt(r.x)} XP`, cls: 'xp' }]);
}
/* Your hits in a fight while you're on another screen: the damage (bigger and orange on a crit), or Miss */
function hitPop(d, crit) { barPops([d ? { html: `${crit ? 'Crit ' : ''}-${fmt(d)}`, cls: 'hit' + (crit ? ' crit' : '') } : { html: 'Miss', cls: 'miss' }], .25); }
/* Each pop rises on its own: spread across the bar, a moment apart, each drifting a little differently */
function barPops(list, at = .5) {   // at: where along the bar they start (hits sit left of the loot)
  if (!S.set.float || watching() || npPage() !== 0 || !list.length) return;
  const w = document.querySelector('.nowwrap'), bar = $('nowFill')?.parentElement; if (!w || !bar) return;
  const W = w.getBoundingClientRect(), B = bar.getBoundingClientRect(); if (!B.width) return;
  /* Packed side by side by their real widths with a small gap, centred on the start point, so they never overlap */
  const els = list.map(p => { const f = document.createElement('div'); f.className = 'nxpdrop' + (p.cls ? ' ' + p.cls : ''); f.innerHTML = p.html; f.style.visibility = 'hidden'; w.append(f); return f; });
  const low = isUi3() && $('now').classList.contains('compact') ? $('now').getBoundingClientRect().bottom - B.top + 7 : 0;   // storybook: they rise from under the bar, so the name and XP above it stay readable
  const GAP = 12, ws = els.map(f => f.offsetWidth), total = ws.reduce((t, x) => t + x, 0) + GAP * (els.length - 1);
  let x = Math.max(4, Math.min(W.width - total - 4, B.left + B.width * at - W.left - total / 2));
  els.forEach((f, i) => {
    f.style.left = (x + ws[i] / 2) + 'px'; x += ws[i] + GAP;
    f.style.top = (B.top - W.top - 12 + low + (low ? 0 : Math.random() * 4 - 2)) + 'px';
    f.style.setProperty('--dx', (Math.random() * 4 - 2).toFixed(1) + 'px');   // a little drift, never enough to touch a neighbour
    f.style.setProperty('--rise', (low ? 3 + Math.random() * 3 : 14 + Math.random() * 10).toFixed(1) + 'px');
    f.style.animationDelay = (i * 120) + 'ms'; f.style.visibility = '';
    setTimeout(() => f.remove(), 1300 + i * 120);
  });
}
function rTop() {
  if (typeof homeTab === 'function') homeTab();   // the Home tab shows only while the homestead is on
  if (S.plat == null) platInit();
  $('coins').textContent = fmt(S.coins); $('plat').textContent = fmt(S.plat);
  $('lvl').textContent = totalLvl();
  rNow(); rDots(); rQTrack();
}
/* Quest page of the top banner: swipe the banner (or tap the dots) to switch between your skill progress and
   your current Getting started step (3 / 10 logs). Only there while a quest is active and the Quest guide is on.
   When the quest goes up while you're looking at the skill page, the quest dot pulses. Tap either page to expand it. */
let qtLast = '';
function qtShow() {
  const d = $('npDots').children[1]; if (npPage() === 1 || deskBanner.matches) return;   // side by side: nothing hidden to point at
  d.classList.remove('ping'); d.getBoundingClientRect(); d.classList.add('ping');
}
const npPage = () => { const p = $('nowPager'); return p.clientWidth ? Math.round(p.scrollLeft / p.clientWidth) : 0; };
function npDots() { const k = npPage(); [...$('npDots').children].forEach((d, i) => d.setAttribute('aria-current', i === k)); }
/* 0.1.61: a pinned achievement gets its own page in the top banner, after the quest */
const achTrack = (() => { const b = document.createElement('button'); b.className = 'now qpage'; b.id = 'achTrack'; b.type = 'button'; b.hidden = true; b.setAttribute('aria-label', 'Pinned achievement. Tap to see it');
  b.innerHTML = `<span class="nchev" aria-hidden="true">${$('qTrack').querySelector('.nchev').innerHTML}</span><span class="si qsi" id="atIc"></span><span class="nw"><span class="ntop"><b><span class="qtlbl">Pinned</span><span id="atName"></span></b><small id="atNum"></small></span><span class="nbar"><i id="atFill"></i></span><small id="atSub"></small></span>`;
  $('qTrack').after(b); b.addEventListener('click', e => { e.stopPropagation(); if (e.target.closest('.nchev')) $('now').click(); else if (S.achPin) openAch(S.achPin); }); return b; })();   // the arrow grows or shrinks the banner; anywhere else opens the achievement
let atLast = '';
function rAchTrack() {
  let a = S.achPin && ACHIEVEMENTS.find(x => x.id === S.achPin);
  if (a && achGot(a.id)) { delete S.achPin; a = null; }   // collected: the pin comes off by itself
  const on = !!a;
  if (achTrack.hidden === on) { achTrack.hidden = !on; npSync(); }
  if (!on) { atLast = ''; return; }
  const p = Math.min(a.goal, a.progress()), f = a.fmtv || fmt;
  if (atLast !== a.id) { $('atIc').innerHTML = achIcon(a).replace(/^<span class="si"[^>]*>|<\/span>$/g, ''); atLast = a.id; }
  $('atName').textContent = a.name; $('atNum').textContent = `${f(p)} / ${f(a.goal)}`; $('atFill').style.width = (p / a.goal * 100) + '%';
  const rd = S.ach[a.id] === 'ready'; $('atSub').textContent = rd ? 'Done! Tap to claim your reward' : `${a.desc} · ${a.pts} pts`; achTrack.classList.toggle('rdy', rd);
}
/* 0.1.105a: a pinned daily quest gets one too, between your story quest and a pinned achievement. S.dqPin: { w: week, d: day, i: which one },
   so if you swap that quest, the new one stays pinned. The pin comes off when it's done, or when a new week starts */
const PIN_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l-1 6 4 4v2H6v-2l4-4z"/><path d="M12 15v6"/></svg>';
const dqPinIs = (d, i) => !!S.dqPin && S.dqPin.w === S.dq?.wk && S.dqPin.d === +d && S.dqPin.i === +i;
const dqTrack = (() => { const b = document.createElement('button'); b.className = 'now qpage'; b.id = 'dqTrack'; b.type = 'button'; b.hidden = true; b.setAttribute('aria-label', 'Pinned daily quest. Tap to see it');
  b.innerHTML = `<span class="nchev" aria-hidden="true">${$('qTrack').querySelector('.nchev').innerHTML}</span><span class="si qsi" id="dtIc"></span><span class="nw"><span class="ntop"><b><span class="qtlbl">Daily quest</span><span id="dtName"></span></b><small id="dtNum"></small></span><span class="nbar"><i id="dtFill"></i></span><small id="dtSub"></small></span>`;
  $('qTrack').after(b); b.addEventListener('click', e => { e.stopPropagation(); if (e.target.closest('.nchev')) $('now').click(); else dqPinOpen(); }); return b; })();
let dtLast = '';
function rDqTrack() {
  const D = S.dq, p = S.dqPin; let q = p && D?.wk === p.w ? D.days?.[p.d]?.[p.i] : null;
  if (p && D?.days && (D.wk > p.w || (D.wk === p.w && (!q || q.c)))) { delete S.dqPin; q = null; if (view === 'quests' && questSub === 'daily') rQuests(); }
  const a = q && dqAct(q), on = !!a;
  if (dqTrack.hidden === on) { dqTrack.hidden = !on; npSync(); }
  if (!on) { dtLast = ''; return; }
  const key = `${q.s}:${q.a}`, n = dqNow(q), rw = dqReward(q);
  if (dtLast !== key) { $('dtIc').innerHTML = a.hp || a.steal ? miniTarget(a.look) : a.drop && ITEMS[a.drop] ? itemIcon(a.drop) : skillIcon(SKILL[q.s]); dtLast = key; }
  $('dtName').textContent = dqText(q); $('dtNum').textContent = `${fmt(n)} / ${fmt(q.n)}`; $('dtFill').style.width = (n / q.n * 100) + '%';
  $('dtSub').textContent = dqMet(q) ? 'Done! Tap to claim your reward' : `${SKILL[q.s].name} · Reward: ${fmt(rw.coins)} coins and ${fmt(rw.xp)} XP`; dqTrack.classList.toggle('rdy', dqMet(q));
}
function dqPinTo(d, i) {
  const q = S.dq?.days?.[d]?.[i]; if (!q || dqMet(q)) return;
  if (dqPinIs(d, i)) { delete S.dqPin; toast('Unpinned'); } else { S.dqPin = { w: S.dq.wk, d, i }; }
  save(); rQTrack(); rQuests();
  if (S.dqPin) { npGo(dqTrack); toast(`Pinned to the bar at the top. ${deskBanner.matches ? 'Use the arrows' : 'Swipe it'} to switch`); }
}
/* 0.1.105b: Go on a daily quest starts it (before, it only opened the skill). When it can't start yet, it shows you where it is and why */
function dqGo(d, i) {
  const q = S.dq?.days?.[d]?.[i], a = q && dqAct(q); if (!a) return;
  let sk = q.s; if (a.hp && sk !== 'dexterity') { const st = matStyle(); if (lvl(st).L >= a.lvl) sk = st; }   // any style counts for a Strength quest: keep yours if it's high enough. Dexterity's need a bow
  if (!skillOpen(sk)) { toast(lockMsg(sk)); return; }
  if (lvl(sk).L < (a.lvl || 1)) { goThere(`skill:${sk}:${a.id}`); toast(`${a.name} ${isMany(a.name) ? 'need' : 'needs'} ${SKILL[sk].name} level ${a.lvl}`); return; }
  const doing = () => S.on && S.act.skill === sk && S.act.action === a.id;
  if (S.set.goStart === false && !doing()) { goThere(`skill:${sk}:${a.id}`); return; }   // Settings, Gameplay: Go only shows the way, and you start it yourself
  if (!doing()) {
    if (a.inputs && canMake(a) < 1 && !restockFor(a)) { goThere(`skill:${sk}:${a.id}`); outPop(a, sk); return; }
    if (!a.hp && needTool(sk, a)) { goThere(`skill:${sk}:${a.id}`); startAction(sk, a.id); return; }   // says which tool
  }
  showTab(sk, a);
  openSkill(sk); skillTab = 'actions';
  if (!doing()) { startAction(sk, a.id); if (doing()) toast(`Now ${a.doing ? a.doing[0].toLowerCase() + a.doing.slice(1) : `${SKILL[sk].verb.toLowerCase()} ${a.name}`}`); }
  save(); rAll(); [$('scroller'), $('main')].forEach(e => { e.scrollTop = 0; }); scrollTo(0, 0);   // the scene first, to watch it start
}
function dqPinOpen() {
  const p = S.dqPin; if (!p) return; questSub = 'daily'; dqView = p.d; go('quests'); rQuests();
  requestAnimationFrame(() => { const el = document.querySelector(`#p-quests [data-dqc="${p.d}:${p.i}"]`); if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.remove('flash'); el.getBoundingClientRect(); el.classList.add('flash'); });
}
/* Desktop: your skill on the left and one quest page on the right, with < and > to go through them (story quest, pinned daily quest, pinned achievement).
   A finger can swipe it too, on a big tablet. Phones swipe the whole bar */
let npQ = ''; try { npQ = localStorage.getItem('gw_qpage') || ''; } catch (e) {}
const npQs = () => [...$('nowPager').children].filter(x => x.classList.contains('qpage') && !x.hidden);
const npNav = ['Previous', 'Next'].map((t, k) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'npnav'; b.hidden = true; b.setAttribute('aria-label', `${t} quest`); b.title = `${t} quest`;
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${k ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  b.addEventListener('click', e => { e.stopPropagation(); npStep(k ? 1 : -1); }); k ? $('nowPager').append(b) : $('qTrack').before(b); return b; });
function npShow() {
  const l = npQs(), cur = l.find(x => x.id === npQ) || l[0]; l.forEach(x => x.classList.toggle('dsel', x === cur));
  npNav.forEach(b => b.hidden = l.length < 2); $('nowPager').dataset.q = Math.min(2, l.length);
}
function npGo(el) {
  if (el.hidden) return; npQ = el.id; try { localStorage.setItem('gw_qpage', npQ); } catch (e) {} npShow();
  if (!deskBanner.matches) $('nowPager').scrollTo({ left: (npQs().indexOf(el) + 1) * $('nowPager').clientWidth, behavior: 'smooth' });
}
function npStep(k) { const l = npQs(); if (l.length > 1) npGo(l[(Math.max(0, l.findIndex(x => x.classList.contains('dsel'))) + k + l.length) % l.length]); }
{ let x0 = null, y0 = 0, moved = false; const P = $('nowPager');
  P.addEventListener('touchstart', e => { moved = false; x0 = deskBanner.matches && e.touches.length === 1 && e.target.closest('.qpage') ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  P.addEventListener('touchend', e => { if (x0 == null) return; const t = e.changedTouches[0], dx = t.clientX - x0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(t.clientY - y0) * 1.5) { moved = true; npStep(dx < 0 ? 1 : -1); setTimeout(() => { moved = false; }, 400); } }, { passive: true });
  P.addEventListener('click', e => { if (moved) { moved = false; e.stopPropagation(); e.preventDefault(); } }, true); }
/* the dots under the banner: one per page that's showing */
function npSync() {
  const n = [...$('nowPager').children].filter(x => x.classList.contains('now') && !x.hidden).length, d = $('npDots');
  d.hidden = n < 2;
  if (d.children.length !== n) d.innerHTML = Array.from({ length: n }, (_, i) => `<button type="button" data-pg="${i}" aria-label="Page ${i + 1}"></button>`).join('');
  if (npPage() >= n) $('nowPager').scrollLeft = 0;
  npShow(); npDots();
}
/* 0.1.92c: quest progress on the open Journal page, kept up to date as you work (only the bars and numbers change) */
function rQuestLive() {
  if (view !== 'quests') return;
  const set = (el, p, n) => { const i = el?.querySelector('.mini i'), t = el?.querySelector('.prog'), s = `${fmt(p)} / ${fmt(n)}`; if (!t || t.textContent === s) return; t.textContent = s; i.style.width = p / n * 100 + '%'; };
  if (questSub === 'daily') { document.querySelectorAll('#p-quests [data-dqc]').forEach(el => { const [d, k] = el.dataset.dqc.split(':'), q = S.dq?.days?.[d]?.[k]; if (q && !dqMet(q)) set(el, q.p, q.n); }); return; }
  const q = curQuest(), el = $('p-quests').querySelector('[data-qcur]'); if (q && el?.dataset.qcur === q.id) set(el, Math.min(q.goal, qProg(q)), q.goal);
}
function rQTrack() {
  rQuestLive();
  const el = $('qTrack'), q = curQuest(), on = !!q && S.set.guide !== false;
  if (el.hidden === on) { el.hidden = !on; npSync(); }
  rDqTrack(); rAchTrack();
  if (!on) return;
  const p = Math.min(q.goal, qProg(q)), num = q.abs && /level/.test(q.desc) ? `Lv ${p} / ${q.goal}` : `${fmt(p)} / ${fmt(q.goal)}`;
  const L = lineOf(q), qi = L.quests.indexOf(q);
  $('qtName').textContent = q.desc; $('qtFill').style.width = (p / q.goal * 100) + '%';
  $('qtSub').textContent = `${L.name} · Step ${qi + 1} of ${L.quests.length} · ${q.name}`; $('qtHint').textContent = q.hint;
  if (qtLast !== q.id + '|' + num) {
    const same = qtLast.split('|')[0] === q.id; $('qtNum').textContent = num;
    if (qtLast) { if (same) { el.classList.remove('bump'); el.getBoundingClientRect(); el.classList.add('bump'); } qtShow(); }   // went up, or a new step started
  }
  qtLast = q.id + '|' + num;
}
/* About how long until the next level at the pace you're going now (0.1.70s). 2x XP only counts for as long as it lasts */
const slimNow = matchMedia('(max-width: 559px)');   // regular phones: the closed bar's XP and time go under the bar
function nextLvlSecs() {
  const l = lvl(), a = action(), sk = S.act.skill; if (!S.on || l.max || !a) return 0;
  const run = a.dun && dunRun(sk), per = run ? run.t : a.hp ? killTime(a, sk) : swingsFor(a, sk) * swingT(sk), base = (run ? run.x : a.xp * xpGapK(a, sk)) * (1 + (mods(sk).xp || 0)) * (a.hp ? 1 : successFor(a, sk)) / per;
  if (!(base > 0) || !isFinite(base)) return 0;
  const t = (l.next - l.into) / base; return typeof boostSecs === 'function' ? boostSecs(t, sk) : t;
}
/* Storybook look: the closed bar says what you're doing in full when it fits ("Chopping Oak tree"), and just what you're working on when it doesn't. It never slides */
const isUi3 = () => document.documentElement.classList.contains('ui3');
const nowShort = a => { const n = (a.drop === 'favor' ? a.name.replace(/^Offer /, '') : /^Cooking /.test(a.doing || '') ? a.doing.slice(8) : a.title || a.name).trim(); return n[0].toUpperCase() + n.slice(1); };
function nowName(full, short) {
  const el = $('nowTxt'); if (!isUi3() || full === short) { el.textContent = full; el.classList.remove('tight'); return; }
  el.innerHTML = `<span class="fl">${full}</span><span class="sh${short.length > 14 ? ' lg' : ''}">${short}</span>`;   // nowFit picks one once the XP next to it is written
}
let fitKey = '';
function nowFit(name) {
  const el = $('nowTxt'), n = $('now'), k = [name, innerWidth, n.className.includes('compact'), $('nowXp').textContent.length, el.parentElement.clientWidth, $('nowXp').offsetWidth, document.fonts?.status].join('|'); if (k === fitKey) return;
  el.classList.remove('tight'); if (!el.offsetParent) return; fitKey = k;
  const i = el.querySelector('.fgt>span') || el; const r = document.createRange(); r.selectNodeContents(i); if (n.classList.contains('compact') && r.getBoundingClientRect().width > i.getBoundingClientRect().width + .5) el.classList.add('tight');
}
const nowAgain = () => { fitKey = ''; if (booted && isUi3() && S?.act) rNow(); };   // booted: the fonts can be in before the rest of the game is (0.1.119r)
addEventListener('resize', () => setTimeout(nowAgain, 250));
document.fonts?.addEventListener?.('loadingdone', nowAgain);   // measured again once the fonts are in
function rNow() {
  const l = lvl(), sk = skill();
  morph($('nowIcon'), skillIcon(sk));
  const a = action(), broke = !S.on && a.inputs && canMake(a) < 1;   // a recipe you can't afford: can't resume, just say why
  const have = broke && onceWhy(a) === 'have', fresh = !(S.stats.acts?.logging > 0) && !(S.qstep > 0);
  nowName(broke ? have ? `${a.name} finished` : `Out of materials for ${a.name}` : S.on ? `${a.doing || `${sk.verb} ${a.name}`}` : fresh ? 'Ready to begin' : `${sk.name} is paused`,
    broke ? have ? 'Finished' : 'Out of materials' : S.on ? nowShort(a) : fresh ? 'Ready to begin' : 'Paused');
  const eta = broke ? 0 : nextLvlSecs(), left = eta ? ` · ${eta < 60 ? '<1m' : `~${dur(eta)}`}` : '';
  const xpTxt = l.max ? 'Max level' : eta && slimNow.matches ? `${eta < 60 ? '<1m' : `~${dur(eta)}`} to ${l.L + 1}` : `${fmt(l.into)} / ${fmt(l.next)}${slimNow.matches ? '' : ' XP'}${left}`;
  if ($('nowXp').textContent !== xpTxt) $('nowXp').textContent = xpTxt;   // the closed bar
  $('nowSub').textContent = l.max ? 'Max level' : `${fmt(l.into)} / ${fmt(l.next)} XP to level ${l.L + 1}${left}`;   // the opened one
  $('nowNext').textContent = nextUnlock(sk.id);
  $('nowLv').textContent = l.L; $('nowXp').dataset.l = $('nowSub').dataset.l = `Lv ${l.L}`;   // phones: the level is in the line under the bar (0.1.116)
  /* Pause / resume button: pause bars while working, a play triangle while paused */
  const pb = $('nowPause');
  pb.innerHTML = S.on ? '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1.3"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.3"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.9l10.7-6.8a1 1 0 0 0 0-1.8L9.5 4.3A1 1 0 0 0 8 5.2z"/></svg>';
  pb.setAttribute('aria-label', S.on ? `Pause ${sk.name}` : `Resume ${sk.name}`);
  pb.disabled = broke; pb.classList.toggle('play', !S.on);
  $('now').dataset.skill = sk.id;
  const failing = S.on && !broke && typeof failUntil !== 'undefined' && performance.now() < failUntil;
  if (failing) nowName(failText, / got away$/.test(failText) ? failText : (/^(Caught|Spotted|Burnt|No luck|Failed)/.exec(failText) || ['Failed'])[0]);
  $('now').classList.toggle('failed', failing);
  if (!S.on) setFill(0);
  foeKey = ''; $('now').classList.remove('foehp', 'dead');
  if (S.on && isCombat(sk.id) && !broke) foeBar();   // fighting: the bar is the enemy's health
  else if (isUi3()) nowFit($('nowTxt').textContent);
  rNowTab();
}
/* The menu tab for what you're training: its icon and name. Tap it to go there.
   When nothing is being trained it says Idle, greyed out, and can't be tapped. */
let nowTabKey = '';
function rNowTab() {
  const sk = skill(), key = S.on ? sk.id : 'idle';
  if (key !== nowTabKey) {
    nowTabKey = key;
    morph($('nowTabIc'), S.on ? skillIcon(sk) : picIcon('art/story/ic-clock.webp'));
    const lb = $('nowTab').querySelector('.lbl'), name = S.on ? sk.name : 'Idle';
    if (lb) lb.textContent = name;
    $('nowTab').title = name; $('nowTab').setAttribute('aria-label', S.on ? `Training ${sk.name}: open it` : 'Idle: not training anything');
    $('nowTab').classList.toggle('idle', !S.on); $('nowTab').disabled = !S.on;
  }
  rTabSel();
}
/* Redraw without blinking: put new markup into an element by changing only what differs.
   Pictures, buttons and rows that didn't change are kept as they are, so images never reload and flash. */
/* 0.1.101c: facts written as "4 XP · 2.2s · 75% success" stay whole: a line only ever breaks after a dot, never inside a short fact
   ("Lasts ~4h / 13m") and never with the dot left alone at the start of a line. Longer pieces (sentences) still wrap as usual.
   Everything drawn through morph, the item sheets and Welcome back goes through here */
const NB = '\u00a0';
const glue = h => typeof h !== 'string' || !h.includes(' · ') ? h : h.replace(/>([^<>]* · [^<>]*)</g, (m, t) => '>' + t.split(' · ').map(p => p.length <= 20 ? p.replace(/(\S) (?=\S)/g, '$1' + NB) : p).join(NB + '· ') + '<');
if (typeof Element !== 'undefined') { const P = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');   // (the server runs this file too, without a page)
  for (const id of ['sheetBody', 'away']) if ($(id)) Object.defineProperty($(id), 'innerHTML', { configurable: true, get() { return P.get.call(this); }, set(h) { P.set.call(this, glue(h)); } }); }
/* The same for a row of facts, where the dot goes away at the end of a line */
const dots = (...l) => `<span class="xpp"><span>${l.filter(Boolean).map(x => `<span>${x}</span>`).join('')}</span></span>`;
function morph(el, html) {
  if (!el) return; html = glue(html);
  const t = document.createElement(el.tagName === 'TBODY' ? 'table' : 'div'); t.innerHTML = html;
  syncKids(el, t);
}
function morphOuter(el, html) {   // the same, for an element and its own attributes
  if (!el) return; const t = document.createElement('div'); t.innerHTML = glue(html); const y = t.firstElementChild; if (!y) return;
  for (const at of [...el.attributes]) if (!y.hasAttribute(at.name)) el.removeAttribute(at.name);
  for (const at of [...y.attributes]) if (el.getAttribute(at.name) !== at.value) el.setAttribute(at.name, at.value);
  syncKids(el, y);
}
function syncKids(a, b) {
  const an = [...a.childNodes], bn = [...b.childNodes];
  for (let i = 0; i < bn.length; i++) {
    const x = an[i], y = bn[i];
    if (!x) { a.append(y); continue; }
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName || (x.nodeType === 1 && x.id !== y.id)) { a.replaceChild(y, x); continue; }
    if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
    if (x === document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(x.nodeName)) continue;   // never under your finger while typing
    if (x._mqA) y.classList.add('mq');   // a sliding label keeps sliding
    for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
    for (const at of [...y.attributes]) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
    if (x.nodeName === 'svg' || x.nodeName === 'SVG') { if (x.innerHTML !== y.innerHTML) x.innerHTML = y.innerHTML; continue; }
    syncKids(x, y);
  }
  for (let i = an.length - 1; i >= bn.length; i--) an[i].remove();
}
/* Which tab is lit: the training tab on the screen of the skill you're training, Skills on any other skill */
function rTabSel() {
  const tab = stageView() ? (S.on && vs === S.act.skill ? 'now' : 'skills') : (view === 'guilds' || (['rankings', 'settings', 'inbox', 'events', 'journal', 'wiki', 'home', 'shop'].includes(view) && inMore(view))) && !document.querySelector('.tabs [data-tab=more]').hidden ? 'more' : view;   // pages in the More menu light up More (when More is shown)
  document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x.dataset.tab === tab));
}
/* Under the scene: one line saying what unlocks next (health and food here when Scenery is off) */
function rStatus() {
  $('gearLine').textContent = nextUnlock(vs);
  if (S.set.scene === false && isCombat(vs)) rSegs();
}
/* Health bars in the combat scene */
function rSegs() {
  if (!isCombat(vs)) return;
  const a = shown(), mine = S.act.skill === vs && S.on, hp = mine && downAt ? 0 : mine ? foe != null ? Math.max(0, foe) : foeStart(a) : a.hp, m = hpMax();
  $('mhpFill').style.width = (hp / a.hp * 100) + '%';
  $('mhpTxt').textContent = `${Math.ceil(hp)} / ${a.hp}`;
  $('phpTxt').textContent = `${Math.ceil(S.hp)} / ${m}`;
  $('phpFill').style.width = (S.hp / m * 100) + '%';
  if (S.set.scene === false) $('gearLine').textContent = `Health ${Math.ceil(S.hp)} / ${m}${S.set.autoEat === false ? '' : ` · Food: ${foods()[0] ? `${fmt(S.inv[foods()[0]])}× ${ITEMS[foods()[0]].short || ITEMS[foods()[0]].name}` : 'none'}`}`;
  /* Food button: the food auto-eat will use next, and how many */
  const f = foods()[0];
  if (typeof rWhet === 'function') { rWhet(); rAmmo(); }
  $('foodBtn').innerHTML = S.set.autoEat === false ? '<span>Food:</span> <b>Off</b>' : f ? `<span>Food:</span> ${itemIcon(f)}<b>${fmt(S.inv[f])}× ${ITEMS[f].short || ITEMS[f].name}</b>` : '<span>Food:</span> <b>None</b>';
}
const swingFor = sk => swingT(sk);
/* Total Lv at the top opens your profile */
function openStats() { openProfile('profile'); }
/* Too hurt to start a fight? (under 30% health) */
function tooHurt(sk) {
  if (archerWhy(sk)) { ammoPop(); return true; }   // no bow, or nothing to shoot
  if (!isCombat(sk) || S.hp >= hpMax() * .3) return false;
  toast(`Still resting: ${Math.floor(S.hp / hpMax() * 100)}% health. Ready in about ${Math.ceil((hpMax() * .3 - S.hp) / (hpMax() * REGEN_REST * devK()))}s`);
  return true;
}

/* ---------- Skills screen ---------- */
function skillCards(list) {
  return `<div class="grid">${list.map(s => {
    const ql = !!s.actions && !s.soon && !skillOpen(s.id);   // in the game, but the story hasn't reached it yet
    if (ql) return `<button class="sk soon qlock" data-sklock="${s.id}">
      <span class="row">${skillIcon(s)}<span class="lock">${LOCK}</span></span>
      <span><span class="nm">${s.name}</span><small class="d">${s.d}</small></span>
      <small class="qll">Unlocks after the quest <b>${skillLockQuest(s.id)?.name}</b></small></button>`;
    const live = !!s.actions && !s.soon, l = lvl(s.id), active = live && S.on && S.act.skill === s.id;
    return `<button class="sk${live ? (active ? ' on' : '') : ' soon'}${live && canUpgrade(s.id) ? ' dot' : ''}" ${live ? `data-skill="${s.id}"` : 'disabled'}>
      <span class="row">${skillIcon(s)}${live ? `<span class="lv"><small>Level</small><b>${l.L}</b></span>` : `<span class="lock">${LOCK}</span>`}</span>
      <span><span class="nm">${s.name}${live && active ? '<span class="vh">Active</span>' : ''}${live && typeof evTag === 'function' ? evTag(s.id) : ''}</span>${live ? '' : `<small class="d">${s.d}</small>`}</span>
      ${live ? '' : '<span class="soonlbl">Coming soon</span>'}<span${live ? ' class="skbar"' : ' hidden'}><span class="mini"><i style="width:${l.into / l.next * 100}%"></i></span>${live ? `<span class="xpl">${l.max ? '<span>Max level</span>' : `<span>${fmt(l.into)} / ${fmt(l.next)} XP</span><span>Lv ${l.L + 1}</span>`}</span>` : ''}</span>
    </button>`;
  }).join('')}</div>`;
}
/* 0.1.115c: your fighting stats, above the combat skills. Each line is raised by the skill beside it. Tap it for your Equipment, which shows what each piece adds */
const csStyle = () => hpStyle();
function combatPanel() {
  const open = SKILLS.filter(s => s.group === 'combat' && s.actions && !s.soon && skillOpen(s.id)); if (!open.length) return '';
  const sk = csStyle(), P = x => `${+(x * 100).toFixed(1)}%`, n = luckN(), row = (id, cells) => `<span class="csrow">${skillIcon(SKILL[id])}${cells.map(([k, v]) => `<span><small>${k}</small><b>${v}</b></span>`).join('')}</span>`;
  return `<button class="cstat" data-cseq="${sk}" aria-label="Your combat stats. Tap to see your Equipment"><span class="cshp"><span><small>Health</small><b id="csHp">${Math.ceil(S.hp)} / ${hpMax()}</b></span><span class="mini"><i id="csHpBar" style="width:${S.hp / hpMax() * 100}%"></i></span></span>
    ${row('strength', [['Attack', fmt(attackOf(sk))], ['Defense', fmt(defenseOf(sk))]])}${row('dexterity', [['Accuracy', fmt(Math.round(accuracyOf(sk)))], ['Critical chance', P(critChance(sk))]])}${row('spirit', [['Critical damage', P(critMult(sk))], ['Luck', P(n / (n + 1))]])}
    ${open.length > 1 ? `<small class="csnote">With your ${SKILL[sk].name} gear</small>` : ''}</button>`;
}
if (navigator.userAgent !== 'server') $('p-skills').addEventListener('click', e => { if (e.target.closest('[data-cstats]')) { S.set.cstats = !S.set.cstats; rSkills(); save(); } });
if (navigator.userAgent !== 'server') setInterval(() => { const e = view === 'skills' && $('csHp'); if (!e) return; const t = `${Math.ceil(S.hp)} / ${hpMax()}`; if (e.textContent !== t) { e.textContent = t; $('csHpBar').style.width = S.hp / hpMax() * 100 + '%'; } }, 500);
function rSkills() {
  const tip = S.tipDone ? '' : `<div class="tip"><b>Welcome to ${GAME_NAME}!</b><span>Pick a skill and your character gets to work. They keep going while you're away for up to 8 hours. Follow the quest guide to learn your way around. The first tab in the menu always takes you to the skill you're training, and you can tap any item to see what it does.</span><button class="btn gold" data-tip="1">Got it</button></div>`;
  /* 0.1.101c: no quest box here any more: the current quest is in the bar at the top (second page) and in the Journal */
  morph($('p-skills'), (typeof evNowStrip === 'function' ? evNowStrip() : '') + tip + (typeof acctPromptHTML === 'function' ? acctPromptHTML() : '') + (() => {   /* live skills by type, then everything not out yet in its own section */
    const live = s => s.actions && !s.soon, soon = SKILLS.filter(s => !live(s)).sort((a, b) => (b.group === 'combat') - (a.group === 'combat'));   // combat styles first, like above
    const cs = combatPanel(), up = !!S.set.cstats;   // hidden until you open it
    return `<h2>${cs ? `<button class="cshead" data-cstats="1" aria-expanded="${up}" aria-label="Combat Skills. ${up ? 'Hide' : 'Show'} your combat stats">Combat Skills${CHEV}</button>` : 'Combat Skills'}</h2>${up ? cs : ''}${skillCards(SKILLS.filter(s => live(s) && s.group === 'combat'))}<h2 style="margin-top:22px">Non-Combat Skills</h2>${skillCards(SKILLS.filter(s => live(s) && s.group !== 'combat'))}`
      + (soon.length ? `<h2 style="margin-top:22px">Coming in a Future Update</h2>${skillCards(soon)}` : '');
  })());
}

/* ---------- a skill's or combat style's own screen: what you can do, with an Equipment button beside it (0.1.71) ---------- */
/* 0.1.110: says so while a skill still has its quick start */
function quickStrip(sk) { const L = lvl(sk).L, q = Math.round(quickAt(sk, L) * 100); return q ? `<div class="qkstrip"><b>Quick start: +${q}% XP</b><small>${L < QUICK_FULL ? `Until level ${QUICK_FULL}` : `Fades out by level ${QUICK_END}`}</small></div>` : ''; }
function rSkill() {
  const sk = SKILL[vs], up = eqUps(vs).length, cls = !up && canUpgrade(vs) ? ' dot' : '';
  const eq = `<button class="eqbtn${cls}" data-eqopen="${vs}" aria-haspopup="dialog">${EQ_IC}<span>Equipment</span>${up ? EQ_UP : ''}</button>`;
  /* The storybook look: the same two tabs in every skill (what you can do, and Equipment) on top of one panel; groups like Bars and Weapons are a row inside it. News strips go above the tabs */
  if (isUi3()) { morph($('p-trees'), (typeof evStrip === 'function' ? evStrip(vs) : '') + quickStrip(vs) + `<div class="seg eqseg"><button data-sub="actions" aria-selected="true">${sk.actionsLabel}</button>${eq}</div><div class="tpanel">` + (sk.id === 'faith' ? faithPanelHTML() : '') + actionsHTML() + '</div>'); if (stageView() && sceneOf !== sceneKey()) { rScene(); fitView(); } return; }
  morph($('p-trees'), (sk.gear === 'none' ? `<div class="eqsolo">${eq}</div>` : `<div class="seg eqseg"><button data-sub="actions" aria-selected="true">${sk.actionsLabel}</button>${eq}</div>`) + (typeof evStrip === 'function' ? evStrip(vs) : '') + quickStrip(vs) + (sk.id === 'faith' ? faithPanelHTML() : '') + actionsHTML());
}
/* A name with its (i): the icon stays with the last word */
const named = n => { const i = n.lastIndexOf(' ') + 1; return `${n.slice(0, i)}<span class="nmi">${n.slice(i)}${INFO}</span>`; };
/* A recipe's ingredients: icon, amount needed, and how many you have */
/* The storybook look: what you need is plain text under the name, a small picture and words. Fishing says its tool too */
const haveN = n => n >= 1000 && n < 1e4 ? Math.floor(n / 100) / 10 + 'k' : fmt(n);   // 3.1k from 1,000, never rounded up: what you have, beside what you need
const needHTML = (a, sk) => { const have = a.tool && S.inv[a.tool] > 0, fish = sk === 'fishing';
  return (fish && a.tool ? `<span class="nd${have ? '' : ' short'}" data-item="${a.tool}">${itemIcon(a.tool)}<small>${ITEMS[a.tool].name}</small>${have ? '' : `<button class="getpill" data-gothere="${sourcesOf(a.tool).find(x => x.go)?.go || 'shop'}" aria-label="Get a ${ITEMS[a.tool].name}">Get tool ›</button>`}</span>` : '')
    + Object.entries(a.inputs || {}).map(([id, q]) => { const short = (S.inv[id] || 0) < q, n = q > 1 ? plural(id, q).replace(/^./, x => x.toUpperCase()) : ITEMS[id].name;
      return `<span class="nd ing${short ? ' short' : ''}" data-item="${id}">${itemIcon(id)}<span class="ndt"><b data-inv="${id}" data-q="${q}" data-k="1">${haveN(S.inv[id] || 0)}</b> <small>${fish ? '' : `/ ${q} `}${fish ? n.toLowerCase() : n}</small></span>${short ? `<button class="getpill" data-getmore="${id}" aria-label="Get more ${n}">Get more ›</button>` : ''}</span>`; }).join(''); };
/* The storybook look, Pickpocketing: what you can get, as pictures under the name, from the most common to the rarest: the coins with how many, then the goods. Tap one to see it */
const stealHTML = a => { const c = a.range && coinRange(a, vs).map(fmt).join('–'), L = a.hp ? [{ id: a.drop, p: 1 }, ...[...(a.extra || [])].sort((x, y) => y.p - x.p)].filter(e => ITEMS[e.id]) : a.pool ? [...a.pool].sort((x, y) => y[1] - x[1]).map(([id]) => ({ id })) : [...(a.extra || [])].sort((x, y) => y.p - x.p);
  return `<span class="nds drs">${c ? `<span class="dr drc" title="${c} coins">${COIN}<b>${c}</b></span>` : ''}${L.map(e => `<span class="dr" data-item="${e.id}" title="${ITEMS[e.id].name}${e.p < .01 ? ' (rare)' : ''}">${itemIcon(e.id)}</span>`).join('')}</span>`; };
const ingHTML = a => Object.entries(a.inputs).map(([id, q]) => { const short = (S.inv[id] || 0) < q;
  return `${short ? '<span class="ingp">' : ''}<span class="ing${short ? ' short' : ''}" data-item="${id}" title="${ITEMS[id].name}">${itemIcon(id)}<b data-inv="${id}" data-q="${q}">${fmt(S.inv[id] || 0)}</b><small>/ ${q}</small></span>${short ? `<button class="getpill" data-getmore="${id}" aria-label="Get more ${ITEMS[id].name}">Get more ›</button></span>` : ''}`; }).join('');   // have / need, and a Get more right beside anything you're short of
/* Which of a card's materials (and its tool) you're short of: when this changes, the card redraws so the Get more pills match */
const actSkill = a => a._sk || (a._sk = SKILLS.find(s => s.actions?.includes(a))?.id || S.act.skill);
const shortSig = a => (!a.hp && needTool(actSkill(a), a) ? 't' : '') + Object.entries(a.inputs || {}).map(([id, q]) => (S.inv[id] || 0) < q ? 1 : 0).join('');
function actionRow(a, sk, L, active) {
  const why1 = a.once || a.recipe ? onceWhy(a) : '', soon = !!a.soon, lock = soon || !!a.disabled || L < a.lvl || !!why1, cur = active && a.id === S.act.action, away = a.lvl - L;   // soon: coming in a future update
  const m = mods(vs), p = successFor(a, vs), per = 3600 * p / (swingsFor(a, vs) * swingFor(vs)), recipe = !!a.inputs, can = recipe ? canMake(a) : Infinity;
  const gold = a.base != null && (a.base + Math.max(0, L - a.lvl) * .01 >= a.max || (a.maxAt && L >= a.maxAt) || pct(p) === '100%');   // the success chance is gold once your level can't raise it, or it's at 100% with your gear (0.1.105b)
  const dr = a.hp && drainOf(a, vs);
  const u3 = typeof document !== 'undefined' && document.documentElement.classList.contains('ui3'), nd = u3 && !lock && (recipe || vs === 'fishing');   // nd: the storybook look's own card for things that need something
  const parts = dots, qk = 1 + quickAt(vs, L);   // qk: the quick start is part of what a card shows (0.1.110)
  const xpT = [`${fmt(Math.round(a.xp * qk))} XP`, `${+(swingsFor(a, vs) * swingFor(vs)).toFixed(1)}s`];   // what one go gives and how long it takes, with your speed bonuses
  // each part stays whole, with dots only between parts on the same line
  const gk = xpGapK(a, vs);   // 0.1.85b: less XP from monsters far below you
  const info = a.hp ? parts(`${fmt(a.hp)} HP`, gk < 1 ? `${fmt(Math.round(a.xp * gk * qk))} XP <span class="xpcut">−${Math.round((1 - gk) * 100)}%</span>` : `${fmt(Math.round(a.xp * qk))} XP`)   // hit chance: in the monster's details (0.1.85c)
    : a.steal && isUi3() && !lock ? parts(...xpT, `<span class="succ${gold ? ' max' : ''}">${pct(p)} success</span>`)   // the storybook look: what you get is in pictures under the name (stealHTML)
    : a.steal ? parts(a.range ? `${coinRange(a, vs).map(fmt).join('–')} coins${a.gives ? `, ${a.gives}` : ''}` : a.gives || 'Cooked food', ...xpT, `<span class="succ${gold ? ' max' : ''}">${pct(p)} success</span>`)   // 0.1.100
    : a.drop === 'favor' ? parts(`+${a.qty} Favor`, ...xpT)
    : a.qty || madeTwice(a, m) ? parts(`Makes ${(a.qty || 1) * (madeTwice(a, m) ? 2 : 1)}`, ...xpT)
    : a.tool ? `${parts(...xpT, `<span class="succ${gold ? ' max' : ''}">${pct(p)} success</span>`)}${nd && vs === 'fishing' ? '' : `<span class="needs${S.inv[a.tool] > 0 ? '' : ' miss'}">Needs: ${ITEMS[a.tool].name}${a.inputs ? Object.keys(a.inputs).map(id => ` + ${ITEMS[id].name}`).join('') : ''}</span>${S.inv[a.tool] > 0 || L < a.lvl ? '' : ` <button class="getpill" data-gothere="${sourcesOf(a.tool).find(x => x.go)?.go || 'shop'}" aria-label="Get a ${ITEMS[a.tool].name}">Get tool ›</button>`}`}`
    : a.base != null && a.base >= 1 ? parts(...xpT, 'never fails')
    : a.base != null ? parts(...xpT, `<span class="succ${gold ? ' max' : ''}">${a.fail ? p >= 1 ? 'never burns' : `${pct(p)} won't burn` : `${pct(p)} success`}</span>`)
    : parts(...xpT);
  /* Everything it can drop, with how many you have */
  const badge = id => lock ? '' : `<span class="icn${S.inv[id] ? '' : ' zero'}" title="You have ${fmt(S.inv[id] || 0)} ${plural(id, 2)}" data-have="${id}">${fmt(S.inv[id] || 0)}</span>`;
  /* Monsters: a row of what they drop along the bottom, each with how many you have (tap the card for chances) */
  const stl = (a.steal || a.hp) && isUi3() && !lock && !soon;   // what you get, in pictures under the name. Monsters too (0.2.00a)
  const loot = a.hp && !isUi3() ? `<span class="loot" aria-label="Drops">${[a.drop, ...(a.extra || []).map(e => e.id)].filter(id => ITEMS[id]).map(id => { const ex = (a.extra || []).find(e => e.id === id), rare = ex && ex.p < .01;
    return `<span class="lt${rare ? ' rare' : ''}" title="${ITEMS[id].name}${rare ? ' (rare)' : ''}">${itemIcon(id)}${badge(id)}</span>`; }).join('')}</span>` : '';
  const safe = a.hp ? `<span class="succ safe${dr <= 0 ? ' max' : ''}">${dr <= 0 ? 'Safe to idle' : `Lasts ~${dur((hpMax() + foodHp()) / dr)}`}</span>` : '';
  const rate = dots(a.range && `${fmt(per * dropWorth(a, vs) * (typeof evShare === 'function' ? 1 + evShare('loot', vs) : 1))} coins/hr`, safe, a.hp && `${fmt(per)} kills/hr`, `${fmt(per * a.xp * gk * (1 + m.xp) * (typeof xpBoostMult === 'function' ? xpBoostMult(vs) : 1))} XP/hr`, recipe && can > 0 && (!nd || cur) && `<span class="lasts" data-lasts="${a.id}">${lastsTxt(a)}</span>`) + (recipe ? `<span data-can="${a.id}" hidden>can make ${fmt(can)}</span>` : '');
  /* Play to start, pause while it's the one you're doing (tap to pause) */
  const btn = cur && S.on ? `<button class="btn ibtn pz" data-pause="1" aria-label="Pause ${sk.verb.toLowerCase()} ${a.name}">${PAUSE_IC}</button>`
    : a.disabled ? `<button class="btn ghost lkbtn soonbtn" disabled aria-label="Disabled for now">${LOCK}Disabled</button>`
    : soon ? `<button class="btn ghost lkbtn soonbtn" disabled aria-label="Coming soon">${LOCK}Soon</button>`
    : why1 === 'have' ? (a.drop === 'hunter_quiver' ? '<button class="btn gold" data-quiver="1">View</button>' : '<span class="pill ok">✓ Made</span>')
    : why1 === 'recipe' && sideShown(sideOf(a.recipe)) ? '<button class="btn" data-sidego="1">Quest</button>'
    : lock ? `<button class="btn ghost lkbtn" disabled aria-label="Unlocks at level ${a.lvl}">${LOCK}Lv ${a.lvl}</button>`
    : (!a.hp && needTool(sk, a)) || (recipe && can < 1) ? `<span class="missing" role="status">Missing<br>${!a.hp && needTool(sk, a) && !(recipe && can < 1) ? 'tool' : 'items'}</span>`   // not a button: the Get more pills beside what's missing take you there
    : `<button class="btn ibtn" data-act="${a.id}" aria-label="${a.hp ? 'Fight' : a.steal ? 'Steal from' : vs === 'fishing' ? 'Catch' : recipe ? 'Make' : 'Start'} ${a.name}">${PLAY_IC}</button>`;
  const lvb = lock ? '' : `<span class="icl" title="Level ${a.lvl}">Lv ${a.lvl}</span>`;   // the level it needs (locked cards say it on their button)
  const icon = soon ? (a.look?.stall || a.look?.mark ? `<div class="ic soonart">${miniTarget(a.look)}</div>` : '<div class="ic qic soonic">?</div>') : recipe ? rIcon(a.drop).replace(/<\/div>$/, lvb + badge(a.drop) + '</div>') : a.hp ? `<div class="ic">${miniTarget(a.look)}${lvb}</div>` : `<div class="ic">${miniTarget(a.look)}${lvb}${a.steal ? '' : badge(a.drop)}</div>`;
  const sp = nd || isUi3() && !lock && !soon && !a.disabled && !why1;   // storybook: every card is split by the line, name and needs on the left, what it gives on the right
  return `<div data-card="${a.id}" data-ss="${shortSig(a)}" class="card actc${!soon && !a.disabled && !why1 ? ' two' : ''}${sp ? ' rec' : ''}${cur ? ' cur' : ''}${lock ? ' locked' : ''}${why1 === 'have' || (why1 === 'recipe' && sideShown(sideOf(a.recipe))) ? ' lit' : ''}${a.hp ? ' tapcard' : ''}"${soon ? '' : recipe ? ` data-item="${a.drop}"` : ''}${a.hp ? ` data-mon="${a.id}"` : ''}${!a.hp && !recipe && !soon ? ` data-node="${a.id}"` : ''}>${icon}
    <div>${sp ? `<div class="lc"><b>${named(a.name)}</b>${nd ? `<span class="nds">${needHTML(a, vs)}</span>` : stl ? stealHTML(a) : ''}</div><div class="rc">` : `<b>${soon ? a.name : named(a.name)}</b>`}<small>${soon ? dots(a.name !== 'Coming soon' && '<b class="soontag">Coming soon</b>', `Level ${a.lvl}`) + (a.note || '') : a.disabled ? 'Disabled for now: only swords can be used in fights' : why1 === 'have' ? `You have it. ${pct(quiverBack())} of your ammo comes back` : why1 === 'recipe' ? `Crafting level ${a.lvl}. The recipe comes from the side quest ${sideOf(a.recipe).name}` : lock ? `${away} level${away > 1 ? 's' : ''} away` : info}</small>
    ${recipe && !lock && !nd ? `<span class="ings">${ingHTML(a)}${ITEMS[a.drop]?.heal ? `<span class="heal" title="Heals ${ITEMS[a.drop].heal} health">${HEART}+${ITEMS[a.drop].heal} HP</span>` : ''}</span>` : nd && ITEMS[a.drop]?.heal && vs === 'cooking' ? `<span class="heal" title="Heals ${ITEMS[a.drop].heal} health">${HEART}+${ITEMS[a.drop].heal} HP</span>` : ''}
    ${soon || a.disabled || why1 ? '' : lock ? `<span class="mini lockbar"><i style="width:${Math.min(100, S.skills[vs].xp / xpTo(a.lvl) * 100)}%"></i></span>` : `<small class="rate">${a.once ? 'You only make this once' : rate}</small>`}${a.once && recipe && !lock ? `<span data-can="${a.id}" hidden>can make ${fmt(can)}</span>` : ''}${!lock && a.drop && ITEMS[a.drop]?.disabled ? '<small class="noeq">Can\'t be equipped yet</small>' : ''}${sp ? '</div>' : ''}${loot}</div>${lock ? btn : `<span class="abtns">${qaddBtn(vs, a, a.name)}${btn}</span>`}</div>`;
}
/* After each drop: refresh the counts in the open list without redrawing it (so taps aren't lost).
   Only redraw when a recipe becomes possible or impossible to make. */
/* Recipes: how long your materials keep it going (the same sum the away catch-up uses) */
function lastsTxt(a) { const c = canMake(a); if (!c || c === Infinity) return ''; return `Lasts ~${dur(c * swingsFor(a, vs) * swingFor(vs))}`; }
function liveActions() {
  skovLive();
  if ($('dunBox')) morph($('dunBox'), dunBoxHTML());
  if (!stageView() || skillTab !== 'actions') return;
  const p = $('p-trees');
  p.querySelectorAll('[data-have]').forEach(e => { const n = S.inv[e.dataset.have] || 0; e.textContent = fmt(n); e.classList.toggle('zero', !n); });
  p.querySelectorAll('[data-inv]').forEach(e => { const id = e.dataset.inv, n = S.inv[id] || 0; e.textContent = e.dataset.k ? haveN(n) : fmt(n); (e.closest('.nd') || e.parentElement).classList.toggle('short', n < +e.dataset.q); });
  p.querySelectorAll('[data-lasts]').forEach(e => { const t = lastsTxt(SKILL[vs].actions.find(x => x.id === e.dataset.lasts)); if (e.textContent !== t) e.textContent = t; });
  let flip = false;
  p.querySelectorAll('[data-can]').forEach(e => {
    const a = SKILL[vs].actions.find(x => x.id === e.dataset.can), c = canMake(a), was = e.textContent !== 'can make 0';
    e.textContent = `can make ${fmt(c)}`;
    if (was !== c > 0) flip = true;
    const need = a.inputs; e.closest('.card').querySelectorAll('.ing').forEach((g, i) => { const [id, q] = Object.entries(need)[i]; g.classList.toggle('short', (S.inv[id] || 0) < q); });
  });
  p.querySelectorAll('[data-ss]').forEach(c => { const a = SKILL[vs].actions.find(x => x.id === c.dataset.card); if (a && shortSig(a) !== c.dataset.ss) flip = true; });   // one of two materials topped up: its Get more goes away
  if (flip) rSkill();
}
function actionsHTML() {
  const sk = SKILL[vs], L = lvl(vs).L, active = S.act.skill === vs;
  /* Skills with grouped recipes (Smithing) get a tab per group */
  if (isCombat(vs)) return stageHTML(sk, L, active);
  if (vs === 'jewel') return jewelHTML(sk, L, active);
  const groups = (sk.groupOrder || [...new Set(sk.actions.map(a => a.group || ''))]).filter(g => sk.actions.some(a => (a.group || '') === g && onceWhy(a) !== 'have'));   // a tab goes away once everything in it was made and can only be made once
  if (groups.length < 2) return `<div class="list">${sk.actions.map(a => actionRow(a, sk, L, active)).join('')}</div>`;
  /* each skill remembers its own tab (saved); otherwise open on the tab of what you're making */
  let tab = isUi3() ? tabNow(sk.id) : S.rtab?.[sk.id];
  if (!groups.includes(tab)) tab = (active && groups.includes(action().group) && action().group) || groups[0];
  const tabs = `<div class="seg segn" role="tablist" style="--n:${groups.length}">${groups.map(g => `<button data-rtab="${g}" aria-selected="${g === tab}">${g}</button>`).join('')}</div>`;
  let list = sk.actions.filter(a => (a.group || '') === tab), pick = '';
  /* Weapons and Armor: one metal at a time, picked from a dropdown (saved, and shared by both tabs since 0.1.72c) */
  if (METAL_TABS.includes(tab) && vs !== 'crafting') {
    const both = sk.actions.filter(a => METAL_TABS.includes(a.group)), metals = METALS.filter(m => both.some(a => metalOf(a) === m));
    let cur = S.rmetal?.all || S.rmetal?.Armor || S.rmetal?.Weapons;   // the last two: saves from when each tab had its own
    if (!metals.includes(cur)) { const now = active && METAL_TABS.includes(action().group) ? metalOf(action()) : null; cur = now || [...metals].reverse().find(m => both.some(a => metalOf(a) === m && a.lvl <= L)) || metals[0]; }
    list = list.filter(a => metalOf(a) === cur);
    pick = `<label class="sortby metalpick"><span>Material</span><select id="rMetal">${metals.map(m => { return `<option value="${m}"${m === cur ? ' selected' : ''}>${ITEMS['bar_' + m].name.replace(' bar', '')}</option>`; }).join('')}</select></label>`;
  }
  /* Crafting's armor: one set at a time, the same way */
  if (vs === 'crafting' && tab === 'Armor') {
    let cur = S.rset; if (!CRAFT_SETS.some(s => s.k === cur)) cur = (active && action().set) || [...CRAFT_SETS].reverse().find(s => s.lvl <= L)?.k || CRAFT_SETS[0].k;
    list = list.filter(a => a.set === cur);
    pick = `<label class="sortby metalpick"><span>Armor set</span><select id="rSet">${CRAFT_SETS.map(s => `<option value="${s.k}"${s.k === cur ? ' selected' : ''}>${s.name} (Lv ${s.lvl})</option>`).join('')}</select></label>`;
  }
  return tabs + pick + `<div class="list">${list.map(a => actionRow(a, sk, L, active)).join('')}</div>`;
}
/* 0.1.90d: Jewelcrafting: Gems | Jewelry, and under Jewelry a metal: Silver | Gold | Starmetal (Starmetal locked for now). Both saved */
const JEWEL_TABS = ['Gems', 'Jewelry'], JEWEL_SOON = ['Starmetal'];
function jewelHTML(sk, L, active) {
  const metals = JEWEL_METALS.map(m => m.name).filter(n => sk.actions.some(a => a.group === n));
  let tab = isUi3() ? tabNow('jewel') : S.rtab?.jewel, metal = S.rtab?.jewelMetal;
  if (!JEWEL_TABS.includes(tab)) tab = active && action().group !== 'Gems' && S.act.skill === 'jewel' ? 'Jewelry' : 'Gems';
  if (!metals.includes(metal)) metal = (active && S.act.skill === 'jewel' && metals.includes(action().group) && action().group) || metals[0];
  const top = `<div class="seg segn" role="tablist" style="--n:2">${JEWEL_TABS.map(g => `<button data-rtab="${g}" aria-selected="${g === tab}">${g}</button>`).join('')}</div>`;
  const sub = tab === 'Jewelry' ? `<div class="seg segn jmetals" role="tablist" aria-label="Metal" style="--n:${metals.length + JEWEL_SOON.length}">${metals.map(n => `<button data-jmetal="${n}" aria-selected="${n === metal}">${n}</button>`).join('')}${JEWEL_SOON.map(n => `<button class="jsoon" disabled title="Coming soon">${LOCK}${n}</button>`).join('')}</div>` : '';
  const list = sk.actions.filter(a => tab === 'Gems' ? a.group === 'Gems' : a.group === metal);
  return top + sub + `<div class="list">${list.map(a => actionRow(a, sk, L, active)).join('')}</div>`;
}
/* Combat: one place at a time (saved). Opens on the place you're fighting in. 0.1.80: a picture card for the place, and Change place opens all of them */
function stageHTML(sk, L, active) {
  let cur = S.mstage;
  if (!STAGES.some(s => s.id === cur)) cur = (active && action().stage) || STAGES[0].id;
  const st = STAGES.find(s => s.id === cur), list = sk.actions.filter(a => a.stage === cur && (!a.dev || S.set.dev));   // dev-only monsters need the Dev Menu
  const pick = `<button class="placecur" data-places="1" aria-label="${st.name}, change area"><span class="plimg"${st.bg ? ` style="background-image:url(${nightArt(st.bg)})"` : ''}></span><span class="plrow"><span><b>${st.name}</b><small>${placeSub(st, L)}</small></span><span class="plchg">Change area <span aria-hidden="true">›</span></span></span></button>`;
  /* Have raw meat but nothing cooked: point to Cooking */
  const raw = ['raw_chicken', 'raw_beef'].filter(r => S.inv[r] > 0), nudge = !allFoods().length && raw.length
    ? `<div class="card nudge"><span class="ic">${itemIcon(raw[0])}</span><div><b>Cook your ${raw.map(r => `${fmt(S.inv[r])} ${plural(r, S.inv[r])}`).join(' and ')}</b><small>Cooked food heals you during fights.</small></div><button class="btn" data-qgo="skill:cooking">Cook</button></div>` : '';
  if (st.dungeon) return nudge + pick + dunHTML();
  return nudge + pick + (list.length ? `<div class="list">${list.map(a => actionRow(a, sk, L, active)).join('')}</div>`
    : `<div class="card soonstage"><div><b>${st.name}</b><small>Monsters for levels ${st.lv} are coming soon.</small></div></div>`);
}
/* Places to fight (and Dungeons, later): what's there and whether you can fight it yet */
const placeMons = s => s.dungeon ? DUN_FOES : MONSTERS.filter(m => m.stage === s.id && !m.dev);
const placeNeed = s => s.soon ? 0 : s.dungeon ? CASTLE.lvl : Math.min(...placeMons(s).map(m => m.lvl));
function placeSub(s, L, two) {
  const n = placeMons(s).length;
  if (s.dungeon) { const t = !castleOpen() ? 'Dungeon · Opens in the story The Black Gate' : L < placeNeed(s) ? `Dungeon · Needs level ${placeNeed(s)}` : `Dungeon · ${DUN_ROOMS.length} rooms · Best at level ${CASTLE.best}`; if (!two) return t; return `<small>${t}</small><span class="plmons">${DUN_FOES.map(m => `<span class="plmon${L < placeNeed(s) ? ' dim' : ''}" title="${m.name}">${miniTarget(m.look)}</span>`).join('')}</span>`; }
  const r = `Lv ${s.lv.replace('-', '–')}`, st = s.soon ? 'Coming soon' : L < placeNeed(s) ? `Needs level ${placeNeed(s)}` : `${n} monster${n === 1 ? '' : 's'}`;
  if (!two) return `${r} · ${st}`;
  /* In the pop-up: the monsters who live there, small, instead of a count. Ones you can't fight yet are dimmed */
  return `<small>${r}</small>` + (s.soon ? '<small>Coming soon</small>' : `<span class="plmons">${placeMons(s).map(m => `<span class="plmon${L < m.lvl ? ' dim' : ''}" title="${m.name} · Lv ${m.lvl}${L < m.lvl ? ' (locked)' : ''}">${miniTarget(m.look)}${L < m.lvl ? LOCK : ''}</span>`).join('')}</span>`);
}
/* 0.1.101: the dungeon's own page: where you are, who's next, what they drop, and the Ebony gear found so far */
const minTxt = s => s < 90 ? `${Math.round(s)}s` : `${Math.round(s / 60)}m`;
function dunBoxHTML() {
  const sk = SKILL[vs], L = lvl(vs).L, a = CASTLE, story = !castleOpen(), lock = story || L < a.lvl, on = S.on && S.act.skill === vs && S.act.action === a.id, d = dunState(), R = dunAt(), runs = S.stats.targets.ebony || 0, k = Math.min(d.k, R.n);
  const run = dunRun(vs), xph = run.x / run.t * 3600 * (1 + (mods(vs).xp || 0)) * (typeof xpBoostMult === 'function' ? xpBoostMult(vs) : 1), food = Math.max(0, run.lost);
  const btn = lock ? `<button class="btn ghost lkbtn" disabled aria-label="${story ? 'Opens in the story' : `Unlocks at level ${a.lvl}`}">${LOCK}${story ? 'Story' : `Lv ${a.lvl}`}</button>` : on ? `<button class="btn ibtn pz" data-pause="1" aria-label="Pause the dungeon">${PAUSE_IC}</button>` : `<button class="btn ibtn" data-act="${a.id}" aria-label="Enter the Ebony Castle">${PLAY_IC}</button>`;
  const steps = DUN_ROOMS.map((r, i) => `<span class="dstep${i < d.room ? ' done' : i === d.room ? ' here' : ''}" title="${r.name}"><i>${i < d.room ? '✓' : r.foe === 'eb_king' ? '♛' : i + 1}</i></span>`).join('');
  return `<div class="card dcard${on ? ' cur' : ''}" data-card="${a.id}"><div class="dtop"><div class="ic">${miniTarget(R.look)}</div><div><small>Room ${d.room + 1} of ${DUN_ROOMS.length}</small><b>${R.name}</b><small>${foeOf(R).name}${R.n > 1 ? `s · ${k} of ${R.n} beaten` : ''}</small></div>${lock ? btn : `<span class="abtns">${qaddBtn(vs, a, 'the Ebony Castle')}${btn}</span>`}</div>
    <div class="dsteps">${steps}</div>
    <div class="dfacts"><span><small>One run</small><b>~${minTxt(run.t)}</b></span><span><small>XP per hour</small><b>${fmt(xph)}</b></span><span><small>Food per run</small><b>${food > 0 ? `${fmt(food)} HP` : 'None'}</b></span><span><small>Runs finished</small><b>${fmt(runs)}</b></span></div>
    <p class="dnote">${story ? `Opens in the story <b>The Black Gate</b>, once you've finished its quest <b>${QUESTS[CASTLE_QUEST].name}</b>. Best at ${sk.name} level ${a.best}.` : lock ? `Opens at ${sk.name} level ${a.lvl}. Best at level ${a.best}.` : `${L < a.best ? `Best at ${sk.name} level ${a.best}, so bring good armor and plenty of food. ` : ''}Runs repeat until you stop, also while you're away. If you're knocked out you keep everything and start again from room 1.`}</p></div>`;
}
/* 0.1.103c: what Ebony gear does in here, and how much of it you're wearing */
const ebPct = v => `${+(v * 100).toFixed(1)}%`;
function ebNote(sk) {
  const f = castleFx(CASTLE, sk), on = [f.dmg && `${ebPct(f.dmg)} more damage`, f.cut && `${ebPct(f.cut)} less damage taken`].filter(Boolean);
  return `<p class="dnote ebn">Stronger in the castle: an Ebony weapon hits <b>${ebPct(EB_DMG)} harder</b>, and each piece of Ebony armor takes off <b>${ebPct(EB_CUT)} more damage</b>.<br>${on.length ? `You're getting <b class="ebon">${on.join(' and ')}</b>.` : 'You aren\'t wearing any yet.'}</p>`;
}
function dunHTML() {
  const foe = f => { const gear = f.ebony; return `<div class="card tapcard" data-mon="${f.id}"><div class="ic">${miniTarget(f.look)}</div><div><b>${named(f.name)}</b><small><span class="xpp"><span><span>${fmt(f.hp)} HP</span><span>${fmt(Math.round(f.xp * xpGapK(f, vs)))} XP</span></span></span></small><small class="rate">Ebony gear: ${odds(gear)}</small>
    ${stealHTML({ hp: 1, drop: f.drop, extra: f.extra.filter(e => !EBONY_GEAR.includes(e.id)) })}</div></div>`; };
  const found = EBONY_GEAR.filter(id => S.everHad[id]).length;
  return `<div id="dunBox">${dunBoxHTML()}</div><h3 class="fh">Who's inside</h3><div class="list">${DUN_FOES.map(foe).join('')}</div>
    <h3 class="fh">Ebony gear <small>${found} of ${EBONY_GEAR.length} found</small></h3>${ebNote(vs)}<div class="dgear">${EBONY_GEAR.map(id => `<button class="dgi${S.everHad[id] ? '' : ' no'}" data-item="${id}" title="${ITEMS[id].name}" aria-label="${ITEMS[id].name}${S.everHad[id] ? '' : ', not found yet'}">${itemIcon(id)}</button>`).join('')}</div>`;
}
/* The next room: the scene fades in */
function dunMoved() {
  if (stageView() && vs === S.act.skill) { rScene(); if (S.set.fx && !S.set.low) { const f = document.createElement('div'); f.className = 'roomfade'; $('scene').append(f); setTimeout(() => f.remove(), 900); } }
  if ($('dunBox')) morph($('dunBox'), dunBoxHTML());
}
function openPlaces() {
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
  const sk = SKILL[vs] || SKILL.strength, L = lvl(sk.id).L, cur = STAGES.some(s => s.id === S.mstage) ? S.mstage : STAGES[0].id;
  const here = S.on && S.act.skill === sk.id ? action().stage : null;
  const card = s => { const story = s.dungeon && !castleOpen(), lock = s.soon || story || L < placeNeed(s);
    return `<button class="plcard${s.id === cur ? ' on' : ''}${lock ? ' lock' : ''}" data-place="${s.id}"${s.soon ? ' aria-disabled="true"' : ''}><span class="plimg${s.bg ? '' : ' plq'}"${s.bg ? ` style="background-image:url(${nightArt(s.bg)})"` : ''}>${s.bg ? '' : '?'}</span>${s.id === here ? '<span class="pltag">Fighting</span>' : lock && !s.soon ? `<span class="pltag dim">${story ? 'Story' : `Needs Lv ${placeNeed(s)}`}</span>` : ''}<b>${s.name}</b>${placeSub(s, L, 1)}</button>`; };
  $('sheetBody').innerHTML = `<div class="places"><div class="plhead"><b>Where to fight</b><button class="btn ghost" data-close="1">Close</button></div>
    <p class="plsec">Areas</p><div class="plgrid">${STAGES.filter(s => !s.dungeon).map(card).join('')}</div>
    <p class="plsec">Dungeons</p><div class="plgrid one">${STAGES.filter(s => s.dungeon).map(card).join('')}</div></div>`;
  $('sheet').hidden = false; $('sheetBody').scrollTop = 0;
}
/* The metal a recipe is made from: its first bar ingredient */
const METALS = ['bronze', 'iron', 'steel', 'mith', 'silver', 'moon', 'ember', 'star'], METAL_TABS = ['Weapons', 'Armor'];
const metalOf = a => (Object.keys(a.inputs || {}).find(id => id.startsWith('bar_')) || '').slice(4);
/* ---------- Equipment (0.1.71) ----------
   One pop-up for every skill: the character in the middle, a slot for each thing you can wear around them.
   Tap a slot to see what you own for it and what to get next. Opened from any skill's screen and from the Inventory. */
const EQ_IC = '<svg class="eqic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M8.5 4 4 6.5 3 12l3 .7V20h12v-7.3l3-.7-1-5.5L15.5 4a3.6 3.6 0 0 1-7 0z"/></svg>';
const EQ_UP = '<em class="equp" role="img" aria-label="You own something better to equip">▲</em>';
const LOCK_IC = '<svg class="eqic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg>';
let eqSk = 'strength', eqSlot = null, eqNew = [];   // which skill it shows, which slot's list is open, and the slots that just changed
const eqSkills = () => SKILLS.filter(s => s.actions && !s.soon && (skillOpen(s.id) || Object.keys(S.inv).some(id => S.inv[id] > 0 && ITEMS[id]?.slot && ITEMS[id].skill === s.id))).sort((a, b) => isCombat(b.id) - isCombat(a.id));   // combat first; also skills not open yet that you already have gear for
const EQ_SIDES = [['head', 'body', 'legs', 'waist', 'amulet'], ['mainHand', 'offHand', 'hands', 'ring']];   // 0.1.86: Amulet and Ring at the bottom   // left and right of the character; boots go under them
const EQ_TOOL = { logging: 'Axe', mining: 'Pickaxe', smithing: 'Hammer', fletching: 'Knife', fishing: 'Tool' };
const EQ_TITLE = { body: 'Body', head: 'Head', offHand: 'Shield', waist: 'Belt', legs: 'Legs', hands: 'Hands', feet: 'Feet', ring: 'Ring', amulet: 'Amulet' };
const eqName = (sk, slot) => slot === 'mainHand' ? (isCombat(sk) ? 'Weapon' : EQ_TOOL[sk] || 'Tool') : EQ_TITLE[slot];
const eqLabel = s => isCombat(s.id) ? s.gearName || s.name : s.name;
const eqAll = (sk, slot) => Object.keys(ITEMS).filter(id => { const it = ITEMS[id]; return (it.jewel ? JEWEL_SLOTS.includes(slot) : it.skill === sk) && it.slot === slot && !it.soon && !it.disabled; });
const eqGet = id => { const it = ITEMS[id]; return it.cost > 0 || !!it.drop || !!it.from; };   // can be bought, made or found (old starter pieces can't)
/* 0.1.102b: rings and amulets are judged by what they really do in this skill. Does its inscription work here at all? */
function blessWorks(b, sk) {
  const [kind, only] = (BLESS[b]?.kind || '').split(':'), c = isCombat(sk);
  return only ? only === sk : kind === 'xp' || kind === 'luck' ? true : kind === 'save' ? CRAFT_SKILLS.includes(sk) : kind === 'dbl' ? GATHER_SKILLS.includes(sk) : kind === 'gem' ? sk === 'mining' : c;
}
const JEWEL_W = { xp: 1, speed: 1, dbl: 1, acc: 1, save: 1, luck: .3, gem: .3, cut: 1, dmg: 1, regen: .2, accP: .5 };
function jewelWorth(id, sk) {
  const it = ITEMS[id], c = isCombat(sk), sure = !c && !!SKILL[sk].actions?.every(a => a.base >= 1), g = jewelBonus(it, sk); let t = 0;   // sure: never fails, so extra success does nothing
  for (const k in g) t += c && ['atk', 'def', 'acc'].includes(k) ? g[k] / 100 : k === 'acc' && sure ? 0 : g[k] * (JEWEL_W[k] ?? 1);
  if (it.insc && blessWorks(it.insc.b, sk)) t += it.insc.v * (JEWEL_W[BLESS[it.insc.b].kind.split(':')[0]] ?? 1);
  return t;
}
/* One you inscribed for another skill is meant for that skill, so it's never suggested here */
const jewelFits = (id, sk) => !ITEMS[id].jewel || (jewelWorth(id, sk) > 0 && (!ITEMS[id].insc || blessWorks(ITEMS[id].insc.b, sk)));
/* How good a piece is for its slot: armor by its defense, everything else by its tier. sk: the skill it would be worn in */
/* 0.1.103c: while you're in the Ebony Castle, Ebony gear counts with its bonus there: the weapon between Moonsilver and
   Emberforged, each armor piece as 4 more Defense (about what 1.5% is worth) */
const ebHere = id => isCombat(S.act.skill) && S.act.action === 'ebony' && EBONY_GEAR.includes(id);
const eqScore = (id, sk = eqSk) => { const it = ITEMS[id]; if (it.jewel) return jewelWorth(id, sk); return isCombat(it.skill) && it.slot === 'mainHand' ? rankHere(id) * 1000 + (it.stats?.atk || 0) : (isCombat(it.skill) ? ((it.stats?.def || 0) + (ebHere(id) ? 4 : 0)) * 1e7 : 0) + gearScore(it); };
/* Fight weapons (0.1.73): a better metal is an upgrade; another kind in the same metal is a choice. (Training gear: 0) */
const metalRank = id => ITEMS[id]?.skill === 'dexterity' ? 1 + Math.floor(ITEMS[id].req / 10) : FORGE_METALS.findIndex(m => m.k === weapMetal(id)) + 1;
const rankHere = id => metalRank(id) + (ebHere(id) ? 1.5 : 0);
const byBest = sk => (a, b) => eqScore(b, sk) - eqScore(a, sk);
/* The best thing you own and can use for a slot, if it beats what's there now */
function eqBetter(sk, slot) {
  const cur = loadout(sk)[slot];
  if (slot === 'offHand' && shieldless(loadout(sk).mainHand)) return null;
  const own = eqAll(sk, slot).filter(id => S.inv[id] > 0 && meetsReq(id) && !bySpot(ITEMS[id]) && !(ITEMS[id].jewel && id !== cur && (spareOf(id) < 1 || !jewelFits(id, sk))));   // a ring worn in another skill isn't free
  if (isCombat(sk) && slot === 'mainHand') {   // the best metal you own: your kind of weapon first, then one that keeps your hands as they are (so a shield stays on), then a sword
    const c = ITEMS[cur], like = id => (c?.wkind && ITEMS[id].wkind === c.wkind ? 4 : 0) + (shieldless(id) === shieldless(cur) ? 2 : 0) + (ITEMS[id].wkind === 'sword' ? 1 : 0);
    const w = own.sort((a, b) => rankHere(b) - rankHere(a) || like(b) - like(a))[0];
    return w && (!cur || rankHere(w) > rankHere(cur)) ? w : null;
  }
  const best = own.sort(byBest(sk))[0];
  return best && best !== cur && (!cur || eqScore(best, sk) > eqScore(cur, sk) + 1e-9) ? best : null;
}
const eqUps = sk => slotsOf(sk).map(s => eqBetter(sk, s.id)).filter(Boolean);
const bagUp = id => betterGear(id) || (!!ITEMS[id].slot && isCombat(ITEMS[id].skill) && !SKILL[ITEMS[id].skill]?.soon && eqBetter(ITEMS[id].skill, ITEMS[id].slot) === id);   // the Inventory's Upgrade tag

function openEquip(sk, slot = null) {
  if (!eqSkills().some(s => s.id === sk)) sk = eqSkills()[0].id;
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
  eqSk = sk; eqSlot = slot; eqNew = [];
  for (const id in ITEMS) { const it = ITEMS[id]; if (it.skill === sk && it.slot && it.cost > 0 && lvl(sk).L >= it.req && S.coins >= it.cost) S.seenUp[id] = 1; }   // the NEW tag is for things you can buy: seen now
  rEquip(); $('sheet').hidden = false; $('sheetBody').scrollTop = 0; rDots(); if (stageView()) rSkill();
}
function rEquip() { $('sheetBody').innerHTML = `<div class="eqm">${eqSlot ? eqPickHTML(eqSk, eqSlot) : eqMainHTML(eqSk)}</div>`; }
/* Where the character's middle is in each skill's art (measured), so they stand in the center of the pop-up; 62 leaves room above their hair */
const EQ_MID = { logging: 164, mining: 164, strength: 165, smithing: 164, fletching: 173, fishing: 178, cooking: 157 };   // Fishing and Cooking lean a little to keep the rod and the knees off the slots
/* The character as they look in this skill, standing still */
function eqHero(sk, who) {   // who: another player ({ gear, look })
  if (actHas(sk)) return heroActStill(sk, who);
  const bare = !SKILL[sk].heroBase && !ITEMS[loadout(sk).mainHand]?.look?.full;   // these skills' art comes with the tool in hand: without one, they stand empty-handed
  const art = bare ? layerHero([SKILL.mining.heroBase], SKILL.mining.heroRect) : heroSVG(sk);
  return `<svg class="eqhero" viewBox="${(EQ_MID[sk] || 164) - (sk === 'strength' && ITEMS[loadout(sk).legs]?.look?.part ? 60 : 56)} 62 112 148" aria-hidden="true">${art.replace(/<image id="panFood"[^>]*\/>/, '').replace('<g id="holdItem"></g>', '').replace(/class="frames"/g, 'x="0"')}</svg>`;
}
function eqTile(sk, slot) {
  const id = loadout(sk)[slot], nm = eqName(sk, slot), up = eqBetter(sk, slot), own = id && ITEMS[id];
  const ghost = !own && (eqAll(sk, slot).find(eqGet) || eqAll(sk, slot)[0]);   // an empty slot shows a faded picture of what goes there
  return `<button class="eqs${own ? '' : ' e'}${eqNew.includes(slot) ? ' new' : ''}" data-eqslot="${slot}"${own ? ` style="--rc:${rar(id).c}"` : ''} aria-label="${nm}: ${own ? own.name : 'empty'}${up ? '. You own something better' : ''}" title="${own ? own.name : nm}"><span class="iw">${own ? itemIcon(id) + handTag(id) : ghost ? itemIcon(ghost) : ''}</span>${own ? '' : `<small>${nm}</small>`}${up ? '<em aria-hidden="true">▲</em>' : ''}</button>`;
}
function eqStats(sk) {
  const m = mods(sk), P = v => `+${pct(v)}`;
  const act1 = S.act.skill === sk && S.act.action === 'ebony' ? CASTLE : null;   // in the castle, Ebony gear does more
  const rows = isCombat(sk) ? [['Damage range per hit', `${fmt(minHit(sk, act1))} to ${fmt(maxHit(sk, act1))}`], ['Attack speed', `${weaponSpd(sk)}s`], ['Damage reduction', `${+(cutFrom(act1, sk) * 100).toFixed(1)}%`]] : [];
  if (m.acc) rows.push(['Success chance', P(m.acc)]);
  if (m.speed) rows.push([`${SKILL[sk].name} speed`, P(m.speed)]);
  if (m.xp) rows.push([`${SKILL[sk].name} XP`, P(m.xp)]);
  if (m.hides) rows.push(['Leather from each hide', '2']);
  if (m.ammo2) rows.push([ammoWord().slice(3).replace(/^a/, 'A'), '2x']);
  if (m.loot2) rows.push(['Double loot', `${pct(m.loot2)} chance`]);
  if (m.dbl >= 1) rows.push(['Drops', '2x, every time']); if (m.dbl % 1) rows.push([m.dbl >= 1 ? 'One more on top' : 'Double drops', `${pct(m.dbl % 1)} chance`]);
  if (m.save) rows.push(['Keep your materials', `${pct(m.save)} chance`]);
  return rows.length ? rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('') : '<p>No bonuses yet. Better gear adds them.</p>';
}
function eqMainHTML(sk) {
  const has = slotsOf(sk).map(s => s.id), col = l => `<div class="eqcol">${l.filter(x => has.includes(x)).map(x => eqTile(sk, x)).join('')}</div>`;
  const auto = S.autoGearOwn ? `<button class="btn ghost eqauto${autoGearOn() ? ' on' : ''}" data-eqauto="1" aria-pressed="${autoGearOn()}">Auto-Equip: ${autoGearOn() ? 'On' : 'Off'}</button>` : `<button class="btn ghost" disabled>${LOCK_IC}Auto-Equip</button>`;
  const acts = `${sk === 'fishing' ? '<p class="eqnote">The right tool is equipped automatically at each fishing spot.</p>' : ''}<div class="eqacts">${auto}<button class="btn ghost" data-eqall="1">All Gear</button></div>${S.autoGearOwn ? autoGearOn() ? '<p class="eqnote"><button class="eqlink" data-autogear="1">Choose what Auto-Equip puts on</button></p>' : '' : '<p class="eqnote">Purchase the <button class="eqlink" data-eqshop="1">Auto-Equip upgrade in the Shop</button></p>'}`;
  return `<div class="eqtop"><b class="eqt">Equipment</b><label class="eqsk">${skillIcon(SKILL[sk])}<span>${eqLabel(SKILL[sk])}</span><svg class="eqcv" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <select id="eqPick" aria-label="Skill">${eqSkills().map(s => `<option value="${s.id}"${s.id === sk ? ' selected' : ''}>${eqLabel(s)}${eqUps(s.id).length ? ' ▲' : ''}</option>`).join('')}</select></label><button class="eqx" data-close="1" aria-label="Close">✕</button></div>
    <div class="eqst">${col(EQ_SIDES[0])}<div class="eqmid">${eqHero(sk)}${has.includes('feet') ? eqTile(sk, 'feet') : ''}</div>${col(EQ_SIDES[1])}</div>
    ${acts}<div class="eqb">${eqStats(sk)}</div>`;
}
/* What a piece gives, and how it compares with what's on now */
function eqGives(id, cur) {
  if (ITEMS[id]?.jewel) return jewelText(id, eqSk);   // 0.1.86
  const it = ITEMS[id], key = isCombat(it.skill) ? (it.slot === 'mainHand' ? 'atk' : 'def') : null, m = modsText(it.mods || {});
  const t = [key && it.stats?.[key] && `${key === 'atk' ? 'Attack' : 'Defense'} +${it.stats[key]}`, key === 'atk' && it.spd && `Attack speed ${it.spd}s`, m !== 'No bonus' && m].filter(Boolean).join(' · ') || 'No bonus', crit = (it.skill === 'dexterity' && it.stats?.acc ? ` · Accuracy +${it.stats.acc}` : '') + ((key === 'atk' || it.skill === 'dexterity') && it.stats?.crit ? ` · Critical chance +${pct(it.stats.crit)}` : '') + (it.skill === 'dexterity' && it.stats?.critDmg ? ` · Critical damage +${pct(it.stats.critDmg)}` : '');
  if (!cur || cur === id || (key === 'atk' && ITEMS[cur].spd !== it.spd)) return t + crit;   // weapons with different speeds can't be compared by Attack alone
  const val = x => (key ? ITEMS[x].stats?.[key] : ITEMS[x].mods?.acc) || 0, x = val(id) - val(cur);
  return t + (Math.abs(x) < 1e-9 ? '' : ` <span class="${x > 0 ? 'upv' : 'dnv'}">${x > 0 ? '▲' : '▼'} ${key ? Math.abs(x) : pct(Math.abs(x))}</span>`) + crit;
}
function eqPickHTML(sk, slot) {
  const cur = loadout(sk)[slot] || null, all = eqAll(sk, slot), spot = all.some(id => bySpot(ITEMS[id])), auto = !spot && autoGearOn() && !JEWEL_SLOTS.includes(slot), hand = slot === 'mainHand' || slot === 'offHand';
  const row = (id, cls, btn, sub = '') => `<div class="eqr ${cls}" data-item="${id}">${rIcon(id)}<div><b>${ITEMS[id].name}</b><small>${eqGives(id, spot ? null : cur)}</small>${sub}</div>${btn}</div>`;
  const own = all.filter(id => S.inv[id] > 0 && id !== cur).sort(byBest(sk)), best = [cur, ...own].filter(Boolean).sort(byBest(sk))[0];
  const wk = isCombat(sk) && slot === 'mainHand' ? ITEMS[cur || best]?.wkind || (sk === 'dexterity' ? 'shortbow' : 'sword') : null, both = slot === 'offHand' && shieldless(loadout(sk).mainHand) ? ITEMS[loadout(sk).mainHand].name : '';   // the next weapon to aim for is the same kind; both: a weapon that can't be used with a shield
  const next = all.filter(id => eqGet(id) && !(S.inv[id] > 0) && id !== cur && (wk ? ITEMS[id].wkind === wk && (!best || metalRank(id) > metalRank(best)) : !best || eqScore(id, sk) > eqScore(best, sk))).sort((a, b) => eqScore(a, sk) - eqScore(b, sk))[0];
  const btn = id => spot || both || (auto && meetsReq(id) && !wk) ? '' : meetsReq(id) ? `<button class="btn ${cur && (wk ? metalRank(id) <= metalRank(cur) : eqScore(id, sk) <= eqScore(cur, sk)) ? 'ghost' : 'gold'}" data-eqput="${id}">Equip</button>` : `<button class="btn ghost" disabled>Lv ${ITEMS[id].req}</button>`;
  return `<div class="eqtop"><button class="eqx" data-eqback="1" aria-label="Back">‹</button><b class="eqt">${eqName(sk, slot)}</b><button class="eqx" data-close="1" aria-label="Close">✕</button></div>
    ${spot ? '<p class="eqnote">The right tool is equipped automatically at each fishing spot.</p>' : both ? `<p class="eqnote">${ITEMS[loadout(sk).mainHand].twoHand ? `Your ${both} needs both hands, so you can't hold a shield with it.` : 'Daggers can\'t be used with a shield. Equip a sword or warhammer to use one.'}</p>` : auto ? `<p class="eqnote">${wk ? 'Auto-Equip is on: it always uses your best metal. You can still pick another kind of weapon.' : 'Auto-Equip is on, so your best gear goes on by itself.'}</p>` : ''}
    ${cur ? `<h3 class="eqh">${hand ? 'Using now' : 'Wearing now'}</h3>${row(cur, 'on', removable(slot, sk) && !auto ? `<button class="btn ghost" data-eqoff="${slot}">Take off</button>` : '')}` : ''}
    <h3 class="eqh">${cur ? 'Also in your Inventory' : 'In your Inventory'}</h3>${own.map(id => row(id, meetsReq(id) ? '' : 'far', btn(id))).join('') || `<p class="eqnone">${cur ? 'Nothing else for this slot.' : 'Nothing for this slot yet.'}</p>`}
    ${next ? `<h3 class="eqh">${best ? 'Next upgrade' : 'What to get first'}</h3><div class="eqnext">${row(next, 'far', '', meetsReq(next) ? '' : `<small>Needs ${SKILL[sk].name} Lv ${ITEMS[next].req}</small>`)}${sourcesOf(next).map(x => `<span class="srcl"><span>${x.t}</span>${x.go ? `<button class="gothere" data-gothere="${x.go}">Go there</button>` : ''}</span>`).join('')}</div>` : ''}`;
}
/* Something was put on or taken off: the current task only starts over if it's the skill you're doing */
function eqChanged(sk) { if (S.act.skill === sk) restart(); rScene(); rAll(); rDots(); checkQuest(); save(); }

/* ---------- Selling several things at once (0.1.71) ----------
   Sell in the Inventory: tap items on any tab to pick them, choose how many of each, and sell them together. */
let bagSell = null, sellLast = null;   // { id: how many } while picking, and the item the amount row is for
const sellMax = id => !ITEMS[id] || S.locked[id] || !sellValue(id) ? 0 : ITEMS[id].slot ? spareOf(id) : S.inv[id] || 0;
const sellWhy = id => S.locked[id] ? 'Locked' : !sellValue(id) ? 'Can\'t sell' : 'Equipped';
const sellNewest = () => { if (!bagSell[sellLast]) sellLast = Object.keys(bagSell).pop() || null; };
/* Fewer left than picked (used up while you were choosing): pick what's left */
function sellTidy() { for (const id in bagSell) { const m = sellMax(id); if (!m) delete bagSell[id]; else if (bagSell[id] > m) bagSell[id] = m; } if (sellLast) sellNewest(); }
/* The Inventory's Equipment button opens the skill you're doing, or one with something better to put on */
const eqBagSkill = () => eqUps(S.act.skill).length ? S.act.skill : eqSkills().find(s => eqUps(s.id).length)?.id || S.act.skill;
/* Something in the Inventory still has a NEW mark (the tab shows it too) */
const bagNews = () => Object.keys(S.newItems).some(id => S.inv[id] > 0);
const bagActsHTML = () => bagSell ? '<b class="sellhint">Tap what you want to sell</b><button class="btn ghost" data-sellmode="off">Cancel</button>'
  : `<button class="btn ghost" data-eqopen="${eqBagSkill()}">${EQ_IC}Equipment${eqUps(eqBagSkill()).length ? EQ_UP : ''}</button><button class="btn ghost" data-sellmode="on">${COIN}Sell</button>${bagNews() ? '<button class="btn ghost seenall" data-seenall="bag">Clear all notifications</button>' : ''}`;
const pickTick = id => bagSell[id] ? '<i class="ck on">✓</i>' : '<i class="ck"></i>';
const pickCount = id => bagSell[id] ? `${short(bagSell[id])}/${short(S.inv[id])}` : short(S.inv[id]);
const pickName = id => ITEMS[id].type === 'resource' ? plural(id, 2) : ITEMS[id].name;
function pickTile(id) {
  const m = sellMax(id), n = bagSell[id];
  return `<button class="btile pick${n ? ' pk' : ''}${m ? '' : ' no'}" data-pick="${id}" aria-pressed="${!!n}"${m ? '' : ' disabled'} aria-label="${pickName(id)}${n ? `, selling ${fmt(n)} of ${fmt(S.inv[id])}` : m ? '' : `, ${sellWhy(id)}`}"><span class="btiw">${rIcon(id, 'bti')}${m ? `<span class="icl bvl">${COIN}${short(sellValue(id) * (n || m))}</span>` : ''}${S.inv[id] > 1 ? `<span class="icn">${pickCount(id)}</span>` : ''}</span><small>${pickName(id)}</small>${m ? pickTick(id) : `<i class="bst why">${sellWhy(id)}</i>`}</button>`;
}
function pickLine(id) {
  const m = sellMax(id), n = bagSell[id];
  return `<div class="card brow pick${n ? ' pk' : ''}${m ? '' : ' no'}" data-pick="${id}" role="button" tabindex="0" aria-pressed="${!!n}">${rIcon(id)}<b>${pickName(id)}</b><small>${m ? (S.inv[id] > 1 ? `×${pickCount(id)}` : '') : sellWhy(id)}</small>${m ? `<span class="gv">${COIN}${fmt(sellValue(id) * (n || m))}</span>${pickTick(id)}` : '<span></span>'}</div>`;
}
const sellSum = () => Object.entries(bagSell).reduce((t, [id, n]) => ({ n: t.n + n, v: t.v + n * sellValue(id) }), { n: 0, v: 0 });
function rSellBar() {
  const el = $('sellBar'); if (!el) return; if (!bagSell) { el.replaceChildren(); return; }
  sellTidy(); const t = sellSum(), id = sellLast, m = id ? sellMax(id) : 0, tab = S.bagTab || 'res';
  morph(el, `<div class="sellbar"><div class="sbq"${m > 1 ? '' : ' hidden'}><span>${id ? pickName(id) : ''}</span><button class="qb" data-sbq="-1" aria-label="Less">−</button><input id="sbN" type="number" inputmode="numeric" min="1" aria-label="How many to sell"><button class="qb" data-sbq="1" aria-label="More">+</button><button class="qs" data-sbq="all">All</button></div>
    <div class="sbr"><button class="btn ghost" data-sellpick="all">${bagQuery.trim() ? 'Select all found' : tab === 'gear' ? 'Select spares' : `Select all ${tab === 'drops' ? 'drops' : 'resources'}`}</button><button class="btn ghost" data-sellpick="none"${t.n ? '' : ' disabled'}>Clear</button></div>
    <button class="btn gold sbgo" data-sellgo="1"${t.n ? '' : ' disabled'}>${t.n ? `Sell ${fmt(t.n)} item${t.n > 1 ? 's' : ''} for ${COIN}${fmt(t.v)}` : 'Nothing picked yet'}</button></div>`);
  const i = $('sbN'); if (id && document.activeElement !== i) i.value = bagSell[id];
}
function sellPicked() {
  sellTidy(); const many = { ...bagSell }, { n, v } = sellSum(); if (!n) return;
  for (const id in many) { S.inv[id] -= many[id]; soldOut(id); if (ITEMS[id].slot && ITEMS[id].sell) S.stats.rareSold = (S.stats.rareSold || 0) + many[id]; }
  S.coins += v; S.stats.coins += v; S.stats.sold += n; bagSell = null; sellLast = null;
  const ids = Object.keys(many); salePop(ids[0], n, v, ids.length > 1 ? many : null);
  checkAch(); checkQuest(); rTop(); rBag(); save();
}
/* Taps on anything above. true: it was one of these */
function gearTap(e) {
  const pk = bagSell && e.target.closest('[data-pick]');
  if (pk) { const id = pk.dataset.pick, m = sellMax(id); if (!m) return true; if (bagSell[id]) delete bagSell[id]; else { bagSell[id] = m; sellLast = id; } sellNewest(); $('sbN')?.blur(); rBag(true); return true; }
  const b = e.target.closest('button'); if (!b || b.disabled) return false; const d = b.dataset;
  if (d.eqopen) { openEquip(d.eqopen); return true; }
  if (d.jwear) { const sk = S.act.skill; if (equip(d.jwear, sk)) { toast(`${ITEMS[d.jwear].name} ${isAre(ITEMS[d.jwear].name)} on for ${eqLabel(SKILL[sk])}`); eqChanged(sk); } rSheet(); return true; }
  if (d.eqslot) { eqSlot = d.eqslot; eqNew = []; rEquip(); $('sheetBody').scrollTop = 0; return true; }
  if (d.eqback) { eqSlot = null; eqNew = []; rEquip(); return true; }
  if (d.eqput) { if (equip(d.eqput, eqSk)) { eqSlot = null; eqNew = [ITEMS[d.eqput].slot]; eqChanged(eqSk); } rEquip(); return true; }
  if (d.eqoff) { if (unequip(eqSk, d.eqoff)) { eqSlot = null; eqNew = []; eqChanged(eqSk); } rEquip(); return true; }
  if (d.eqauto) { S.autoGear = !autoGearOn(); save(); autoGear(); rEquip(); return true; }
  if (d.eqshop) { closeSheet(); go('shop'); document.querySelector('.stile[data-autogear]')?.scrollIntoView({ block: 'center' }); openAutoGear(); return true; }
  if (d.eqall) { closeSheet(); S.bagTab = 'gear'; bagQuery = ''; go('bag'); return true; }
  if (d.sellmode) { bagSell = d.sellmode === 'on' ? {} : null; sellLast = null; rBag(); if (bagSell) $('bagTabs').scrollIntoView({ block: 'start', behavior: 'smooth' }); return true; }   // the search and items move up, so more of them show above the bar
  if (d.sellpick) {
    if (d.sellpick === 'none') bagSell = {};
    else for (const id of bagShown) { const k = Math.min(sellMax(id), S.inv[id] - (ITEMS[id].slot ? 1 : 0)); if (k > 0) bagSell[id] = k; }   // only what's on screen (this tab, or what a search found), and gear always keeps one of each
    sellLast = null; rBag(true); return true;   // no single item to choose an amount for
  }
  if (d.sbq && sellLast) { const m = sellMax(sellLast); bagSell[sellLast] = d.sbq === 'all' ? m : Math.max(1, Math.min(m, bagSell[sellLast] + +d.sbq)); $('sbN').value = bagSell[sellLast]; rBag(true); return true; }
  if (d.sellgo) { sellPicked(); return true; }
  return false;
}
document.addEventListener('change', e => { if (e.target.id === 'eqPick') openEquip(e.target.value); if (e.target.id === 'sbN' && bagSell && sellLast) e.target.value = bagSell[sellLast]; });
document.addEventListener('input', e => { if (e.target.id !== 'sbN' || !bagSell || !sellLast) return; bagSell[sellLast] = Math.max(1, Math.min(sellMax(sellLast), Math.floor(+e.target.value) || 1)); rBag(true); });

/* ---------- Bag: categories and sorting ---------- */
/* The Bag's three tabs; the categories (Logs, Ores, Logging gear...) become headings inside them */
const BAG_TABS = [{ id: 'gear', name: 'Gear', test: id => !!ITEMS[id].slot }, { id: 'drops', name: 'Drops', test: id => catOf(id) === 'drops' }, { id: 'res', name: 'Resources', test: id => !ITEMS[id].slot && catOf(id) !== 'drops' }];
const bagTabOf = id => BAG_TABS.find(t => t.test(id)).id;
let bagSort = 'type', bagQuery = '', bagShown = [];
const SORTS = { type: 'Type', value: 'Value', amount: 'Amount', name: 'Name', level: 'Level' };
const worth = id => sellValue(id);
const sorters = {
  type: (a, b) => (ITEMS[a].req || 0) - (ITEMS[b].req || 0) || worth(a) - worth(b),
  value: (a, b) => worth(b) * (S.inv[b] || 1) - worth(a) * (S.inv[a] || 1),
  amount: (a, b) => S.inv[b] - S.inv[a],
  name: (a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name),
  level: (a, b) => (ITEMS[b].req || 0) - (ITEMS[a].req || 0),
};
const PLAT = '<img class="plat" src="art/icons/platinum.webp" alt="" draggable="false">';
const COIN = '<img class="coin" src="art/icons/gold.webp" alt="" draggable="false">';
const rar = id => RARITY[ITEMS[id].rarity] || RARITY.common;
const rIcon = (id, cls = 'ic') => `<div class="${cls} rf" style="--rc:${rar(id).c}">${itemIcon(id)}${handTag(id)}</div>`;
/* 0.1.99j: melee weapons say how many hands they need */
const handTag = id => { const it = ITEMS[id]; return it?.type === 'weapon' && it.skill === 'strength' ? `<i class="hnd${it.twoHand ? ' two' : ''}" title="${it.twoHand ? 'Two-handed: no shield' : it.noShield ? 'One-handed: no shield' : 'One-handed: leaves a hand for a shield'}">${it.twoHand ? '2H' : '1H'}</i>` : ''; };
const handTxt = it => it.type === 'weapon' && it.skill === 'strength' && (it.twoHand ? 'Two-handed (2H)' : 'One-handed (1H)' + (it.noShield ? ', no shield' : ''));
const PLAY_IC = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.9l10.7-6.8a1 1 0 0 0 0-1.8L9.5 4.3A1 1 0 0 0 8 5.2z"/></svg>';
const PAUSE_IC = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.3"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.3"/></svg>';
const HEART = '<svg class="hrt" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C1 8.4 3 4.5 6.7 4.5c2.1 0 3.7 1.2 5.3 3.2 1.6-2 3.2-3.2 5.3-3.2 3.7 0 5.7 3.9 4.3 7.2C19.5 16.4 12 21 12 21z" fill="currentColor"/></svg>';
const LOCK = '<svg class="lk" viewBox="0 0 24 24" aria-label="Locked"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
/* What items are for and where they come from, worked out from the game data (rewritten in 0.1.70p).
   The item pop-up shows every line under Usage; the desktop hover tip shows the first two. */
const andList = (xs, w = 'and') => xs.length < 3 ? xs.join(` ${w} `) : `${xs.slice(0, -1).join(', ')} ${w} ${xs[xs.length - 1]}`;
const LATER = 'in a future update';
/* What makes use of a material: recipes (grouped by skill), then Homestead buildings */
function usesOf(id) {
  const out = [], all = SKILLS.flatMap(sk => (sk.actions || []).filter(a => a.inputs?.[id] && !a.dev).map(a => ({ sk, a, q: a.inputs[id] })));
  const live = all.filter(x => !x.a.soon && !x.sk.soon);
  for (const sk of new Set(live.map(x => x.sk))) {
    const xs = live.filter(x => x.sk === sk), qs = xs.map(x => x.q), lv = xs.map(x => x.a.lvl);
    const span = `Lv ${Math.min(...lv)} to ${Math.max(...lv)}`, each = Math.min(...qs) === Math.max(...qs) ? `${qs[0]} each` : `${Math.min(...qs)} to ${Math.max(...qs)} each`, uses = `uses ${each}`;
    if (sk.id === 'fishing') out.push(`Bait for ${andList(xs.map(x => `${x.a.name} (Lv ${x.a.lvl})`))}`, 'One is used on every cast');
    else if (sk.id === 'cooking') out.push(`Cook it to make ${andList(xs.map(x => `${x.a.name} (Lv ${x.a.lvl})`))}`);
    else if (xs.length < 4) out.push(`${sk.name}: makes ${andList(xs.map(x => `${x.a.name} (Lv ${x.a.lvl}, needs ${x.q})`))}`);
    else if (sk.id === 'smithing' && / bar$/.test(ITEMS[id].name)) out.push(`${sk.name}: makes ${ITEMS[id].name.replace(/ bar$/, '')} ${andList(['Tools', 'Weapons', 'Armor'].filter(g => xs.some(x => x.a.group === g)).map(g => g.toLowerCase()))} (${span}), ${uses}`);
    else out.push(`${sk.name}: makes ${xs[0].a.name}, ${xs[1].a.name} and ${xs.length - 2} more (${span}), ${uses}`);
  }
  if (!live.length && all.length) out.push(`Not used yet. ${cap1(LATER)}, ${all[0].sk.name} will turn it into ${andList(all.map(x => x.a.name))}`);
  if (!SKILL.dexterity.soon && /^fl_(arrow|bolt)_/.test(id)) out.push(`Shoot them with ${id.includes('bolt') ? 'a crossbow' : 'a shortbow or longbow'} (Dexterity Lv ${ammoReq(id)})`, 'One is used with every shot');
  const homes = typeof BUILDINGS === 'undefined' ? [] : BUILDINGS.filter(b => !b.soon && (b.mats || []).some(m => m[id]));
  if (homes.length) out.push(`Homestead: builds and upgrades the ${andList(homes.map(b => b.name))}`);
  return out;
}
const cap1 = t => t[0].toUpperCase() + t.slice(1);
/* What the materials with no use yet are planned for */
const PLANNED = id => ({ slime_gel: 'Alchemy will use it', rat_tail: 'Alchemy will use it', wolf_fang: 'Alchemy will use it', bear_claw: 'Alchemy will use it', vampire_fang: 'Alchemy will use it', troll_tusk: 'Alchemy will use it', rotten_cloth: 'Crafting will use it', cowhide: 'Crafting will turn it into leather gear', wolf_pelt: 'Crafting will turn it into leather gear', bear_hide: 'Crafting will turn it into leather gear',
  bar_silver: 'Jewelcrafting will set gems in it', bar_gold: 'Jewelcrafting will set gems in it',
  bones: 'Faith will let you offer them for blessings', small_bones: 'Faith will let you offer them for blessings' })[id]
  || (HIDE_WAS[id] ? 'Dexterity (ranged combat) will let archers wear it' : /^fl_(arrow|bolt)_/.test(id) ? 'Dexterity (ranged combat) will use them as ammunition' : /^fl_.*(bow|short)$/.test(id) ? 'Dexterity (ranged combat) will use it as a weapon'
    : /^log_/.test(id) ? 'Fletching will make bows from it'
    : /^gem_cut_/.test(id) ? 'Jewelcrafting will set it in jewelry' : /^gem_/.test(id) ? 'Jewelcrafting will cut and polish it' : '');
/* A fishing tool: the fish it catches, and the level each needs (0.1.70m) */
function catchesOf(id, it) {
  const all = SKILL[it.skill].actions.filter(a => a.tool === id && !a.dev), now = all.filter(a => !a.soon), list = l => andList(l.map(a => `${a.name} (Lv ${a.lvl})`));
  return now.length ? [`Catches ${list(now)}`, 'Equipped automatically when you fish for these'] : [`Will catch ${list(all)} ${LATER}`];
}
/* Gear: what wearing or holding it does */
const TOOL_DOES = { logging: 'chop trees', mining: 'mine rocks', smithing: 'smelt bars and forge gear', fletching: 'make arrows and bows' };
function gearUse(id, it) {
  const sk = SKILL[it.skill], many = isMany(it.name);
  if (sk.soon) return [`For ${sk.name}, which is coming ${LATER}`];
  if (!isCombat(it.skill)) return bySpot(it) ? catchesOf(id, it) : it.slot === 'mainHand' ? [`Equip it to ${TOOL_DOES[it.skill] || 'train'} (${sk.name})`] : [`Wear ${many ? 'them' : 'it'} while training ${sk.name} to get ${many ? 'their' : 'its'} bonus`];
  if (it.slot !== 'mainHand') return [`${it.slot === 'offHand' ? 'Hold it' : many ? 'Wear them' : 'Wear it'} in fights to take less damage`];
  if (it.disabled) return ['Can be made and sold, but not equipped yet: only swords work in fights for now'];
  const w = weapMetal(id), stones = WHETS.filter(x => ITEMS[x].whet.metals.includes(w)).map(x => ITEMS[x].name);
  return [`Equip it to fight with ${sk.name}`, it.skill === 'dexterity' ? `Uses ${it.wkind === 'crossbow' ? 'bolts' : 'arrows'}, and never needs sharpening` : stones.length ? `Gets dull as you fight. Sharpen it with ${/^[AEIOU]/.test(stones[0]) ? 'an' : 'a'} ${andList(stones, 'or')}` : 'Never gets dull'];
}
function usageOf(id) {
  const it = ITEMS[id], out = [];
  if (it.heal) out.push(`Heals ${it.heal} health when eaten`, 'Eaten automatically in fights when your health gets low, or tap Eat any time. Tap Food in a fight to choose which food and when');
  if (it.whet) { const M = { bronze: 'Bronze', iron: 'Iron', steel: 'Steel', mith: 'Mithril', ebony: 'Ebony', moon: 'Moonsilver', ember: 'Emberforged', star: 'Starmetal' };
    out.push(`Sharpens ${andList(it.whet.metals.map(m => M[m]))} weapons back to 100%`, `Used automatically in fights when your weapon gets dull${it.whet.req > 1 ? ` (needs Strength level ${it.whet.req})` : ''}`, 'To choose how dull it can get first, tap Sharpen at the bottom right of a fight'); }
  if (id === 'hunter_quiver') out.push('Gives some of your arrows and bolts back in every Dexterity fight, also while you\'re away', 'Upgrade it with Platinum to get more of them back');
  out.push(...usesOf(id));
  if (it.slot && SKILL[it.skill]) out.push(...gearUse(id, it));
  if (EBONY_GEAR.includes(id)) out.push(it.slot === 'mainHand' ? `Hits ${ebPct(EB_DMG)} harder in the Ebony Castle` : `Takes off ${ebPct(EB_CUT)} more damage in the Ebony Castle`);
  if (!out.length && it.type === 'resource') out.push(/^burnt_/.test(id) || it.trophy ? 'Only good for selling' : `Not used yet. ${PLANNED(id) ? `${cap1(LATER)}, ${PLANNED(id)}` : `It will be useful ${LATER}, so you may want to keep some`}`);
  return out;
}
/* A drop chance: "every time", 50% or 0.01% */
const oddsTxt = p => p >= 1 ? 'every time' : `${odds(p)} chance`;
/* How to get an item: each way as { t: text, go: where "Go there" takes you } */
function sourcesOf(id) {
  const out = [], seen = {}, it = ITEMS[id];
  const add = (a, t, go) => { const later = a.soon || (a.stage && STAGES.find(s => s.id === a.stage)?.soon); out.push(later ? { t: `${t}, coming ${LATER}` } : { t, go }); };
  SKILLS.forEach(sk => (sk.actions || []).forEach(a => {
    if (a.dev || sk.soon || a.dun) return;
    const ex = (a.extra || []).find(e => e.id === id), go = `act:${sk.id}:${a.id}`;
    if (ex && !seen[a.id + ex.id]) { seen[a.id + ex.id] = 1; add(a, `${a.hp ? 'Combat' : sk.name}: ${a.name} (Level ${a.lvl}), ${oddsTxt(ex.p)}`, go); }
    if (a.pool?.some(([i]) => i === id)) { add(a, `${sk.name}: ${a.name} (Level ${a.lvl}), one of the things you can take`, go); return; }
    if (a.fail === id) add(a, `${sk.name}: a burnt attempt at ${a.name}`, go);
    if (a.drop !== id || seen[a.id]) return; seen[a.id] = 1; if (onceWhy(a) === 'have') { add(a, `${sk.name}: made once (Level ${a.lvl})`); return; }
    const mats = a.inputs && Object.entries(a.inputs).map(([i, q]) => `${q} ${plural(i, q)}`).join(' + ');
    add(a, a.hp ? `Combat: ${a.name} (Level ${a.lvl}), every time` : `${sk.name}: ${a.name} (Level ${a.lvl})${mats ? `, ${sk.id === 'fishing' ? 'uses' : 'from'} ${mats}` : ''}`, go);
  }));
  for (const f of DUN_FOES) { const g = EBONY_GEAR.includes(id) ? f.ebony : 0, e = g ? 0 : f.drop === id ? 1 : f.extra.find(x => x.id === id)?.p; if (g || e) out.push({ t: `Dungeon: ${f.name} in the Ebony Castle, ${g ? `any piece ${odds(g)}` : oddsTxt(e)}`, go: 'act:strength:ebony' }); }   // 0.1.101
  const gem = GEM_LIST.find(g => g.id === id);
  if (gem) out.push({ t: `Mining: a rare find in any rock${gem.high > gem.low ? ', more often in higher-level ones' : ''}`, go: 'skill:mining' });
  const later = it.soon || (it.slot && SKILL[it.skill]?.soon), sh = typeof shopEntry === 'function' && shopEntry(id);
  if (later && it.slot) out.push({ t: `Coming ${LATER}` });
  else {
    if (it.slot && it.cost > 0 && !it.noBuy && !sh) out.push({ t: `Buy in ${SKILL[it.skill].gear ? SKILL[it.skill].toolLabel : `${SKILL[it.skill].gearName || SKILL[it.skill].name} gear`} for ${fmt(it.cost)} coins`, go: `gear:${it.skill}` });
    if (it.drop) out.push({ t: `Rare find while training ${SKILL[it.skill].name} (${odds(it.drop)} each ${({ Trees: 'log', Rocks: 'ore', Recipes: 'item made' })[SKILL[it.skill].actionsLabel] || 'action'})`, go: `skill:${it.skill}` });
    else if (it.plat) out.push({ t: `Shop: ${fmt(it.plat)} Platinum`, go: 'shop' });
    else if (it.from) { if (!out.length) out.push({ t: it.from }); }
    else if (it.insc) out.push({ t: `Faith: inscribe a ${ITEMS[id.split('~')[0]].name} with ${BLESS[it.insc.b].name}`, go: 'skill:faith' });
    else if (it.slot && !it.cost && !it.jewel) out.push({ t: 'Starter gear you begin with' });
    if (sh && !sheetShop) out.push({ t: `Shop: ${fmt(sh.price)} coins ${sh.pack > 1 ? `per pack of ${sh.pack}` : 'each'}`, go: 'shop' });   // not shown while you're already in the Shop
  }
  if (!out.length) out.push({ t: `Coming ${LATER}` });
  if (it.noSell) out.push({ t: "Can't be sold" });
  return out;
}
/* "Go there": the skill's list (on the right tab and stage), scrolled to the card, which flashes */
/* Opens a skill's list on the tab (and the material or set) this one is under. Used by everything that takes you to something to make, get or fight */
function showTab(sk, a) {
  if (a.hp) { if (a.stage) { if (sk === (S.style || 'strength')) S.mstage = a.stage; else S.mst = { ...S.mst, [sk]: a.stage }; } return; }
  if (a.group) tabLook = { sk, tab: tabKey(sk, a), at: Date.now() };
  if (a.group) S.rtab = sk === 'jewel' ? { ...S.rtab, jewel: a.group === 'Gems' ? 'Gems' : 'Jewelry', ...(a.group === 'Gems' ? {} : { jewelMetal: a.group }) } : { ...S.rtab, [sk]: a.group };   // 0.1.92: Jewelry has a metal row too
  if (a.set) S.rset = a.set; else if (METAL_TABS.includes(a.group)) S.rmetal = { all: metalOf(a) };
}
function goThere(to) {
  const [kind, sk, actId] = to.split(':');
  closeSheet();
  if (kind === 'shop') { go('shop'); return; }
  if (kind === 'gear') { go('skills'); openSkill(sk); openEquip(sk, 'mainHand'); return; }
  const a = actId && SKILL[sk].actions.find(x => x.id === actId);
  if (isCombat(sk) && sk !== (S.style || 'strength')) openSkill(sk);
  else if (isCombat(sk)) { if (a?.stage) S.mstage = a.stage; go('combat'); }
  else { go('skills'); openSkill(sk); }
  skillTab = 'actions';
  if (a) showTab(sk, a);
  rSkill(); scrollToList();
  if (a) setTimeout(() => hlSoon(`#p-trees [data-card="${a.id}"]`), 300);   // 0.1.92: pulses gold until you've seen it
}
/* Signs that a row opens the details sheet */
const CHEV = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const INFO = '<svg class="info" viewBox="0 0 24 24" aria-label="Tap for details"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v6M12 7.5v.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
/* Bag as a grid of tiles (default): the picture, how many, and the name underneath. Tap one for its details */
function bagTile(id) {
  if (bagSell) return pickTile(id);
  const it = ITEMS[id], res = it.type === 'resource', name = res ? plural(id, 2) : it.name, n = S.inv[id], v = sellValue(id) * n;
  /* Same badges as the skill cards: worth on the picture's top-left corner (where cards show the level), how many on its bottom-right.
     Under the name, one status: Equipped or Upgrade. NEW sits on the tile's top-right corner (0.1.103e) */
  const eq = !res && isEquipped(id), up = !res && !eq && bagUp(id);
  const st = eq ? '<i class="bst eq">Equipped</i>' : up ? '<i class="bst up">▲ Upgrade</i>' : '', nw = S.newItems[id];
  return `<button class="btile${nw ? ' isnew' : ''}" data-item="${id}" title="${name}" aria-label="${nw ? 'New: ' : ''}${name}${n > 1 ? `, ${fmt(n)}` : ''}${eq ? ', equipped' : up ? ', upgrade' : ''}"><span class="btiw">${rIcon(id, 'bti')}${v ? `<span class="icl bvl">${COIN}${short(v)}</span>` : ''}${n > 1 || res ? `<span class="icn">${short(n)}</span>` : ''}${S.locked[id] ? `<i class="blk">${LOCK}</i>` : ''}</span><small>${name}</small>${st}${nw ? '<i class="bnw">NEW</i>' : ''}</button>`;
}
/* ...or as slim one-line rows */
function bagLine(id) {
  if (bagSell) return pickLine(id);
  const it = ITEMS[id], res = it.type === 'resource', name = res ? plural(id, 2) : it.name, n = S.inv[id], v = sellValue(id) * n;
  return `<div class="card brow" data-item="${id}">${rIcon(id)}<b>${name}${S.newItems[id] ? ' <span class="newtag">NEW</span>' : ''}</b><small>${res || n > 1 ? `×${fmt(n)}` : isEquipped(id) ? 'Equipped' : bagUp(id) ? '<span class="upg">▲ Upgrade</span>' : `Lv ${it.req}`}</small>${v ? `<span class="gv">${COIN}${fmt(v)}</span>` : '<span></span>'}${S.locked[id] ? LOCK : ''}</div>`;
}
const bagItems = ids => S.set.bagList ? `<div class="list blist">${ids.map(bagLine).join('')}</div>` : `<div class="bgrid">${ids.map(bagTile).join('')}</div>`;
const worthOf = ids => ids.reduce((t, id) => t + sellValue(id) * S.inv[id], 0);   // what it would all sell for
/* Top of the Bag: space used (a bar that turns red when full) and what everything is worth */
const bagHeadHTML = have => { const used = have.length, cap = bagCap(), f = Math.min(1, used / cap), full = used >= cap, near = !full && f >= .85;
  /* the bar warms up as it fills: green until half full, then through yellow and orange to red */
  const hue = Math.round(120 * Math.min(1, Math.max(0, (1 - f) / .5)));
  return `<div class="baghead" id="bagHead"><span class="bagspace${full ? ' full' : near ? ' near' : ''}" title="Each different item takes one space"><small>Space</small><span class="bsbar"><i style="width:${f * 100}%;background:hsl(${hue} 62% 52%)"></i></span><b>${used} / ${cap}</b>${full ? `<em>${used > cap ? `+${used - cap} over` : 'Full'}</em>` : near ? `<em class="nearb">${cap - used} left</em>` : ''}<button class="bagplus" data-slots="1" aria-label="Buy more Inventory space">${PLUS_IC}</button></span>
    <span class="bagworth" title="What everything in your Inventory would sell for"><small>Total inventory value</small>${COIN}<b>${fmt(worthOf(have))}</b></span></div>`; };
const PLUS_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg>';
/* Bag full: a new kind of item couldn't be picked up (said at most every 30 seconds) */
let bagFullShown = false;   // the pop-up shows once each time you fill up (again after you make room)
function bagFull(id) {
  if (bagFullShown) return; bagFullShown = true;
  const el = document.createElement('div'); el.className = 'fullpop'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="fpbox"><span class="fpic">${BAG_IMG}<i>!</i></span><b>Inventory full</b>
    <p>${bagUsed()} / ${bagCap()} spaces used${ITEMS[id] ? `, so ${plural(id, 2)} couldn't be picked up` : ''}. Sell some items, or buy more space with Platinum.</p>
    <div class="fpbtns"><button class="btn gold" data-fp="up">${PLAT}Buy more space</button><button class="btn ghost" data-fp="bag">Sell items</button></div>
    <button class="fpx" data-fp="x">Not now</button></div>`;
  el.addEventListener('click', e => { const b = e.target.closest('[data-fp]'); if (!b && e.target !== el) return; el.remove(); const k = b?.dataset.fp; if (k === 'up') openSlots(); if (k === 'bag') go('bag'); });
  document.body.append(el);
}
setInterval(() => { if (bagFullShown && bagUsed() < bagCap()) bagFullShown = false; }, 2000);   // room again: next time it fills, say so again
let bagSaw = {};   // 0.1.103e: what's been on screen since you opened the Inventory. Tabs you didn't open keep their NEW badges
/* 0.1.106a: NEW fades away by itself once the item has been on screen for a moment. Ones further down keep it until you get to them */
let bagIO = null; const bagT = {};
const bagIsNew = id => !!S.newItems[id];
function bagWatch() {
  bagIO ||= new IntersectionObserver(l => l.forEach(e => { const id = e.target.dataset.item; if (e.isIntersecting) { bagSaw[id] = 1; bagT[id] ||= setTimeout(() => bagSeen(id), 1500); } else { clearTimeout(bagT[id]); delete bagT[id]; } }), { threshold: .6 });
  bagIO.disconnect(); const on = {}; if (view === 'bag') document.querySelectorAll('#bagList [data-item]').forEach(el => { const id = el.dataset.item; if (bagIsNew(id)) { on[id] = 1; bagIO.observe(el); } });
  for (const id in bagT) if (!on[id]) { clearTimeout(bagT[id]); delete bagT[id]; }
}
function bagSeen(id) {
  if (document.hidden || document.querySelector('.modal:not([hidden]), .sheet:not([hidden]), .fullpop, #moreMenu:not([hidden])')) { bagT[id] = setTimeout(() => bagSeen(id), 1000); return; }   // something is over it
  delete bagT[id]; if (view !== 'bag') return;
  document.querySelector(`#bagList [data-item="${id}"]`)?.classList.add('bseen');
  setTimeout(() => { if (!bagIsNew(id)) return; delete S.newItems[id]; clearTimeout(bagSeen.t); bagSeen.t = setTimeout(() => { if (view === 'bag') rBag(true); rDots(); save(); }, 60); }, 450);
}
function rBag(live) {
  const have = Object.keys(S.inv).filter(id => S.inv[id] > 0 && ITEMS[id] && !ITEMS[id].offBag);
  let tab = S.bagTab || 'res'; if (!BAG_TABS.some(t => t.id === tab)) tab = 'res';
  const q = bagQuery.trim().toLowerCase();
  /* A search looks through every tab */
  const shown = have.filter(id => q ? ITEMS[id].name.toLowerCase().includes(q) : bagTabOf(id) === tab);
  bagShown = shown; if (typeof IntersectionObserver === 'undefined') shown.forEach(id => bagSaw[id] = 1); else setTimeout(bagWatch);
  const order = ['gear', 'res', 'drops'];
  const tabs = `<div class="seg segn bagtabs" role="tablist" style="--n:3">${order.map(t => BAG_TABS.find(x => x.id === t)).map(t => `<button data-btab="${t.id}" aria-selected="${!q && t.id === tab}"${have.some(id => bagTabOf(id) === t.id && S.newItems[id]) ? ' class="dot"' : ''}>${t.name}</button>`).join('')}</div>`;
  /* Type keeps category headings; every other sort is one list */
  const cats = BAG_CATS.filter(c => shown.some(id => catOf(id) === c.id));
  const list = bagSort === 'type'
    ? cats.map(c => {
        const ids = shown.filter(id => catOf(id) === c.id).sort(sorters.type);
        return `<details class="fold bfold" data-fold="b:${c.id}"${S.bagClosed?.[c.id] && !q ? '' : ' open'}><summary><span class="fname">${c.name}</span></summary>${bagItems(ids)}</details>`;
      }).join('')
    : shown.length ? `<div style="margin-top:12px">${bagItems([...shown].sort(sorters[bagSort]))}</div>` : '';
  const empty = { gear: 'No gear yet. Tools and outfits you buy or find show up here.', res: 'Nothing here yet. Logs, ores, bars and food you gather and make show up here.', drops: 'No drops yet. Defeat monsters to collect feathers, bones, hides and more.' };
  const body = list || `<p class="empty">${q ? `Nothing matches “${q.replace(/[<>&"]/g, '')}”.` : have.length ? empty[tab] : 'Your bag is empty. Your character is on it.'}</p>`;
  /* On each new drop only the tabs and list change, so an open Sort menu stays open */
  if (live && $('bagSort')) { morph($('bagTabs'), tabs); morph($('bagList'), body); morphOuter($('bagHead'), bagHeadHTML(have)); morph($('bagActs'), bagActsHTML()); if (bagSell) rSellBar(); return; }
  $('p-bag').innerHTML = `${bagHeadHTML(have)}<div id="bagTabs">${tabs}</div><div class="bagbar">
    <input type="search" id="bagSearch" placeholder="Search every tab" value="${bagQuery.replace(/"/g, '&quot;')}" aria-label="Search items">
    <div class="sortby"><span>Sort</span><select id="bagSort" aria-label="Sort items">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}"${k === bagSort ? ' selected' : ''}>${v}</option>`).join('')}</select>
      <button class="bview" id="bagView" aria-label="${S.set.bagList ? 'Show as a grid' : 'Show as a list'}" title="${S.set.bagList ? 'Grid' : 'List'}">${S.set.bagList
        ? '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="4" width="18" height="4" rx="1.5"/><rect x="3" y="10" width="18" height="4" rx="1.5"/><rect x="3" y="16" width="18" height="4" rx="1.5"/></svg>'}</button></div></div><div class="bagacts" id="bagActs">${bagActsHTML()}</div>
    <div id="bagList">${body}</div><div id="sellBar"></div>`;
  if (bagSell) rSellBar();
}

/* ---------- Quests and Settings ---------- */
const picIcon = src => `<span class="si"><img class="siimg" src="${src}" alt="" draggable="false"></span>`;   // a painted picture on the dark tile
const TROPHY = picIcon('art/story/ic-trophy.webp');
const SCROLL = picIcon('art/story/ic-scroll.webp');   // What's new and updates
const WEALTH = picIcon('art/story/ic-wealth.webp');
const achIcon = a => a.img ? picIcon(a.img) : a.icon === 'trophy' ? TROPHY : skillIcon(SKILL[a.icon]);
/* Mark newly finished achievements and announce them */
/* Platinum for older saves: what their achievements and finished quest stories would have given */
function platInit() {
  S.plat = ACHIEVEMENTS.filter(a => S.ach?.[a.id]).reduce((t, a) => t + platOf(a), 0)
    + QUEST_LINES.filter(L => (S.qstep || 0) >= L.start + L.quests.length).length * PLAT_STORY;
}
/* A lucky find while skilling */
function platFound(n) { bigPop('Lucky find!', `${n > 1 ? n + ' ' : ''}Platinum${n > 1 ? ' coins' : ' coin'}`, `+${n} Platinum`, `<span class="si platic">${PLAT}</span>`, 'A rare, shiny find. Platinum will be spent in the Shop, coming soon.'); rTop(); }
function checkAch(quiet) {
  if (navigator.userAgent !== 'server' && typeof yuleCount === 'function') yuleCount();   // 0.1.118
  checkQuest(quiet);
  if (typeof dqEnsure === 'function') { dqEnsure(); dqTick(quiet); }   // 0.1.81: daily quests
  rQuestLive();
  const got = [];
  ACHIEVEMENTS.forEach(a => { if (S.ach[a.id] === 'done') S.ach[a.id] = 'claimed';   // older saves: unclaimed ones count as earned
    if (!S.ach[a.id] && !a.hidden && a.progress() >= a.goal) { S.ach[a.id] = 'ready'; got.push(a); } });   // 0.1.106a: the points, Platinum and title come when it's collected in the Journal
  if (S.achNew) delete S.achNew;
  if (!got.length) return;
  if (!quiet) {
    if (got.length > 3) {   // a lot at once (after an update adds new ones): one pop-up for all of them
      const pts = got.reduce((t, a) => t + a.pts, 0), pl = got.reduce((t, a) => t + platOf(a), 0);
      bigPop('Achievements unlocked', `${got.length} achievements`, `+${fmt(pts)} achievement points · ${PLAT}+${fmt(pl)} Platinum`, picIcon('art/story/ic-trophy.webp'), 'Claim them in the Journal.', 'achtab');
    } else got.forEach(a => bigPop('Achievement unlocked', a.name, `+${a.pts} achievement points · ${PLAT}+${platOf(a)} Platinum`, achIcon(a), `${titleOfAch(a.id) ? `New title: ${titleOfAch(a.id).name}` : a.desc}. Claim it in the Journal`, 'ach:' + a.id));
  }
  rDots(); if (view === 'quests' || view === 'journal') rQuests();
}
/* 0.1.106a: achievements earned but not collected yet, and collecting them */
const achDue = () => ACHIEVEMENTS.filter(a => S.ach?.[a.id] === 'ready');
function claimAch(ids, btn) {
  const l = achDue().filter(a => ids.includes(a.id)); if (!l.length) return;
  let pts = 0, pl = 0; l.forEach(a => { S.ach[a.id] = 'claimed'; pts += a.pts; pl += platOf(a); if (S.achPin === a.id) delete S.achPin; }); S.plat = (S.plat || 0) + pl;
  claimShow(btn, l.map(a => document.querySelector(`#p-journal [data-achid="${a.id}"]`)), PLAT, `+${fmt(pts)} achievement points · +${fmt(pl)} Platinum`);
  const t = l.length === 1 && titleOfAch(l[0].id); if (t) setTimeout(() => toast(`New title: ${t.name}. Pick it in your Profile`), 1800);
}
/* Daily quests: one, all of a day's, a full day's Platinum ('day:2') or a weekly bonus ('card:3') */
function claimDq(what, btn) {
  const [k, a] = what.split(':'); let g = null, pl = 0, els = [];
  if (k === 'day') { pl = dqCollectDay(+a); } else if (k === 'card') pl = dqCollectCard(a);
  else { const l = k === 'all' ? dqDue().q.filter(([d]) => d === +a) : [[+k, +a]]; g = dqCollect(l); els = l.map(([d, i]) => document.querySelector(`#p-quests [data-dqc="${d}:${i}"]`)); }
  if (!pl && !g?.n) return;
  claimShow(btn, els, pl ? PLAT : COIN, dqWords(g, pl));
}
/* The moment itself: coins or Platinum burst out of the button, the card lights up, then the page moves on */
function claimShow(btn, els, ic, words) {
  if (btn) { btn.disabled = true; const b = btn.getBoundingClientRect(), n = 12, w = document.createElement('div'); w.className = 'clburst'; w.style.cssText = `left:${b.left + b.width / 2}px;top:${b.top + b.height / 2}px`; w.setAttribute('aria-hidden', 'true');
    w.innerHTML = Array.from({ length: n }, (_, i) => { const t = i / n * 6.283 + Math.random() * .4, d = 46 + Math.random() * 44; return `<i style="--x:${(Math.cos(t) * d).toFixed()}px;--y:${(Math.sin(t) * d - 26).toFixed()}px;animation-delay:${(i % 4) * 25}ms">${ic}</i>`; }).join('');
    document.body.append(w); setTimeout(() => w.remove(), 1100); }
  els.forEach(e => e?.classList.add('clgot')); try { sfx('coins'); } catch (e) {}
  toast(words); save(); rTop(); rDots(); rQTrack(); if (typeof CLOUD !== 'undefined') CLOUD.dirty = true;
  setTimeout(() => { checkAch(); if (view === 'quests' || view === 'journal') { rQuests(); if (jTab === 'log') colTo(); } }, 750);
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-achget],[data-dqget]'); if (!b || b.disabled) return; e.stopPropagation();
  if (b.dataset.achget) claimAch(b.dataset.achget === 'all' ? achDue().map(a => a.id) : b.dataset.achget === 'cat' ? achDue().filter(a => a.cat === achCat).map(a => a.id) : [b.dataset.achget], b); else claimDq(b.dataset.dqget, b); }, true);
let jTab = 'ach';   // the Journal's open tab: 'ach' or 'log'
/* Quest chain: S.qstep is the current quest; it's 'ready' once its goal is met, until claimed */
const curQuest = () => (S.qstep || 0) >= QUEST_OPEN() ? undefined : QUESTS[S.qstep || 0];   // 0.1.92: the Faith and Jewelcrafting stories wait for their release
/* Progress since the quest started (S.qbase holds the count at that moment); abs quests count everything */
function qProg(q) {
  if (q.abs) return q.progress();
  if (S.qbase?.[q.id] == null) S.qbase = { ...S.qbase, [q.id]: q.progress() };   // starts now
  return Math.max(0, q.progress() - S.qbase[q.id]);
}
const questReady = () => { const q = curQuest(); return !!q && qProg(q) >= q.goal; };
/* 0.1.91e: Go on a quest takes you to the right place and points at what to do.
   QUEST_POINT says what, when it can't be told from the quest itself: act (an action card), item (a tile in the Bag),
   shop (a tile in the Shop) or hl (anything else on the page). */
const nextPiece = list => 'f_' + (list.find(p => !own(p + '_bronze') && !made('f_' + p + '_bronze')) || list[0]) + '_bronze';
const QUEST_POINT = {
  g3: () => ({ hl: '#p-bag .btile' }), g4: () => ({ shop: 'pick_bronze' }), g6: () => ({ shop: 'hammer_bronze' }), a1: () => ({ shop: 'fish_net' }), hk1: () => ({ shop: 'knife_bronze' }),
  g9: () => ({ item: 'helm_bronze' }), a8: () => ({ item: BRONZE_SET.map(p => p + '_bronze').find(id => S.inv[id] > 0 && !isEquipped(id)) }),
  bg3: () => ({ hl: '#whetBtn' }), bg4: () => ({ act: 'ebony' }), bg5: () => ({ act: 'ebony' }), bg6: () => ({ act: 'ebony' }), bg7: () => ({ act: 'ebony' }),   // 0.1.101a
  ht1: () => ({ act: 'cow' }), ht3: () => ({ act: made('cr_vambraces_leather') ? 'cr_boots_leather' : 'cr_vambraces_leather' }), ht4: () => ({ act: Object.keys(BOW_GEAR).some(id => S.inv[id] > 0) ? 'fl_bronze' : 'fl_short' }),
  js6: () => ({ item: Object.keys(S.inv).find(id => S.inv[id] > 0 && ITEMS[id]?.slot === 'ring') }),
  g11: () => ({ act: 'chicken' }), g12: () => ({ act: 'c_chicken' }), a3: () => ({ act: bestAct('cooking', a => !['c_chicken', 'c_beef'].includes(a.id)) }),
  a6: () => ({ act: nextPiece(['gloves', 'boots', 'sword']) }), a7: () => ({ act: nextPiece(['shield', 'legs', 'plate']) }),
  a8s: () => ({ hl: '#whetBtn' }), hh0: () => ({ build: 'home' }), hh1: () => ({ build: BUILDINGS.find(b => bOpen(b) && areaAt(...b.at) === 'center' && !levelOf(b.id) && !jobOf(b.id))?.id || 'home' }),
  fs1: () => ({ act: bestAct('strength', a => [a.drop, ...(a.extra || []).map(e => e.id)].some(id => BONE_IDS.includes(id))) }),
  fs4: () => ({ hl: '[data-pray]' }), fs5: () => ({ hl: '[data-blessings]' }), js7: () => ({ hl: '[data-inscribe]' }),
};
/* The action to point at when any will do: the one you're on, else the best you can do now (for fights, the easiest) */
function bestAct(sk, ok = () => true) {
  const L = lvl(sk).L, all = (SKILL[sk]?.actions || []).filter(a => a.lvl <= L && !a.soon && !a.disabled && !a.dev && ok(a));
  if (S.act.skill === sk && all.some(a => a.id === S.act.action)) return S.act.action;
  if (isCombat(sk)) return all[0]?.id;
  const can = all.filter(a => a.inputs ? canMake(a) >= 1 : !needTool(sk, a));
  return (can[can.length - 1] || all[0])?.id;
}
function questGoHl(q) {
  const made1 = /made\('([^']+)'\)/.exec(String(q.progress))?.[1], sk0 = q.go.startsWith('skill:') ? q.go.slice(6) : q.go === 'combat' ? (S.style || 'strength') : null;
  if (SHARP_QUESTS.includes(q.id)) {   // 0.1.103c: straight to the sharpening menu
    closeSheet();
    if (!wornWeapon('strength')) { questGo('combat'); openEquip('strength', 'mainHand'); toast('Equip a metal weapon first, then sharpen it'); return; }
    questGo('combat'); setTimeout(() => { openWhet(); hlSoon('[data-sharpnow]'); }, 250); return;
  }
  const p = QUEST_POINT[q.id]?.() || (sk0 ? { act: made1 || bestAct(sk0) } : {});
  if (p.act && sk0 && skillOpen(sk0) && SKILL[sk0].actions?.some(a => a.id === p.act)) { goThere(`skill:${sk0}:${p.act}`); return; }
  closeSheet();
  if (p.item) { S.bagTab = bagTabOf(p.item); bagQuery = ''; }
  if (p.build) { homeArea = areaAt(...BUILDINGS.find(b => b.id === p.build).at); homeCam = null; }   // the part of your land it's on
  questGo(q.go);
  const sel = p.build ? `[data-hb="${p.build}"]` : p.item ? `#p-bag [data-item="${p.item}"]` : p.shop ? `#p-shop [data-shopitem="${p.shop}"]` : p.hl;
  if (sel) setTimeout(() => hlSoon(sel), 300);
}
/* Scroll to it and pulse a gold ring. The page can redraw meanwhile, so the ring is put back if it goes missing */
let hlOn = 0;
function hlSoon(sel) {
  const me = ++hlOn, end = Date.now() + 3600, find = () => [...document.querySelectorAll(sel)].find(e => e.getClientRects().length);
  document.querySelectorAll('.qhl').forEach(e => e.classList.remove('qhl'));
  let seen = false;
  (function tick() {
    const el = find(), over = me !== hlOn || Date.now() > end;
    if (over) { if (me === hlOn) document.querySelectorAll('.qhl').forEach(e => e.classList.remove('qhl')); return; }
    if (el) { if (!seen) { seen = true; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } el.classList.add('qhl'); }
    setTimeout(tick, 150);
  })();
}
function questGo(go) { if (go === 'bag') go = 'bag'; if (go.startsWith('skill:')) openSkill(go.slice(6)); else go === 'combat' ? (S.style = S.style || 'strength', openSkill(S.style)) : window.go(go); }
/* 0.1.95: in the first story the Quest guide shows the way, so there are no Go buttons to skip it (unless the guide is turned off) */
const guidedQuest = q => lineOf(q).id === 'main1' && S.set.guide !== false;
/* One quest step. st: 'done', 'cur' or 'next' (still locked) */
function questCard(q, i, st = 'cur') {
  const cur = st === 'cur', fin = st === 'done', ready = cur && qProg(q) >= q.goal, p = cur ? Math.min(q.goal, qProg(q)) : fin ? q.goal : 0;
  const L = lineOf(q);
  const n = NPCS[q.npc];
  const rw = `${COIN}${fmt(q.reward)}` + Object.entries(q.xp || {}).map(([k, v]) => ` · ${fmt(v)} ${SKILL[k].name} XP`).join('') + Object.entries(q.prize || {}).map(([id, n]) => ` · ${n > 1 ? fmt(n) + ' ' : ''}${ITEMS[id].name}`).join('');
  return `<div class="card quest qc${ready ? ' cur' : ''}${cur ? '' : ' q' + st}"${cur ? ` data-qcur="${q.id}"` : ''}>${n ? `<div class="qsay">${npcFace(q.npc)}<p><b>${n.name}</b>${st === 'next' ? `<span class="qwait1">Opens after step ${i}.</span>` : q.say}</p></div>` : ''}<div class="qbody"><small class="qchain">${L.name} · Step ${i + 1} of ${L.quests.length}</small><b>${q.name}</b><small>${fin ? `<span class="qdone">${q.desc}</span>` : q.desc}${cur && !ready ? ` <span class="qhint">· ${q.hint}</span>` : ''}</small>
    ${(!cur && !fin) || ready ? '' : `<span class="qprog"><span class="mini"><i style="width:${p / q.goal * 100}%"></i></span><small class="prog">${fmt(p)} / ${fmt(q.goal)}</small></span>`}<small class="qrw">Rewards: ${rw}</small></div>
    <span class="qside">${fin ? '<span class="pill ok">✓ Completed</span>' : st === 'next' ? `<span class="qlk" aria-label="Locked">${LOCK}</span>` : guidedQuest(q) ? '' : `<button class="btn" data-qgo="${q.go}" data-qid="${q.id}">Go</button>`}</span></div>`;
}
/* 0.1.92: the story you're on, one step per page: swipe (or tap a dot) to look back or ahead. It opens on the current step */
let qPeek = null;   // { at: S.qstep when you swiped, k: the step on screen }
function questPagerHTML() {
  const q = curQuest(); if (!q) return '';
  const L = lineOf(q), now = (S.qstep || 0) - L.start, n = L.quests.length;
  const note = L.unlocks ? `Finish this story to unlock ${L.unlocks}.` : L.note || '';
  return `<div class="qpager" id="qPager" role="group" aria-label="${L.name}: swipe for the other steps">${L.quests.map((x, k) => questCard(x, k, k < now ? 'done' : k > now ? 'next' : 'cur')).join('')}</div>
    <div class="qdotrow"><button type="button" class="qarr" data-qpg="-1" aria-label="Step before">‹</button><div class="qdots" id="qDots">${L.quests.map((x, k) => `<button type="button" class="${k < now ? 'd' : k === now ? 'c' : ''}" data-qdot="${k}" aria-label="Step ${k + 1}${k < now ? ', done' : k === now ? ', current' : ', locked'}"></button>`).join('')}</div><button type="button" class="qarr" data-qpg="1" aria-label="Next step">›</button></div>${note ? `<p class="note qunlock">${note}</p>` : ''}`;
}
const qpAt = () => { const p = $('qPager'); if (!p || !p.clientWidth) return -1; const c = p.scrollLeft + p.clientWidth / 2; return [...p.children].findIndex(x => x.offsetLeft - p.offsetLeft + x.offsetWidth >= c); };
function qpMark(k) { [...$('qDots').children].forEach((d, i) => d.setAttribute('aria-current', i === k)); document.querySelectorAll('.qarr').forEach(b => b.disabled = +b.dataset.qpg < 0 ? k <= 0 : k >= $('qDots').children.length - 1); }
function qpGo(k, smooth) { const p = $('qPager'), c = p?.children[k]; if (c) p.scrollTo({ left: c.offsetLeft - p.children[0].offsetLeft, behavior: smooth ? 'smooth' : 'instant' }); }
function qpInit() {
  const p = $('qPager'); if (!p) return;
  const q = curQuest(), now = (S.qstep || 0) - lineOf(q).start, k = qPeek && qPeek.at === S.qstep ? qPeek.k : now;
  qpGo(k); qpMark(k);
  requestAnimationFrame(() => { if ($('qPager') !== p) return; if (qpAt() !== k) qpGo(k);   // it may have been drawn before its page was showing
    p.addEventListener('scroll', () => { const i = qpAt(); if (i < 0) return; qPeek = { at: S.qstep, k: i }; qpMark(i); }, { passive: true }); });
}
const npcFace = id => { const [x, y, s] = NPCS[id].face || [72, 4, 152]; return `<span class="npcf"><img src="${NPCS[id].img}" alt="${NPCS[id].name}" draggable="false" style="width:${25600 / s}%;height:auto;max-width:none;object-fit:fill;margin:${-y / s * 100}% 0 0 ${-x / s * 100}%"></span>`; };
/* The person who gives the quest says their line once, when it starts: a card above the tabs, tap to close */
/* 0.1.63: some quests hand you something when they start (Keep it sharp: 25 Coarse whetstones) */
/* Favor from a quest is always enough for one inscription in silver, even if blessings have used some up */
const prizeN = (id, n) => id === 'favor' ? Math.max(n, JEWEL_METALS[0].inscCost - Math.floor(S.inv.favor || 0)) : n;
function questGift(quiet) {
  const q = curQuest(), give = q?.gift || q?.late; if (!give || S.qGift?.[q.id]) return;
  S.qGift = { ...S.qGift, [q.id]: 1 };
  const got = Object.entries(give).map(([id, n]) => [id, q.late ? prizeN(id, n) : n]); for (const [id, n] of got) addItem(id, n, true);
  if (!quiet) toast(`${NPCS[q.npc]?.name || 'You'} gave you ${got.map(([id, n]) => `${fmt(n)} ${plural(id, n)}`).join(' and ')}`);
  save();
}
setTimeout(() => questGift(), 2000);
function npcSay(force) {
  const q = curQuest(); if (!q || !NPCS[q.npc] || (!force && S.qSaid === q.id)) return;
  if (S.set.story === false && !force) { S.qSaid = q.id; return; }   // turned off in Settings
  const busy = !$('sheet').hidden || !$('modal').hidden || (typeof gReading === 'function' && gReading()) || document.querySelector('.fullpop, .lvlup, #dev:not([hidden])') || (popOn && innerWidth >= 1024 && innerWidth < 1320);   // the last part: on smaller desktops the two would overlap
  if (busy) { clearTimeout(npcSay._t); npcSay._t = setTimeout(() => npcSay(force), 1500); return; }
  S.qSaid = q.id; save();
  if (view === 'quests') return;   // the Quests page already shows their line on the quest card
  document.querySelector('.npcsay')?.remove();
  const guided = guidedQuest(q);
  const n = NPCS[q.npc], el = document.createElement('div'); el.className = 'npcsay'; el.setAttribute('role', 'dialog');
  el.innerHTML = `<img class="npcimg" src="${n.img}" alt="" draggable="false"><div class="npcbox"><small>${n.name}</small><p>${q.say}</p><span class="npcq"><b>${q.name}</b> · ${q.desc}</span><span class="npcbtns">${guided ? '<button class="btn gold" data-sdis="1">Got it</button>' : `<button class="btn ghost" data-sdis="1">Dismiss</button>${q.go ? '<button class="btn gold" data-sgo="1">Go</button>' : ''}`}</span></div>`;
  el.addEventListener('click', e => { const go = e.target.closest('[data-sgo]'); el.classList.add('out'); setTimeout(() => el.remove(), 250); if (go) questGoHl(q); });
  if (guided) { const off = e => { if (!el.isConnected) return removeEventListener('pointerdown', off, true); if (el.getClientRects().length && !el.contains(e.target) && gNow && gFind(gNow)?.contains(e.target)) { removeEventListener('pointerdown', off, true); el.classList.add('out'); setTimeout(() => el.remove(), 250); } }; setTimeout(() => addEventListener('pointerdown', off, true), 400); }   // tapping what the guide points at closes it too   /* 0.1.92: Go takes you there and points at it */
  document.body.append(el);
}
if (S.set && S.set.story == null) S.set.story = true;
if (S.set && S.set.goStart == null) S.set.goStart = true;
if (S.set && S.set.perfect == null) S.set.perfect = true;   // 0.1.65: Perfect hit rings are on unless turned off   // 0.1.61: speech cards are on unless turned off
let questWasReady = false, sellSure = null, sellSureAt = 0;   // sellSure: a rare item whose last copy was tapped once to sell
/* Finished quests pay out right away and the next one starts; a pop-up says so */
function checkQuest(quiet) {
  onceTidy();
  checkSide(quiet);
  let last = null, n = 0, coins = 0;
  const xpGot = {}, lv0 = {}, won = {};
  while (questReady() && n < QUESTS.length) { const q = curQuest(); for (const [id, k0] of Object.entries(q.prize || {})) { const k = prizeN(id, k0); addItem(id, k, true); won[id] = (won[id] || 0) + k; } if (QUESTS[(S.qstep || 0) + 1]?.late) S.qGift = { ...S.qGift, [QUESTS[(S.qstep || 0) + 1].id]: 1 }; coins += q.reward; S.coins += q.reward; for (const [k, v] of Object.entries(q.xp || {})) { S.skills[k] ||= { xp: 0 }; lv0[k] ??= lvl(k).L; S.skills[k].xp += v; xpGot[k] = (xpGot[k] || 0) + v; }   /* 0.1.92: some quests give skill XP */ S.qstep = (S.qstep || 0) + 1; S.jNew = (S.jNew || 0) + 1; last = q; n++; if (curQuest()) qProg(curQuest()); }   // the next quest starts counting now
  if (!n) return;
  rDots();
  if (!quiet) for (const k in lv0) { const to = lvl(k).L; if (to > lv0[k]) setTimeout(() => { celebrate(k, lv0[k], to); rPanel(); }, 500); }   // 0.1.95
  const next = curQuest(), L = lineOf(last), ended = !next || lineOf(next) !== L;
  const opened = S.skAll ? [] : QUESTS.slice(S.qstep - n, S.qstep).flatMap(q => q.unlock || []);
  let rw = `+${fmt(coins)} coins`; for (const k in xpGot) rw += ` · +${fmt(xpGot[k])} ${SKILL[k].name} XP`; for (const id in won) rw += ` · ${won[id] > 1 ? `+${fmt(won[id])} ` : ''}${ITEMS[id].name}`; if (ended) { S.plat = (S.plat || 0) + PLAT_STORY; rw += ` · ${PLAT}+${PLAT_STORY} Platinum`; }   // a whole story done: some Platinum too
  if (!quiet) {
    if (ended && L.area) { const a = AREAS[L.area]; bigPop('Quest story complete', L.area === 'center' ? 'Homestead unlocked!' : `${a.name} unlocked!`, rw, TROPHY, L.area === 'center' ? 'Your land is ready. Tap to start building.' : `New land to build on. Tap to go there.`, 'home'); homeTab(); }
    else bigPop(n > 1 ? `${n} quests complete` : 'Quest complete', last.name, rw, TROPHY, ended ? (next ? `${L.name} finished! New story: ${lineOf(next).name}` : `${L.name} finished!`) : `Next: ${next.name} · ${next.desc}`);   // no Go button: the quest guide shows the way
  }
  if (opened.includes('crafting')) craftOn(true, dexOn());   // the Bone needle
  if (!quiet) opened.forEach(id => { bigPop('New skill unlocked', SKILL[id].name, 'Tap to open it', skillIcon(SKILL[id]), SKILL[id].d, 'skill:' + id); });
  if (!quiet && S.qstep > CASTLE_QUEST && S.qstep - n <= CASTLE_QUEST) { bigPop('Dungeon unlocked', CASTLE.title, 'Tap to go there', `<span class="ic">${miniTarget(DUN_FOES[1].look)}</span>`, 'Five rooms, and the Ebony King in the last one', 'castle'); if ($('dunBox')) rSkill(); }   // 0.1.101a
  questGift(quiet);
  if (!quiet) setTimeout(() => npcSay(), 1200);
  rTop(); if (view === 'skills') rSkills(); if (view === 'quests') rQuests(); save();
}
/* ---------- SIDE QUESTS (0.1.113, see js/content.js) ----------
   Under the story card: not started (their line and a Start button), or the step you're on. Finished ones are listed under the map */
const rwText = q => `${COIN}${fmt(q.reward)}` + Object.entries(q.xp || {}).map(([k, v]) => ` · ${fmt(v)} ${SKILL[k].name} XP`).join('');
function sideHTML() {
  const l = SIDE_QUESTS.filter(q => sideShown(q) && !sideDone(q.id)); if (!l.length) return '';
  return `<h2 class="kind" id="sideQ">Side quest${l.length > 1 ? 's' : ''} <small class="sqopt">Optional</small></h2>` + l.map(q => {
    const s = sideAt(q.id), x = sideStep(q), L = lvl(q.sk).L, say = (npc, t) => `<div class="qsay">${npcFace(npc)}<p><b>${NPCS[npc].name}</b>${t}</p></div>`;
    if (!s && L < q.lvl) return `<div class="card quest qc sideq qnext"><div class="qbody"><small class="qchain">Opens at ${SKILL[q.sk].name} level ${q.lvl}</small><b>${q.name}</b><small>${q.about}</small><span class="qprog"><span class="mini"><i style="width:${Math.min(100, L / q.lvl * 100)}%"></i></span><small class="prog">${L} / ${q.lvl}</small></span></div><span class="qside"><span class="qlk" aria-label="Locked">${LOCK}</span></span></div>`;
    if (!s) { const all = q.steps.reduce((t, y) => { t.reward += y.reward; for (const k in y.xp || {}) t.xp[k] = (t.xp[k] || 0) + y.xp[k]; return t; }, { reward: 0, xp: {} });
      return `<div class="card quest qc sideq">${say(q.npc, q.say)}<div class="qbody"><small class="qchain">${q.steps.length} steps</small><b>${q.name}</b><small>${q.about}</small><small class="qrw">Rewards: ${rwText(all)} · ${PLAT}${PLAT_STORY} · Hunter's Quiver recipe</small></div><span class="qside"><button class="btn gold" data-sidestart="${q.id}">Start</button></span></div>`; }
    const p = Math.min(x.goal, s.c || 0);
    return `<div class="card quest qc sideq">${say(x.npc, x.say)}<div class="qbody"><small class="qchain">${q.name} · Step ${s.k + 1} of ${q.steps.length}</small><b>${x.name}</b><small>${x.desc} <span class="qhint">· ${x.hint}</span></small>
      <span class="qprog"><span class="mini"><i style="width:${p / x.goal * 100}%"></i></span><small class="prog">${fmt(p)} / ${fmt(x.goal)}</small></span><small class="qrw">Rewards: ${rwText(x)}${s.k === q.steps.length - 1 ? ` · ${PLAT}${PLAT_STORY} · Hunter's Quiver recipe` : ''}</small></div><span class="qside"><button class="btn" data-sidedo="${q.id}">Go</button></span></div>`;
  }).join('');
}
function sideDoneHTML() {
  const l = SIDE_QUESTS.filter(q => sideDone(q.id)); if (!l.length) return '';
  return '<h2 class="kind">Completed side quests</h2>' + l.map(q => `<details class="fold qcomplete" data-fold="qd:s_${q.id}"${S.qdClosed?.['s_' + q.id] === false ? ' open' : ''}><summary><span class="fname">${q.name}</span><span class="qstory">✓ Side quest complete</span></summary><div class="list">${q.steps.map((x, k) => `<div class="card quest got"><div class="qnum">Step ${k + 1}</div><div><b>${x.name}</b><small class="qdone">${x.desc}</small></div><span class="pill ok">✓ Completed</span></div>`).join('')}</div></details>`).join('');
}
function sideGo() { questSub = 'story'; go('quests'); setTimeout(() => ($('p-quests').querySelector('.sideq') || $('sideQ'))?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80); }
/* Something you only make once is made: Crafting goes back to a recipe you can still use */
function onceTidy() {
  const a = action(); if (S.on || !a?.once || onceWhy(a) !== 'have') return;
  const id = bestAct(S.act.skill, x => !x.once); if (!id) return; S.act = { skill: S.act.skill, action: id }; S.last = { ...S.last, [S.act.skill]: id }; hits = 0;
  if (typeof booted !== 'undefined' && booted) { restart(); rScene(); rAll(); } save();
}
/* A step that's met pays out right away, like the story. Also says so once when a side quest opens */
function checkSide(quiet) {
  let any = false;
  for (const q of SIDE_QUESTS) {
    if (!sideAt(q.id)) { if (!quiet && !S.sideSaid?.[q.id] && sideOpen(q)) { S.sideSaid = { ...S.sideSaid, [q.id]: 1 }; bigPop('New side quest', q.name, 'Optional', npcFace(q.npc), `${NPCS[q.npc].name} has something to ask you`, 'side'); any = true; } continue; }
    const s = S.side[q.id], x = sideStep(q); if (!x || (s.c || 0) < x.goal) continue;
    const lv0 = {}; S.coins += x.reward; for (const [k, v] of Object.entries(x.xp || {})) { S.skills[k] ||= { xp: 0 }; lv0[k] = lvl(k).L; S.skills[k].xp += v; }
    s.k++; s.c = 0; any = true; const end = s.k >= q.steps.length, nx = q.steps[s.k]; if (end) S.plat = (S.plat || 0) + PLAT_STORY;
    if (quiet) continue;
    bigPop(end ? 'Side quest complete' : 'Side quest: step done', end ? q.name : x.name, rwText(x) + (end ? ` · ${PLAT}+${PLAT_STORY} Platinum` : ''), TROPHY, end ? `You learned to make the ${ITEMS[actById(q.recipe).drop].name}. Tap to see the recipe` : `Next: ${nx.name} · ${nx.desc}`, end ? 'skill:crafting:' + q.recipe : 'side');
    for (const k in lv0) { const to = lvl(k).L; if (to > lv0[k]) setTimeout(() => { celebrate(k, lv0[k], to); rPanel(); }, 500); }
  }
  if (!any) return; rTop(); if (!quiet) rDots(); if (view === 'quests') rQuests(); if (view === 'skills' || view === 'skill') rPanel(); save();
}
const actById = id => CRAFT_ACTIONS.find(a => a.id === id);
/* Open the Journal at an achievement: unfold its category, scroll to it and flash it */
function openAch(id) {
  const a = ACHIEVEMENTS.find(x => x.id === id); if (!a) return;
  achCat = a.cat; jTab = COL_ACH.includes(a) ? 'log' : 'ach'; colCat = null; go('journal');
  requestAnimationFrame(() => { const el = document.querySelector(`[data-achid="${id}"]`); if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.remove('flash'); el.getBoundingClientRect(); el.classList.add('flash'); });
}
/* A big pop-up at the top of the screen for quests and achievements (tap it to go there) */
let popQ = [], popOn = false;
function bigPop(kind, name, reward, icon, next, go) { popQ.push({ kind, name, reward, icon, next, go }); if (!popOn) showPop(); }
function showPop() {
  const p = popQ.shift(); if (!p) { popOn = false; return; }
  popOn = true;
  let el = $('bigPop'); if (!el) { el = document.createElement('div'); el.id = 'bigPop'; el.className = 'bigpop'; document.body.append(el);
    el.addEventListener('click', () => { const g = el.dataset.go; if (g) g === 'events' ? go('events') : g === 'dq' ? (questSub = 'daily', dqView = dqDueDay(), go('quests')) : g === 'inbox' ? go('inbox') : g === 'side' ? sideGo() : g === 'quiver' ? openQuiver() : g === 'achtab' ? (jTab = 'ach', achCat = null, go('journal')) : g.startsWith('ach:') ? openAch(g.slice(4)) : g === 'castle' ? goThere('act:strength:ebony') : /^skill:\w+:/.test(g) ? goThere(g) : questGo(g); el.classList.remove('go'); clearTimeout(el._t); setTimeout(showPop, 250); }); }   // tapping anywhere goes there
  el.dataset.go = p.go || '';
  const ach = p.go?.startsWith('ach:'); if (/quest/i.test(p.kind)) sfx('quest'); else if (ach || / unlocked$/.test(p.kind)) sfx('achievement');   // 0.1.101d: each pop-up plays its sound as it appears
  el.innerHTML = `<div class="ic">${p.icon}</div><div><small>${p.kind}</small><b>${p.name}</b>${ach && p.next ? `<span class="nx">${p.next}</span>` : ''}<span class="rw">${p.reward}</span>${!ach && p.next ? `<span class="nx">${p.next}</span>` : ''}</div>${p.go ? `<span class="btn popgo">${ach ? 'View' : 'Go'}</span>` : ''}`;
  el.classList.remove('go'); el.getBoundingClientRect(); el.classList.add('go');
  clearTimeout(el._t); el._t = setTimeout(() => { el.classList.remove('go'); setTimeout(showPop, 300); }, p.next ? 5000 : 3500);
}
/* ---------- 0.1.81: Story Quests (a trail map) and Daily Quests, under the Journal's Quests tab ---------- */
let questSub = 'story', dqView = null, mapView = null;   // mapView: which story map is shown (null: the one you're on)   // which of the two is open; which day's daily quests are shown (null: today)
/* The trail: each quest story is a landmark, its quests are stepping stones up to the next one. Starts at the bottom */
const mapIdx = () => { const c = curMap(); return mapView != null && mapView <= c ? mapView : c; };
/* 0.1.84: a map with a painting: one marker per story (progress ring), fog over places not reached yet.
   0.1.84a: markers and labels are ordinary page text over the picture (same sizes as the rest of the game on any screen),
   a road line shows the way you came, and "You are here" marks the story you're on */
function paintedMapHTML(M, mi) {
  const q = S.qstep || 0, last = mi === mapCount() - 1;
  let nextShown = false;
  const fog = [], marks = [], roads = [];
  const pct = ([x, y]) => `left:${x / 10}%;top:${y / 10}%`;
  M.L.forEach((L, i) => {
    const a = M.area[L.id], n = L.quests.length, step = Math.max(0, Math.min(q - L.start, n)), done = step >= n, open = q >= L.start;
    if (!open) fog.push(`<span class="pmfog" style="left:${a[0] / 10 - 6}%;top:${a[1] / 10 - 6}%;width:${a[2] / 10 + 12}%;height:${a[3] / 10 + 12}%"></span>`);   // 0.1.92: soft mist (the blur filter drew boxes on iPhone)
    if (open && M.road?.[L.id]) roads.push(M.road[L.id].map(p => p.join(',')).join(' '));
    if (!open && nextShown) return;
    if (!open) nextShown = true;
    const sub = done ? '✓ Complete' : open ? `${step} / ${n}` : `After ${M.L[i - 1]?.name || ''}`;
    marks.push(`<button class="pmk ${done ? 'done' : open ? 'pmnow' : 'fog'}" style="${pct(M.pos[L.id])}"${open ? ` data-qline="${L.id}" aria-label="${L.name}, ${done ? 'complete' : `${step} of ${n}`}"` : ' disabled'}>
      ${open && !done ? '<span class="pmhere">You are here</span>' : ''}<span class="pmc" style="--p:${done ? 1 : step / n}"><span>${done ? '✓' : open ? `${step}/${n}` : '?'}</span></span>
      <span class="pml"><b>${open ? `${QUEST_LINES.indexOf(L) + 1}. ${L.name}` : 'Next story'}</b><small>${sub}</small></span></button>`);
  });
  if (M.exit && !last && mapDone(M)) roads.push(M.exit.map(p => p.join(',')).join(' '));
  if (M.L.every(L => q >= L.start) && M.more) marks.push(`<span class="pmmore" style="${pct(M.more)}">${last ? 'More stories coming soon' : `Next map: ${QUEST_MAPS[mi + 1].name}`}</span>`);
  return `<div class="smap pmap"${M.ratio ? ` style="aspect-ratio:${M.ratio}"` : ''}><img src="${M.img}" alt="" draggable="false"><svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
    ${roads.map(r => `<polyline class="pmroad0" points="${r}"/><polyline class="pmroad" points="${r}"/>`).join('')}</svg>${fog.join('')}${marks.join('')}</div>`;
}
function storyMapHTML() {
  const mi = mapIdx(), M = QUEST_MAPS[mi], last = mi === mapCount() - 1;
  const W = 320, q = S.qstep || 0, shown = M.L.filter((L, i) => q >= L.start || (i && q >= M.L[i - 1].start));   // the next story shows in fog
  const nodes = [];
  if (shown.length === M.L.length) shown.push(last ? { id: 'more', soon: true, name: 'More stories', sub: 'Coming soon', quests: [] }
    : { id: 'next', soon: true, name: 'Next map', sub: mapDone(M) ? QUEST_MAPS[mi + 1].name : 'Finish this map', quests: [] });   // the top of the map
  shown.forEach(L => {
    const fog = L.soon || q < L.start;
    nodes.push({ L, land: true, fog });
    if (!fog) L.quests.forEach((x, k) => nodes.push({ L, k, st: L.start + k < q ? 'done' : L.start + k === q ? 'cur' : 'todo' }));
  });
  let y = 50; const pts = [];
  for (let i = nodes.length - 1; i >= 0; i--) {   // laid out from the top (newest) down
    const n = nodes[i]; y += n.land ? 56 : 23; n.y = y; if (n.land) y += 32;
    n.x = W / 2 + Math.sin(n.y / 95) * 92; pts.unshift([n.x, n.y]);
  }
  const H = y + 40, path = pts.length > 1 ? 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L') : '';
  const trees = Array.from({ length: Math.round(H / 70) }, (_, i) => { const r = dqRng('tree' + i); const ty = 30 + r() * (H - 60), side = r() < .5 ? 22 + r() * 30 : W - 22 - r() * 30; return `<g class="smtree"><circle cx="${side}" cy="${ty}" r="${7 + r() * 5}"/><circle cx="${side + 9}" cy="${ty + 4}" r="${5 + r() * 4}"/></g>`; }).join('');
  const cur = nodes.find(n => n.st === 'cur');
  const out = nodes.map(n => {
    if (!n.land) return `<circle class="smst ${n.st}" cx="${n.x.toFixed(1)}" cy="${n.y}" r="${n.st === 'cur' ? 8 : 6}"/>`;
    const L = n.L, step = Math.max(0, Math.min(q - L.start, L.quests.length)), done = step >= L.quests.length, right = n.x < W / 2;
    const lx = right ? n.x + 36 : n.x - 36, anchor = right ? 'start' : 'end', id = 'smc' + L.id;
    if (n.fog) return `<g class="smfog"><circle cx="${n.x.toFixed(1)}" cy="${n.y}" r="28"/><text x="${n.x.toFixed(1)}" y="${n.y + 8}" text-anchor="middle" class="smq">?</text><text x="${lx.toFixed(1)}" y="${n.y - 2}" text-anchor="${anchor}" class="smname">${L.soon ? L.name : 'Next story'}</text><text x="${lx.toFixed(1)}" y="${n.y + 15}" text-anchor="${anchor}" class="smsub">${L.soon ? L.sub : `After ${QUEST_LINES[QUEST_LINES.indexOf(L) - 1].name}`}</text></g>`;
    return `<g class="smland${done ? ' done' : ' now'}" data-qline="${L.id}" role="button" tabindex="0" aria-label="${L.name}, ${done ? 'complete' : `${step} of ${L.quests.length}`}"><clipPath id="${id}"><circle cx="${n.x.toFixed(1)}" cy="${n.y}" r="26"/></clipPath>
      <circle class="smring" cx="${n.x.toFixed(1)}" cy="${n.y}" r="30"/><image href="${L.pic || ''}" x="${(n.x - 26).toFixed(1)}" y="${n.y - 26}" width="52" height="52" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>
      <text x="${lx.toFixed(1)}" y="${n.y - 2}" text-anchor="${anchor}" class="smname">${L.name}</text><text x="${lx.toFixed(1)}" y="${n.y + 15}" text-anchor="${anchor}" class="smsub">${done ? '✓ Complete' : `${L.place ? L.place + ' · ' : ''}${step} / ${L.quests.length}`}</text></g>`;
  }).join('');
  const hero = cur ? `<g class="smhero"><circle cx="${cur.x.toFixed(1)}" cy="${cur.y - 24}" r="13"/><text x="${cur.x.toFixed(1)}" y="${cur.y - 19}" text-anchor="middle">${(S.name || 'You').trim()[0].toUpperCase()}</text><path d="M${(cur.x - 5).toFixed(1)} ${cur.y - 12} L${cur.x.toFixed(1)} ${cur.y - 6} L${(cur.x + 5).toFixed(1)} ${cur.y - 12}Z"/></g>` : '';
  const c = curMap(), done = M.L.filter(L => q >= L.start + L.quests.length).length;
  const one = mapCount() < 2;   // a single map: no arrows, no "Map 1 of 1"
  const head = `<div class="smhead">${one ? '' : `<button class="btn ghost smnav" data-qmap="${mi - 1}"${mi ? '' : ' disabled'} aria-label="Previous map">‹</button>`}<div><b>${M.name}</b><small>${one ? '' : `Map ${mi + 1} of ${mapCount()} · `}${done} of ${M.L.length} stories done</small></div>${one ? '' : `<button class="btn ghost smnav" data-qmap="${mi + 1}"${mi < c ? '' : ' disabled'} aria-label="Next map">›</button>`}</div>`;
  if (M.img) return head + paintedMapHTML(M, mi);
  return head + `<div class="smap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Quest map">${trees}<path class="smpath" d="${path}"/>${out}${hero}</svg></div>`;
}
/* Under the map: only the stories you've finished (the one you're on is in the card at the top) */
function storyLinesHTML() {
  const done = QUEST_MAPS[mapIdx()].L.filter(L => (S.qstep || 0) >= L.start + L.quests.length).reverse();   // newest first (0.1.84a)
  if (!done.length) return '';
  return '<h2 class="kind">Completed stories</h2>' + done.map(L => {
    const rows = L.quests.map((q, k) => `<div class="card quest got"><div class="qnum">Step ${k + 1}</div><div><b>${q.name}</b><small class="qdone">${q.desc}</small></div><span class="pill ok">✓ Completed</span></div>`).join('');
    return `<details class="fold qcomplete" data-fold="qd:${L.id}" data-line="${L.id}"${S.qdClosed?.[L.id] === false ? ' open' : ''}><summary><span class="qlno">${QUEST_LINES.indexOf(L) + 1}</span><span class="fname">${L.name}</span><span class="qstory">✓ Quest story complete</span></summary><div class="list">${rows}</div></details>`;
  }).join('');
}
/* Daily Quests: the week's card on top, then one day's 7 quests (today unless you pick another day) */
function dailyQuestsHTML() {
  const D = dqEnsure();
  if (!D?.days) return `<div class="card"><div><b>Daily quests</b><small>Your device's clock looks wrong, so daily quests are paused. Set it to the right time and come back.</small></div></div>`;
  const today = dqDay(), fulls = dqFulls(), due = dqDue(), d = dqView != null && dqView <= today ? dqView : today;
  const end = new Date(); end.setHours(24, 0, 0, 0); end.setDate(end.getDate() + 6 - today);
  const left = end - new Date(), dl = Math.floor(left / 864e5), hl = Math.floor(left % 864e5 / 36e5);
  const slots = DQ_DAYS.map((nm, i) => { const l = D.days[i], open = l ? l.filter(q => !dqMet(q)).length : 0, wait = due.q.some(x => x[0] === i) || due.days.includes(i);
    return `<button class="dqslot${D.full[i] ? ' full' : ''}${i === today ? ' today' : ''}${i === d ? ' sel' : ''}${i > today ? ' later' : ''}${wait ? ' dot' : ''}" data-dqday="${i}"${i > today ? ' aria-disabled="true"' : ''} aria-label="${nm}${wait ? ', rewards to claim' : ''}${D.full[i] ? ', all done' : l ? `, ${open} left` : ''}"><small>${nm}</small><span>${D.full[i] ? '✓' : l ? `${l.length - open}/${l.length}` : ''}</span></button>`; }).join('');
  const marks = DQ_DAYS.map((x, i) => `<span class="dqrw${D.full[i] ? ' got' : ''}">${PLAT}${D.full[i] > 1 ? D.full[i] : D.full[i] ? DQ_TOPUP.from : DQ_DAY_PLAT}</span>`).join('');   // 0.1.103: what each day gives
  const bonus = Object.entries(DQ_CARD).map(([t, p]) => due.card.includes(t) ? `<button class="btn gold clm" data-dqget="card:${t}" aria-label="Claim ${p} Platinum for ${t} full days"><small>${t} days</small><b>Claim ${PLAT}${p}</b></button>` : `<span class="${D.card[t] ? 'got' : ''}"><small>${t} days</small><b>${D.card[t] ? '✓ ' : '+'}${PLAT}${p}</b></span>`).join('');
  const list = D.days[d] || [], swaps = DQ_SWAPS - (D.sw[d] || 0), done = list.filter(dqMet).length, ready = list.filter(q => dqMet(q) && !q.c).length;
  const rank = q => q.c ? 2 : dqMet(q) ? 0 : 1;   // rewards to claim first, collected ones last
  const cards = list.map((q, i) => [q, i]).sort((x, y) => rank(x[0]) - rank(y[0]) || x[1] - y[1]).map(([q, i]) => { const a = dqAct(q), r = dqReward(q); if (!a) return '';
    const icon = a.hp || a.steal ? `<div class="ic">${miniTarget(a.look)}</div>` : a.drop && ITEMS[a.drop] ? rIcon(a.drop) : `<div class="ic">${skillIcon(SKILL[q.s])}</div>`;
    return `<div class="card dq${q.c ? ' got' : dqMet(q) ? ' rdy' : ''}" data-dqc="${d}:${i}">${icon}<div><b>${dqText(q)}</b><small class="dqrwd">Rewards: <span class="nw">${COIN}${fmt(r.coins)}</span> · <span class="nw">${fmt(r.xp)} ${SKILL[q.s].name} XP</span></small>${q.c ? '' : `<span class="qprog"><span class="mini"><i style="width:${q.p / q.n * 100}%"></i></span><small class="prog">${fmt(q.p)} / ${fmt(q.n)}</small></span>`}</div>
      <span class="qside">${q.c ? '<span class="pill ok">✓ Claimed</span>' : dqMet(q) ? `<button class="btn gold clm" data-dqget="${d}:${i}" aria-label="Claim the reward: ${dqText(q)}">Claim</button>` : `${swaps > 0 ? `<button class="btn ghost dqsw" data-dqswap="${d}:${i}" aria-label="Swap for a different quest" title="Swap for a different quest (${swaps} left for this day)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-4.6L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.6L20 16"/><path d="M20 20v-4h-4"/></svg></button>` : ''}<button class="btn ghost dqsw dqpinb${dqPinIs(d, i) ? ' on' : ''}" data-dqpin="${d}:${i}" aria-pressed="${dqPinIs(d, i)}" aria-label="${dqPinIs(d, i) ? 'Unpin from the top bar' : 'Pin to the top bar'}" title="${dqPinIs(d, i) ? 'Unpin from the top bar' : 'Pin to the top bar'}">${PIN_IC}</button><button class="btn" data-dqgo="${d}:${i}" aria-label="Start: ${dqText(q)}">Go</button>`}</span></div>`; }).join('');
  const toQ = list.filter(q => !dqMet(q)).length, inQ = !!dqPack(d);
  return `<div class="card dqweek"><div class="dqhead"><b>This week</b><small>${fulls} of 7 days done</small></div>
      <div class="dqtimes"><span><small>Next daily quests</small><b data-evtimer="midnight">${hms(untilMidnight())}</b></span><span><small>New week</small><b>${dl ? `${dl}d ` : ''}${hl}h</b></span></div>
      <div class="dqslots">${slots}</div><div class="dqrws">${marks}</div>
      <div class="dqbon"><i>Bonus</i>${bonus}</div>
      <small class="dqnote">Finish all of a day's quests to earn its Platinum. Full days add up to the bonuses. Missed days stay open until Sunday ends, and anything you haven't claimed by then is collected for you. If two days ask for the same thing, both count up together.</small></div>
    <div class="dqdayhead"><b>${d === today ? 'Today' : DQ_DAYS[d] + (d === today - 1 ? ' (yesterday)' : '')}</b><small>${done} / ${list.length} done · ${D.full[d] ? `✓ ${PLAT}${D.full[d] > 1 ? D.full[d] : DQ_TOPUP.from} earned` : `all ${list.length}: ${PLAT}+${DQ_DAY_PLAT}`}</small></div>
    ${due.days.includes(d) ? `<button class="btn gold clm wide clday" data-dqget="day:${d}">Claim ${PLAT}${DQ_DAY_PLAT} Platinum for a full day</button>` : ready > 1 ? `<button class="btn gold wide clday" data-dqget="all:${d}">Claim all ${ready} rewards</button>` : ''}${toQ ? `<button class="btn ghost dqall${inQ ? ' in' : ''}" data-dqqall="${d}">${inQ ? '✓ All in your Task queue' : `${TQ_ADD_IC}Add All Daily Quests to Queue`}</button>${inQ ? '' : '<small class="dqalln">Takes one queue slot. Missing materials are gathered or made first.</small>'}` : ''}<div class="list">${cards || '<p class="note">No quests for this day.</p>'}</div>`;
}
/* 0.1.103: the rest of the Platinum for days finished before it went up */
setTimeout(function top() { if (typeof CLOUD === 'undefined' || CLOUD.state === 'loading' || (CLOUD.user && !CLOCK.ok)) return setTimeout(top, 2000);   // on a slow start the account files come in later: wait for them
  const n = dqTopUp(); if (n) { save(); rTop(); if (view === 'quests') rQuests(); toast(`+${n} Platinum: Daily Quests give more now, and so do the days you've already done`); } }, 6000);
/* Daily quests just finished: one pop-up for all of them, which leads to their rewards */
const dqDueDay = () => { const u = dqDue(), t = dqDay(), l = [...u.q.map(x => x[0]), ...u.days]; return !l.length || l.includes(t) ? null : l[l.length - 1]; };
function dqDone(met) {
  const full = met.some(({ d }) => S.dq.days[d].every(dqMet));
  bigPop(met.length > 1 ? `${met.length} daily quests complete` : 'Daily quest complete', met.length > 1 ? 'Nice work' : dqText(met[0].q), met.length > 1 ? 'Claim your rewards' : 'Claim your reward', TROPHY, full ? 'A full day of daily quests!' : '', 'dq');
  rDots(); rQTrack(); if (view === 'quests') rQuests();
}
function rQuests() {
  if (view === 'journal') return rJournal();   // the same news can change either page
  const sub = `<div class="seg" role="tablist"><button data-qsub="story" aria-selected="${questSub === 'story'}">Story Quests</button><button data-qsub="daily" aria-selected="${questSub === 'daily'}"${dqDue().n ? ' class="dot clw"' : ''}>Daily Quests</button></div>`;
  if (questSub === 'daily') { $('p-quests').innerHTML = sub + dailyQuestsHTML(); return; }
  $('p-quests').innerHTML = sub + questPagerHTML() + sideHTML() + storyMapHTML() + storyLinesHTML() + sideDoneHTML();
  qpInit();
}
function rEvents() { $('p-events').innerHTML = eventsHTML(); }
/* 0.1.107: the Journal holds what you've done: Achievements, and the Collection Log */
function rJournal() {
  const seg = `<div class="seg" role="tablist"><button data-qtab="ach" aria-selected="${jTab === 'ach'}"${achDue().some(a => !COL_ACH.includes(a)) ? ' class="dot clw"' : ''}>Achievements</button><button data-qtab="log" aria-selected="${jTab === 'log'}"${achDue().some(a => COL_ACH.includes(a)) ? ' class="dot clw"' : ''}>Collection Log</button></div>`;
  if (jTab === 'log') { $('p-journal').innerHTML = seg + colHTML(); return; }
  /* Achievements: a tile per category (how many earned, a bar, points); tap one to see its achievements */
  const earned = ACHIEVEMENTS.filter(a => achGot(a.id)).length, waitN = achDue().length, shownN = achShown().length;
  const catIcon = c => c.skill ? skillIcon(SKILL[c.skill]) : picIcon(c.img);
  const catInfo = c => { const list = achShown().filter(a => a.cat === c.id), got = list.filter(a => achGot(a.id));
    return { list, got, due: list.filter(a => S.ach[a.id] === 'ready').length, pts: got.reduce((t, a) => t + a.pts, 0), all: list.reduce((t, a) => t + a.pts, 0) }; };
  const head = `<div class="aphead"><div><small>Achievement points</small><b>${fmt(achPoints())}</b></div><div><small>Earned</small><b>${earned} / ${shownN}</b></div></div>`;
  const C = achCat && ACH_CATS.find(c => c.id === achCat);
  if (!C) {
    const tiles = ACH_CATS.map(c => { const k = catInfo(c); if (!k.list.length) return ''; const done = k.got.length === k.list.length;
      return `<button class="achtile${done ? ' done' : ''}${k.due ? ' dot clw' : ''}" data-achcat="${c.id}">${catIcon(c)}<b>${c.name}</b><small>${k.got.length} / ${k.list.length}${done ? ' ✓' : ''}</small><span class="mini"><i style="width:${k.got.length / k.list.length * 100}%"></i></span><small class="atpts">${k.due ? `${k.due} to claim` : `${k.pts} / ${k.all} pts`}</small></button>`; }).join('');
    $('p-journal').innerHTML = seg + head + `<p class="note" style="text-align:left;margin:-4px 0 12px">Achievement points count toward your rank in Rankings. Tap a category to see its achievements.</p>${waitN > 1 ? `<button class="btn gold wide clday" data-achget="all">Claim all ${waitN} achievements</button>` : ''}<div class="achgrid">${tiles}</div>`;
    return;
  }
  const k = catInfo(C);
  /* In progress first (closest to done at the top), then the ones you've earned */
  const pct = a => Math.min(1, a.progress() / a.goal);
  const rows = [...k.list].sort((a, b) => ((S.ach[b.id] === 'ready') - (S.ach[a.id] === 'ready')) || (achGot(a.id) - achGot(b.id)) || pct(b) - pct(a)).map(a => {   // rewards to claim at the top
    const has = achGot(a.id), rd = S.ach[a.id] === 'ready', p = Math.min(a.goal, a.progress()), f = a.fmtv || fmt;
    return `<div class="card ach${has ? ' got' : rd ? ' rdy' : ''}" data-achid="${a.id}">${achIcon(a)}<div><b>${a.name}</b><small>${a.desc}</small>${titleOfAch(a.id) ? `<small class="achttl">Title: ${titleBadge(titleOfAch(a.id))}</small>` : ''}${has || rd ? '' : `<span class="mini"><i style="width:${p / a.goal * 100}%"></i></span><small class="prog">${f(p)} / ${f(a.goal)}</small>`}</div><span class="achrw"><span class="ptsb${has ? ' on' : ''}">${has ? '✓ ' : ''}${a.pts} pts</span><small class="achplat${has ? ' on' : ''}">${PLAT}${platOf(a)}</small>${has ? '' : rd ? `<button class="btn gold clm" data-achget="${a.id}" aria-label="Claim ${a.name}">Claim</button>` : `<button class="achpin${S.achPin === a.id ? ' on' : ''}" data-achpin="${a.id}" aria-label="${S.achPin === a.id ? 'Unpin' : 'Pin'} ${a.name}">${S.achPin === a.id ? 'Pinned' : 'Pin'}</button>`}</span></div>`;
  }).join('');
  $('p-journal').innerHTML = seg + `<button class="achback" data-achcat="">‹ All achievements</button>
    <div class="achcathead">${catIcon(C)}<div><b>${C.name}</b><small>${k.got.length} / ${k.list.length} earned · ${k.pts} / ${k.all} pts</small><span class="mini"><i style="width:${k.got.length / k.list.length * 100}%"></i></span></div></div>
    ${k.due > 1 ? `<button class="btn gold wide clday" data-achget="cat">Claim all ${k.due}</button>` : ''}<div class="list">${rows}</div>`;
}
let achCat = null;   // the achievement category open in the Journal (null: the tiles)
/* THE COLLECTION LOG (0.1.107): everything you can get in the game today (COLLECT, js/content.js), in groups.
   What you've ever had stays ticked off, even once it's sold or used up. The rewards along the top are achievements */
let colCat = null, colShow = 'all', colSort = 'cat';   // the group open (null: the tiles), which items show, and how the log is sorted: 'cat' (the tiles), 'rar' or 'name'
const COL_GROUPS = [   // Weapons and Armor come first (0.1.108b)
  { id: 'weapons', name: 'Weapons', img: 'art/icons/wep-steel-sword.webp', test: id => ITEMS[id].skill === 'strength' && ITEMS[id].type === 'weapon' },
  { id: 'armor', name: 'Armor and shields', img: 'art/icons/wep-steel-shield.webp', test: id => ['strength', 'dexterity'].includes(ITEMS[id].skill) && ITEMS[id].type === 'armor' },
  { id: 'gather', get name() { return SKILL.crafting.actions ? 'Logs, bars and leather' : 'Logs, ores and bars'; }, img: ITEMS.bar_steel.look.iconImg, cats: ['logs', 'ores', 'bars', 'leathers'] }, { id: 'gems', name: 'Gems and jewelry', skill: 'jewel', cats: ['gems'], test: id => !!ITEMS[id].jewel },
  { id: 'food', name: 'Food and fish', skill: 'cooking', cats: ['food', 'bait'] }, { id: 'bows', name: 'Bows and arrows', skill: 'fletching', cats: ['fletchmat', 'bolts', 'fletched'], test: id => id === 'hunter_quiver' || (ITEMS[id].skill === 'dexterity' && ITEMS[id].type === 'weapon') },
  { id: 'drops', name: 'Monster drops', skill: 'strength', cats: ['drops'] }, { id: 'tools', name: 'Tools and outfits', skill: 'mining', test: id => !!ITEMS[id].slot },
  { id: 'misc', name: 'Everything else', img: 'art/story/ic-trophy.webp', test: () => true }];
/* The parts of a category's page (0.1.108b): by material for weapons, armor and tools; by kind for the rest. Anything new that fits none goes under Other */
const COL_MATS = ['Training', 'Bronze', 'Iron', 'Steel', 'Mithril', 'Ebony', 'Moonsilver', 'Emberforged', 'Starmetal'], COL_KINDS = ['dagger', 'sword', 'whammer', 'gsword', 'baxe', 'helm', 'plate', 'legs', 'gloves', 'boots', 'shield', 'axe', 'pick', 'hammer'];
const COL_WOODS = ['normal', 'oak', 'willow', 'maple', 'spruce', 'yew', 'cedar', 'redwood'];
const colMat = id => COL_MATS.find(m => ITEMS[id].name.startsWith(m + ' '));
const COL_HIDES = CRAFT_SETS.map(s => s.name), colArch = id => /^xbow_/.test(id) ? 'Crossbows' : ITEMS[id].wkind === 'shortbow' ? 'Shortbows' : ITEMS[id].wkind === 'longbow' ? 'Longbows' : /^fl_arrow_/.test(id) ? 'Arrows' : /^fl_bolt_(?!shafts)/.test(id) ? 'Bolts' : id === 'hunter_quiver' ? 'Other' : 'Parts';   // 0.1.114: bows are weapons once Dexterity is out
const COL_SECS = {
  weapons: [COL_MATS, colMat], armor: [[...COL_MATS, ...COL_HIDES], id => colMat(id) || COL_HIDES.find(m => ITEMS[id].name.startsWith(m + ' '))],
  tools: [[...COL_MATS, 'Other tools', 'Outfits'], id => colMat(id) || (ITEMS[id].type === 'tool' ? 'Other tools' : 'Outfits')],
  gather: [['Logs', 'Ores', 'Bars', 'Leather'], id => ({ logs: 'Logs', ores: 'Ores', bars: 'Bars', leathers: 'Leather' })[catOf(id)]],
  gems: [['Gems', 'Jewelry'], id => ITEMS[id].jewel ? 'Jewelry' : 'Gems'],
  food: [['Cooked', 'Raw', 'Burnt', 'Bait'], id => catOf(id) === 'bait' ? 'Bait' : ['Cooked', 'Raw', 'Burnt'].find(k => ITEMS[id].name.startsWith(k + ' '))],
  get bows() { return SKILL.dexterity.soon ? [['Bows', 'Arrows & Misc'], id => /bow$/i.test(ITEMS[id].name) ? 'Bows' : 'Arrows & Misc'] : [['Shortbows', 'Longbows', 'Crossbows', 'Arrows', 'Bolts', 'Parts'], colArch]; },
};
/* the order inside a part: same kinds in the same order everywhere, arrows from Bronze up, bows from Normal to Yew */
function colRank(g, id) {
  const n = ITEMS[id].name, k = (list, x) => { const i = list.indexOf(x); return i < 0 ? 99 : i; };
  if (g === 'armor' && ITEMS[id].skill === 'dexterity') return CRAFT_PIECES.findIndex(q => id.startsWith(q.p + '_'));
  if (g === 'bows' && !SKILL.dexterity.soon) { const w = COL_WOODS.findIndex(x => id === 'fl_stock_' + x); if (w >= 0) return 20 + w; if (/^limbs_/.test(id)) return 40 + k(COL_MATS, colMat(id)); if (ITEMS[id].slot) return ITEMS[id].req; return colMat(id) ? k(COL_MATS, colMat(id)) : k(['fl_shafts', 'fl_headless', 'fl_bolt_shafts', 'sinew', 'bow_string'], id); }
  if (g === 'weapons' || g === 'armor' || g === 'tools') return colMat(id) || ITEMS[id].type === 'tool' ? k(COL_KINDS, id.split('_')[0]) : k(SKILLS.map(s => s.id), ITEMS[id].skill);   // outfits: a skill's pieces stay together
  if (g === 'bows') return /bow$/i.test(n) ? k(COL_WOODS, (/^(\w+) \w+bow$/.exec(n)?.[1] || 'normal').toLowerCase()) * 2 + /longbow/i.test(n) : colMat(id) ? k(COL_MATS, colMat(id)) : 20 + k(['fl_headless', 'fl_shafts', 'bow_string', 'sinew'], id);
  if (g === 'food') return k(COLLECT, id.replace(/^(cooked|burnt)_/, 'raw_'));   // the same food in the same place under Cooked, Raw and Burnt
  if (g === 'gather') return SKILLS.flatMap(s => s.actions || []).find(a => a.drop === id)?.lvl ?? 0;   // by level
  return 0;
}
function colSections(g, ids, show) {
  const grid = l => `<div class="bgrid colgrid">${l.map(colTile).join('')}</div>`, S2 = COL_SECS[g]; if (!S2) return grid(show);
  const [names, of] = S2, sec = id => { const x = of(id); return names.includes(x) ? x : 'Other'; };
  return [...names, 'Other'].map(nm => { const l = show.filter(id => sec(id) === nm).sort((a, b) => colRank(g, a) - colRank(g, b)), t = ids.filter(id => sec(id) === nm), n = t.filter(colHas).length;
    return l.length ? `<h3 class="colrar colpart${n === t.length ? ' full' : ''}"><b>${nm}</b><small>${n} / ${t.length}${n === t.length ? ' ✓' : ''}</small></h3>${grid(l)}` : ''; }).join('');
}
let colMap = null;
const colGroups = () => { if (!colMap || colMap.n !== COLLECT.length) { colMap = new Map(COL_GROUPS.map(g => [g.id, []])); for (const id of COLLECT) colMap.get(COL_GROUPS.find(g => g.test?.(id) || g.cats?.includes(catOf(id))).id).push(id); colMap.n = COLLECT.length; } return colMap; };
function colTile(id) {
  const has = colHas(id);
  return `<button class="btile coltile${has ? ' has' : ' no'}" data-item="${id}" aria-label="${ITEMS[id].name + (has ? ', found' : ', not found yet')}"><span class="bti" style="--rc:${has ? rar(id).c : 'transparent'}">${itemIcon(id)}</span><small>${ITEMS[id].name}</small></button>`;
}
/* Every item on one page: by rarity (the rarest first, each with its own count) or from A to Z */
function colAllHTML(got, all) {
  const show = COLLECT.filter(id => colShow === 'all' || colHas(id) === (colShow === 'got')), az = (a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name);
  const grid = ids => `<div class="bgrid colgrid">${ids.map(colTile).join('')}</div>`, rarOf = id => RARITY[ITEMS[id].rarity] ? ITEMS[id].rarity : 'common';
  const body = !show.length ? `<p class="empty">${colShow === 'got' ? 'Nothing found yet.' : 'You\'ve found everything!'}</p>` : colSort === 'name' ? grid([...show].sort(az))
    : Object.keys(RARITY).reverse().map(r => { const ids = show.filter(id => rarOf(id) === r).sort(az), of = COLLECT.filter(id => rarOf(id) === r); return ids.length ? `<h3 class="colrar" style="--rc:${RARITY[r].c}"><b>${RARITY[r].name}</b><small>${of.filter(colHas).length} / ${of.length}</small></h3>${grid(ids)}` : ''; }).join('');
  return segBtns('data-colshow', [['all', 'All'], ['need', `Missing ${all - got}`], ['got', `Found ${got}`]], colShow) + body;
}
function colHTML() {
  const got = colCount(), all = COLLECT.length, icon = g => g.skill ? skillIcon(SKILL[g.skill]) : picIcon(g.img), G = COL_GROUPS.find(g => g.id === colCat), bar = (n, t) => `<span class="mini"><i style="width:${t ? n / t * 100 : 0}%"></i></span>`;
  if (G) {
    const ids = colGroups().get(G.id), n = ids.filter(colHas).length, show = ids.filter(id => colShow === 'all' || colHas(id) === (colShow === 'got'));
    return `<button class="achback" data-colcat="">‹ Collection Log</button>
      <div class="achcathead">${icon(G)}<div><b>${G.name}</b><small>${n} / ${ids.length} found</small>${bar(n, ids.length)}</div></div>
      ${segBtns('data-colshow', [['all', 'All'], ['need', `Missing ${ids.length - n}`], ['got', `Found ${n}`]], colShow)}
      ${show.length ? colSections(G.id, ids, show) : `<p class="empty">${colShow === 'got' ? 'Nothing found here yet.' : 'You\'ve found everything here!'}</p>`}`;
  }
  const ACH = COL_ACH.filter(a => !a.hidden || S.ach[a.id]), next = ACH.find(a => !achGot(a.id) && S.ach[a.id] !== 'ready'), due = ACH.filter(a => S.ach[a.id] === 'ready');
  const steps = ACH.map(a => { const g = achGot(a.id), rd = S.ach[a.id] === 'ready', t = titleOfAch(a.id);
    return `<div class="colstep${g ? ' got' : rd ? ' rdy' : a === next ? ' next' : ''}" data-achid="${a.id}"><b>${a.goal}</b><span>${PLAT}${platOf(a)}</span>${t ? `${titleBadge(t)}` : ''}${rd ? `<button class="btn gold clm" data-achget="${a.id}" aria-label="Claim the reward for ${a.goal} items">Claim</button>` : `<small>${g ? '✓ Claimed' : `${Math.min(got, a.goal)} / ${a.goal}`}</small>`}</div>`; }).join('');
  return `<div class="card colhead"><div class="colsum"><b>${got}<small> / ${all}</small></b><span>items found</span></div>${bar(got, all)}<small class="colnext">${next ? `${next.goal - got} more for your next reward` : due.length ? 'Your rewards are ready' : 'Every reward is yours'}</small></div>
    <div class="colsteps" id="colSteps">${steps}</div>
    <p class="note" style="text-align:left;margin:4px 0 12px">Anything you've ever had counts, even if you sold it or used it up. New items are added as the game grows.</p>
    <div class="colsort"><span>Sort by</span>${segBtns('data-colsort', [['cat', 'Category'], ['rar', 'Rarity'], ['name', 'Name']], colSort)}</div>
    ${colSort !== 'cat' ? colAllHTML(got, all) : `<div class="achgrid">${COL_GROUPS.map(g => { const ids = colGroups().get(g.id); if (!ids.length) return ''; const n = ids.filter(colHas).length, done = n === ids.length;
      return `<button class="achtile${done ? ' done' : ''}" data-colcat="${g.id}">${icon(g)}<b>${g.name}</b><small>${n} / ${ids.length}${done ? ' ✓' : ''}</small>${bar(n, ids.length)}</button>`; }).join('')}</div>`}`;
}
const colTo = () => { const s = $('colSteps'), e = s?.querySelector('.rdy') || s?.querySelector('.next'); if (e) s.scrollLeft = e.offsetLeft - s.offsetLeft - 8; };   // the row of rewards starts at the one that matters now
document.addEventListener('click', e => {
  const b = e.target.closest('[data-colcat],[data-colshow],[data-colsort]'); if (!b) return; const d = b.dataset;
  if (d.colsort) { if (d.colsort === colSort) return; colSort = d.colsort; colShow = 'all'; } else if (d.colshow) colShow = d.colshow; else { colCat = d.colcat || null; colShow = 'all'; }
  rJournal(); if (d.colcat != null) { $('main').scrollTop = 0; $('scroller').scrollTop = 0; } colTo();
});
let showCode = false, confirmRestore = false, restoreText = '';
function backupAction(a) {
  if (a === 'copy') {
    const code = saveCode();
    (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject())
      .then(() => toast('Save code copied'))
      .catch(() => { showCode = true; rSettings(); const t = $('saveOut'); if (t) { t.focus(); t.select(); } toast('Copy the code from the box'); });
    return;
  }
  if (a === 'show') { showCode = !showCode; rSettings(); return; }
  if (a === 'cancel') { confirmRestore = false; rSettings(); return; }
  if (a === 'restore') { if (!readCode(restoreText)) { toast("That code doesn't look right"); return; } confirmRestore = true; rSettings(); return; }
  if (a === 'restore2') {
    const d = readCode(restoreText); if (!d) { toast("That code doesn't look right"); return; }
    S = d; hits = 0; vs = S.act.skill; confirmRestore = false; restoreText = ''; showCode = false;
    save(); restart(); rScene(); rAll(); rSettings(); toast('Progress restored');
  }
}
/* Settings (0.2.01): short enough to see at once. Each part is one row that says how it's set; tapping it opens what's inside, and closes the one that was open */
let setOpen = '';
const SCENE_TIMES = [['', 'Match'], ['day', 'Day'], ['night', 'Night']];
const lookSays = () => ({ light: 'Always light', dark: 'Always dark', auto: 'Follows your device\'s light or dark mode', dynamic: `Light by day, dark from 7 PM to 7 AM your time. It's ${clockNight() ? 'night' : 'day'} now` })[lookSet()];
function rSettings() {
  const sw = (k, t, d) => `<button class="set" role="switch" aria-checked="${!!S.set[k]}" data-set="${k}"><span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span><span class="sw"></span></button>`;
  const pct = v => Math.round(v * 100), vol = (k, t, id, v) => `<div class="set vrow"><label for="${id}"><b>${t}</b></label><input type="range" id="${id}" min="0" max="100" value="${pct(v)}" aria-label="${t} volume"><button class="swb" role="switch" aria-checked="${!!S.set[k]}" aria-label="${t}" data-set="${k}"><span class="sw"></span></button></div>`;
  const pick = (t, says, attr, list, now) => `<div class="set col"><span><b>${t}</b>${says ? `<small>${says}</small>` : ''}</span><div class="seg tsz n${list.length}" role="radiogroup" aria-label="${t}">${list.map(([k, n]) => `<button data-${attr}="${k}" role="radio" aria-checked="${now === k}" aria-selected="${now === k}">${n}</button>`).join('')}</div></div>`;
  const grp = (id, t, says, body) => { const on = setOpen === id; return `<section class="sgrp sfold${on ? ' open' : ''}"><button class="set sfh" data-sgo="${id}" aria-expanded="${on}"><span><b>${t}</b><small>${says}</small></span><span class="chev">›</span></button>${on ? body() : ''}</section>`; };
  const song = songPick() || SONGS[0].id, txt = textPick(), sizes = ['Smaller', 'Default', 'Larger'], isOn = (k, t) => `${t} ${S.set[k] ? 'on' : 'off'}`;
  const signed = typeof CLOUD !== 'undefined' && CLOUD.state === 'in', nm = signed ? (CLOUD.name || CLOUD.user?.displayName || 'Signed in') : 'Guest adventurer', acct = signed && !CLOUD.admin;
  $('p-settings').innerHTML = `<h2>Settings</h2>
  <button class="set profrow" data-prof="profile"><span class="pav">${signed ? esc((nm[0] || '?').toUpperCase()) : PERSON}</span><span><b>${esc(nm)}</b><small>${signed ? 'Title, account and game stats' : 'Sign in to save your progress'}</small></span><span class="chev">›</span></button>
  <div class="sgrid">
  ${grp('display', 'Display', `${{ light: 'Light', dark: 'Dark', auto: 'Auto', dynamic: 'Dynamic' }[lookSet()]} mode, ${sizes[txt].toLowerCase()} text`, () => pick('Appearance', lookSays(), 'night', [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto'], ['dynamic', 'Dynamic']], lookSet())
    + pick('Time of day in scenes', { '': 'Day in light mode, night in dark mode', day: 'Always day outside', night: 'Always night outside' }[sceneSet()], 'sctime', SCENE_TIMES, sceneSet())
    + pick('Text size', '', 'text', sizes.map((t, k) => [textSteps()[k], t]), textSteps()[txt])
    + sw('scene', 'Show the scene', 'Your character at work') + sw('fx', 'Action effects', 'Wood chips, sparks and shaking') + sw('float', 'Floating numbers', 'Items, XP and damage as you earn them') + sw('low', 'Battery saver', 'Fewer effects. You still earn the same'))}
  ${grp('sound', 'Sound', `${isOn('music', 'Music')}, ${isOn('sfx', 'effects')}`, () => vol('music', 'Music', 'vol', S.set.vol ?? .5) + vol('sfx', 'Effects', 'sfxVol', S.set.sfxVol ?? .7)
    + ('audioSession' in navigator ? sw('loud', 'Play in silent mode', 'Even when your iPhone is on silent') : '')
    + `<div class="set col"><span><b>Main song</b><small>By Fig. Each place to fight has its own song</small></span><div class="seg songs" role="radiogroup" aria-label="Main song">${songList().map(x => `<button data-song="${x.id}" role="radio" aria-checked="${song === x.id}" aria-selected="${song === x.id}">${x.name}</button>`).join('')}</div></div>`)}
  ${grp('game', 'Gameplay', `${isOn('guide', 'Quest guide')}, ${isOn('perfect', 'Perfect hits')}`, () => sw('guide', 'Quest guide', 'Shows what to tap next in Getting Started') + sw('perfect', 'Perfect hits', `Tap as the ring closes for +${perfPct()} XP, or damage in fights`) + sw('goStart', 'Go starts the activity', 'For daily quests. Off: Go only takes you to the skill') + sw('story', 'Story speech cards', 'Characters speak when a quest starts')
    + sw('autoBack', 'Back to the scene', 'Scrolls back up after 5 seconds without a tap') + (mouseDesk.matches ? '' : sw('landSide', 'Side by side in landscape', 'The list beside the scene, not under it')))}
  ${grp('push', 'Notifications', typeof pushSays === 'function' ? pushSays() : '', () => typeof pushHTML === 'function' ? pushHTML() : '')}
  ${grp('save', 'Save data', acct ? 'Saved to your account' : signed ? 'Saved to your account, reset' : 'Save code, restore and reset', () => `${signed ? '' : `<div class="set col"><span><b>Save code</b><small>Without an account, your progress lives only in this browser. Keep this code safe to get it back on any device.</small></span>
    <span class="row2"><button class="btn" data-backup="copy">Copy save code</button><button class="btn ghost" data-backup="show">${showCode ? 'Hide code' : 'Show code'}</button></span>
    ${showCode ? `<textarea id="saveOut" readonly rows="3">${saveCode()}</textarea>` : ''}</div>
    <div class="set col"><span><b>Restore from a code</b><small>This replaces your current progress.</small></span>
    <textarea id="saveIn" rows="2" placeholder="Paste a save code">${restoreText.replace(/</g, '&lt;')}</textarea>
    <span class="row2">${confirmRestore ? '<span class="warn">Replace your current progress?</span><button class="btn ghost" data-backup="cancel">Cancel</button><button class="btn red" data-backup="restore2">Restore</button>' : '<button class="btn ghost" data-backup="restore">Restore</button>'}</span></div>`}
    ${acct ? '<div class="set"><span><small>Your progress saves by itself and loads on any device you sign in on.</small></span></div>' : `<div class="set"><span><b>${confirmReset ? 'Erase everything?' : 'Reset progress'}</b><small>${confirmReset ? 'This cannot be undone.' : 'Start over from level 1 with no coins or items'}</small></span><span style="display:flex;gap:8px">${confirmReset ? '<button class="btn ghost" data-reset="no">Cancel</button><button class="btn red" data-reset="yes">Erase</button>' : '<button class="btn ghost redtxt" data-reset="ask">Reset</button>'}</span></div>`}`)}
  ${grp('help', 'Help', 'Report a problem', () => '<div class="set col"><span><b>Report a problem</b><small>Copies details about your game and device to paste in a message to the developer. No passwords or save data.</small></span><span class="row2"><button class="btn" data-dbg="copy">Copy debug info</button></span></div>')}
  </div>
  <p class="aboutlinks"><a href="about.html">About the game</a> · <a href="privacy.html">Privacy policy</a> · <a href="${FEEDBACK_URL}" target="_blank" rel="noopener">Discord</a></p>
  <button class="ver" data-notes="1">${GAME_NAME} · ${GAME_VERSION} · What's new</button>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-sgo]'); if (!b) return; const id = b.dataset.sgo; setOpen = setOpen === id ? '' : id; confirmReset = confirmRestore = false; rSettings();
  const n = document.querySelector(`[data-sgo="${id}"]`); n?.focus({ preventScroll: true }); if (setOpen) n?.scrollIntoView({ block: 'nearest' });
});

/* Placeholders for features that arrive with multiplayer */
const soon = (icon, title, text) => `<div class="soonbox">${icon}<b>${title}</b><span>${text}</span></div>`;
const CAL = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2zm-2 7v10h14V9zm3 3h3v3H8z"/></svg>';
let rankBy = 'total';
const titleTag = () => { const t = TITLES.find(x => x.id === S.title); return t ? `${titleBadge(t)}` : ''; };
const RANKS = () => [
  { id: 'total', name: 'Total level', val: () => totalLvl(), show: v => `Lv ${v}`, sub: () => `${fmt(SKILLS.reduce((t, s) => t + (S.skills[s.id]?.xp || 0), 0))} XP` },
  { id: 'gold', name: 'Total Gold', val: () => S.coins, show: v => fmt(v), coin: true },
  { id: 'ach', name: 'Achievement points', val: () => achPoints(), show: v => `${fmt(v)} pts`, sub: () => `${ACHIEVEMENTS.filter(a => achGot(a.id)).length} / ${achShown().length} achievements` },
  ...[...SKILLS].sort((a, b) => (b.group === 'combat') - (a.group === 'combat')).map(s => ({ id: s.id, name: s.name, icon: s, val: () => lvl(s.id).L, show: v => `Lv ${v}`, sub: () => `${fmt(S.skills[s.id]?.xp || 0)} XP` })),
];
function rRankings() {
  const list = RANKS(), r = list.find(x => x.id === rankBy) || list[0];
  const chips = list.map(x => `<button class="chip2" data-rank="${x.id}" aria-pressed="${x.id === r.id}">${x.name}</button>`).join('');
  const v = r.val();
  const x = document.querySelector('#p-rankings .cats')?.scrollLeft || 0;
  $('p-rankings').innerHTML = `<h2>Rankings</h2><div class="cats" role="group" aria-label="Rank by">${chips}</div>
    <div class="board">
      <div class="brow me"><span class="medal">#1</span><span class="who">${r.icon ? skillIcon(r.icon) : TROPHY}<b>You</b>${titleTag()}</span><span class="valbox"><span class="val">${r.coin ? COIN : ''}${r.show(v)}</span><small>${r.sub ? r.sub() : '&nbsp;'}</small></span></div>
    </div>
    <p class="note" style="text-align:left">You're the only adventurer so far. Other players will join these rankings when multiplayer arrives.</p>`;
  const row = document.querySelector('#p-rankings .cats'), sel = row.querySelector('[aria-pressed=true]');
  row.scrollLeft = x;
  const left = sel.offsetLeft - row.offsetLeft, right = left + sel.offsetWidth;
  if (left < row.scrollLeft || right > row.scrollLeft + row.clientWidth) row.scrollLeft = left - 16;
}
function rGuilds() {
  $('p-guilds').innerHTML = `<h2>Guilds</h2>${soon('<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5zm0 4.5L9.5 9 12 15l2.5-6z"/></svg>', 'Guilds arrive with multiplayer', 'Team up with friends, share a guild bank, take on guild quests together and climb the guild rankings.')}`;
}
function rPanel() { ({ skills: rSkills, skill: rSkill, combat: rSkill, home: rHome, shop: rShop, bag: rBag, quests: rQuests, events: rEvents, journal: rJournal, wiki: () => rWiki(), rankings: rRankings, inbox: () => rInbox(), guilds: rGuilds, settings: rSettings })[view](); }
/* The look: the gold-rimmed design (body.calm) is the game's look. ?look=off in the address shows the plain older one, to compare.
 */
/* The name on screen and in the browser tab come from GAME_NAME */
const LOGO = 'art/story/logo2.webp';
function applyName() {
  if (!$('brand').querySelector('img')) $('brand').innerHTML = `<img src="${LOGO}" alt="${GAME_NAME}" width="900" height="355" draggable="false">`;   // (the claude.ai preview's page still has the old name written in it)
  const sp = document.querySelector('#splash .sptitle'); if (sp) { document.querySelector('#splash .sptree')?.remove(); sp.outerHTML = `<img src="${LOGO}" alt="${GAME_NAME}" class="splogo">`; }
  if (!/claude/.test(location.hostname)) document.title = GAME_NAME; document.querySelector('meta[name=apple-mobile-web-app-title]')?.setAttribute('content', GAME_NAME); }
applyName();
function setLook() {
  if (S.set.autoBack === undefined) S.set.autoBack = true;   // on unless turned off
  const q = new URLSearchParams(location.search).get('look');
  setUi3(); setNight(); if (!document.documentElement.classList.contains('ui3')) document.body.classList.toggle('calm', q !== 'off');
}
/* The storybook design. It was tried out beside the old one (now archived: Alpha 0.1.119aa) until 0.2.00, and it's the only one since. html.ui3 is always on */
const UI3_FONT = 'https://fonts.googleapis.com/css2?family=Bitter:wght@600&family=Fira+Sans:wght@400;600&display=swap';
let ui3Now = null;   // (index.html already has the class, so everything before the game starts looks right)
function setUi3() {
  const h = document.documentElement, on = true; delete S.set.ui3; delete S.set.ui2;   // (the switches from when it was being tried out)
  try { localStorage.removeItem('gw_ui3'); } catch (e) {}
  if (!on) h.classList.remove('ui3pre'); if (on === ui3Now || (!on && ui3Now === null && !h.classList.contains('ui3'))) return; ui3Now = on;
  storyMon(on); h.classList.toggle('ui3', on); document.body.classList.toggle('calm', !on); if (on) h.dataset.theme = 'light'; else delete h.dataset.theme;
  const o = $('skov'); if (o) (on ? document.querySelector('.stage .scene') : $('scene')).insertAdjacentElement(on ? 'afterend' : 'beforeend', o);
  if (on && !$('ui3css')) for (const [id, u] of [['ui3css', 'story.css?v=' + GAME_VERSION.split(' ').pop()], ['ui3font', UI3_FONT]]) { const l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; l.href = u; l.onload = () => { if (typeof fitView === 'function') fitView(); }; document.head.append(l); }
  try { fitTabs(); } catch (e) {}   // not there yet on the first call: it runs by itself then
  document.querySelectorAll('link[rel="apple-touch-icon"],link[rel="icon"]').forEach(l => { l.setAttribute('href', `icons/${on ? 'glade' : 'ig'}-${l.rel === 'icon' ? 192 : 180}.png`); });
  if (typeof FACES !== 'undefined') FACES.clear(); if (typeof PROF_HERO !== 'undefined' && PROF_HERO.st) { PROF_HERO.st.stop(); PROF_HERO.cv?.remove(); PROF_HERO.cv = null; }   // your hero in the other look's drawing
  bgNow = ''; ui3Bits(); if (typeof booted !== 'undefined' && booted) setSong(); if (stageView()) try { rScene(); } catch (e) {} requestAnimationFrame(() => dispatchEvent(new Event('resize')));
}
/* DARK MODE (0.2.01): S.set.look is 'dark', 'auto' (the same as the phone) or 'dynamic' (dark from 7 in the evening to 7 in the morning, by the player's clock); not there: light, how everyone starts.
   S.set.sctime is the time of day in the scenes: 'day' or 'night'; not there: the same as the look. The colors are in story.css (html.night), the night in the scenes too (html.nsc), its pictures in art/story/night (same names), and index.html puts the class on before anything shows */
const NIGHT_MQ = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null, lookSet = () => ['dark', 'auto', 'dynamic'].includes(S.set.look) ? S.set.look : 'light', sceneSet = () => ['day', 'night'].includes(S.set.sctime) ? S.set.sctime : '';
const clockNight = () => { const h = new Date().getHours(); return h >= 19 || h < 7; };
const isNight = () => typeof document !== 'undefined' && document.documentElement.classList.contains('nsc');   // is it night in the scenes?
const nightArt = t => t && isNight() ? t.replace(/art\/story\/((?:wood-|fish-|plaza|fletch-yard|craft-yard|craft-sewing|bg-|huge-|smithy-(?!cat)|kitchen|faith-chapel|jewel-shop|mine-|mon-|npc-|stall-|rock-)[\w-]*)\.webp(?:\?v=\d+)?/g, (u, n) => `art/story/night/${n}.webp${/^(mon|npc|stall|rock|huge)-/.test(n) ? '?v=2' : ''}`) : t;
/* Dark mode: the light in each place, on you and everything that stands there (one filter on their layer; story.css .scene[data-light]) */
const LIGHTS = [[/bg-farm/, 'farm'], [/bg-woods/, 'forest'], [/bg-marsh/, 'marsh'], [/bg-peak/, 'peak'], [/caverns/, 'caverns'], [/bg-eb/, 'castle'], [/plaza/, 'town'], [/fletch-yard|craft-yard/, 'yard'], [/furnace/, 'furnace'], [/anvil/, 'anvil'], [/kitchen/, 'kitchen'], [/craft-sewing/, 'sew'], [/jewel/, 'jewel'], [/chapel/, 'chapel'], [/mine-common/, 'cave'], [/mine-ember|bg2-ember/, 'ember'], [/mine-silver|bg2-(moon|mith|silver)/, 'silver'], [/mine-|bg2-star/, 'star']];   // the same names as PLACES in js/look.js
const lightOf = art => (LIGHTS.find(([r]) => r.test(art || '')) || [0, 'moon'])[1];
function setNight() {
  const k = lookSet(), on = k === 'dark' || (k === 'auto' && !!NIGHT_MQ?.matches) || (k === 'dynamic' && clockNight()), sc = sceneSet() ? sceneSet() === 'night' : on, h = document.documentElement; try { k === 'light' ? localStorage.removeItem('gw_look') : localStorage.setItem('gw_look', k); } catch (e) {}
  const was = h.classList.contains('night'), wasSc = h.classList.contains('nsc'); if (was === on && wasSc === sc && setNight.ran) return; setNight.ran = 1;
  h.classList.toggle('night', on); h.classList.toggle('nsc', sc); h.dataset.theme = on ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', on ? '#1b2018' : '#f6e6cd'); document.querySelector('meta[name=color-scheme]')?.setAttribute('content', on ? 'dark' : 'light only');
  if (typeof PROF_HERO !== 'undefined' && PROF_HERO.st) { PROF_HERO.st.stop(); PROF_HERO.cv?.remove(); PROF_HERO.cv = null; }   // drawn again with the other scenery
  if ((was !== on || wasSc !== sc) && typeof booted !== 'undefined' && booted) { bgNow = ''; if (stageView()) try { rScene(); } catch (e) {} if (view !== 'settings' || !document.querySelector('#p-settings :is(textarea,input):focus')) rPanel(); }
}
NIGHT_MQ?.addEventListener?.('change', () => setNight());
setInterval(() => { if (lookSet() === 'dynamic') setNight(); }, 20000);   // the sun goes down while you play
document.addEventListener('visibilitychange', () => { if (!document.hidden && lookSet() === 'dynamic') setNight(); });
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-night],[data-sctime]'); if (!b) return; const d = b.dataset;
  if ('night' in d) { if (d.night === 'light') delete S.set.look; else S.set.look = d.night; } else if (d.sctime) S.set.sctime = d.sctime; else delete S.set.sctime;
  save(); setNight(); rSettings();
});
/* The storybook scenes (one skill at a time, Logging first): the painting, the girl's frames and the trees. It plays on the game's own timing (actFrame in js/acts.js) */
const STORY = { logging: { bg: 'art/story/wood-full.webp', quiet: true, back: () => woodBack(), front: () => woodFront(), n: 12, w: 830, h: 810, s: .1788, feet: 795, edge: 774,   // s: size in the scene. feet, edge: where the soles and the axe's edge are in a frame
  hero: l => `art/story/logger-${S.look?.h === 'f' ? 'f' : 'm'}-${l.body === 'body_flannel' ? 1 : 0}${l.waist === 'belt_utility' ? 1 : 0}${l.head === 'hat_trapper' ? 1 : 0}.webp`,   // the one you play, and what they're wearing: the flannel, the belt with its pouches and apron, and the hat
  tool: l => l.mainHand ? `art/story/axe-${/^axe_(bronze|iron|steel|mith|moon|ember)$/.test(l.mainHand) ? l.mainHand.slice(4) : 'steel'}.webp` : '',   // the axe is its own picture, on top
  still: '122 -45 730 900', art: 'huge', any: 'oak', tall: 400, hit: 168, shade: '#34501a', at: 318, base: 224, k: .655, tree: { spruce: [444, 220, 172], cedar: [461, 237, 204], oak: [559, 292, 252], normal: [560, 276, 242], maple: [559, 292, 252], willow: [559, 292, 252], yew: [461, 237, 204], redwood: [444, 220, 172] } },
  mining: { n: 12, w: 830, h: 830, s: .1788, feet: 824, edge: 744,   // the user's Mining Equipment, Ore Collection and Mining Backgrounds packs (story/mine.py, ores.py, cave.py)
  bg: a => CAVE[a?.id] && `art/story/mine-${CAVE[a.id]}.webp`, back: () => caveBack(shown()?.id), front: () => caveFront(shown()?.id),   // Starmetal has no storybook cave yet: the game's own stays
  hero: l => `art/story/miner-${S.look?.h === 'f' ? 'f' : 'm'}-${l.body === 'mine_overalls' ? 1 : 0}${l.head === 'mine_helmet' ? 1 : 0}.webp`,
  tool: l => l.mainHand ? `art/story/pick-${/^pick_(bronze|iron|steel|mith|moon|ember)$/.test(l.mainHand) ? l.mainHand.slice(5) : 'iron'}.webp` : '', spark: 'art/story/pick-sparks.webp',
  still: '130 -30 730 900', art: 'rock', any: 'iron', tall: 508, hit: 175.5, shade: '#20140c', at: 318, base: 225, k: .245, tree: { ...Object.fromEntries(Object.entries({ copper: 73, tin: 72, iron: 84, coal: 74, silver: 74, gold: 72, moon: 84, ember: 85, star: 78, mith: 72 }).map(([o, x]) => [o, [900, 450, x]])) } } };   // big trees that go off the top: width, middle of the trunk, its left side where the axe lands (all 400 tall)
/* Fishing (the user's three backgrounds and their Consistent Fishing Character Set; story/fish.py, story/fisher.py). at: where each picture starts, and the ground, in the scene. to: where the net, the bobber or the harpoon meets the water */
const FISH_AT = a => /harpoon/.test(a?.tool || '') ? 'harpoon' : /pole/.test(a?.tool || '') ? 'rod' : 'net';
/* gx: where the front foot ends up at most, and the painting's left edge at its normal size */
const FISH_S = .42, FISH_PL = { net: { gx: [245, -15.5], x: 134.5, base: 195.6, to: [292, 184], shade: '#6b4a1c' }, rod: { gx: [236, -3], x: 99.5, base: 167.3, to: [313, 190], shade: '#4a260c' }, harpoon: { gx: [236, -15.5], x: 81.5, base: 193.2, to: [275, 189], shade: '#4b4030' } };
const fishPt = (k, p) => [FISH_PL[k].x + p[0] * FISH_S, FISH_PL[k].base - 422 * FISH_S + p[1] * FISH_S];   // a point of a 512 picture, in the scene
/* which drawings: with the Fishing hat or the Fishing vest, the whole outfit (they're painted together) and each tool's own version (their Fishing Equipment pack, story/fisher2.py); without it, the first set, which only has the plain pole and harpoon */
const fishSet = (l, tool) => { const k = FISH_AT({ tool }), hat = l.head === 'fish_hat' || l.body === 'fish_vest'; return k + (hat && /2$/.test(tool || '') ? '2' : '') + (hat ? 'h' : ''); };
const fisherPic = set => noTuft(`art/story/fisher-${S.look?.h === 'f' ? 'f' : 'm'}-${set}.webp`);
/* the boy's hair without the two tufts that looked like horns (story/tufts.py) */
function noTuft(u) { return u.replace(/((cook|faith|jewel)-m|faith-m-robe|jewel-m-apron|craft-m-(sew|tan)|fisher-m-(harpoon|net|rod)|fletch-m-(carve|fiber)|smith-m-(anvil2|furnace))\.webp$/, '$1-t.webp'); }
STORY.fishing = { quiet: true, n: 12, w: 512, h: 512, at: 300, still: '28 66 310 382', hero: l => fisherPic(fishSet(l, l.mainHand)), tool: () => '', ground: a => FISH_PL[FISH_AT(a)].base / 240, groundX: a => FISH_PL[FISH_AT(a)].gx,
  bg: a => `art/story/fish-${FISH_AT(a)}.webp`, back: () => fishBack(FISH_AT(shown())), front: () => fishFront(FISH_AT(shown())), spot: a => { const p = FISH_PL[FISH_AT(a)].to; return { x: p[0], y: p[1] }; },
  scene: a => { const p = FISH_PL[FISH_AT(a)].to; return `<g transform="translate(${(p[0] - 243.6).toFixed(1)} ${(p[1] - 201).toFixed(1)})">${targetSVG(a.look, a.id)}</g>`; },   // the ripples and the fish under the water
  girl: a => { const k = FISH_AT(a), P = FISH_PL[k], w = 512 * FISH_S; return `<g data-act="story"><defs><radialGradient id="stShade"><stop offset=".35" stop-color="${P.shade}" stop-opacity=".5"/><stop offset="1" stop-color="${P.shade}" stop-opacity="0"/></radialGradient></defs><ellipse cx="${P.x + 185 * FISH_S}" cy="${P.base - 1}" rx="42" ry="5" fill="url(#stShade)"/><svg x="${P.x}" y="${P.base - 422 * FISH_S}" width="${w}" height="${w}" viewBox="0 0 512 512" overflow="hidden"><image class="actf" data-w="512" x="0" width="6144" height="512" preserveAspectRatio="none" href="${fisherPic(fishSet(loadout('fishing'), a.tool))}"/></svg><g id="actItem"></g><g id="actTop"></g></g>`; } };
/* their own timing (js/acts.js plays it): the net lies in the water, the bobber floats and the harpoon is held ready until the try is up */
const FISH_ACT = { net: 'stnet', pole: 'strod', harpoon: 'stharp' };
const storyAct = K => { if (K === 'pick' && story('pickpocketing')) { pocketActs(); return 'stpocket'; } if (K === 'cooking' && story('cooking')) { cookActs(); return 'stcook'; } if (K === 'jewel' && story('jewel')) { jewelActs(); return 'stjewel'; } if (K === 'faith' && story('faith')) { faithActs(); return 'stfaith'; } if (K === 'fletching' && story('fletching')) { fletchActs(); return FLETCH_AT(shown()) === 'carve' ? 'stcarve' : 'stfiber'; } if (K === 'crafting' && story('crafting')) { craftActs(); return CRAFT_AT(shown()) === 'tan' ? 'sttan' : 'stsew'; } if (K === 'smithing' && story('smithing')) { smithActs(); return SMITH_AT(shown()) === 'furnace' ? 'stfurnace' : 'stanvil'; } if (!FISH_ACT[K] || !story('fishing')) return K; if (!ACTS.stnet) fishActs(); return FISH_ACT[K]; };   // js/acts.js loads after this file, so its tables are filled the first time they're needed
const FISH_XY = { f: { net: { 9: [329, 384], 10: [244, 358], 11: [209, 350], 0: [207, 350] }, tip: [[335, 191], [348, 190], [334, 146], 0, 0, [436, 150], [437, 184], [432, 257], [418, 267], [380, 202], [350, 169], [338, 176]], back: [58, 180], own: 5, bob: [26, 30],
    harp: { 7: [458, 410, 36], 8: [436, 395, 31], 9: [386, 360, 26], 10: [342, 363, 26], 11: [332, 360, 26], 0: [338, 366, 26], 1: [339, 368, 26] } },
  m: { net: { 9: [344, 368], 10: [263, 336], 11: [213, 328], 0: [208, 330] }, tip: [[324, 134], [330, 144], 0, 0, 0, [404, 155], [431, 205], [441, 250], [410, 273], [386, 218], [333, 160], [325, 135]], back: [70, 110], own: 5, bob: [36, 48],
    harp: { 7: [467, 417, 34], 8: [436, 382, 28], 9: [411, 354, 24], 10: [386, 347, 24], 11: [367, 350, 24], 0: [358, 361, 25], 1: [355, 368, 25] } } };
/* the same points in the outfit's drawings. at: the boy's reinforced pole has no line painted while he winds up, so it's drawn to these places */
const FISH_XY2 = { f: { bob: [26, 30], net: { 9: [327, 386], 10: [241, 360], 11: [211, 355], 0: [207, 353] },
    rodh: { tip: [[322, 197], [329, 198], [327, 156], 0, 0, [416, 167], [418, 197], [418, 260], [408, 273], [365, 204], [341, 173], [326, 187]], back: [53, 194] },
    rod2h: { tip: [[345, 190], [359, 193], [350, 148], 0, 0, [413, 147], [428, 189], [419, 265], [398, 269], [374, 200], [344, 176], [335, 180]], back: [73, 186] },
    harpoonh: { 7: [478, 408, 34], 8: [437, 400, 30], 9: [375, 361, 26], 10: [332, 360, 26], 11: [329, 360, 26], 0: [328, 361, 26], 1: [326, 364, 26] }, harpoon2h: { 7: [464, 405, 34], 8: [455, 411, 32], 9: [383, 359, 27], 10: [338, 360, 27], 11: [330, 359, 27], 0: [335, 362, 27], 1: [332, 363, 27] } },
  m: { bob: [36, 48], net: { 9: [350, 384], 10: [267, 345], 11: [216, 320], 0: [207, 332] },
    rodh: { tip: [[318, 143], [316, 153], 0, 0, 0, [396, 166], [414, 217], [426, 256], [393, 275], [370, 221], [318, 162], [318, 139]], back: [78, 121] },
    rod2h: { tip: [[314, 141], [320, 149], [205, 86], [170, 85], [174, 84], [410, 158], [456, 199], [443, 253], [421, 266], [395, 220], [321, 160], [308, 141]], back: [62, 116], at: { 2: [306, 161], 3: [54, 167], 4: [62, 116] } },
    harpoonh: { 7: [464, 416, 36], 8: [429, 382, 28], 9: [398, 351, 26], 10: [376, 348, 26], 11: [358, 350, 26], 0: [352, 358, 26], 1: [346, 365, 26] }, harpoon2h: { 7: [466, 423, 38], 8: [424, 388, 30], 9: [396, 359, 26], 10: [377, 350, 26], 11: [359, 348, 26], 0: [362, 361, 26], 1: [356, 361, 26] } } };
const fishXY = () => { const h = S.look?.h === 'f' ? 'f' : 'm', set = fishSet(loadout('fishing'), shown()?.tool), A = FISH_XY[h]; if (!set.endsWith('h')) return A; const B = FISH_XY2[h]; return { bob: B.bob, net: B.net, ...(B[set]?.tip ? B[set] : { harp: B[set] }) }; };
/* Smithing (the user's Smithing Animations V4, story/smith.py): bars are smelted at the furnace, everything else is hammered on the anvil. to: where the hammer lands, or the furnace's mouth */
const SMITH_AT = a => a?.group === 'Bars' ? 'furnace' : 'anvil', SMITH_S = .43, SMITH_Y = 205, SMITH_X = { anvil: 71, furnace: 47 }, SMITH_TO = { anvil: [312, 300], furnace: [328, 282] };
const smithPt = (p, k = SMITH_AT(shown())) => ({ x: SMITH_X[k] + p[0] * SMITH_S, y: SMITH_Y - 422 * SMITH_S + p[1] * SMITH_S });   // the furnace stands under the hall's big hood
const smithPic = k => noTuft(`art/story/smith-${S.look?.h === 'f' ? 'f' : 'm'}-${k.replace('anvil', 'anvil2')}.webp`);   // anvil2: boots stay where they stand (story/feet.py)
const smithWear = (k, l) => [l.body === 'smith_apron' && 'apron', l.head === 'smith_goggles' && 'goggles', k === 'anvil' && l.mainHand === 'hammer_ornate' && 'ornate'].filter(Boolean).map(n => smithPic(k + '-' + n));   // their Smithing Equipment pack (story/smithgear.py): each piece is its own picture, drawn over the smith
const smithActs = () => { ACTS.stanvil ||= { ms: [170, 120, 120, 130, 145, 100, 85, 115, 125, 115, 130, 160], hit: 875, every: 'swing', rest: 0 }; ACTS.stfurnace ||= { ms: [145, 125, 130, 140, 145, 125, 140, 150, 165, 125, 130, 150], hit: 955, every: 'try', rest: 0 }; };   // the furnace: whole tosses for each bar, the last ore landing with it
STORY.smithing = { n: 12, w: 512, h: 512, at: 208, still: '96 74 312 352', hero: () => smithPic('anvil'), tool: () => '', more: l => smithWear('anvil', l), scene: () => '', quiet: true, ground: () => SMITH_Y / 240, bg: a => `art/story/smithy-${SMITH_AT(a)}.webp`, back: () => smithBack(SMITH_AT(shown())), front: () => smithFront(SMITH_AT(shown())), spot: a => smithPt(SMITH_TO[SMITH_AT(a)], SMITH_AT(a)),
  girl: a => { const w = 512 * SMITH_S, SMITH_P = { x: SMITH_X[SMITH_AT(a)], base: SMITH_Y }; return `<g data-act="story"><defs><radialGradient id="stShade"><stop offset=".35" stop-color="#1c0f08" stop-opacity=".6"/><stop offset="1" stop-color="#1c0f08" stop-opacity="0"/></radialGradient></defs><ellipse cx="${SMITH_P.x + 180 * SMITH_S}" cy="${SMITH_P.base - 2}" rx="44" ry="6" fill="url(#stShade)"/><ellipse cx="${SMITH_P.x + 332 * SMITH_S}" cy="${SMITH_P.base - 1}" rx="46" ry="6.500" fill="url(#stShade)"/><svg x="${SMITH_P.x}" y="${SMITH_P.base - 422 * SMITH_S}" width="${w}" height="${w}" viewBox="0 0 512 512" overflow="hidden">${[smithPic(SMITH_AT(a)), ...smithWear(SMITH_AT(a), loadout('smithing'))].map(u => `<image class="actf" data-w="512" x="0" width="6144" height="512" preserveAspectRatio="none" href="${u}"/>`).join('')}</svg><g id="anvItem" class="anvitem"></g><g id="actItem"></g><g id="actTop"></g></g>`; } };
/* Cooking (the user's Cooking Animations V2, story/cook.py): the pan is empty in the art, so what you cook is laid in it. pan: the middle of its rim in each pose, and its tilt */
const COOK_S = .43, COOK_Y = 205, COOK_X = 82, COOK_PAN = { f: [[316, 283, 0], [312.7, 280, -1], [309.3, 274, 2], [308, 257.3, -5], [310.7, 235.7, -12], [312.7, 218.3, -19], [311.3, 234, -14], [315.3, 260.3, -6], [318, 278, -2], [318, 282.3, -1], [316.7, 284, 0], [316.7, 284, 0]],
  m: [[315.7, 286.3, 0], [312.3, 282.7, 0], [308.7, 275, 1], [310, 259.3, -4], [307.3, 243.3, -12], [303.7, 230, -19], [299, 252, -14], [305.7, 274, -7], [315, 283.3, -1], [315, 287, 0], [314.7, 287.7, 0], [313.3, 287.7, 0]] };
const cookPt = p => ({ x: COOK_X + p[0] * COOK_S, y: COOK_Y - 422 * COOK_S + p[1] * COOK_S }), cookPan = () => COOK_PAN[S.look?.h === 'f' ? 'f' : 'm'], cookPic = k => noTuft(`art/story/cook-${S.look?.h === 'f' ? 'f' : 'm'}${k ? '-' + k : ''}.webp`);
function cookActs() {
  if (ACTS.stcook) return;
  ACTS.stcook = { ms: [250, 150, 140, 120, 120, 100, 120, 130, 150, 160, 180, 180], hit: 1130, every: 'try', rest: 0 };   // sizzles as the food lands back in the pan
  ACT_ITEM.stcook = (g, top, s, f, a, now) => {
    const id = s ? actOut(now) || actRaw(a) : null, src = id ? actItemPic(id) : '', P = cookPan(), fly = src && f >= 5 && f <= 7, w = 58 * COOK_S, r = 37 * COOK_S, h = 8 * COOK_S;
    /* in the pan: its front edge hides the food's lower part. In the air: whole, turning over once */
    actPutIn(g, src && !fly ? src : '', `<clipPath id="panCut"><path d="M${-r} 0V${-60 * COOK_S}H${r}V0A${r} ${h} 0 0 1 ${-r} 0Z"/></clipPath><g clip-path="url(#panCut)"><g transform="translate(0 ${-5 * COOK_S}) scale(1 .72)">${actPicAt(src, w)}</g></g>`);
    actPutIn(top, fly ? src : '', actPicAt(src, w)); if (!src) return;
    if (!fly) { const p = cookPt(P[f]); actMove(g, p.x, p.y, P[f][2]); return; }
    const st = s.q.st, u = Math.min(1, Math.max(0, (s.t - st[5]) / (st[8] - st[5]))), p = cookPt(actLerp(P[5], P[8], u)); actMove(top, p.x, p.y - 6 * COOK_S - 4 * u * (1 - u) * 24, 360 * u + P[5][2] * (1 - u), 1);
  };
}
const cookHero = l => cookPic(l.head === 'chef_hat' ? 'hat2' : ''), cookWear = l => l.body === 'chef_apron' ? [cookPic('apron2')] : [];   // their Cooking Equipment pack: with the hat on, the hair under it is gone, so that's a picture of its own; the apron is drawn over
STORY.cooking = { n: 12, w: 512, h: 512, at: 218, still: '86 46 336 380', hero: cookHero, tool: () => '', more: cookWear, scene: () => '', quiet: true, ground: () => COOK_Y / 240, bg: 'art/story/kitchen.webp', back: () => cookBack(), front: () => cookFront(), spot: () => cookPt([315, 270]),
  girl: () => { const w = 512 * COOK_S; return `<g data-act="story"><defs><radialGradient id="stShade"><stop offset=".35" stop-color="#1c0f08" stop-opacity=".6"/><stop offset="1" stop-color="#1c0f08" stop-opacity="0"/></radialGradient></defs><ellipse cx="${COOK_X + 208 * COOK_S}" cy="${COOK_Y - 2}" rx="32" ry="5" fill="url(#stShade)"/><ellipse cx="${COOK_X + 318 * COOK_S}" cy="${COOK_Y - 1}" rx="36" ry="6" fill="url(#stShade)"/><svg x="${COOK_X}" y="${COOK_Y - 422 * COOK_S}" width="${w}" height="${w}" viewBox="0 0 512 512" overflow="hidden">${[cookHero(loadout('cooking')), ...cookWear(loadout('cooking'))].map(u => `<image class="actf" data-w="512" x="0" width="6144" height="512" preserveAspectRatio="none" href="${u}"/>`).join('')}</svg><g id="actItem"></g><g id="actTop"></g></g>`; } };
/* Crafting (the user's Crafting Animations V4, story/craft.py): hides are scraped at the rack, everything else is sewn on the stool. Both in the colour of the leather you work on */
const CRAFT_S = .43, CRAFT_Y = 205, CRAFT_X = { tan: 82, sew: 86 }, CRAFT_AT = a => a?.group === 'Leather' || /^cr_(leather|wolf|bear|shadow)$/.test(a?.id || '') ? 'tan' : 'sew';
const craftPt = (at, p) => ({ x: CRAFT_X[at] + p[0] * CRAFT_S, y: CRAFT_Y - 422 * CRAFT_S + p[1] * CRAFT_S }), craftPic = (at, k) => noTuft(`art/story/craft-${S.look?.h === 'f' ? 'f' : 'm'}-${at}${k ? '-' + k : ''}.webp`);
const craftPics = (at, l, hide) => [craftPic(at, l.head === 'craft_hat' ? 'hat' : ''), l.body === 'craft_apron' && craftPic(at, 'apron'), hide && hide !== 'leather' && craftPic(at, hide)].filter(Boolean);   // the crafter (with the raccoon tail hat her hair is tucked in, so that's a picture of its own), the apron, and the hide in another colour
function craftActs() {
  if (ACTS.sttan) return;
  ACTS.sttan = { ms: [210, 130, 160, 130, 130, 160, 180, 180, 140, 120, 120, 180], hit: 560, every: 'try', rest: 0 };   // the scraper starts down the hide
  ACTS.stsew = { ms: [200, 160, 160, 160, 170, 150, 170, 240, 170, 150, 170, 200], hit: 1010, every: 'try', rest: 0 };   // the thread is pulled through
}
STORY.crafting = { n: 12, w: 512, h: 512, at: 218, still: '140 110 206 320', hero: l => craftPics('sew', l)[0], more: l => craftPics('sew', l).slice(1), tool: () => '', scene: () => '', quiet: true, ground: () => CRAFT_Y / 240, bg: a => `art/story/craft-${CRAFT_AT(a) === 'tan' ? 'yard' : 'sewing'}.webp`, back: () => craftBack(CRAFT_AT(shown())), front: () => craftFront(CRAFT_AT(shown())), spot: a => craftPt(CRAFT_AT(a), CRAFT_AT(a) === 'tan' ? [300, 330] : [268, 322]),
  girl: a => { const w = 512 * CRAFT_S, at = CRAFT_AT(a), X = CRAFT_X[at], [c, r] = at === 'tan' ? [172, 26] : [212, 26], [c2, r2] = at === 'tan' ? [308, 42] : [286, 24]; return `<g data-act="story"><defs><radialGradient id="stShade"><stop offset=".35" stop-color="#1c0f08" stop-opacity=".6"/><stop offset="1" stop-color="#1c0f08" stop-opacity="0"/></radialGradient></defs><ellipse cx="${X + c * CRAFT_S}" cy="${CRAFT_Y - 1}" rx="${r}" ry="5" fill="url(#stShade)"/><ellipse cx="${X + c2 * CRAFT_S}" cy="${CRAFT_Y - 1}" rx="${r2}" ry="5" fill="url(#stShade)"/><svg x="${X}" y="${CRAFT_Y - 422 * CRAFT_S}" width="${w}" height="${w}" viewBox="0 0 512 512" overflow="hidden">${craftPics(at, loadout('crafting'), a?.look?.hide).map(u => `<image class="actf" data-w="512" x="0" width="6144" height="512" preserveAspectRatio="none" href="${u}"/>`).join('')}</svg><g id="actItem"></g><g id="actTop"></g></g>`; } };
/* Fletching (the user's Fletching Animations V3, story/fletch.py): strings are pulled from fibers, everything else is carved. The stick is the wood you use */
const FLETCH_S = .43, FLETCH_Y = 205, FLETCH_X = 87, FLETCH_AT = a => a?.group === 'Strings' ? 'fiber' : 'carve', fletchPt = p => ({ x: FLETCH_X + p[0] * FLETCH_S, y: FLETCH_Y - 422 * FLETCH_S + p[1] * FLETCH_S });
const fletchPics = (a, l = {}, at = FLETCH_AT(a)) => { const u = `art/story/fletch-${S.look?.h === 'f' ? 'f' : 'm'}-${at}`, w = at === 'carve' && Object.keys(a?.inputs || {}).map(i => i.match(/^(?:log|fl_stock)_(oak|willow|maple|spruce|yew|cedar|redwood)$/)?.[1]).find(Boolean); return [noTuft(u + (l.head === 'fletch_hat' ? '-hat' : '') + '.webp'), l.body === 'fletch_apron' && u + '-apron.webp', w && `${u}-${w}.webp`].filter(Boolean); };
function fletchActs() {
  if (ACTS.stcarve) return;
  ACTS.stcarve = { ms: [180, 120, 110, 120, 130, 130, 180, 150, 120, 120, 130, 170], hit: 330, every: 'try', rest: 0 };   // the knife bites and slides along
  ACTS.stfiber = { ms: [210, 150, 150, 150, 160, 170, 190, 230, 170, 150, 150, 190], hit: 620, every: 'try', rest: 0 };   // the strands come loose
}
STORY.fletching = { n: 12, w: 512, h: 512, at: 218, still: '136 110 206 320', hero: l => fletchPics(null, l)[0], more: l => fletchPics(null, l).slice(1), tool: () => '', scene: () => '', quiet: true, ground: () => FLETCH_Y / 240, bg: 'art/story/fletch-yard.webp', back: () => fletchBack(), front: () => fletchFront(), spot: a => fletchPt(FLETCH_AT(a) === 'carve' ? [230, 300] : [282, 318]),
  girl: a => { const w = 512 * FLETCH_S, X = FLETCH_X; return `<g data-act="story"><defs><radialGradient id="stShade"><stop offset=".35" stop-color="#1c0f08" stop-opacity=".6"/><stop offset="1" stop-color="#1c0f08" stop-opacity="0"/></radialGradient></defs><ellipse cx="${X + 212 * FLETCH_S}" cy="${FLETCH_Y - 1}" rx="26" ry="5" fill="url(#stShade)"/><ellipse cx="${X + 284 * FLETCH_S}" cy="${FLETCH_Y - 1}" rx="24" ry="5" fill="url(#stShade)"/><svg x="${X}" y="${FLETCH_Y - 422 * FLETCH_S}" width="${w}" height="${w}" viewBox="0 0 512 512" overflow="hidden">${fletchPics(a, loadout('fletching')).map(u => `<image class="actf" data-w="512" x="0" width="6144" height="512" preserveAspectRatio="none" href="${u}"/>`).join('')}</svg><g id="actItem"></g><g id="actTop"></g></g>`; } };
/* Faith (the user's Faith Ritual V2, story/faith.py): kneeling at the altar: the offering is raised, laid in the bowl, and burns while they pray. Bones are the pack's own; anything else lies in the hands as its icon.
   hold: where it is in each pose (0 to 3, and 11 when the next one is picked up), then in the bowl */
const FAITH_S = .43, FAITH_Y = 205, FAITH_X = 75, faithPt = p => ({ x: FAITH_X + p[0] * FAITH_S, y: FAITH_Y - 422 * FAITH_S + p[1] * FAITH_S }), faithBone = id => /bones$/.test(id || ''), faithPic = (b, l = {}) => noTuft(`art/story/faith-${S.look?.h === 'f' ? 'f' : 'm'}${l.body === 'faith_robes' ? '-robe' : ''}${b ? '-bone' : ''}.webp`);
const FAITH_HOLD = { f: { 0: [255, 324], 1: [270, 285], 2: [303, 273], 3: [317, 275], 4: [341, 312], 5: [341, 312], 6: [341, 312], 11: [263, 302] }, m: { 0: [262, 324], 1: [279, 277], 2: [311, 275], 3: [323, 277], 4: [344, 314], 5: [344, 314], 6: [344, 314], 11: [263, 308] } };
function faithActs() {
  if (ACTS.stfaith) return;
  ACTS.stfaith = { ms: [220, 180, 170, 240, 210, 190, 250, 350, 310, 200, 190, 180], hit: 1480, every: 'try', once: true, rest: 8 };   // given as the flame leaps up
  ACT_ITEM.stfaith = (g, top, s, f, a) => {
    const id = actRaw(a), src = id && !faithBone(id) ? actItemPic(id) : '', p = src && FAITH_HOLD[S.look?.h === 'f' ? 'f' : 'm'][f], bowl = f >= 4 && f <= 6;
    actPutIn(g, p && !bowl ? src : '', actPicAt(src, 21)); actPutIn(top, p && bowl ? src : '', `<clipPath id="bowlCut"><path d="M-14 -20H14V0A14 3.500 0 0 1 -14 0Z"/></clipPath><g clip-path="url(#bowlCut)"><g transform="translate(0 -3)">${actPicAt(src, 17)}</g></g>`);
    if (p) { const q = faithPt(p); bowl ? actMove(top, q.x, q.y, 0, 1, f === 6 ? .55 : 1) : actMove(g, q.x, q.y - 2); }
  };
}
STORY.faith = { n: 12, w: 512, h: 512, at: 218, still: '136 110 276 344', hero: l => faithPic(0, l), more: l => [faithPic(1, l)], tool: () => '', scene: () => '', quiet: true, ground: () => FAITH_Y / 240, bg: 'art/story/faith-chapel.webp', back: () => faithBack(), front: () => fireCast(55.5, 65, 24, 'gold') + wleaf([[1, .1, 23, -3], [3, .87, 28, -15]]), spot: () => faithPt([345, 262]),
  girl: a => { const w = 512 * FAITH_S, X = FAITH_X, y = FAITH_Y - 422 * FAITH_S, id = actRaw(a), src = faithBone(id) ? '' : actItemPic(id), [cx, cy] = [X + 239 * FAITH_S, y + 407 * FAITH_S], im = u => `<image class="actf" data-w="512" x="0" width="6144" height="512" preserveAspectRatio="none" href="${u}"/>`;
    return `<g data-act="story"><defs><radialGradient id="stShade"><stop offset=".35" stop-color="#1c0f08" stop-opacity=".6"/><stop offset="1" stop-color="#1c0f08" stop-opacity="0"/></radialGradient></defs><ellipse cx="${X + 208 * FAITH_S}" cy="${FAITH_Y - 7}" rx="30" ry="5" fill="url(#stShade)"/><ellipse cx="${X + 336 * FAITH_S}" cy="${FAITH_Y - 1}" rx="33" ry="5" fill="url(#stShade)"/><svg x="${X}" y="${y}" width="${w}" height="${w}" viewBox="0 0 512 512" overflow="hidden">${im(faithPic(0, loadout('faith')))}${src ? '' : im(faithPic(1, loadout('faith')))}</svg>${src ? `<g transform="translate(${cx - 5} ${cy - 1})">${actPicAt(src, 16)}</g><g transform="translate(${cx + 5} ${cy + 1})">${actPicAt(src, 16)}</g>` : ''}<g id="actItem"></g><g id="actTop"></g></g>`; } };
/* Jewelcrafting (the user's gem faceting animation, story/jewel.py): filing a gem at the bench, then holding it up to the light. The gem is the one you work on */
const JEWEL_S = .43, JEWEL_Y = 205, JEWEL_X = 74, jewelPics = (a, l = {}) => { const h = `art/story/jewel-${S.look?.h === 'f' ? 'f' : 'm'}`, u = h + (l.body === 'jewel_apron' ? '-apron' : ''), k = Object.keys(a?.inputs || {}).map(i => i.match(/^gem_(?:cut_)?(opal|sapphire|emerald|ruby|diamond)$/)?.[1]).find(Boolean); return [noTuft(u + '.webp'), k && `${u}-${k}.webp`, l.head === 'jewel_glass' && h + '-loupe.webp'].filter(Boolean); };
function jewelActs() { ACTS.stjewel ||= { ms: [180, 150, 120, 120, 150, 170, 130, 150, 160, 330, 190, 180], hit: 1020, every: 'try', rest: 9 }; }   // chips fly on the second pass
STORY.jewel = { n: 12, w: 512, h: 512, at: 218, still: '142 106 260 330', hero: l => jewelPics(null, l)[0], more: l => jewelPics(null, l).slice(1), tool: () => '', scene: () => '', quiet: true, ground: () => JEWEL_Y / 240, bg: 'art/story/jewel-shop.webp', back: () => jewelBack(), front: () => wleaf([[1, .04, 22, -4], [3, .93, 27, -15]]), spot: () => ({ x: JEWEL_X + 318 * JEWEL_S, y: JEWEL_Y - 133 * JEWEL_S }),
  girl: a => { const w = 512 * JEWEL_S, X = JEWEL_X; return `<g data-act="story"><defs><radialGradient id="stShade"><stop offset=".35" stop-color="#1c0f08" stop-opacity=".6"/><stop offset="1" stop-color="#1c0f08" stop-opacity="0"/></radialGradient></defs><ellipse cx="${X + 230 * JEWEL_S}" cy="${JEWEL_Y - 2}" rx="32" ry="5" fill="url(#stShade)"/><ellipse cx="${X + 330 * JEWEL_S}" cy="${JEWEL_Y - 1}" rx="28" ry="5" fill="url(#stShade)"/><svg x="${X}" y="${JEWEL_Y - 422 * JEWEL_S}" width="${w}" height="${w}" viewBox="0 0 512 512" overflow="hidden">${jewelPics(a, loadout('jewel')).map(u => `<image class="actf" data-w="512" x="0" width="6144" height="512" preserveAspectRatio="none" href="${u}"/>`).join('')}</svg><g id="actItem"></g><g id="actTop"></g></g>`; } };
const FISH_BIG = { raw_tuna: 38, raw_swordfish: 50, raw_marlin: 54, raw_shark: 56 };
const fishPicAt = (src, n) => src && `<g transform="scale(-1 1)">${actPicAt(src, n)}</g>`;   // the icons face right; on the line and the harpoon they face the fisher
function fishActs() {
  const D = fishXY, caught = (s, now, ms) => s && actWon.ok && now - actWon.at < ms ? actItemPic(actWon.id) : '';
  Object.assign(ACTS, { stnet: { ms: [150, 110, 110, 140, 90, 90, 110, 900, 170, 170, 170, 260], hit: 1880, every: 'try', once: true, rest: 7 }, strod: { ms: [150, 110, 110, 130, 110, 90, 130, 1000, 140, 140, 180, 330], hit: 1975, every: 'try', once: true, rest: 7 }, stharp: { ms: [150, 110, 120, 130, 260, 90, 80, 220, 140, 140, 150, 200], hit: 945, every: 'try', once: true, rest: 4 } });
  Object.assign(ACT_ITEM, {
    stnet(g, top, s, f, a, now) {
      const at = D().net[f], src = at ? caught(s, now, 1100) : ''; actPutIn(g, src, fishPicAt(src, 25)); if (src) { const p = fishPt('net', at); actMove(g, p[0], p[1], 12 * Math.sin(now / 45)); }
      if (s && f >= 7 && f <= 9) { const t = (s.t - s.q.st[7]) / 1000; actRing(top, [FISH_PL.net.to[0], FISH_PL.net.to[1] - 1], t < .7 ? t / .7 : (t / 1.9) % 1, t < .7 ? 2.2 : 1.7); } else actPutIn(top, '', '');
    },
    strod(g, top, s, f, a, now) {
      const X = D(), W = FISH_PL.rod.to, tip = i => fishPt('rod', X.tip[i]), hang = (t, th, l) => [t[0] + l * Math.sin(th), t[1] + l * Math.cos(th)], fly = s && s.t - s.q.st[5], FL = 420 * (s?.q.k || 1); if (!X.tip[f]) { actPutIn(g, '', ''); actPutIn(top, '', ''); return; }   // winding up: the line is in the picture
      const t = tip(f); let b, sag = 0, rot = 0, sink = 0, src = '', wet = false;
      if (s && X.at?.[f]) { b = fishPt('rod', X.at[f]); sag = f === 2 ? -3 : -13; rot = f === 2 ? -20 : 40; }
      else if (f >= 5 && s && s.t < s.q.st[9]) {
        const u = fly / FL; if (u < 1) { b = actLerp(fishPt('rod', X.back), W, u); b[1] -= 400 * u * (1 - u); rot = -80 * (1 - u); sag = -7 * (1 - u); }
        else { const w = (fly - FL) / 1000, nib = Math.max(0, 1 - Math.abs((s.q.st[9] - s.t) / 1000 - .4) / .14); b = [W[0], W[1] + Math.sin(w * 4.4) * .7 + nib * 3]; sag = 7; wet = true; sink = .25 + .35 * nib; actRing(top, W, w < .8 ? w / .8 : (w / 2.6) % 1, w < .8 ? 1 : .75); }
      } else if (f >= 9 && s) { src = caught(s, now, 1500); const u = Math.min(1, (s.t - s.q.st[9]) / (s.q.st[11] - s.q.st[9])), z = u * u * (3 - 2 * u); b = actLerp(W, hang(t, .1 * Math.sin(now / 150), src ? 34 : 38), z); b[1] -= 46 * z * (1 - z); }
      else { src = f === 0 ? caught(s, now, 1500) : ''; b = hang(t, [.0, -.12, -.2][f] || 0, src ? 34 : 38); rot = [0, 8, 12][f] || 0; }
      if (!wet) actPutIn(top, '', '');
      const [bw, bh] = X.bob.map(v => v * FISH_S * 1.08), mx = (t[0] + b[0]) / 2, my = (t[1] + b[1]) / 2 + sag * 2;
      actPutIn(g, 'line' + X.bob[0], `<path fill="none" stroke="#3b2a1c" stroke-opacity=".5" stroke-width="1.2"/><path fill="none" stroke="#fbf3e2" stroke-width=".65"/><g><image href="art/story/fisher-bob-${X.bob[0] > 30 ? 'm' : 'f'}.webp" x="${-bw / 2}" y="${-bh * .5}" width="${bw}" height="${bh}"/></g><g></g>`);
      g.removeAttribute('transform'); const [l1, l2, bb, fi] = g.children, d = `M${t[0].toFixed(1)} ${t[1].toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${b[0].toFixed(1)} ${(b[1] - (src ? 0 : bh * .42)).toFixed(1)}`; l1.setAttribute('d', d); l2.setAttribute('d', d);
      bb.style.display = src ? 'none' : ''; actMove(bb, b[0], b[1] + sink * 4, rot);
      actPutIn(fi, src, fishPicAt(src, 30)); if (src) { const q = Math.hypot(b[0] - t[0], b[1] - t[1]) || 1; actMove(fi, b[0] + (b[0] - t[0]) / q * 10, b[1] + (b[1] - t[1]) / q * 10, 45 - 18 * Math.sin(now / 45)); }   // the new fish hang by the mouth
    },
    stharp(g, top, s, f, a, now) {
      const at = D().harp[f], src = at && f !== 7 ? caught(s, now, 1100) : ''; actPutIn(g, src, fishPicAt(src, FISH_BIG[actWon.id] || 36)); if (src) { const p = fishPt('harpoon', at), q = at[2] * Math.PI / 180; actMove(g, p[0] - Math.cos(q) * 6, p[1] - Math.sin(q) * 6, at[2] - 14 + 10 * Math.sin(now / 40)); }
      if (s && f >= 7 && f <= 9) actRing(top, FISH_PL.harpoon.to, Math.min(1, (s.t - s.q.st[7]) / 460), 1.3); else actPutIn(top, '', '');
    },
  });
}
/* Pickpocketing (the user's Cozy Pickpocketing, Thief Equipment and NPCs: story/pocket.py, pocketgear.py, npcs.py): a step, a reach into the pouch, and what was taken comes back in the hand.
   Caught: you hop back while they notice, turn, point and glare; then they turn away again and you step back in. The stalls (Market Stalls, story/stalls.py) all stand on the same spot, their first basket under the reaching hand */
const POCKET_S = .43, POCKET_Y = 205, POCKET_X = 62, POCKET_OFF = { f: 119, m: 109 }, pocketH = () => S.look?.h === 'f' ? 'f' : 'm', pocketPt = p => ({ x: POCKET_X + p[0] * POCKET_S, y: POCKET_Y - 422 * POCKET_S + p[1] * POCKET_S });
const POCKET_HAND = { f: { 6: [314, 255], 7: [252, 247] }, m: { 6: [272, 244], 7: [238, 234] } };   // where the taken thing is held, on its way to the pocket
const POCKET_NPC = { pp_man: 'townsfolk', pp_farmer: 'farmer', pp_lady: 'merchant', pp_noble: 'wealthy' }, npcPic = id => `art/story/npc-${POCKET_NPC[id]}.webp`;   // who is who. Each: ten poses, 256 x 372
const STALL_AT = { x: 172, w: 202 }, stallPic = k => `art/story/stall-${k.st || /stall-(\w+)/.exec(k.stall)[1].replace('leather', 'hide')}.webp`;
const pocketPics = l => [`art/story/pocket-${pocketH()}${l.body === 'pick_robe' ? '-robe' : ''}.webp`, l.head === 'pick_mask' && `art/story/pocket-${pocketH()}-mask.webp`].filter(Boolean);
const NPC_AT = [[60, 1], [180, 2], [300, 3], [400, 4], [490, 5], [610, 6], [1180, 7], [1300, 8], [1410, 9]];   // when each of their poses starts after they catch you (ms)
/* Being caught, at this moment: your pose, how far you've hopped back, and their pose. null: it's over, or it wasn't a person */
function pocketBad(now) {
  const a = action(), t = now - caughtAt; if (!caughtAt || t < 0 || !POCKET_NPC[a.id]) return null;
  const end = Math.min(2700, Math.max(700, swingT() * swingsFor(a) * 1000 - 900)), q = Math.min(1, end / 2000), u = t / q; if (t >= end) return null;   // everything is done before the next step in
  const E = end / q, hop = (v, h) => -h * 4 * v * (1 - v), ease = v => v * v * (3 - 2 * v);
  const at = u < 60 ? [6, 0, 0] : u < 290 ? [7, -27 * ease((u - 60) / 230), hop((u - 60) / 230, 8)] : u < 620 ? [8, -27, 0] : u < E - 340 ? [0, -27, 0] : u < E - 110 ? [1, -27 * (1 - ease((u - E + 340) / 230)), hop((u - E + 340) / 230, 4)] : [0, 0, 0];
  return { f: at[0], x: at[1], y: at[2], n: u > E - 130 ? 0 : u > E - 300 ? 1 : NPC_AT.filter(([v]) => u >= v).pop()?.[1] || 0 };
}
const pocketCaught = (now, f) => { const b = pocketBad(now); if (b) return b.f; const t = now - caughtAt; return t >= 0 && t < 90 ? 6 : f; };   // a stall: only the hand is snatched back
function pocketActs() {
  if (ACTS.stpocket) return;
  ACTS.stpocket = { ms: [260, 150, 140, 120, 130, 150, 120, 230, 170, 140, 160, 180], hit: 900, every: 'try', once: true, rest: 0 };   // the hand is in the pouch
  ACT_ITEM.stpocket = (g, top, s, f, a, now) => {
    const b = s && caughtAt ? pocketBad(now) : null, you = document.getElementById('pocketYou'), npc = document.getElementById('npcPic'), v = b && (b.x || b.y) ? [b.x.toFixed(1), b.y.toFixed(1)] : [0, 0];
    if (you && you.dataset.t !== v.join()) { you.dataset.t = v.join(); you.setAttribute('transform', `translate(${v[0]} 0)`); you.lastElementChild.setAttribute('transform', `translate(0 ${v[1]})`); }
    if (npc && npc.dataset.f != (b?.n || 0)) { npc.dataset.f = b?.n || 0; npc.setAttribute('x', -256 * (b?.n || 0)); }
    const p = s && !(caughtAt && now - caughtAt < 2000) && actWon.ok && now - actWon.at < 900 && POCKET_HAND[pocketH()][f], id = p ? actWon.id : '';
    actPutIn(top, id, id ? actPicAt(id === 'coin' ? 'art/story/ui-coin-gold2.webp' : actItemPic(id), id === 'coin' ? 11.5 : 18) : ''); if (p) { const q = pocketPt(p); actMove(top, q.x, q.y); }
  };
}
STORY.pickpocketing = { n: 12, w: 512, h: 512, at: 226, still: '92 78 212 352', hero: l => pocketPics(l)[0], more: l => pocketPics(l).slice(1), tool: () => '', quiet: true, ground: () => POCKET_Y / 240, bg: 'art/story/plaza.webp', back: () => plazaBack(), front: () => plazaFront(), spot: () => pocketPt([340, 262]),
  scene: a => { const k = a.look || {}, m = POCKET_X + (256 + POCKET_OFF[pocketH()]) * POCKET_S, sh = (x, w) => `<ellipse cx="${x}" cy="${POCKET_Y - 1}" rx="${w}" ry="5" fill="#1c0f08" opacity=".26"/>`;
    if (POCKET_NPC[a.id]) return `${sh(m, 27)}<svg x="${m - 172 * POCKET_S}" y="${POCKET_Y - 366 * POCKET_S}" width="${256 * POCKET_S}" height="${372 * POCKET_S}" viewBox="0 0 256 372" overflow="hidden"><image id="npcPic" href="${npcPic(a.id)}" width="2560" height="372" preserveAspectRatio="none"/></svg>`;
return `<ellipse cx="${STALL_AT.x + 91}" cy="${POCKET_Y - 1.500}" rx="92" ry="6" fill="#1c0f08" opacity=".3"/><image href="${stallPic(k)}" x="${STALL_AT.x}" y="${POCKET_Y - STALL_AT.w * 683 / 880}" width="${STALL_AT.w}" height="${STALL_AT.w * 686 / 880}"/>`; },
  girl: () => { const w = 512 * POCKET_S; return `<g data-act="story"><defs><radialGradient id="stShade"><stop offset=".35" stop-color="#1c0f08" stop-opacity=".55"/><stop offset="1" stop-color="#1c0f08" stop-opacity="0"/></radialGradient></defs><g id="pocketYou"><ellipse cx="${POCKET_X + 190 * POCKET_S}" cy="${POCKET_Y - 1}" rx="40" ry="5.500" fill="url(#stShade)"/><g><svg x="${POCKET_X}" y="${POCKET_Y - 422 * POCKET_S}" width="${w}" height="${w}" viewBox="0 0 512 512" overflow="hidden">${pocketPics(loadout('pickpocketing')).map(u => `<image class="actf" data-w="512" x="0" width="6144" height="512" preserveAspectRatio="none" href="${u}"/>`).join('')}</svg></g></g><g id="actItem"></g><g id="actTop"></g></g>`; } };
const story = sk => typeof document !== 'undefined' && document.documentElement?.classList?.contains('ui3') && STORY[sk] || null;
/* The living woodland (the user's layers, prepared by story/wood2.py). The background itself never moves. What moves: the leaves and the butterfly, the painted clouds, drifting behind the mountains;
   the trees and the plants in front, leaning from their roots; and the river, the painted water carried downstream (36 pictures that loop). Positions are parts of the 2 to 1 painting */
const W_ = 'art/story/wood-';
const woodAt = (n, x, y, w, lean, s, d) => `<span class="wsw" style="left:${x * 100}%;bottom:${((1 - y) * 100).toFixed(2)}%;width:${w * 100}%"><img src="${W_}${n}.webp" alt="" draggable="false" style="--a:${lean}deg;animation-duration:${s}s;animation-delay:${d}s"></span>`;   // middle, foot, width
const woodCloud = (n, w, y, s, at) => `<img class="wcl" src="${W_}${n}.webp" alt="" style="width:${w}%;top:${y}%;--e:${Math.round(10000 / w)}%;animation-duration:${s}s;animation-delay:${-Math.round(s * at)}s">`;   // width, height in the sky, seconds to cross, where it starts
const woodBack = () => `<img class="wsky" src="${W_}blue.webp" alt="">` + [['c1', 17, .4, 170, .62], ['c3', 14.6, 2.4, 170, .9], ['c4', 11.2, 3.2, 170, .3], ['c2', 14.4, 6.4, 170, .76], ['c3', 9.5, 9.5, 210, .47], ['c4', 8, 11, 210, .08]].map(c => woodCloud(...c)).join('')
  + `<img class="wland" src="${W_}ground.webp" alt=""><div class="wriv"><img src="${W_}river.webp" alt=""></div>`
  + [['tallD', 91.4583, 0, 8.5417, 98.3, .9, 9.1, -6], ['tallA', 0, 0, 18.8542, 98.5, .9, 9.7, -2.4], ['tallC', 11.25, 5.8333, 11.6667, 96.8, 1.1, 8.3, -5]].map(([n, x, y, w, foot, lean, s, d]) => `<img class="wtall" src="${W_}${n}.webp" alt="" style="left:${x}%;top:${y}%;width:${w}%;transform-origin:50% ${foot}%;--a:${lean}deg;animation-duration:${s}s;animation-delay:${d}s">`).join('')   // the tall trees at both sides: a slow, small lean (story/tall.py)
  + woodAt('pine2', .642, .507, .062, 1.5, 7.1, -3.2) + woodAt('pine2', .89, .486, .048, 1.4, 7.7, -1.4) + woodAt('pine1', .548, .522, .107, 1.5, 6.4, 0) + woodAt('pine3', .785, .561, .112, 1.7, 6.8, -4.8);
const woodFront = () => woodAt('daisy', .044, 1.02, .19, 3.6, 4.6, -1.6) + woodAt('fern', .164, 1.051, .175, 3, 5.3, -3.1) + woodAt('lav', .286, 1.074, .15, 3.8, 4.3, -1.9) + woodAt('daisy', .425, 1.085, .115, 3, 5.1, -4.2) + woodAt('fern', .703, 1.095, .135, 3.2, 5, -3) + woodAt('lav', .84, 1.055, .146, 3.6, 4.5, -2.5) + woodAt('daisy', .966, 1.015, .173, 3.6, 4.2, -.9)
  + [[1, .1, 15, -2], [2, .27, 19, -9], [3, .7, 17, -13], [1, .88, 21, -6]].map(([n, x, s, d]) => `<img class="wlf" src="${W_}leaf${n}.webp" alt="" style="left:${x * 100}%;animation-duration:${s}s;animation-delay:${d}s">`).join('') + `<span class="wfly"><img src="${W_}fly.webp" alt=""></span>`;
/* The fishing places: clouds behind the hills, a few pines that lean, and the water's own brush strokes carried along: two copies take turns, one fading in while the other fades out */
const F_ = 'art/story/fish-', FISH_SKY = { net: [['a', 15, .6, 190, .3], ['c', 11, 4, 190, .55], ['b', 12.5, 1.2, 190, .82], ['d', 8, 9, 230, .1]], rod: [['b', 13, 5, 190, .36], ['a', 16, 1, 190, .6], ['d', 9, 9, 190, .84], ['c', 11, 8, 230, .12]], harpoon: [['a', 21, 3, 190, .84], ['b', 16, 12, 190, .57], ['c', 15, 20, 190, .3], ['d', 11.5, 24, 230, .78], ['b', 10, 27, 230, .5], ['c', 12, 5, 230, .1]] };
const FISH_PINE = { net: [[24.531, 13.333, 6.458, 99.1], [65.938, 15.417, 6.667, 99], [77.5, 10.729, 8.125, 99.3]], rod: [[67.135, 35.208, 4.792, 98.6], [91.875, 16.875, 5.833, 99], [53.177, 21.042, 6.458, 99], [37.135, 23.125, 5.625, 99]], harpoon: [[13.542, 10.833, 6.042, 99.3], [37.604, 14.896, 5.833, 99], [57.396, 22.083, 5, 98.5], [61.875, 29.375, 4.167, 98.2]] };   // left, top, width, and where the trunk stands
const FISH_WATER = { net: 42.917, rod: 48.542, harpoon: 41.354 };   // where the water starts
const fishBack = k => `<img class="wland" src="${F_}${k}-still.webp" alt="">` + FISH_SKY[k].map(([c, w, y, s, at]) => `<img class="wcl" src="${F_}cloud-${c}.webp" alt="" style="width:${w}%;top:${y}%;--e:${Math.round(10000 / w)}%;animation-duration:${s}s;animation-delay:${-Math.round(s * at)}s">`).join('')
  + [0, 1].map(i => `<img class="wwat w${i} ${k}" src="${F_}${k}-water.webp" alt="" style="top:${FISH_WATER[k]}%">`).join('') + `<img class="wland" src="${F_}${k}-land.webp" alt="">`
  + FISH_PINE[k].map(([x, y, w, foot], i) => `<img class="wtall" src="${F_}${k}-pine${i}.webp" alt="" style="left:${x}%;top:${y}%;width:${w}%;transform-origin:50% ${foot}%;--a:1.1deg;animation-duration:${7 + i * .7}s;animation-delay:${-i * 2.3}s">`).join('');
/* The smithies (the user's Smithing Backgrounds V2, story/smithbg.py): bars in the stone smelting hall, everything on the anvil in the village workshop. Lanterns flicker; the furnace's smoke goes up into the hood;
   the workshop looks out on drifting clouds and chimneys that smoke */
const Y_ = 'art/story/smithy-', smoke = (x, y, w, n, s, up) => Array.from({ length: n }, (_, i) => `<i class="wsmk" style="left:${x}%;top:${y}%;width:${w}%;--u:${up}%;animation-duration:${s}s;animation-delay:${(-i * s / n).toFixed(2)}s"></i>`).join(''), lamp = (x, y, w, f) => `<i class="wglow f${f}" style="left:${x - w / 2}%;top:${y - w}%;width:${w}%"></i>`;   // smoke: where it starts, how wide, how many puffs, seconds, how far up
/* dark mode only: firelight on the floor (behind you) and on everyone near it (in front) */
const firePool = (x, y, w) => `<i class="wnight wpool" style="left:${x - w / 2}%;top:${y - w * .44}%;width:${w}%"></i>`, fireCast = (x, y, w, c = '') => `<i class="wnight wcast ${c}" style="left:${x - w / 2}%;top:${y - w}%;width:${w}%"></i>`;
const smithBack = k => k === 'furnace' ? lamp(6, 31.3, 15, 0) + lamp(94, 31.3, 15, 1) + smoke(51.1, 57, 3.4, 4, 5.2, -560) + lamp(51.1, 77, 13, 3) + firePool(50, 89, 46)
  : `<div class="wview"><img class="wsky" src="${Y_}sky.webp" alt="" style="height:100%">` + [['a', 46, 6, 150, .3], ['c', 34, 34, 150, .62], ['b', 40, 14, 150, .9], ['d', 24, 48, 190, .1]].map(([c, w, y, s, at]) => `<img class="wcl" src="${F_}cloud-${c}.webp" alt="" style="width:${w}%;top:${y}%;--e:${Math.round(10000 / w)}%;animation-duration:${s}s;animation-delay:${-Math.round(s * at)}s">`).join('') + `<img class="wland" src="${Y_}view.webp" alt=""></div>`
    + smoke(14.4, 28.6, 1, 4, 6, -420) + smoke(21.6, 31.6, .9, 4, 6.8, -400) + smoke(32.4, 26, 1, 4, 6.4, -420) + lamp(10.8, 24.6, 13, 0) + `<div class="wcat"><img src="${Y_}cat.webp" alt=""></div>`;
/* the cottage kitchen (story/cookbg.py): clouds behind the mountain in the window, three chimneys, the lantern; in front, the glow of the stove's fire */
const K_ = 'art/story/kitchen', cookBack = () => `<div class="wview wkit"><img class="wsky" src="${K_}-sky.webp" alt="" style="height:100%">` + [['a', 46, 4, 170, .34], ['c', 32, 40, 170, .66], ['b', 40, 20, 170, .95], ['d', 24, 52, 210, .12]].map(([c, w, y, s, at]) => `<img class="wcl" src="${F_}cloud-${c}.webp" alt="" style="width:${w}%;top:${y}%;--e:${Math.round(10000 / w)}%;animation-duration:${s}s;animation-delay:${-Math.round(s * at)}s">`).join('') + `<img class="wland" src="${K_}-view.webp" alt=""></div>`
  + smoke(21.85, 25.6, .6, 4, 6.2, -430) + smoke(24.5, 27.3, .6, 4, 6.8, -400) + smoke(29.65, 26.6, .7, 4, 6.5, -430) + lamp(10.4, 24.4, 13, 0) + firePool(54, 89, 44);
const wleaf = L => L.map(([n, x, s, d]) => `<img class="wlf" src="${W_}leaf${n}.webp" alt="" style="left:${x * 100}%;animation-duration:${s}s;animation-delay:${d}s">`).join('');
const cookFront = () => lamp(55.1, 76.5, 10, 3) + fireCast(53.5, 76, 27) + wleaf([[1, .17, 22, -2], [3, .72, 27, -13]]);   // from the ivy at the sides, not past the cook's face
/* Crafting (story/craftbg.py): hides in the tanning yard, with the village's chimneys and the workshop's own; sewing indoors, with the garden in the window */
const craftSky = (n, L) => `<img class="wsky" src="art/story/${n}-sky.webp" alt="" style="height:100%">` + L.map(([c, w, y, s, at]) => `<img class="wcl" src="${F_}cloud-${c}.webp" alt="" style="width:${w}%;top:${y}%;--e:${Math.round(10000 / w)}%;animation-duration:${s}s;animation-delay:${-Math.round(s * at)}s">`).join('') + `<img class="wland" src="art/story/${n}-view.webp" alt=""></div>`;
const craftBack = k => k === 'tan' ? smoke(43.2, 2.6, 1.9, 5, 7, -260) + `<div class="wview wyard">` + craftSky('craft-yard', [['a', 25, 12, 190, .52], ['c', 18, 40, 190, .8], ['b', 21, 3, 190, .2], ['d', 14, 52, 230, .36]]) + smoke(24.05, 24.6, .5, 4, 6.4, -430) + smoke(18.55, 28.8, .5, 4, 6.9, -400) + lamp(71.1, 32.5, 12, 0)
  : `<div class="wview wsew">` + craftSky('craft-sewing', [['a', 46, 14, 170, .34], ['c', 32, 40, 170, .66], ['b', 40, 24, 170, .95], ['d', 24, 50, 210, .12]]) + smoke(26.75, 24.6, .6, 4, 6.4, -330) + lamp(10.4, 27, 13, 0);
const craftFront = k => k === 'tan' ? wleaf([[1, .08, 17, -2], [2, .24, 21, -9], [3, .9, 26, -14]]) + `<span class="wfly"><img src="${W_}fly.webp" alt=""></span>` : wleaf([[1, .06, 22, -2], [3, .92, 27, -13]]);
/* Fletching: an outdoor lumber clearing (story/craftbg.py) */
const fletchBack = () => `<div class="wview wlumber">` + craftSky('fletch-yard', [['b', 25, 8, 190, .62], ['a', 27, 30, 190, .86], ['c', 19, 46, 190, .3], ['d', 15, 60, 230, .5]]) + lamp(86.9, 25.5, 12, 0);
/* the town plaza (story/pocketbg.py): clouds behind the hills, the tower and the flags, three chimneys, and the fountain's water falling; in front, leaves from the big tree and the butterfly */
const plazaBack = () => `<div class="wview wplaza">` + craftSky('plaza', [['b', 22, 4, 210, .62], ['a', 26, 26, 210, .88], ['c', 17, 42, 210, .28], ['d', 13, 12, 250, .5]]) + smoke(28.35, 14.2, .8, 4, 6.4, -430) + smoke(45.9, 17.6, .6, 4, 6.8, -400) + smoke(75.2, 8.9, .9, 4, 6.2, -430)
  + [[5.1, 34, 11, 0], [19.4, 36, 7, 1], [24.3, 36, 7, 2], [28.8, 36.4, 5, 0], [32.3, 36.4, 5, 1], [64.1, 36, 5, 2], [69.2, 36.4, 5, 0], [73.2, 36.8, 7, 1], [79, 36.8, 7, 2], [84.2, 36.5, 9, 0], [94.8, 36.5, 11, 1]].map(([x, y, w, f]) => lamp(x, y, w, f).replace('"wglow', '"wnight wglow')).join('')   // the stalls' lanterns, lit at night
  + `<div class="wfount">${[[30, 0], [41, .5], [50, .22], [60, .7], [71, .36], [22, .62], [79, .12]].map(([x, d]) => `<i style="left:${x}%;animation-delay:${-d * 1.1}s"></i>`).join('')}</div>`;
const plazaFront = () => wleaf([[1, .05, 18, -3], [2, .14, 23, -11], [3, .24, 27, -19]]) + `<span class="wfly"><img src="${W_}fly.webp" alt=""></span>`;
const fletchFront = () => wleaf([[1, .07, 17, -2], [2, .22, 21, -9], [3, .56, 25, -16]]) + `<span class="wfly"><img src="${W_}fly.webp" alt=""></span>`;
/* Faith: a sunlit chapel (story/faithbg.py): clouds in the side windows, candles that flicker, and the odd leaf from the ivy */
const faithBack = () => `<div class="wview wchl">` + craftSky('faith-chapel-l', [['a', 70, 40, 150, .3], ['c', 52, 66, 150, .62], ['b', 60, 54, 150, .9]]) + `<div class="wview wchr">` + craftSky('faith-chapel-r', [['b', 66, 46, 160, .2], ['a', 72, 62, 160, .55], ['d', 44, 38, 160, .85]]) + lamp(27.25, 28.5, 9, 0) + lamp(72.8, 28.5, 9, 1) + firePool(54, 90, 40);
/* Jewelcrafting: the user's workshop. The lantern and the desk lamp flicker, and the gems on the shelves catch the light, one at a time */
const jewelBack = () => lamp(11.1, 26, 13, 0) + lamp(81.5, 34, 11, 1) + [[44.5, 17.2, 1.7, 0], [49.3, 19, 1.5, 3.1], [53.2, 20.2, 1.4, 6.4], [54.9, 27.3, 1.4, 8.7], [69.1, 33.2, 1.5, 1.7], [66.1, 41.4, 1.2, 5.2], [87.5, 16.3, 1.6, 7.5], [24.2, 16.6, 2, 4.3]].map(([x, y, w, d]) => `<i class="wtwk" style="left:${x - w / 2}%;top:${y - w}%;width:${w}%;animation-delay:${-d}s"></i>`).join('');
const smithFront = k => k === 'furnace' ? fireCast(49.5, 76, 30) : [[1, .3, 19, -2], [3, .52, 24, -11]].map(([n, x, s, d]) => `<img class="wlf" src="${W_}leaf${n}.webp" alt="" style="left:${x * 100}%;animation-duration:${s}s;animation-delay:${d}s">`).join('');
const fishFront = k => (k === 'harpoon' ? woodAt('fern', .16, 1.05, .13, 3, 5.3, -3.1) + woodAt('daisy', .845, 1.05, .12, 3.4, 4.4, -.9) : woodAt('daisy', .155, 1.05, .14, 3.4, 4.6, -1.6) + woodAt('lav', .25, 1.085, .13, 3.8, 4.3, -1.9) + woodAt('fern', k === 'net' ? .9 : .7, 1.09, .13, 3.2, 5, -3))
  + [[1, .1, 17, -2], [2, .45, 21, -9]].map(([n, x, s, d]) => `<img class="wlf" src="${W_}leaf${n}.webp" alt="" style="left:${x * 100}%;animation-duration:${s}s;animation-delay:${d}s">`).join('') + (k === 'harpoon' ? '' : `<span class="wfly"><img src="${W_}fly.webp" alt=""></span>`);
/* The mines: which cave each ore is in; lanterns that flicker, water and lava that flow, and dirt that falls from the ceiling: one place at a time, about every 8 seconds (all four share one 34 second round) */
const CAVE = { copper: 'common', tin: 'common', iron: 'common', coal: 'common', mith: 'silver', silver: 'silver', moon: 'silver', ember: 'ember' };
const CAVE_GLOW = { common: [[9.1, 26.9, 15, 0], [15.2, 37.4, 6, 1], [23.6, 36.2, 7, 2], [91.4, 26.3, 15, 1]], silver: [[9.3, 35.2, 14, 0], [92.8, 33.9, 11, 1], [79.7, 38.4, 7, 2]], ember: [[36, 38, 20, 3], [22.5, 32, 14, 4], [7, 44, 13, 3], [95, 31, 10, 4], [95, 49, 11, 3]] };   // middle, height, width, and how it flickers
const caveGlow = c => (CAVE_GLOW[c] || []).map(([x, y, w, f]) => `<i class="wglow f${f}" style="left:${x - w / 2}%;top:${y - w}%;width:${w}%"></i>`).join('');
const caveDirt = (c, near, list) => list.map(([x, every, at, flip]) => `<span class="wdirt${near ? ' near' : ''}" style="left:${x}%${flip ? ';transform:scaleX(-1)' : ''}"><img src="art/story/mine-${near ? 'near' : 'dirt'}-${c}.webp" alt="" style="animation-duration:${every}s;animation-delay:-${at}s"></span>`).join('');
const caveBack = id => { const c = CAVE[id] || 'star'; return caveGlow(c) + (c === 'silver' ? '<div class="wfall"><img src="art/story/mine-fall.webp" alt=""></div>' : c === 'ember' ? '<div class="wfall lava"><img src="art/story/mine-lava.webp" alt=""></div>' : '') + caveDirt(c, 0, [[16.5, 34, 31], [77, 34, 15]]); };
const caveFront = id => caveDirt(CAVE[id] || 'star', 1, [[24, 34, 6, 1], [86, 34, 22]]);
function storyLive(G) {   // the moving layers: behind the tree and in front of you
  for (const [id, h] of [['stBack', G?.back], ['stFront', G?.front]]) {
    let e = $(id); if (!h) { e?.remove(); continue; }
    if (!e) { e = document.createElement('div'); e.id = id; e.className = 'stlive'; e.setAttribute('aria-hidden', 'true'); id === 'stBack' ? $('sceneFx').before(e) : sceneSvg.after(e); }
    e.innerHTML = nightArt(h());
  }
}
const storyAt = (G, a) => { const t = G.tree[a?.id] || G.tree[G.any], x = G.at - t[1] * G.k; return { t, x, bite: x + t[2] * G.k + 10 }; };
const storyTree = (G, a) => { if (G.scene) return G.scene(a); const { t, x } = storyAt(G, a), id = G.tree[a?.id] ? a.id : G.any; return `<defs><radialGradient id="stShade"><stop offset=".35" stop-color="${G.shade}" stop-opacity=".5"/><stop offset="1" stop-color="${G.shade}" stop-opacity="0"/></radialGradient></defs><ellipse cx="${G.at}" cy="${G.base - 6}" rx="118" ry="13" fill="url(#stShade)"/><image href="art/story/${G.art}-${id}.webp" x="${x}" y="${G.base - G.tall * G.k}" width="${t[0] * G.k}" height="${G.tall * G.k}"/>`; };
const storyPics = (G, sk, cls) => [G.hero(loadout(sk)), G.tool(loadout(sk)), ...(G.more?.(loadout(sk)) || []), cls && G.spark].filter(Boolean).map(u => `<image ${cls ? `class="actf" data-w="${G.w}" ` : ''}x="0" width="${G.w * G.n}" height="${G.h}" preserveAspectRatio="none" href="${u}"/>`).join('');
const storyGirl = (G, a) => { if (G.girl) return G.girl(a); const x = storyAt(G, a).bite - G.edge * G.s, y = 220 - G.feet * G.s; return `<g data-act="story"><ellipse cx="${x + 415 * G.s}" cy="218" rx="52" ry="7" fill="url(#stShade)"/><svg x="${x}" y="${y}" width="${G.w * G.s}" height="${G.h * G.s}" viewBox="0 0 ${G.w} ${G.h}" overflow="hidden">${storyPics(G, vs, true)}</svg><g id="actItem"></g><g id="actTop"></g></g>`; };
const storyStill = sk => { const G = story(sk); return G ? `<svg class="eqhero" viewBox="${G.still}" aria-hidden="true"><svg width="${G.w}" height="${G.h}" viewBox="0 0 ${G.w} ${G.h}" overflow="hidden">${dressed(storyPics(G, sk))}</svg></svg>` : ''; };   // standing still, for the Equipment window
const storySpot = (sk, a) => { const G = story(sk); return G ? G.spot ? G.spot(a) : { x: storyAt(G, a).bite + 2, y: G.hit } : null; };   // where the axe or the pickaxe lands
function ui3Bits() {   // which skill is on screen
  const on = document.documentElement.classList.contains('ui3'); $('skov')?.classList.toggle('log', on && vs === 'logging'); if ($('now')) $('now').dataset.sk = S.act?.skill || '';
}
setLook();
function rAll() { rTop(); rStatus(); rSegs(); rPanel(); if (typeof rTq === 'function') rTq(true); }

function go(v) {
  if (v === 'quests' && S.jNew) { S.jNew = 0; save(); setTimeout(rDots); }   // seeing the Quests clears their part of the number; achievements wait until you look at them
  if (v === 'bag') { S.stats.bagOpens = (S.stats.bagOpens || 0) + 1; checkQuest(); }
  bagSell = null;
  if (view === 'bag' && v !== 'bag') { for (const id in S.newItems) if (bagSaw[id]) delete S.newItems[id]; else S.newItems[id] = 2; bagSaw = {}; save(); rDots(); }   // leaving the Inventory: what you saw is no longer new. The rest keeps its badge, but the tab's dot goes out
  if (tabLook && Date.now() - tabLook.at > 500) tabLook = null;   // (a link that opens a tab sets it just before or after coming here)
  view = v;
  document.body.dataset.view = v;
  document.body.toggleAttribute('data-stage', stageView());
  const panel = stageView() ? 'trees' : v, tab = v === 'skill' ? 'skills' : v;
  closeMore();
  ['skills', 'trees', 'home', 'shop', 'bag', 'quests', 'events', 'journal', 'wiki', 'inbox', 'rankings', 'guilds', 'settings'].forEach(p => { const el = $('p-' + p); if (el) el.hidden = p !== panel; });
  if (v === 'combat') { if (vs !== S.style) skillTab = 'actions'; vs = S.style; }
  rTabSel();
  if (stageView()) { rScene(); rStatus(); rSegs(); rTop(); requestAnimationFrame(fitView); } else document.body.removeAttribute('data-other');
  confirmReset = false; rPanel(); if (v === 'journal') colTo(); $('main').scrollTop = 0; $('scroller').scrollTop = 0; scrollTo({ top: 0 }); setCompact(false);
}
/* Open a skill's screen (combat styles open the Combat screen) */
const lockMsg = id => { const q = skillLockQuest(id); return `${SKILL[id].name} unlocks when you finish the quest “${q?.name}”`; };
function openSkill(id) {
  if (!skillOpen(id)) { toast(lockMsg(id)); return; }
  if (vs !== id) skillTab = 'actions';
  vs = id;
  if (isCombat(id)) {
    /* 0.1.115d: opening a style only looks at it, like any other skill. What you're doing goes on until you start something else.
       Each style remembers its own area; the first time, it's the one you're in if your level is enough */
    const hurt = S.hp / hpMax(), was = hpStyle();
    if (S.style !== id) {
      const mine = lastFor(id), L = lvl(id).L, here = STAGES.find(s => s.id === S.mstage), can = s => s && !s.soon && L >= placeNeed(s) && (!s.dungeon || castleOpen());
      S.mst = { ...S.mst, [S.style]: S.mstage };
      S.mstage = S.mst[id] || mine?.stage || (can(here) ? here.id : [...STAGES].reverse().find(s => !s.dungeon && can(s))?.id || STAGES[0].id);
      if (S.act.skill === id) S.mstage = action()?.stage || S.mstage;   // where that fight is
    }
    S.style = id; if (hpStyle() !== was) S.hp = Math.min(1, hurt || 0) * hpMax();   // each style has its own health: you stay as hurt as you were
    save(); go('combat');
  } else go('skill');
}
/* Start doing something */
/* Out of materials: a pop-up naming what ran out, with a button that goes and gets more
   (fight the monster that drops it, gather it, or make it), picking the easiest way you've unlocked */
function sourceOf(id) {
  const style = matStyle(), out = [];
  SKILLS.filter(s => s.actions && !s.soon && !isCombat(s.id)).forEach(s => s.actions.forEach(a => { if (a.drop === id && !a.pool) out.push({ sk: s.id, a, verb: s.id === 'fishing' ? 'Catch' : a.inputs ? 'Make' : s.id === 'mining' ? 'Mine' : s.id === 'logging' ? 'Chop' : 'Get' }); }));
  MONSTERS.filter(m => !m.dev && !m.dun).forEach(m => { if (m.drop === id || (m.extra || []).some(e => e.id === id && e.p >= .25)) out.push({ sk: style, a: m, verb: 'Fight' }); });
  const ok = out.filter(o => lvl(o.sk).L >= o.a.lvl);
  return (ok.length ? ok : out).sort((p, q) => p.a.lvl - q.a.lvl)[0];
}
function outPop(a, sk = S.act.skill) {
  const miss = Object.entries(a.inputs).find(([id, q]) => (S.inv[id] || 0) < q)?.[0]; if (!miss) return;
  const sold = typeof shopEntry === 'function' && shopEntry(miss), src = sold && !sold.daily ? null : sourceOf(miss), shop = sold, it = ITEMS[miss], can = src && lvl(src.sk).L >= src.a.lvl;
  const label = !src ? '' : src.verb === 'Fight' ? `Fight ${src.a.name}s` : src.verb === 'Make' ? `Make ${plural(miss, 2)}` : `${src.verb} ${src.a.name.replace(/ rock$/, '')}`;
  let el = $('outPop');
  if (!el) { el = document.createElement('div'); el.id = 'outPop'; el.className = 'modal'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.append(el);
    el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-out=close]')) el.hidden = true;
      if (e.target.closest('[data-out=shop]')) { el.hidden = true; go('shop'); return; }
      const g = e.target.closest('[data-out=go]'); if (g) { el.hidden = true; const t = SKILL[g.dataset.sk].actions.find(x => x.id === g.dataset.act); if (t) showTab(g.dataset.sk, t); skillTab = 'actions'; openSkill(g.dataset.sk); if (g.dataset.start) startAction(g.dataset.sk, g.dataset.act); } }); }
  el.innerHTML = `<div class="box outbox"><div class="ic">${itemIcon(miss)}</div><h2>Out of ${plural(miss, 2)}</h2>
    <p>You need ${plural(miss, 2)} to ${sk === 'cooking' ? 'cook' : sk === 'fishing' ? 'catch' : 'make'} ${a.name.replace(/^Cooked /i, '').toLowerCase()}.</p>
    ${src ? `<button class="btn" data-out="go" data-sk="${src.sk}" data-act="${src.a.id}"${can ? ' data-start="1"' : ''}>${can ? label : `${label} (Lv ${src.a.lvl})`}</button>` : ''}
    ${shop ? `<button class="btn${src ? ' ghost' : ''}" data-out="shop">Buy in the Shop${shop.daily ? ` (${fmt(Math.max(0, shopLeft(shop)))} left)` : ''}</button>` : ''}
    <button class="btn ghost" data-out="close">OK</button></div>`;
  el.hidden = false;
}
function startAction(sk, actId) {
  if (!skillOpen(sk)) { toast(lockMsg(sk)); return; }
  if (isCombat(sk)) { const w = wornWeapon(sk); if (w && dura(w) < 50 && !pickStone(w)) setTimeout(() => toast(`Your ${ITEMS[w].name.toLowerCase()} is dull (${Math.floor(dura(w))}%), so you'll hit for less. Whetstones are in the Shop.`), 600); }
  const a = SKILL[sk].actions.find(x => x.id === actId);
  if (a && a.inputs && canMake(a) < 1) { toast(`Not enough materials for ${a.name}`); return; }
  if (a && a.soon) { toast(`${a.name} ${isAre(a.name)} coming soon`); return; }
  if (a?.dun && !castleOpen()) { toast(castleMsg()); return; }
  if (a && a.disabled) { toast(`${a.name} ${isAre(a.name)} disabled for now`); return; }
  const miss = a && !a.hp && needTool(sk, a);
  if (miss) { toast(`You need a ${ITEMS[miss].name.toLowerCase()} for ${SKILL[sk].name}. ${ITEMS[miss].noBuy ? 'Forge one in Smithing' : 'Buy one in the Shop'}`); return; }
  if (a && a.tool) S.load[sk].mainHand = a.tool;   // fishing: pick up the right tool
  if (tooHurt(sk)) return;
  setAct({ skill: sk, action: actId }); S.last = { ...S.last, [sk]: actId }; S.on = true; hits = 0; if (tabLook?.sk === sk && tabLook.tab === tabKey(sk, a)) tabLook = null;
  if (a?.dun) dunSettle();
  restart(); rScene(); rAll(); setSong();
}

/* Phones held upright (and narrow phones sideways, like a folding phone's outer display) */
const phonePortrait = matchMedia('(orientation:portrait) and (max-width:1023px), (orientation:landscape) and (max-height:540px) and (max-width:699px)');
/* ---------- the top banner: compact (default) or expanded; tap it to switch (remembered) ---------- */
/* Desktop (wide screens): the skill and quest bars sit side by side, and the banner starts expanded.
   Expanded or not is remembered separately for desktop, so a phone's choice doesn't change it */
const deskBanner = matchMedia('(min-width:1024px) and (min-height:600px)');
bigScreen.addEventListener('change', () => { if (!S.set.text) applyLook(); if (view === 'settings') rSettings(); });   // default text size follows the screen until the player picks one
const bigKey = () => deskBanner.matches ? 'bigBannerDesk' : 'bigBanner';
const isBig = () => deskBanner.matches ? S.set.bigBannerDesk !== false : !!S.set.bigBanner;
deskBanner.addEventListener('change', () => { setCompact(); $('nowPager').scrollLeft = 0; npDots(); requestAnimationFrame(fitView); });
function setCompact() {
  const big = isBig();
  $('now').classList.toggle('compact', !big); $('qTrack').classList.toggle('compact', !big); achTrack.classList.toggle('compact', !big); dqTrack.classList.toggle('compact', !big); $('now').setAttribute('aria-expanded', big); if (isUi3()) nowFit(big);
  try { if (view === 'home') { homeFit(); homeVB(...(homeCam || AREAS[homeArea].at)); homeLater(); } } catch (e) {}   // 0.1.106b: the Homestead map takes the new space right away (it stayed short, with a gap above the menu)
}
const headRO = new ResizeObserver(() => document.documentElement.style.setProperty('--hh', document.querySelector('.top').offsetHeight + 'px'));
headRO.observe(document.querySelector('.top'));

/* ---------- effects ---------- */
const fx = () => $('fx');
function bits(color, n, dxMin, dxMax, at = { x: 228, y: '51%' }) { if (S.set.low) return; for (let i = 0; i < n; i++) { const p = document.createElement('i'); p.className = 'p'; p.style.background = color; p.style.left = px(at.x); p.style.top = py(at.y); p.style.setProperty('--dx', (dxMin + Math.random() * (dxMax - dxMin)) + 'px'); p.style.setProperty('--dy', (Math.random() * 44 - 26) + 'px'); fx().append(p); setTimeout(() => p.remove(), 700); } }
/* ---------- sound effects ----------
   Short clips played through Web Audio so they land right on the hit.
   Keyed by the skill's fx; add 'stone' and 'sparks' when Mining and Smithing get sounds. */
const SFX = { quest: 'sfx/quest.mp3', coins: 'sfx/coins.mp3', swipe: 'sfx/swipe.mp3', offer: 'sfx/offer.mp3', jewelry: 'sfx/jewel.mp3', achievement: 'sfx/achievement.mp3', levelup: 'sfx/levelup.mp3', rare: 'sfx/rare.mp3', shave: 'sfx/shave.mp3?v=5', stitch: 'sfx/stitch.mp3', splash: 'sfx/splash.mp3', wood: 'sfx/chop.mp3', stone: 'sfx/pick.mp3', sparks: 'sfx/anvil.mp3', ember: 'sfx/sizzle.mp3', forge: 'sfx/forge-fire.mp3', slash: 'sfx/slash.mp3', bow: 'sfx/bow.mp3', xbow: 'sfx/xbow.mp3', arrow: 'sfx/arrow.mp3', miss: 'sfx/miss.mp3', hammer: 'sfx/hammer.mp3' };   // hammer: building on the Homestead. miss: a whoosh when your attack misses
const SFX_GAIN = { quest: .42, coins: .4, swipe: .5, offer: .5, jewelry: .55, levelup: .33, shave: .6, stitch: .45, splash: .7, stone: .5, sparks: .5, ember: 1, forge: .55, slash: .5, bow: .4, xbow: .5, arrow: .5, miss: .8, hammer: .8 };   // per-sound loudness, so each one sits well next to the others
const sbuf = {}; let sfxLoading = false;
/* Load the effect clips once (decoded clips work in any audio context, so a rebuilt one keeps them) */
function sfxUnlock() {
  if (!S.set.sfx) return;
  const c = audioCtx(); if (!c) return;
  if (c.state !== 'running') c.resume().catch(() => {});
  if (sfxLoading) return; sfxLoading = true;
  for (const k in SFX) fetch(SFX[k]).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => c.decodeAudioData(b, ok, no))).then(buf => sbuf[k] = buf).catch(() => {});
}
const JINGLES = new Set(['quest', 'achievement', 'levelup', 'rare', 'offer', 'jewelry']);   // the little tunes for big moments
let bigTune = null;   // the big tune playing now
function sfx(kind) {
  if (!S.set.sfx || !actx || !sbuf[kind] || actx.state !== 'running') return;
  /* 0.1.101d: quests and levels often finish together. The quest fanfare fades out a level-up or achievement tune, and those stay quiet until it's done */
  const big = kind === 'quest' || kind === 'levelup' || kind === 'achievement', now = actx.currentTime;
  if (big && bigTune && bigTune.ctx === actx && now < bigTune.end) {
    if (kind !== 'quest') { if (bigTune.kind === 'quest') return; }
    else { bigTune.g.gain.setTargetAtTime(0, now, .06); bigTune.src.stop(now + .4); }
  }
  const src = actx.createBufferSource(), g = actx.createGain();
  src.buffer = sbuf[kind]; src.playbackRate.value = JINGLES.has(kind) ? 1 : .95 + Math.random() * .1;   // slight variation so repeats don't sound robotic (tunes play as written)
  g.gain.value = (S.set.sfxVol ?? .7) * (SFX_GAIN[kind] ?? 1);
  src.connect(g).connect(master || actx.destination); src.start();
  if (big) bigTune = { kind, src, g, ctx: actx, end: now + Math.min(src.buffer.duration, 3.4) };
}
/* Bits that fly off with each swing: wood chips, stone chips or forge sparks */
function chips(kind) {
  if (!S.set.fx) return; const at = (kind === 'stone' || kind === 'wood' || kind === 'splash') && actSpot(vs, action()) || undefined;
  if (kind === 'stone') bits('#b8b2a4', 6, -40, 14, at);
  else if (kind === 'splash') { bits('#d6f0fb', 6, -34, 8, at); bits('#7cc0e0', 3, -24, 18, at); }
  else if (kind === 'stitch') bits('#d9a066', 3, -12, 16, actSpot(vs, action()) || undefined);   // little bits of leather
  else if (kind === 'sparks') { const p = vs === 'smithing' && story('smithing') ? actSpot(vs, action()) : undefined; bits('#ffd27a', 5, -30, 30, p); bits('#ff8a3d', 4, -20, 40, p); }
  else if (kind === 'shave' && SKILL[vs]?.hold) bits('#e8c98e', 4, -10, 24, vs === 'fletching' && story('fletching') ? actSpot(vs, action()) || undefined : { x: 192, y: '60%' });   // wood shavings off the knife, at the fist
  else bits('#f3d9a8', 5, -38, 12, at);
}
function shake() { if (!S.set.fx || S.set.low || isUi3() && isCombat(vs)) return;   /* new design: the monster is knocked back instead (monBlow in game.js) */ const g = $('tree'); g.classList.remove('hit'); g.getBoundingClientRect(); g.classList.add('hit'); }
let dmgN = 0;
/* A crit: a quick orange burst on the monster */
function critFx() { if (!S.set.fx) return; const p = document.createElement('i'); p.className = 'critburst'; p.style.left = px(262); fx().append(p); setTimeout(() => p.remove(), 450); }
function hitFx(d, big) {
  const tool = ITEMS[loadout().mainHand]?.look || {};
  if (S.set.fx) {
    if (tool.tool === 'bow' || tool.tool === 'staff') { const p = document.createElement('i'); p.className = 'proj ' + tool.tool; p.style.left = px(209); p.style.setProperty('--c', tool.col); fx().append(p); setTimeout(() => p.remove(), 300); }
    bits(tool.tool === 'staff' ? tool.col : '#fff3c4', 4, -10, 30);
  }
  const k = dmgN++ % 3;   // spread numbers out so quick hits don't overlap
  if (big === 'crit') critFx();
  float(big === 'crit' ? `${d}!` : `${d}`, big === 'crit' ? 'dmg crit' : big ? 'dmg big' : 'dmg', (30 - k * 7) + '%', 0, px(259 + (k - 1) * 22));
}
$('tree').addEventListener('animationend', e => { if (e.target.id === 'tree') e.target.classList.remove('hit', 'kill'); });
function killFx() { const g = $('tree'); g.classList.remove('kill'); g.getBoundingClientRect(); g.classList.add('kill'); }
/* where a caught fish stops (scene x, height as % of the scene) before it fades; the catch and XP numbers rise from there */
const FISH_END = { x: 236, y: '13%' };
/* New design: what a monster drops hops out of it and lands on the ground between you, where you can see it */
const LOOT_AT = [[226, 208], [201, 208], [214, 220], [189, 220], [239, 220], [177, 208]];   // where each one lands (the middle of its foot)
function lootOut(ids, x) {
  const sc = $('scene'), ux = sc.clientWidth / VB.w, uy = sc.clientHeight / VB.h, W = 31;
  const wb = typeof whetBtn === 'undefined' ? null : whetBtn.getBoundingClientRect(), up = wb?.height ? Math.max(0, Math.min(20, 222 - (VB.y + (wb.top - sc.getBoundingClientRect().top) / uy))) : 0;   // above the Sharpen button, so it never hides them
  ids.slice(0, LOOT_AT.length).forEach((id, i) => setTimeout(() => {
    const [X, Y0] = LOOT_AT[i], Y = Y0 - up, d = document.createElement('div'); d.className = 'drop loot'; d.innerHTML = itemIcon(id);
    d.style.cssText = `width:${W * ux}px;left:${px(X - W / 2)};top:${py((Y - W) / 2.4 + '%')};--dx:${(x + 8 - X) * ux}px;--dy:${(172 - Y + W / 2) * uy}px;z-index:${Y}`;
    fx().append(d); setTimeout(() => d.remove(), 1250);
  }, 110 + i * 70));
}
function dropItem(id, from, cls = '') {
  if ($('scene').classList.contains('fish')) {   // a catch rides the lure up out of the water and flies off over your shoulder
    const d = document.createElement('div'); d.className = 'drop fly'; d.innerHTML = itemIcon(id);
    const sc = $('scene'); d.style.left = px(258); d.style.top = py('40%');
    d.style.setProperty('--dx', sc.clientWidth * (FISH_END.x - 258) / VB.w + 'px'); d.style.setProperty('--dy', sc.clientHeight * ((parseFloat(FISH_END.y) - 40) / 100 * 240) / VB.h + 'px');
    fx().append(d); setTimeout(() => d.remove(), 1300); return;
  }
  /* from: where it comes off (scene x, height as % of the scene) and how far it falls; a log or ore drops from the tree or rock by default */
  const o = from || (story(vs) ? { x: story(vs).at, y: '58%', fall: 26 } : { x: 212, y: '50%', fall: 28 });
  const d = document.createElement('div'); d.className = 'drop' + (cls ? ' ' + cls : ''); d.innerHTML = itemIcon(id); d.style.left = px(o.x); d.style.top = py(o.y); d.style.setProperty('--fall', ($('scene').clientHeight * o.fall / 100 * 240 / VB.h) + 'px'); if (o.dx) d.style.setProperty('--dx', $('scene').clientWidth * o.dx / VB.w + 'px'); fx().append(d); setTimeout(() => d.remove(), 950); }
function float(txt, cls, y, delay, x = px(144)) { if (!S.set.float) return; setTimeout(() => { const f = document.createElement('div'); f.className = 'float ' + cls; f.textContent = txt; f.style.setProperty('--x', x); f.style.setProperty('--y', py(y)); fx().append(f); if (isUi3()) floatIn(f); setTimeout(() => f.remove(), 1300); }, delay); }
/* storybook: long words stay inside the scene */
function floatIn(f) { const s = $('scene').getBoundingClientRect(), r = f.getBoundingClientRect(), d = Math.min(0, s.right - 10 - r.right) || Math.max(0, s.left + 10 - r.left); if (d) f.style.marginLeft = d + 'px'; }
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; $('toasts').style.bottom = isUi3() && upright.matches ? innerHeight - document.querySelector('.tabs').getBoundingClientRect().top + 12 + 'px' : ''; $('toasts').append(t); setTimeout(() => t.remove(), 2600); }

/* ---------- taps ---------- */
/* 0.1.87: the button a press started on. If the screen updates while the mouse button is held (a catch, a timer),
   some browsers send the click to whatever is behind it (a recipe's card opens its info). Then the press counts for that button */
let downBtn = null;
addEventListener('pointerdown', e => { const b = e.target.closest?.('button'); downBtn = b ? { el: b, attr: b.getAttributeNames().find(n => n.startsWith('data-')), at: Date.now() } : null; }, true);
function pressedBtn(e) {
  const b = e.target.closest('button'), p = downBtn; downBtn = null;
  if (b || !p || !p.attr || Date.now() - p.at > 1500) return b;
  if (p.el.isConnected && !p.el.contains(e.target)) return b;   // the press really moved off the button: a normal miss
  const same = p.el.isConnected ? p.el : document.querySelector(`button[${p.attr}="${CSS.escape(p.el.getAttribute(p.attr) || '')}"]`);
  return same || b;
}
function onTap(e) {
  if (e.target.id === 'sheet') { calcReturn() || closeSheet(); return; }
  if (gearTap(e)) return;
  const ql = e.target.closest('[data-qline]'); if (ql) { const f = document.querySelector(`details[data-line="${ql.dataset.qline}"]`); if (f) { f.open = true; f.scrollIntoView({ block: 'start', behavior: 'smooth' }); } else if ($('qPager')) { const L = QUEST_LINES.find(x => x.id === ql.dataset.qline); qpGo((S.qstep || 0) - L.start, true); $('qPager').scrollIntoView({ block: 'center', behavior: 'smooth' }); } return; }   // the story you're on: its card at the top
  const b = pressedBtn(e);
  if (b?.classList.contains('btile')) { if (ITEMS[b.dataset.item]) openSheet(b.dataset.item); return; }   // a Bag tile
  if (!b) { const mon = e.target.closest('[data-mon]'); if (mon && !e.target.closest('.drs [data-item]')) { openMon(mon.dataset.mon); return; } const node = e.target.closest('[data-node]'); if (node && !e.target.closest('[data-item]:not([data-node])')) { openNode(node.dataset.node); return; } const card = e.target.closest('[data-item]'); if (card) openSheet(card.dataset.item); return; }
  if (b.disabled) return; const d = b.dataset;
  if (d.close) { calcReturn() || closeSheet(); return; }
  if (d.places) { openPlaces(); return; }
  if (d.place) { const s = STAGES.find(x => x.id === d.place); if (s?.soon) { toast(`${s.name} is coming soon`); return; } S.mstage = d.place; const m = firstIn(d.place), sk = isCombat(vs) ? vs : S.style || 'strength', fighting = S.on && S.act.skill === sk;
    areaPeek = !fighting && m && lvl(sk).L < m.lvl ? d.place : null;
    if (s?.dungeon && !castleOpen()) areaPeek = !fighting ? d.place : null;   // a look from outside
    else if (!fighting && m && lvl(sk).L >= m.lvl) { S.last = { ...S.last, [sk]: m.id }; if (S.act.skill === sk) { S.act.action = m.id; hits = 0; restart(); } }   // not fighting: start from the area's first monster (a paused fight too, so Play fights what you see)
    save(); closeSheet(); rSkill(); if (!fighting && stageView()) { rScene(); rAll(); } return; }
  if (d.autoeat) { S.set.autoEat = d.autoeat === 'on'; save(); openFood(); rSegs(); return; }
  if (d.eatat) { S.set.eatAt = +d.eatat; save(); openFood(); rSegs(); return; }
  if (d.pickfood) { S.set.food = d.pickfood; save(); openFood(); rSegs(); return; }

  if (d.notes) { openNotes(); return; }
  if (d.qdot != null) { qpGo(+d.qdot, true); return; }
  if (d.qpg) { qpGo(qpAt() + +d.qpg, true); return; }
  if (d.qsub) { questSub = d.qsub; dqView = null; rQuests(); return; }
  if (d.qmap != null) { const i = +d.qmap; if (i >= 0 && i <= curMap()) { mapView = i === curMap() ? null : i; rQuests(); } return; }
  if (d.seenall) {   // 0.1.96: everything here has been seen
    if (d.seenall === 'bag') { S.newItems = {}; rBag(); }
    save(); rDots(); return; }
  if (d.dqday) { if (+d.dqday <= dqDay()) { dqView = +d.dqday; rQuests(); } return; }
  if (d.dqgo) { const [dd, i] = d.dqgo.split(':').map(Number); dqGo(dd, i); return; }
  if (d.dqpin) { const [dd, i] = d.dqpin.split(':').map(Number); dqPinTo(dd, i); return; }
  if (d.dqqall) { dqQueueAll(+d.dqqall); return; }
  if (d.dqswap) { const [dd, i] = d.dqswap.split(':').map(Number); if (dqSwap(dd, i)) { S.tq?.forEach(e => { if (e.dq && !dqKey(e).all) e.dq.ds = e.dq.ds.filter(x => S.dq.days?.[x]?.some(q => q.a === e.dq.a && q.s === e.dq.s)); }); save(); rQTrack(); rQuests(); toast('Quest swapped'); } else toast('Nothing else to swap in yet'); return; }
  if (d.qtab) { if (d.qtab === jTab) achCat = colCat = null; jTab = d.qtab; rJournal(); colTo(); rDots(); return; }   // tapping the open tab again goes back to its tiles
  if (d.achcat !== undefined) { achCat = d.achcat || null; rQuests(); $('main').scrollTop = 0; $('scroller').scrollTop = 0; return; }
  if (d.qgo && d.qid) { const q = QUESTS.find(x => x.id === d.qid); if (q) { questGoHl(q); return; } }
  if (d.qgo) { if (d.closeAfter) closeSheet(); questGo(d.qgo); return; }
  if (d.qclaim) { const q = curQuest(); if (q && q.progress() >= q.goal) { S.coins += q.reward; S.qstep = (S.qstep || 0) + 1; questWasReady = false; salePopText({ icon: 'trophy', name: q.name }, q.reward); rTop(); checkQuest(true); if (view === 'quests') rQuests(); else rSkills(); save(); } return; }
  if (d.rtab) { tabLook = tabKey(vs, action()) === d.rtab ? null : { sk: vs, tab: d.rtab, at: 0 }; S.rtab = { ...S.rtab, [vs]: d.rtab }; save(); rSkill(); return; }
  if (d.jmetal) { S.rtab = { ...S.rtab, jewelMetal: d.jmetal }; save(); rSkill(); return; }
  if (d.rank) { rankBy = d.rank; rRankings(); return; }
  if (d.tip) { S.tipDone = true; rSkills(); save(); return; }
  if (d.gothere) { goThere(d.gothere); return; }
  if (d.lock) { if (S.locked[d.lock]) delete S.locked[d.lock]; else S.locked[d.lock] = 1; rSheet(); if (view === 'bag') rBag(true); save(); return; }
  if (d.backup) { backupAction(d.backup); return; }
  if (d.sellq) { const id = d.sellq, n = qtyNow();
    if (ITEMS[id].type !== 'resource' && ITEMS[id].sell && n >= S.inv[id] && (n === 1 || !ITEMS[id].jewel) && !(sellSure === id && Date.now() - sellSureAt < 5000)) { sellSure = id; sellSureAt = Date.now(); b.textContent = n > 1 ? 'That\'s all of them! Tap again to sell' : 'Your only one! Tap again to sell'; b.classList.add('warn'); return; }   // rare drops
    sellSure = null; sellN(id, n); sheetQty = null; rTop(); rPanel(); S.inv[d.sellq] > 0 || sheetShop ? rSheet() : closeSheet(); checkQuest(); save(); return; }
  if (d.q) { setQty(qtyNow() + +d.q); return; }
  if (d.qs) { const own = sheetMax(); setQty(d.qs === 'keep1' ? own - 1 : own, d.qs === 'all'); return; }
  if (d.skill) { openSkill(d.skill); return; }
  if (d.sklock) { toast(lockMsg(d.sklock)); return; }
  if (d.toskills) { go('skills'); return; }
  if (d.sub) { scrollToList(); return; }
  if (d.song) { S.set[songList() === SONGS ? 'song' : 'stSong'] = d.song; setSong(); rSettings(); save(); return; }
  if (d.prof) { openProfile(d.prof); return; }
  if (d.cseq) { openEquip(d.cseq); return; }
  if (d.ptab) { openProfile(d.ptab); return; }
  if (d.title) { S.title = d.title === 'none' ? '' : d.title; profUp() ? openProfile() : rSettings(); save(); if (typeof pushRank === 'function') { pushRank().catch(() => {}); CLOUD.dirty = true; cloudPush(); }   /* the server puts earned titles on the Rankings with the save */ toast(S.title ? `Title set: ${TITLES.find(t => t.id === S.title).name}` : 'Title removed'); return; }
  if (d.text) { if (d.text === textDef()) delete S.set.text; else S.set.text = d.text; applyLook(); rSettings(); save(); return; }
  if (d.set) { S.set[d.set] = !S.set[d.set]; if (d.set === 'low') applyLook(); if (d.set === 'landSide') applyStack(); if (d.set === 'music') audioOn(); if (d.set === 'loud') audioSessionSet(); if (d.set === 'sfx' && S.set.sfx) { sfxUnlock(); sfx(skill().fx); } if (d.set === 'guide') rQTrack(); if (d.set === 'scene') { applyLook(); rStatus(); rSegs(); requestAnimationFrame(fitView); } rSettings(); save(); return; }
  if (d.reset) {
    if (typeof CLOUD !== 'undefined' && CLOUD.state === 'in' && !CLOUD.admin) return;   // 0.1.70i: only guests can start over from here, so nobody wipes their account by accident
    if (d.reset === 'ask') confirmReset = true;
    else if (d.reset === 'no') confirmReset = false;
    else { S = fresh(); hits = 0; vs = 'logging'; confirmReset = false; save(); restart(); rAll(); toast('Progress reset'); }
    rSettings(); return;
  }
  if (d.pause) { $('nowPause').click(); return; }
  if (d.act) { if (d.closeAfter) closeSheet(); startAction(vs, d.act); toast(`Now ${SKILL[vs].verb.toLowerCase()} ${action().name}`);
    /* Phones held upright: the list is below the scene, so slide back up to watch it start */
    if (phonePortrait.matches && S.act.action === d.act) { [$('scroller'), $('main')].forEach(e => e.scrollTo({ top: 0, behavior: 'smooth' })); scrollTo({ top: 0, behavior: 'smooth' }); } }
  if (d.sell) { sell(d.sell); rTop(); rBag(); checkQuest(); }
  if (d.sellall) { const ids = Object.keys(S.inv).filter(id => ITEMS[id]?.type === 'resource' && id !== 'hunter_quiver' && S.inv[id] > 0 && bagTabOf(id) === (S.bagTab || 'res')); const c0 = S.coins; ids.forEach(sell); rTop(); rBag(); checkQuest(); toast(`Sold for ${fmt(S.coins - c0)} coins`); }
  if (d.btab) { S.bagTab = d.btab; bagQuery = ''; save(); rBag(); return; }
  if (d.buy) { if (buy(d.buy)) { if (!bySpot(ITEMS[d.buy])) equip(d.buy); toast(`Bought ${ITEMS[d.buy].name}!`); restart(); rScene(); rAll(); } }
  if (d.equip) { if (equip(d.equip)) { restart(); rScene(); rAll(); autoGearNote(ITEMS[d.equip].skill); } }
  if (d.unequip) { const [sk, slot] = d.unequip.split(':'); if (unequip(sk, slot)) { restart(); rScene(); rAll(); autoGearNote(sk); } }
  if (sheetId) rSheet();
  save();
}
/* 0.1.107: buttons shrink a little while they're pressed, so a mouse near the edge of one could let go just outside it, and the
   card behind took the click (tapping "add to queue" opened the item). A press that starts on a button and ends where that
   button was is always that button's, even if the list was redrawn in between */
let pressOn = null;
document.addEventListener('pointerdown', e => { const b = e.button ? null : e.target.closest?.('button'); pressOn = b && { b, r: b.getBoundingClientRect() }; }, true);
document.addEventListener('click', e => {
  const p = pressOn; pressOn = null; if (!p || !e.isTrusted || !e.detail || p.b.contains(e.target)) return;
  const { left: l, right: r, top: t, bottom: b } = p.r; if (e.clientX < l || e.clientX > r || e.clientY < t || e.clientY > b) { if (e.target.contains(p.b)) { e.stopImmediatePropagation(); e.preventDefault(); } return; }   // slid off the button before letting go: nothing happens
  if (e.target.closest?.('button')) return;   // another button is there now
  e.stopImmediatePropagation(); e.preventDefault();
  const x = p.b.isConnected ? p.b : [...document.querySelectorAll('button')].find(q => { const k = q.getBoundingClientRect(); return k.width && q.className === p.b.className && e.clientX >= k.left && e.clientX <= k.right && e.clientY >= k.top && e.clientY <= k.bottom; });
  if (x && !x.disabled) x.click();
}, true);
$('main').addEventListener('click', onTap);
$('sheet').addEventListener('click', onTap);
$('salePop').addEventListener('click', e => { if (e.target.id === 'undoSale') undoSale(); });
$('main').addEventListener('input', e => { if (e.target.id === 'bagSearch') { bagQuery = e.target.value; clearTimeout(searchT); searchT = setTimeout(() => rBag(true), 160); } if (e.target.id === 'saveIn') restoreText = e.target.value; });
$('sheet').addEventListener('input', e => { if (e.target.id === 'qty' || e.target.id === 'qtyR') setQty(+e.target.value, +e.target.value >= sheetMax(), e.target.id); });
$('main').addEventListener('change', e => {
  if (e.target.id === 'bagSort') { bagSort = e.target.value; rBag(); }
  if (e.target.id === 'rSet') { S.rset = e.target.value; save(); rSkill(); }
  if (e.target.id === 'rMetal') { S.rmetal = { all: e.target.value }; save(); rSkill(); }
});
let sfxTry = 0;
$('main').addEventListener('input', e => {
  if (e.target.id === 'sfxVol') { S.set.sfxVol = e.target.value / 100; if (Date.now() - sfxTry > 350) { sfxTry = Date.now(); sfx(skill().fx); } save(); return; }   // 0.1.88a: one sample sound at a time, not one per tiny move
  if (e.target.id === 'vol') { S.set.vol = e.target.value / 100; setVol(); save(); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden && !e.target.closest?.('input,textarea,select')) calcReturn() || closeSheet(); });   // any pop-up, not only items


/* ---------- patch notes ---------- */
/* Version strings like 0.0.45 compared part by part */
/* 0.0.72 < 0.0.72a < 0.0.72b < 0.0.73: small fixes get a letter instead of a new number */
const verNum = v => { const [, a = 0, b = 0, c = 0, l = ''] = (v || '').match(/(\d+)\.(\d+)\.(\d+)([a-z]*)/) || []; return ((+a * 1000 + +b) * 1000 + +c) * 1000 + [...l].reduce((n, x) => n * 26 + x.charCodeAt(0) - 96, 0); };   // a = 1, z = 26, aa = 27
let notesShown = false;
/* What's new, like an app store's version history: one block per main version (0.1.19) with its follow-ups (0.1.19a, b...)
   merged into the same list. The latest is open in a gold card; older ones are one line each (tap to open).
   Everything from before the Alpha (0.0.x) sits folded inside one "Pre-Alpha" block. */
function notesHTML(list, cur) {
  const groups = [];
  list.forEach(c => { const k = c.v.replace(/[a-z]+$/, ''); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, notes: [], main: null }); g.notes.push(...c.notes); if (c.v === k) g.main = c; });
  const ul = g => `<ul>${g.notes.map(n => `<li>${n}</li>`).join('')}</ul>`;
  const line = g => `<details class="nv"><summary><b>${g.k}</b><span>${(g.main || g).notes[0]}</span></summary>${ul(g)}</details>`;
  const curK = cur.replace(/[a-z]+$/, ''), latest = groups.find(g => g.k === curK) || groups[0];
  const alpha = groups.filter(g => g !== latest && !g.k.startsWith('0.0.')), pre = groups.filter(g => g !== latest && g.k.startsWith('0.0.'));
  return `<section class="nv cur"><h3>${latest.k} <span class="pill">Latest</span></h3>${ul(latest)}</section>`
    + alpha.map(line).join('')
    + (pre.length ? `<details class="nvpre"><summary><b>Pre-Alpha</b><span>${pre.length} early updates, from before the Alpha</span></summary>${pre.map(line).join('')}</details>` : '');
}
function openNotes(onlyNew) {
  const cur = GAME_VERSION.split(' ').pop(), since = verNum(S.lastVer);
  let list = onlyNew ? CHANGELOG.filter(c => verNum(c.v) > since) : CHANGELOG;
  if (!list.length) list = CHANGELOG.filter(c => c.v === cur);
  sheetId = null; notesShown = notesShown || !!onlyNew;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic notesic">${SCROLL}</span><div><b>${onlyNew ? (list.length > 1 ? `${list.length} updates since you last played` : `New in ${cur}`) : "What's new"}</b><small>${GAME_VERSION}</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <div class="notes">${notesHTML(list, cur)}</div>
    ${onlyNew ? '<button class="btn ghost" data-notes="1" style="width:100%;margin-top:16px">See all updates</button>' : ''}`;
  $('sheet').hidden = false;
  clearTimeout(openNotes._t); openNotes._t = setTimeout(() => { if (!$('sheet').hidden && !document.hidden && $('sheetBody').querySelector('.notes') && typeof notesRead === 'function') notesRead(); }, 1200);   // on screen for a moment: read, however it gets closed
}
/* Reuse the sale pop-up for achievement rewards (no Undo) */
function salePopText(a, v) {
  const el = $('salePop');
  el.innerHTML = `<div class="ic">${achIcon(a)}</div><div><small>Claimed: ${a.name}</small><b>${COIN}+${fmt(v)}</b></div><span></span><i class="tbar"></i>`;
  el.hidden = false; el.classList.remove('go'); el.getBoundingClientRect(); el.classList.add('go');
  clearTimeout(saleTimer); lastSale = null; saleTimer = setTimeout(() => { el.hidden = true; }, 3000);
}

/* ---------- item details sheet ---------- */
let sheetId = null, sheetQty = null;   // sheetQty null = "all", which follows the count as it grows
function openSheet(id) { sheetShop = false; sheetId = id; sheetQty = null; monId = null; nodeId = null; if (S.newItems[id]) delete S.newItems[id]; rDots(); rSheet(); $('sheet').hidden = false; }
const sheetMax = () => ITEMS[sheetId]?.type === 'resource' ? S.inv[sheetId] || 0 : spareOf(sheetId);   // gear and jewelry: the ones you wear never sell
const qtyNow = () => { const own = sheetMax(); return Math.max(1, Math.min(own, sheetQty ?? own)); };
/* Change the amount without redrawing the sheet, so typing is never interrupted */
function setQty(n, all = false, from) {
  const own = sheetMax();
  sheetQty = all ? null : Math.max(1, Math.min(own, Math.round(n) || 1));
  const q = qtyNow(), it = ITEMS[sheetId];
  if ($('qty') && from !== 'qty') $('qty').value = q;
  if ($('qtyR') && from !== 'qtyR') $('qtyR').value = q;
  if ($('sellQ')) $('sellQ').innerHTML = sellLabel(q, sellValue(sheetId)); $('sellQ')?.classList.remove('warn');
}
/* Called after every drop: keep the open sheet current */
function sheetLive() {
  if (monId && !$('sheet').hidden) { const y = $('sheetBody').scrollTop; openMon(monId); $('sheetBody').scrollTop = y; return; }
  if (nodeId && !$('sheet').hidden) { const y = $('sheetBody').scrollTop; openNode(nodeId); $('sheetBody').scrollTop = y; return; }
  if (!sheetId) return;
  const it = ITEMS[sheetId], own = S.inv[sheetId] || 0, max = sheetMax(), busy = sliding || document.activeElement?.id === 'qty';
  if (!$('qty') || max < 2 || (it.type !== 'resource' && !busy && sheetSig !== gearSig(sheetId))) { rSheet(); return; }   // nothing to keep, or gear that was worn, wore down or changed in number: just redraw
  $('shOwn').innerHTML = `Owned <b>${fmt(own)}</b>`;
  $('qty').max = max; if ($('qtyR')) $('qtyR').max = max;
  setQty(sheetQty ?? max, sheetQty === null, document.activeElement?.id);
}
/* 0.1.114a: gear has a slider now, so its details only redraw when something in them changed, and never in the middle of a drag */
let sliding = false, sheetSig = '';
const gearSig = id => [S.inv[id] || 0, spareOf(id), S.locked[id] ? 1 : 0, S.act.skill, Math.floor(dura(id) || 0), lvl(ITEMS[id].skill || S.act.skill).L].join();
$('sheet').addEventListener('pointerdown', e => { if (e.target.id === 'qtyR') sliding = true; });
for (const k of ['pointerup', 'pointercancel', 'touchend', 'touchcancel']) addEventListener(k, () => { sliding = false; });
/* Monster details: its stats against you, and every drop with its chance and how many you've got from it */
let monId = null;
const span = l => l.map(n => short(n).toUpperCase()).join(' - ');   // “12 - 46”, “1.5K - 3K”
/* “Rare drop” in the colour of its rarity: purple for Epic and up, blue for the rest */
const rareTag = (id, t = 'Rare drop') => `<em class="rtag${['epic', 'legendary'].includes(ITEMS[id]?.rarity) ? ' ep' : ''}">${t}</em>`;
const WARN_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 2.800 20h18.400Z"/><path d="M12 10.500v4.200M12 17.300v.1"/></svg>';
function openMon(id) {
  const a = foeById(id); if (!a) return; const inDun = a.stage === 'ebony'; id = a.id;   // the dungeon's knights and king
  sheetId = null; monId = id; nodeId = null;
  const sk = vs, got = S.stats.loot?.[id] || {}, kills = S.stats.targets[id] || 0, dr = drainOf(a, sk), st = STAGES.find(s => s.id === a.stage);
  const drops = [{ id: a.drop, p: 1 }, ...(a.extra || []).filter(e => !inDun || !EBONY_GEAR.includes(e.id))];   // Ebony gear: one line for all of it
  if (inDun) drops.push({ eb: 1, p: a.ebony }); drops.sort((x, y) => y.p - x.p);   // 0.1.118c: the most common first, the rarest last
  const row = e => { if (e.eb) return `<div class="card drow rare">${rIcon('helm_ebony')}<div><b>Ebony gear</b><small><em class="rtag ep">Rare drop</em>Any of the 11 pieces · Got ${fmt(EBONY_GEAR.reduce((t, x) => t + (got[x] || 0), 0))} from ${a.name}s</small></div><span class="dchance">${odds(a.ebony)}</span></div>`; const n = got[e.id] || 0, rare = e.p < .01;   // 0.1.118b: rare drops aren't a secret any more
    return `<div class="card drow${rare ? ' rare' : ''}"${e.id !== 'coin' ? ` data-item="${e.id}"` : ''}>${rIcon(e.id)}<div><b>${e.id === 'coin' ? `${span(a.range)} gold` : ITEMS[e.id].name}</b><small>${rare ? rareTag(e.id) : ''}${rare && !n ? 'Not found yet' : `Got ${fmt(n)} from ${a.name.replace(/f$/, "ve")}s`}${e.amt ? ` · ${dropX(a, e.id)}-${e.amt.length * dropX(a, e.id)} each time` : ''}</small></div><span class="dchance${e.p >= 1 ? ' always' : ''}">${odds(e.p)}</span></div>`; };
  /* 0.1.118b: what helps you decide comes first (is it safe, and how you do against it), then the rest, one line each */
  const gap = xpGapK(a, sk), last = dr > 0 ? (hpMax() + foodHp()) / dr : 0, food = foodHp() > 0;
  const say = dr <= 0 ? ['ok', 'Safe to idle', 'Your health heals faster than it can hurt you.'] : [last >= 3600 ? 'so' : 'bad', `You'd last about ${dur(last)}`, food ? 'That counts your food. Bring more to fight longer.' : 'You have no food. Bring some to fight longer.'];
  const cstats = [['Hitpoints', fmt(a.hp)], ['Evasion', a.evade], ['Max Hit', `${fmt(Math.ceil(monHit(a, sk) - 1e-9))} dmg`], ['Attack Speed', `${a.spd}s`], ['XP per Kill', gap < 1 ? `<s>${fmt(a.xp)}xp</s> ${fmt(Math.round(a.xp * gap))}xp* <i class="xpcut">-${Math.round((1 - gap) * 100)}%</i>` : `${fmt(a.xp)}xp`]];   // Max Hit: after your armor (monHitRoll rounds up or down)
  const thumb = `<div class="ic monic">${miniTarget(a.look)}</div>`;
  $('sheetBody').innerHTML = `<div class="shead">${thumb}<div><b>${a.name}</b><small>${st ? st.name + ' · ' : ''}Level ${a.lvl} monster</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <div class="monsay ${say[0]}">${say[0] === 'ok' ? HEART : WARN_IC}<div><b>${say[1]}</b><small>${say[2]}</small></div></div>
    ${gsTiles([['Your Damage', `${span([minHit(sk, a), maxHit(sk, a)])} <i>dmg</i>`], ['Your Hit Chance', pct(hitChance(a, sk))], ['Amount Killed', fmt(kills)]])}
    ${gsSec('Creature Stats', skillIcon(SKILL[sk]), cstats, gap < 1 ? `<p class="note mongap">* You get ${Math.round((1 - gap) * 100)}% less XP because this monster is far below your level.</p>` : '')}
    <h3 class="fh">Drops</h3><div class="list">${drops.map(row).join('')}</div>
    ${lvl(sk).L >= (inDun ? CASTLE.lvl : a.lvl) ? (inDun && !castleOpen() ? '<button class="btn ghost wide" disabled>Opens in the story The Black Gate</button>' : S.on && S.act.skill === sk && S.act.action === (inDun ? 'ebony' : id) ? `<button class="btn ghost wide" disabled>Fighting</button>` : `<button class="btn wide" data-act="${inDun ? 'ebony' : id}" data-close-after="1">${inDun ? 'Enter the castle' : 'Fight'}</button>`) : `<button class="btn ghost wide" disabled>Unlocks at ${SKILL[sk].name} Lv ${a.lvl}</button>`}`;
  $('sheet').hidden = false;
}
/* A tree, rock or fishing spot: what it is, what it takes, and what it gives */
let nodeId = null;
function openNode(id) {
  const sk = vs, a = SKILL[sk].actions.find(x => x.id === id); if (!a) return;
  sheetId = null; monId = null; nodeId = id;
  const L = lvl(sk).L, lock = L < a.lvl, t = swingsFor(a, sk) * swingFor(sk), p = successFor(a, sk), m = mods(sk);
  const per = 3600 * p / (swingsFor(a, sk) * swingFor(sk));
  const gems = sk === 'mining' && typeof GEM_P === 'number' ? (() => { const w = gemOdds(a), tot = w.reduce((t, [, x]) => t + x, 0); return w.map(([id, x]) => ({ id, p: gemP(a) * x / tot, note: 'Gem', gem: true })); })() : [];
  const pt = a.pool?.reduce((t, [, w]) => t + w, 0), first = a.range ? [{ id: 'coin', p: 1, note: `${span(coinRange(a, sk))} gold each time. Grows with your level` }] : a.pool ? a.pool.map(([id, w]) => ({ id, p: w / pt, gem: true, note: ITEMS[id].heal ? `Heals ${ITEMS[id].heal} health` : `Worth ${fmt(sellValue(id))} coins` })) : [{ id: a.drop, p: 1, note: 'Each success' }];
  const drops = [...first, ...(a.extra || []).map(e => ({ id: e.id, p: e.p, ...(a.steal && /^gem_/.test(e.id) ? { gem: true, note: 'Gem' } : {}) })), ...gems, ...rareDrops(sk).map(r => ({ id: r, p: ITEMS[r].drop }))].sort((x, y) => y.p - x.p);
  const row = e => { const rare = e.p < .01 && !e.gem, seen = S.everHad[e.id];   // gems always show (they're a known part of mining)
    return `<div class="card drow${rare ? ' rare' : ''}"${e.id !== 'coin' ? ` data-item="${e.id}"` : ''}>${rIcon(e.id)}<div><b>${e.id === 'coin' ? 'Coins' : ITEMS[e.id].name}</b><small>${e.note || (rare ? rareTag(e.id, 'Rare find') + (seen ? 'Found' : 'Not found yet') : 'Extra drop')}</small></div><span class="dchance${e.p >= 1 ? ' always' : ''}">${odds(e.p)}</span></div>`; };
  const tool = a.tool && ITEMS[a.tool];
  const xpEa = fmt(a.xp * (1 + m.xp)), tiles = lock ? [['Unlocks at', `Level ${a.lvl}`], ['XP each', xpEa]] : [['XP per hour', fmt(per * a.xp * (1 + m.xp) * (typeof xpBoostMult === 'function' ? xpBoostMult(sk) : 1))], ['Success chance', pct(p)]];
  const info = [a.range && !lock && ['Coins per hour', fmt(per * dropWorth(a, sk) * (typeof evShare === 'function' ? 1 + evShare('loot', sk) : 1))], !lock && ['XP each', xpEa], ['Time per try', `${t.toFixed(1)}s`], tool && ['Tool needed', tool.name], !a.range && !a.pool && ['You have', `${fmt(S.inv[a.drop] || 0)} <small>${plural(a.drop, 2)}</small>`]];
  const verb = ({ logging: 'Chop', mining: 'Mine', fishing: 'Fish', pickpocketing: 'Steal' })[sk] || 'Start';
  const cur = S.on && S.act.skill === sk && S.act.action === id;
  const btn = lock ? `<button class="btn ghost wide" disabled>Unlocks at ${SKILL[sk].name} Lv ${a.lvl}</button>`
    : needTool(sk, a) ? `<button class="btn ghost wide" data-gothere="shop">Needs a ${ITEMS[needTool(sk, a)].name.toLowerCase()}: get one in the Shop</button>`
    : cur ? `<button class="btn ghost wide" disabled>${SKILL[sk].verb} now</button>` : `<button class="btn wide" data-act="${id}" data-close-after="1">${verb}</button>`;
  $('sheetBody').innerHTML = `<div class="shead"><div class="ic monic">${miniTarget(a.look)}</div><div><b>${a.name}</b><small>${SKILL[sk].name} · Level ${a.lvl}</small></div><button class="btn ghost" data-close="1">Close</button></div>
    ${NODE_FLAVOR[id] ? `<p class="flav">${NODE_FLAVOR[id]}</p>` : ''}
    ${gsTiles(tiles)}${gsSec('Details', skillIcon(SKILL[sk]), info)}
    <h3 class="fh">Drops</h3><div class="list">${drops.map(row).join('')}</div>
    <p class="note" style="text-align:left">${a.steal ? 'If you\'re caught you get nothing that time, and you try again. You never lose coins. ' : ''}Every success also has a tiny chance of a Platinum coin.</p>
    ${btn}`;
  $('sheet').hidden = false;
}
/* 0.1.104b: eating by hand, from the Food menu or a food's details. One at a time, or as many as fit without wasting any */
const eatFit = id => { const miss = hpMax() - S.hp; return miss < 1 ? 0 : Math.min(S.inv[id] || 0, Math.max(1, Math.floor(miss / ITEMS[id].heal))); };
function eatBox(id) {
  const m = hpMax(), h = Math.ceil(S.hp), n = eatFit(id);
  return `<div class="ebhp"><span>${HEART}<b>${fmt(h)} / ${fmt(m)}</b> health</span><span class="mini"><i style="width:${S.hp / m * 100}%"></i></span></div>
    <div class="ebbtns"><button class="btn gold" data-eat="${id}" data-n="1"${n ? '' : ' disabled'}>${n ? `Eat 1 <small>+${Math.min(ITEMS[id].heal, Math.max(1, Math.round(m - S.hp)))}</small>` : 'Health is full'}</button>${n > 1 ? `<button class="btn ghost" data-eat="${id}" data-n="fill">Fill up <small>${fmt(n)}×</small></button>` : ''}</div>`;
}
const eatHTML = id => `<div class="eatbox" data-eatof="${id}">${eatBox(id)}</div>`;
function eatNow(id, n) {
  n = n === 'fill' ? eatFit(id) : Math.min(1, eatFit(id)); if (!n) return;
  const was = S.hp; S.inv[id] -= n; ateSome(id, n); S.hp = Math.min(hpMax(), S.hp + n * ITEMS[id].heal); const got = Math.round(S.hp - was);
  sfx?.('offer'); toast(`Ate ${n > 1 ? `${fmt(n)} ${plural(id, n)}` : ITEMS[id].name}: +${fmt(got)} health`);
  save(); rSegs(); rPanel(); liveActions();
  if ($('sheet').hidden) return;
  if (sheetId) { S.inv[sheetId] > 0 ? rSheet() : closeSheet(); } else if ($('sheetBody').querySelector('.eatbox')) openFood();
}
/* it keeps up with the fight while it's open */
setInterval(() => { const b = !document.hidden && !$('sheet').hidden && $('sheetBody').querySelector('.eatbox'); if (b && S.inv[b.dataset.eatof] > 0) morph(b, eatBox(b.dataset.eatof)); }, 400);
document.addEventListener('click', e => { const b = e.target.closest('[data-eat]'); if (b && !b.disabled) eatNow(b.dataset.eat, b.dataset.n); });
/* Food menu (from the Food button on the battlefield) */
function openFood() {
  sheetId = null;
  const on = S.set.autoEat !== false, pick = S.set.food || 'auto';
  const mine = allFoods(), now = mine.includes(pick) ? pick : mine[0];   // what Eat now eats: the food you picked, or the best
  const known = Object.keys(ITEMS).filter(id => ITEMS[id].heal && (S.inv[id] > 0 || S.everHad[id])).sort((x, y) => ITEMS[y].heal - ITEMS[x].heal);
  const row = (id, name, sub, ic) => `<button class="card foodrow${pick === id ? ' cur' : ''}" data-pickfood="${id}" aria-pressed="${pick === id}"${on ? '' : ' disabled'}>${ic}<div><b>${name}</b><small>${sub}</small></div><span class="tick">${pick === id ? '✓' : ''}</span></button>`;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic">${itemIcon(known[0] || 'cooked_chicken')}</span><div><b>Food</b><small>Eaten automatically during fights</small></div><button class="btn ghost" data-close="1">Close</button></div>
    ${now ? `<h3 class="fh">Eat now <small>${ITEMS[now].name}</small></h3>${eatHTML(now)}` : ''}
    <h3 class="fh">Auto-eat</h3><div class="seg segn" style="--n:2"><button data-autoeat="on" aria-selected="${on}">On</button><button data-autoeat="off" aria-selected="${!on}">Off</button></div>
    <h3 class="fh">Eat when health drops below</h3><div class="seg segn" style="--n:5">${[.1, .2, .3, .4, .5].map(v => `<button data-eatat="${v}" aria-selected="${Math.abs(eatAt() - v) < .001}"${on ? '' : ' disabled'}>${v * 100}%</button>`).join('')}</div>
    <h3 class="fh">Food to eat</h3><div class="list">${row('auto', 'Best food first', 'Eats whatever heals the most', `<span class="ic autoic">★</span>`)}
    ${known.map(id => row(id, ITEMS[id].name, `Heals ${ITEMS[id].heal} · ${fmt(S.inv[id] || 0)} in your Inventory`, rIcon(id))).join('')}</div>
    ${known.length ? '<p class="note">If the food you pick runs out, you eat the best food you have left.</p>' : '<p class="note">You have no food yet. Cook Raw chicken or Raw beef in Cooking.</p>'}
    ${!allFoods().length && (S.inv.raw_chicken > 0 || S.inv.raw_beef > 0) ? '<button class="btn wide" data-qgo="skill:cooking" data-close-after="1">Go cook your raw meat</button>' : ''}`;
  $('sheet').hidden = false;
}
function closeSheet() {
  sheetId = null; monId = null; nodeId = null; sheetShop = false; tqOpen = false; if (typeof cBack !== 'undefined') cBack = null; $('sheet').hidden = true;
  if (notesShown) { notesShown = false; if (typeof notesRead === 'function') notesRead(); }   // update notes count as read once closed
}
/* 0.1.105b: on a skill or fight screen, the level-up and rare drop pop-ups are a banner that stays off the rings: just under the scene, or in its
   lower left corner when there's no room under it (desktop). Anywhere else they're the big card in the middle, as before */
function popAside(el) {
  const sc = $('scene'), R = sc?.getBoundingClientRect(); if (!stageView() || !R || R.width < 200) return;
  let sp = null; try { sp = watching() ? perfSpot() : null; } catch (e) {}
  const rx = R.left + (sp ? parseFloat(px(sp.x)) : 55) / 100 * R.width, ry = R.top + (sp ? parseFloat(py(sp.y)) : 55) / 100 * R.height;
  if (ry < 60) return;   // the scene is scrolled away: there's no ring to cover
  const up = [...document.querySelectorAll('.lvside .lvcard')].reduce((t, c) => t + c.offsetHeight + 8, 0), card = el.querySelector('.lvcard');
  el.classList.add('lvside'); if (up || innerHeight < 540) el.classList.add('lvslim'); card.prepend(el.querySelector('.rays'));
  const nav = document.querySelector('.tabs').getBoundingClientRect(), end = nav.top > R.bottom ? nav.top : innerHeight, ring = Math.max(62, Math.min(104, innerWidth * .065)) * 1.4;
  const fit = w => { card.style.width = w + 'px'; return card.offsetHeight; };
  const slim = el.classList.contains('lvslim'), gap = innerHeight < 540 ? 5 : 10;
  let w = Math.min(460, R.width - 24), h = fit(w), left = R.left + (R.width - w) / 2, top = R.bottom + gap + up;
  if (!slim && R.width < 560 && top + h > end - 4) { el.classList.add('lvslim'); h = fit(w); if (R.bottom + gap + h > end - 4) { el.classList.remove('lvslim'); h = fit(w); } }
  if (innerHeight < 540 ? R.bottom + gap + h > end - 2 : top + h > end - 4) {   // no room under it
    w = Math.min(420, Math.max(250, rx - ring - R.left - 20)); h = fit(w); left = R.left + 18; top = R.bottom - (view === 'combat' ? 58 : 18) - h - up;   // above the Food button in fights
  }
  card.style.left = left + 'px'; card.style.top = Math.max(8, top) + 'px';
  const g = document.createElement('i'); g.className = 'lvglow'; sc.append(g); setTimeout(() => g.remove(), 1600);
}
/* Big cards in the middle take turns, so they never cover each other. Banners beside the scene stack on their own (popAside) */
let cardOn = null; const cardQ = [];
function popCard(el, ms, snd, over) {   // over: a full window (Welcome back) is open, so the card goes on top of it with the window dimmed
  if (cardOn) { cardQ.push([el, ms, snd, over]); return; }
  document.body.append(el); if (over && !$('modal').hidden) el.classList.add('lvover'); else popAside(el);
  const mid = !el.classList.contains('lvside'); if (mid) cardOn = el;
  el.done = () => { if (el.gone) return; el.gone = true; el.remove(); if (mid) { cardOn = null; if (cardQ.length) popCard(...cardQ.shift()); } };
  setTimeout(el.done, ms); if (snd) sfx(snd);
}
/* A rare gear drop: tell the player right away. Several at once (after time away) share one card, the best first */
let rareGot = {}, rareT = 0;
function rareFound(id) { if (!ITEMS[id]) return; rareGot[id] = (rareGot[id] || 0) + 1; clearTimeout(rareT); rareT = setTimeout(rareShow, 250); }
function rareShow() {
  const got = rareGot, rank = i => Object.values(RARITY).indexOf(rar(i)), ids = Object.keys(got).sort((a, b) => rank(b) - rank(a) || ITEMS[b].value - ITEMS[a].value), all = ids.reduce((t, id) => t + got[id], 0); rareGot = {}; if (!all) return;
  const el = document.createElement('div'), id = ids[0], it = ITEMS[id], r = rar(id), many = ids.length > 1, nm = i => ITEMS[i].name + (got[i] > 1 ? ` ×${got[i]}` : ''), top = ids.slice(0, ids.length > 5 ? 4 : 5), more = all - top.reduce((t, i) => t + got[i], 0);
  const over = !$('modal').hidden, head = all > 1 ? `${all} rare drops!` : 'Rare drop!', list = many && (over || !stageView());
  el.className = 'lvlup rarepop';
  el.innerHTML = `<div class="rays"></div><div class="lvcard rarecard${list ? ' rarelist' : ''}">` + (list
    ? `<small>${head}</small>${top.map(i => { const q = rar(i); return `<button class="rarerow" data-rare="${i}"><span class="rareic">${itemIcon(i)}</span><span class="rarent"><strong>${nm(i)}</strong>${q ? `<i style="color:${q.c}">${q.name}</i>` : ''}</span></button>`; }).join('')}${more ? `<em>and ${more} more</em>` : ''}<em>They're in your Inventory</em>`
    : `<span class="rareic">${itemIcon(id)}</span><small>${head}</small><b class="rarenm">${nm(id)}</b>${r ? `<span style="color:${r.c}">${r.name}</span>` : ''}<em>${many ? `Also: ${ids.slice(1).map(nm).join(', ')}` : it.slot ? `Equip ${itThem(it.name)} from your Inventory` : 'Added to your Inventory'}</em>`) + '</div>';
  el.querySelector('.lvcard').addEventListener('click', e => { const t = e.target.closest('[data-rare]')?.dataset.rare || (list ? null : id); el.done(); if (t) openSheet(t); });   // tap it to see the item
  popCard(el, list ? 4200 + 700 * (top.length - 1) : 4200, 'rare', over);
  if (list) el.style.animationDuration = 4200 + 700 * (top.length - 1) + 'ms';
}
function sellN(id, n) {
  if (S.locked[id] || id === 'hunter_quiver') return;
  if (ITEMS[id].type !== 'resource') { const v = sellValue(id); let k = 0; while (k < n && sellGear(id)) k++; if (k) { salePop(id, k, v * k); checkAch(); } return; }
  n = Math.min(n, S.inv[id] || 0); if (!n) return;
  const v = n * ITEMS[id].value;
  S.inv[id] -= n; soldOut(id); S.coins += v; S.stats.coins += v; S.stats.sold += n;
  salePop(id, n, v); checkAch();
}
/* Sale pop-up: what sold, the coins, and Undo for about 3 seconds */
let lastSale = null, saleTimer = 0;
function salePop(id, n, v, many) {   // many: everything in a sale of several items, { id: how many }
  lastSale = { id, n, v, many };
  const el = $('salePop');
  el.innerHTML = `${rIcon(id, 'ic')}<div><small>Sold ${fmt(n)} ${many ? 'items' : n === 1 ? ITEMS[id].name : plural(id, n)}</small><b>${COIN}+${fmt(v)}</b></div><button class="btn ghost" id="undoSale">Undo</button><i class="tbar"></i>`;
  el.hidden = false; el.classList.remove('go'); el.classList.toggle('long', !!many); el.getBoundingClientRect(); el.classList.add('go');
  clearTimeout(saleTimer); saleTimer = setTimeout(() => { el.hidden = true; lastSale = null; }, many ? 6000 : 3000);
}
function undoSale() {
  const l = lastSale; if (!l) return;
  if (S.coins < l.v) { toast('Those coins are already spent'); return; }
  S.coins -= l.v; S.stats.coins -= l.v; S.stats.sold -= l.n;
  for (const [id, n] of Object.entries(l.many || { [l.id]: l.n })) { S.inv[id] = (S.inv[id] || 0) + n; if (S.soldOut) delete S.soldOut[id]; if (ITEMS[id].slot && ITEMS[id].sell) S.stats.rareSold = Math.max(0, (S.stats.rareSold || 0) - n); }
  lastSale = null; clearTimeout(saleTimer); $('salePop').hidden = true;
  rTop(); rPanel(); if (sheetId) rSheet(); save(); toast('Sale undone');
}
/* 0.1.114a: selling has its own card, the same for everything: the amount, a slider and one Sell button, with the lock in its corner.
   max: how many can be sold. For gear and jewelry that leaves out the ones you're wearing */
const sellCard = (body, note, lock) => `<div class="sellcard"><div class="sch"><b>Sell</b>${note ? `<small>${note}</small>` : ''}${lock}</div>${body}</div>`;
const sellBox = (id, max, v, worn) => { const q = qtyNow(); return '<div class="sellbox">' + (max > 1 ? `<div class="qrow2"><button class="qb" data-q="-1" aria-label="Less">−</button><input id="qty" type="number" inputmode="numeric" min="1" max="${max}" value="${q}" aria-label="Amount to sell"><button class="qb" data-q="1" aria-label="More">+</button>
          ${worn ? '' : '<button class="qs" data-qs="keep1">All but 1</button>'}<button class="qs" data-qs="all">${worn ? 'All spare' : 'All'}</button></div>
        <input type="range" id="qtyR" min="1" max="${max}" value="${q}" aria-label="Amount to sell">` : '')
  + `<div class="srow"><button class="btn gold sellq" id="sellQ" data-sellq="${id}">${sellLabel(q, v)}</button></div></div>`; };
function rSheet() {
  const id = sheetId, it = ITEMS[id]; if (!it) return;
  const own = S.inv[id] || 0, res = it.type === 'resource', sk = it.skill && SKILL[it.skill];
  let kind, chips = [], acts = '', val = res ? it.value : sellValue(id); const quiv = id === 'hunter_quiver';
  const lockBtn = sheetShop ? '' : own && ((res && !it.noSell) || sellValue(id)) ? `<button class="btn ghost lockb" data-lock="${id}" aria-pressed="${!!S.locked[id]}" aria-label="${S.locked[id] ? 'Unlock' : 'Lock'}" title="${S.locked[id] ? 'Locked: can\'t be sold. Tap to unlock' : 'Lock so it can\'t be sold'}">${LOCK}${S.locked[id] ? ' Unlock' : ' Lock'}</button>` : '';
  if (res) {
    const cat = BAG_CATS.find(c => c.id === catOf(id));
    kind = quiv ? 'Dexterity' : cat.one || cat.name;
    if (quiv) { chips = own ? [`${pct(quiverBack())} of your arrows and bolts come back`] : [`${pct(QUIVER_BACK[0])} of your arrows and bolts come back`, `Up to ${pct(QUIVER_BACK[QUIVER_PRICES.length])} with upgrades`]; acts = own ? `<button class="btn gold" data-quiver="1">${quiverUp() < QUIVER_PRICES.length ? 'Upgrade' : 'View'}</button><p class="note" style="text-align:left;margin:8px 0 0;width:100%">It works by itself while you own it. It can't be sold.</p>` : ''; }
    else if (sheetShop && shopEntry(id) && (shopMode === 'buy' || !own)) { shopMode = 'buy'; acts = shopSwitch(own) + buyBoxHTML(id); }
    else acts = (sheetShop && shopEntry(id) ? shopSwitch(own) : '') + (own && S.locked[id] && !sheetShop ? sellCard('', 'Locked, so it can\'t be sold', lockBtn)
      : own ? sellCard(sellBox(id, own, it.value), `${COIN}${fmt(it.value)} each`, lockBtn) : '');
  } else if (it.jewel) {   // 0.1.99m: rings and amulets belong to no single skill
    kind = it.slot === 'ring' ? 'Ring' : 'Amulet';
    const cur = S.act.skill, on = Object.keys(S.load).filter(k => SKILL[k] && S.load[k]?.[it.slot] === id), spare = own ? spareOf(id) : 0, sv = sellValue(id), bits = sk => jewelText(id, sk, true);
    chips = [`Skills: ${bits('mining')}`, bits('smithing') !== bits('mining') && `Crafting: ${bits('smithing')}`, `Fights: ${bits('strength')}`, it.insc && blessLine(it.insc)].filter(Boolean);
    acts = (on.length ? `<p class="note" style="text-align:left;margin:0 0 8px;width:100%">Worn for ${andList(on.map(k => eqLabel(SKILL[k])))}.</p>` : '')
      + (spare && !on.includes(cur) ? `<button class="btn gold" data-jwear="${id}">Wear for ${eqLabel(SKILL[cur])}</button>` : '')
      + (own ? `<button class="btn ghost" data-eqopen="${on[0] || cur}">${on.length ? 'Open Equipment' : 'Pick another skill'}</button>` : '')
      + (own && sv ? sellCard(spare && !S.locked[id] ? sellBox(id, spare, sv, spare < own) : '', S.locked[id] ? 'Locked, so it can\'t be sold' : !spare ? `Take it off to sell it for ${COIN}${fmt(sv)}` : spare < own ? 'You keep the ones you wear' : `${COIN}${fmt(sv)} each`, lockBtn) : '');
  } else {
    const combat = isCombat(it.skill), sl = SLOTS.find(x => x.id === it.slot), ld = loadout(it.skill), eq = ld[it.slot] === id, meets = meetsReq(id);
    kind = `${sk.gearName || sk.name} ${it.slot === 'mainHand' ? (combat ? 'weapon' : 'tool') : sl.name.toLowerCase() + ' gear'}`;
    const m = modsText(it.mods || {});
    chips = [handTxt(it), combat && it.stats?.atk && `Attack +${it.stats.atk}`, combat && it.spd && `Attack speed ${it.spd}s`, combat && it.stats?.acc && `Accuracy +${it.stats.acc}`, combat && it.stats?.crit && `Critical chance +${pct(it.stats.crit)}`, combat && it.stats?.critDmg && `Critical damage +${pct(it.stats.critDmg)}`, combat && it.stats?.def && `Defense +${it.stats.def} (${+(it.stats.def * .25).toFixed(2)}% damage reduction)`, m !== 'No bonus' && m, `Needs ${sk.name} Lv ${it.req}`, !own && !(it.drop || it.from) && it.cost ? `Costs ${fmt(it.cost)} coins` : ''].filter(Boolean);
    const sv = sellValue(id);
    const spare = own ? spareOf(id) : 0;
    const sell = own && sv ? sellCard(spare && !S.locked[id] ? sellBox(id, spare, sv, spare < own) : '', S.locked[id] ? 'Locked, so it can\'t be sold'
      : eq && !spare ? `${bySpot(it) ? 'Fish somewhere else first' : removable(it.slot, it.skill) ? 'Take it off' : 'Equip something else'} to sell it for ${COIN}${fmt(sv)}` : eq ? 'You keep the one you wear' : `${COIN}${fmt(sv)} each`, lockBtn)
      : own ? `<p class="note" style="text-align:left;margin:8px 0 0;width:100%">${it.noSell ? 'This item can\'t be sold.' : 'Starter gear can\'t be sold.'}</p>` : '';
    const upNote = betterGear(id) ? `<p class="note upnote">▲ ${ITEMS[loadout(it.skill)[it.slot]] ? `Better than your ${ITEMS[loadout(it.skill)[it.slot]].name}` : `Nothing is worn here yet. Equip ${itThem(it.name)} to get ${isMany(it.name) ? 'their' : 'its'} bonus`}</p>` : '';
    const edge = eq && wornWeapon('strength') === id ? `<button class="btn gold" data-openwhet="1">Sharpen (${Math.floor(dura(id))}%)</button>` : '';
    acts = edge + upNote + (it.disabled ? '<button class="btn ghost" disabled>Can\'t be equipped yet</button>' : bySpot(it) && own ? `<button class="btn ghost" disabled>${eq ? 'In use' : 'Owned'}</button>` : eq ? `<button class="btn ghost" disabled>Equipped</button>${removable(it.slot, it.skill) ? `<button class="linkbtn" data-unequip="${it.skill}:${it.slot}">Take it off</button>` : ''}`
      : own && meets ? `<button class="btn" data-equip="${id}">Equip</button>`
      : !meets ? `<button class="btn ghost" disabled>Needs Lv ${it.req}</button>`
      : it.drop || it.from ? '<button class="btn ghost" disabled>Rare drop</button>'
      : it.plat ? `<button class="btn gold" data-glove="${id}">See it in the Shop · ${PLAT}${fmt(it.plat)}</button>`
      : it.noBuy ? '<button class="btn ghost" disabled>Forged in Smithing</button>'
      : `<button class="btn gold" data-buy="${id}"${S.coins < it.cost ? ' disabled' : ''}>Buy · ${fmt(it.cost)}</button>`) + sell;
  }
  if (it.whet && own && !sheetShop) acts = whetUseHTML(id) + acts;
  if (it.heal && own && !sheetShop) acts = eatHTML(id) + acts;
  sheetSig = res ? '' : gearSig(id);
  const r = rar(id), src = sourcesOf(id), use = usageOf(id);
  const box = (t, xs) => xs.length ? `<div class="src"><b>${t}</b>${xs.map(x => `<span>${x}</span>`).join('')}</div>` : '';
  $('sheetBody').innerHTML = `<div class="shead">${rIcon(id)}<div><b>${it.name}</b><small><span class="rname" style="color:${r.c}">${r.name}</span> · ${kind}</small>
      <span class="shmeta">${val ? `<span>Value ${COIN}<b>${fmt(val)}</b></span>` : ''}<span id="shOwn">Owned <b>${fmt(own)}</b></span></span></div><button class="btn ghost" data-close="1">Close</button></div>
    ${it.flavor || it.desc ? `<p class="flav">${it.flavor || it.desc}</p>` : ''}${chips.length ? `<div class="chips2">${chips.map(c => `<span>${c}</span>`).join('')}</div>` : ''}
    ${src.length && !sheetShop ? `<div class="src"><b>How to acquire</b>${src.map(x => `<span class="srcl"><span>${x.t}</span>${x.go ? `<button class="gothere" data-gothere="${x.go}">Go there</button>` : ''}</span>`).join('')}</div>` : ''}${box('Usage', use)}
    ${acts ? `<div class="sact">${acts}</div>` : ''}`;
}
const sellLabel = (q, v) => `Sell ${fmt(q)} for ${COIN}${fmt(q * v)}`;

/* ---------- music ----------
   Browsers only allow sound after a tap, so it starts on the first one.
   Volume goes through Web Audio because iPhones ignore an audio element's volume. */
/* ---------- audio: one shared Web Audio context for music and effects ----------
   Music volume goes through Web Audio because iPhones ignore an audio element's volume.
   Phones pause or "interrupt" audio when you switch apps and only let it back after a tap, so:
   we suspend it ourselves when the game is hidden, try to resume when it's shown, and every tap
   checks it is really running. If the phone left it stuck, the next tap rebuilds it. */
/* 0.1.66: on iPhone and iPad the game's sound follows the silent switch, and plays alongside your own music
   or podcast instead of stopping it ("ambient"). The setting "Play sound in silent mode" switches back. */
/* 0.1.89b: the iPhone only takes a new setting when the game's audio starts up, so if it's running, it's paused for a moment,
   given the new setting and started again */
let sessT = 0;
function rememberDevAudio() { try { localStorage.removeItem('gw_noAS'); } catch (e) {} }   // 0.1.90: the dev-only sound type test is over
const audioSessionSet = type => {
  try {
    if (!('audioSession' in navigator)) return;
    const want = type || (S.set.loud ? 'playback' : 'ambient');
    if (navigator.audioSession.type === want) return;
    const c = typeof actx !== 'undefined' && actx;
    if (!c || c.state !== 'running' || type) { navigator.audioSession.type = want; return; }   // leaving: no time to pause first
    const tok = ++sessT;
    c.suspend().then(() => { if (tok !== sessT) return; navigator.audioSession.type = want; if (!document.hidden && c === actx) c.resume().catch(() => {}); }).catch(() => { navigator.audioSession.type = want; });
  } catch (e) {}
};
audioSessionSet();
/* 0.1.89: the music plays straight from the audio engine: each song is downloaded once, loaded into memory and played
   from there, like most games do. It used to stream through an <audio> element wired into the engine, and iPhones
   stutter loudly with that setup when you leave the app. Only the song that's playing is kept in memory.
   If a song can't be loaded this way, the old <audio> element plays it instead (its volume then may not change on iPhone). */
/* 0.1.89h: the old <audio> player is taken off the page straight away, and one is only made if a song can't be played from
   memory. While a player is on the page, the iPhone treats the whole game as a music app, which ignores the silent switch */
try { const el = $('music'); el.pause(); el.removeAttribute('src'); el.load(); el.remove(); } catch (e) {}
let music = null;
const musicEl = () => music || (music = Object.assign(document.createElement('audio'), { loop: true, preload: 'auto' }));
let hideT = 0, quiet = false;
let actx = null, gainNode = null, musicReady = false, stuck = false;
let mBuf = null, mSrc = null, mStart = 0, mOff = 0, mUrl = '', viaEl = false;   // the song in memory, its player, when it started, where it's up to
const MUSIC_V = 'm1';   // the songs' own version for the offline cache: change it (or the file name) when a song file changes
const songLoads = new Map();
/* 0.1.89j test, dev account only on iPhone and iPad: a dead man's switch for the music. While the game runs, it keeps telling the
   audio engine to carry on for the next ~0.4 s. If the iPhone freezes the game before saying it's leaving (it does about half the time),
   those messages stop and the engine fades the music to silence by itself, so all that can get stuck when the sound is frozen too is
   silence, not a screech */
let aliveNode = null, aliveAt = 0, master = null;
const aliveOn = () => false;   // 0.1.89k: off again (it didn't stop the screech)
function keepAlive() {
  requestAnimationFrame(keepAlive);
  if (!aliveNode || !actx || actx.state !== 'running') return;
  const now = performance.now(); if (now - aliveAt < 80) return; aliveAt = now;
  const g = aliveNode.gain, t = actx.currentTime;
  try {
    g.cancelScheduledValues(t);
    if (!aliveOn()) { g.setValueAtTime(1, t); return; }
    g.setTargetAtTime(1, t, .02); g.setValueAtTime(1, t + .3); g.linearRampToValueAtTime(0, t + .42);
  } catch (e) {}
}
requestAnimationFrame(keepAlive);
function audioCtx() {
  if (actx) return actx;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  try {
    actx = new AC(); gainNode = actx.createGain(); if (quiet) gainNode.gain.value = 0;
    aliveNode = actx.createGain();
    /* 0.1.90: one main volume for all the game's sound (music and effects), so it can all go silent at once */
    master = actx.createGain(); master.connect(actx.destination);
    gainNode.connect(aliveNode).connect(master);
  } catch (e) { actx = null; gainNode = null; }
  setVol(true); return actx;
}
/* Throw away a stuck context and make a new one (the song in memory works in any context, so it carries on where it was) */
function rebuildAudio() {
  const pos = songPos(); stopSong();
  try { const p = actx && actx.close(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  actx = null; gainNode = null; master = null; aliveNode = null; mOff = pos; stuck = backStale = false; ducked = false; clearTimeout(duckT); if (!document.hidden) quiet = false;
  try { if ('audioSession' in navigator) { const w = navigator.audioSession.type; navigator.audioSession.type = 'auto'; navigator.audioSession.type = w; } } catch (e) {}   // have the iPhone take the game's sound on again
  audioCtx(); if (actx && !document.hidden) actx.resume().catch(() => {}); playMusic();
}
/* Download and unpack a song (once; the offline cache keeps the file) */
function loadSong(src) {
  if (songLoads.has(src)) return songLoads.get(src);
  const p = fetch(`${src}?v=${MUSIC_V}`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = actx || (OC && new OC(2, 1, 44100));
    if (!c) throw Error('no audio');
    return new Promise((ok, no) => { const q = c.decodeAudioData(b, ok, no); if (q && q.catch) q.catch(no); });
  });
  songLoads.set(src, p); p.catch(() => songLoads.delete(src));
  return p;
}
const songPos = () => mSrc && actx && mBuf ? (actx.currentTime - mStart) % mBuf.duration : mOff;
/* 0.1.89m test, dev account only: a simple placeholder tune made live from notes (like DragonScape's music) instead of the
   recorded song, to find out whether playing a recorded song is what screeches when you leave. Notes are queued ~2 s ahead */
const synthTest = () => false;   // 0.1.89n: off again (the placeholder tune screeched too, so it isn't the songs)
let synthT = 0, synthAt = 0, synthN = 0;
const SYNTH_NOTES = [0, 4, 7, 12, 7, 4, 2, 5, 9, 14, 9, 5, -3, 0, 4, 9, 4, 0, -1, 2, 7, 11, 7, 2];
function synthOn() {
  if (synthT || !actx || !gainNode) return;
  synthAt = actx.currentTime + .05;
  const step = () => {
    if (!actx || !gainNode) return;
    while (synthAt < actx.currentTime + 2.2) {
      const o = actx.createOscillator(), e = actx.createGain(), t = synthAt;
      o.type = 'triangle'; o.frequency.value = 330 * Math.pow(2, SYNTH_NOTES[synthN++ % SYNTH_NOTES.length] / 12);
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.35, t + .02); e.gain.exponentialRampToValueAtTime(.001, t + .3);
      o.connect(e).connect(gainNode); o.start(t); o.stop(t + .32);
      synthAt += .25;
    }
  };
  step(); synthT = setInterval(step, 250);
}
function synthOff() { clearInterval(synthT); synthT = 0; }
function startSong() {
  if (!actx || !gainNode || !mBuf || mSrc) return;
  const s = actx.createBufferSource(), off = (mOff || 0) % mBuf.duration;
  s.buffer = mBuf; s.loop = true; s.connect(gainNode); s.start(0, off);
  mStart = actx.currentTime - off; mSrc = s;
}
function stopSong() {
  synthOff();
  if (viaEl && music) music.pause();
  if (!mSrc) return;
  mOff = songPos();
  try { mSrc.stop(); } catch (e) {} try { mSrc.disconnect(); } catch (e) {}
  mSrc = null;
}
const musicOn = () => viaEl ? !!music && !music.paused : !!mSrc || !!synthT;
/* Put a song in place: from memory, or the old <audio> element if it couldn't be loaded */
/* 0.1.89d test, dev account only for now: on iPhone and iPad the music plays through a plain audio player instead of the game's
   audio engine. iOS 26 can hold the engine's last bit of sound when it freezes the game as you leave, which screeches; a plain
   player is paused by iOS itself. Sound effects stay in the engine (they're too short to be playing at that moment) */
const plainMusic = () => false;   // 0.1.89e: off again (the plain player stopped the screech, but ignores the silent switch and the volume slider)
async function useSong(src) {
  if (plainMusic()) { stopSong(); viaEl = true; mBuf = null; mUrl = src; musicEl().src = src; for (const k of songLoads.keys()) songLoads.delete(k); return true; }
  try {
    const b = await loadSong(src); if (src !== songNow) return false;
    stopSong(); viaEl = false; mBuf = b; mOff = 0; mUrl = src;
  } catch (e) {
    if (src !== songNow) return false;
    stopSong(); viaEl = true; mBuf = null; mUrl = src; musicEl().src = src;
  }
  for (const k of songLoads.keys()) if (k !== src) songLoads.delete(k);   // keep only the song that's playing
  return true;
}
/* The storybook look has its own main song, Cozy Glade, and remembers its own pick, so the normal game's song is never changed */
const STORY_SONG = { id: 'cozyglade', name: 'Cozy Glade', src: 'music/cozy-glade.mp3' };
const songList = () => document.documentElement?.classList?.contains('ui3') ? [STORY_SONG, ...SONGS] : SONGS, songPick = () => songList() === SONGS ? S.set.song : S.set.stSong || STORY_SONG.id;
/* Combat plays the song of the place you're fighting (0.1.79); everything else plays the song picked in Settings */
const wantedSong = () => isCombat(S.act.skill) ? STAGES.find(s => s.id === action()?.stage)?.song || COMBAT_SONG : songList().find(x => x.id === songPick()) || songList()[0];
let songNow = null, mvol = 1, fadeTok = 0;   // mvol: 0..1 fade level on top of the music volume
function fadeMusic(to, ms) {
  const tok = ++fadeTok, from = mvol, t0 = Date.now();
  return new Promise(done => {
    const step = () => {
      if (tok !== fadeTok) return done(false);   // a newer fade took over
      const k = Math.min(1, (Date.now() - t0) / ms); mvol = from + (to - from) * k; setVol();
      if (k < 1) setTimeout(step, 30); else done(true);
    };
    step();
  });
}
/* Switch tracks with a soft fade out and fade in (instantly if nothing is playing) */
async function setSong() {
  const s = wantedSong(); if (s.src === songNow) return;
  songNow = s.src; if (!plainMusic()) loadSong(s.src).catch(() => {});   // start downloading while the old one fades
  const playing = musicOn();
  if (playing && !(await fadeMusic(0, 900))) return;
  if (songNow !== s.src) return;
  if (!(await useSong(s.src))) return;
  if (playing) { mvol = 0; setVol(true); playMusic(); fadeMusic(1, 1400); }
  else { fadeTok++; mvol = 1; setVol(true); playMusic(); }
}
setSong();
/* 0.1.88a: the music volume glides to its new level over a few hundredths of a second instead of jumping,
   which crackled while you moved the slider */
function setVol(now) {
  const v = (S.set.vol ?? .5) * mvol;
  if (music) music.volume = Math.min(1, v);
  if (!gainNode || quiet) return;
  try { const g = gainNode.gain, t = actx.currentTime; g.cancelScheduledValues(t); if (now) g.setValueAtTime(v, t); else g.setTargetAtTime(v, t, .03); }
  catch (e) { gainNode.gain.value = v; }
}
function playMusic() {
  if (!musicReady || !S.set.music || document.hidden) { stopSong(); return; }
  if (viaEl) { const p = musicEl().play(); if (p && p.catch) p.catch(() => {}); return; }
  if (synthTest()) { if (mSrc) { try { mSrc.stop(); } catch (e) {} mSrc = null; } synthOn(); return; }
  startSong();
}
/* 0.1.95b: after the browser has been in the background, the iPhone can leave the game's sound dead while still calling it
   "running", so nothing ever came back until the page was refreshed. So don't take its word for it:
   - coming back, check that the sound's own clock is really moving; if it isn't, it's rebuilt on the next tap
   - in Safari and other iPhone and iPad browsers (not the Home Screen app), even the clock can't be trusted, so the first tap
     after coming back always gets fresh sound, with the song carrying on from where it was */
let backStale = false, leftAt = 0;
const iosTab = () => { const u = navigator.userAgent; return (/iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches; };
function audioCheck() {
  const c = actx; if (!c || document.hidden || (!S.set.music && !S.set.sfx)) return;
  const t = c.currentTime;
  setTimeout(() => { if (c === actx && !document.hidden && !(c.state === 'running' && c.currentTime > t)) stuck = true; }, 400);
}
function audioBack() {
  if (leftAt && Date.now() - leftAt > 800 && actx && iosTab()) backStale = true;
  leftAt = 0; setTimeout(audioCheck, 1000); setTimeout(audioCheck, 4500);
}
/* Every tap: make sure audio is alive (this is the only moment phones allow starting it) */
function audioTap(e) {
  if (!S.set.music && !S.set.sfx) return;
  if (stuck || (backStale && e?.type === 'click')) rebuildAudio();   // only a real tap may start new sound (a scroll may not)
  const c = audioCtx();
  if (c && c.state !== 'running') {
    c.resume().catch(() => {});
    setTimeout(() => { if (c === actx && c.state !== 'running') stuck = true; }, 500);   // didn't come back: rebuild on the next tap
  }
  musicReady = true; playMusic(); sfxUnlock();
}
['click', 'touchend', 'keydown'].forEach(ev => document.addEventListener(ev, audioTap, true));
function audioOn() { audioTap(); if (!S.set.music) stopSong(); }
/* Turn the music down to silence in a blink (0.1.88a), so whatever the device does to the audio next can't be heard */
function quietNow() {
  quiet = true;
  try { if (gainNode && actx) { const g = gainNode.gain, t = actx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + .04); } } catch (e) {}
}
/* ...then stop it and put the audio to sleep a moment later, unless the game is back in front by then */
function pauseSoon() {
  const c = actx; clearTimeout(hideT);
  /* 0.1.90a: only if the game is really still hidden. The iPhone freezes the game before this runs, and on coming back it ran
     first, before the game knew it was in front again, switching the sound off just as you returned (it then needed a tap) */
  hideT = setTimeout(() => { if (!document.hidden) return; stopSong(); try { c && c === actx && c.state === 'running' && c.suspend(); } catch (e) {} }, 90);
}
function resumeMusic() {
  if (document.hidden) return;
  unduck();
  clearTimeout(hideT); audioSessionSet();
  /* coming back: the music fades in instead of starting at full volume, which also hides the click some phones make here */
  if (quiet) { quiet = false; try { if (gainNode && actx) { const g = gainNode.gain, t = actx.currentTime, v = (S.set.vol ?? .5) * mvol; g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.setTargetAtTime(v, t + .05, .15); } } catch (e) { setVol(true); } }
  if (actx && actx.state !== 'running') actx.resume().catch(() => {});
  playMusic(); wakeAudio();
}
/* 0.1.90a: coming back, the iPhone can still be holding the game's sound for a moment ("interrupted"): keep asking for it back
   every quarter of a second for a few seconds, instead of once */
let wakeT = 0;
function wakeAudio() {
  clearInterval(wakeT); let n = 0;
  wakeT = setInterval(() => {
    if (document.hidden || ++n > 16) { clearInterval(wakeT); return; }
    if (!actx) return;
    if (actx.state === 'running') { clearInterval(wakeT); playMusic(); return; }
    actx.resume().then(() => { if (actx && actx.state === 'running') playMusic(); }).catch(() => {});
  }, 250);
}
/* Leaving the game: the music goes quiet, then stops */
/* 0.1.90: the fix for the screech when leaving on iPhone and iPad. Swiping up to leave starts with a touch on the screen that the
   iPhone then takes over, so the game is told "touch cancelled" right away. Only about a second later is it told it's hidden, and
   then it's frozen almost at once, mid-sound, and that last bit of sound repeats: the screech. So at "touch cancelled" all the
   game's sound fades to silence in a blink; if the game isn't actually leaving (a swipe you didn't finish, a long press), the sound
   fades back in after a moment. Frozen in silence, there's nothing to repeat */
let duckT = 0, ducked = false;
function duck() {
  if (!master || !actx) return;
  try { const g = master.gain, t = actx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + .06); } catch (e) {}
  ducked = true; clearTimeout(duckT);
  duckT = setTimeout(() => { if (!document.hidden) unduck(); }, 1500);
}
function unduck() {
  clearTimeout(duckT); if (!ducked) return; ducked = false;
  if (!master || !actx) return;
  try { const g = master.gain, t = actx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(1, t + .3); } catch (e) {}
}
document.addEventListener('touchcancel', duck, { capture: true, passive: true });
function leaving() {
  quietNow(); pauseSoon();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { leftAt = Date.now(); leaving(); }
  else { clearTimeout(hideT); resumeMusic(); audioBack(); }
});
/* 0.1.88b: the iPhone only says the app is hidden after the swipe away has finished, so on phones and tablets
   the music also goes quiet as soon as the game loses focus, which happens as the swipe starts */
if (matchMedia('(pointer: coarse)').matches) addEventListener('blur', leaving);
addEventListener('pagehide', leaving);   // 0.1.89j: one more signal that the game is closing
addEventListener('pageshow', e => { resumeMusic(); if (e.persisted) { leftAt ||= 1; audioBack(); } });
addEventListener('focus', resumeMusic);

/* ---------- level-up celebration ---------- */
function celebrate(sk, from, to) {
  if (typeof gReading === 'function' && gReading()) { toast(`${SKILL[sk].name} level ${to}!`); return; }   // 0.1.105c: they're reading a first-steps note
  const s = SKILL[sk], u0 = unlocks(sk, from, to).map(x => x[1]), u = u0.length > 4 ? [...u0.slice(0, 3), `and ${u0.length - 3} more`] : u0;   // a new metal unlocks a dozen things at once
  const el = document.createElement('div'); el.className = 'lvlup';
  el.innerHTML = `<div class="rays"></div><div class="lvcard">${skillIcon(s)}<small>Level up!</small><b>${to}</b><span>${s.name}</span>${u.length ? `<em>Unlocked: ${u.join(', ').replace(/, and /, ' and ')}</em>` : ''}</div>`;
  popCard(el, 3000, 'levelup');
}
/* Wrap each menu label so narrow desktop columns can show icons only (label stays as the tooltip and accessible name) */
document.querySelectorAll('.tabs button').forEach(b => {
  const t = [...b.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
  if (t) { const sp = document.createElement('span'); sp.className = 'lbl'; sp.textContent = t.textContent.trim(); t.replaceWith(sp); b.title = sp.textContent; b.setAttribute('aria-label', sp.textContent); }
});
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', e => b.dataset.tab === 'now' ? (S.on && openSkill(S.act.skill)) : b.dataset.tab === 'more' ? (e.stopPropagation(), toggleMore(b)) : go(b.dataset.tab)));
/* ---------- More menu (☰): Rankings and Settings, in a small pop-up beside the button ---------- */
const MORE_ALL = [['home', 'Homestead'], ['shop', 'Shop'], ['events', 'Events'], ['journal', 'Journal'], ['wiki', 'Guide'], ['inbox', 'Inbox'], ['rankings', 'Rankings'], ['settings', 'Settings']];
const inMore = id => document.querySelector(`.tabs [data-tab=${id}]`)?.matches('.inmore, [hidden]');
function toggleMore(btn) {
  let m = $('moreMenu'); if (m && !m.hidden) { closeMore(); return; }
  if (!m) { m = document.createElement('div'); m.id = 'moreMenu'; m.className = 'moremenu'; m.setAttribute('role', 'menu'); document.body.append(m);
    m.addEventListener('click', e => { const t = e.target.closest('[data-more]'); if (t) { closeMore(); t.dataset.more === 'wiki' ? openWiki() : go(t.dataset.more); } }); }   // the Guide from the menu always starts at its front page
  m.innerHTML = MORE_ALL.filter(([id]) => inMore(id)).map(([id, name]) => { const tb = document.querySelector(`.tabs [data-tab=${id}]`), src = tb?.querySelector('svg');
    const tag = tb?.classList.contains('tablock') ? '<i class="mlock">🔒</i>' : tb?.matches('.up') && !tb.matches('.hnew') ? '<i class="mnew mbuild">BUILD</i>' : tb?.matches('.dot, .hnew, .badge') ? `<i class="mnew${tb.matches('.evbadge') ? id === 'shop' ? ' mbuild' : ' mgold' : ''}">${['inbox', 'journal', 'events'].includes(id) ? tb.dataset.count : id === 'shop' && tb.matches('.badge') ? 'DAILY' : 'NEW'}</i>` : '';
    return `<button role="menuitem" data-more="${id}"${view === id ? ' aria-current="page"' : ''}>${src ? src.outerHTML : ''}<span>${name}</span>${tag}</button>`; }).join('');
  m.hidden = false; btn.setAttribute('aria-expanded', 'true');
  /* place it next to the button: above a bottom bar, below a top bar, to the right of a side bar */
  const r = btn.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
  m.style.left = m.style.top = '';
  const nav = btn.closest('.tabs').getBoundingClientRect();
  if (nav.height > nav.width) { m.style.left = (nav.right + 8) + 'px'; m.style.top = Math.max(8, Math.min(innerHeight - mh - 8, r.bottom - mh)) + 'px'; }   // side bar: open to its right
  else if (r.top > innerHeight / 2) { m.style.top = (r.top - mh - 8) + 'px'; m.style.left = Math.min(innerWidth - mw - 8, Math.max(8, r.right - mw)) + 'px'; }
  else { m.style.top = (r.bottom + 8) + 'px'; m.style.left = Math.min(innerWidth - mw - 8, Math.max(8, r.left)) + 'px'; }
}
function closeMore() { const m = $('moreMenu'); if (m) m.hidden = true; document.querySelector('.tabs [data-tab=more]')?.setAttribute('aria-expanded', 'false'); }
document.addEventListener('click', e => {   // 0.1.61: pin an achievement to the top banner
  const b = e.target.closest('[data-achpin]'); if (!b) return;
  e.stopPropagation(); const id = b.dataset.achpin;
  if (S.achPin === id) { delete S.achPin; toast('Unpinned'); } else { S.achPin = id; toast(`Pinned to the bar at the top. ${deskBanner.matches ? 'Use the arrows' : 'Swipe it'} to switch`); }
  save(); rQTrack(); rQuests(); if (S.achPin) npGo(achTrack);
}, true);
document.addEventListener('click', e => { if (!e.target.closest('#moreMenu,[data-tab=more]')) closeMore(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMore(); });

/* ---------- Shop (coming soon) ---------- */
const SHOP_IC = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h16l1.5 5a3 3 0 0 1-5.25 2A3 3 0 0 1 12 12a3 3 0 0 1-4.25-1A3 3 0 0 1 2.5 9zM4.5 13.4a4.6 4.6 0 0 0 3.3-.6A4.7 4.7 0 0 0 12 14a4.7 4.7 0 0 0 4.2-1.2 4.6 4.6 0 0 0 3.3.6V20H14v-4h-4v4H4.5z"/></svg>';
/* ---------- Shop: supplies for coins (feathers have a daily limit) ---------- */
const shopEntry = id => SHOP.find(e => e.id === id);
function shopLeft(e) {   // how many more you can buy today (a tool: one, if you don't have it)
  if (e.tool) return S.inv[e.id] > 0 || !meetsReq(e.id) ? 0 : 1;
  if (!e.daily) return Infinity;
  const d = S.shopDay || {};
  return e.daily - (d.day === dayKey() ? d[e.id] || 0 : 0);
}
/* 0.1.59: supplies are cheaper in bulk: 10% off from 100, 20% off from 500 */
const bulkOff = (e, units) => e.tool ? 0 : units >= 500 ? .2 : units >= 100 ? .1 : 0;
const shopCost = (e, q) => Math.ceil(q * e.price * (1 - bulkOff(e, q * e.pack)));
function shopMax(e) {   // packs you can afford and are allowed
  let n = Math.max(0, Math.min(Math.floor(shopLeft(e) / e.pack), Math.floor(S.coins / (e.price * .8)) + 1)), lo = 0;   // never more than the coins could cover at the best discount
  if (shopCost(e, n) <= S.coins) return n;
  let hi = n; while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (shopCost(e, m) <= S.coins) lo = m; else hi = m - 1; }
  return lo;
}
function shopBuy(id, packs) {
  const e = shopEntry(id); if (!e) return;
  const n = Math.min(packs, shopMax(e));
  if (n < 1) { toast(e.tool && S.inv[id] > 0 ? `You already have a ${ITEMS[id].name}` : e.tool && !meetsReq(id) ? `${ITEMS[id].name} ${isMany(ITEMS[id].name) ? 'need' : 'needs'} ${SKILL[ITEMS[id].skill].name} level ${ITEMS[id].req}` : S.coins < e.price ? `Not enough coins for ${ITEMS[id].name}` : `That's all the ${plural(id, 2)} for today. More tomorrow!`); return; }
  if (!addItem(id, n * e.pack)) return;   // inventory full: nothing bought
  const paid = shopCost(e, n); S.coins -= paid;
  if (e.daily) { if ((S.shopDay || {}).day !== dayKey()) S.shopDay = { day: dayKey() }; S.shopDay[id] = (S.shopDay[id] || 0) + n * e.pack; }
  if (e.tool) { const it = ITEMS[id]; const sl = it.slot || 'mainHand', ld = S.load[it.skill]; if (!bySpot(it) && !(S.inv[ld?.[sl]] > 0) && !(sl === 'offHand' && shieldless(ld?.mainHand))) S.load[it.skill] = { ...ld, [sl]: id }; restart?.(); }   // a tool goes straight into your hand
  toast(`Bought ${fmt(n * e.pack)} ${plural(id, n * e.pack)} for ${fmt(paid)} coins${bulkOff(e, n * e.pack) ? ` (${bulkOff(e, n * e.pack) * 100}% off)` : ''}`);
  save(); rTop(); rShop(); if (view === 'bag') rBag(true);
}
let shopQuery = '';
/* Gathering gloves: 2x drops in one gathering skill, for Platinum only. One pair each, yours for good */
const GLOVES = Object.keys(ITEMS).filter(id => ITEMS[id].plat).sort((a, b) => SKILLS.indexOf(SKILL[ITEMS[a].skill]) - SKILLS.indexOf(SKILL[ITEMS[b].skill]));   // in the order of the Skills page
const gloveDoes = id => ITEMS[id].mods.hides ? '2 leather from every hide' : ITEMS[id].mods.ammo2 ? ammoWord() : ITEMS[id].mods.loot2 ? `${pct(ITEMS[id].mods.loot2)} chance of double loot` : ITEMS[id].skill === 'cooking' ? 'Cook 2 from every 1' : `2x ${SKILL[ITEMS[id].skill].name} drops`, gloveHead = l => l.every(id => GATHER_SKILLS.includes(ITEMS[id].skill)) ? 'Gathering gloves' : 'Skill gloves';
const gloveTiles = q => { const l = GLOVES.filter(id => SKILL[ITEMS[id].skill].actions && !ITEMS[id].later && (ITEMS[id].skill !== 'crafting' || hidOn())).filter(id => !q || ITEMS[id].name.toLowerCase().includes(q)); return l.length ? `<h3 class="shoph">${gloveHead(l)}</h3><div class="stiles">${l.map(id => { const it = ITEMS[id], own = S.inv[id] > 0;
  return `<button class="stile ptile" data-glove="${id}"><span class="sic">${itemIcon(id)}${own ? '<span class="bdg tl">Owned</span>' : ''}</span><b>${it.name}</b>${own ? `<small>${gloveDoes(id)}</small>` : `<small>${PLAT}${fmt(it.plat)}</small><em class="orc">Platinum only</em>`}<span class="btn ${own ? 'ghost' : skillOpen(it.skill) && afford(it.plat, true) ? 'gold' : 'broke'} sbtn">${own ? 'Owned' : 'Buy'}</span></button>`; }).join('')}</div>` : ''; };
function openGlove(id, done) {
  const it = ITEMS[id], sk = SKILL[it.skill], own = S.inv[id] > 0, open = skillOpen(it.skill), on = loadout(it.skill)[it.slot] === id;
  sheetShop = false; sheetId = null; monId = null; nodeId = null;
  $('sheetBody').innerHTML = `<div class="shead">${rIcon(id)}<div><b>${it.name}</b><small>For ${sk.name}</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <p class="sdesc">${it.mods.hides ? 'Wear them while tanning: every hide gives 2 leather instead of 1. That goes for wolf, bear and shadow leather too.' : it.mods.ammo2 ? `Wear them while fletching: arrow shafts, headless arrows and arrows${dexOn() ? ', and bolt shafts and bolts,' : ''} come out double, 30 instead of 15, from the same materials. Bows are still made one at a time.` : it.mods.loot2 ? 'Wear them while pickpocketing: 1 in 10 times, you get double what you stole. Rare jewelry still comes one at a time.' : it.skill === 'cooking' ? 'Wear them while cooking: every raw piece gives 2 cooked instead of 1. Burnt food stays single.' : `Wear them for 2x drops in ${sk.name}: ${it.skill === 'fishing' ? 'every catch gives two fish' : 'everything you gather comes out double'}.`} XP stays the same. They never wear out.</p>
    ${done ? `<p class="slotdone">✓ ${on ? 'Bought, and already on your hands' : 'Bought'}</p>` : own ? `<p class="slotdone">✓ You own these${on ? ' and you\'re wearing them' : ''}</p>` : ''}
    ${own ? (on ? '' : `<button class="btn gold sellq" data-equip="${id}">Equip</button>`) : open ? payBtns('data-glovebuy="' + id + '" data-how', it.plat, 'Buy', false) : `<button class="btn ghost sellq" disabled>Unlock ${sk.name} first</button>`}`;
  $('sheet').hidden = false;
}
document.addEventListener('click', e => {
  const o = e.target.closest('[data-glove]'); if (o) { openGlove(o.dataset.glove); return; }
  const b = e.target.closest('[data-glovebuy]'); if (!b) return;
  const id = b.dataset.glovebuy, it = ITEMS[id]; if (!it?.plat || S.inv[id] > 0 || !skillOpen(it.skill) || !pay(it.plat, 'plat')) return;
  addItem(id, 1, true); const ld = loadout(it.skill); if (!ld[it.slot]) ld[it.slot] = id;
  if (S.act.skill === it.skill) restart?.(); save(); rTop(); if (view === 'shop') rShop(); openGlove(id, true); sfx?.('hammer'); toast(`${it.name}: ${gloveDoes(id)}`);
});
const shopListHTML = (list, tile) => `${gloveTiles(shopQuery.trim().toLowerCase())}<h3 class="shoph">Supplies</h3>${list.some(e => !e.tool) ? `<div class="stiles">${list.filter(e => !e.tool).map(tile).join('')}</div>` : `<p class="empty">Nothing in the Shop matches "${shopQuery.replace(/</g, '&lt;')}".</p>`}${list.some(e => e.tool) ? `<h3 class="shoph">Tools</h3><div class="stiles">${list.filter(e => e.tool).map(tile).join('')}</div>` : ''}`;
function rShop(listOnly) {
  const tile = e => { const own = S.inv[e.id] || 0;
    return `<button class="stile" data-shopitem="${e.id}"><span class="sic">${e.img ? `<img class="iimg" src="${e.img}" alt="" draggable="false">` : itemIcon(e.id)}${handTag(e.id)}${own ? `<span class="icn">${short(own)}</span>` : ''}</span>
      <b>${ITEMS[e.id].name}</b><small>${COIN}${fmt(e.price)}${e.pack > 1 ? ` · pack of ${e.pack}` : ''}</small>
      ${e.daily ? `<em>${fmt(Math.max(0, shopLeft(e)))} left today</em>` : ''}${e.tool && S.inv[e.id] > 0 ? '<span class="btn ghost sbtn">Owned</span>' : e.tool && !meetsReq(e.id) ? `<span class="btn ghost sbtn">${SKILL[ITEMS[e.id].skill].name} Lv ${ITEMS[e.id].req}</span>` : `<span class="btn ${S.coins >= e.price ? 'gold' : 'broke'} sbtn">Buy</span>`}</button>`; };
  const q = shopQuery.trim().toLowerCase(), list = SHOP.filter(e => !q || ITEMS[e.id].name.toLowerCase().includes(q));
  if ((listOnly || document.activeElement?.id === 'shopSearch') && $('shopList')) { $('shopList').innerHTML = shopListHTML(list, tile); matchTiles(); return; }   // typing: leave the search box alone
  $('p-shop').innerHTML = `${dailyCard()}${typeof discordCard === 'function' ? discordCard() : ''}${typeof inviteCard === 'function' ? inviteCard() : ''}
    <input type="search" id="shopSearch" placeholder="Search the Shop" value="${shopQuery.replace(/"/g, '&quot;')}" aria-label="Search the Shop">
    <h3 class="shoph">Upgrades</h3>
    <div class="stiles"><button class="stile ptile" data-slots="1" aria-label="Inventory space: +${SLOT_UP.add} spaces for ${slotPrice()} Platinum. You're using ${bagUsedN()} of ${bagCap()}"><span class="sic">${BAG_IMG}<span class="bdg tl${bagUsedN() >= bagCap() ? ' full' : bagUsedN() >= bagCap() * .85 ? ' near' : ''}">${bagUsedN()}/${bagCap()}</span><span class="bdg br">+${SLOT_UP.add}</span></span><b>Inventory space</b><small>${PLAT}${fmt(slotPrice())}</small><em class="orc">or ${COIN}${coinsFor(slotPrice())}</em><span class="btn ${afford(slotPrice()) ? 'gold' : 'broke'} sbtn">Upgrade</span></button>${typeof tqCap === 'function' ? `<button class="stile ptile" data-tqshop="1" aria-label="Task queue: ${tqCap()} of ${TQ_MAX} slots"><span class="sic"><img class="iimg" src="art/story/ic-queue.webp" alt="" draggable="false"><span class="bdg tl">${tqCap()}/${TQ_MAX}</span>${tqCap() < TQ_MAX ? '<span class="bdg br">+1</span>' : ''}</span><b>Task queue</b><small>${tqCap() >= TQ_MAX ? 'Fully upgraded' : `${PLAT}${fmt(tqPrice())}</small><em class="orc">Platinum only</em>`}${tqCap() >= TQ_MAX ? '</small>' : ''}${tqCap() >= TQ_MAX ? '<span class="btn ghost sbtn">Maxed</span>' : `<span class="btn ${afford(tqPrice(), true) ? 'gold' : 'broke'} sbtn">${tqCap() ? 'Upgrade' : 'Buy'}</span>`}</button>` : ''}${typeof newUpTiles === 'function' ? newUpTiles(0) : ''}${typeof builders === 'function' ? `<button class="stile ptile" data-hire="1" aria-label="Hire a builder for ${BUILDER_PLAT} Platinum"><span class="sic"><img class="iimg" src="art/story/ic-builder.webp" alt="" draggable="false"><span class="bdg tl">${builders()}/${BUILDERS_MAX}</span></span><b>Hire a builder</b><small>${builders() >= BUILDERS_MAX ? 'Hired' : `${PLAT}${fmt(BUILDER_PLAT)}</small><em class="orc">or ${COIN}${coinsFor(BUILDER_PLAT)}</em>`}${builders() >= BUILDERS_MAX ? '</small>' : ''}${builders() >= BUILDERS_MAX ? '<span class="btn ghost sbtn">Hired</span>' : `<span class="btn ${afford(BUILDER_PLAT) ? 'gold' : 'broke'} sbtn">Hire</span>`}</button>` : ''}${typeof newUpTiles === 'function' ? newUpTiles(1) : ''}</div>
    <div id="shopList">${shopListHTML(list, tile)}</div>
`;
  requestAnimationFrame(matchTiles);
}
/* Platinum upgrade: more Inventory space, +25 for 50 Platinum, as many times as you like */
/* 0.1.82: upgrades cost more each time: Inventory space 50, 250, 500, 750, 1,000 Platinum and on up by 250 (or 1,000 coins per Platinum) */
const SLOT_UP = { add: 25 };
const slotsBought = () => Math.max(0, Math.round((bagCap() - BAG_CAP) / SLOT_UP.add));
const slotPrice = (n = slotsBought()) => n < 1 ? 50 : 250 * n;
const bagUsedN = () => bagUsed();
const BAG_IMG = '<img class="bagic bagimg" src="art/story/ic-backpack.webp" alt="" draggable="false">';   // painted backpack (0.1.55p)
const BAG_IC = '<svg class="bagic" viewBox="0 0 24 24" fill="currentColor"><path d="M8 7V6a4 4 0 0 1 8 0v1h3l1 14H4L5 7zm2 0h4V6a2 2 0 0 0-4 0z"/></svg>';
/* The upgrade tile sits in its own row: make it as tall as the Supplies tiles so the Shop looks even */
function matchTiles() { const all = [...document.querySelectorAll('#p-shop .stile')]; all.forEach(t => t.style.minHeight = ''); const h = Math.max(0, ...all.map(x => x.offsetHeight)); if (h) all.forEach(t => t.style.minHeight = h + 'px'); }
addEventListener('resize', () => { if (view === 'shop') matchTiles(); });
/* 0.1.60: Platinum items can also be bought with coins: 1 Platinum = 1,000 coins (one-way: coins never buy Platinum itself) */
const PLAT_COINS = 1000;
const coinsFor = plat => { const c = plat * PLAT_COINS; return c >= 1e6 ? +(c / 1e6).toFixed(3) + 'M' : fmt(c); };   // 0.1.102d: a price is shown exactly: 1.25M, not 1.3M
const canPay = (plat, how) => how === 'coins' ? S.coins >= plat * PLAT_COINS : (S.plat || 0) >= plat;
function pay(plat, how) { if (!canPay(plat, how)) return false; if (how === 'coins') { S.coins -= plat * PLAT_COINS; S.stats.platCoins = (S.stats.platCoins || 0) + plat * PLAT_COINS; } else S.plat -= plat; return true; }
/* 0.1.88: can you pay for it at all (Platinum, or coins where allowed)? Shop tiles grey their button out when you can't */
const afford = (plat, platOnly) => canPay(plat, 'plat') || (!platOnly && canPay(plat, 'coins'));
/* Two buttons: Platinum, and coins underneath */
const payBtns = (attr, plat, verb = 'Buy', coinsOk = true) => `<div class="paybtns">
  <button class="btn gold sellq" ${attr}="plat"${canPay(plat, 'plat') ? '' : ' disabled'}>${canPay(plat, 'plat') ? `${verb} for ${PLAT}${fmt(plat)}` : `Need ${PLAT}${fmt(plat)} Platinum (you have ${fmt(S.plat || 0)})`}</button>
  ${coinsOk ? `<button class="btn ghost sellq paycoins" ${attr}="coins"${canPay(plat, 'coins') ? '' : ' disabled'}>${canPay(plat, 'coins') ? `or ${verb.toLowerCase()} for ${COIN}${coinsFor(plat)}` : `or ${COIN}${coinsFor(plat)} coins (you have ${fmt(S.coins)})`}</button>` : '<p class="note platonly">Platinum only</p>'}</div>`;
function openSlots() { sheetShop = false; sheetId = null; monId = null; nodeId = null; rSlots(); $('sheet').hidden = false; }
function rSlots(done) {
  const cap = bagCap();
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic">${BAG_IMG}</span><div><b>Inventory space</b><small>Upgrade</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <p class="sdesc">Each different item takes one space in your Inventory. Buy more room so new finds are never left behind. You can buy this as many times as you like; each time costs a little more than the last.</p>
    <div class="slotnow"><span><small>Now</small><b>${fmt(cap)}</b></span><i>→</i><span class="up"><small>After</small><b>${fmt(cap + SLOT_UP.add)}</b></span></div>
    ${done ? `<p class="slotdone">✓ Inventory space is now ${fmt(cap)}</p>` : ''}
    ${payBtns('data-slotbuy', slotPrice(), 'Upgrade')}`;
}
function buySlots(how) {
  if (!pay(slotPrice(), how)) return;
  S.bagCap = bagCap() + SLOT_UP.add; S.stats.slotsBought = (S.stats.slotsBought || 0) + 1;
  save(); rTop?.(); if (view === 'shop') rShop(); if (view === 'bag') rBag?.(); rSlots(true); sfx?.('hammer');
}
document.addEventListener('click', e => { if (e.target.closest('[data-slots]')) openSlots(); else { const b = e.target.closest('[data-slotbuy]'); if (b) buySlots(b.dataset.slotbuy); } });
let searchT = 0;   // searches run once you pause typing, so each letter doesn't redraw everything
$('main').addEventListener('input', e => { if (e.target.id === 'shopSearch') { shopQuery = e.target.value; clearTimeout(searchT); searchT = setTimeout(() => rShop(true), 160); } });
$('p-shop').addEventListener('click', e => { const t = e.target.closest('[data-shopitem]'); if (t) openShopSheet(t.dataset.shopitem); });
/* The item pop-up from the Shop: what it is and what it's for, with buying and selling (no lock here) */
let sheetShop = false, buyQ = 1;
function openShopSheet(id) { openSheet(id); sheetShop = true; buyQ = 1; shopMode = 'buy'; rSheet(); }
const buyNow = () => { const e = shopEntry(sheetId); return Math.max(1, Math.min(buyQ, Math.max(1, shopMax(e)))); };
function buyBoxHTML(id) {
  const e = shopEntry(id), max = shopMax(e), q = buyNow();
  return `<div class="buybox"><div class="qrow2"><button class="qb" data-bq="-1" aria-label="Less">−</button><input id="bqty" type="number" inputmode="numeric" min="1" max="${Math.max(1, max)}" value="${q}" aria-label="Amount to buy"><button class="qb" data-bq="1" aria-label="More">+</button>
      <button class="qs" data-bqs="10">+10</button><button class="qs" data-bqs="max">Max</button></div>
    ${!e.tool ? `<span class="slimit">Bulk deal: 10% off 100 or more, 20% off 500 or more</span>` : ''}
    ${max > 1 ? `<input type="range" id="bqtyR" min="1" max="${max}" value="${q}" aria-label="Amount to buy">` : ''}
    ${e.daily ? `<span class="slimit">${e.pack > 1 ? `Packs of ${e.pack} · ` : ''}${fmt(Math.max(0, shopLeft(e)))} / ${fmt(e.daily)} left today · resets at midnight</span>` : ''}
    <button class="btn gold sellq" id="buyQ" data-shopbuyq="${id}"${max < 1 ? ' disabled' : ''}>${max < 1 ? (e.tool && S.inv[id] > 0 ? 'You have one' : e.tool && !meetsReq(id) ? `Needs ${SKILL[ITEMS[id].skill].name} Lv ${ITEMS[id].req}` : S.coins < e.price ? 'Not enough coins' : 'Sold out for today') : buyLabel(e, q)}</button></div>`;
}
let shopMode = 'buy';   // the Shop pop-up shows Buy or Sell
const shopSwitch = own => `<div class="bstabs" role="tablist"><button role="tab" data-smode="buy" aria-selected="${shopMode === 'buy'}">Buy</button><button role="tab" data-smode="sell" aria-selected="${shopMode === 'sell'}"${own ? '' : ' disabled'}>Sell${own ? '' : ' (none)'}</button></div>`;
const buyLabel = (e, q) => `Buy ${fmt(q * e.pack)}${e.pack > 1 ? ` (${fmt(q)} pack${q > 1 ? 's' : ''})` : ''} for ${COIN}${fmt(shopCost(e, q))}${bulkOff(e, q * e.pack) ? ` <span class="bulkoff">${bulkOff(e, q * e.pack) * 100}% off</span>` : ''}`;
function setBuyQ(n, from) {
  const e = shopEntry(sheetId); buyQ = Math.max(1, Math.min(Math.max(1, shopMax(e)), n || 1));
  if ($('bqty') && from !== 'bqty') $('bqty').value = buyQ;
  if ($('bqtyR') && from !== 'bqtyR') $('bqtyR').value = buyQ;
  if ($('buyQ') && shopMax(e) > 0) $('buyQ').innerHTML = buyLabel(e, buyQ);
}
$('sheet').addEventListener('click', e => {
  if (!sheetShop) return;
  const d = e.target.closest('[data-bq],[data-bqs],[data-shopbuyq],[data-smode]')?.dataset; if (!d) return;
  if (d.smode) { shopMode = d.smode; rSheet(); return; }
  if (d.bq) setBuyQ(buyNow() + +d.bq);
  if (d.bqs) setBuyQ(d.bqs === 'max' ? shopMax(shopEntry(sheetId)) : buyNow() + 10);
  if (d.shopbuyq) { shopBuy(d.shopbuyq, buyNow()); buyQ = 1; rSheet(); }
});
$('sheet').addEventListener('input', e => { if (e.target.id === 'bqty' || e.target.id === 'bqtyR') setBuyQ(+e.target.value, e.target.id); });

/* ---------- Coins and Platinum: tap them for how to earn them and what they're for ---------- */
function openMoney() {
  const row = (ic, t) => `<li><span class="mic">${ic}</span><span>${t}</span></li>`;
  $('sheetBody').innerHTML = `<div class="shead">${WEALTH}<div><b>Wealth</b><small>How to earn and spend it</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <div class="money">
      <section><h3>${COIN}Coins <b>${fmt(S.coins)}</b></h3>
        <p class="mh">How to earn</p><ul>${row('🎒', 'Sell items from your Inventory')}${row('📜', 'Finish story quests and daily quests')}${row('🎁', 'Collect your daily reward in the Shop')}${row('🪙', `Pickpocketing${skillOpen('pickpocketing') ? '' : ', once the story opens it'}`)}${row('👑', `Defeat the Ebony King${castleOpen() ? '' : ', once the story opens his castle'}`)}</ul>
        <p class="mh">What they're for</p><ul>${row('🪓', 'Tools, bait, feathers and whetstones in the Shop')}${row('🏠', 'Your Homestead: building, upgrades and upkeep')}${row(SHOP_IC, `Most Shop upgrades, at ${fmt(PLAT_COINS)} coins for each Platinum`)}</ul>
        <button class="btn ghost" data-money-go="bag">Open Inventory to sell</button></section>
      <section class="pt"><h3>${PLAT}Platinum <b>${fmt(S.plat || 0)}</b></h3>
        <p class="mh">How to earn</p><ul>${row('🏆', 'Achievements: 1 Platinum for every 5 achievement points')}${row('📖', `Finishing a quest story: ${PLAT_STORY} Platinum`)}${row('📅', `Daily quests: ${DQ_DAY_PLAT} for each full day, and up to ${Object.values(DQ_CARD).reduce((t, x) => t + x, 0)} more a week`)}${row('🎁', `Daily reward: on days ${DAILY.map((d, i) => d.plat ? i + 1 : 0).filter(Boolean).join(', ').replace(/, (\d+)$/, ' and $1')}`)}${row('🏠', 'Homestead: when a building gets its new look')}${row('🥇', `Rankings: the top 3 win ${PRIZES.week[2]}–${PRIZES.week[0]} each week and ${PRIZES.month[2]}–${PRIZES.month[0]} each month`)}${row('✨', 'Lucky finds: a rare chance every time you gather, make or defeat something')}</ul>
        <p class="mh">What it's for</p><ul>${row('🎒', 'More Inventory space')}${row('📋', 'More Task queue slots')}${row('🔨', 'A second builder for your Homestead')}${row('🤖', 'AFK Assistant, Auto-Restock and Auto-Equip')}${row(itemIcon('feather'), 'Twice the Feathers from Chickens')}</ul>
        <button class="btn ghost" data-money-go="shop">See upgrades in the Shop</button></section>
    </div>`;
  $('sheet').hidden = false;
}
$('moneyChip').addEventListener('click', openMoney);
/* Total Level: what it is, your best skills, and how it ranks you */
function openLevels() {
  const live = SKILLS.filter(sk => !sk.soon), xp = SKILLS.reduce((t, sk) => t + (S.skills[sk.id]?.xp || 0), 0);
  const top = live.filter(sk => S.skills[sk.id]?.xp > 0).sort((a, b) => S.skills[b.id].xp - S.skills[a.id].xp).slice(0, 3);   // only skills you've trained
  const max = SKILLS.length * MAX_LVL, medal = ['🥇', '🥈', '🥉'];
  $('sheetBody').innerHTML = `<div class="shead">${TROPHY}<div><b>Total Level</b><small>All your skills added together</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <div class="tlv">
      <div class="tlvnums"><div><small>Level</small><b>${fmt(totalLvl())}</b><span>of ${fmt(max)}</span></div><div><small>Total XP</small><b>${fmt(xp)}</b><span>in every skill</span></div><button class="tlvrank" data-tlv-rank="1" aria-label="Your rank. Open Rankings"><small>Rank</small><b id="tlvRank">${myRank().v}</b><span id="tlvRankSub">${myRank().sub}</span></button></div>
      <h3>Your top skills</h3>
      ${top.length ? '' : '<p class="note" style="text-align:left;margin:0">Train a skill to see it here.</p>'}<div class="list">${top.map((sk, i) => `<button class="card tlvsk" data-tlv-skill="${sk.id}">${skillIcon(sk)}<div><b>${medal[i]} ${sk.name}</b><small>${fmt(S.skills[sk.id]?.xp || 0)} XP</small></div><span class="lvb">Lv ${lvl(sk.id).L}</span></button>`).join('')}</div>
      <h3>How it works</h3>
      <ul class="tlvhow"><li>Every skill's level is added up, so training anything raises it</li><li>Each skill goes up to level ${MAX_LVL}. Skills still on the way count as level 1 until they arrive</li><li>It's the main way adventurers are compared on the Rankings</li></ul>
    </div>`;
  $('sheet').hidden = false;
  /* Fetch the live board if it's missing or old, then fill in your real place */
  if (typeof loadBoard === 'function' && myRank().load) loadBoard(BOARDS()[0]).then(() => { const r = myRank(); if ($('tlvRank')) { $('tlvRank').textContent = r.v; $('tlvRankSub').textContent = r.sub; } });
}
/* Your place on the Total level board, worked out from the live Rankings (the top 50 players) */
function myRank() {
  if (typeof CLOUD === 'undefined' || CLOUD.state === 'off' || CLOUD.state === 'blocked') return { v: '#1', sub: 'See Rankings ›' };   // no accounts here: just you
  if (!CLOUD.user || !CLOUD.name) return { v: '—', sub: 'Sign in to rank ›' };
  const c = rankCache.total, stale = !c || Date.now() - c.t > 60e3;
  if (!c) return { v: '…', sub: 'See Rankings ›', load: true };
  if (c.err) return { v: '?', sub: 'Couldn\'t load ›', load: true };
  const tx = LIVE_SKILLS().reduce((a, sk) => a + (S.skills[sk.id]?.xp || 0), 0), mine = totalLvl() * 1e9 + Math.min(tx, 999999999);
  const others = c.rows.filter(d => d.id !== CLOUD.user.uid), ahead = others.filter(d => (d.score || 0) > mine).length;
  const full = c.rows.length >= 50 && ahead >= others.length;
  return { v: full ? '50+' : `#${ahead + 1}`, sub: `of ${fmt(Math.max(c.rows.length, ahead + 1))} · See Rankings ›`, load: stale };
}
$('lvlChip').setAttribute('role', 'button'); $('lvlChip').tabIndex = 0;
$('lvlChip').addEventListener('click', openLevels);
$('lvlChip').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLevels(); } });
document.addEventListener('click', e => {
  const r = e.target.closest('[data-tlv-rank]'), k = e.target.closest('[data-tlv-skill]');
  if (r) { closeSheet(); rankBy = 'total'; go('rankings'); }
  else if (k) { closeSheet(); go('skills'); openSkill(k.dataset.tlvSkill); }
});
$('moneyChip').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMoney(); } });
document.addEventListener('click', e => {
  if (e.target.closest('#bagView')) { S.set.bagList = !S.set.bagList; save(); rBag(); return; }
  if (e.target.closest('[data-money]')) { openMoney(); return; }
  const g = e.target.closest('[data-money-go]'); if (!g) return;
  closeSheet(); if (g.dataset.moneyGo === 'ach') { jTab = 'ach'; go('journal'); } else go(g.dataset.moneyGo === 'shop' ? 'shop' : 'bag');
});
nowTabKey = ''; rNowTab();   // labels are wrapped now, so fill the training tab in
$('now').addEventListener('click', e => { if (e.target.closest('#nowPause,#nowQueue,#nowCalc')) return; S.set[bigKey()] = !isBig(); setCompact(); save(); requestAnimationFrame(fitView); });
$('now').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === $('now')) { e.preventDefault(); $('now').click(); } });
/* Pause or resume whatever the character is doing */
$('qTrack').addEventListener('click', () => $('now').click());   // tapping the quest page expands or shrinks the banner too
$('nowPager').addEventListener('scroll', () => { npDots(); if (npPage() === 1) $('npDots').children[1].classList.remove('ping'); }, { passive: true });
$('npDots').addEventListener('click', e => { const b = e.target.closest('[data-pg]'); if (b) $('nowPager').scrollTo({ left: +b.dataset.pg * $('nowPager').clientWidth, behavior: 'smooth' }); });
$('nowPause').addEventListener('click', e => {
  e.stopPropagation();   // a pause tap doesn't also resize the banner
  const sk = S.act.skill, a = action();
  if (!S.on) { if (tooHurt(sk)) return; if (a.inputs && canMake(a) < 1) { if (assistFallback(false, `Not enough materials for ${a.name}.`)) { save(); return; } toast(`Not enough materials for ${a.name}`); return; } }
  S.on = !S.on; restart(); rScene(); rAll(); save();
});
/* Full-screen scene: hides the side panel, keeps menu, title and banner */
function setFull(on) {
  S.set.full = !!on; on = !!on && !phonePortrait.matches && !!S.set.landSide;   // !!: a player who never chose (undefined) must get "off", not a toggle   // the choice is kept, but only applies in the side-by-side landscape layout
  document.body.toggleAttribute('data-full', on); requestAnimationFrame(fitView);
  $('fullBtn').setAttribute('aria-pressed', on); $('fullBtn').setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen scene');
  save();
}
$('fullBtn').addEventListener('click', () => setFull(!S.set.full));
/* Landscape layout: "scene on top" (default, like portrait: the list is under the scene) or side by side (Settings > Display) */
const mouseDesk = matchMedia('(min-width:1024px) and (hover:hover) and (pointer:fine)');   // a computer, not a tablet
function applyStack() {
  if (!S.set.side149c) { S.set.landSide = false; S.set.side149c = true; }   // 0.1.49c: clear the side-by-side that 0.1.49 switched on (runs after a cloud save loads too)
  document.body.toggleAttribute('data-stack', !phonePortrait.matches && (!S.set.landSide || mouseDesk.matches));   // computers always get the scene with the list below
  setFull(S.set.full); rTabSel(); requestAnimationFrame(fitView);
}
phonePortrait.addEventListener('change', applyStack); mouseDesk.addEventListener('change', applyStack);   // rotating the phone switches layouts
applyStack();

/* ---------- Scene on top (portrait, and landscape by default): the list lives under the scene ----------
   Tapping the list's tabs (Trees / Logging gear, Rocks / Mining gear...) scrolls down to it, and after
   5 seconds without a tap the screen glides back up to your character (Settings > Display > Back to the scene). */
const stackBox = () => phonePortrait.matches || document.body.hasAttribute('data-stack') ? $('scroller') : null;
function scrollToList() {
  const box = stackBox(), seg = $('p-trees')?.querySelector('.seg'); if (!box || !seg || !stageView()) return;
  const y = box.scrollTop + seg.getBoundingClientRect().top - box.getBoundingClientRect().top - 8;
  if (Math.abs(y - box.scrollTop) > 4) { autoScrolling = Date.now(); box.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); }
  lastTouch = Date.now();
}
let lastTouch = Date.now(), autoScrolling = 0;
['pointerdown', 'touchstart', 'wheel', 'keydown', 'mousemove'].forEach(ev => addEventListener(ev, () => lastTouch = Date.now(), { passive: true, capture: true }));
/* With a mouse (computers) the screen never glides back by itself: you may be reading the list without touching anything */
const mouseFirst = matchMedia('(hover: hover) and (pointer: fine)');
/* Computers: Page Down, arrows, Space, Home and End scroll the list (it sits in its own scrolling box) */
addEventListener('keydown', e => {
  const box = $('scroller'); if (!box || box.scrollHeight <= box.clientHeight || e.target.closest?.('input,select,textarea,[contenteditable]') || !$('sheet').hidden) return;
  const page = box.clientHeight * .85, by = { PageDown: page, PageUp: -page, ArrowDown: 60, ArrowUp: -60, ' ': e.shiftKey ? -page : page }[e.key];
  if (e.key === 'Home' || e.key === 'End') { box.scrollTo({ top: e.key === 'Home' ? 0 : box.scrollHeight, behavior: 'smooth' }); e.preventDefault(); return; }
  if (by && !e.target.closest?.('button')) { box.scrollBy({ top: by, behavior: 'smooth' }); e.preventDefault(); }
});
$('scroller').addEventListener('scroll', () => { if (Date.now() - autoScrolling > 900) lastTouch = Date.now(); }, { passive: true });   // your own scrolling counts as activity
setInterval(() => {
  const box = stackBox();
  if (!box || S.set.autoBack === false || mouseFirst.matches || !stageView() || document.hidden || box.scrollTop < 30) return;
  if (!$('sheet').hidden || !$('modal').hidden || document.querySelector('.modal:not([hidden]),#moreMenu:not([hidden])')) { lastTouch = Date.now(); return; }   // a pop-up is open: wait
  if (Date.now() - lastTouch < 5000) return;
  autoScrolling = Date.now(); box.scrollTo({ top: 0, behavior: 'smooth' });
}, 500);

$('ok').addEventListener('click', () => { $('modal').hidden = true; rep = null; awAll = false; $('away').scrollTop = 0; save(); });

$('foodBtn').addEventListener('click', openFood);

/* Folded sections (quest lines, achievement categories, Bag categories) are remembered */
document.addEventListener('toggle', e => {
  const f = e.target.dataset?.fold; if (!f) return;
  const [k, id] = f.split(':'), key = { q: 'qClosed', qd: 'qdClosed', a: 'aClosed', b: 'bagClosed' }[k];
  S[key] = { ...S[key], [id]: !e.target.open }; save();
}, true);
setInterval(() => checkQuest(), 3000);   // catch quests finished anywhere

/* Category rows that scroll sideways fade at the edge that has more, so it's clear you can swipe */
function catsFade(el) { if (!el) return; const more = el.scrollWidth - el.clientWidth; el.classList.toggle('more-r', el.scrollLeft < more - 4); el.classList.toggle('more-l', el.scrollLeft > 4); }
document.addEventListener('scroll', e => { if (e.target.classList?.contains('cats')) catsFade(e.target); }, true);
new MutationObserver(() => document.querySelectorAll('.cats').forEach(catsFade)).observe(document.body, { childList: true, subtree: true });
/* Rankings and Settings get their own buttons wherever there's room (the side menu on taller screens and the top menu on big screens);
   the More (☰) menu holds them only on the bottom bar and on short side menus */
const roomyTabs = matchMedia('(orientation:landscape) and (min-width:700px) and (max-width:1023px) and (min-height:640px), (min-width:1024px) and (min-height:600px)');
/* Narrow phones held upright: Homestead and the Shop move into More too, leaving room for the main four */
const slimTabs = matchMedia('(orientation:portrait) and (max-width:419px)'), upright = matchMedia('(orientation:portrait)');
function fitTabs() {
  const roomy = roomyTabs.matches;
  ['events', 'journal', 'wiki', 'inbox', 'rankings', 'settings'].forEach(id => document.querySelector(`.tabs [data-tab=${id}]`).hidden = !roomy);
  ['home', 'shop'].forEach(id => document.querySelector(`.tabs [data-tab=${id}]`).classList.toggle('inmore', !roomy && (slimTabs.matches || id === 'home' && isUi3() && upright.matches)));   // storybook: the Homestead is in More on every upright screen, so the menu has room
  moreDot();
  const more = document.querySelector('.tabs [data-tab=more]'); more.hidden = roomy;
  if (roomy) { closeMore(); tuckTabs(more); }
  rTabSel();
}
/* 0.1.108: when the buttons don't all fit on one row (or one column), the ones used least go under More, two or more at a time */
function tuckTabs(more) {
  const bar = document.querySelector('.tabs'), cs = getComputedStyle(bar), col = cs.flexDirection === 'column', px = x => parseFloat(x) || 0, all = [...bar.children], size = b => { const m = getComputedStyle(b); return col ? b.offsetHeight + px(m.marginTop) + px(m.marginBottom) : b.offsetWidth; };
  const room = col ? bar.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom) : bar.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight), gap = px(col ? cs.rowGap : cs.columnGap);
  const fits = () => { const on = all.filter(b => !b.hidden); return on.reduce((n, b) => n + (b.dataset.tab === 'now' && !col ? Math.max(170, size(b)) : size(b)) + gap, -gap) <= room; };   // the first button always has room for the longest skill name
  if (room <= 0 || fits()) return;
  more.hidden = false; const go = ['settings', 'rankings', 'wiki', 'inbox', 'events', 'journal'];
  for (let i = 0; i < go.length && (i < 2 || !fits()); i++) document.querySelector(`.tabs [data-tab=${go[i]}]`).hidden = true;
}
/* More shows NEW when something tucked inside it is new */
function moreDot() {
  const tab = id => document.querySelector(`.tabs [data-tab=${id}]`), num = id => { const t = tab(id); return t.matches('.badge[hidden]') ? parseInt(t.dataset.count) || 0 : 0; };
  const n = ['home', 'shop'].some(id => { const t = tab(id); return t.classList.contains('inmore') && t.matches('.dot, .hnew'); });
  const day = tab('shop').matches('.inmore.badge'), news = num('inbox') + num('journal'), sum = news && news + (day ? 1 : 0), ev = !sum && !day && tab('events').matches('.badge[hidden]'), mail = sum > 9 ? '9+' : sum ? String(sum) : day ? 'Daily' : ev ? 'Event' : '', gold = !sum && (day || ev);   // unread messages, rewards to claim and the daily reward, as one number; else the daily reward on its own, or an event that's waiting
  const m = document.querySelector('.tabs [data-tab=more]'), dot = n && !mail; if (m.classList.contains('dot') !== dot) m.classList.toggle('dot', dot);
  if (mail && m.dataset.count !== mail) m.dataset.count = mail; if (m.classList.contains('badge') !== !!mail) m.classList.toggle('badge', !!mail); if (m.classList.contains('evbadge') !== !!gold) m.classList.toggle('evbadge', !!gold); if (m.classList.contains('daybadge') !== (!sum && day)) m.classList.toggle('daybadge', !sum && day);
  /* 0.1.61: when the only news is a free builder with an upgrade you can afford, the badge says BUILD */
  const h = document.querySelector('.tabs [data-tab=home]'), s = document.querySelector('.tabs [data-tab=shop]');
  const build = dot && h.classList.contains('inmore') && h.matches('.up') && !h.matches('.hnew') && !(s.classList.contains('inmore') && s.matches('.dot'));
  if (m.classList.contains('build') !== build) m.classList.toggle('build', build);
}
new MutationObserver(moreDot).observe(document.querySelector('.tabs'), { subtree: true, attributeFilter: ['class', 'hidden', 'data-count'] });
roomyTabs.addEventListener('change', fitTabs); slimTabs.addEventListener('change', fitTabs); upright.addEventListener('change', fitTabs); fitTabs();
if (navigator.userAgent !== 'server') { let w = ''; new ResizeObserver(([e]) => { const n = Math.round(e.contentRect.width) + 'x' + Math.round(e.contentRect.height); if (n !== w && roomyTabs.matches) { w = n; requestAnimationFrame(fitTabs); } }).observe(document.querySelector('.tabs')); document.fonts?.ready.then(fitTabs); }
addEventListener('resize', () => document.querySelectorAll('.cats').forEach(catsFade));

/* No zooming: Safari ignores the page's "no zoom" setting, so pinches are stopped here too (double-tap zoom is off in styles.css) */
['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });

/* Live counts: when what you own (or your coins) changes, by any route, the Inventory, the Shop and
   any open pop-up update by themselves. A pop-up you're typing an amount into waits until you're done. */
let invSig = '';
setInterval(() => {
  const sig = JSON.stringify(S.inv) + '|' + S.coins; if (sig === invSig) return; invSig = sig;
  const typing = document.activeElement?.matches?.('input[type=search]');
  if (typing) { invSig = ''; return; }   // not while you're typing a search; it catches up after
  if (view === 'bag') rBag(true);
  if (view === 'shop') rShop(true);
  if (stageView()) liveActions();   // a skill's list: counts and Get more pills catch up (buying bait in the Shop, say)
  if ($('sheet').hidden) return;
  if (document.activeElement && $('sheet').contains(document.activeElement) && document.activeElement.matches('input')) { invSig = ''; return; }
  const y = $('sheetBody').scrollTop;
  if (typeof homeOpen !== 'undefined' && homeOpen && $('sheetBody').querySelector('.hpop')) openBuilding(homeOpen, homeSel);
  else if (sheetShop && sheetId) rSheet();
  else if (sheetId) sheetLive();
  $('sheetBody').scrollTop = y;
}, 600);

/* Marquee: one-line labels that are cut off (the progress banner, quest bar, list rows, Homestead needs...) slide
   sideways to show the rest. Measured from the text itself, so it keeps working while the text changes. */
/* 0.1.70: the top bar's fill grows by scaling (drawn by the graphics chip) instead of changing its width,
   which made the browser re-measure the whole page every frame. Only written when it visibly changes */
let fillAt = -1;
function setFill(f) {
  f = Math.round(Math.max(0, Math.min(1, f || 0)) * 400) / 400; if (f === fillAt) return; fillAt = f;
  const el = $('nowFill'); if (el) el.style.transform = `scaleX(${f})`;
}
const MQ_SEL = '.ntop b, .now.compact #nowXp, .now.stat .nw b, .qtl b, .card.brow b, .hnn, details.nv>summary>span, details.nvpre>summary>span, .seg button';
const mqRange = document.createRange();
const mqStill = matchMedia('(prefers-reduced-motion: reduce)');   // players who turned motion down get "…" instead
function marquee() {
  if (mqStill.matches) return;
  document.querySelectorAll(MQ_SEL).forEach(el => {
    if (!el.offsetParent || el.classList.contains('mqi') || el.id === 'nowTxt' && isUi3() && el.closest('.compact')) return;   // hidden, or the sliding box itself (wrapping that again would never end)
    mqRange.selectNodeContents(el);
    const cs = getComputedStyle(el), room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const over = Math.ceil(mqRange.getBoundingClientRect().width - room);
    const inner = el.firstElementChild?.classList.contains('mqi') && el.childNodes.length === 1 ? el.firstElementChild : null;
    if (over > 2) {
      /* started once, and only restarted when the text really changes (Safari restarts CSS animations whenever they're touched) */
      if (el._mqA && inner && el._mqText === el.textContent) return;   // same text: leave it running
      el._mqA?.cancel(); el._mqOver = over; el._mqText = el.textContent; el.classList.add('mq');
      /* 0.1.70: the text slides inside its own little box, moved by the graphics chip, instead of changing its indent
         (which made the browser re-measure the page every frame) */
      mqStart(el, inner, over);
    } else if (el._mqA) { el._mqA.cancel(); el._mqA = null; el.classList.remove('mq'); if (inner) el.replaceChildren(...inner.childNodes); }
  });
}
function mqStart(el, inner, over, at = null) {
  let sp = inner;
  if (!sp) { sp = document.createElement('span'); sp.className = 'mqi'; sp.append(...el.childNodes); el.replaceChildren(sp); }   // the pieces themselves move in: the game keeps updating some of them (like the quest's name)
  const x = `translateX(${-(over + 4)}px)`, z = 'translateX(0px)';
  /* hold 1.5s at the start, slide, hold 2.5s at the end so it can be read, then back to the start */
  const hold0 = 1.5, slide = Math.max(1, over / 30), hold1 = 2.5, T = hold0 + slide + hold1;
  el._mqA = sp.animate([
    { transform: z, offset: 0 }, { transform: z, offset: hold0 / T, easing: 'ease-in-out' },
    { transform: x, offset: (hold0 + slide) / T }, { transform: x, offset: 1 }],
    { duration: T * 1000, iterations: Infinity });
  if (at != null) el._mqA.currentTime = at;
  if (!el._mqWatch) { el._mqWatch = 1; mqMO.observe(el, { childList: true }); }
}
/* The game rewrites these texts often (the same words, each action): put the sliding box straight back, carrying on
   from where it was, before the screen is drawn. New words start over at the next check */
const mqMO = new MutationObserver(recs => {
  for (const el of new Set(recs.map(r => r.target))) {
    if (!el._mqA || (el.firstElementChild?.classList.contains('mqi') && el.childNodes.length === 1)) continue;
    const at = el._mqA.currentTime; el._mqA.cancel(); el._mqA = null;
    if (el.textContent === el._mqText) mqStart(el, null, el._mqOver, at); else el.classList.remove('mq');
  }
});
setInterval(marquee, 1000); addEventListener('resize', () => setTimeout(marquee, 200));
/* 0.1.41: tell players whose retired gear (Silver sword and shield, Iron helm, Chainmail) was paid back */
function retiredPop() {   // also after an account's save is loaded
  const r = S.retired; if (!r) return; delete S.retired; save();
  if (retiredPop.said === r.coins) return; retiredPop.said = r.coins;   // already told, for this device's copy
  const el = document.createElement('div'); el.className = 'fullpop rspop'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="fpbox"><span class="fpic rsic"><img src="art/icons/gold.webp" alt="" style="width:40px;height:40px"></span><b>${r.why === 'hide' ? 'Troll hide removed' : r.why === 'later' ? 'Gear put away' : 'Gear retired'}</b>
    <p>${r.why === 'hide' ? `Troll hide is no longer in the game. You were paid for all of yours: <b>${fmt(r.coins)} coins</b>.</p>` : `${r.why === 'later' ? 'Ranged and Magic gear can\'t be used until Dexterity and Spirit arrive in a future update' : 'Full metal armor sets and new weapons are here'}, so your ${andList(r.names)} ${r.names.length > 1 ? 'were' : 'was'} ${r.why === 'later' ? 'put away' : 'retired'}. You got ${r.names.length > 1 ? 'their' : 'its'} full price back: <b>${fmt(r.coins)} coins</b>.</p>`}
    <div class="fpbtns"><button class="btn gold" data-rs="ok">OK</button></div></div>`;
  el.addEventListener('click', e => { if (e.target.closest('[data-rs]')) el.remove(); });
  document.body.append(el);
}
setTimeout(retiredPop, 2500);

/* Hover tips (mouse only): point at an item anywhere to see its name, value, how many you have and what it's for */
const hoverOK = matchMedia('(hover: hover) and (pointer: fine)');
let tipEl = null, tipFor = null, tipT = 0;
function itemTip(id) {
  const it = ITEMS[id]; if (!it) return '';
  const r = rar(id), v = sellValue(id), own = S.inv[id] || 0, combat = it.slot && isCombat(it.skill), m = modsText(it.mods || {});
  /* gear shows what counts for its own skill: Attack and Defense only matter in fights, a tool's bonus only while training */
  const st = it.slot ? [handTxt(it), combat && it.stats?.atk && `Attack +${it.stats.atk}`, combat && it.spd && `Attack speed ${it.spd}s`, combat && it.stats?.def && `Defense +${it.stats.def}`, m !== 'No bonus' && m, it.req > 1 && `Needs ${SKILL[it.skill]?.name || ''} Lv ${it.req}`].filter(Boolean).join(' · ') : '';
  return `<b>${it.name}</b><span class="ttr" style="color:${r.c}">${r.name}</span>
    ${st ? `<small>${st}</small>` : ''}${usageOf(id).slice(0, combat ? 0 : 2).map(u => `<small>${u}</small>`).join('')}${combat && (it.disabled || SKILL[it.skill].soon) ? `<small>${usageOf(id)[0]}</small>` : ''}
    <span class="ttf"><span class="ttv">${v ? `${COIN}${fmt(v)} each` : 'Can\'t be sold'}</span><span>You have ${fmt(own)}</span></span>`;
}
document.addEventListener('mouseover', e => {
  if (!hoverOK.matches) return;
  const el = e.target.closest('[data-item],[data-have],[data-inv]'), id = el && (el.dataset.item || el.dataset.have || el.dataset.inv);
  if (el === tipFor) return;
  clearTimeout(tipT); tipFor = el; if (tipEl) tipEl.hidden = true;
  if (!id || !ITEMS[id] || el.closest('#sheet .shead,.eqm')) return;
  for (const t of [el, ...el.querySelectorAll('[title]')]) if (t.title) { if (!t.getAttribute('aria-label')) t.setAttribute('aria-label', t.title); t.removeAttribute('title'); }   // the browser's own tip would show the name a second time
  tipT = setTimeout(() => {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'itip'; tipEl.setAttribute('role', 'tooltip'); document.body.append(tipEl); }
    tipEl.innerHTML = itemTip(id); tipEl.hidden = false;
    const b = el.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    let x = b.left + b.width / 2 - w / 2, y = b.top - h - 8;
    if (y < 8) y = b.bottom + 8;
    tipEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px'; tipEl.style.top = y + 'px';
  }, 350);
});
['scroll', 'mousedown', 'keydown'].forEach(ev => addEventListener(ev, () => { clearTimeout(tipT); tipFor = null; if (tipEl) tipEl.hidden = true; }, true));

/* Settings: Copy debug info, for any player to send with a problem report */
document.addEventListener('click', e => {
  if (!e.target.closest('[data-dbg=copy]') || typeof debugInfo !== 'function') return;
  const txt = debugInfo();
  (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Debug info copied. Paste it in your message.'), () => {
    /* no clipboard access: show it to copy by hand */
    const ta = document.createElement('textarea'); ta.readOnly = true; ta.rows = 8; ta.value = txt; ta.className = 'dbgout';
    e.target.closest('.set').append(ta); ta.select(); toast('Select the text and copy it');
  });
});

/* Shop: hire a second builder for the Homestead (two buildings can be upgraded at once) */
function openHire() {
  sheetShop = false; sheetId = null; monId = null; nodeId = null;
  const done = builders() >= BUILDERS_MAX;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic"><img class="bagic bagimg" src="art/story/ic-builder.webp" alt=""></span><div><b>Hire a builder</b><small>Upgrade</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <p class="sdesc">A second builder for your Homestead, so two buildings can be renovated or upgraded at the same time. Hired for good.</p>
    <div class="slotnow"><span><small>Builders now</small><b>${builders()}</b></span><i>→</i><span class="up"><small>After</small><b>${Math.min(BUILDERS_MAX, builders() + 1)}</b></span></div>
    ${done ? '<p class="slotdone">✓ You have every builder there is for now</p>' : payBtns('data-hirebuy', BUILDER_PLAT, 'Hire')}`;
  $('sheet').hidden = false;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-hire]')) openHire();
  else if (e.target.closest('[data-hirebuy]')) {
    if (builders() >= BUILDERS_MAX || !pay(BUILDER_PLAT, e.target.closest('[data-hirebuy]').dataset.hirebuy)) return;
    S.builders = (S.builders || 0) + 1; save(); rTop(); if (view === 'shop') rShop(); openHire(); homeTab?.(); sfx?.('hammer'); toast('A new builder joins your Homestead!');
  }
});

/* ---------- Task queue (0.1.57, reworked in 0.1.57c) ----------
   Bought in the Shop with Platinum. A queued task has a goal: an amount (logs chopped, bars made, monsters beaten)
   or a level to reach. S.tq is the queue; its first task is the current one. S.tqRun: the queue is running that task now.
   Pausing (or starting something else yourself) keeps the task and its progress at the front, ready to resume.
   Each task keeps its progress (done) while it's not running. Slots: how many can wait behind the current one (up to 5) */
const TQ_PRICES = [100, 250, 500, 1000, 2000], TQ_MAX = 5;   // 0.1.82: each slot costs more, Platinum only
const tqPrice = () => TQ_PRICES[Math.min(TQ_MAX - 1, tqCap())];
const tqCap = () => Math.min(TQ_MAX, S.qslots || 0);
const tqList = () => (S.tq ||= []);
const tqAct = (sk, id) => SKILL[sk]?.actions?.find(a => a.id === id);
const tqHead = () => tqList()[0] || null;
const tqRunning = () => !!S.tqRun && !!tqHead() && S.on && S.act.skill === tqHead().sk && S.act.action === tqHead().id;
const tqGoal = () => tqRunning() ? tqHead() : null;
/* Daily quests in the queue (0.1.98, 0.1.99e). An entry with dq is one quest, { w: its week, ds: [its days], a, s: the quest's action and skill },
   or a whole day's quests in one slot, { w, ds, all: 1 }. Neither has a count of its own: the progress is the quests', so anything done
   elsewhere counts too. sk and id are the step being worked on now (see dqPlan): a quest itself, or getting materials for it.
   Then st = { it: the item, n: how many to have }. dq.q and dq.qs: the quest this step is for. dq.no: quests given up on (knocked out) */
const dqKey = e => { if (!e.dq.all && !e.dq.a) { e.dq.a = e.id; e.dq.s = e.sk; } return e.dq; };   // queued before 0.1.99e
const dqNow = q => { const k = dqKey1(q); return Math.min(q.n, q.p + (S.dq.seen?.[k] != null ? Math.max(0, dqCnt(k) - S.dq.seen[k]) : 0)); };   // counting what the quest hasn't been told about yet
const dqRest = q => q.c ? 0 : Math.max(0, q.n - dqNow(q));
/* The entry's quests (the same thing on two days counts once: the one with the most left) */
function dqList(e) {
  const D = dqKey(e), by = {}; if (S.dq?.wk !== D.w) return [];
  for (const d of D.ds) for (const q of S.dq.days?.[d] || []) if (dqAct(q) && (D.all || (q.a === D.a && q.s === D.s)) && (!by[q.a] || dqRest(q) > dqRest(by[q.a]))) by[q.a] = q;
  return Object.values(by);
}
const dqTodo = e => dqList(e).filter(q => dqRest(q) > 0);
const dqCur = e => { const D = dqKey(e); return dqList(e).find(q => q.a === (D.q || D.a)); };
const dqDays = e => dqKey(e).ds.length;
/* A step that gets materials: how many of the item one go gives, on average */
const dropPer = (a, it) => (a.drop === it ? (a.qty || 1) * (a.inputs && madeTwice(a, mods(SKILL.crafting.actions?.includes(a) ? 'crafting' : 'fletching')) ? 2 : 1) : 0) + (a.extra || []).reduce((t, x) => t + (x.id === it ? dropX(a, it) * x.p * (x.amt ? x.amt.reduce((k, w, i) => k + w * (i + 1), 0) / x.amt.reduce((k, w) => k + w, 0) : 1) : 0), 0);
/* 0.1.106b: "Max": keep making it until the materials run out. e.max is set and its target can't be reached; it's done when nothing more can be made.
   tqEst: about how many the materials you have now will make (failed tries use some up) */
const tqMaxOk = a => !!a?.inputs && !a.hp && !Object.keys(a.inputs).every(id => BAITS.includes(id)), TQ_ALL = 1e9;
const tqEst = (sk, a) => { const n = canMake(a); return n < 1 ? 0 : Math.max(1, Math.floor(n / (1 - Math.min(.9, mods(sk).save || 0)) * successFor(a, sk))); };
const tqTgt = e => !e.dq ? e.target : e.st ? e.st.n : dqCur(e)?.n ?? e.target;
const tqGot = e => e.dq ? (e.st ? Math.min(e.st.n, S.inv[e.st.it] || 0) : (q => q ? q.n - dqRest(q) : e.target)(dqCur(e))) : (e.done || 0) + (e.base != null && S.tqRun && e === tqHead() ? Math.max(0, (S.stats.targets[e.id] || 0) - e.base) : 0);
const tqLeft = e => { const n = Math.max(0, tqTgt(e) - tqGot(e)); return n && e.st ? Math.ceil(n / Math.max(.01, dropPer(tqAct(e.sk, e.id) || {}, e.st.it))) : n; };   // in goes (chops, bars, kills)
const tqOver = e => e.dq ? !dqTodo(e).length : tqDone(e);   // nothing left at all (tqDone: this step is done)
const tqDone = e => !!e && (e.max ? canMake(tqAct(e.sk, e.id) || {}) < 1 : e.mode === 'lvl' ? lvl(e.sk).L >= e.target : tqLeft(e) <= 0);
const tqVerb = (sk, a) => a.hp ? 'Defeat' : ({ logging: 'Chop', mining: 'Mine', fishing: 'Catch' })[sk] || (a.inputs ? 'Make' : 'Do');   // fishing first: some fish use bait, which counts as a material
const DAY_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const dqDayName = e => { const D = e.dq; return D.ds.length > 1 ? 'Daily quests' : S.dq?.wk === D.w && D.ds[0] === dqDay() ? 'Today\'s quests' : `${DAY_FULL[D.ds[0]]}'s quests`; };
const tqName = e => { if (e.dq?.all) return dqDayName(e); const a = tqAct(e.sk, e.id); return a ? a.title || a.name : e.id; };
const tqGoalTxt = e => { const a = tqAct(e.sk, e.id); if (!a) return ''; if (e.max) return `${tqVerb(e.sk, a)} all you can`; return e.mode === 'lvl' ? `Until ${SKILL[e.sk].name} level ${e.target}` : a.steal ? `Steal ${fmt(tqTgt(e))} times` : a.dun ? `Clear ${fmt(tqTgt(e))} time${tqTgt(e) === 1 ? '' : 's'}` : `${tqVerb(e.sk, a)} ${fmt(tqTgt(e))}`; };
const tqTag = e => !e.dq ? '' : `<i class="tqdq">${e.dq.all ? (n => `${n} quest${n === 1 ? '' : 's'} left`)(dqTodo(e).length) : dqDays(e) > 1 ? `${dqDays(e)} daily quests` : 'Daily quest'}</i>`;
/* What a daily quest step is doing, in words: "Forge 80 Steel swords", or "Mine Coal for 80 Steel swords" */
const dqFor = q => dqText(q).replace(/^\S+ /, '');
function dqStep(e) {
  const q = dqCur(e), a = tqAct(e.sk, e.id); if (!q || !a) return 'Daily quest'; if (!e.st) return dqText(q);
  const it = e.st.it.startsWith('ore_') ? ITEMS[e.st.it].name : plural(e.st.it, 2);
  if (q.s === 'dexterity') { const more = /^fl_(arrow|bolt)_/.test(e.st.it) ? '' : ` for more ${ammoKind()}s`; return a.hp ? `Fight ${plMon(a)} to get ${it}${more}` : `${tqVerb(e.sk, a)} ${it}${more}`; }   // a Dexterity quest's ammo
  return a.hp ? `Fight ${plMon(a)} to get ${it} for ${dqFor(q)}` : `${tqVerb(e.sk, a)} ${it} for ${dqFor(q)}`;
}
const plMon = a => a.name.replace(/f$/, 've') + 's';
const tqSay = e => e.dq ? dqStep(e) : `${tqGoalTxt(e)} · ${tqName(e)}`;
const tqProg = e => e.max ? (n => `${tqGot(e) ? `${fmt(tqGot(e))} made, ` : ''}about ${fmt(n)}${tqGot(e) ? ' more' : ''}`)(tqEst(e.sk, tqAct(e.sk, e.id) || {})) : e.mode === 'lvl' ? `level ${lvl(e.sk).L} of ${e.target}` : `${fmt(Math.min(tqTgt(e), tqGot(e)))} of ${fmt(tqTgt(e))}`;
const tqPct = e => e.max ? tqGot(e) / Math.max(1, tqGot(e) + tqEst(e.sk, tqAct(e.sk, e.id) || {})) * 100 : e.mode === 'lvl' ? Math.min(100, Math.max(0, ((S.skills[e.sk]?.xp || 0) - (e.xp0 ?? S.skills[e.sk]?.xp ?? 0)) / Math.max(1, xpTo(e.target) - (e.xp0 ?? 0)) * 100)) : Math.min(100, tqGot(e) / Math.max(1, tqTgt(e)) * 100);
const TQ_ADD_IC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 6h11M4 12h11M4 18h7M18 14v8M14 18h8"/></svg>';
/* 0.1.116: the same list with a check mark: it's in your queue already (on its own, or as a daily quest that isn't done) */
const TQ_IN_IC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h11M4 12h9M4 18h5M12.500 18l3 3 6-7.500"/></svg>';
const tqHas = (sk, id) => tqList().filter(e => e.dq ? dqList(e).some(q => q.a === id && q.s === sk && dqRest(q) > 0) : e.sk === sk && e.id === id);
const qaddTxt = (on, name) => on ? `${name[0].toUpperCase() + name.slice(1)} is in your Task queue. Tap to add more` : `Add ${name} to your Task queue`;
const qaddBtn = (sk, a, name) => { const on = tqHas(sk, a.id).length > 0; return `<button class="qadd${on ? ' in' : ''}" data-tqadd="${sk}:${a.id}" data-qn="${name}" aria-label="${qaddTxt(on, name)}" title="${on ? 'In your Task queue' : 'Add to Task queue'}">${on ? TQ_IN_IC : TQ_ADD_IC}</button>`; };
/* the queue changed: every button on the screen shows it, without redrawing the list */
function qaddMarks() {
  document.querySelectorAll('.qadd[data-tqadd]').forEach(b => { const [sk, id] = b.dataset.tqadd.split(':'), on = tqHas(sk, id).length > 0; if (on === b.classList.contains('in')) return;
    b.classList.toggle('in', on); b.innerHTML = on ? TQ_IN_IC : TQ_ADD_IC; b.title = on ? 'In your Task queue' : 'Add to Task queue'; b.setAttribute('aria-label', qaddTxt(on, b.dataset.qn)); });
}
const CALC_IC = '<svg viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm1 3v4h10V5H7zm0 6.500v2.500h2.500v-2.500H7zm3.750 0v2.500h2.500v-2.500h-2.500zm3.750 0v2.500H17v-2.500h-2.500zM7 16v2.500h2.500V16H7zm3.750 0v2.500h2.500V16h-2.500zm3.750 0v2.500H17V16h-2.500z"/></svg>';
const TQ_IC = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1.3" fill="currentColor" stroke="none"/></svg>';
const TQ_PLAY = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>';
const TQ_PAUSE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="6" y="4.5" width="4.2" height="15" rx="1.3"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.3"/></svg>';
/* Older saves (0.1.57-0.1.57b) kept the running task apart: put it back at the front of the queue */
if (S.goal) { const g = S.goal; tqList().unshift({ sk: g.sk, id: g.id, mode: g.mode, target: g.target, done: Math.max(0, (S.stats.targets[g.id] || 0) - (g.base || 0)), xp0: g.xp0 }); S.tqRun = false; delete S.goal; }
/* Keep the running task's progress in the task itself (pausing, switching away, reordering) */
function tqFlush() { const h = tqHead(); if (h && h.base != null) { h.done = tqGot(h); delete h.base; } S.tqRun = false; }
/* Start the task at the front (quiet: while working out away time, with no screens to draw) */
function tqStart(quiet) {
  const e = tqHead(); if (!e) return false;
  if (e.dq && !dqPlan(e, quiet)) return false;   // picks the next step
  const a = tqAct(e.sk, e.id); if (!a || a.soon || a.disabled || lvl(e.sk).L < a.lvl || !skillOpen(e.sk) || (a.dun && !castleOpen())) return false;
  if (a.inputs && canMake(a) < 1) return false;
  if (a.hp && archerWhy(e.sk)) return false;
  if (!a.hp && needTool(e.sk, a)) return false;
  if (tqDone(e)) return false;
  if (a.hp) healUp();
  /* remember what you were doing before the queue took over, to go back to it when the queue is done */
  if (!tqChain && S.on && S.act?.skill && !tqList().some(x => x.sk === S.act.skill && x.id === S.act.action)) S.tqPrev = { skill: S.act.skill, action: S.act.action };
  if (quiet) { if (a.tool) S.load[e.sk].mainHand = a.tool; setAct({ skill: e.sk, action: e.id }); S.last = { ...S.last, [e.sk]: e.id }; S.on = true; }
  else { S.tqRun = false; startAction(e.sk, e.id); }
  if (!(S.on && S.act.skill === e.sk && S.act.action === e.id)) return false;
  e.base = S.stats.targets[e.id] || 0; if (e.xp0 == null) e.xp0 = S.skills[e.sk]?.xp || 0;
  S.tqRun = true; return true;
}
/* The front task is finished (or can't go on): drop it and start the next one that can start */
let tqChain = false;
/* The queue is empty: go back to what you were doing before it started, if it can still run */
function tqBack(quiet) {
  const p = S.tqPrev; delete S.tqPrev; if (!p || tqList().length) return false;
  const a = tqAct(p.skill, p.action); if (!a || a.soon || a.disabled || lvl(p.skill).L < a.lvl || (a.dun && !castleOpen())) return false;
  if (a.inputs && canMake(a) < 1) return false;
  if (a.hp && archerWhy(p.skill)) return false;
  if (!a.hp && needTool(p.skill, a)) return false;
  if (quiet) { if (a.tool) S.load[p.skill].mainHand = a.tool; setAct({ ...p }); S.last = { ...S.last, [p.skill]: p.action }; S.on = true; }
  else startAction(p.skill, p.action);
  return !!(S.on && S.act.skill === p.skill && S.act.action === p.action);
}
const tqGo = quiet => { tqChain = true; try { return tqStart(quiet); } finally { tqChain = false; } };
/* drop: skip it, even if it's daily quests with more left to do */
function tqFinish(quiet, drop) {
  const h0 = tqHead(); if (h0 && tqDone(h0) && !h0.st) S.stats.tqDone = (S.stats.tqDone || 0) + 1;   // finished, not skipped
  S.tqRun = false;
  if (h0?.dq && !drop && !tqOver(h0)) {   // daily quests: the next step, in the same slot
    if (tqGo(quiet)) { if (!quiet) toast(`${tqName(h0)}: ${tqSay(h0)}`); rTq(); return true; }
    dqLeft(h0, quiet);
  }
  tqList().shift();
  while (tqList().length) {
    const h = tqHead();
    if (h.dq && tqOver(h)) { tqList().shift(); continue; }   // daily quests that got done some other way
    if (tqGo(quiet)) { if (!quiet) toast(`Task queue: ${tqSay(h)}`); rTq(); return true; }
    if (h.dq) dqLeft(h, quiet); else if (!quiet) toast(`Skipped ${tqName(h)}: it can't start right now`);
    tqList().shift();
  }
  rTq(); return false;
}
/* Kept for the away code: move on from the current task */
const tqNext = quiet => tqFinish(quiet);
function tqResume() {
  if (!tqHead()) return;
  if (tqStart()) { toast(`Queue running: ${tqSay(tqHead())}`); }
  else { if (!tqHead().dq) toast(`${tqName(tqHead())} can't start right now, so it was skipped`); if (!tqFinish() && !S.on) assistFallback(false); }
  save(); rTq();
}
function tqPause(msg) { tqFlush(); save(); rTq(); if (msg) toast(msg); }
function tqCheck() {
  if (typeof S === 'undefined' || !S) return;
  if (dqSplit()) { save(); rTq(); }
  if (S.tq?.some((e, i) => e.dq && (i || !S.tqRun) && tqOver(e))) { S.tq = S.tq.filter((e, i) => !(e.dq && (i || !S.tqRun) && tqOver(e))); save(); rTq(); if (view === 'quests') rQuests(); }   // waiting daily quests that are done already
  if (!S.tqRun) return;
  const h = tqHead();
  if (!h || !S.on || S.act.skill !== h.sk || S.act.action !== h.id) { tqPause(h ? `Queue paused: ${tqName(h)} keeps its progress` : ''); return; }   // you stopped or switched yourself
  if (!tqDone(h)) { if (tqOpen && !$('sheet').hidden) openTq(); return; }
  if (!tqFinish()) {
    const p = S.tqPrev;
    if (tqBack()) toast(`Task queue finished · back to ${tqName({ sk: p.skill, id: p.action })}`);
    else if (!assistFallback(false, 'Task queue finished.', true)) { S.on = false; restart(); rScene(); rAll(); toast('Task queue finished'); }
  }
  save(); rAll(); rTq();
}
setInterval(() => { try { tqCheck(); } catch (e) {} }, 1000);
/* The queue button in the progress bar, next to pause */
function rTq(fromAll) {
  let b = $('nowQueue');
  if (!b) {   // the queue button and pause share one spot in the bar, so its layout stays the same
    b = document.createElement('button'); b.id = 'nowQueue'; b.type = 'button'; b.className = 'nqueue'; b.setAttribute('aria-label', 'Task queue');
    const pb = $('nowPause'), wrap = document.createElement('span'); wrap.className = 'nbtns'; pb.before(wrap); wrap.append(b, pb);
    b.addEventListener('click', e => { e.stopPropagation(); openTq(); });
    {   // 0.1.116: the Skill Calculator, for what you're doing now
      const c = document.createElement('button'); c.id = 'nowCalc'; c.type = 'button'; c.className = 'nqueue ncalc'; c.setAttribute('aria-label', 'Skill Calculator'); c.title = 'Skill Calculator'; c.innerHTML = CALC_IC; b.before(c);
      c.addEventListener('click', e => { e.stopPropagation(); openCalc(S.act.skill, S.act.action); }); } }
  const n = tqList().length;
  b.innerHTML = TQ_IC + (n ? `<span class="nqn">${n}</span>` : '');
  b.classList.toggle('on', tqRunning());
  b.classList.toggle('has', !!n && !tqRunning());
  if (tqOpen && !$('sheet').hidden) openTq();
  qaddMarks();
}
let tqOpen = false, tqSig = '', tqSureAt = 0;
/* Adding a task: pick an amount or a level to reach */
let tqMaxOn = false;   // Max is picked in the add pop-up
let tqMode = 'n', tqFor = '';   // the task the add pop-up is for (kept here, not on the pop-up, so its buttons don't match [data-tqadd])
const tqRoom = () => tqList().length < tqCap() + 1;   // the current task plus one per slot
function openTqAdd(sk, id) {
  const a = tqAct(sk, id); if (!a) return;
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false; tqMaxOn = false; const mx = tqMode === 'n' && tqMaxOk(a);
  const cap = tqCap(), n = tqList().length, idle = !S.on && !n, L = lvl(sk).L, inQ = tqHas(sk, id);
  const ic = a.hp || a.steal ? `<span class="ic">${miniTarget(a.look)}</span>` : a.drop ? rIcon(a.drop) : skillIcon(SKILL[sk]);
  let body;
  if (!cap) body = `<p class="sdesc">The Task queue lines up jobs one after another, like “Chop 500 Oak logs, then mine Coal until level 40”, and keeps going while you're away.</p>
      <button class="btn gold sellq" data-tqshop="1">Get the Task queue in the Shop</button>`;
  else if (!tqRoom() && !idle) body = `<p class="sdesc">Your Task queue is full: a current task and ${cap} waiting.${cap < TQ_MAX ? ' Upgrade it in the Shop to queue more tasks.' : ''}</p>
      ${cap < TQ_MAX ? '<button class="btn gold sellq" data-tqshop="1">Upgrade in the Shop</button>' : ''}<button class="btn ghost sellq" data-tqopen="1">See your queue</button>`;
  else {
    const def = tqMode === 'lvl' ? Math.min(MAX_LVL, L + 1) : a.dun ? 5 : a.hp ? 50 : 100;
    body = `<div class="seg seg2 tqmode" role="tablist"><button role="tab" data-tqmode="n" aria-selected="${tqMode === 'n'}">${a.dun ? 'Number of runs' : a.hp ? 'Number of kills' : 'Amount'}</button><button role="tab" data-tqmode="lvl" aria-selected="${tqMode === 'lvl'}">Reach a level</button></div>
      <label class="tqnum"><span>${tqMode === 'lvl' ? `${SKILL[sk].name} level to reach (now ${L})` : a.dun ? 'How many runs to finish' : a.hp ? `How many ${a.name}s to defeat` : a.steal ? 'How many times to steal' : a.drop === 'favor' ? `How many ${plural(Object.keys(a.inputs)[0], 2)} to offer` : a.qty > 1 ? `How many times to make them (${a.qty * (madeTwice(a, mods(sk)) ? 2 : 1)} each time)` : `How many to ${sk === 'fishing' ? 'catch' : a.inputs ? 'make' : 'get'}`}</span>
        <input id="tqN" type="number" inputmode="numeric" min="${tqMode === 'lvl' ? L + 1 : 1}" max="${tqMode === 'lvl' ? MAX_LVL : 99999}" value="${def}"></label>
      <div class="tqqs${tqMode === 'lvl' ? ' three' : mx ? ' five' : ''}">${(tqMode === 'lvl' ? [1, 5, 10] : a.dun ? [1, 5, 10, 25] : [50, 100, 500, 1000]).map(v => `<button class="qs" data-tqq="${v}">+${mx && v >= 1000 ? v / 1000 + 'k' : fmt(v)}</button>`).join('')}${mx ? '<button class="qs qmax" data-tqq="max" aria-pressed="false">Max</button>' : ''}</div>${mx ? '<p class="note tqmaxn" id="tqMaxN" hidden></p>' : ''}
      ${idle ? `<button class="btn gold sellq" data-tqput="${sk}:${id}">Start now</button>`
        : `<div class="tqputs"><button class="btn gold" data-tqput="${sk}:${id}">Add to queue</button><button class="btn ghost" data-tqput="${sk}:${id}" data-tqtop="1"${n ? '' : ' disabled'}>Top of queue</button></div>`}
      <p class="note">${idle ? 'Nothing is running, so it starts right away.' : tqRunning() ? 'It starts when the queue reaches it. Top of queue starts it now; the current task waits with its progress.' : 'Your queue is paused: tap Start queue in the Task queue when you\'re ready.'}</p>`;
  }
  $('sheetBody').innerHTML = `<div class="shead">${ic}<div><b>${a.title || a.name}</b><small>${SKILL[sk].name} · Task queue</small></div><button class="btn ghost" data-close="1">Close</button></div>${inQ.length ? `<button class="tqin" data-tqopen="1">${TQ_IN_IC}<span><b>Already in your queue</b><small>${inQ.map(tqLine).join(', ')}</small></span><em>See queue ›</em></button>` : ''}${body}`;
  $('sheet').hidden = false; tqFor = `${sk}:${id}`;
}
function tqMaxSet(on) {
  const b = document.querySelector('[data-tqq=max]'), i = $('tqN'), t = $('tqMaxN'); if (!b || !i) { tqMaxOn = false; return; }
  tqMaxOn = on; b.setAttribute('aria-pressed', on); b.classList.toggle('on', on); t.hidden = !on; if (!on) return;
  const [sk, id] = tqFor.split(':'), n = tqEst(sk, tqAct(sk, id)); i.value = n || ''; i.placeholder = 'Max';
  t.textContent = n ? `Keeps going until your materials run out: about ${fmt(n)} with what you have now. If you get more before then, it uses those too.` : 'You don\'t have the materials yet. It will use everything you have when the queue gets to it.';
}
document.addEventListener('input', e => { if (e.target.id === 'tqN' && tqMaxOn) tqMaxSet(false); });
function tqPut(sk, id, top) {
  const a = tqAct(sk, id), L = lvl(sk).L; let t = Math.floor(+$('tqN')?.value || 0);
  if (tqMode === 'n' && tqMaxOn && tqMaxOk(a)) t = TQ_ALL;
  else if (tqMode === 'lvl') { if (t <= L) { toast(`Pick a level above ${L}`); return; } t = Math.min(MAX_LVL, t); } else if (t < 1) { toast('Pick at least 1'); return; }
  const e = { sk, id, mode: tqMode, target: t, done: 0, ...(t === TQ_ALL ? { max: 1 } : {}) };
  if (!S.on && !tqList().length) { tqList().push(e); if (tqStart()) { toast(`Started: ${tqGoalTxt(e)} · ${a.name}`); calcReturn() || closeSheet(); } else { tqList().shift(); toast(`${a.name} can't start right now`); } save(); rTq(); return; }
  if (!tqRoom()) { openTqAdd(sk, id); return; }
  if (top) { const run = tqRunning(); tqFlush(); tqList().unshift(e); if (run) { if (!tqStart()) { toast(`${a.name} can't start right now`); tqList().shift(); tqStart(); } } }
  else tqList().push(e);
  save(); rTq(); calcReturn() || closeSheet(); toast(`${top ? 'Top of the queue' : 'Queued'}: ${tqGoalTxt(e)} · ${a.name}`);
}
/* ---------- daily quests in the queue (0.1.98; one slot for a whole day, and getting the materials first: 0.1.99e) ---------- */
const dqEntry = q => (S.tq || []).find(e => e.dq && !e.dq.all && e.dq.w === S.dq?.wk && dqKey(e).a === q.a && e.dq.s === q.s);
const dqPack = d => (S.tq || []).find(e => e.dq?.all && e.dq.w === S.dq?.wk && e.dq.ds.includes(+d));   // the entry holding that whole day
const restockOn = () => !!S.restockOwn && S.restock?.on !== false;
/* What to do next to get action a done n times: { sk, a } if it can go ahead, { sk, a, st } to get a missing material first
   (the most basic one, so ore before bars before swords), or { no: why not } */
/* 0.1.114: a Dexterity quest: enough arrows or bolts for it first, making the best ones you can. If more can't be had, what you have is used up. Nothing given back: ready to fight */
const ammoHave = () => ammoAll().reduce((t, id) => t + (lvl('dexterity').L >= ammoReq(id) ? S.inv[id] || 0 : 0), 0);
const ammoFor = (a, n) => Math.ceil(n * killTime(a, 'dexterity') * ammoRate(a, 'dexterity') * 1.1) + 5;
const ammoMake = () => ammoAll().filter(id => lvl('dexterity').L >= ammoReq(id)).map(id => dqSources(id).find(x => x.sk === 'fletching')).filter(x => x && lvl('fletching').L >= x.a.lvl);
function dqAmmoWay(a, n, seen) {
  if (archerWhy('dexterity') === 'bow') return { no: 'you need to equip a bow or crossbow' };
  const have = ammoHave(), want = ammoFor(a, n); if (have >= want) return null;
  let no = '';
  for (const x of ammoMake()) { const id = x.a.drop, w = dqWay(x.sk, x.a, (want - have) / dropPer(x.a, id), [...seen, 'ammo', id]); if (!w.no) return w.st ? w : { ...w, st: { it: id, n: (S.inv[id] || 0) + want - have } }; no ||= w.no; }
  return have > 0 ? null : { no: no || `you're out of ${ammoKind()}s` };
}
function dqWay(sk, a, n, seen = []) {
  if (!a || a.soon || a.disabled || !skillOpen(sk)) return { no: `${SKILL[sk]?.name || 'A skill'} isn't unlocked yet` };
  if (lvl(sk).L < (a.lvl || 1)) return { no: `needs ${SKILL[sk].name} level ${a.lvl} for ${a.name}` };
  if (a.hp) { if (!afkGrant && S.hp + foodHp() < hpMax() * .3) return { no: 'you need to rest before fighting' };
    return sk === 'dexterity' && !seen.includes('ammo') ? dqAmmoWay(a, n, seen) || { sk, a } : { sk, a }; }
  const tool = needTool(sk, a); if (tool) return { no: `needs a ${ITEMS[tool].name}` };
  if (!a.inputs) return { sk, a };
  const p = Math.max(.05, successFor(a, sk)), tries = Math.ceil((n + Math.sqrt(n * (1 - p))) / p), keep = 1 - Math.min(.9, mods(sk).save || 0);   // failed tries use up materials too, and a little extra saves going back for one more
  for (const id in a.inputs) {
    const each = a.inputs[id], have = S.inv[id] || 0, want = Math.max(each, Math.ceil(tries * keep) * each); if (have >= want) continue;
    if (BAITS.includes(id)) { if (have >= each || restockOn()) continue; return { no: `needs ${ITEMS[id].name}` }; }   // bait is only bought by Auto-Restock
    if (seen.includes(id)) return { no: `needs ${ITEMS[id].name}` };
    if (!have && !afkGrant && bagUsed() >= bagCap()) return { no: 'your Inventory is full' };   // it would be left behind
    let no = '';
    for (const x of dqSources(id)) {
      const w = dqWay(x.sk, x.a, (want - have) / dropPer(x.a, id), [...seen, id]);
      if (!w.no) return w.st ? w : { ...w, st: { it: id, n: want } };
      no ||= w.no;
    }
    return { no: no || `needs ${ITEMS[id].name}` };
  }
  return { sk, a };
}
/* The way for a quest: if the rest of its materials can't be had, it still uses up what there is */
function dqQuestWay(q) {
  const a = dqAct(q), w = dqWay(q.s, a, dqRest(q)); if (!w.no) return w;
  return a?.inputs && canMake(a) >= 1 && !dqWay(q.s, { ...a, inputs: null }, 1).no ? { sk: q.s, a } : w;
}
const dqStop = q => dqQuestWay(q).no || '';
/* The order: gathering, then fights, then things made from materials, the most basic first, so what one quest makes helps the next */
function dqDepth(a, k = 0) {
  if (a.hp) return 1; const ids = Object.keys(a.inputs || {}).filter(id => !BAITS.includes(id)); if (!ids.length || k > 6) return 0;
  return 1 + Math.max(1, ...ids.map(id => (x => x ? dqDepth(x.a, k + 1) : 0)(dqSources(id)[0])));
}
const dqSort = l => l.map((q, i) => [dqDepth(dqAct(q)), i, q]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]);
/* Pick the entry's next step. false: nothing in it can be done right now. peek: just to show it, so nothing is bought */
function dqPlan(e, quiet, peek) {
  for (const q of dqSort(dqTodo(e))) {
    if (e.dq.no?.[q.a]) continue;
    const w = dqQuestWay(q); if (w.no) continue;
    if (!peek && w.a.inputs && canMake(w.a) < 1 && !restockFor(w.a, quiet)) continue;   // bait that couldn't be bought
    e.sk = w.sk; e.id = w.a.id; e.mode = 'n'; e.target = q.n; e.dq.q = q.a; e.dq.qs = q.s;
    if (w.st) e.st = w.st; else delete e.st;
    return true;
  }
  return false;
}
/* Moving on with quests left over: say which and why */
function dqLeft(e, quiet) {
  const l = dqTodo(e); if (!l.length) return;
  const q = l[0], why = e.dq.no?.[q.a] ? 'you were knocked out' : dqStop(q) || 'it can\'t start right now';
  const msg = `${l.length === 1 ? 'A daily quest was' : `${l.length} daily quests were`} left undone. ${dqText(q)}: ${why}${l.length > 1 ? `, and ${l.length - 1} more` : ''}.`;
  if (quiet) awayNotes.push(msg); else toast(msg);
}
/* Knocked out while doing a daily quest: leave that quest and carry on with the others */
function dqKo(quiet) {
  const e = tqHead(); if (!e?.dq) return false;
  const q = dqCur(e); if (q) { (e.dq.no ||= {})[q.a] = 1; if (dqTodo(e).some(x => !e.dq.no[x.a])) { const m = `Knocked out, so this daily quest was skipped: ${dqText(q)}.`; if (quiet) awayNotes.push(m); else toast(m); } }
  return tqFinish(quiet) || tqBack(quiet);
}
/* About how long the entry has left, in seconds, materials included */
function dqSecs(sk, a, n, k = 0) {
  if (!a || k > 6 || !(n > 0)) return 0;
  const tries = a.hp ? n : n / Math.max(.05, successFor(a, sk)); let t = tries * (a.dun ? dunRun(sk).t : a.hp ? killTime(a, sk) : swingsFor(a, sk) * swingOwn(sk));
  if (a.hp && sk === 'dexterity' && !k) { const short = ammoFor(a, n) - ammoHave(), x = short > 0 && ammoMake()[0]; if (x) t += dqSecs(x.sk, x.a, short / dropPer(x.a, x.a.drop), 1); }   // its arrows too
  for (const id in a.inputs || {}) if (!BAITS.includes(id)) { const short = tries * (1 - Math.min(.9, mods(sk).save || 0)) * a.inputs[id] - (S.inv[id] || 0), x = short > 0 && dqSources(id).find(y => lvl(y.sk).L >= y.a.lvl); if (x) t += dqSecs(x.sk, x.a, short / dropPer(x.a, id), k + 1); }
  return t;
}
const dqEtaSecs = e => dqTodo(e).filter(q => !e.dq.no?.[q.a] && !dqStop(q)).reduce((t, q) => t + dqSecs(q.s, dqAct(q), dqRest(q)), 0);
/* Nothing in the queue yet and nothing going on: start. Otherwise open the queue if it still needs its play button */
function dqPutDone(msg) {
  if (!S.on && !tqRunning()) tqStart();
  save(); rTq(); if (view === 'quests') rQuests(); toast(msg);
  if (!tqRunning()) { tqSig = ''; openTq(); }
}
/* 0.1.99i: each day has its own slot. In 0.1.99e to h, every day joined the same one: give each its own again, as far as there's room */
function dqSplit() {
  const L = tqList(), i = L.findIndex(e => e.dq?.all && e.dq.ds.length > 1); if (i < 0) return false;
  const e = L[i], room = Math.max(0, tqCap() + 1 - L.length), out = e.dq.ds.splice(1, room).map(d => ({ sk: e.sk, id: e.id, mode: 'n', target: e.target, done: 0, dq: { ...e.dq, no: { ...e.dq.no }, ds: [d] } }));
  if (!out.length) return false;
  L.splice(i + 1, 0, ...out); return true;
}
/* The whole day in one slot. Quests of that day already waiting on their own move into it */
function dqQueueAll(d) {
  d = +d; const list = (S.dq?.days?.[d] || []).filter(q => !dqMet(q) && dqAct(q)); if (!list.length) return;
  if (dqPack(d)) { tqSig = ''; openTq(); return; }
  if (!tqCap()) { openTqAdd(list[0].s, list[0].a); return; }
  const bad = list.map(dqStop).filter(Boolean); if (bad.length === list.length) { toast(`None of these can start yet: ${bad[0]}`); return; }
  const L = tqList(), mine = e => e.dq && !e.dq.all && e.dq.w === S.dq.wk && dqKey(e).ds.every(x => x === d), at = L.findIndex(mine), run = tqRunning();
  if (at < 0 && !tqRoom()) { openTqAdd(list[0].s, list[0].a); return; }
  if (run && mine(L[0])) tqFlush();
  { const q = dqSort(list)[0]; L.splice(at < 0 ? L.length : at, 0, { sk: q.s, id: q.a, mode: 'n', target: q.n, done: 0, dq: { w: S.dq.wk, ds: [d], all: 1 } }); }
  S.tq = L.filter(e => !mine(e));
  if (run && !S.tqRun) tqGo();
  dqPutDone(`${list.length} daily quest${list.length === 1 ? '' : 's'} queued in one slot${bad.length ? ` · ${bad.length} can't start yet: ${bad[0]}` : ''}`);
}
/* Under the current task: the day's quests with how each one is doing */
function dqRows(e, run) {
  if (!e.dq?.all) return '';
  const all = dqSort(dqList(e)), open = all.filter(q => dqRest(q) > 0), done = all.length - open.length, cur = dqCur(e);
  const row = q => { const now = run && q === cur, no = e.dq.no?.[q.a] ? 'knocked out' : now ? '' : dqStop(q); return `<li class="${now ? 'cur' : no ? 'no' : ''}"><i>${now ? '▶' : no ? '!' : '○'}</i><span>${dqText(q)}${no ? `<small>${no}</small>` : ''}</span><em>${fmt(q.n - dqRest(q))} / ${fmt(q.n)}</em></li>`; };
  return `<ul class="dqrows">${done ? `<li class="ok"><i>✓</i><span>${done} done</span></li>` : ''}${open.slice(0, 8).map(row).join('')}${open.length > 8 ? `<li><i></i><span>and ${open.length - 8} more</span></li>` : ''}</ul>`;
}
const tqLine = e => e.dq ? `${dqStep(e)} · ${tqProg(e)}` : `${tqGoalTxt(e)} · ${tqProg(e)}`;
/* 0.1.99g: about how long a task has left, in seconds. out: its materials run out before the goal, so it ends then */
function tqTime(e) {
  if (e.dq) return { t: dqEtaSecs(e) };
  const a = tqAct(e.sk, e.id); if (!a) return { t: 0 };
  const ok = a.hp ? 1 : Math.max(.05, successFor(a, e.sk)), one = a.dun ? dunRun(e.sk).t : a.hp ? killTime(a, e.sk) : swingsFor(a, e.sk) * (e === tqHead() ? swingT(e.sk) : swingOwn(e.sk));
  const tries = (e.mode === 'lvl' ? goalXp(e) / xpEach(a, e.sk) : tqLeft(e)) / ok, bait = Object.keys(a.inputs || {}).every(id => BAITS.includes(id)) && restockOn();
  const can = a.inputs && !bait ? canMake(a) / (1 - Math.min(.9, mods(e.sk).save || 0)) : Infinity;
  if (e.max) return { t: can * one };
  let t = tries * one;
  if (e === tqHead() && typeof boostSecs === 'function' && (e.mode === 'lvl' || evFast(e.sk) > 1)) t = boostSecs(t, e.sk, e.mode === 'lvl');   // double XP and faster events, for as long as they last
  return { t: Math.min(t, can * one), out: can * one < t };
}
const tqDur = t => t < 60 ? 'less than a minute' : dur(t);
const tqEta = e => { const { t, out } = tqTime(e); if (!(t > 0)) return ''; return out ? `Materials run out in about ${tqDur(t)}` : `About ${tqDur(t)} left${e.dq && (e.st || dqTodo(e).some(q => dqQuestWay(q).st)) ? ', materials included' : ''}`; };
const tqRowEta = e => { const { t, out } = tqTime(e); return e.max && !(t > 0) ? 'Uses what you have then' : out ? (t > 0 ? `About ${tqDur(t)}, until materials run out` : 'No materials yet') : t > 0 ? `About ${tqDur(t)}` : ''; };
/* The whole queue, in seconds. A quest that's on two queued days counts once, since doing it counts for both */
function tqAllSecs() {
  const l = tqList(), days = l.filter(e => e.dq?.all && e.dq.w === S.dq?.wk);
  return l.filter(e => !days.includes(e)).reduce((k, e) => k + tqTime(e).t, 0) + (days.length ? tqTime({ ...days[0], dq: { ...days[0].dq, ds: days.flatMap(e => e.dq.ds) } }).t : 0);
}
const tqAll = () => { const l = tqList(), t = tqAllSecs(); return l.length > 1 && t > 60 ? ` · about ${dur(t)} in all` : ''; };
const tqWait = e => e.dq?.all ? dqSort(dqTodo(e)).slice(0, 2).map(dqText).join(', ') + (dqTodo(e).length > 2 ? ` and ${dqTodo(e).length - 2} more` : '') : `${tqGoalTxt(e)}${tqGot(e) || (e.max && canMake(tqAct(e.sk, e.id) || {}) >= 1) ? ` · ${tqProg(e)}` : ''}`;
/* 0.1.106e: the AFK Assistant's settings, at the end of the queue: it steps in when there's nothing left to do */
function tqAssist() {
  if (!S.assistOwn) return '';
  const on = S.assist?.on !== false, x = on && assistNext();
  return `<h3 class="psh">When there's nothing left to do</h3><button class="card tqasst" data-assist="tq"><span class="ic">${ASSIST_IC}</span><span><b>AFK Assistant</b><small>${on ? `<span class="on">On</span> · ${x ? x.a.name : 'Needs an axe or a pickaxe'}` : 'Off'}</small></span><i>Change ›</i></button>`;
}
/* Managing the queue: the current task (running or paused, with a big play/pause button), then the rest in order */
function openTq() {
  const cap = tqCap(), list = tqList(), h = tqHead(), run = tqRunning(), rest = list.slice(1);
  if (h?.dq && !run) dqPlan(h, true, true);   // what it will start with
  const sig = JSON.stringify([cap, run, h?.xp0 != null, list.map(e => [e.sk, e.id, e.mode, tqTgt(e), e.dq && [e.dq.ds.length, e.dq.q, e.st?.it, dqTodo(e).length, Object.keys(e.dq.no || {}).length]]), S.assistOwn && [S.assist, assistNext()?.a.id], cap < TQ_MAX && canPay(tqPrice(), 'plat')]);
  if (tqOpen && !$('sheet').hidden && tqSig === sig && $('sheetBody').querySelector('.tqq-root')) {   // nothing moved: just refresh the progress
    const nb = $('sheetBody').querySelector('.tqnow .nbar i'), sm = $('sheetBody').querySelector('.tqnow .tqprog');
    if (h && nb) nb.style.width = tqPct(h) + '%'; if (h && sm) sm.textContent = tqLine(h); const et = $('sheetBody').querySelector('.tqeta'), ce = $('sheetBody').querySelector('.dqrows .cur em'), cq = h?.dq && dqCur(h); if (et) et.textContent = tqEta(h); if (ce && cq) ce.textContent = `${fmt(cq.n - dqRest(cq))} / ${fmt(cq.n)}`;
    $('sheetBody').querySelectorAll('[data-tqrowp]').forEach(el => { const e = list[+el.dataset.tqrowp]; if (e) el.textContent = tqWait(e); }); $('sheetBody').querySelectorAll('[data-tqrowt]').forEach(el => { const e = list[+el.dataset.tqrowt]; if (e) el.textContent = tqRowEta(e); }); const al = $('sheetBody').querySelector('.tqall'); if (al) al.textContent = tqAll();
    return;
  }
  tqSig = sig;
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = true; cBack = null;
  const status = !h ? `<div class="card tqnow"><span class="tqlbl">Queue is empty</span><small>Tap ${TQ_ADD_IC} next to any task to add it.</small></div>`
    : `<div class="card tqnow ${run ? 'run' : 'idle'}"><div class="tqhead"><div><span class="tqlbl">${run ? 'Queue running' : h.xp0 != null ? 'Queue paused' : 'Queue is idle'}</span>
        <b>${skillIcon(SKILL[h.sk])}${tqName(h)}${tqTag(h)}</b><small class="tqprog">${tqLine(h)}</small></div>
        <button class="tqplay${run ? '' : ' go'}" data-${run ? 'tqstop' : 'tqgo'}="1" aria-label="${run ? 'Pause the queue' : 'Start the queue'}">${run ? TQ_PAUSE : TQ_PLAY}</button></div>
        <span class="nbar"><i style="width:${tqPct(h)}%"></i></span><small class="tqeta">${tqEta(h)}</small>${dqRows(h, run)}
        <span class="tqhb"><small>${run ? 'Pause keeps its progress; your character keeps going.' : (h.xp0 != null ? 'Tap play to carry on where it left off.' : 'Tap play to start working through the queue.')}</small><button class="linkbtn" data-tqdel="0">Remove</button></span></div>`;
  const rows = rest.map((e, k) => { const i = k + 1; return `<div class="card tqrow"><span class="tqi">${i}</span>${e.dq?.all ? '<span class="si"><img class="siimg" src="art/icons/journal.webp" alt="" draggable="false"></span>' : skillIcon(SKILL[e.sk])}<div><b>${tqName(e)}</b><small>${tqTag(e)}<span data-tqrowp="${i}">${tqWait(e)}</span></small><small class="tqrt" data-tqrowt="${i}">${tqRowEta(e)}</small></div>
      <span class="tqbtns"><button class="qb" data-tqup="${i}" aria-label="Move up">↑</button><button class="qb" data-tqdown="${i}" aria-label="Move down"${i < list.length - 1 ? '' : ' disabled'}>↓</button><button class="qb" data-tqdel="${i}" aria-label="Remove">✕</button></span></div>`; }).join('');
  const empty = Array.from({ length: Math.max(0, cap - rest.length) }, () => `<div class="tqempty">Empty slot · tap ${TQ_ADD_IC} next to any task</div>`).join('');
  /* 0.1.106e: the slots you don't have yet, locked, with their prices. The next one can be bought right here (two taps, so it's never by accident) */
  const locked = Array.from({ length: TQ_MAX - cap }, (_, k) => { const p = TQ_PRICES[cap + k]; return `<div class="tqempty tqlock${k ? ' far' : ''}">${LOCK}<span>Slot ${cap + k + 1}</span>${k ? `<em>${PLAT}${fmt(p)}</em>` : `<button class="btn ${canPay(p, 'plat') ? 'gold' : 'ghost'} tqslotb" data-tqslot="${p}" aria-label="Buy slot ${cap + 1} for ${fmt(p)} Platinum">Buy ${PLAT}${fmt(p)}</button>`}</div>`; }).join('');
  $('sheetBody').innerHTML = `<div class="shead tqq-root"><span class="ic"><img class="iimg" src="art/story/ic-queue.webp" alt=""></span><div><b>Task queue</b><small>${cap ? `${rest.length} of ${cap} slot${cap > 1 ? 's' : ''} waiting<span class="tqall">${tqAll()}</span>` : 'Not unlocked yet'}</small></div><button class="btn ghost" data-close="1">Close</button></div>
    ${cap ? status : ''}<h3 class="psh">Up next</h3>${cap ? '' : '<p class="note" style="text-align:left">Line up jobs one after another, like “Chop 500 Oak logs, then mine Coal until level 40”. It keeps going while you\'re away.</p>'}<div class="list">${rows}${empty}${locked}</div>
    ${list.length > 1 ? `<div class="tqfoot"><button class="linkbtn" data-tqclear="1">Clear the queue</button>${run ? '<button class="linkbtn" data-tqskip="1">Skip to the next task now</button>' : ''}</div>` : ''}${tqAssist()}`;
  $('sheet').hidden = false;
}
function openTqShop() {
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
  const cap = tqCap(), done = cap >= TQ_MAX;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic"><img class="bagic bagimg" src="art/story/ic-queue.webp" alt=""></span><div><b>Task queue</b><small>Upgrade</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <p class="sdesc">Line up tasks one after another: an amount to gather, make or defeat, or a level to reach. When one is done, the next one starts, even while you're away. Each upgrade adds one more slot, up to ${TQ_MAX}, and costs more than the last.</p>
    <div class="slotnow"><span><small>Slots now</small><b>${cap}</b></span><i>→</i><span class="up"><small>After</small><b>${Math.min(TQ_MAX, cap + 1)}</b></span></div>
    ${done ? '<p class="slotdone">✓ Your Task queue is fully upgraded</p>' : payBtns('data-tqbuy', tqPrice(), cap ? 'Upgrade' : 'Buy', false)}`;
  $('sheet').hidden = false;
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tqadd],[data-tqput],[data-tqmode],[data-tqq],[data-tqshop],[data-tqbuy],[data-tqslot],[data-tqopen],[data-tqup],[data-tqdown],[data-tqdel],[data-tqclear],[data-tqskip],[data-tqgo],[data-tqstop]'); if (!t) return;
  const d = t.dataset;
  if (d.tqadd) { e.stopPropagation(); const [sk, id] = d.tqadd.split(':'); openTqAdd(sk, id); return; }
  if (d.tqmode) { tqMode = d.tqmode; const [sk, id] = tqFor.split(':'); openTqAdd(sk, id); return; }
  if (d.tqq) { const i = $('tqN'); if (!i) return; if (d.tqq === 'max') { tqMaxSet(!tqMaxOn); return; } tqMaxSet(false); const v = (Math.floor(+i.value) || 0) + +d.tqq; i.value = tqMode === 'lvl' ? Math.min(MAX_LVL, v) : Math.min(99999, v); return; }   // the quick buttons add to the number
  if (d.tqput) { const [sk, id] = d.tqput.split(':'); tqPut(sk, id, !!d.tqtop); return; }
  if (d.tqshop) { closeSheet(); go('shop'); openTqShop(); return; }
  if (d.tqbuy) { if (tqCap() >= TQ_MAX || d.tqbuy !== 'plat' || !pay(tqPrice(), 'plat')) return; S.qslots = tqCap() + 1; save(); rTop(); if (view === 'shop') rShop(); rTq(); openTqShop(); sfx?.('hammer'); toast(`Task queue: ${tqCap()} slot${tqCap() > 1 ? 's' : ''}`); return; }
  if (d.tqslot) {
    const p = tqPrice(); if (tqCap() >= TQ_MAX || +d.tqslot !== p) return;
    if (!canPay(p, 'plat')) { toast(`You need ${fmt(p - (S.plat || 0))} more Platinum for this slot`); return; }
    if (!(tqSureAt && Date.now() - tqSureAt < 4000)) { tqSureAt = Date.now(); const h = t.innerHTML; t.textContent = 'Tap again to buy'; setTimeout(() => { if (t.isConnected && Date.now() - tqSureAt >= 3900) t.innerHTML = h; }, 4000); return; }
    tqSureAt = 0; if (!pay(p, 'plat')) return; S.qslots = tqCap() + 1; save(); rTop(); if (view === 'shop') rShop(); rTq(); tqSig = ''; openTq(); sfx?.('hammer'); toast(`Slot ${tqCap()} is yours`); return;
  }
  if (d.tqopen) { openTq(); return; }
  const L = tqList(), run = tqRunning();
  if (d.tqgo) tqResume();
  else if (d.tqstop) tqPause(`Queue paused: ${tqName(tqHead())} keeps its progress`);
  else if (d.tqup || d.tqdown) {   // moving a task to the front makes it the current one; the old one waits with its progress
    const i = +(d.tqup || d.tqdown), j = d.tqup ? i - 1 : i + 1; if (j < 0 || j >= L.length) return;
    const front = i === 0 || j === 0; if (front) tqFlush();
    [L[i], L[j]] = [L[j], L[i]];
    if (front && run) { if (!tqStart()) { toast(`${tqName(L[0])} can't start right now`); [L[i], L[j]] = [L[j], L[i]]; tqStart(); } }
  }
  else if (d.tqdel) { const i = +d.tqdel; if (i === 0) { tqFlush(); L.shift(); if (run && L.length && !(tqChain = true, (() => { try { return tqStart(); } finally { tqChain = false; } })())) toast(`${tqName(L[0])} can't start right now: tap play when it can`); } else L.splice(i, 1); }
  else if (d.tqclear) { L.splice(1); }
  else if (d.tqskip) { if (!tqFinish(false, true)) toast('Nothing in the queue could start'); }
  save(); tqSig = ''; rTq(); openTq();
});
document.addEventListener('click', e => { if (e.target.closest('[data-close]')) { tqOpen = false; tqSig = ''; } }, true);
rTq();

/* 0.1.113: players already past The Tanner's Trade (or The Hunter's Trade) when it came out: the skill is open, and Captain Hale sends something to start with (once) */
const HUNT_SAY = { hunter: ['crafting', 'You\'ve been through these hills already, so I\'ll skip the lesson. Here are some hides for Marta. She\'ll pretend she isn\'t pleased.'],
  hunter2: ['dexterity', 'You\'ve been through these hills already, so I\'ll skip the lesson. Here\'s a bow. Try not to shoot anyone I like.'] };
function huntGift() {
  const m = HUNT_MOVES.find(x => S[x.owe] === 1); if (!m) return; clearTimeout(huntGift.t);
  const busy = typeof booted !== 'undefined' && !booted || document.hidden || !$('modal').hidden || !$('sheet').hidden || document.querySelector('.fullpop, .lvlup, .modal:not([hidden]), #daily:not([hidden]), #splash:not([hidden]), #dev:not([hidden]), .updwall:not([hidden])');
  if (busy) { huntGift.t = setTimeout(huntGift, 1500); return; }
  const [k, say] = HUNT_SAY[m.owe], sk = SKILL[k]; S[m.owe] = 2; for (const id in m.gift) addItem(id, m.gift[id], true); craftOn(true, dexOn()); if (k === 'dexterity') { const ld = loadout(k); if (!ld.mainHand) ld.mainHand = 'fl_shortbow'; } save();
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
  $('sheetBody').innerHTML = `<div class="giftpop"><small class="gpk">New skill</small><h2>${sk.name}</h2><div class="qsay">${npcFace('hale')}<p><b>${NPCS.hale.name}</b>${say}</p></div>
    <div class="gpw">${Object.entries(m.gift).map(([id, n]) => `<span class="gpi">${itemIcon(id)}<b>${n > 1 ? fmt(n) : 1}</b><small>${plural(id, n)}</small></span>`).join('')}</div>
    <p class="note">It\'s all in your Inventory.</p><button class="btn gold sellq" data-huntgo="${k}">Open ${sk.name}</button><button class="btn ghost sellq" data-close="1">Later</button></div>`;
  $('sheet').hidden = false;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-huntgo]'); if (b) { closeSheet(); openSkill(b.dataset.huntgo); } });
if (HUNT_MOVES.some(x => S[x.owe] === 1)) setTimeout(huntGift, 2500);
/* 0.1.57d: a thank-you for everyone already playing, so they can try the Task queue. New saves start with it marked as given */
/* these gifts run while the game is still loading: the top bar is drawn once everything is there */
const rTopSoon = () => document.readyState === 'loading' ? addEventListener('load', () => rTop()) : rTop();
function gift157() {
  if (S.mig?.gift157) return;
  const playing = (S.stats?.played || 0) > 0 || (S.skills?.logging?.xp || 0) > 0;
  S.mig = { ...S.mig, gift157: 1 };
  if (playing) {
    S.plat = (S.plat || 0) + 100; save(); rTopSoon();
    const show = () => {
      if (!$('modal').hidden || !$('sheet').hidden || document.querySelector('.fullpop, .lvlup')) return setTimeout(show, 1500);   // after the Welcome back and other pop-ups
      sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
      $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic"><img class="bagic bagimg" src="art/story/ic-queue.webp" alt=""></span><div><b>A gift for you</b><small>Thanks for playing IdleGlade</small></div><button class="btn ghost" data-close="1">Close</button></div>
        <p class="sdesc" style="font-size:17px">${PLAT}<b>100 Platinum</b> has been added to your account, so you can try the new <b>Task queue</b>: line up tasks one after another and your character works through them, even while you're away.</p>
        <button class="btn gold sellq" data-tqshop="1">See the Task queue in the Shop</button>`;
      $('sheet').hidden = false;
    };
    if (!gift157.shown) { gift157.shown = 1; setTimeout(show, 2500); }
  }
}
gift157();   // also run after a cloud save is loaded, since that replaces this device's save
/* 0.1.70e: a sorry for the time away lost when a building finished (fixed in 0.1.70d). Once per save; the server knows its worth (functions/rules.js) */
function gift170() {
  if (S.mig?.gift170) return;
  const playing = (S.stats?.played || 0) > 0 || (S.skills?.logging?.xp || 0) > 0;
  S.mig = { ...S.mig, gift170: 1 };
  if (!playing) return;
  S.plat = (S.plat || 0) + 50; save(); rTopSoon();
  const show = () => {
    if (!$('modal').hidden || !$('sheet').hidden || document.querySelector('.fullpop, .lvlup, #daily:not([hidden])')) return setTimeout(show, 1500);   // after the Welcome back, daily reward and other pop-ups
    sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
    $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic"><img class="bagic bagimg" src="art/icons/platinum.webp" alt=""></span><div><b>A gift for you</b><small>Sorry about the lost time</small></div><button class="btn ghost" data-close="1">Close</button></div>
      <p class="sdesc" style="font-size:17px">${PLAT}<b>50 Platinum</b> has been added to your account. If a Homestead building finished while you were away, your time away could count as nothing. That's fixed now, and we're sorry if it cost you any progress.</p>
      <button class="btn gold sellq" data-close="1">Thanks!</button>`;
    $('sheet').hidden = false;
  };
  if (!gift170.shown) { gift170.shown = 1; setTimeout(show, 2500); }
}
gift170();
/* 0.1.82a: a thank-you for Alpha testers when the Shop prices went up. Once per save (new saves start marked);
   the server knows its worth (functions/rules.js) */
function gift182() {
  if (S.mig?.gift182) return;
  const playing = (S.stats?.played || 0) > 0 || (S.skills?.logging?.xp || 0) > 0;
  S.mig = { ...S.mig, gift182: 1 };
  if (!playing) return;
  S.plat = (S.plat || 0) + 2000; save(); rTopSoon();
  const show = () => {
    if (!$('modal').hidden || !$('sheet').hidden || document.querySelector('.fullpop, .lvlup, #daily:not([hidden])')) return setTimeout(show, 1500);
    sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
    $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic"><img class="bagic bagimg" src="art/icons/platinum.webp" alt=""></span><div><b>Thank you, Alpha tester!</b><small>A gift for you</small></div><button class="btn ghost" data-close="1">Close</button></div>
      <p class="sdesc" style="font-size:17px">${PLAT}<b>2,000 Platinum</b> has been added to your account. Shop prices just changed, and this is our way of saying thanks for helping test IdleGlade. Upgrades you already own stay yours.</p>
      <button class="btn gold sellq" data-close="1">Thanks!</button>`;
    $('sheet').hidden = false;
  };
  if (!gift182.shown) { gift182.shown = 1; setTimeout(show, 2500); }
}
/* 0.1.102c: Perfect hits start lower and grow with upgrades. Everyone who was already playing gets the first one free. Once per save; the server knows it's a gift (functions/rules.js) */
function gift102() {
  if (S.mig?.gift102) return;
  const playing = (S.stats?.played || 0) > 0 || (S.skills?.logging?.xp || 0) > 0;
  S.mig = { ...S.mig, gift102: 1 }; if (!playing) return;
  S.perfUp = Math.max(1, perfUp()); save(); if (view === 'shop') rShop();
  const show = () => {
    if (!$('modal').hidden || !$('sheet').hidden || document.querySelector('.fullpop, .lvlup, #daily:not([hidden]), .updwall:not([hidden])')) return setTimeout(show, 1500);
    sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
    $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic">${PERF_IC}</span><div><b>A free upgrade for you</b><small>Thank you, Alpha tester!</small></div><button class="btn ghost" data-close="1">Close</button></div>
      <p class="sdesc">Perfect hits can now be upgraded in the Shop. They start at ${perfX(0)} XP and damage and grow to ${perfX(3)}, with a chance of double loot at the end.</p>
      <p class="sdesc">That's less to begin with than before, so your first upgrade is on us: <b>${perfX(1)}</b>, worth <span style="white-space:nowrap">${PLAT}${PERF_PRICES[0]} Platinum</span>.</p>
      <button class="btn gold sellq" data-close="1">Thanks!</button>`;
    $('sheet').hidden = false;
  };
  if (!gift102.shown) { gift102.shown = 1; setTimeout(show, 3000); }
}
setTimeout(gift102, 0);
setTimeout(gift182, 0);   // after every script has loaded (it refreshes the top bar, which needs game.js)
setTimeout(() => npcSay(), 2500);   // 0.1.58: whoever gives the current quest says their line (once per quest)

/* ---------- 0.1.62 upgrades: AFK Assistant and Auto-Restock, and the whetstone menu ---------- */
const ASSIST_PLAT = 2000, RESTOCK_PLAT = 1000, AUTOGEAR_PLAT = 1000,   // 0.1.82 (the Assistant: Platinum only)
  ASSIST_SKILLS = ['logging', 'mining', 'pickpocketing'];   // 0.1.107: Pickpocketing too
const ASSIST_IC = '<img class="bagic bagimg" src="art/story/ic-assistant.webp" alt="" draggable="false">';
const RESTOCK_IC = '<img class="bagic bagimg" src="art/story/ic-restock.webp" alt="" draggable="false">';
/* the tree or rock the Assistant picks: the one chosen if you can do it, else the best you can */
function assistAction(sk, pick) {
  const L = lvl(sk).L, ok = a => !a.soon && !a.disabled && !a.dev && a.lvl <= L && !a.inputs;
  if (pick && pick !== 'auto') { const a = SKILL[sk].actions.find(x => x.id === pick); if (a && ok(a)) return a; }
  return SKILL[sk].actions.filter(ok).sort((x, y) => y.lvl - x.lvl)[0] || null;
}
/* why the Assistant can't use a skill right now ('' when it can): not unlocked yet, or no tool for it */
function assistWhy(k) {
  if (!skillOpen(k)) return `${SKILL[k].name}: ${skillLockQuest(k) ? `finish the quest “${skillLockQuest(k).name}”` : 'not unlocked yet'}`;
  const a = assistAction(k, 'auto'), t = a && needTool(k, a); return !a ? `${SKILL[k].name}: nothing you can do yet` : t ? `${SKILL[k].name}: you need ${/^[AEIOU]/.test(ITEMS[t].name) ? 'an' : 'a'} ${ITEMS[t].name.toLowerCase()}` : '';
}
/* what it would switch you to right now: the skill you picked, or another one if you can't do that */
function assistNext() {
  const first = S.assist?.sk || 'logging', can = k => { const x = skillOpen(k) && assistAction(k, k === first ? S.assist?.item : 'auto'); return x && !needTool(k, x) ? x : null; };
  const sk = [first, ...ASSIST_SKILLS.filter(k => k !== first)].find(can); return sk ? { sk, a: can(sk) } : null;
}
let assistFrom = '';   // 'tq': opened from the Task queue, so its button goes back there
/* fromQueue: the Task queue just finished; if its last task was already what the Assistant would pick, just carry on with it */
function assistFallback(quiet, why, fromQueue) {
  if (!S.assistOwn || S.assist?.on === false) return false;
  /* the skill picked, or another one if that can't be done (no axe or pickaxe, or not unlocked yet) */
  const first = S.assist?.sk || 'logging', can = k => { const x = skillOpen(k) && assistAction(k, k === first ? S.assist?.item : 'auto'); return x && !needTool(k, x) ? x : null; };
  const sk = [first, ...ASSIST_SKILLS.filter(k => k !== first)].find(can); if (!sk) return false;
  const a = can(sk);
  if (S.on && S.act.skill === sk && S.act.action === a.id) return !!fromQueue;
  if (quiet) { setAct({ skill: sk, action: a.id }); S.last = { ...S.last, [sk]: a.id }; S.on = true; awayNotes.push(`${why ? why + ' ' : ''}The AFK Assistant switched you to ${a.name}.`); }
  else { startAction(sk, a.id); if (!(S.on && S.act.skill === sk)) return false; toast(`${why ? why + ' ' : ''}AFK Assistant: now ${SKILL[sk].verb.toLowerCase()} ${a.name}`); }
  S.stats.assisted = (S.stats.assisted || 0) + 1;
  return true;
}
/* 0.1.70k: standing idle at a recipe with nothing left to make it from (from before the Assistant was bought, say) isn't
   a pause you chose, so the Assistant steps in. Pausing anything that could carry on is left alone */
const assistStuck = () => !S.on && !!action()?.inputs && canMake(action()) < 1;
setInterval(() => { try { if (booted && !document.hidden && !tabAsleep && !resuming && S.assistOwn && assistStuck() && $('modal').hidden && !document.querySelector('.updwall:not([hidden]), .banned')) { const why = `Nothing left to make ${action().name}.`; if (assistFallback(false, why)) { const o = $('outPop'); if (o) o.hidden = true; save(); } } } catch (e) {} }, 3000);
const upTile = (attr, ic, name, own, plat, extra = '', platOnly = false) => `<button class="stile ptile" ${attr}="1"><span class="sic">${ic}${own ? '<span class="bdg tl">Owned</span>' : ''}</span><b>${name}</b>${own ? `<small>${extra || 'Tap to change settings'}</small>` : `<small>${PLAT}${fmt(plat)}</small><em class="orc">${platOnly ? 'Platinum only' : `or ${COIN}${coinsFor(plat)}`}</em>`}<span class="btn ${own ? 'ghost' : afford(plat, platOnly) ? 'gold' : 'broke'} sbtn">${own ? 'Settings' : 'Buy'}</span></button>`;
/* The Shop's upgrades in Fig's order (0.1.119aa): Inventory space, Task queue, then these, Hire a builder, and the ones for one skill last */
const newUpTiles = last => last ? featherTile() + quiverTile() : upTile('data-assist', ASSIST_IC, 'AFK Assistant', S.assistOwn, ASSIST_PLAT, '', true) + upTile('data-autogear', AUTOGEAR_IC, 'Auto-Equip', S.autoGearOwn, AUTOGEAR_PLAT) + upTile('data-restock', RESTOCK_IC, 'Auto-Restock', S.restockOwn, RESTOCK_PLAT) + perfTile();
const segBtns = (attr, opts, cur, off = []) => `<div class="seg segn" style="--n:${opts.length}">${opts.map(([v, t]) => `<button ${attr}="${v}" aria-selected="${String(cur) === String(v)}"${off.includes(v) ? ' disabled' : ''}>${t}</button>`).join('')}</div>`;
function openAssist() {
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
  const own = S.assistOwn, as = S.assist || {}, sk = as.sk || 'logging', on = as.on !== false;
  const acts = SKILL[sk].actions.filter(a => !a.soon && !a.disabled && !a.dev && !a.inputs);
  const best = assistAction(sk, 'auto'), pick = as.item || 'auto';
  const row = (id, name, sub, ic, dis) => `<button class="card foodrow${pick === id ? ' cur' : ''}" data-asitem="${id}"${dis || !on ? ' disabled' : ''}>${ic}<div><b>${name}</b><small>${sub}</small></div><span class="tick">${pick === id ? '✓' : ''}</span></button>`;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic">${ASSIST_IC}</span><div><b>AFK Assistant</b><small>Upgrade</small></div>${assistFrom === 'tq' ? '<button class="btn ghost" data-tqopen="1">‹ Queue</button>' : '<button class="btn ghost" data-close="1">Close</button>'}</div>
    <p class="sdesc">Never sit idle. If you're knocked out in a fight, run out of materials or bait, or finish your Task queue, the Assistant switches you to Logging, Mining or Pickpocketing instead. It works while you play and while you're away.</p>
    ${own ? `<h3 class="fh">Assistant</h3>${segBtns('data-ason', [['on', 'On'], ['off', 'Off']], on ? 'on' : 'off')}
      <h3 class="fh">Fall back to</h3>${segBtns('data-assk', ASSIST_SKILLS.map(s => [s, SKILL[s].name]), sk, ASSIST_SKILLS.filter(assistWhy))}${ASSIST_SKILLS.some(assistWhy) ? `<p class="note assno">${ASSIST_SKILLS.map(assistWhy).filter(Boolean).join('<br>')}</p>` : ''}
      <h3 class="fh">${SKILL[sk].steal ? 'Target' : 'Gather'}</h3><div class="list">${row('auto', `Best ${({ logging: 'tree', mining: 'rock' })[sk] || 'target'} I can`, best && !assistWhy(sk) ? `Right now: ${best.name}` : `Nothing yet. ${assistWhy(sk)}`, '<span class="ic autoic">★</span>')}
      ${acts.map(a => row(a.id, a.name, a.lvl > lvl(sk).L ? `Needs ${SKILL[sk].name} level ${a.lvl}` : `${SKILL[sk].name} level ${a.lvl}`, a.steal ? `<div class="ic">${miniTarget(a.look)}</div>` : rIcon(a.drop), a.lvl > lvl(sk).L)).join('')}</div>
      <p class="note">The Task queue always goes first, then whatever you were doing before it. The Assistant only steps in when neither can carry on.</p>`
    : payBtns('data-assistbuy', ASSIST_PLAT, 'Buy', false)}`;
  $('sheet').hidden = false;
}
/* Auto-Equip (0.1.71a): while it's on, the best gear you own always goes on by itself, for every skill.
   Checked every couple of seconds, so it doesn't matter how the gear arrived: made, found, bought, or a new level that lets you wear it */
const AUTOGEAR_IC = '<img class="bagic bagimg" src="art/story/ic-equip.webp" alt="" draggable="false">';
const autoGearOn = () => !!S.autoGearOwn && S.autoGear !== false;
/* 0.1.113b: what it may put on (S.autoKinds, only what was changed). Jewelry is off unless you turn it on: which one is best is up to you */
const AUTO_KINDS = [['weapons', 'Weapons', 'For fights', id => isCombat(ITEMS[id].skill) && ITEMS[id].slot === 'mainHand'], ['armor', 'Armor and shields', 'For fights', id => isCombat(ITEMS[id].skill)], ['tools', 'Tools', 'Axes, pickaxes, hammers and knives', id => ITEMS[id].slot === 'mainHand'], ['outfits', 'Skilling outfits', 'Clothes and gloves for your other skills', () => true], ['jewelry', 'Rings and amulets', 'Off to begin with, since the best one depends on what you want', id => !!ITEMS[id].jewel]];
const autoKind = id => ITEMS[id].jewel ? 'jewelry' : AUTO_KINDS.find(k => k[3](id))[0], autoKindOn = k => S.autoKinds?.[k] ?? k !== 'jewelry';
const autoUps = sk => eqUps(sk).filter(id => autoKindOn(autoKind(id)));
const autoGearNote = sk => { if (autoGearOn() && autoUps(sk).length) toast('Auto-Equip is on, so your best gear will go back on'); };
function autoGear() {
  if (!autoGearOn()) return;
  const got = [];
  for (const s of eqSkills()) { const ids = autoUps(s.id).filter(id => equip(id, s.id));
    if (ids.length) { got.push(...ids); if (S.act.skill === s.id) restart(); } }
  if (!got.length) return;
  toast(got.length > 1 ? `Auto-Equip: ${got.length} pieces of better gear are on` : `Auto-Equip: ${ITEMS[got[0]].name} ${isAre(ITEMS[got[0]].name)} on`);
  rScene(); rAll(); rDots(); checkQuest(); save();
  if (!$('sheet').hidden && $('sheetBody').querySelector('.eqm')) { eqNew = got.filter(id => ITEMS[id].skill === eqSk || (ITEMS[id].jewel && loadout(eqSk)[ITEMS[id].slot] === id)).map(id => ITEMS[id].slot); rEquip(); }
}
setInterval(() => { try { if (booted && !document.hidden && !tabAsleep && !resuming && !document.querySelector('.updwall:not([hidden]), .banned')) autoGear(); } catch (e) {} }, 2000);
function openAutoGear() {
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic">${AUTOGEAR_IC}</span><div><b>Auto-Equip</b><small>Upgrade</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <p class="sdesc">Always wear the best gear you own. When you make, find or buy something better, or reach the level to use it, it goes on by itself. Works for every skill, and you can pick what it puts on.</p>
    ${S.autoGearOwn ? `<h3 class="fh">Auto-Equip</h3>${segBtns('data-agon', [['on', 'On'], ['off', 'Off']], autoGearOn() ? 'on' : 'off')}${autoGearOn() ? `<h3 class="fh">What it puts on</h3><div class="autok">${AUTO_KINDS.map(([k, t, d]) => `<button class="set" role="switch" aria-checked="${autoKindOn(k)}" data-agkind="${k}"><span><b>${t}</b><small>${d}</small></span><span class="sw"></span></button>`).join('')}</div>` : '<p class="note">Turn it on and you can pick what it puts on.</p>'}` : payBtns('data-autogearbuy', AUTOGEAR_PLAT)}`;
  $('sheet').hidden = false;
}
/* 0.1.113b: Double Feathers */
const featherIc = () => `${itemIcon('feather')}<span class="bdg br">2×</span>`;
const featherTile = () => `<button class="stile ptile" data-feathers="1"><span class="sic">${featherIc()}${S.featherOwn ? '<span class="bdg tl">Owned</span>' : ''}</span><b>Double Feathers</b>${S.featherOwn ? '<small>Chickens give twice as many</small>' : `<small>${PLAT}${fmt(FEATHER_PLAT)}</small><em class="orc">or ${COIN}${coinsFor(FEATHER_PLAT)}</em>`}<span class="btn ${S.featherOwn ? 'ghost' : afford(FEATHER_PLAT) ? 'gold' : 'broke'} sbtn">${S.featherOwn ? 'View' : 'Buy'}</span></button>`;
function openFeathers() {
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
  const amt = MONSTERS.find(m => m.id === 'chicken').extra.find(e => e.id === 'feather').amt.length;
  $('sheetBody').innerHTML = `<div class="shead">${rIcon('feather')}<div><b>Double Feathers</b><small>Upgrade</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <p class="sdesc">Chickens give twice as many Feathers: 2 to ${amt * 2} each instead of 1 to ${amt}. You keep it forever, and it also works while you're away.</p>
    ${S.featherOwn ? '<p class="slotdone">✓ You have this upgrade</p>' : payBtns('data-featherbuy', FEATHER_PLAT)}`;
  $('sheet').hidden = false;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-feathers]')) { openFeathers(); return; }
  const b = e.target.closest('[data-featherbuy]'); if (!b || S.featherOwn || !pay(FEATHER_PLAT, b.dataset.featherbuy)) return;
  S.featherOwn = 1; save(); rTop(); if (view === 'shop') rShop(); openFeathers(); sfx?.('hammer'); toast('Chickens now give twice the Feathers');
});
/* 0.1.102c: Perfect hits: four upgrades, each a step up */
const PERF_IC = '<svg class="perfic" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="25" fill="none" stroke="#ffd76a" stroke-width="3" opacity=".45"/><circle cx="30" cy="30" r="17" fill="none" stroke="#ffd76a" stroke-width="5"/><path d="M30 19.5l2.9 7.6 7.6 2.9-7.6 2.9-2.9 7.6-2.9-7.6-7.6-2.9 7.6-2.9z" fill="#fff6d2"/></svg>';
const perfX = n => PERF_X[n].toFixed(1) + '×';
function perfTile() {
  const n = perfUp(), max = PERF_PRICES.length, p = PERF_PRICES[n];
  return `<button class="stile ptile" data-perfshop="1" aria-label="Perfect hits: ${n} of ${max} upgrades"><span class="sic">${PERF_IC}<span class="bdg tl">${n}/${max}</span>${n < max ? `<span class="bdg br">${n < max - 1 ? perfX(n + 1) : '2× loot'}</span>` : ''}</span><b>Perfect hits</b>${n < max ? `<small>${PLAT}${fmt(p)}</small><em class="orc">or ${COIN}${coinsFor(p)}</em>` : '<small>Fully upgraded</small>'}<span class="btn ${n >= max ? 'ghost' : afford(p) ? 'gold' : 'broke'} sbtn">${n >= max ? 'View' : 'Upgrade'}</span></button>`;
}
function openPerf() {
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
  const n = perfUp(), max = PERF_PRICES.length;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic">${PERF_IC}</span><div><b>Perfect hits</b><small>Upgrade</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <p class="sdesc">Tap the scene just as the golden ring closes. A Perfect never fails, and gives more XP, or more damage in fights. Five in a row adds another ${PERF_STREAK}×. Now and then there's no ring: wait for the next one.</p>
    <ol class="perfl">${PERF_X.map((x, i) => `<li class="${i < n ? 'done' : i === n ? 'now' : i === n + 1 ? 'next' : ''}"><i>${i <= n ? '✓' : i}</i><span><b>${perfX(i)} XP and damage</b>${i === max ? `<small>Plus a ${Math.round(PERF_LOOT * 100)}% chance of double loot</small>` : ''}</span><em>${i === n ? 'Yours now' : i < n ? '' : `${PLAT}${fmt(PERF_PRICES[i - 1])}`}</em></li>`).join('')}</ol>
    <p class="note">Double loot: twice what you gather, twice a monster's usual drops when you beat it with a Perfect, or your materials back when crafting. Gear, gems and rare finds aren't doubled.</p>
    ${n >= max ? '<p class="slotdone">✓ Perfect hits are fully upgraded</p>' : payBtns('data-perfbuy', PERF_PRICES[n], 'Upgrade')}`;
  $('sheet').hidden = false;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-perfshop]')) { openPerf(); return; }
  const b = e.target.closest('[data-perfbuy]'); if (!b) return;
  const n = perfUp(); if (n >= PERF_PRICES.length || !pay(PERF_PRICES[n], b.dataset.perfbuy)) return;
  S.perfUp = n + 1; save(); rTop(); if (view === 'shop') rShop(); openPerf(); sfx?.('hammer'); toast(n + 1 < PERF_PRICES.length ? `Perfect hits: ${perfX(n + 1)}` : 'Perfect hits: a chance of double loot');
});
function openRestock() {
  sheetShop = false; sheetId = null; monId = null; nodeId = null;
  const own = S.restockOwn, rs = S.restock || {}, on = rs.on !== false;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic">${RESTOCK_IC}</span><div><b>Auto-Restock</b><small>Upgrade</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <p class="sdesc">When you run out of bait while Fishing, or whetstones while fighting, Auto-Restock buys more from the Shop for you, even while you're away. Bulk deals still apply.</p>
    <p class="restockwarn">⚠ This spends your coins automatically. Set how many coins it must always leave you.</p>
    ${own ? `<h3 class="fh">Auto-Restock</h3>${segBtns('data-rson', [['on', 'On'], ['off', 'Off']], on ? 'on' : 'off')}
      <h3 class="fh">Buy at a time</h3>${segBtns('data-rsamt', [[100, '100'], [500, '500'], [1000, '1,000']], rs.amount || 100)}
      <h3 class="fh">Always keep at least</h3>${segBtns('data-rskeep', [[0, 'None'], [10000, '10k'], [50000, '50k'], [100000, '100k'], [500000, '500k']], rs.keep || 0)}
      <p class="note">Whetstones come in bundles of 25, so it buys enough bundles to reach the amount. Coins spent so far: ${COIN}${fmt(S.stats.restock || 0)}</p>`
    : payBtns('data-restockbuy', RESTOCK_PLAT)}`;
  $('sheet').hidden = false;
}
/* Combat: the whetstone button (bottom right of the fight, across from Food) and its menu */
const whetBtn = (() => { const fb = $('foodBtn'); if (!fb) return null; const b = document.createElement('button'); b.className = 'foodbtn whetbtn'; b.id = 'whetBtn'; b.type = 'button'; b.setAttribute('aria-label', 'Weapon sharpness and whetstones'); fb.after(b); b.addEventListener('click', e => { e.stopPropagation(); openWhet(); }); return b; })();
function rWhet() {
  if (!whetBtn) return;
  const id = wornWeapon('strength');
  whetBtn.hidden = !id || !isCombat(vs) || vs === 'dexterity';   // archers have the Ammo button there
  if (!id) return;
  const d = Math.round(dura(id)), st = pickStone(id);
  whetBtn.classList.toggle('dull', d < 50); whetBtn.classList.toggle('dullno', d < 50 && !st);   // dull with nothing to sharpen it: it pulses
  whetBtn.innerHTML = `<span>Sharpen:</span> <b>${d}%</b>${st ? ` ${itemIcon(st)}<b>${fmt(S.inv[st])}</b>` : ' <b class="wnone">No stones</b>'}`;
}
/* Archers (0.1.112): the Ammo button, in the same corner, and its menu */
const ammoBtn = (() => { if (!whetBtn) return null; const b = document.createElement('button'); b.className = 'foodbtn whetbtn'; b.id = 'ammoBtn'; b.hidden = true; b.type = 'button'; b.setAttribute('aria-label', 'Arrows and bolts'); whetBtn.after(b); b.addEventListener('click', e => { e.stopPropagation(); openAmmo(); }); return b; })();
function rAmmo() {
  if (!ammoBtn) return; ammoBtn.hidden = vs !== 'dexterity'; if (ammoBtn.hidden) return;
  const id = ammoNow(), t = ammoKind() === 'bolt' ? 'Bolts' : 'Arrows'; ammoBtn.classList.toggle('dullno', !id && !!archerWhy('dexterity'));
  const h = `<span>${t}:</span> ${id ? `${itemIcon(id)}<b>${fmt(S.inv[id])}</b>` : '<b class="wnone">None</b>'}`; if (ammoBtn.dataset.h !== h) { ammoBtn.innerHTML = h; ammoBtn.dataset.h = h; }
  const open = $('sheet').hidden ? null : document.querySelector('#sheetBody [data-ammonow]'); if (open && open.dataset.ammonow !== (id || '')) openAmmo();   // ran out while the menu is open: show what's used now
}
function openAmmo() {
  sheetShop = false; sheetId = null; monId = null; nodeId = null;
  const kind = ammoKind(), Kind = kind === 'bolt' ? 'Bolts' : 'Arrows', now = ammoNow(), L = lvl('dexterity').L, list = ammoAll(kind).filter(id => S.inv[id] > 0), use = list.filter(id => S.inv[id] > 0 && L >= ammoReq(id)), n = use.reduce((t, id) => t + S.inv[id], 0), best = use[0], own = now && now !== best;   // the best are used by themselves; own: you tapped others
  const a = S.act.skill === 'dexterity' ? action() : lastFor('dexterity') || MONSTERS[0], left = n && ITEMS[loadout('dexterity').mainHand]?.wkind ? dur(n / ammoRate(a, 'dexterity')) : '';
  const row = id => `<button class="card foodrow${id === now ? ' cur' : ''}" data-ammopick="${id === best ? 'auto' : id}" aria-pressed="${id === now}"${L < ammoReq(id) ? ' disabled' : ''}>${rIcon(id)}<div><b>${ITEMS[id].name}${id === now ? '<em class="ammouse">In use</em>' : ''}</b><small>Attack +${AMMO_ATK[ammoMetal(id)]} · You have ${fmt(S.inv[id])}${L < ammoReq(id) ? `<br>Needs Dexterity level ${ammoReq(id)}` : ''}</small></div></button>`;
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic">${itemIcon(now || `fl_${kind}_bronze`)}</span><div data-ammonow="${now || ''}"><b>${now ? ITEMS[now].name : Kind}</b><small>${now ? `In use now · ${fmt(S.inv[now])} left${left ? `<br>${n > S.inv[now] ? `All ${fmt(n)} last` : 'Lasts'} about ${left}` : ''}` : list.length ? `None you can use yet` : 'You have none'}</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <p class="sdesc">Every shot uses one ${kind}, and its Attack is added to your ${kind === 'bolt' ? 'crossbow' : 'bow'}'s. ${kind === 'bolt' ? 'Shortbows and longbows use arrows.' : 'Crossbows use bolts.'}</p>
    ${quiverRow()}${list.length ? `<h3 class="fh">Your ${kind}s</h3><div class="list">${list.map(row).join('')}</div>` : ''}
    <p class="note">${!n ? `You can't fight without ${kind}s you can use.` : `${own ? `You picked your ${ITEMS[now].name}. Tap your ${ITEMS[best].name} to go back to using your best.<br>` : use.length > 1 ? `Your best ${kind}s are used first. Tap others to use those instead.<br>` : ''}${use.length > 1 ? 'When they run out, your next best take over. ' : ''}With none left, you stop fighting.`}</p>
    <button class="btn ghost wide" data-ammomake="${kind}">Make ${kind}s in Fletching</button>`;
  $('sheet').hidden = false;
}
/* 0.1.113: the Hunter's Quiver: in the Arrows menu, its own page with the upgrades, and a tile in the Shop */
function quiverRow() {
  if (S.inv.hunter_quiver > 0) return `<div class="card quivrow">${rIcon('hunter_quiver')}<div><b>Hunter's Quiver</b><small>${pct(quiverBack())} of your arrows and bolts come back</small></div><button class="btn ${quiverUp() < QUIVER_PRICES.length ? 'gold' : 'ghost'}" data-quiver="1">${quiverUp() < QUIVER_PRICES.length ? 'Upgrade' : 'View'}</button></div>`;
  const q = sideOf('quiver'); if (!sideOpen(q)) return '';
  return `<div class="card quivrow">${rIcon('hunter_quiver')}<div><b>Hunter's Quiver</b><small>${sideDone('quiver') ? 'You know the recipe. Make it in Crafting' : 'Gives some of your ammo back. A side quest has the recipe'}</small></div><button class="btn" ${sideDone('quiver') ? 'data-gothere="skill:crafting:cr_quiver"' : 'data-sidego="1"'}>Go</button></div>`;
}
function quiverTile() {
  if (!(S.inv.hunter_quiver > 0)) return '';
  const n = quiverUp(), max = QUIVER_PRICES.length, p = QUIVER_PRICES[n];
  return `<button class="stile ptile" data-quiver="1" aria-label="Hunter's Quiver: ${n} of ${max} upgrades"><span class="sic">${itemIcon('hunter_quiver')}<span class="bdg tl">${n}/${max}</span>${n < max ? `<span class="bdg br">${pct(QUIVER_BACK[n + 1])}</span>` : ''}</span><b>Hunter's Quiver</b>${n < max ? `<small>${PLAT}${fmt(p)}</small><em class="orc">or ${COIN}${coinsFor(p)}</em>` : '<small>Fully upgraded</small>'}<span class="btn ${n >= max ? 'ghost' : afford(p) ? 'gold' : 'broke'} sbtn">${n >= max ? 'View' : 'Upgrade'}</span></button>`;
}
function openQuiver() {
  if (!(S.inv.hunter_quiver > 0)) return; sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false;
  const n = quiverUp(), max = QUIVER_PRICES.length;
  $('sheetBody').innerHTML = `<div class="shead">${rIcon('hunter_quiver')}<div><b>Hunter's Quiver</b><small>Upgrade</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <p class="sdesc">Every arrow or bolt you shoot has a chance to end up back in your quiver. It works in every Dexterity fight, also while you're away.</p>
    <ol class="perfl">${QUIVER_BACK.map((x, i) => `<li class="${i < n ? 'done' : i === n ? 'now' : i === n + 1 ? 'next' : ''}"><i>${i <= n ? '✓' : i}</i><span><b>${pct(x)} of your ammo comes back</b></span><em>${i === n ? 'Yours now' : i < n ? '' : `${PLAT}${fmt(QUIVER_PRICES[i - 1])}`}</em></li>`).join('')}</ol>
    ${n >= max ? '<p class="slotdone">✓ Your quiver is fully upgraded</p>' : payBtns('data-quiverbuy', QUIVER_PRICES[n], 'Upgrade')}`;
  $('sheet').hidden = false;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-quiver]')) { openQuiver(); return; }
  if (e.target.closest('[data-sidego]')) { closeSheet(); sideGo(); return; }
  const s = e.target.closest('[data-sidestart]'); if (s) { if (sideStart(s.dataset.sidestart)) { sfx?.('quest'); save(); rQuests(); sideGo(); } return; }
  const g = e.target.closest('[data-sidedo]'); if (g) { const x = sideStep(sideOf(g.dataset.sidedo)); if (x) { closeSheet(); goThere(`skill:${x.count[0]}:${x.count[1]}`); } return; }
  const b = e.target.closest('[data-quiverbuy]'); if (!b) return;
  const n = quiverUp(); if (!(S.inv.hunter_quiver > 0) || n >= QUIVER_PRICES.length || !pay(QUIVER_PRICES[n], b.dataset.quiverbuy)) return;
  S.quiver = n + 1; save(); rTop(); view === 'shop' ? rShop() : rPanel(); openQuiver(); sfx?.('hammer'); toast(`${pct(QUIVER_BACK[n + 1])} of your ammo now comes back`);
});
/* Can't shoot: what's missing, and a button that takes you there */
function ammoPop() {
  const why = archerWhy('dexterity'), bow = why === 'bow', own = bow && eqAll('dexterity', 'mainHand').some(id => S.inv[id] > 0 && meetsReq(id)); if (!why) return;
  let el = $('ammoPop'); if (!el) { el = document.createElement('div'); el.id = 'ammoPop'; el.className = 'modal'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.append(el); el.addEventListener('click', e => { if (e.target === el || e.target.closest('button')) el.hidden = true; }); }
  el.innerHTML = `<div class="box outbox"><div class="ic">${itemIcon(bow ? 'fl_shortbow' : `fl_${why}_bronze`)}</div><h2>${bow ? 'You need a bow' : `Out of ${why}s`}</h2>
    <p>${bow ? own ? 'Equip one of your bows to fight with Dexterity.' : 'Dexterity fights with a bow or a crossbow. Make your first Shortbow in Fletching.' : `Every shot uses one ${why}. Make more in Fletching to keep fighting.`}</p>
    <button class="btn" ${own ? 'data-eqopen="dexterity"' : `data-ammomake="${bow ? 'bow' : why}"`}>${own ? 'Open Equipment' : bow ? 'Make a Shortbow' : `Make ${why}s`}</button><button class="btn ghost" data-out="close">OK</button></div>`; el.hidden = false;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ammopick],[data-ammomake],#ammoPop [data-eqopen]'); if (!b) return; const d = b.dataset;
  if (d.ammopick) { S.set.ammo = { ...S.set.ammo, [ammoKind()]: d.ammopick }; save(); rScene(); rSegs(); openAmmo(); return; }
  if (d.eqopen) { openEquip('dexterity', 'mainHand'); return; }
  closeSheet(); const L = lvl('fletching').L, id = d.ammomake === 'bow' ? 'fl_short' : SKILL.fletching.actions.filter(a => a.drop?.startsWith(`fl_${d.ammomake}_`) && a.lvl <= L && !/shafts/.test(a.drop)).pop()?.id; if (id) goThere(`skill:fletching:${id}`);
});
/* 0.1.103c: a quest that asks you to sharpen lets you do it right away, however sharp the weapon is */
const SHARP_QUESTS = ['a8s', 'bg3'];
const sharpQuest = () => SHARP_QUESTS.includes(curQuest()?.id) && !questReady();
const canSharpen = id => Math.round(dura(id)) < 100 || sharpQuest();
/* In a whetstone's details: use it on the weapon you hold */
function whetUseHTML(st) {
  const w = wornWeapon('strength'), nm = w && ITEMS[w].name, note = t => `<p class="note" style="text-align:left;margin:0 0 10px;width:100%">${t}</p>`;
  if (!w) return note('Equip a metal weapon to sharpen it with this.');
  if (!ITEMS[st].whet.metals.includes(weapMetal(w))) return note(`Doesn't fit the ${nm} you're holding.`);
  if (!stonesFor(w).includes(st)) return note(`Needs Strength level ${ITEMS[st].whet.req} to use.`);
  return canSharpen(w) ? `<button class="btn gold wide whuse" data-sharpwith="${st}">Sharpen ${nm} (${Math.floor(dura(w))}%)</button>` : note(`Your ${nm} is already sharp.`);
}
function openWhet() {
  sheetShop = false; sheetId = null; monId = null; nodeId = null;
  const id = wornWeapon('strength');
  if (!id) { toast('Training gear never needs sharpening'); return; }
  const d = dura(id), ok = stonesFor(id), pick = S.set.whet || 'auto', st = pickStone(id);
  const row = (w, name, sub, ic) => `<button class="card foodrow${pick === w ? ' cur' : ''}" data-whetpick="${w}">${ic}<div><b>${name}</b><small>${sub}</small></div><span class="tick">${pick === w ? '✓' : ''}</span></button>`;
  const fits = WHETS.filter(w => ITEMS[w].whet.metals.includes(weapMetal(id)));
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic">${itemIcon(id)}</span><div><b>${ITEMS[id].name}</b><small>Sharpness and whetstones</small></div><button class="btn ghost" data-close="1">Close</button></div>
    <div class="whetnow"><span>Sharpness <b>${Math.round(d)}%</b></span><span class="mini"><i style="width:${d}%;background:${d < 50 ? '#d8833a' : '#5aa04a'}"></i></span><small>${d >= 50 ? 'Full damage' : `${Math.round(duraK(d) * 100)}% damage: sharpen it`}</small></div>
    <p class="sdesc">Weapons wear as you fight: about half their sharpness an hour. Damage stays full down to 50%, then drops to a quarter at 0%. A whetstone brings it back to 100%, and one is used automatically when sharpness falls to the point you pick.</p>
    <button class="btn gold wide" data-sharpnow="1"${st && canSharpen(id) ? '' : ' disabled'}>${!st ? 'No whetstone for this weapon' : canSharpen(id) ? 'Sharpen now' : 'Already sharp'}</button>${st ? `<p class="note whn">${canSharpen(id) ? `Uses 1 ${ITEMS[st].name}` : 'It gets duller as you fight'}</p>` : ''}
    <h3 class="fh">Sharpen when it drops to</h3>${segBtns('data-sharpat', [[.25, '25%'], [.5, '50%'], [.75, '75%'], [.9, '90%']], sharpAt())}
    <h3 class="fh">Whetstone to use</h3><div class="list">${row('auto', 'Best I have', 'Uses the best whetstone that fits this weapon', '<span class="ic autoic">★</span>')}
    ${fits.map(w => row(w, ITEMS[w].name, ok.includes(w) ? `${fmt(S.inv[w] || 0)} in your Inventory` : `Needs Strength level ${ITEMS[w].whet.req}`, rIcon(w))).join('')}</div>
    ${!st ? `<button class="btn ghost wide" data-qgo="shop" data-close-after="1">Buy whetstones in the Shop</button>` : ''}
    <p class="note">${S.restockOwn ? 'Auto-Restock buys more when you run out.' : 'With Auto-Restock (Shop, Upgrades), more are bought for you when you run out.'}</p>`;
  $('sheet').hidden = false;
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-autogear],[data-autogearbuy],[data-agon],[data-agkind],[data-assist],[data-assistbuy],[data-ason],[data-assk],[data-asitem],[data-restock],[data-restockbuy],[data-rson],[data-rsamt],[data-rskeep],[data-whetpick],[data-sharpat],[data-sharpnow],[data-sharpwith],[data-openwhet]'); if (!t) return;
  const d = t.dataset;
  if (d.assist) { assistFrom = d.assist === 'tq' ? 'tq' : ''; return openAssist(); }
  if (d.restock) return openRestock();
  if (d.autogear) return openAutoGear();
  if (d.autogearbuy) { if (S.autoGearOwn || !pay(AUTOGEAR_PLAT, d.autogearbuy)) return; S.autoGearOwn = 1; S.autoGear = true; save(); rTop(); if (view === 'shop') rShop(); openAutoGear(); sfx?.('hammer'); toast('Auto-Equip is on'); autoGear(); return; }
  if (d.agkind) { S.autoKinds = { ...S.autoKinds, [d.agkind]: !autoKindOn(d.agkind) }; save(); autoGear(); return openAutoGear(); }
  if (d.agon) { S.autoGear = d.agon === 'on'; save(); autoGear(); return openAutoGear(); }
  if (d.assistbuy) { if (S.assistOwn || d.assistbuy !== 'plat' || !pay(ASSIST_PLAT, 'plat')) return; S.assistOwn = 1; S.assist = { sk: 'logging', item: 'auto' }; const went = !S.on && assistFallback(false); save(); rTop(); if (view === 'shop') rShop(); openAssist(); sfx?.('hammer'); if (!went) toast('The AFK Assistant is ready'); return; }   // standing idle when you buy it: it starts right away
  if (d.restockbuy) { if (S.restockOwn || !pay(RESTOCK_PLAT, d.restockbuy)) return; S.restockOwn = 1; S.restock = { on: true, amount: 100, keep: 0 }; save(); rTop(); if (view === 'shop') rShop(); openRestock(); sfx?.('hammer'); toast('Auto-Restock is on'); return; }
  if (d.ason) { S.assist = { ...S.assist, on: d.ason === 'on' }; if (d.ason === 'on' && !S.on) assistFallback(false); save(); return openAssist(); }
  if (d.assk) { if (assistWhy(d.assk)) return; S.assist = { ...S.assist, sk: d.assk, item: 'auto' }; save(); return openAssist(); }
  if (d.asitem) { S.assist = { ...S.assist, item: d.asitem }; save(); return openAssist(); }
  if (d.rson) { S.restock = { ...S.restock, on: d.rson === 'on' }; save(); return openRestock(); }
  if (d.rsamt) { S.restock = { ...S.restock, amount: +d.rsamt }; save(); return openRestock(); }
  if (d.rskeep) { S.restock = { ...S.restock, keep: +d.rskeep }; save(); return openRestock(); }
  if (d.whetpick) { S.set.whet = d.whetpick; save(); rWhet(); return openWhet(); }
  if (d.sharpat) { S.set.sharpAt = +d.sharpat; save(); return openWhet(); }
  if (d.openwhet) return openWhet();
  if (d.sharpwith) { const w = wornWeapon('strength'); if (w && canSharpen(w) && sharpen(w, false, d.sharpwith)) { sfx?.('hammer'); toast(`${ITEMS[w].name} sharpened to 100%`); save(); rWhet(); rSegs(); rPanel(); checkQuest(); } if (!$('sheet').hidden && sheetId) { if (S.inv[sheetId] > 0) rSheet(); else closeSheet(); } return; }
  if (d.sharpnow) { const id = wornWeapon('strength'); if (id && sharpen(id)) { sfx?.('hammer'); toast(`${ITEMS[id].name} sharpened to 100%`); save(); rWhet(); rSegs(); checkQuest(); } return openWhet(); }
});

/* =========================================================
   0.1.86: Jewelcrafting and Faith screens (Dev accounts only for now)
   ========================================================= */
const bonusWord = { xp: 'XP', speed: 'speed', dbl: 'double drops', save: 'keep materials', acc: 'success', atk: 'Attack', def: 'Defense', luck: 'rare drops' };
const blessLine = i => { const b = BLESS[i.b]; return `${b.name} ${blessTxt(b, i.v)} (Faith ${i.L})`; };
function jewelText(id, sk, plain) {   // plain: without its inscribed blessing
  const it = ITEMS[id], jb = jewelBonus(it, sk), combat = isCombat(sk);
  const t = Object.entries(jb).map(([k, v]) => (k === 'atk' || k === 'def' || (k === 'acc' && combat)) ? `${k === 'acc' ? 'Accuracy' : bonusWord[k]} +${v}` : `+${pct(v)} ${bonusWord[k]}`);
  if (it.insc && !plain) t.push(blessLine(it.insc));
  return t.join(' · ');
}
const blessTxt = (b, v) => `+${+(v * 100).toFixed(1)}%`;
const blessLeft = () => { const c = blessCost(); return c ? (S.inv.favor || 0) / c : Infinity; };
/* a picture for each blessing: what it helps with */
const BLESS_IC = { scholar: 'journal', woodsman: 'skill-logging', miner: 'skill-mining', angler: 'skill-fishing', ironskin: 'wep-steel-shield', steady: 'skill-smithing', fury: 'skill-strength', wind: 'cooked-chicken', hearth: 'skill-cooking', keen: 'skill-dexterity', harvest: 'ore2-gold', fortune: 'platinum' };
const blessIc = id => `<img src="${BLESS_IC[id] ? `art/icons/${BLESS_IC[id]}` : isUi3() ? 'art/story/ui-blessing' : 'art/icons/skill-faith'}.webp" alt="" draggable="false">`;
const favLine = () => { const c = blessCost() * 60; return c ? `Blessings use ${fmt(c)} a minute · lasts about ${dur(blessLeft())}` : 'Offer bones or pray to earn more'; };
/* The three places for blessings: in use, free, or opening at a Faith level */
function blessSlotsHTML() {
  const L = lvl('faith').L, on = S.bless?.on || [], n = blessSlots(L);
  return `<div class="bslots">${[0, 1, 2].map(i => { const b = BLESS[on[i]];
    return b ? `<button class="bslot on" data-blessings="1" aria-label="${b.name} is active. Change blessings">${blessIc(b.id)}<b>${b.name}</b><small>${blessTxt(b, blessVal(b, L))} · ${b.d}</small></button>`
      : i < n ? '<button class="bslot free" data-blessings="1" aria-label="Free blessing slot. Choose a blessing"><i>+</i><b>Free slot</b><small>Tap to choose</small></button>'
      : `<div class="bslot lock"><i>${LOCK}</i><b>Locked</b><small>Faith level ${[1, 40, 70][i]}</small></div>`; }).join('')}</div>`;
}
function faithPanelHTML() {
  const fav = Math.floor(S.inv.favor || 0), prayed = S.bless?.prayed === dayKey();
  /* 0.1.90d: Pray, Inscribe and Blessings side by side; Blessings opens its list in a pop-up */
  return `<div class="card fpanel"><div class="favhead"><img src="art/icons/skill-faith.webp" alt="" draggable="false"><div><small>Total Favor Points</small><b data-favn>${fmt(fav)}</b><small data-favs>${favLine()}</small></div></div>
    <h4 class="bsh">Active blessings</h4>${blessSlotsHTML()}
    <div class="fpbtns three"><button class="btn ${prayed ? 'ghost' : 'gold'}" data-pray="1"${prayed ? ' disabled' : ''}>${prayed ? 'Prayed today' : 'Pray'}</button><button class="btn ghost" data-inscribe="1">Inscribe</button><button class="btn ghost" data-blessings="1">Blessings</button></div></div>`;
}
/* Favor goes down while blessings run: keep the number (and the slots, when it runs out) right */
setInterval(() => { try { const n = document.querySelector('[data-favn]'); if (!n || document.hidden || !n.getClientRects().length) return;
  const t = fmt(Math.floor(S.inv.favor || 0)), l = favLine(), s = document.querySelector('[data-favs]'); if (n.textContent !== t) n.textContent = t; if (s.textContent !== l) s.textContent = l;
  if (document.querySelectorAll('.fpanel .bslot.on').length !== (S.bless?.on || []).length) rSkill(); } catch (e) {} }, 1000);
let blessOpen = false;
function openBlessings() {
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false; blessOpen = true;
  const L = lvl('faith').L, on = S.bless?.on || [], slots = blessSlots(L), fav = Math.floor(S.inv.favor || 0);
  const rows = BLESSINGS.map(b => { const lock = L < b.lvl, act = on.includes(b.id), v = blessVal(b, L);
    return `<div class="card fbrow${act ? ' cur' : ''}${lock ? ' locked' : ''}"><span class="fbic">${blessIc(b.id)}</span><div><b>${b.name}</b><small>${dots(b.d, !lock && `<b class="fbv">${blessTxt(b, v)}</b> now`, `${b.cost} Favor/min`)}</small></div>
      ${lock ? `<span class="pill">Lv ${b.lvl}</span>` : `<button class="btn ${act ? 'ghost' : 'gold'}" data-bless="${b.id}"${!act && on.length >= slots ? ' disabled' : ''}>${act ? 'Stop' : 'Bless'}</button>`}</div>`; }).join('');
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic">${isUi3() ? '<img class="bagic bagimg" src="art/story/ui-blessing.webp" alt="">' : skillIcon(SKILL.faith)}</span><div><b>Blessings</b><small>${fmt(fav)} Favor Points</small></div><button class="btn ghost" data-close="1">Close</button></div><div class="bpips" aria-label="${on.length} of ${slots} slots in use">${[0, 1, 2].map(i => `<i class="${i < on.length ? 'on' : i < slots ? '' : 'lock'}"></i>`).join('')}<small>${on.length >= slots ? 'All your slots are in use. Stop one to change it' : `${slots - on.length} free slot${slots - on.length > 1 ? 's' : ''}`}</small></div><div class="list">${rows}</div>`;
  $('sheet').hidden = false;
}
let inscPick = null;
function openInscribe(pick) {
  sheetShop = false; sheetId = null; monId = null; nodeId = null; tqOpen = false; inscPick = pick || null;
  const L = lvl('faith').L, fav = Math.floor(S.inv.favor || 0);
  const pieces = Object.keys(S.inv).filter(id => S.inv[id] > 0 && ITEMS[id]?.jewel && !ITEMS[id].insc && spareOf(id) > 0);
  let body;
  if (!inscPick) body = pieces.length ? `<p class="sdesc">Pick a ring or amulet from your Inventory (not one you're wearing). Its blessing is always on, at ${JEWEL_METALS.map(m => `${Math.round(m.insc * 100)}% in ${m.name}`).join(' and ')} of the full blessing, fixed at your Faith level now.</p><div class="list">${pieces.map(id => `<button class="card foodrow" data-inscpick="${id}">${rIcon(id)}<div><b>${ITEMS[id].name}</b><small>${fmt(spareOf(id))} spare · ${fmt(JEWEL_METALS.find(m => m.k === ITEMS[id].jewel.metal).inscCost)} Favor</small></div></button>`).join('')}</div>`
    : '<p class="sdesc">You have no rings or amulets to inscribe. Make some with Jewelcrafting first.</p>';
  else { const it = ITEMS[inscPick], m = JEWEL_METALS.find(x => x.k === it.jewel.metal), can = fav >= m.inscCost;
    body = `<div class="card">${rIcon(inscPick)}<div><b>${it.name}</b><small>${dots(`Costs ${fmt(m.inscCost)} Favor`, `You have ${fmt(fav)}`)}</small></div></div><div class="list">${BLESSINGS.filter(b => L >= b.lvl).map(b => `<div class="card fbrow"><div><b>${b.name}</b><small>${dots(b.d, `<b class="fbv">${blessTxt(b, blessVal(b, L) * m.insc)}</b> always on`)}</small></div><button class="btn gold" data-inscdo="${inscPick}|${b.id}"${can ? '' : ' disabled'}>Inscribe</button></div>`).join('')}</div>`; }
  $('sheetBody').innerHTML = `<div class="shead"><span class="ic slotic">${skillIcon(SKILL.faith)}</span><div><b>Inscribe</b><small>Faith ${L} · ${fmt(fav)} Favor</small></div>${inscPick ? '<button class="btn ghost" data-inscback="1">Back</button>' : '<button class="btn ghost" data-close="1">Close</button>'}</div>${body}`;
  $('sheet').hidden = false;
}
document.addEventListener('click', e => {
  const d = e.target.closest('[data-pray],[data-bless],[data-blessings],[data-inscribe],[data-inscpick],[data-inscdo],[data-inscback]')?.dataset; if (!d) return;
  if (d.pray) { const r = pray(); if (r) { toast(`You prayed: +${fmt(r.fav)} Favor, +${fmt(r.xp)} Faith XP`); save(); rSkill(); rTop(); } return; }
  if (d.bless) { const on = S.bless.on, i = on.indexOf(d.bless); if (i >= 0) on.splice(i, 1); else if (on.length < blessSlots(lvl('faith').L)) { if (!(S.inv.favor > 0)) { toast('You need Favor first: offer bones'); return; } on.push(d.bless); }
    save(); rSkill(); if (S.on) restart(); if (blessOpen && !$('sheet').hidden) openBlessings(); return; }
  if (d.blessings) { openBlessings(); return; }
  if (d.inscribe) { blessOpen = false; openInscribe(); return; }
  if (d.inscback) { openInscribe(); return; }
  if (d.inscpick) { openInscribe(d.inscpick); return; }
  if (d.inscdo) { const [id, bid] = d.inscdo.split('|'), nid = inscribe(id, bid); if (nid) { save(); toast(`Inscribed: ${ITEMS[nid].name}`); sfx?.('hammer'); openInscribe(); rSkill(); } return; }
});
