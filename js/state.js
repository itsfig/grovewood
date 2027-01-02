/* =========================================================
   STATE AND RULES
   The player's save, levels, inventory, character equipment
   and the math for bonuses. No drawing or screens here.
   ========================================================= */

const KEY = 'grovewood.v2', OLD_KEY = 'grovewood.v1';

/* A brand-new player */
function fresh() {
  return {
    v: 2,
    born: Date.now(),                                 // when this save was started (Date joined in the Rankings)
    coins: 0,
    skills: Object.fromEntries(SKILLS.map(s => [s.id, { xp: 0 }])),
    inv: { axe_bronze: 1, sword_training: 1, shield_training: 1, }, // item id -> count
    load: {                                           // gear set per skill
      logging:   { mainHand: 'axe_bronze', head: null, body: null, waist: null },
      strength:  { mainHand: 'sword_training', offHand: 'shield_training', body: null, head: null },
      dexterity: { mainHand: null, body: null, head: null },
      spirit:    { mainHand: null, body: null, head: null },
      mining:    { mainHand: null, body: null, head: null },     // 0.1.58: the pickaxe is bought in Getting Started
      smithing:  { mainHand: null, body: null, head: null, hands: null },   // the hammer, knife and fishing net are bought in the Shop (0.1.55p)
      fishing:   { mainHand: null },
      fletching: { mainHand: null },
    },
    style: 'strength',                                // combat style picked on the Combat screen
    act: { skill: 'logging', action: 'normal' },     // what the character is doing
    on: false,                                       // 0.1.105c: a new player starts Logging themselves
    seen: 0,
    set: { float: true, fx: true, music: true, vol: .5, sfx: true, sfxVol: .7, song: 'vibrant', scene: true, guide: true, autoEat: true, eatAt: .2, food: 'auto' },
    seenUp: {},
    everHad: { axe_bronze: 1, sword_training: 1, shield_training: 1, },
    newItems: {},                                     // items not yet seen in the Inventory (see gotNew). 1: the tab shows it too, 2: only the item does
    locked: {},
    mail: {}, mailRead: {},                          // gifts claimed and messages opened (js/inbox.js)
    ach: {},                                          // achievement id -> 'done' (finished) or 'claimed'
    lastVer: '',
    last: {},                                        // what you last did in each skill (tree, rock, recipe...)
    rtab: {},
    rmetal: {},                                      // { all: material picked for the Weapons and Armor tabs }                                        // recipe tab each skill was left on
    mig: { rare45: 1, rare56: 1, rare61: 1, tshield79: 1, quests93: 1, alpha010: 1, retire141: 1, curve143: 1, nogear155: 1, gear170: 1, hlv155: 1, tent155: 1, gift157: 1, gift170: 1, gift182: 1, gift102: 1, quests158: 1, ...(CR_LIVE ? { hunt: 1 } : {}), ...(DEX_LIVE ? { hunt2: 1 } : {}), ach160: 1, q163: 1, hide199: 1 },                              // one-time save fixes already done
    title: 'alpha',                                        // chosen title id, or '' for none                                      // last version whose patch notes were shown                                       // items protected from selling                                       // upgrades the player has already looked at (clears red dots)
    stats: { played: 0, away: 0, since: Date.now(), acts: {}, targets: {}, coins: 0, sold: 0 },   // for the Statistics page
  };
}

/* Turn a save from the first prototype into the new format */
function migrate(d) {
  if (typeof regInsc === 'function') regInsc(d);   // 0.1.86: inscribed rings and amulets
  if (!d) return null;
  const n = fresh();
  n.coins = d.coins || 0;
  n.skills.logging.xp = d.xp || 0;
  n.on = d.on !== false;
  n.seen = d.seen || 0;
  n.set = { ...n.set, ...d.set };
  if (d.tree) n.act.action = d.tree;
  for (const k in d.bag || {}) if (d.bag[k]) n.inv['log_' + k] = d.bag[k];
  (d.owned?.axe || []).forEach(a => n.inv['axe_' + a] = 1);
  (d.owned?.outfit || []).forEach(o => n.inv['body_' + o] = 1);
  if (d.axe) n.load.logging.mainHand = 'axe_' + d.axe;
  if (d.outfit) n.load.logging.body = 'body_' + d.outfit;
  return n;
}

/* Fill in anything a save from an older version is missing */
/* The XP curve (defined before saves load, which convert old XP to it) */
const need = L => Math.round(30 * L ** 2.25);            // XP from level L to L+1 (0.1.43: steeper, so each new tier is clearly worth more XP per hour)
const needOld = L => Math.floor(40 * L ** 1.6);          // the curve before 0.1.43, to move saves over
function mergeSave(d) {
  if (navigator.userAgent !== 'server' && (d?.hid || d?.set?.dev)) { d.hid = 1; craftLinks(true); }   // a developer's save: what they're training may still be hidden from players
  if (typeof regInsc === 'function') regInsc(d);   // 0.1.99m: inscribed rings and amulets are made on demand, so they must exist before anything below drops items it doesn't know
  const f = fresh();
  const had = d.everHad || Object.fromEntries(Object.keys(d.inv || {}).filter(k => d.inv[k] > 0).map(k => [k, 1]));
  const n = { ...f, ...d, skills: { ...f.skills, ...d.skills }, inv: { ...f.inv, ...d.inv }, load: { ...f.load, ...d.load }, set: { ...f.set, ...d.set },
    stats: { ...f.stats, ...d.stats }, seenUp: { ...d.seenUp }, everHad: { ...f.everHad, ...had }, newItems: { ...d.newItems }, locked: { ...d.locked }, ach: { ...d.ach }, lastVer: d.lastVer || '' };
  /* 0.1.41: the Silver sword and shield, Iron helm and Chainmail are retired (full metal sets replace them): their full price is paid back */
  if (!n.mig?.retire141) {
    const RET = { sword_silver: ['Silver sword', 4000], shield_silver: ['Silver shield', 3000], str_helm: ['Iron helm', 200], str_chain: ['Chainmail', 500] };
    let back = 0; const names = [];
    for (const id in RET) if (n.inv[id] > 0) { back += RET[id][1] * n.inv[id]; names.push(RET[id][0]); }
    if (back) { n.coins = (n.coins || 0) + back; n.retired = { coins: back, names }; }
    n.mig = { ...n.mig, retire141: 1 };
  }
  /* 0.1.43: a steeper XP curve. Everyone keeps their level and how far into it they were */
  if (!n.mig?.curve143) {
    for (const sk in n.skills) {
      let x = n.skills[sk].xp || 0, L = 1; while (L < 200 && x >= needOld(L)) { x -= needOld(L); L++; }
      let nx = 0; for (let i = 1; i < L; i++) nx += need(i);
      n.skills[sk].xp = Math.round(nx + need(L) * (x / needOld(L)));
    }
    n.mig = { ...n.mig, curve143: 1 };
  }
  if (!d.born) delete n.born;
  /* 0.1.55y: new players pitch their own Tent as the first step of "Into the Hills". Older saves already had one (level 1),
     and the new quest goes in at step 16, so anyone past it moves along one */
  if (!n.mig?.tent155) { n.home = { ...n.home }; if (n.home.home == null) n.home.home = 1; if ((n.qstep || 0) >= 15) n.qstep = (n.qstep || 0) + 1; n.mig = { ...n.mig, tent155: 1 }; }
  /* 0.1.55t: Homestead buildings went from 3 tiers to levels. Each keeps the look it had: tier 1 is level 1, tier 2 level 10, tier 3 level 20 */
  /* 0.1.58: new quest lines (Getting Started 13, Arming Up 10, A Place to Call Home 5, Into the Hills 8).
     Old steps: Getting started 0-9, A Place to Call Home 10-14, Into the Hills 15-19 (tent first), 20 all done.
     Every skill stays open for older saves; questSkip() then skips what's already done in the first two lines. */
  if (!n.mig?.quests158) {
    const s = n.qstep || 0;
    n.qstep = s < 10 ? 0 : s === 10 ? 13 : s < 15 ? 23 + (s - 10) : s < 20 ? [28, 29, 30, 31, 35][s - 15] : 36;
    n.qbase = {}; n.skAll = 1; if (n.qstep < 23) n.qskip158 = 1;
    n.mig = { ...n.mig, quests158: 1 };
  }
  /* 0.1.63: Arming Up gained "Keep it sharp" after Head to toe (step 21). Anyone already past it moves up one,
     and gets the 25 Coarse whetstones the quest hands out */
  if (!n.mig?.q163) {
    if ((n.qstep || 0) >= 21) { n.qstep = (n.qstep || 0) + 1; n.inv = { ...n.inv, whet_coarse: (n.inv?.whet_coarse || 0) + 25 }; n.qGift = { ...n.qGift, a8s: 1 }; }
    n.mig = { ...n.mig, q163: 1 };
  }
  if (!n.mig?.hlv155) { for (const k in n.home || {}) n.home[k] = ({ 0: 0, 1: 1, 2: 10, 3: 20 })[n.home[k]] ?? n.home[k]; n.mig = { ...n.mig, hlv155: 1 }; }
  /* Weapons switched off for now (only swords): one in hand goes back in the Inventory and the best sword you can use goes on */
  if (ITEMS[n.load?.strength?.mainHand]?.disabled) {
    let strL = 1, x = n.skills?.strength?.xp || 0; while (strL < 200 && x >= need(strL)) { x -= need(strL); strL++; }
    const sw = Object.keys(ITEMS).filter(id => ITEMS[id].skill === 'strength' && ITEMS[id].slot === 'mainHand' && !ITEMS[id].disabled && n.inv[id] > 0 && (ITEMS[id].req || 1) <= strL)
      .sort((x, y) => (ITEMS[y].req || 0) - (ITEMS[x].req || 0))[0];
    n.load.strength.mainHand = sw || 'sword_training'; if (!sw) n.inv.sword_training = Math.max(1, n.inv.sword_training || 0);
  }   // older saves didn't keep a start date: the account's is used instead
  /* 0.1.55n: Ranged and Magic gear put away until Dexterity and Spirit are ready, and the Padded tunic retired.
     They were free starter gear, so nothing is paid back; any bought later (none can be yet) would be kept */
  if (!n.mig?.nogear155) {
    const gone = id => id === 'str_padded' || ((ITEMS[id]?.skill === 'dexterity' || ITEMS[id]?.skill === 'spirit') && ITEMS[id]?.slot && !ITEMS[id]?.cost);
    ['inv', 'everHad', 'newItems', 'locked', 'seenUp'].forEach(k => Object.keys(n[k] || {}).forEach(id => { if (gone(id)) delete n[k][id]; }));
    for (const sk in n.load) for (const sl in n.load[sk]) if (gone(n.load[sk][sl])) n.load[sk][sl] = null;
    n.mig = { ...n.mig, nogear155: 1 };
  }
  /* 0.1.70q: the Ranged and Magic gear players had bought goes too, until Dexterity and Spirit are here. Its full price is paid back.
     (Bows and arrows made in Fletching are materials, not gear: they stay) */
  if (!n.mig?.gear170) {
    const off = id => { const it = ITEMS[id]; return !!it?.slot && (it.skill === 'dexterity' || it.skill === 'spirit'); };
    let back = 0; const names = [];
    for (const id in n.inv) if (off(id) && n.inv[id] > 0 && ITEMS[id].cost > 0) { back += ITEMS[id].cost * n.inv[id]; names.push(ITEMS[id].name); }
    ['inv', 'everHad', 'newItems', 'locked', 'seenUp'].forEach(k => Object.keys(n[k] || {}).forEach(id => { if (off(id)) delete n[k][id]; }));
    for (const sk in n.load) for (const sl in n.load[sk]) if (off(n.load[sk][sl])) n.load[sk][sl] = null;
    if (back) { n.coins = (n.coins || 0) + back; n.retired = { coins: (n.retired?.coins || 0) + back, names: [...(n.retired?.names || []), ...names], why: 'later' }; }
    n.mig = { ...n.mig, gear170: 1 };
  }
  /* 0.1.99r: Troll hide is gone from the game. Anyone holding some is paid what it sold for */
  if (!n.mig?.hide199) {
    const back = 35 * Math.max(0, Math.floor(n.inv.troll_hide || 0)); delete n.inv.troll_hide;
    if (back) { n.coins = (n.coins || 0) + back; if (!n.retired) n.retired = { coins: back, names: ['Troll hide'], why: 'hide' }; }
    n.mig = { ...n.mig, hide199: 1 };
  }
  /* Drop items that no longer exist (old logging outfits and hats) and put the starter gear back where they were worn */
  ['inv', 'everHad', 'newItems', 'locked', 'seenUp'].forEach(k => Object.keys(n[k]).forEach(id => { if (!ITEMS[id]) delete n[k][id]; }));
  for (const sk in n.load) {
    const ld = n.load[sk] = { ...f.load[sk], ...n.load[sk] }, ok = new Set([...slotsOf(sk).map(s => s.id), 'ring', 'amulet']);
    for (const sl in ld) if (!ok.has(sl)) delete ld[sl];
    for (const sl in ld) if (ld[sl] && !ITEMS[ld[sl]]) { ld[sl] = f.load[sk]?.[sl] || null; if (ld[sl]) n.inv[ld[sl]] = Math.max(1, n.inv[ld[sl]] || 0); }
  }
  /* 0.1.109f: the Jeweler's gloves came off every time the game opened: back on, once, for anyone who has them */
  if (!n.mig?.jgloves109) { if (n.inv.jewel_gloves > 0) { n.load.jewel ||= {}; if (!n.load.jewel.hands) n.load.jewel.hands = 'jewel_gloves'; } n.mig = { ...n.mig, jgloves109: 1 }; }
  /* 0.0.45: the flannel and utility belt became rare drops, so take back the free ones */
  if (!d.mig?.rare45) {
    ['body_flannel', 'belt_utility'].forEach(id => ['inv', 'everHad', 'newItems', 'locked', 'seenUp'].forEach(k => delete n[k][id]));
    n.load.logging.body = null; n.load.logging.waist = null;
    n.mig = { ...d.mig, rare45: 1 };
  }
  /* 0.1.0 Alpha: everyone gets the Alpha Tester title shown (they can change it in Settings) */
  if (!n.mig?.alpha010) { if (!n.title) n.title = 'alpha'; n.mig = { ...n.mig, alpha010: 1 }; }
  if (n.title && !TITLES.some(t => t.id === n.title)) n.title = 'alpha';   // 0.1.103d: the titles became much harder to earn, so the old ones are gone
  /* 0.0.93: quests now count from when they start, so start Getting started over (coins already paid are kept) */
  if (!n.mig?.quests93) { n.qstep = 0; n.qbase = {}; n.mig = { ...n.mig, quests93: 1 }; }
  /* daggers can't be used with a shield any more: it goes back to the Inventory */
  if (n.load?.strength?.offHand && ITEMS[n.load.strength.mainHand]?.noShield) n.load.strength.offHand = null;
  /* 0.0.79: everyone gets the Training shield, worn if the shield slot was empty */
  if (!n.mig?.tshield79) {
    n.inv.shield_training = Math.max(1, n.inv.shield_training || 0);
    if (!n.load.strength.offHand) n.load.strength.offHand = 'shield_training';
    n.mig = { ...n.mig, tshield79: 1 };
  }
  /* 0.0.56: the same for the miner's overalls and mining helmet */
  if (!n.mig?.rare56) {
    ['mine_overalls', 'mine_helmet'].forEach(id => ['inv', 'everHad', 'newItems', 'locked', 'seenUp'].forEach(k => delete n[k][id]));
    n.load.mining.body = null; n.load.mining.head = null;
    n.mig = { ...n.mig, rare56: 1 };
  }
  if (typeof huntMove === 'function') huntMove(n);   // 0.1.113: The Hunter's Trade took a place in the middle of the stories (the save this device opens with is moved in js/content.js)
  /* Gear worn that no longer exists goes back to the starter tool (0.1.21b: the first fishing rods became nets, poles and harpoons) */
  for (const sk in n.load) for (const sl in n.load[sk]) { const id = n.load[sk][sl]; if (id && (!ITEMS[id] || !n.inv[id])) n.load[sk][sl] = f.load[sk]?.[sl] ?? null; }
  /* An action that no longer exists (the first fish) goes back to the skill's first one */
  const ok = (sk, id) => SKILL[sk]?.actions?.some(x => x.id === id && !x.soon);   // 0.1.42: Silver became Coming soon, so anyone on it moves to the skill's first action
  if (!ok(n.act?.skill, n.act?.action)) n.act = { skill: SKILL[n.act?.skill]?.actions?.length ? n.act.skill : 'logging', action: (SKILL[n.act?.skill]?.actions?.length ? SKILL[n.act.skill] : SKILL.logging).actions[0].id };
  for (const sk in n.last || {}) if (!ok(sk, n.last[sk])) delete n.last[sk];
  /* 0.0.61: and for the leather apron and forge goggles */
  if (!n.mig?.rare61) {
    ['smith_apron', 'smith_goggles'].forEach(id => ['inv', 'everHad', 'newItems', 'locked', 'seenUp'].forEach(k => delete n[k][id]));
    n.load.smithing.body = null; n.load.smithing.head = null;
    n.mig = { ...n.mig, rare61: 1 };
  }
  if (!n.set.song2) { if (!n.set.song || n.set.song === 'lanterns') n.set.song = 'whimsical'; n.set.song2 = 1; }   // 0.1.40: Whimsical Realm is the new default (Lanterns was the old one, so it moves over once; picks of other songs stay)
  if (!n.set.song3) { n.set.song = 'vibrant'; n.set.song3 = 1; }   // 0.1.117a: Vibrant Realm is the main song: everyone hears it once, then what they pick in Settings stays
  return n;
}
function loadSave() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY)) || migrate(JSON.parse(localStorage.getItem(OLD_KEY))); } catch (e) {}
  return d ? mergeSave(d) : fresh();
}
/* Backup codes: the save as text that can be pasted on any device */
const saveCode = () => 'GW1.' + btoa(unescape(encodeURIComponent(JSON.stringify(S))));
function readCode(code) {
  try {
    const t = code.trim().replace(/^GW1\./, '');
    const d = JSON.parse(decodeURIComponent(escape(atob(t))));
    return d && d.v === 2 && d.skills && d.inv ? mergeSave(d) : null;
  } catch (e) { return null; }
}
let S = loadSave();
let DEVSNAP = null;   // Dev Mode: the real progress, kept while you test. Nothing is saved until it's put back
/* Away log: the last 10 times the game was left and came back, shown in the Dev Menu, to find out what a phone really did */
function awayLog(msg) { try { const L = JSON.parse(localStorage.getItem('gw_awaylog') || '[]'); L.push([Date.now(), msg]); localStorage.setItem('gw_awaylog', JSON.stringify(L.slice(-10))); } catch (e) {} }
var devDmg = 1, devLuck = 1, devRegen = 1, devGod = false;   // Dev Mode boosts (the Developer menu sets them; they go back to normal when Dev Mode turns off)
var liveAt = 0, booted = false;
var awayFrom = 0;   // 0.1.99w: back, but the time away isn't counted yet (the account is being checked): saves keep the time you left, so closing the game now loses nothing
/* Weekly and monthly rankings: XP gained since the week (Monday 00:00 UTC) or month (the 1st, 00:00 UTC) started.
   S.rk keeps your totals at the start of each, set the first time the game runs in a new week or month */
const PRIZES = { week: [30, 20, 10], month: [120, 80, 40] };   // Platinum for 1st, 2nd and 3rd
const PER = {
  week: { start: (t = Date.now()) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7); }, next: s => s + 7 * 864e5, prev: s => s - 7 * 864e5 },
  month: { start: (t = Date.now()) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); }, next: s => { const d = new Date(s); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); }, prev: s => { const d = new Date(s); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1); } }
};
/* Period names, worked out the same way by the game and the server: weeks are counted from Monday 5 January 1970 (w2919...), months are year and month (m202612) */
const perId = (k, s) => { const d = new Date(s); return k === 'week' ? 'w' + Math.floor((s - 345600000) / 604800000) : 'm' + (d.getUTCFullYear() * 100 + d.getUTCMonth() + 1); };
const perOld = (k, s) => (k === 'week' ? 'w' : 'm') + new Date(s).toISOString().slice(0, 10).replace(/-/g, '');   // 0.1.55's names, carried over once
const perNow = k => perId(k, PER[k].start()), perPrev = (k, n = 1) => { let s = PER[k].start(); for (let i = 0; i < n; i++) s = PER[k].prev(s); return perId(k, s); };
const allXp = () => SKILLS.filter(s => s.actions && !s.soon).reduce((a, s) => a + (S.skills[s.id]?.xp || 0), 0);
/* 0.1.114: Crafting and Dexterity start counting when they come out. XP from before that isn't XP gained this week (cd: 1 once Crafting counts, 2 more for Dexterity; functions/rank.js does the same) */
const LATE = { crafting: 1, dexterity: 2 }, lateOn = () => (SKILL.crafting.actions ? 1 : 0) + (SKILL.dexterity.soon ? 0 : 2);
function rkLate(b) { const on = lateOn(); if ((b.cd || 0) === on) return; for (const k in LATE) { const d = (on & LATE[k] ? 1 : 0) - ((b.cd || 0) & LATE[k] ? 1 : 0); b.x += d * (S.skills[k]?.xp || 0); } b.cd = on; }
function rkBase() { if (typeof DEVSNAP !== 'undefined' && DEVSNAP) return; S.rk ||= {}; for (const k of ['week', 'month']) { const id = perNow(k); if (S.rk[k]?.id === perOld(k, PER[k].start())) S.rk[k].id = id; if (S.rk[k]?.id !== id) S.rk[k] = { id, x: allXp(), l: totalLvl(), cd: lateOn() }; rkLate(S.rk[k]); } }
const gained = k => { rkBase(); const b = S.rk?.[k]; return b && b.id === perNow(k) ? { x: Math.max(0, allXp() - b.x), l: Math.max(0, totalLvl() - b.l) } : { x: 0, l: 0 }; };
/* One copy of the game saves at a time on this device. The newest tab or window to open takes over; any other one pauses
   (a tab left in the background kept saving its older progress over the newer one) */
var TAB_ID = Math.random().toString(36).slice(2), tabAsleep = false;
function ownsTab() { try { const o = localStorage.getItem('gw_tab'); return !o || o === TAB_ID; } catch (e) { return true; } }
function tabSleep() {
  if (tabAsleep) return; tabAsleep = true; S.on = false;
  try { awayLog('Paused: the game was opened in another tab or window'); } catch (e) {}
  const d = document.createElement('div'); d.className = 'tabsleep';
  d.innerHTML = `<div class="tsbox"><b>IdleGlade is open somewhere else</b><p>It was opened in another tab or window on this device, so this one has paused. Your progress is safe in the newer one.</p><button class="btn gold" type="button">Play here instead</button></div>`;
  d.querySelector('button').onclick = () => location.reload();
  document.body.append(d);
}
try { localStorage.setItem('gw_tab', TAB_ID); } catch (e) {}
addEventListener('storage', e => { if (e.key === 'gw_tab' && e.newValue && e.newValue !== TAB_ID) tabSleep(); });   // booted: until the game has counted your time away on opening, saves keep the time you left
const totalXp = () => Object.values(S.skills || {}).reduce((a, k) => a + (k.xp || 0), 0);   // the last time the game actually ran a frame (a closed laptop can wake briefly and save without running the game)
function save() { if (DEVSNAP) return; if (tabAsleep || !ownsTab()) return tabSleep(); if (booted) rkBase(); /* in the background, or asleep with the lid shut, the time you left stays put */ if (booted) S.seen = awayFrom || (document.hidden && S.hiddenAt ? S.hiddenAt : liveAt && Date.now() - liveAt > 15000 ? liveAt : Date.now()); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

/* ---------- levels ---------- */
const MAX_LVL = 80;   // level cap for every skill (0.1.75: 80 with Starmetal; raised as new tiers arrive)
function lvlFrom(xp) { let L = 1, x = xp; while (L < MAX_LVL && x >= need(L)) { x -= need(L); L++; } return L >= MAX_LVL ? { L, into: 1, next: 1, max: true } : { L, into: x, next: need(L) }; }
const xpTo = L => { let t = 0; for (let i = 1; i < L; i++) t += need(i); return t; };   // total XP to reach level L
const lvl = (sk = S.act.skill) => lvlFrom(S.skills[sk]?.xp || 0);
const totalLvl = () => SKILLS.reduce((t, s) => t + lvl(s.id).L, 0);

/* ---------- current activity ---------- */
const skill = () => SKILL[S.act.skill];
const hidOn = () => CR_LIVE || !!(S.set?.dev || S.hid), dexOn = () => DEX_LIVE || !!(S.set?.dev || S.hid);   // skills still hidden from players: open for developers (S.hid: see setDev in js/cloud.js)
const action = () => skill().actions.find(a => a.id === S.act.action) || skill().actions[0];

/* ---------- character and equipment ---------- */
const loadout = (sk = S.act.skill) => S.load[sk] || (S.load[sk] = {});
const equippedItems = sk => Object.values(loadout(sk)).filter(id => id && ITEMS[id]).map(id => ITEMS[id]);
const isEquipped = id => ITEMS[id]?.jewel ? jewelWorn(id) > 0 : Object.values(loadout(ITEMS[id].skill)).includes(id);

/* Skilling bonuses from everything worn for a skill */
/* 0.1.110: XP for n goes at u XP each (bonuses b, the quick start included). A long time away can pass many levels, so the quick start fades along the way */
function quickSum(sk, n, u, b) {
  let L = lvl(sk).L, got = 0, left = n; const xp = S.skills[sk].xp || 0, base = b - quickAt(sk, L);
  while (left > 0 && L < QUICK_END) {
    const r = u * (base + quickAt(sk, L)), room = xpTo(L + 1) - xp - got; if (!(r > 0) || room >= left * r) return got + left * r;
    got += room; left -= room / r; L++;
  }
  return got + left * u * base;
}
function mods(sk = S.act.skill) {
  const m = { speed: 0, xp: 0, dbl: 0, acc: 0, save: 0 };
  equippedItems(sk).forEach(it => { if (!it.jewel) for (const k in it.mods || {}) m[k] = (m[k] || 0) + it.mods[k]; });
  if (typeof homeXp === 'function') m.xp += homeXp(sk);   // homestead building for this skill
  /* 0.1.86: rings, amulets and blessings, capped at +30% speed and +15% XP together (see the Faith and Jewelcrafting plan) */
  const f = faithFx(sk);
  m.xp += quickAt(sk, lvl(sk).L);   // 0.1.110: the quick start for low levels
  m.speed += Math.min(.30, f.speed); m.xp += Math.min(.15, f.xp); m.dbl += f.dbl; m.acc += f.acc; m.save += f.save;
  return m;
}
/* 0.1.86: what a ring or amulet gives in this skill (a fighting skill gets the gem's combat bonus) */
function jewelBonus(it, sk) {
  const j = it.jewel, G = JEWEL_GEMS[j.gem], M = JEWEL_METALS.find(x => x.k === j.metal), i = j.piece === 'ring' ? 0 : 1, out = {};
  const src = isCombat(sk) ? G.combat : G.skill;
  for (const k in src) { let key = k; if (k === 'dbl' && CRAFT_SKILLS.includes(sk)) key = 'save'; const v = src[k][i] * M.mult; out[key] = (out[key] || 0) + (key === 'atk' || key === 'def' || key === 'acc' && isCombat(sk) ? Math.round(v) : v); }
  return out;
}
/* Everything rings, amulets and blessings add for a skill: { speed, xp, dbl, acc, save } for skills,
   { cut, dmg, regen, accP } for fights, { gem, luck } for finds. A blessing that's both active and inscribed counts once (the stronger) */
function faithFx(sk = S.act.skill) {
  const f = { speed: 0, xp: 0, dbl: 0, acc: 0, save: 0, cut: 0, dmg: 0, regen: 0, accP: 0, gem: 0, luck: 0, atk: 0, def: 0, cacc: 0 };
  if (typeof BLESS === 'undefined') return f;
  const combat = isCombat(sk), best = {};
  for (const it of equippedItems(sk)) {
    if (!it.jewel) continue;
    const jb = jewelBonus(it, sk);
    for (const k in jb) { if (combat && k === 'acc') f.cacc += jb[k]; else if (k === 'atk' || k === 'def') f[k] += jb[k]; else if (k === 'luck') f.luck += jb[k]; else f[k] = (f[k] || 0) + jb[k]; }
    if (it.insc) best[it.insc.b] = Math.max(best[it.insc.b] || 0, it.insc.v);
  }
  const FL = lvl('faith').L;
  for (const id of S.bless?.on || []) if (BLESS[id] && FL >= BLESS[id].lvl) best[id] = Math.max(best[id] || 0, blessVal(BLESS[id], FL));
  for (const id in best) {
    const v = best[id], [kind, only] = BLESS[id].kind.split(':');
    if (only && only !== sk) continue;
    if (kind === 'xp') f.xp += v;
    else if (kind === 'speed' && !combat) f.speed += v;
    else if (kind === 'save' && CRAFT_SKILLS.includes(sk)) f.save += v;
    else if (kind === 'dbl' && GATHER_SKILLS.includes(sk)) f.dbl += v;
    else if (kind === 'acc' && !combat) f.acc += v;
    else if (kind === 'gem' && sk === 'mining') f.gem += v;
    else if (kind === 'luck') f.luck += v;
    else if (combat && (kind === 'cut' || kind === 'dmg' || kind === 'regen' || kind === 'accP')) f[kind] += v;
  }
  return f;
}
/* Combat stats from a gear set (ready for combat later) */
function stats(sk = S.act.skill) {
  const t = { atk: 0, def: 0, acc: 0 };
  equippedItems(sk).forEach(it => { for (const k in it.stats || {}) t[k] = (t[k] || 0) + it.stats[k]; });
  if (isCombat(sk)) { const f = faithFx(sk); t.atk += f.atk; t.def += f.def; t.acc += f.cacc; }   // 0.1.86: rings and amulets in a fighting slot
  return t;
}

const meetsReq = id => !!ITEMS[id]?.jewel || lvl(ITEMS[id].skill).L >= ITEMS[id].req;   // jewelry: anyone can wear it
/* 0.1.86: a ring or amulet goes on in any skill (sk), as many skills at once as you have copies */
const jewelWorn = id => Object.values(S.load || {}).reduce((t, l) => t + Object.values(l || {}).filter(x => x === id).length, 0);
const shieldless = id => !!(ITEMS[id]?.twoHand || ITEMS[id]?.noShield);   // two-handed weapons and daggers: no shield with them
function equip(id, sk) {
  if (!(S.inv[id] > 0) || !meetsReq(id) || ITEMS[id]?.disabled) return false; const it = ITEMS[id], ld = loadout(it.jewel ? sk || S.act.skill : it.skill);
  if (it.jewel) { if (ld[it.slot] === id) return true; if (jewelWorn(id) >= S.inv[id]) { if (typeof toast === 'function') toast(`All your ${it.name}s are worn in other skills`); return false; } ld[it.slot] = id; return true; }
  /* Two-handed weapons need both hands, and daggers are used without a shield: it comes off when one goes on, and can't go on while one is held */
  if (it.slot === 'offHand' && shieldless(ld.mainHand)) { const w = ITEMS[ld.mainHand]; if (typeof toast === 'function') toast(w.twoHand ? `Your ${w.name} needs both hands. Equip a sword or warhammer to use a shield` : `Daggers can't be used with a shield. Equip a sword or warhammer first`); return false; }
  if (shieldless(id) && ld.offHand) { ld.offHand = null; if (typeof toast === 'function') toast(it.twoHand ? 'Shield taken off: two-handed weapons need both hands' : 'Shield taken off: daggers can\'t be used with one'); }
  ld[it.slot] = id; return true;
}
/* Tools and bodies are always worn (equipping another swaps them); hats, belts and shields can be taken off in the Bag */
const removable = (slot, sk) => slot !== 'mainHand' && (slot !== 'body' || !!SKILL[sk]?.bareBody);
function unequip(sk, slot) { if (!removable(slot, sk)) return false; loadout(sk)[slot] = null; return true; }
function buy(id) { const it = ITEMS[id]; if (it.soon || it.noBuy || it.disabled || S.inv[id] > 0 || S.coins < it.cost || !meetsReq(id)) return false; S.coins -= it.cost; S.inv[id] = 1; gotNew(id); return true; }
/* Gear sells for half its shop price; free starter gear and anything you're wearing can't be sold */
/* 0.1.59: anything forged sells for what went into it x1.6 (the Smithing time on top), not half its old Shop price */
let FORGE_SELL = null;
const forgedSell = id => { if (!FORGE_SELL) { FORGE_SELL = {}; for (const a of SKILL.smithing.actions) if (a.drop && a.inputs && ITEMS[a.drop] && ITEMS[a.drop].type !== 'resource') FORGE_SELL[a.drop] = Math.round(Object.entries(a.inputs).reduce((t, [i, q]) => t + q * (ITEMS[i]?.value || 0), 0) * 1.6); } return FORGE_SELL[id]; };
const sellValue = id => ITEMS[id].noSell ? 0 : ITEMS[id].sell ? ITEMS[id].sell : ITEMS[id].type === 'resource' ? ITEMS[id].value : forgedSell(id) ?? Math.floor((ITEMS[id].cost || 0) / 2);
/* 0.1.63: spare copies can be sold even while one is worn (the one you wear stays) */
const spareOf = id => Math.max(0, (S.inv[id] || 0) - (ITEMS[id]?.jewel ? jewelWorn(id) : isEquipped(id) ? 1 : 0));
function sellGear(id) {
  if (!(spareOf(id) > 0) || !sellValue(id) || S.locked[id]) return false;
  const v = sellValue(id); S.inv[id] -= 1; soldOut(id); S.coins += v; S.stats.coins += v; S.stats.sold += 1; if (ITEMS[id].sell) S.stats.rareSold = (S.stats.rareSold || 0) + 1; return true;
}
/* 0.1.115d: things that come as more than one: Leather chaps ARE on, a Bronze helmet IS on (bass and Jeweler's loupe are one thing) */
const isMany = name => /s$/i.test(name) && !/(ss|bass)$/i.test(name);
const isAre = name => isMany(name) ? 'are' : 'is', itThem = name => isMany(name) ? 'them' : 'it';
/* 0.1.115c: NEW in the Inventory: the first time you get an item, and again when you had sold them all. Not for more of what you have, and not when you only used them up (ore, food, arrows) */
const soldOut = id => { if (!(S.inv[id] > 0)) (S.soldOut ||= {})[id] = 1; };
function gotNew(id) {
  if (!S.everHad[id] || S.soldOut?.[id]) { S.everHad[id] = 1; if (S.soldOut) delete S.soldOut[id]; if (ITEMS[id] && !ITEMS[id].offBag) S.newItems[id] = 1; }
  if (!(S.autoGearOwn && S.autoGear !== false) && betterGear(id) && typeof toast === 'function') toast(`${ITEMS[id].name} ${isAre(ITEMS[id].name)} better than what you're using. Equip ${itThem(ITEMS[id].name)} from your Inventory`);
}
/* Gear upgrades: outside combat you choose what to wear in the Bag, and the game points out anything better you own */
function gearScore(it) { return (it.rarity === 'legendary' ? 1e6 : 0) + (it.req || 1) * 1000 + (it.cost || 0) / 100; }
/* The tool a skill is missing, if any (0.1.55p: tools are bought or forged, not handed out).
   Fishing: each spot names its own. Logging, Mining, Smithing and Fletching use whatever is in the hand,
   and if that's gone, the best one you own is put there. Returns the item to get (the Shop's), or null */
const TOOL_SKILLS = { logging: 'axe_bronze', mining: 'pick_bronze', smithing: 'hammer_bronze', fletching: 'knife_bronze', crafting: 'needle_bone' };
function needTool(sk, a) {
  if (a?.tool) return S.inv[a.tool] > 0 ? null : a.tool;
  if (!TOOL_SKILLS[sk]) return null;
  const ld = S.load[sk] || (S.load[sk] = {}), cur = ld.mainHand;
  if (cur && S.inv[cur] > 0) return null;
  const best = Object.keys(ITEMS).filter(id => ITEMS[id].skill === sk && ITEMS[id].slot === 'mainHand' && S.inv[id] > 0 && meetsReq(id))
    .sort((x, y) => (ITEMS[y].req || 0) - (ITEMS[x].req || 0))[0];
  if (best) { ld.mainHand = best; return null; }
  return TOOL_SKILLS[sk];
}
const bySpot = it => it.slot === 'mainHand' && !!SKILL[it.skill]?.actions?.some(a => a.tool);   // Fishing tools: each spot picks its own
function betterGear(id) {
  const it = ITEMS[id];
  if (!it?.slot || it.disabled || !SKILL[it.skill]?.gear || bySpot(it) || !(S.inv[id] > 0) || !meetsReq(id) || isEquipped(id)) return false;
  const cur = ITEMS[loadout(it.skill)[it.slot]];
  if (it.wkind && cur?.wkind && it.wkind !== cur.wkind) return false;   // a different kind of weapon is a choice, not an upgrade
  if (it.slot === 'offHand' && shieldless(loadout(it.skill).mainHand)) return false;   // no shield with this weapon
  return !cur || gearScore(it) > gearScore(cur);
}
const gearUpgrades = () => Object.keys(S.inv).filter(betterGear);
/* Bag space: each different item takes one space; more of something you already have always fits */
const bagCap = () => S.bagCap || BAG_CAP;
const bagUsed = () => Object.keys(S.inv).filter(id => S.inv[id] > 0 && ITEMS[id] && !ITEMS[id].offBag).length;   // offBag: kept with your items but not shown there and takes no space (Favor)
/* Away (the game closed): everything you earned is kept, even past your space; once back you can go over but get nothing new until there's room */
let afkGrant = false;
function addItem(id, n, force) {   // force: always fits (rare finds are never lost to a full Bag)
  if (ITEMS[id]?.coin) { S.coins += n; S.stats.coins += n; const g = S.stats.got || (S.stats.got = {}); g[id] = (g[id] || 0) + n; return n; }   // 0.1.100: coins from Pickpocketing
  if (!force && !afkGrant && !(S.inv[id] > 0) && bagUsed() >= bagCap()) { if (typeof bagFull === 'function') bagFull(id); return 0; }   // full: a new kind of item is left behind (Dev Mode too, so it can be tested; the Dev Menu's own Give always fits)
  S.inv[id] = (S.inv[id] || 0) + n; gotNew(id);
  if (S.stats) { const g = S.stats.got || (S.stats.got = {}); g[id] = (g[id] || 0) + n; }   // 0.1.92: every item ever gained, for quests (bones, gems)
  return n;
}
function sell(id) { if (id === 'hunter_quiver') return 0; const n = S.inv[id] || 0; S.coins += n * ITEMS[id].value; S.stats.coins += n * ITEMS[id].value; S.stats.sold += n; S.inv[id] = 0; if (n) soldOut(id); return n; }

/* ---------- 0.1.118a: more to count for Game Stats (js/stats.js) ---------- */
const tally = (k, n = 1) => { S.stats[k] = (S.stats[k] || 0) + n; };
const ateSome = (id, n) => { if (n > 0) { tally('ate', n); tally('healed', n * ITEMS[id].heal); } };
/* Seconds spent on each skill. Saves from before this start with a guess from everything they've done, never more than their time in the game */
function skSecs() {
  const st = S.stats; if (st.secs) return st.secs; const o = {}, dex = st.dexT || {}, tg = st.targets || {}; let sum = 0;
  for (const s of SKILLS) {
    let t = 0;
    if (s.group === 'combat') t = (st.acts?.[s.id] || 0) * 14;
    else for (const a of s.actions || []) t += (tg[a.id] || 0) * (a.swings || 3) * 1.1 / Math.max(.2, a.base == null ? 1 : (a.base + a.max) / 2);
    if (t) { o[s.id] = t; sum += t; }
  }
  const all = (st.played || 0) + (st.away || 0), k = sum > all ? all / sum : 1; for (const id in o) o[id] = Math.round(o[id] * k);
  st.secsAt = Date.now(); return (st.secs = o);
}
const addSecs = (sk, n) => { const o = skSecs(); o[sk] = (o[sk] || 0) + n; };

/* ---------- action timing and rewards ---------- */
const devK = () => typeof devSpeed === 'number' ? devSpeed : 1;   // dev panel speed boost
/* seconds per swing; in combat, the weapon's attack speed */
const swingOwn = (sk = S.act.skill) => (isCombat(sk) ? weaponSpd(sk) : 1.1 / (1 + mods(sk).speed)) / devK();
const evFast = sk => isCombat(sk) || typeof evShare !== 'function' ? 1 : 1 + EV_FAST * evShare('fast', sk);   // 0.1.114: some events make a skill faster
const swingT = (sk = S.act.skill) => swingOwn(sk) / evFast(sk);

/* ---------- COMBAT ----------
   Attack:   from your style's level (+5 at Lv 1 up to +90 at Lv 90), scaled by weapon speed so
             fast and slow weapons get the same bonus per second, plus the weapon's own Attack.
   Damage:   1 + Attack x 0.5 per hit.
   Accuracy: 5, +2.5 per Dexterity level and +1 per level of your style (both above Lv 1), plus gear.
   Hit chance: Accuracy / (Accuracy + monster Evasion / 2), kept between 5% and 95%.
   Defense:  from your style's level (same as Attack) plus armor. Each point takes 0.25% off
             monster damage, up to 75%.
   Health:   100, +10 per level. Comes back 0.75% a second while fighting, 5% a second while resting. */
const lvlBonus = sk => Math.round(5 + (lvl(sk).L - 1) * 85 / 89);
const weaponSpd = (sk = S.act.skill) => ITEMS[loadout(sk).mainHand]?.spd || 1;
const attackOf = (sk = S.act.skill) => Math.round(lvlBonus(sk) * weaponSpd(sk)) + stats(sk).atk + ammoAtk(sk);
/* Damage: each hit rolls between 25% of max and max. Max is 1.6x (1 + Attack x 0.5), so the
   average hit at Spirit 1 matches that. Spirit tilts rolls toward the top: the roll is u^(1/n)
   with n going from 1 at Spirit 1 to 4 at Spirit 90 (average 50% of the range up to 80%). */
const DMG_FLOOR = .25, DMG_MAX = 1.6;
/* 0.1.62 weapon durability. A metal weapon loses 50% over an hour of fighting (training gear never wears).
   Full damage down to 50%, then it falls in a line to 25% damage at 0%. Whetstones bring it back to 100%. */
const WEAR_PER_SEC = 50 / 3600;
const WHETS = ['whet_coarse', 'whet_slate', 'whet_diamond', 'whet_ember', 'whet_star'];
const weapMetal = id => (/_(bronze|iron|steel|mith|ebony|moon|ember|star)$/.exec(id || '') || [])[1];
const wornWeapon = (sk = 'strength') => { const id = S.load?.[sk]?.mainHand; return id && ITEMS[id] && ITEMS[id].type !== 'tool' && ITEMS[id].skill !== 'dexterity' && weapMetal(id) && SKILL[sk]?.group === 'combat' ? id : null; };
const dura = id => S.dura?.[id] ?? 100;
const duraK = d => d >= 50 ? 1 : .25 + .75 * Math.max(0, d) / 50;
let wearOverride = null;   // while away: the average damage over the whole stretch
const wearK = (sk = S.act.skill) => { if (wearOverride != null) return wearOverride; const id = wornWeapon(sk); return id ? duraK(dura(id)) : 1; };
const sharpAt = () => S.set?.sharpAt ?? .5;
/* whetstones that fit this weapon and that your Strength level allows, best first */
const stonesFor = id => WHETS.filter(w => ITEMS[w].whet.metals.includes(weapMetal(id)) && lvl('strength').L >= ITEMS[w].whet.req).reverse();
const pickStone = id => { const ok = stonesFor(id), pick = S.set?.whet; if (pick && pick !== 'auto' && ok.includes(pick) && S.inv[pick] > 0) return pick; return ok.find(w => S.inv[w] > 0) || null; };
let awayNotes = [];   // things that happened while away (sharpening, Auto-Restock, the AFK Assistant): shown in Welcome back
const awayBuys = {};   // Auto-Restock while away, added up per item: { id: { n, c } }
/* the notes so far, with Auto-Restock's purchases added up into one line per item */
const buyLines = buys => Object.entries(buys || {}).map(([id, b]) => `Auto-Restock bought ${fmt(b.n)} ${b.n > 1 ? (ITEMS[id].pl || ITEMS[id].name) : ITEMS[id].name} for ${fmt(b.c)} coins`);
/* move the notes and purchases so far into a Welcome back report (purchases add up per item) */
function takeAwayNotes(into) {
  into.notes = [...(into.notes || []), ...awayNotes]; awayNotes = [];
  into.buys ||= {}; for (const k in awayBuys) { const b = into.buys[k] || (into.buys[k] = { n: 0, c: 0 }); b.n += awayBuys[k].n; b.c += awayBuys[k].c; delete awayBuys[k]; }
  return into;
}
function sharpen(id, quiet, stone) {   // stone: use this one
  let st = stone && S.inv[stone] > 0 && stonesFor(id).includes(stone) ? stone : pickStone(id);
  if (!st) { const best = stonesFor(id).find(w => typeof SHOP !== 'undefined' && SHOP.some(e => e.id === w)); if (best && autoBuy(best, quiet)) st = pickStone(id); }
  if (!st) return null;
  S.inv[st] -= 1; (S.dura ||= {})[id] = 100; S.stats.sharpened = (S.stats.sharpened || 0) + 1;
  return st;
}
/* wear the weapon for sec seconds of fighting, sharpening when it drops to the chosen point */
function wearTick(sec, sk = S.act.skill, quiet) {
  const id = wornWeapon(sk); if (!id || !(sec > 0)) return null;
  const d = Math.max(0, dura(id) - WEAR_PER_SEC * sec); (S.dura ||= {})[id] = d;
  const st = d <= sharpAt() * 100 ? sharpen(id, quiet) : null;
  if (st) { delete S.dullWarn; if (!(S.inv[st] > 0) && !stonesFor(id).some(w => S.inv[w] > 0)) wearWarn(id, quiet, `That was your last whetstone for your ${ITEMS[id].name.toLowerCase()}. Buy more in the Shop before it goes dull.`); }
  else if (d < 50 && S.dullWarn !== id) wearWarn(id, quiet, `Your ${ITEMS[id].name.toLowerCase()} ${isAre(ITEMS[id].name)} dull (${Math.floor(d)}%) and you have no whetstone for it: your damage is dropping. Buy whetstones in the Shop.`, true);
  return st;
}
/* 0.1.63: say so once when a weapon goes dull with nothing to sharpen it, or the last whetstone is used */
function wearWarn(id, quiet, msg, dull) {
  if (dull) S.dullWarn = id;
  if (quiet) awayNotes.push(msg); else if (typeof toast === 'function') toast(msg);
}
/* away: wear minute by minute, and return the average damage factor over the stretch */
function wearSim(sec, sk = S.act.skill) {
  const id = wornWeapon(sk); if (!id) return 1;
  let t = 0, k = 0, n = 0;
  while (t < sec) { const step = Math.min(60, sec - t); k += duraK(dura(id)) * step; if (wearTick(step, sk, true)) n++; t += step; }
  if (n) awayNotes.push(`Sharpened your ${ITEMS[id].name.toLowerCase()} ${n} time${n > 1 ? 's' : ''}`);
  return sec ? k / sec : 1;
}
/* 0.1.62 Auto-Restock (an upgrade): buys bait and whetstones when they run out, a set amount at a time,
   never spending below the coins you chose to keep */
function autoBuy(id, quiet) {
  if (!S.restockOwn || S.restock?.on === false || typeof shopCost !== 'function') return 0;
  const e = SHOP.find(x => x.id === id); if (!e) return 0;
  const want = S.restock?.amount || 100, keep = S.restock?.keep || 0;
  let packs = Math.max(1, Math.ceil(want / e.pack));
  while (packs > 0 && S.coins - shopCost(e, packs) < keep) packs--;
  if (!packs) { if (!quiet && typeof toast === 'function') toast(`Auto-Restock: not enough coins to buy ${ITEMS[id].pl || ITEMS[id].name}`); return 0; }
  const cost = shopCost(e, packs), n = packs * e.pack;
  S.coins -= cost; S.inv[id] = (S.inv[id] || 0) + n; S.stats.restock = (S.stats.restock || 0) + cost;
  if (quiet) { const b = awayBuys[id] || (awayBuys[id] = { n: 0, c: 0 }); b.n += n; b.c += cost; }
  else if (typeof toast === 'function') toast(`Auto-Restock: bought ${fmt(n)} ${ITEMS[id].pl || ITEMS[id].name} for ${fmt(cost)} coins`);
  return n;
}
/* bait for a recipe that ran out (bait only: other materials are never bought) */
const BAITS = ['worm_bait', 'fish_bait'];
/* 0.1.106b: whether Auto-Restock can buy more of it (nothing is bought here) */
const canRestock = a => { const need = Object.keys(a.inputs || {}).filter(id => BAITS.includes(id) && (S.inv[id] || 0) < a.inputs[id]);
  return !!S.restockOwn && S.restock?.on !== false && typeof shopCost === 'function' && need.length > 0 && need.every(id => { const e = SHOP.find(x => x.id === id); return !!e && S.coins - shopCost(e, 1) >= (S.restock?.keep || 0); }); };
function restockFor(a, quiet) {
  const need = Object.keys(a.inputs || {}).filter(id => BAITS.includes(id) && (S.inv[id] || 0) < a.inputs[id]);
  return need.length && need.every(id => autoBuy(id, quiet) > 0);
}
/* 0.1.103c: Ebony gear is made for the Ebony Castle. Only in there, an Ebony weapon hits 10% harder and each piece of
   Ebony armor takes another 1.5% off the damage you take: better than Moonsilver there, about level with Emberforged.
   (a: who you're fighting. Leave it out for your damage anywhere else) */
const EB_DMG = .10, EB_CUT = .015;
const inDungeon = a => !!a && (a.dun || DUN_FOES.includes(a));
function castleFx(a, sk = S.act.skill) {
  if (!inDungeon(a)) return { dmg: 0, cut: 0, n: 0 };
  const l = S.load?.[sk] || {}, n = Object.keys(l).filter(k => k !== 'mainHand' && EBONY_GEAR.includes(l[k])).length;
  return { dmg: EBONY_GEAR.includes(l.mainHand) || l.mainHand === 'xbow_ebony' ? EB_DMG : 0, cut: n * EB_CUT, n };
}
const maxHit = (sk = S.act.skill, a) => Math.max(1, Math.round((1 + attackOf(sk) * .5) * DMG_MAX * devDmg * wearK(sk) * (1 + faithFx(sk).dmg) * (1 + castleFx(a, sk).dmg)));   // 0.1.86: Battle Fury
const minHit = (sk = S.act.skill, a) => Math.max(1, Math.round(maxHit(sk, a) * DMG_FLOOR));
const luckN = () => 1 + 3 * (lvl('spirit').L - 1) / 89;
const avgHit = (sk = S.act.skill, a) => { const lo = minHit(sk, a), hi = maxHit(sk, a), n = luckN(); return lo + (hi - lo) * n / (n + 1); };
const rollHit = (sk = S.act.skill, a) => { const lo = minHit(sk, a), hi = maxHit(sk, a); return Math.min(hi, lo + Math.floor((hi - lo + 1) * Math.pow(Math.random(), 1 / luckN()))); };
/* Critical hits: chance 5% +0.25% per Dexterity level (27.5% at 90), plus gear `crit`;
   damage 150% +1% per Spirit level (239% at 90), plus gear `critDmg`. A crit multiplies the rolled hit. */
const critChance = (sk = S.act.skill) => Math.min(1, .05 + .0025 * (lvl('dexterity').L - 1) + (stats(sk).crit || 0));
const critMult = (sk = S.act.skill) => 1.5 + .01 * (lvl('spirit').L - 1) + (stats(sk).critDmg || 0);
const avgDmg = (sk = S.act.skill, a) => avgHit(sk, a) * (1 + critChance(sk) * (critMult(sk) - 1));   // average per landed hit, crits included
const dmg = avgDmg;   // older callers: the average hit
const accuracyOf = (sk = S.act.skill) => (5 + 2.5 * (lvl('dexterity').L - 1) + (lvl(sk).L - 1) + stats(sk).acc) * (1 + faithFx(sk).accP);   // 0.1.86: Keen Eye
const hitChance = (a, sk = S.act.skill) => { const ac = accuracyOf(sk); return Math.min(.95, Math.max(.05, ac / (ac + (a.evade || 0) / 2))); };
const defenseOf = (sk = S.act.skill) => lvlBonus(sk) + stats(sk).def;
/* Damage taken off (0.1.55r): gear Defense with diminishing returns, G / (G + 100), so a full set of
   Bronze takes off ~9%, Iron ~17%, Steel ~23%, Moonsilver ~38%, Emberforged ~44%; plus 0.25% per point of level Defense
   (up to ~22% at level 90). Never more than 75% in all */
const GEAR_DEF_K = 100;
const gearCut = (sk = S.act.skill) => { const g = Math.max(0, stats(sk).def); return g / (g + GEAR_DEF_K); };
const dmgCut = (sk = S.act.skill) => Math.min(.75, gearCut(sk) + lvlBonus(sk) * .0025 + faithFx(sk).cut);   // 0.1.86: Iron Skin
const cutFrom = (a, sk = S.act.skill) => Math.min(.75, dmgCut(sk) + castleFx(a, sk).cut);
const maxHp = (sk = S.act.skill) => 100 + 10 * (lvl(sk).L - 1);
/* Your health belongs to the style you fight with (also while that fight is paused), or else the one you looked at last */
const hpStyle = () => SKILL[S.act?.skill]?.group === 'combat' ? S.act.skill : S.style || 'strength';
const hpMax = () => maxHp(hpStyle());
/* Do something else now. A style with other levels has more or less health: you stay as hurt as you were */
function setAct(o) { const was = hpStyle(), m = hpMax(); S.act = o; if (hpStyle() !== was) S.hp = Math.min(1, (S.hp || 0) / m) * hpMax(); }
/* Damage a monster's attack does to you, on average (0.1.55q: not rounded, so every point of Defense counts).
   A landed hit rounds up or down by chance: 1.6 hits for 2 six times in ten and for 1 the rest */
const monHit = (a, sk = S.act.skill) => devGod ? 0 : a.hit * (1 - cutFrom(a, sk));
const monHitRoll = (a, sk = S.act.skill) => { const x = monHit(a, sk); return Math.floor(x) + (Math.random() < x % 1 ? 1 : 0); };
const REGEN_FIGHT = .004, REGEN_REST = .05;   // 0.1.85: healing while fighting was .0075 (monsters also hit about 1.5x harder)
/* Health lost per second fighting a monster, after healing (0 or less: you can fight it forever) */
/* 0.1.85a: you heal faster against monsters below your level: +10% for each level you're above it, up to 4x.
   Monsters near your level call for food; ones well below you (about 12-15 levels with armor for your level) don't */
/* 0.1.103b: but never in a dungeon, where food always matters */
const regenK = (a, sk = S.act.skill) => (1 + (inDungeon(a) ? 0 : Math.min(3, Math.max(0, lvl(sk).L - (a?.mlvl || a?.lvl || 1)) / 10))) * (1 + faithFx(sk).regen);   // 0.1.86: Second Wind
/* 0.1.85b: less XP from monsters well below your level: full XP up to 10 levels below, then 5% less for each level more,
   down to half at 20 or more below. Monsters you can idle safely give less; fighting ones nearer your level (with food) pays */
/* 0.1.103d: never in a dungeon, since healing doesn't grow there either and you always need food */
const xpGapK = (a, sk = S.act.skill) => !a?.hp || inDungeon(a) ? 1 : Math.max(.5, Math.min(1, 1 - (lvl(sk).L - (a.mlvl || a.lvl || 1) - 10) * .05));
const drainOf = (a, sk = S.act.skill) => monHit(a, sk) / a.spd - maxHp(sk) * REGEN_FIGHT * regenK(a, sk) * devRegen;
/* Average seconds to beat a monster: hits needed, divided by the chance each one lands */
const RESPAWN = 1;   // seconds before a beaten monster comes back
const killTime = (a, sk = S.act.skill) => Math.max(1, a.hp / avgDmg(sk, a) + .5) / hitChance(a, sk) * weaponSpd(sk) + RESPAWN;   // hits needed on average (+0.5 for overkill on the last one)
/* Fight for `sec` game-seconds without watching: how many kills, health left, and whether you got knocked out */
function fightFor(a, sec, sk = S.act.skill) {
  const d = drainOf(a, sk), max = maxHp(sk), low = max * eatAt();
  let t = sec, died = false, ate = {};
  if (d > 0) {
    /* Health that can be lost before eating kicks in, then food tops you back up, best first */
    const lost = d * sec, spare = Math.max(0, S.hp - low);
    if (lost > spare) ate = eatUp(lost - spare);
    const healed = Object.entries(ate).reduce((t2, [id, n]) => t2 + n * ITEMS[id].heal, 0);
    const tDie = (S.hp + healed) / d;
    if (tDie < sec) { t = tDie; died = true; }
    return { kills: Math.floor(t / killTime(a, sk)), hp: died ? 0 : Math.min(max, S.hp + healed - d * t), died, t, ate };
  }
  return { kills: Math.floor(t / killTime(a, sk)), hp: Math.min(max, S.hp - d * t), died, t, ate };
}
/* ---------- BOWS AND AMMO (0.1.112) ----------
   Every shot uses one arrow (bows) or bolt (crossbows), and its Attack is added to the bow's. The best one your Dexterity level
   allows is used first, or the one you picked (S.set.ammo). When it runs out the next best takes over; with none left the fight stops. */
const ammoKind = () => ITEMS[S.load?.dexterity?.mainHand]?.wkind === 'crossbow' ? 'bolt' : 'arrow';
const ammoMetal = id => (id || '').split('_').pop();
const ammoReq = id => FORGE_METALS.find(m => m.k === ammoMetal(id))?.req || 1;
const ammoAll = (kind = ammoKind()) => Object.keys(AMMO_ATK).reverse().map(k => `fl_${kind}_${k}`);
function ammoNow() {
  const kind = ammoKind(), L = lvl('dexterity').L, ok = ammoAll(kind).filter(id => S.inv[id] > 0 && L >= ammoReq(id)), pick = S.set?.ammo?.[kind];
  return ok.includes(pick) ? pick : ok[0] || null;
}
/* the ones you picked ran out: back to using the best first */
const ammoGone = id => { const k = ammoKind(); if (!(S.inv[id] > 0) && S.set?.ammo?.[k] === id) S.set.ammo = { ...S.set.ammo, [k]: 'auto' }; };
const ammoAtk = sk => sk === 'dexterity' ? AMMO_ATK[ammoMetal(ammoNow())] || 0 : 0;
/* why an archer can't fight right now: '' if they can */
const archerWhy = (sk = S.act.skill) => sk !== 'dexterity' ? '' : !ITEMS[S.load?.dexterity?.mainHand]?.wkind ? 'bow' : !ammoNow() ? ammoKind() : '';
/* Shots a second in a long fight: none while a beaten monster is coming back */
const shotRate = (a, sk = S.act.skill) => { const t = killTime(a, sk); return (t - RESPAWN) / weaponSpd(sk) / t; };
/* 0.1.113: the Hunter's Quiver: the share of your shots that come back, and how fast arrows really go with it */
const quiverUp = () => Math.max(0, Math.min(QUIVER_PRICES.length, Math.floor(S.quiver) || 0));
const quiverBack = () => S.inv.hunter_quiver > 0 ? QUIVER_BACK[quiverUp()] : 0;
/* The style to fight with for materials: an archer with no bow or nothing left to shoot uses Strength */
const matStyle = () => { const st = S.style && !SKILL[S.style]?.soon ? S.style : 'strength'; return st === 'dexterity' && archerWhy('dexterity') ? 'strength' : st; };
const ammoBack = () => { const q = quiverBack(); return q + (1 - q) * .5 * evOf('ammo', 'dexterity'); };   // an event gives half of the rest back
const ammoRate = (a, sk) => shotRate(a, sk) * (1 - ammoBack());
/* fightFor, using up ammo. An archer stops early when the arrows in use run out (fightRun carries on with the next best) */
function fightPart(a, sec) {
  if (S.act.skill !== 'dexterity') return fightFor(a, sec);
  if (archerWhy()) return { kills: 0, hp: S.hp, died: false, t: 0, ate: {}, out: true };
  const id = ammoNow(), r = ammoRate(a), can = S.inv[id] / r, f = fightFor(a, Math.min(sec, can)), n = f.t >= can - 1e-6 ? S.inv[id] : Math.min(S.inv[id], Math.floor(f.t * r + Math.random()));
  S.inv[id] -= n; ammoGone(id); f.shots = { [id]: n }; S.stats.shots = (S.stats.shots || 0) + Math.round(f.t * shotRate(a)); return f;
}
/* ---------- THE DUNGEON (0.1.101, see DUNGEONS in data.js) ---------- */
const dunState = () => S.dun ||= { room: 0, k: 0, hp: 0 };
/* On to the next room once everyone in this one is beaten (after the king, back to the gate). Says whether you moved */
function dunSettle() { const d = dunState(); if (d.k < dunAt().n) return false; d.room = (d.room + 1) % DUN_ROOMS.length; d.k = 0; d.hp = 0; return true; }
function dunReset() { S.dun = { room: 0, k: 0, hp: 0 }; }
/* Beaten: counted for the room, and for the runs when it was the king (grant calls this) */
function dunCount(n) { const d = dunState(), f = dunFoe().id, was = d.k; d.k += n; d.hp = 0; if (was < dunAt().n && d.k >= dunAt().n) { const r = S.stats.dunRooms ||= {}; r[d.room] = (r[d.room] || 0) + 1; } S.stats.targets[f] = (S.stats.targets[f] || 0) + n; if (f === 'eb_king') S.stats.targets.ebony = (S.stats.targets.ebony || 0) + n; }
/* A whole run on average: seconds, XP, and health lost */
function dunRun(sk = S.act.skill) { const o = { t: 0, x: 0, lost: 0 }; for (const r of DUN_ROOMS) { const f = foeOf(r), t = killTime(f, sk) * r.n; o.t += t; o.x += f.xp * xpGapK(f, sk) * r.n; o.lost += Math.max(0, drainOf(f, sk)) * t; } return o; }
/* Fight for a while without watching, and collect what it gave: { f: as fightFor, r: as grant }. The castle goes room by room;
   runs: stop after this many finished runs */
function fightRun(a, sec, runs = Infinity) {
  if (!a.dun && S.act.skill !== 'dexterity') { const f = fightFor(a, sec); S.hp = f.hp; return { f, r: f.kills ? grant(a, f.kills) : null }; }
  const f = { kills: 0, hp: S.hp, died: false, t: 0, ate: {}, shots: {} }, R = { n: 0, x: 0, up: 0, from: lvl(S.act.skill).L, extra: [], plat: 0 }, got = {}, run0 = S.stats.targets.ebony || 0, done = () => (S.stats.targets.ebony || 0) - run0;
  const took = x => { S.hp = x.hp; f.t += x.t; for (const id in x.ate) f.ate[id] = (f.ate[id] || 0) + x.ate[id]; for (const id in x.shots) f.shots[id] = (f.shots[id] || 0) + x.shots[id]; };
  const gave = k => { const r = grant(a, k); f.kills += k; R.x += r.x; R.plat += r.plat || 0; if (r.up) R.up = r.up; for (const e of [{ id: r.drop, n: r.n }, ...r.extra]) got[e.id] = (got[e.id] || 0) + e.n; };
  if (!a.dun) for (let left = sec, i = 0; left > .01 && i < 20; i++) {   // an archer anywhere else: one stretch for each kind of ammo
    const x = fightPart(a, left); took(x); left -= x.t; if (x.kills) gave(x.kills);
    if (x.died) { f.died = true; break; } if (x.out) { f.out = true; break; }
  }
  else for (let left = sec, i = 0; left > .01 && i < 20000 && done() < runs; i++) {
    dunSettle();
    const d = dunState(), kt = killTime(a), first = kt * (d.hp > 0 ? Math.min(1, d.hp / a.hp) : 1), all = first + kt * (dunAt().n - d.k - 1);
    const x = fightPart(a, Math.min(left, all)); if (x.out) { f.out = true; break; }
    took(x); left -= x.t;
    const t = x.t + 1e-6, k = t < first ? 0 : Math.min(dunAt().n - d.k, 1 + Math.floor((t - first) / kt));
    const rest = k ? 1 - (t - first - (k - 1) * kt) / kt : (first - t) / kt;   // how much of the next one is left
    if (k) gave(k);
    if (x.died) { f.died = true; dunReset(); break; }
    if (d.k < dunAt().n) d.hp = Math.max(1, Math.round(a.hp * Math.min(1, rest)));
  }
  f.hp = S.hp; R.extra = Object.entries(got).filter(([, n]) => n).map(([id, n]) => ({ id, n })); const one = R.extra.shift(); if (one) { R.drop = one.id; R.n = one.n; }
  if (done()) awayNotes.push(`Cleared the Ebony Castle ${done() > 1 ? `${done()} times` : 'once'}`);
  return { f, r: f.kills ? R : null };
}
/* ---------- FOOD ----------
   Food (items with `heal`) is eaten automatically during fights: the best food you have,
   one at a time, whenever your health drops below the eat point. Set from the Food button on the
   battlefield: auto-eat on or off, the eat point (20% by default), and which food (or the best).
   A chosen food that runs out falls back to the best food left. */
const eatAt = () => S.set.eatAt ?? .2;
const allFoods = () => Object.keys(ITEMS).filter(id => ITEMS[id].heal && S.inv[id] > 0).sort((x, y) => ITEMS[y].heal - ITEMS[x].heal);
const foods = () => { if (S.set.autoEat === false) return []; const all = allFoods(), pick = S.set.food; return all.includes(pick) ? [pick, ...all.filter(id => id !== pick)] : all; };
const foodHp = () => foods().reduce((t, id) => t + S.inv[id] * ITEMS[id].heal, 0);   // healing auto-eat can use
/* Eat best-first until `need` health has been healed (or the food runs out); returns what was eaten */
function eatUp(need) {   // counted in tally (Game Stats)
  const ate = {};
  for (const id of foods()) {
    if (need <= 0) break;
    const n = Math.min(S.inv[id], Math.ceil(need / ITEMS[id].heal));
    S.inv[id] -= n; ate[id] = n; need -= n * ITEMS[id].heal; ateSome(id, n);
  }
  return ate;
}
/* 0.1.114: before a queued fight, with little health left (under 30%): eat first. While away, with nothing to eat, rest a few seconds instead
   (restSecs comes off the time away). Before, the whole queue stopped there. False: still too hurt */
let restSecs = 0;
function healUp() {
  const max = hpMax(); if (S.hp >= max * .3) return true;
  const ate = eatUp(max * .7 - S.hp); for (const id in ate) S.hp = Math.min(max, S.hp + ate[id] * ITEMS[id].heal);
  if (S.hp < max * .3 && afkGrant) { restSecs += (.6 - S.hp / max) / REGEN_REST; S.hp = max * .6; }
  return S.hp >= max * .3;
}
/* Eat one piece of the best food right now; returns its id, or null if there's none */
function eatOne() {
  const id = foods()[0]; if (!id) return null;
  S.inv[id] -= 1; S.hp = Math.min(hpMax(), S.hp + ITEMS[id].heal); ateSome(id, 1);
  return id;
}
/* Chance a swing lands (trees have base/max): starts at base, +1% per level above the tree's
   unlock level up to max, then the tool's bonus on top. Anything without a base always lands. */
/* An event can make a skill never fail (sure). While away it counts for the part of the time it was on */
const evOf = (k, sk) => typeof evShare === 'function' ? evShare(k, sk) : 0;
const successFor = (a, sk = S.act.skill) => { if (a.base == null) return 1; const p = successOwn(a, sk); return p + (1 - p) * evOf('sure', sk); };
const successOwn = (a, sk) => Math.min(1, (a.maxAt && lvl(sk).L >= a.maxAt ? a.max : Math.min(a.max, a.base + Math.max(0, lvl(sk).L - a.lvl) * .01)) + mods(sk).acc);
const swingsFor = (a, sk = S.act.skill) => a.hp ? killTime(a, sk) / weaponSpd(sk) : a.swings;   // monsters: average attacks per kill
/* How many times a recipe can be made from what's in the bag (Infinity for gathering) */
/* 0.1.113: things made only once, and recipes a side quest gives: why it can't be made ('have', 'recipe'), or '' */
const onceWhy = a => a.once && S.inv[a.drop] > 0 ? 'have' : a.recipe && !(typeof sideDone === 'function' && sideDone(a.recipe)) ? 'recipe' : '';
const canMake = a => a.inputs ? Math.min(a.once || a.recipe ? (onceWhy(a) ? 0 : a.once ? 1 : Infinity) : Infinity, ...Object.entries(a.inputs).map(([id, q]) => Math.floor((S.inv[id] || 0) / q))) : Infinity;
/* Use up a recipe's materials without making anything (a failed attempt) */
function spend(a, n) { if (!a.inputs || n <= 0) return; if (a.fail) addItem(a.fail, n); /* burnt food and the like */ n -= rolls(n, mods().save); for (const id in a.inputs) S.inv[id] -= a.inputs[id] * n; }   // `save` keeps some materials
/* How many of an item k drops give, when each drop can be several (amt: weights for 1, 2, 3...) */
function dropAmt(amt, k) {
  const tot = amt.reduce((t, x) => t + x, 0);
  if (k > 2000) return Math.round(k * amt.reduce((t, x, i) => t + x * (i + 1), 0) / tot);   // lots at once (away): the average
  let n = 0; for (let j = 0; j < k; j++) { let r = Math.random() * tot, i = 0; while ((r -= amt[i]) >= 0 && i < amt.length - 1) i++; n += i + 1; } return n;
}
/* 0.1.100: Pickpocketing. A purse holds a random amount that grows with your level; a stall gives one random thing from its list at a time */
const coinRange = (a, sk = 'pickpocketing') => { const k = a.flat ? 1 : 1 + .02 * (lvl(sk).L - 1); return a.range.map(x => Math.round(x * k)); };
function rollRange([lo, hi], k) { if (k > 2000) return Math.round(k * (lo + hi) / 2); let n = 0; for (let i = 0; i < k; i++) n += lo + Math.floor(Math.random() * (hi - lo + 1)); return n; }
function rollPool(pool, k) {
  const tot = pool.reduce((t, [, w]) => t + w, 0), out = {};
  for (let i = 0; i < k; i++) { let r = Math.random() * tot, p = pool[0][0]; for (const [id, w] of pool) if ((r -= w) < 0) { p = id; break; } out[p] = (out[p] || 0) + 1; }
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
}
/* What one success is worth in coins, on average (the server's limits use it too) */
const dropWorth = (a, sk) => (madeTwice(a, mods(sk)) ? 2 : 1) * (1 + (mods(sk).loot2 || 0)) * ( a.range ? coinRange(a, sk).reduce((t, x) => t + x, 0) / 2 : a.pool ? a.pool.reduce((t, [id, w]) => t + w * sellValue(id), 0) / a.pool.reduce((t, [, w]) => t + w, 0) : a.drop && ITEMS[a.drop] ? sellValue(a.drop) * (a.qty || 1) : 0);
/* 0.1.102c: what a Perfect hit gives (XP while skilling, damage in fights), by how many of its Shop upgrades you own.
   The last one adds a chance of double loot: twice what you gathered, twice a beaten monster's normal drops, or no materials used when crafting */
const PERF_X = [1.2, 1.3, 1.4, 1.5, 1.5], PERF_PRICES = [250, 500, 1000, 2000], PERF_STREAK = .1, PERF_LOOT = .25;
const perfUp = () => Math.max(0, Math.min(PERF_PRICES.length, Math.floor(S.perfUp) || 0));
const perfPct = (n = perfUp()) => Math.round((PERF_X[n] - 1) * 100) + '%';
let perfLoot = 0;   // the chance of double loot for the action being given out right now (set just around grant, like perfMult)
let perfMult = 1;   // 0.1.65: a Perfect hit while skilling gives this action more XP (set just around grant)
const EV_HIDES = new Set(['cowhide', 'wolf_pelt', 'bear_hide', 'rotten_cloth']);
const EV_BONES = new Set(typeof FAITH_BONES === 'undefined' ? [] : FAITH_BONES.map(x => x[0]));
/* 0.1.112b: gloves that make two of something a skill makes, for the same materials and XP: the Stitcher's gloves (every leather) and the
   Fletching gloves (shafts, headless arrows, arrows and bolts) */
const madeTwice = (a, m) => !!(m.hides && a.group === 'Leather' || m.ammo2 && (a.group === 'Arrows' || a.group === 'Bolts'));
/* 0.1.113b: Double Feathers: Chickens give twice as many */
const dropX = (a, id) => id === 'feather' && a.id === 'chicken' && S.featherOwn ? 2 : 1;
function grant(a, times) {
  if (needTool(S.act.skill, a)) return { n: 0, x: 0, up: 0, from: lvl(S.act.skill).L, extra: [] };   // no tool: nothing happens
  skSecs();   // the first time: works out the time so far, before this is added
  if (a.tool) S.load[S.act.skill].mainHand = a.tool;   // fishing: each spot needs its own tool, picked up automatically
  const m = mods(), sk = S.act.skill, L0 = lvl(sk).L;
  const twice = perfLoot > 0 && Math.random() < perfLoot, craft = !!a.inputs && !Object.keys(a.inputs).every(id => BAITS.includes(id));   // 0.1.102c
  if (a.inputs) {
    times = Math.min(times, canMake(a));
    if (times <= 0) return { n: 0, x: 0, up: 0, from: L0, none: true };
    const used = twice && craft ? 0 : times - rolls(times, m.save + (1 - m.save) * .5 * evOf('save', sk));   // `save`: a chance each time to keep the materials
    for (const id in a.inputs) S.inv[id] -= a.inputs[id] * used;
  }
  let n = times;
  const dbl2 = Math.floor(m.dbl) + (madeTwice(a, m) ? 1 : 0), dblP = m.dbl - Math.floor(m.dbl);
  n += dbl2 * times;   // skilling gloves: always double, with any chance from jewelry or blessings on top
  for (let i = 0; i < times; i++) if (Math.random() < dblP) n++;
  const loot2 = a.steal && m.loot2 ? rolls(times, m.loot2) : 0; n += loot2;   // the Thief's gloves: how many of these tries give double. Coins, goods and the usual extras, but not the rare finds (so their chances stay what they say)
  n *= a.qty || 1;   // batch recipes (15 arrows a go)
  /* 0.1.102: rotating events (js/events.js). ev: 0 when there's nothing extra, 1 when there is, and in between for time away that it only partly covers */
  const ev = k => typeof evShare === 'function' ? evShare(k, sk) : 0, evLoot = ev('loot'), evBones = a.hp ? ev('bones') : 0, evLuck = 1 + ev('luck'), more = (k, f) => f && k ? k + rolls(k, f) : k;
  if (twice && !craft) n *= 2;
  n = more(n, evLoot); if (a.group === 'Bars') n = more(n, ev('bars')); if (sk === 'fletching' && (a.group === 'Arrows' || a.group === 'Bolts')) n = more(n, ev('arrows')); if (EV_BONES.has(a.drop)) n = more(n, evBones);
  const x = Math.round(quickSum(sk, times, a.xp * xpGapK(a, sk) * (typeof devXp === 'number' ? devXp : 1) * (typeof xpBoostMult === 'function' ? xpBoostMult(sk) : 1) * perfMult, 1 + m.xp));   // devXp: dev panel boost; xpBoostMult: events like Yuletide's 2× XP
  let drop = a.drop; const bonus = [];   // drop: what this success gave (a stall's list: the first of them; any others come along as extras)
  if (a.pool) { const got = rollPool(a.pool, n).map(([id, k]) => ({ id, n: addItem(id, k) })).filter(e => e.n); n = got[0]?.n || 0; drop = got[0]?.id || a.drop; bonus.push(...got.slice(1)); }
  else { if (a.range) n = rollRange(coinRange(a, sk), n); if (a.once) n = 1; n = addItem(a.drop, n, a.drop === 'favor' || a.once); }   // 0 if the Bag was full (Favor always fits)
  const extra = [...bonus, ...(a.extra || []).map(e => { let k = rolls(times, Math.min(1, e.p * devLuck * (e.p < .01 ? (1 + faithFx(sk).luck) * evLuck : 1))); if (k && e.amt) k = dropAmt(e.amt, k); k *= dropX(a, e.id); if (EV_BONES.has(e.id)) k = more(k, evBones); if (a.hp && EV_HIDES.has(e.id)) k = more(k, ev('hides')); if (a.steal && e.p >= .01) { k += rolls(k, loot2 / times); k = more(k, evLoot); } if (twice && k && e.p >= .01 && !ITEMS[e.id]?.slot && !/^gem_/.test(e.id)) k *= 2; if (k) { k = addItem(e.id, k, e.p < .01); if (e.p < .01 && typeof rareFound === 'function') rareFound(e.id); } return { id: e.id, n: k }; }).filter(e => e.n)];   // extra drops, each rolled
  /* Mining: a small chance of a gem with every ore */
  if (sk === 'mining' && typeof GEM_P === 'number') {
    const k = rolls(n, Math.min(1, gemP(a) * devLuck * (1 + faithFx(sk).gem) * (1 + ev('gem')))), got = {};   // 0.1.86: Miner's Fortune
    for (let i = 0; i < k; i++) { const g = rollGem(a); got[g] = (got[g] || 0) + 1; }
    for (const g in got) { const c = addItem(g, got[g]); if (c) { extra.push({ id: g, n: c }); if (GEM_LIST.find(x => x.id === g).big && !afkGrant && typeof rareFound === 'function') rareFound(g); } }
  }
  /* rare gear drops, rolled once per action */
  rareDrops(sk).forEach(id => { for (let i = 0; i < times; i++) if (Math.random() < ITEMS[id].drop * devLuck * (1 + faithFx(sk).luck) * evLuck) { addItem(id, 1, true); if (typeof rareFound === 'function') rareFound(id); } });
  S.skills[sk].xp += x;
  S.stats.acts[sk] = (S.stats.acts[sk] || 0) + times;
  const foeId = a.dun ? dunFoe().id : a.id;
  if (!a.dun) S.stats.targets[a.id] = (S.stats.targets[a.id] || 0) + times;
  if (a.hp && sk === 'dexterity') { const t = S.stats.dexT ||= {}; t[foeId] = (t[foeId] || 0) + times; }   // 0.1.114: beaten with Dexterity, for its daily quests
  if (S.side && typeof sideCount === 'function') sideCount(sk, foeId, times);   // side quests count while they're going
  if (a.hp) {   // what each monster has given you, for its details sheet
    const L = (S.stats.loot ||= {})[foeId] ||= {};
    L[a.drop] = (L[a.drop] || 0) + n; extra.forEach(e => L[e.id] = (L[e.id] || 0) + e.n);
  }
  if (a.dun) dunCount(times);   // last: it changes who you're facing
  const plat = rolls(times, PLAT_P);   // a lucky Platinum find
  if (plat) { if (S.plat == null && typeof platInit === 'function') platInit(); S.plat = (S.plat || 0) + plat; S.stats.plat = (S.stats.plat || 0) + plat; }
  const L1 = lvl(sk).L;
  return { n, x, up: L1 > L0 ? L1 : 0, from: L0, extra, plat, drop, twice: twice ? craft ? 'Materials kept!' : 'Double loot!' : loot2 && times === 1 ? 'Double loot!' : '' };
}

/* ---------- 0.1.86: Jewelcrafting and Faith, for Dev accounts only (others still see them as Coming soon) ---------- */
const DEV_ORE = ['silver', 'gold', 'r_silver', 'r_gold'];   // Silver and Gold, still Coming soon for everyone else
function devJewelFaith(on) {
  if (typeof JEWEL_ACTIONS === 'undefined') return;
  JEWEL_DEV = !!on;
  Object.assign(SKILL.jewel, { gear: 'none', gearName: 'Jewelcrafting', verb: 'Jewelcrafting', heroBase: 'art/hero/jewel-base2.webp', hold: true, scene: 'forest', fx: 'stone', doneSfx: 'jewelry', actionsLabel: 'Recipes', groupOrder: ['Gems', 'Silver', 'Gold'] });
  Object.assign(SKILL.faith, { gear: 'none', gearName: 'Faith', verb: 'Praying', heroBase: 'art/hero/faith-base.webp', hold: true, scene: 'cave', fx: '', doneSfx: 'offer', actionsLabel: 'Offerings', groupOrder: ['Offerings'] });
  if (on) { SKILL.jewel.actions = JEWEL_ACTIONS; SKILL.faith.actions = FAITH_ACTIONS; } else { delete SKILL.jewel.actions; delete SKILL.faith.actions; }
  for (const s of [SKILL.mining, SKILL.smithing]) for (const a of s.actions || []) if (DEV_ORE.includes(a.id)) { if (a.devSoon == null) a.devSoon = !!a.soon; a.soon = on ? false : a.devSoon; }
  S.skills.jewel ||= { xp: 0 }; S.skills.faith ||= { xp: 0 }; S.bless ||= { on: [] };
  if (!on && ['jewel', 'faith'].includes(S.act?.skill)) { S.on = false; S.act = { skill: 'logging', action: 'normal' }; }
}
/* Favor used by active blessings (per second), and paying it; out of Favor: they all switch off */
const blessCost = () => (S.bless?.on || []).reduce((t, id) => t + (BLESS[id]?.cost || 0), 0) / 60;
function blessTick(sec, quiet) {
  const c = blessCost() * sec; if (!c) return;
  if ((S.inv.favor || 0) >= c) { S.inv.favor -= c; return; }
  S.inv.favor = 0; S.bless.on = [];
  if (!quiet && typeof toast === 'function') toast('Out of Favor: your blessings have ended. Offer bones at the Shrine for more');
}
/* Once a day: a short prayer for some Favor and a little Faith XP */
function pray() {
  const today = dayKey(); if (S.bless?.prayed === today) return null;
  const L = lvl('faith').L, fav = 240 + L * 10, xp = Math.round((200 + L * 100) * paceAt('faith', L));   // 0.1.101b: more XP, like the bones
  S.bless.prayed = today; S.inv.favor = (S.inv.favor || 0) + fav; S.skills.faith.xp += xp; S.stats.prayers = (S.stats.prayers || 0) + 1;
  return { fav, xp };
}
/* Inscribe a blessing into a ring or amulet from your Inventory (not one being worn) */
function inscribe(id, bid) {
  const it = ITEMS[id], b = BLESS[bid], L = lvl('faith').L;
  if (!it?.jewel || it.insc || !b || L < b.lvl || spareOf(id) < 1) return false;
  const m = JEWEL_METALS.find(x => x.k === it.jewel.metal); if ((S.inv.favor || 0) < m.inscCost) return false;
  const nid = `${id}~${bid}~${L}`; inscItem(nid);
  S.inv.favor -= m.inscCost; S.inv[id] -= 1; S.inv[nid] = (S.inv[nid] || 0) + 1; if (typeof gotNew === 'function') gotNew(nid); S.stats.insc = (S.stats.insc || 0) + 1;
  return nid;
}
/* 0.1.111: Crafting on or off: everyone once it's live (CR_LIVE), Dev accounts before that. The Bone needle is free */
function craftOn(on, dex = on) {
  craftLinks(on, dex); S.skills.crafting ||= { xp: 0 };
  if (on && typeof skillOpen === 'function' && skillOpen('crafting')) { if (!(S.inv.needle_bone > 0)) { S.inv.needle_bone = 1; (S.everHad ||= {}).needle_bone = 1; } const ld = S.load.crafting ||= {}; if (!(S.inv[ld.mainHand] > 0)) ld.mainHand = S.inv.needle_steel > 0 && lvl('crafting').L >= 20 ? 'needle_steel' : 'needle_bone'; }
  const shut = k => k === 'crafting' ? !on : k === 'dexterity' && !dex;   // and off its screen
  if (shut(S.act?.skill)) { S.on = false; S.act = { skill: 'logging', action: 'normal' }; } if (shut(S.style)) S.style = 'strength'; if (typeof vs !== 'undefined' && shut(vs)) vs = S.act.skill;
}
if (CR_LIVE) craftOn(true, DEX_LIVE);
if (JF_LIVE) devJewelFaith(true);   // 0.1.92: before anything that lists the live skills

/* 0.1.99: the look other players see in the Rankings. S.rkLook = { k: whose gear to show (a skill, 'none' or 'hide'; Strength unless chosen), off: { skill: { slot: 1 } } }.
   The server works it out from the checked save (functions/index.js), so only gear a player really owns and wears shows */
const hasKey = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const LOOK_SLOTS = ['head', 'body', 'legs', 'waist', 'amulet', 'mainHand', 'offHand', 'hands', 'ring', 'feet'];
const lookSkill = s => { const k = s.rkLook?.k; return k === 'none' || k === 'hide' || (typeof k === 'string' && hasKey(SKILL, k) && SKILL[k].actions && !SKILL[k].soon) ? k : 'strength'; };
function lookGear(s, k, all) {
  const out = {}; if (!hasKey(SKILL, k)) return out;
  for (const slot of LOOK_SLOTS) {
    const id = s.load?.[k]?.[slot]; if (typeof id !== 'string' || !(s.inv?.[id] > 0) || (!all && s.rkLook?.off?.[k]?.[slot])) continue;
    const base = id.split('~')[0], it = hasKey(ITEMS, base) ? ITEMS[base] : null;   // an inscribed ring or amulet shows as the plain one
    if (it && it.slot === slot && (it.jewel || it.skill === k)) out[slot] = base;
  }
  return out;
}
/* k: the skill whose gear shows. s: that gear. l: the hero's own look (js/look.js), left out until they've made one */
const rankLook = s => { const k = lookSkill(s), l = k !== 'hide' && typeof packLook === 'function' ? packLook(s) : ''; return JSON.stringify({ k, ...(k === 'none' || k === 'hide' ? {} : { s: lookGear(s, k) }), ...(l ? { l } : {}) }); };
