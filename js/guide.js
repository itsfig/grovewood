/* QUEST GUIDE: for the current Getting started quest, a glowing ring and a speech bubble point at the
   next thing to tap (a tab, a skill, a Start button...). Taps pass straight through to the game.
   Each quest's guide looks at where the player is right now and returns { sel or el, say },
   or null when there's nothing to tap (the character is already doing it).
   soft: a quieter dashed ring for "just so you know" notes. once: shown until Got it is tapped, then never again.
   Players can turn it off in Settings (Quest guide). */
const gSeen = k => !!S.guideSeen?.[k];
const gMark = k => { S.guideSeen = { ...S.guideSeen, [k]: 1 }; save(); };
const doing = (sk, a) => S.on && S.act.skill === sk && (!a || S.act.action === a);
const fighting = () => S.on && isCombat(S.act.skill);
/* Each step says what to tap (say) and why, or what comes next (why). */
const gTab = (t, say, why) => ({ sel: `.tabs [data-tab=${t}]`, say, why });

/* Getting to a skill's screen: Skills tab, then the skill's card, then its action list. `why` explains the trip. */
function gToSkill(id, why, then) {
  const sk = SKILL[id];
  if (view === 'skill' && vs === id) return skillTab !== 'actions' && sk.gear !== 'none' ? { sel: '#p-trees [data-sub=actions]', say: `Tap ${sk.actionsLabel}`, why: `That's the list of what you can ${sk.verb.toLowerCase().replace(/ing$/, '')} here.` } : then();
  if (view !== 'skills') return gTab('skills', 'Tap Skills', why);
  return { sel: `#p-skills [data-skill=${id}]`, say: `Tap ${sk.name}`, why };
}
/* Buying something in the Shop (on narrow phones the Shop is in the More menu) */
function gBuy(id, why) {
  if (sheetUp()) return document.querySelector(`#sheet [data-buy=${id}]`) ? gInSheet(`[data-buy=${id}]`, 'Tap Buy', why) : gClose();
  if (view === 'shop') return { sel: `#p-shop [data-shopitem=${id}]`, say: `Tap ${ITEMS[id].name}`, why };
  const tab = document.querySelector('.tabs [data-tab=shop]');
  if (tab && tab.getClientRects().length && getComputedStyle(tab).display !== 'none') return gTab('shop', 'Tap Shop', why);
  const more = document.querySelector('[data-more=shop]');
  if (more && more.getClientRects().length) return { sel: '[data-more=shop]', say: 'Tap Shop', why };
  return gTab('more', 'Tap More', why);
}
/* Getting to a monster on the Combat screen and fighting it */
function gFight(id, say, why) {
  const m = MONSTERS.find(x => x.id === id), st = SKILL[S.style];
  if (view !== 'combat') return view === 'skills'
    ? { sel: `#p-skills [data-skill=${S.style}]`, say: `Tap ${st.name}`, why: 'Fighting styles are at the top of the Skills screen. Strength fights with a sword and shield.' }
    : gTab('skills', 'Tap Skills', why);
  if (skillTab !== 'actions') return { sel: '#p-trees [data-sub=actions]', say: 'Tap Monsters', why: 'That\'s the list of monsters you can fight.' };
  if (!document.querySelector(`#p-trees [data-mon=${id}]`)) { const pl = STAGES.find(s => s.id === m.stage).name;
    return document.querySelector(`#sheet [data-place=${m.stage}]`) && !$('sheet').hidden ? { sel: `#sheet [data-place=${m.stage}]`, say: `Tap ${pl}`, why: `The ${m.name} lives there.` }
      : { sel: '#p-trees [data-places]', say: 'Tap Change area', why: `The ${m.name} lives in ${pl}.` }; }
  if (lvl(S.style).L < m.lvl) return fighting()
    ? { sel: `#p-trees [data-mon=${id}]`, say: `${m.name}s unlock at ${st.name} level ${m.lvl}`, why: `Keep fighting to level up. You're level ${lvl(S.style).L} now.`, soft: true }
    : { sel: '#p-trees [data-act=slime]', say: `Tap ${PLAY} on Slime`, why: `${m.name}s unlock at ${st.name} level ${m.lvl}. Slimes are the easiest way to level up until then.` };
  return { sel: `#p-trees [data-act=${id}]`, say, why };
}
/* Inside a pop-up: point at a button in it, or at Close */
const gInSheet = (sel, say, why) => document.querySelector('#sheet ' + sel) ? { sel: '#sheet ' + sel, say, why } : { sel: '#sheet [data-close]', say: 'Tap Close', why: "This one can't be sold. Pick something else from your Inventory." };
const sheetUp = () => !$('sheet').hidden;
const gClose = () => ({ sel: '#sheet [data-close]', say: 'Tap Close', why: 'Then carry on with your quest.' });   // 0.1.95: some other window is open
/* 0.1.104d: it only says Tap Close on windows about items, gear, monsters and places. Picking a name, your account, invites, messages
   and update notes are the player's own business: there the guide stays quiet */
const gMine = () => !!(sheetId || monId || nodeId) || !!document.querySelector('#sheet .eqm, #sheet [data-place]');
/* Any pop-up that's showing (the guide steps aside for all of them, not just a few) */
const gCover = () => [...document.querySelectorAll('#sheet, #modal, #dev, .modal, .tabsleep, .fullpop')].find(c => !c.hidden && c.getClientRects().length > 0 && getComputedStyle(c).visibility !== 'hidden');

/* 0.1.95: Perfect hits. Shown from the first logs until you land one (and again with your first ores if you haven't) */
const gPerfect = why => S.set.perfect !== false && S.set.scene !== false && !(S.stats.perfect > 0) && view === 'skill' && vs === S.act.skill && S.on
  ? { sel: '#scene', say: 'Try a Perfect hit!', why, soft: true } : null;
const PLAY = '\u25B6\uFE0E';   // the green play button (shown as text, not an emoji)
/* 0.1.115c: on the way to your first fight: the arrow beside Combat Skills, and what it shows. Tapping Strength instead is fine too */
const gCombatStats = () => view !== 'skills' || gSeen('cstats') || !document.querySelector('#p-skills .cshead') ? null
  : !S.set.cstats ? { sel: '#p-skills .cshead', say: 'Tap Combat Skills', why: 'Before your first fight, see how strong you are. The arrow shows and hides your combat stats.' }
    : { sel: '#p-skills .cstat', say: 'These are your combat stats', why: 'They go up as you level up and wear better gear. Tap Combat Skills again any time to hide them.', soft: true, once: 'cstats' };
const GUIDES = {
  g1: () => {
    if (doing('logging')) return null;   // the first steps (gTour) take it from here
    return gToSkill('logging', 'Your first quest: Chop 10 logs. Logging is on the Skills screen.', () => ({ sel: '#p-trees [data-act=normal]', say: `Tap ${PLAY} on Normal tree`, why: 'Your character will chop on their own. Logs sell for coins and are used for crafting later.' }));
  },
  g2: () => gTab('bag', 'Tap Inventory', 'Everything you gather goes into your Inventory. Let\'s take a look at your logs.'),
  g3: () => {
    if (sheetUp()) return gInSheet('#sellQ', 'Tap Sell', (sheetMax() > 1 ? 'Pick how many with − and +, then sell them. ' : '') + 'Coins will buy you better gear later.');
    if (view !== 'bag') return gTab('bag', 'Tap Inventory', 'Next, sell something from your Inventory for coins.');
    const card = [...document.querySelectorAll('#p-bag .card[data-item], #p-bag .btile[data-item]')].find(c => ITEMS[c.dataset.item]?.type === 'resource' && !S.locked[c.dataset.item]);
    return card ? { el: card, say: `Tap your ${plural(card.dataset.item, 2)}`, why: 'Tapping an item shows what it does and lets you sell it.' } : null;
  },
  g4: () => own('pick_bronze') ? null : gBuy('pick_bronze', 'Mining needs a pickaxe. The Shop sells a Bronze pickaxe for 25 coins.'),
  g5: () => {
    const cu = made('copper') >= 5, tin = made('tin') >= 5; if (cu && tin) return null;
    const need = cu && !tin ? 'tin' : 'copper', name = need === 'tin' ? 'Tin' : 'Copper';
    const why = cu || tin ? `That's enough ${cu ? 'Copper' : 'Tin'}! Now mine 5 ${name}. Bronze needs both.` : 'Bronze is made from Copper and Tin. Mine 5 of each to finish this step.';
    if (doing('mining', need) || (doing('mining', 'tin') && !tin)) return gPerfect(`Tap the picture just as the golden ring closes for +${perfPct()} XP. It works in every skill, and gives +${perfPct()} damage in fights.`);
    return gToSkill('mining', why, () => ({ sel: `#p-trees [data-act=${need}]`, say: `Tap ${PLAY} on ${name} rock`, why: cu || tin ? why : 'Start with 5 Copper. After that, 5 Tin.' }));
  },
  g6: () => own('hammer_bronze') ? null : gBuy('hammer_bronze', 'Smithing needs a hammer. The Shop sells a Bronze hammer for 25 coins.'),
  g7: () => {
    if (doing('smithing', 'r_bronze')) return null;
    if (needTool('smithing')) return gBuy('hammer_bronze', 'You need a Bronze hammer to smith. The Shop sells one for 25 coins.');
    return gToSkill('smithing', 'Now turn your ores into Bronze bars. Bars are forged into armor and weapons.', () => {
      if (!document.querySelector('#p-trees [data-item=bar_bronze]')) return { sel: '#p-trees [data-rtab=Bars]', say: 'Tap Bars', why: 'Bars are made first. Weapons, Armor and Tools are made from bars.' };
      if (canMake(SKILL.smithing.actions.find(a => a.id === 'r_bronze')) < 1) return { sel: '#p-trees [data-item=bar_bronze]', say: 'You need 1 Copper and 1 Tin ore', why: 'Go back to Mining and get some of each first.', soft: true };
      return { sel: '#p-trees [data-act=r_bronze]', say: `Tap ${PLAY} on Bronze bar`, why: 'Each bar takes 1 Copper and 1 Tin. Bronze bars never fail.' };
    });
  },
  g8: () => {
    if (doing('smithing', 'f_helm_bronze')) return null;
    const a = SKILL.smithing.actions.find(x => x.id === 'f_helm_bronze');
    if (lvl('smithing').L < a.lvl) return doing('smithing', 'r_bronze') ? { sel: '#scene', say: `Bronze helmets need Smithing level ${a.lvl}`, why: 'Keep making Bronze bars to level up. You\'ll need a bar for the helmet anyway.', soft: true } : GUIDES.g7();
    if (!(S.inv.bar_bronze > 0)) return GUIDES.g7();
    return gToSkill('smithing', 'Bars are forged into armor. Let\'s make a Bronze helmet.', () => document.querySelector('#p-trees [data-act=f_helm_bronze]')
      ? { sel: '#p-trees [data-act=f_helm_bronze]', say: `Tap ${PLAY} on Bronze helmet`, why: 'It takes 1 Bronze bar. Armor protects you in fights.' }
      : { sel: '#p-trees [data-rtab=Armor]', say: 'Tap Armor', why: 'Helmets, shields and plate are made here.' });
  },
  g9: () => {
    if (isEquipped('helm_bronze')) return null;
    if (!$('sheet').hidden && document.querySelector('#sheet .eqm')) return document.querySelector('#sheet [data-eqput=helm_bronze]') ? { sel: '#sheet [data-eqput=helm_bronze]', say: 'Tap Equip', why: 'Gear only helps while you wear it.' }
      : document.querySelector('#sheet [data-eqslot=head]') ? { sel: '#sheet [data-eqslot=head]', say: 'Tap the Head slot', why: 'It shows the helmets you own.' } : { sel: '#sheet [data-close]', say: 'Tap Close', why: 'Find the Bronze helmet in your Inventory.' };
    if (sheetUp()) return document.querySelector('#sheet [data-equip=helm_bronze]') ? { sel: '#sheet [data-equip=helm_bronze]', say: 'Tap Equip', why: 'Gear only helps while you wear it.' } : { sel: '#sheet [data-close]', say: 'Tap Close', why: 'Find the Bronze helmet in your Inventory.' };
    if (view !== 'bag') return gTab('bag', 'Tap Inventory', 'Your new helmet is in your Inventory. Let\'s put it on.');
    const card = document.querySelector('#p-bag .card[data-item=helm_bronze], #p-bag .btile[data-item=helm_bronze]');
    if (card) return { el: card, say: 'Tap your Bronze helmet', why: 'Tap any gear to see its stats and equip it.' };
    return { sel: '#p-bag [data-btab=gear]', say: 'Tap Gear', why: 'Armor, weapons and tools are on the Gear tab.' };
  },
  g10: () => doing(S.style, 'slime') ? (view === 'combat' && S.set.perfect !== false && S.set.scene !== false && !gSeen('perfFight') ? { sel: '#scene', say: 'Perfect hits work in fights too', why: `Tap the picture just as the golden ring closes on the Slime: +${perfPct()} damage.`, soft: true, once: 'perfFight' } : null) : gCombatStats() || gFight('slime', `Tap ${PLAY} on Slime`, 'Slimes are the easiest monster. Your character fights on their own and heals between fights.'),
  g11: () => doing(S.style, 'chicken') ? null : gFight('chicken', `Tap ${PLAY} on Chicken`, 'Chickens drop Raw chicken. You\'ll cook it into food that heals you. Collect 5.'),
  g12: () => {
    if (doing('cooking')) return null;
    if (!(S.inv.raw_chicken > 0 || S.inv.raw_beef > 0)) return doing(S.style, 'chicken') ? null : gFight('chicken', `Tap ${PLAY} on Chicken`, 'You need Raw chicken to cook. Chickens drop it every time.');
    return gToSkill('cooking', 'Cooked food heals you during fights. Let\'s cook your Raw chicken.', () => ({ sel: `#p-trees [data-act=${S.inv.raw_chicken > 0 ? 'c_chicken' : 'c_beef'}]`, say: `Tap ${PLAY} to cook it`, why: 'Some food may burn at first. You get better at it as Cooking levels up. Cook 5 to finish.' }));
  },
  g13: () => {
    if (doing(S.style, 'rat')) return view === 'combat' && !gSeen('food') ? { sel: '#foodBtn', say: 'This is your food', why: 'You eat automatically below 20% health. Tap it any time to pick which food or turn auto-eat off.', once: 'food' } : null;
    return gFight('rat', `Tap ${PLAY} on Giant rat`, 'Rats hit harder than Slimes, but your cooked food is eaten automatically when your health gets low.');
  },
  a1: () => own('fish_net') ? null : gBuy('fish_net', 'Fishing needs a net. The Shop sells one for 25 coins.'),
  hk1: () => own('knife_bronze') ? null : gBuy('knife_bronze', 'Fletching needs a knife. The Shop sells one for 25 coins.'),
};

/* 0.1.105c: the first steps, shown once to a new player, one after the other: chopping, the bar at the top, a Perfect hit, then where
   the story lives. They wait for the player: a note stays until Got it is tapped, and the swipe and the Perfect have to be done.
   The quest itself can finish meanwhile; the next quest's guide starts when these are through */
let gPerfAt = 0;   // when the Perfect lesson came up (a Skip button shows after a while, so nobody gets stuck)
function gTour(q) {
  if ((S.qstep || 0) > 2 || lineOf(q).id !== 'main1') return null;
  const at = S.qstep || 0;
  if (!gSeen('chop')) return doing('logging') && view === 'skill' && vs === 'logging'
    ? { sel: '#scene', say: "You're chopping!", why: 'Your character keeps going on their own, even while you\'re away. Every log counts toward your quest.', soft: true, once: 'chop' } : null;
  const wide = deskBanner.matches, bar = !$('qTrack').hidden;
  if (!gSeen('swipe') && !gSeen('questbar') && bar && !wide) {
    if (npPage() === 1) gMark('swipe');
    else return { sel: '#nowPager', say: 'Swipe this bar to the left', why: 'Your quest is on the next page. Try it now: slide your finger across the bar.', tour: true, hand: true };
  }
  if (!gSeen('questbar') && bar) return { sel: '#qTrack', say: 'This is your quest', why: `It shows what to do and how far along you are.${wide ? '' : ' Swipe back any time to see your skill, or tap the dots under the bar.'}`, soft: true, once: 'questbar', tour: true };
  const can = S.set.perfect !== false && S.set.scene !== false, won = S.stats.perfect > 0;
  if (can && !won && !gSeen('perfect')) {
    if (!S.on) return at ? null : GUIDES.g1();
    if (!(view === 'skill' && vs === S.act.skill)) return S.act.skill === 'logging' ? gToSkill('logging', 'Next, learn a trick that gives you more XP.', () => null) : null;
    gPerfAt ||= performance.now();
    return { sel: '#scene', say: 'Hit a Perfect', why: `Just before each log drops, a golden ring closes in on the tree. Tap the picture when the two rings meet.`, tour: true, demo: true, over: true, live: true, skip: performance.now() - gPerfAt > 60000 ? 'perfect' : '' };
  }
  if (can && won && gPerfAt && !gSeen('perfWon')) return { sel: '#scene', say: 'Perfect! Well done', why: `That one gave ${perfX(perfUp())} XP, and a Perfect never fails. Rings show up in every skill, and in fights they add damage. Land 5 in a row for even more.`, soft: true, once: 'perfWon', tour: true, over: true, cheer: true };
  if (at >= 1 && !gSeen('story')) {
    if (view !== 'quests') return { ...gTab('quests', 'Tap Quests', 'That\'s where you find your Story Quests.'), tour: true };
    if (questSub !== 'story') return { sel: '#p-quests [data-qsub=story]', say: 'Tap Story Quests', why: 'They open up more of the game as you go.', tour: true };
    const next = QUESTS.slice(at).flatMap(x => x.unlock || []).slice(0, 3).map(id => SKILL[id].name);
    return { sel: '#qPager', say: 'These are your Story Quests', why: `Finishing them unlocks new skills and places.${next.length ? ` Coming up: ${next.join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : ''} Come back here any time to see what's next.`, soft: true, once: 'story', tour: true };
  }
  return null;
}
/* A note the player is still reading, or a first step they're in the middle of (pop-ups wait or stay small meanwhile) */
const gReading = () => !guideBox.hidden && !!gNow && !!(gNow.once || gNow.key || gNow.tour);

/* 0.1.95b, once: the first button in the menu goes back to what you're training. Shown the first time you're looking at
   something else while your character works, from the 4th quest on; it goes away when you tap it (or any other tab) */
function gActive() {
  if (gSeen('nowTab') || (S.qstep || 0) < 3 || !S.on || sheetUp()) return null;
  const fight = isCombat(S.act.skill); if (fight ? view === 'combat' : view === 'skill' && vs === S.act.skill) return null;
  return { sel: '#nowTab', say: 'This is your active skill', why: `You're still ${SKILL[S.act.skill].verb.toLowerCase()} while you look around. Tap this button any time to jump straight back.`, key: 'nowTab', once: 'nowTab' };
}
document.querySelector('.tabs').addEventListener('click', e => { if (gNow?.key === 'nowTab' && e.target.closest('#nowTab')) gMark('nowTab'); }, true);

/* ---------- drawing it ---------- */
const guideBox = document.createElement('div');
guideBox.id = 'guide'; guideBox.hidden = true;
guideBox.innerHTML = '<div class="gclip"><div class="gring"></div><i class="ghand"></i></div><div class="gtip" role="status"><i class="gdemo" aria-hidden="true"><b></b><b></b></i><small>Quest guide</small><span class="gtx"></span><span class="gwhy"></span><button class="btn gold ggot" type="button">Got it</button><i class="garr"></i></div><button class="gscroll" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg><span></span></button>';
document.body.append(guideBox);
const gScroll = guideBox.querySelector('.gscroll'), gRing = guideBox.querySelector('.gring'), gTip = guideBox.querySelector('.gtip'), gTx = guideBox.querySelector('.gtx'), gWhy = guideBox.querySelector('.gwhy'), gArr = guideBox.querySelector('.garr'), gGot = guideBox.querySelector('.ggot'), gHand = guideBox.querySelector('.ghand');
gGot.addEventListener('click', e => { e.stopPropagation(); const k = gNow?.once || gNow?.skip; if (k) { gMark(k); gLast = 0; gMiss = -1e4; } });
let gNow = null, gKey = '', gSeenKey = '', gShownAt = 0, gLast = 0, gMiss = 0;

function guideTarget() {
  if (S.set.guide === false) return null;
  const q = curQuest(); if (!q || !GUIDES[q.id]) return null;
  let t; try { t = (lineOf(q).id === 'main1' && (gTour(q) || gActive())) || GUIDES[q.id](); } catch (e) { return null; }
  if (!t) return null;
  if (t.once && gSeen(t.once)) return null;
  let el = t.el || document.querySelector(t.sel);
  if (sheetUp() && !t.soft && !$('sheet').contains(el)) { t = gClose(); el = document.querySelector(t.sel); }   // the next step is behind a window: close it first
  if (!el || !el.isConnected) return null;
  if (el.matches('#sheet [data-close]') && !gMine()) return null;
  /* hidden behind a pop-up */
  const cover = gCover();
  if (cover && !cover.contains(el)) return null;
  if (document.querySelector('.lvlup')) return null;   // a level-up celebration is showing
  return { ...t, el };
}
/* The screen redraws often (each log, each hit), which swaps out the highlighted button for a new copy.
   So find it again every frame, and only let the highlight go if it's been missing for a moment. */
const gFind = t => t.sel ? document.querySelector(t.sel) : (t.el.isConnected ? t.el : document.querySelector(`#p-bag .card[data-item="${t.el.dataset.item}"], #p-bag .btile[data-item="${t.el.dataset.item}"]`));
/* 0.1.70: set styles only when they really change, so a guide sitting still costs nothing */
function gSet(el, st) { for (const k in st) if (el.style[k] !== st[k]) el.style[k] = st[k]; }
function guideFrame(ts) {
  if (ts - gLast > 150) {   // work out the target a few times a second; position it every frame
    gLast = ts;
    const t = guideTarget();
    if (t) gMiss = 0; else if (!gMiss) gMiss = ts;
    const cover = gCover();
    if (!t && gNow && ((cover && !cover.contains(gNow.el)) || document.querySelector('.lvlup'))) gMiss = ts - 1000;   // a pop-up or level-up opened over it: hide right away   // a pop-up opened over it: hide right away
    if (t || !gNow || ts - gMiss > 500) {
      const key = t ? (t.sel || t.el.dataset.item) + '|' + t.say : '';
      gNow = t;
      const btn = t?.once ? 'Got it' : t?.skip ? 'Skip for now' : ''; if (gGot.hidden === !!btn) gGot.hidden = !btn; if (btn && gGot.textContent !== btn) { gGot.textContent = btn; gGot.classList.toggle('gold', !!t.once); gGot.classList.toggle('ghost', !t.once); }
      if (key !== gKey) {
        gKey = key;
        if (t) {
          gTx.textContent = t.say; gWhy.textContent = t.why || '';
          guideBox.classList.toggle('soft', !!t.soft); guideBox.classList.toggle('demo', !!t.demo); guideBox.classList.toggle('cheer', !!t.cheer); guideBox.classList.toggle('hand', !!t.hand);
          if (key !== gSeenKey) {   // a new step: note when it appeared, and bring it on screen if it's scrolled away
            gSeenKey = key; gShownAt = ts;
            const r = t.el.getBoundingClientRect();
            const v = gVisible(t.el, r); if ((!t.soft || t.tour || t.once === 'chop') && !t.el.closest('.tabs, .nowwrap') && v.bottom - v.top < r.height * .9) t.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          }
        }
      }
    }
  }
  let el = gNow && gFind(gNow), r = el?.getBoundingClientRect(), say = gNow?.say, why = gNow?.why || '';
  /* Full screen hides the lists: point at the button that leaves full screen instead */
  if (el && document.body.hasAttribute('data-full') && !$('scene').contains(el) && !el.closest('.tabs, .top, .nowwrap, .sheet')) { el = $('fullBtn'); r = el.getBoundingClientRect(); say = 'Tap here to leave full screen'; why = 'Your next step is in the list, which full screen hides.'; }
  /* the Perfect lesson talks along with the ring */
  const live = gNow?.live && perfEl && !perfEl.hidden, now_ = live && perfEl.classList.contains('open'), early = live && !perf.armed && perf.locked;
  if (now_) say = 'Now! Tap the picture'; else if (live && perf.armed) say = 'Got it!'; else if (early) say = 'A little too early'; else if (live) say = 'Wait for it…';
  guideBox.classList.toggle('now', !!now_);
  if (!r || !r.width || !r.height) { if (!guideBox.hidden) guideBox.hidden = true; requestAnimationFrame(guideFrame); return; }   // 0.1.70: only touched when it changes (touching it every frame made the page restyle)
  if (guideBox.hidden) guideBox.hidden = false;
  if (gTx.textContent !== say) gTx.textContent = say; if (gWhy.textContent !== why) gWhy.textContent = why;
  /* Only the part you can actually see counts: not what's under the menu bar or the sticky top bars.
     Too little showing? An arrow says which way to scroll. */
  const vb = gVisible(el, r), seen = vb.bottom - vb.top;
  if (seen < Math.min(r.height, 44) * .7 || vb.right - vb.left < 20) {
    /* Only point the way when there's something you need to do. "Just so you know" notes stay quiet while you work. */
    if (gNow.soft) { if (!guideBox.hidden) guideBox.hidden = true; requestAnimationFrame(guideFrame); return; }
    const down = r.top + r.height / 2 > (vb.top + vb.bottom) / 2 || r.top >= vb.top;
    guideBox.classList.add('off'); gScroll.classList.toggle('up', !down);
    gScroll.querySelector('span').textContent = `Scroll ${down ? 'down' : 'up'}`;
    const area = gArea(el);
    gScroll.style.left = (area.left + area.right) / 2 + 'px';
    gScroll.style.top = down ? area.bottom - gScroll.offsetHeight - 10 + 'px' : area.top + 10 + 'px';
    gScroll._el = el;
    requestAnimationFrame(guideFrame); return;
  }
  guideBox.classList.remove('off');
  r = { left: vb.left, right: vb.right, top: vb.top, bottom: vb.bottom, width: vb.right - vb.left, height: vb.bottom - vb.top };
  const pad = 4;
  const ca = gArea(el), gc = gRing.parentElement;   // the ring's glow stays inside the open area (never over the menu bar)
  gSet(gc, { left: ca.left + 'px', top: ca.top + 'px', width: ca.right - ca.left + 'px', height: ca.bottom - ca.top + 'px' });
  gSet(gRing, { left: r.left - pad - ca.left + 'px', top: r.top - pad - ca.top + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
  if (gNow.hand) { gSet(gHand, { left: r.left - ca.left + 34 + 'px', top: r.top + r.height / 2 - 22 - ca.top + 'px' }); const w_ = Math.max(80, r.width - 106) + 'px'; if (gHand.style.getPropertyValue('--w') !== w_) gHand.style.setProperty('--w', w_); }
  /* bubble above the target if there's room, otherwise below; kept on screen */
  const tw = gTip.offsetWidth, th = gTip.offsetHeight, gap = 14, ar = gArea(el), topMin = gNow.over ? 8 : Math.max(8, ar.top + 4);   // over: it may cover the bars at the top, so the picture stays clear
  const above = r.top - th - gap > topMin || r.bottom + th + gap > Math.min(innerHeight, ar.bottom) - 4;
  const cx = r.left + r.width / 2; let x = Math.max(8, Math.min(innerWidth - tw - 8, cx - tw / 2));
  let y = above ? Math.max(topMin, r.top - th - gap) : r.bottom + gap;
  /* 0.1.105c: the More menu is open: the bubble goes beside it, never under it or over its buttons */
  const mm = $('moreMenu'), mr = mm && !mm.hidden ? mm.getBoundingClientRect() : null, hitM = !!mr && x < mr.right && x + tw > mr.left && y < mr.bottom && y + th > mr.top;
  if (hitM) { if (mr.top - th - 10 >= 8) y = mr.top - th - 10; else if (mr.left - tw - 10 >= 8) { x = mr.left - tw - 10; y = Math.max(8, Math.min(innerHeight - th - 8, cx && r.top + r.height / 2 - th / 2)); } else if (mr.right + tw + 10 <= innerWidth - 8) { x = mr.right + 10; y = Math.max(8, Math.min(innerHeight - th - 8, r.top + r.height / 2 - th / 2)); } else y = 8; }
  guideBox.classList.toggle('menu', !!mr); guideBox.classList.toggle('noarr', hitM);
  gSet(gTip, { left: x + 'px', top: y + 'px' });
  gTip.classList.toggle('below', !above);
  /* 0.1.95: beside a speech card, the ring stays; the bubble waits if it would sit on top of the card */
  const card = document.querySelector('.npcsay:not(.out)')?.getBoundingClientRect(), hit = !!card && x < card.right && x + tw > card.left && y < card.bottom && y + th > card.top;
  gSet(gTip, { visibility: hit ? 'hidden' : 'visible' });
  gSet(gArr, { left: Math.max(14, Math.min(tw - 14, cx - x)) + 'px' });
  requestAnimationFrame(guideFrame);
}
/* Bars that stay put while the page scrolls (fixed or sticky) and can cover things */
const gBars = el => ['.top', '.nowwrap', '.tabs'].map(q => document.querySelector(q))
  .filter(b => b && !b.contains(el) && ['fixed', 'sticky'].includes(getComputedStyle(b).position));
/* The open area the highlighted thing sits in: the screen, cut down to any scrolling panel it's inside
   (the lists scroll inside their own panel, between the top bars and the menu) and around any fixed or sticky bar */
function gArea(el) {
  const a = { left: 0, right: innerWidth, top: 0, bottom: innerHeight };
  if (el.closest('#sheet, #modal, #dev')) return a;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (/(auto|scroll|hidden|clip)/.test(cs.overflowY + cs.overflowX)) { const r = p.getBoundingClientRect();
      if (r.width && r.height) { a.left = Math.max(a.left, r.left); a.right = Math.min(a.right, r.right); a.top = Math.max(a.top, r.top); a.bottom = Math.min(a.bottom, r.bottom); } }
  }
  gBars(el).forEach(b => { const r = b.getBoundingClientRect(); if (!r.width || !r.height) return;
    if (r.width > innerWidth * .6) { if (r.top < innerHeight / 2) a.top = Math.max(a.top, r.bottom); else a.bottom = Math.min(a.bottom, r.top); }   // a bar across the top or bottom
    else if (r.height > innerHeight * .6) { if (r.left < innerWidth / 2) a.left = Math.max(a.left, r.right); else a.right = Math.min(a.right, r.left); }   // a side menu
  });
  return a;
}
/* The part of the highlighted thing that isn't covered */
function gVisible(el, r) {
  const a = gArea(el);
  return { left: Math.max(r.left, a.left), right: Math.min(r.right, a.right), top: Math.max(r.top, a.top), bottom: Math.min(r.bottom, a.bottom) };
}
gScroll.addEventListener('click', () => gScroll._el?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
/* 0.1.105c: "once" notes stay until Got it is tapped (they used to go at the next tap, before some people had read them) */
requestAnimationFrame(guideFrame);
