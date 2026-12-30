/* =========================================================
   THE GUIDE (0.1.108): More > Guide, and the (i) on every skill's scene.
   Each skill's page is worked out from the game's own lists (levels, recipes, tools, drops, sources), so it's always
   up to date. Only the "How it works" lines and the Basics are written by hand, and their numbers come from the game too.
   ========================================================= */
let wkPage = null, wkFrom = null, wkKind = 'all', wkQ = '';   // the page open (null: the front page; 'sk:logging', 'b:away'), the skill screen to go back to, which unlocks show, the search
const wkCalcCard = (sk, t) => `<button class="card wkrow ccard" data-calc="${sk}"><div class="ic">${CALC_IC}</div><div><b>Skill Calculator</b><small>${t}</small></div><span class="wkarr">›</span></button>`;
const wkSkills = () => SKILLS.filter(s => s.actions && !s.soon);
const wkPct = x => `${+(x * 100).toFixed(1)}%`;
const wkCoins = n => `<span class="nw">${COIN}${fmt(n)}</span>`, wkPlat = n => `<span class="nw">${PLAT}${fmt(n)}</span>`;

/* ---------- how each skill works ---------- */
const wkChance = 'Your chance of success goes up 1% for every level past the one it needs, until it reaches its best.';
const WIKI = {
  logging: ['Pick a tree and your character keeps chopping. Each log takes a few swings, and bigger trees take more.', wkChance, 'A better axe adds to your success chance. You start with Bronze and forge the rest in Smithing.', 'Logs are used in Fletching and to build your Homestead.'],
  mining: ['Pick a rock and your character keeps mining. You get ore or coal on each success.', wkChance, 'A better pickaxe adds to your success chance. Forge new ones in Smithing.', 'Any rock can also hide an uncut gem. Higher-level rocks give better gems more often.', 'Smelt ore into bars in Smithing.'],
  smithing: ['Smelt ore into bars first, then forge the bars into tools, weapons and armor.', wkChance, 'If you fail, the materials are used up, so easier recipes are cheaper to train on.', 'Most of your XP comes from forging gear, not from making bars.', 'Forged gear sells for more than the bars that went into it.'],
  fishing: ['Pick a fish and your character keeps casting. The right tool is used for you.', wkChance, 'The net needs no bait. The Fishing pole uses worm bait and the Reinforced pole uses fish bait, one for each cast.', 'Big fish start at level 50. Harpoons catch those, and they don\'t need bait.', 'Cook your catch to turn it into food that heals you.'],
  cooking: ['Cook raw meat and fish into food that heals you in fights.', 'You can burn food. Your chance goes up 1% with each level, and every recipe has a level where it never burns again.', 'Meat drops from monsters, and fish come from Fishing.', 'Burnt food can only be sold.'],
  fletching: ['Turn logs into arrow shafts, add feathers, then add metal tips to make arrows. One go makes 15.', 'Bows need logs and a bow string. Make sinew from raw meat first, then turn the sinew into string.', 'Fletching never fails, so nothing is wasted.', () => SKILL.dexterity.soon ? 'Bows and arrows are for Dexterity, which is coming later. For now, you can sell bows or keep them.' : 'Crossbows need a stock from here, limbs from Smithing and a bow string. They shoot bolts, which need no feathers.', () => SKILL.dexterity.soon ? '' : 'You fight with bows, crossbows, arrows and bolts in Dexterity.'],
  crafting: ['Tan hides into leather first, then sew the leather into armor for archers.', 'Crafting never fails, so no hide is ever wasted.', 'Hides come from Cows, Wolves and Bears, or from the Hide stall in Pickpocketing.', 'Every piece also needs a Sinew, which Fletching makes from raw meat.', 'Leather gives less Defense than metal, but adds Accuracy and critical chance.', () => `At level 50 you can make the Hunter's Quiver, which gives some of your ammo back. The recipe comes from the side quest “${sideOf('quiver').name}”.`],
  pickpocketing: ['Pick a person or a market stall and your character keeps trying their luck.', wkChance, 'If you get caught, you just get nothing that time. You never lose coins or health.', 'The coins you get grow as you level up.', 'You don\'t need a tool or any materials, so it\'s a good way to earn coins.'],
  jewel: ['Cut the gems you find while Mining, then set them in rings and amulets with silver or gold bars.', 'Jewelcrafting never fails.', 'Rings and amulets can be worn in every skill, and each gem gives its own bonus. Tap a piece to see what it does.', 'Gold pieces are stronger than silver ones.'],
  faith: ['Offer bones at the shrine to earn XP and Favor. Bigger bones give more of both.', 'Spend Favor on Blessings: bonuses that stay on for as long as you have Favor left.', () => `You can have 1 Blessing on at a time, 2 from level 40 and 3 from level 70.`, 'You can also inscribe a ring or amulet, so it always gives a small blessing.', 'Bones drop from monsters.'],
  dexterity: ['Pick a monster and your character shoots it from afar. You need a bow or a crossbow, and something to shoot.', () => `Every shot uses one arrow or bolt, and adds its Attack to your weapon's. The best you can use go first, or tap Arrows in a fight to pick.`, 'Shortbows are the quickest. Longbows are slower, and their critical hits land harder. Crossbows are the slowest and hit hardest, and they use the least ammo.', 'Bows and crossbows never get dull, so you don\'t need whetstones.', 'If you run out of ammo, the fight stops. Make more in Fletching.', () => `Each Dexterity level also adds Accuracy and critical chance to every fight, even with a sword.`, () => `When your health drops below ${wkPct(eatAt())}, you eat automatically, the same as in Strength.`],
  strength: ['Pick a monster and your character keeps fighting. Weapons raise your Attack, and armor lowers the damage you take.', 'Swords and warhammers can be used with a shield. Daggers are quick and land many critical hits, but can\'t be. Greatswords and greataxes need both hands.', () => `When your health drops below ${wkPct(eatAt())}, you eat automatically. Bring cooked food for tougher monsters.`, 'If you\'re knocked out, you stop and rest. You don\'t lose any items.', 'Metal weapons get dull as you fight. Whetstones from the Shop sharpen them again.', 'Two-handed weapons hit harder but are slower, and you can\'t hold a shield with them.'],
};
/* ---------- the basics ---------- */
const WIKI_BASICS = [
  { id: 'start', name: 'Getting started', ic: 'art/npc/bram-face.webp', d: 'How the game works', l: () => ['Pick a skill, tap the green play button, and your character keeps going on their own.', 'Story Quests show you what to do next, and finishing them unlocks new skills and places.', 'The first button in the menu always takes you back to what you\'re training.', `Every skill goes up to level ${MAX_LVL}.`, `New skills get a quick start: bonus XP until level ${QUICK_FULL}, fading out by level ${QUICK_END}.`, 'Tap any item to see where to get it and what it\'s for.'] },
  { id: 'away', name: 'While you\'re away', ic: 'art/icons/upgrade-assistant.webp', d: 'What happens when the game is closed', l: () => [`Your character keeps working for up to ${hrs(awayHours())} while the game is closed.`, 'Upgrade the Home in your Homestead for more time: 6 more minutes for each level.', 'If you run out of materials or get knocked out, you stop there. The AFK Assistant upgrade switches you to another skill instead.', 'You see everything you earned when you come back.'] },
  { id: 'perfect', name: 'Perfect hits', ic: 'art/icons/trophy.webp', d: 'Tap at the right moment for more XP', l: () => ['Just before some of your hits land, a golden ring closes in on what you\'re working on. Tap the picture when the rings meet.', `A Perfect never fails and gives ${perfX(perfUp())} XP, or ${perfX(perfUp())} damage in fights.`, 'Land 5 in a row for even more.', `You can upgrade it in the Shop, up to ${perfX(PERF_PRICES.length)} with a chance of double loot.`, 'Missing one costs you nothing.'] },
  { id: 'health', name: 'Health and food', ic: 'art/icons/cooked-beef.webp', d: 'Staying alive in fights', l: () => [`You eat automatically when your health drops below ${wkPct(eatAt())}. Tap Food in a fight to choose which food and when.`, 'Your health comes back slowly while you fight, and much faster while you rest.', `After a knockout, you can fight again once you're back to 30% health.`, 'Each monster card tells you if it\'s safe to idle, or how long your food will last.'] },
  { id: 'sharp', name: 'Sharp weapons', ic: ITEMS.whet_coarse?.look?.iconImg, d: 'Whetstones and dull weapons', l: () => [`A metal weapon loses half its sharpness in about an hour of fighting. Training gear${SKILL.dexterity.soon ? '' : ', bows and crossbows'} never get${SKILL.dexterity.soon ? 's' : ''} dull.`, `Damage stays full down to 50%, then drops, down to ${wkPct(duraK(0))} at the worst.`, 'Whetstones bring it back to 100%. One is used automatically when it\'s needed, and you can buy more in the Shop.', 'Tap Sharpen in a fight to choose when it happens.'] },
  { id: 'ammo', name: 'Arrows and bolts', ic: 'art/icons/fl-arrow-steel.webp', d: 'What archers shoot, and how to make it last', when: () => !SKILL.dexterity.soon, l: () => ['Shortbows and longbows use arrows. Crossbows use bolts.', `Better metals add more Attack to every shot, from +${AMMO_ATK.bronze} for Bronze to +${AMMO_ATK.star} for Starmetal. You need the same Dexterity level as for a weapon of that metal.`, 'One go in Fletching makes 15. Fletching gloves double that.', 'When the kind you use runs out, the next best takes over. With none left, you stop fighting, also while you\'re away.', `The Hunter's Quiver gives ${wkPct(QUIVER_BACK[0])} of your ammo back, and upgrades take it to ${wkPct(QUIVER_BACK[QUIVER_PRICES.length])}. You make it in Crafting.`, 'Goblins, Ogres, Trolls, Skeletons and Ebony Knights sometimes drop some.'] },
  { id: 'side', name: 'Side quests', ic: 'art/npc/hale-face.webp', d: 'Extra stories you can skip', when: () => !SKILL.dexterity.soon, l: () => ['Side quests are under your story in Story Quests. They\'re optional, and nothing starts until you tap Start.', 'You can do one while you carry on with the main story.', ...SIDE_QUESTS.map(q => `“${q.name}” opens at ${SKILL[q.sk].name} level ${q.lvl}. It teaches you to make the ${ITEMS[actById(q.recipe).drop].name}.`)] },
  { id: 'queue', name: 'Task queue', ic: 'art/icons/journal.webp', d: 'Line up what to do next', l: () => ['Tap the list button with a plus next to anything to add it to your queue. When one task is done, the next one starts, even while you\'re away.', 'Set a number to make or a level to reach.', `Extra slots cost Platinum, starting at ${wkPlat(TQ_PRICES[0])}, up to ${TQ_MAX} slots.`, 'You can add your Daily Quests too, one by one or all at once.'] },
  { id: 'money', name: 'Coins and Platinum', ic: 'art/icons/wealth.webp', d: 'How to earn them and what they\'re for', l: () => ['Earn coins by selling items, finishing quests and Pickpocketing.', 'Platinum comes from achievements, Daily Quests, the daily reward, Homestead milestones and quest stories. There\'s also a tiny chance of finding one while you train.', 'Coins buy tools, bait and supplies. Platinum buys upgrades that last forever.', 'Lock an item you want to keep, so you can\'t sell it by mistake.'] },
  { id: 'home', name: 'Homestead', ic: 'art/home/b/home-3.webp', d: 'Buildings that help your skills', l: () => ['Your Homestead opens during the Story Quests. Build with logs, bars and coins.', 'The Kitchen, Forge, Woodshed and Mine each give more XP in their skill. The Home gives you more time away.', `Each building starts at +${wkPct(xpAt(1))} XP and grows by ${wkPct(xpAt(2) - xpAt(1))} for each level.`, `Levels past ${UPKEEP_FROM} cost ${wkCoins(UPKEEP)} an hour each. If you can't pay, only the bonus past level ${UPKEEP_FROM} pauses.`] },
  { id: 'castle', name: 'The Ebony Castle', ic: 'art/icons/dungeon-ebony-v1.webp', d: 'The first dungeon', l: () => [`The castle opens in the story “${lineOf(QUESTS[CASTLE_QUEST]).name}”. You need ${SKILL.dexterity.soon ? 'Strength' : 'Strength or Dexterity'} ${CASTLE.lvl}, but ${CASTLE.best} is better.`, `There are ${DUN_ROOMS.length} rooms of knights, with the Ebony King in the last one. Then it starts again by itself.`, 'If you\'re knocked out, you start over from the first room, so bring plenty of food.', `It's the only place to find Ebony gear: about 1 in ${Math.round(1 / DUN_FOES[1].ebony)} from the king and 1 in ${Math.round(1 / DUN_FOES[0].ebony)} from each knight.`] },
];

const wkBasics = () => WIKI_BASICS.filter(b => !b.when || b.when());
/* ---------- pieces of a page ---------- */
const wkIn = ids => Object.entries(ids || {}).map(([id, q]) => `<button class="wkin" data-item="${id}" aria-label="${q} ${plural(id, q)}">${itemIcon(id)}<b>${q}</b></button>`).join('');
const wkGo = go => go ? `<button class="gothere" data-gothere="${go}">Go there</button>` : '';
/* where an item comes from, the everyday way first: making or gathering it (or the Shop, for tools), then sure drops, then lucky ones, and the castle last */
function wkSrc(id) {
  const tool = !!ITEMS[id].slot, lv = x => +(/Level (\d+)/.exec(x.t)?.[1] ?? 0);
  const rank = ({ t }) => /^Dungeon/.test(t) ? 6 : /^Pickpocketing/.test(t) && !/^Pickpocketing: Food/.test(t) ? 5 : /1 in |[\d.]+%/.test(t) ? 4 : /rare find in any rock/.test(t) ? 1 : /^Shop/.test(t) ? (tool ? 0 : 3) : tool ? 1 : 0;
  const x = sourcesOf(id).filter(x => !x.t.includes(LATER) && x.t !== "Can't be sold").sort((a, b) => rank(a) - rank(b) || lv(a) - lv(b))[0];
  return x ? { ...x, t: tool ? x.t.replace(/ each$/, '') : x.t } : null;
}
const wkMat = id => { const s = wkSrc(id), n = sourcesOf(id).filter(x => !x.t.includes(LATER)).length; return `<div class="card wkmat">${rIcon(id).replace('<div class="ic rf"', `<div class="ic rf" data-item="${id}"`)}<div data-item="${id}"><b>${ITEMS[id].name}</b><small>${s ? s.t : 'See its page'}${n > 1 ? ` <i class="wkmore">and ${n - 1} more</i>` : ''}</small></div>${wkGo(s?.go)}</div>`; };
/* everything a skill opens, by level: what you can do, the gear you can use, and Faith's Blessings */
function wkUnlocks(sk) {
  const s = SKILL[sk], out = [];
  for (const a of s.actions) if (!a.soon && !a.dev && !a.disabled && !(a.stage && STAGES.find(x => x.id === a.stage)?.soon)) out.push({ lvl: a.lvl, kind: a.hp ? 'Monsters' : a.group || s.actionsLabel, a });
  for (const id in ITEMS) { const it = ITEMS[id]; if (it.skill === sk && it.slot && !it.soon && !it.disabled && !it.drop && !it.from && !it.insc && COLLECT.includes(id) && (!colSecret(id) || colHas(id))) out.push({ lvl: it.req || 1, kind: isCombat(sk) ? 'Gear' : s.toolLabel || 'Tools', id }); }
  if (sk === 'faith') BLESSINGS.forEach(b => out.push({ lvl: b.lvl, kind: 'Blessings', b }));
  return out.sort((x, y) => x.lvl - y.lvl || !!x.id - !!y.id);
}
const wkStats = it => { const m = modsText(it.mods || {}); return [it.stats?.atk && `Attack +${it.stats.atk}`, it.stats?.def && `Defense +${it.stats.def}`, it.stats?.acc && `Accuracy +${it.stats.acc}`, it.stats && it.spd && `${it.spd}s a hit`, it.stats?.crit && `+${pct(it.stats.crit)} critical chance`, it.stats?.critDmg && `+${pct(it.stats.critDmg)} critical damage`, m !== 'No bonus' && m].filter(Boolean).join(' · '); };
function wkRow(sk, u) {
  const L = lvl(sk).L, no = L < u.lvl ? ' no' : '', mark = no ? `<span class="wklk">${LOCK}</span>` : '<span class="wkok">✓</span>';
  if (u.b) return `<div class="card wkrow${no}"><div class="ic">${picIcon(`art/icons/${BLESS_IC[u.b.id] || 'skill-faith'}.webp`)}</div><div><b>${u.b.name}</b><small>${u.b.d}: +${wkPct(u.b.a)}, up to +${wkPct(u.b.b)} at level 80</small><small>${u.b.cost} Favor a minute</small></div>${mark}</div>`;
  if (u.id) { const it = ITEMS[u.id], st = wkStats(it), s = wkSrc(u.id);
    return `<div class="card wkrow${no}" data-item="${u.id}">${rIcon(u.id)}<div><b>${it.name}</b>${st ? `<small>${st}</small>` : ''}<small>${s ? s.t.replace(/ \(Level \d+\)/, '') : ''}</small></div>${mark}</div>`; }
  const a = u.a, sick = a.fail && a.maxAt ? ` · never burns at level ${a.maxAt}` : '', dun = a.dun;
  const icon = a.hp || a.steal || GATHER_SKILLS.includes(sk) && a.look?.img ? `<div class="ic">${miniTarget(a.look)}</div>` : rIcon(a.drop);
  const sub = dun ? 'Dungeon · find Ebony gear here' : a.hp ? `${STAGES.find(s => s.id === a.stage)?.name || ''} · ${fmt(a.hp)} health · ${fmt(a.xp)} XP` : `${fmt(a.xp)} XP${a.qty > 1 && a.drop !== 'favor' ? ` · makes ${a.qty}` : ''}${a.drop === 'favor' ? ` · ${a.qty} Favor` : ''}${GATHER_SKILLS.includes(sk) && ITEMS[a.drop] && ITEMS[a.drop].name !== a.name ? ` · gives ${ITEMS[a.drop].name}` : ''}${ITEMS[a.drop]?.heal ? ` · heals ${ITEMS[a.drop].heal}` : ''}${a.steal ? ` · ${a.gives || (a.range ? 'coins' : ITEMS[a.drop].name)}` : ''}${sick}`;
  return `<div class="card wkrow${no}"${dun ? ' data-wk="b:castle"' : a.hp ? ` data-mon="${a.id}"` : a.steal || a.drop === 'favor' ? '' : ` data-item="${a.drop}"`}>${icon}<div><b>${dun ? CASTLE.title : a.name}</b><small>${sub}</small>${a.tool ? `<small>Uses the ${ITEMS[a.tool].name}</small>` : ''}${a.recipe ? `<small>Made once, with the recipe from ${sideOf(a.recipe).name}</small>` : ''}${a.inputs ? `<span class="wkins">${wkIn(a.inputs)}</span>` : ''}</div>${mark}</div>`;
}
const wkLines = l => `<ul class="wkl">${l.map(x => typeof x === 'function' ? x() : x).filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ul>`;
function wkSkill(sk) {
  const s = SKILL[sk], L = lvl(sk).L, open = skillOpen(sk), all = wkUnlocks(sk), kinds = [...new Set(all.map(u => u.kind))];
  if (wkKind !== 'all' && !kinds.includes(wkKind)) wkKind = 'all';
  const show = all.filter(u => wkKind === 'all' || u.kind === wkKind), lv = [...new Set(show.map(u => u.lvl))], next = lv.find(x => x > L);
  const live = s.actions.filter(a => !a.soon && !a.dev && !a.disabled), mats = sk === 'dexterity' ? ['fl_arrow_bronze', 'fl_bolt_bronze', 'cooked_chicken'] : isCombat(sk) ? ['cooked_chicken', 'whet_coarse'] : [...new Set(live.flatMap(a => Object.keys(a.inputs || {})))];
  const first = TOOL_SKILLS[sk], tools = sk === 'dexterity' ? ['fl_shortbow'] : isCombat(sk) ? ['sword_training', 'shield_training'] : first ? [first] : [...new Set(live.map(a => a.tool).filter(Boolean))];
  const gear = Object.keys(ITEMS).filter(id => ITEMS[id].skill === sk && ITEMS[id].slot && (ITEMS[id].from || ITEMS[id].drop) && COLLECT.includes(id) && (!colSecret(id) || colHas(id))), b = typeof BUILDINGS !== 'undefined' && BUILDINGS.find(x => x.skill === sk && !x.soon);
  const bl = sk === 'faith' ? [] : BLESSINGS.filter(x => x.kind === 'speed:' + sk || x.kind === 'acc:' + sk || (x.kind === 'gem' && sk === 'mining') || (x.kind === 'save' && CRAFT_SKILLS.includes(sk)) || (x.kind === 'dbl' && GATHER_SKILLS.includes(sk)) || (isCombat(sk) && ['cut', 'dmg', 'regen', 'accP'].includes(x.kind)));
  const bonus = gear.map(id => `<div class="card wkrow" data-item="${id}">${rIcon(id)}<div><b>${ITEMS[id].name}</b><small>${wkStats(ITEMS[id])}</small><small>${ITEMS[id].from || wkSrc(id)?.t || ''}</small></div>${colHas(id) ? '<span class="wkok">✓</span>' : ''}</div>`).join('')
    + (b ? `<button class="card wkrow" data-wkgo="home"><div class="ic">${picIcon('art/home/b/home-3.webp')}</div><div><b>${b.name}</b><small>Homestead building: +${wkPct(xpAt(1))} ${s.name} XP, and more with each level</small></div></button>` : '')
    + (bl.length ? `<button class="card wkrow" data-wk="sk:faith"><div class="ic">${skillIcon(SKILL.faith)}</div><div><b>Blessings</b><small>${bl.map(x => `${x.name}: ${x.d[0].toLowerCase() + x.d.slice(1)}`).join('. ')}</small></div></button>` : '')
    + (sk !== 'jewel' && sk !== 'faith' ? `<button class="card wkrow" data-wk="sk:jewel"><div class="ic">${skillIcon(SKILL.jewel)}</div><div><b>Rings and amulets</b><small>Made in Jewelcrafting, and they work in this skill too</small></div></button>` : '');
  return `<div class="achcathead">${skillIcon(s)}<div><b>${s.name}</b><small>${open ? `You're level ${L}` : `Unlocks with the quest “${skillLockQuest(sk)?.name}”`}</small></div>${open && !wkFrom ? `<button class="btn" data-wkskill="${sk}">Open</button>` : ''}</div>
    ${wkCalcCard(sk, `How much ${s.name} to reach a level, and what you\'ll get`)}
    <h2 class="wkh">How it works</h2><div class="card wkcard">${wkLines(WIKI[sk] || [s.d])}</div>
    ${tools.length || mats.length ? `<h2 class="wkh">What you need</h2><div class="list">${[...tools, ...mats].map(wkMat).join('')}</div>` : ''}
    <h2 class="wkh">What unlocks when</h2>${kinds.length > 1 ? `<div class="wkkinds">${[['all', 'All'], ...kinds.map(k => [k, k])].map(([k, t]) => `<button data-wkkind="${k}" aria-pressed="${wkKind === k}">${t}</button>`).join('')}</div>` : ''}
    ${lv.map(x => `<div class="wklv${x === next ? ' next' : ''}"><h3><span>Level ${x}</span>${x === next ? '<em>Next</em>' : ''}</h3><div class="list">${show.filter(u => u.lvl === x).map(u => wkRow(sk, u)).join('')}</div></div>`).join('')}
    ${bonus ? `<h2 class="wkh">Ways to get better at it</h2><div class="list">${bonus}</div>` : ''}`;
}
/* ---------- search: skills, basics, and every item with where to get it ---------- */
function wkFind(q) {
  const t = q.trim().toLowerCase(), hit = x => x.toLowerCase().includes(t), rank = n => n.toLowerCase().startsWith(t) ? 0 : 1;
  const calc = hit('Skill Calculator') || hit('XP level time'), sk = wkSkills().filter(s => hit(s.name)), bs = wkBasics().filter(b => hit(b.name) || hit(b.d)), it = COLLECT.filter(id => !colSecret(id) && hit(ITEMS[id].name)).sort((a, b) => rank(ITEMS[a].name) - rank(ITEMS[b].name) || ITEMS[a].name.localeCompare(ITEMS[b].name));
  const mon = SKILL.strength.actions.filter(m => !m.soon && !m.dev && !m.dun && hit(m.name));
  const html = (calc ? wkCalcCard('', 'How much to do to reach a level') : '') + sk.map(s => `<button class="card wkrow" data-wk="sk:${s.id}"><div class="ic">${skillIcon(s)}</div><div><b>${s.name}</b><small>${s.d}</small></div></button>`).join('')
    + bs.map(b => `<button class="card wkrow" data-wk="b:${b.id}"><div class="ic">${picIcon(b.ic)}</div><div><b>${b.name}</b><small>${b.d}</small></div></button>`).join('')
    + mon.map(m => `<div class="card wkmat"><div class="ic" data-mon="${m.id}">${miniTarget(m.look)}</div><div data-mon="${m.id}"><b>${m.name}</b><small>Level ${m.lvl} monster · ${STAGES.find(s => s.id === m.stage)?.name || ''}</small></div>${wkGo(`act:strength:${m.id}`)}</div>`).join('')
    + it.slice(0, 40).map(wkMat).join('');
  return html ? `<div class="list">${html}</div>${it.length > 40 ? `<p class="note">And ${it.length - 40} more. Type a little more to narrow it down.</p>` : ''}` : `<p class="empty">Nothing matches “${q.replace(/[<>&"]/g, '')}”.</p>`;
}
const wkTile = (go, icon, name, sub) => `<button class="achtile" data-wk="${go}">${icon}<b>${name}</b><small>${sub}</small></button>`;
const wkHome = () => `<div class="achgrid">${wkSkills().map(s => wkTile('sk:' + s.id, skillIcon(s), s.name, skillOpen(s.id) ? `Level ${lvl(s.id).L}` : 'Not unlocked yet')).join('')}</div>
  <h2 class="wkh">The basics</h2><div class="list">${wkBasics().map(b => `<button class="card wkrow" data-wk="b:${b.id}"><div class="ic">${picIcon(b.ic)}</div><div><b>${b.name}</b><small>${b.d}</small></div><span class="wkarr">›</span></button>`).join('')}</div>`;
const wkFront = () => `${wkCalcCard('', 'How much to do to reach a level, how long it takes, and what you\'ll get')}<h2 class="wkh">Skills</h2>${wkHome()}`;
function rWiki() {
  const p = $('p-wiki'), [k, id] = (wkPage || '').split(':');
  if (!wkPage) {
    const q = $('wkQ'); if (q && $('wkBody')) { if (q.value !== wkQ) q.value = wkQ; $('wkBody').innerHTML = wkQ.trim() ? wkFind(wkQ) : wkFront(); return; }   // keeps the cursor in the search box when something levels up
    p.innerHTML = `<div class="wktop"><h1>Guide</h1><small>How every skill works, what unlocks when, and where to find things.</small></div><input type="search" id="wkQ" placeholder="Search skills and items" value="${wkQ.replace(/"/g, '&quot;')}" aria-label="Search the Guide" autocomplete="off"><div id="wkBody">${wkQ.trim() ? wkFind(wkQ) : wkFront()}</div>`;
    return;
  }
  const back = `<button class="achback" data-wkback="1">‹ ${wkFrom ? `Back to ${SKILL[wkFrom].name}` : wkQ.trim() ? 'Search results' : 'Guide'}</button>${wkFrom ? '<button class="achback wkall" data-wk="">All guides</button>' : ''}`;
  if (k === 'c') return rCalc(p, back);
  const b = k === 'b' && WIKI_BASICS.find(x => x.id === id);
  const kx = p.querySelector('.wkkinds')?.scrollLeft || 0;
  p.innerHTML = back + (b ? `<div class="achcathead">${picIcon(b.ic)}<div><b>${b.name}</b><small>${b.d}</small></div></div><div class="card wkcard">${wkLines(b.l())}</div>` : wkSkill(id));
  if (kx) { const c = p.querySelector('.wkkinds'); if (c) c.scrollLeft = kx; }
}
/* Open a page. from: the skill whose (i) was tapped, so Back returns there */
function openWiki(page, from) { wkPage = page || null; wkFrom = from || null; wkKind = 'all'; if (!page) wkQ = ''; $('p-wiki').innerHTML = ''; go('wiki'); }
const wkTop = () => { $('main').scrollTop = 0; $('scroller').scrollTop = 0; };
let wkScroll = 0;
document.addEventListener('click', e => {
  const t = e.target.closest('.wkin,[data-wk],[data-wkback],[data-wkkind],[data-wkskill],[data-wkgo],#sceneInfo'); if (!t) return; const d = t.dataset;
  if (t.classList.contains('wkin')) return openSheet(d.item);
  if (t.id === 'sceneInfo') return openWiki('sk:' + vs, vs);
  if (d.wkskill) return openSkill(d.wkskill);
  if (d.wkgo) return go(d.wkgo);
  if (d.wkkind) { wkKind = d.wkkind; const y = $('main').scrollTop, z = $('scroller').scrollTop; rWiki(); $('main').scrollTop = y; $('scroller').scrollTop = z; return; }
  if (d.wkback) { if (wkFrom) { const s = wkFrom; wkFrom = null; return openSkill(s); } wkPage = null; rWiki(); $('main').scrollTop = wkScroll; $('scroller').scrollTop = wkScroll; return; }
  if (!wkPage) wkScroll = Math.max($('main').scrollTop, $('scroller').scrollTop); if (!d.wk) { wkQ = ''; wkFrom = null; }
  wkPage = d.wk || null; wkKind = 'all'; const c = document.querySelector('.wkkinds'); if (c) c.scrollLeft = 0; if (view !== 'wiki') go('wiki'); else { rWiki(); wkTop(); }
});
document.addEventListener('input', e => { if (e.target.id === 'wkQ') { wkQ = e.target.value; $('wkBody').innerHTML = wkQ.trim() ? wkFind(wkQ) : wkFront(); } });
$('sceneInfo').addEventListener('pointerdown', e => e.stopPropagation());   // not a tap for a Perfect hit
document.querySelector('.tabs').addEventListener('click', e => { if (e.target.closest('[data-tab=wiki]')) { wkPage = null; wkFrom = null; } }, true);
