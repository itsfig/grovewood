/* =========================================================
   ACHIEVEMENTS AND PATCH NOTES
   Both are plain lists: add an entry and it shows up.
   ========================================================= */

/* ACHIEVEMENTS
   progress() returns a number; the achievement is done when it reaches goal.
   pts are achievement points, given as soon as it's done; your total is what Rankings use.
   cat groups it in the Journal (see ACH_CATS). icon is a skill id (or 'trophy'). */
const st = () => S.stats;
const combatKills = () => SKILLS.filter(s => s.group === 'combat').reduce((t, s) => t + (st().acts[s.id] || 0), 0);
const gearOwned = () => Object.keys(S.inv).filter(id => ITEMS[id]?.slot && S.inv[id] > 0).length;
const ACH_CATS = [   // each is a tile in the Journal (skill: that skill's icon, img: a picture)
  { id: 'logging', name: 'Logging', skill: 'logging' }, { id: 'mining', name: 'Mining', skill: 'mining' }, { id: 'smithing', name: 'Smithing', skill: 'smithing' },
  { id: 'fishing', name: 'Fishing', skill: 'fishing' }, { id: 'cooking', name: 'Cooking', skill: 'cooking' }, { id: 'fletching', name: 'Fletching', skill: 'fletching' },
  { id: 'combat', name: 'Combat', skill: 'strength' }, { id: 'quests', name: 'Quests', img: 'art/npc/bram-face.webp' }, { id: 'homestead', name: 'Homestead', img: 'art/home/b/home-3.webp' }, { id: 'wealth', name: 'Wealth', img: 'art/icons/wealth.webp' },
  { id: 'collection', name: 'Collection', img: 'art/icons/helmet.webp' }, { id: 'general', name: 'General', img: 'art/icons/trophy.webp' },
];
const achPoints = () => ACHIEVEMENTS.filter(a => S.ach[a.id]).reduce((t, a) => t + a.pts, 0);
const achShown = () => ACHIEVEMENTS.filter(a => !a.hidden || S.ach[a.id]);   // hidden ones only show once earned
const ACHIEVEMENTS = [];
/* 0.1.60: every skill climbs the same ladder (actions, then levels to 70), plus its own feats.
   Ids of achievements from before stay the same, so nobody loses one they've earned. */
const LADDER_ACTS = [[100, 5], [1000, 10], [10000, 25], [100000, 50]];
const LADDER_LVLS = [[10, 10, 'Apprentice'], [20, 15, 'Seasoned'], [30, 25, 'Expert'], [40, 25, 'Veteran'], [50, 50, 'Elite'], [60, 50, 'Grand'], [70, 100, 'Master']];
const n1 = v => v.toLocaleString('en-US');
function ladder(o) {   // o: { sk, cat, icon, noun, act (desc for doing it N times), actIds[4], actNames[4], actPts[4]?, lvlIds{}, progress? }
  LADDER_ACTS.forEach(([g, p], i) => ACHIEVEMENTS.push({ cat: o.cat, id: o.actIds[i], icon: o.icon, name: o.actNames[i], desc: o.act(n1(g)), goal: g, pts: o.actPts?.[i] ?? p, progress: o.progress || (() => st().acts[o.sk] || 0) }));
  LADDER_LVLS.forEach(([L, p, t]) => ACHIEVEMENTS.push({ cat: o.cat, id: o.lvlIds?.[L] || `${o.sk}_l${L}`, icon: o.icon, name: o.lvlNames?.[L] || `${t} ${o.noun}`, desc: `Reach ${SKILL[o.sk].name} level ${L}`, goal: L, pts: o.lvlPts?.[L] ?? p, progress: () => lvl(o.sk).L }));
}
const made1 = id => st().targets[id] || 0;
const had = id => S.everHad?.[id] ? 1 : 0;
const RARE_GEAR = ['body_flannel', 'belt_utility', 'mine_overalls', 'mine_helmet', 'hammer_ornate', 'smith_apron', 'smith_goggles', 'chef_hat', 'chef_apron'];
const SET_PIECES = ['helm', 'gloves', 'boots', 'sword', 'shield', 'legs', 'plate'];
const setWorn = k => SET_PIECES.filter(p => isEquipped(`${p}_${k}`)).length;
const liveSkills = () => SKILLS.filter(s => s.actions && !s.soon);
const bld = () => typeof BUILDINGS !== 'undefined' ? BUILDINGS.filter(b => !b.soon) : [];
const feat = (cat, id, icon, name, desc, goal, pts, progress, more) => ACHIEVEMENTS.push({ cat, id, icon, name, desc, goal, pts, progress, ...more });

ladder({ sk: 'logging', cat: 'logging', icon: 'logging', noun: 'logger', act: n => `Chop ${n} logs`, actIds: ['logs100', 'logs1k', 'logs10k', 'logs100k'], actNames: ['Splinters', 'Woodpile', 'Clear-cutter', 'Timber baron'], actPts: [5, 25, 100, 50], lvlIds: { 10: 'log10', 20: 'log20', 30: 'log30' } });
feat('logging', 'log_yew', 'logging', 'Heart of the forest', 'Chop a Yew tree', 1, 25, () => made1('yew'));
feat('logging', 'log_dress', 'logging', 'Dressed for the woods', 'Own the Lumberjack flannel and Utility belt', 2, 50, () => had('body_flannel') + had('belt_utility'));
ladder({ sk: 'mining', cat: 'mining', icon: 'mining', noun: 'miner', act: n => `Mine ${n} ores`, actIds: ['ore100', 'ore1k', 'ore10k', 'ore100k'], actNames: ['Pebbles', 'Deep digger', 'Mountain mover', 'Hollow hills'], actPts: [5, 25, 25, 50], lvlIds: { 10: 'mine10', 30: 'mine30' } });
feat('mining', 'gem1', 'mining', 'Shiny!', 'Find your first uncut gem', 1, 10, () => GEM_LIST.some(g => S.everHad?.[g.id]) ? 1 : 0);
feat('mining', 'gem_dia', 'mining', 'Diamond in the rough', 'Find an uncut diamond', 1, 50, () => had('gem_diamond'));
feat('mining', 'ore_ember', 'mining', 'Ember heart', 'Mine Ember ore', 1, 25, () => had('ore_ember'));
ladder({ sk: 'smithing', cat: 'smithing', icon: 'smithing', noun: 'smith', act: n => `Smith ${n} times`, actIds: ['smith100', 'smith1k', 'smith10k', 'smith100k'], actNames: ['Sparks fly', 'Ring of the anvil', 'Iron arms', 'Ten thousand hammers'], actPts: [10, 10, 25, 50], lvlIds: { 10: 'smith10', 30: 'smith30' } });
feat('smithing', 'forge1', 'smithing', 'Handmade', 'Forge your first piece of gear', 1, 10, () => RECIPES.filter(r => r.group !== 'Bars').reduce((t, r) => t + (st().targets[r.id] || 0), 0));
feat('smithing', 'set_steel_f', 'smithing', 'Steel yourself', 'Forge every piece of a Steel set', 7, 25, () => SET_PIECES.filter(p => made1(`f_${p}_steel`) > 0).length);
feat('smithing', 'plate_ember_f', 'smithing', 'Born in fire', 'Forge an Emberforged platebody', 1, 50, () => made1('f_plate_ember'));
ladder({ sk: 'fishing', cat: 'fishing', icon: 'fishing', noun: 'angler', act: n => `Catch ${n} fish`, actIds: ['fish100', 'fish1k', 'fish10k', 'fish100k'], actNames: ['Nibbles', 'Full net', 'Salt in the veins', 'Lord of the river'], actPts: [5, 25, 25, 50], lvlIds: { 10: 'fishl10', 30: 'fishl30' } });
feat('fishing', 'fishshark', 'fishing', 'Bigger boat', 'Catch a shark', 1, 50, () => had('raw_shark'));
feat('fishing', 'fishtools', 'fishing', 'Tackle box', 'Own every fishing tool', 5, 25, () => ['fish_net', 'fish_pole', 'fish_pole2', 'fish_harpoon', 'fish_harpoon2'].filter(had).length);
ladder({ sk: 'cooking', cat: 'cooking', icon: 'cooking', noun: 'cook', act: n => `Cook ${n} times`, actIds: ['cook100', 'cook1k', 'cook10k', 'cook100k'], actNames: ['Kitchen help', 'Line cook', 'Head chef', 'Feeds the village'] });
feat('cooking', 'burnt100', 'cooking', 'Burnt offering', 'Burn 100 pieces of food', 100, 10, () => st().burnt || 0);
feat('cooking', 'ray1k', 'cooking', 'Ray of sunshine', 'Cook 1,000 rays', 1000, 50, () => made1('c_ray'));
feat('cooking', 'chef_dress', 'cooking', 'Dressed for dinner', 'Own the Chef\'s hat and Chef\'s apron', 2, 50, () => had('chef_hat') + had('chef_apron'));
ladder({ sk: 'fletching', cat: 'fletching', icon: 'fletching', noun: 'fletcher', act: n => `Finish ${n} fletching jobs`, actIds: ['flet100', 'flet1k', 'flet10k', 'flet100k'], actNames: ['Whittler', 'Quiver full', 'Arrow storm', 'Fletcher of legend'], actPts: [5, 25, 25, 50], lvlIds: { 10: 'fletl10', 30: 'fletl30' } });
feat('fletching', 'fletyew', 'fletching', 'Heartwood', 'Make a Yew longbow', 1, 25, () => had('fl_yew_bow'));
feat('fletching', 'flet_ember', 'fletching', 'Ember-tipped', 'Make Emberforged arrows', 1, 25, () => had('fl_arrow_ember'));
/* Combat: kills instead of actions; levels are Strength levels */
[[10, 5, 'kill10', 'First blood'], [100, 25, 'kill100', 'Monster hunter'], [1000, 100, 'kill1k', 'Slayer'], [10000, 100, 'kill10k', 'Scourge of the farm']].forEach(([g, p, id, name]) => feat('combat', id, 'strength', name, `Defeat ${n1(g)} monsters`, g, p, combatKills));
LADDER_LVLS.forEach(([L, p, t]) => feat('combat', L === 10 ? 'style10' : `strength_l${L}`, 'strength', L === 10 ? 'Trained fighter' : `${t} fighter`, `Reach Strength level ${L}`, L, p, () => lvl('strength').L));
feat('combat', 'wolf', 'strength', 'Big bad wolf', 'Defeat a Wolf', 1, 10, () => made1('wolf'));
feat('combat', 'troll', 'strength', 'Troll toppler', 'Defeat a Troll', 1, 50, () => made1('troll'));
feat('combat', 'goblin100', 'strength', 'Goblin bane', 'Defeat 100 Goblins', 100, 25, () => made1('goblin'));
feat('combat', 'bestiary', 'strength', 'Bestiary', 'Defeat one of every kind of monster', () => MONSTERS.filter(m => !m.dev && !m.soon).length, 25, () => MONSTERS.filter(m => !m.dev && !m.soon && made1(m.id) > 0).length);
feat('combat', 'troll100', 'strength', 'Troll hunter', 'Defeat 100 Trolls', 100, 50, () => made1('troll'));
feat('combat', 'allstyles', 'strength', 'Jack of all styles', 'Reach level 10 in Strength, Dexterity and Spirit', 10, 50, () => Math.min(...['strength', 'dexterity', 'spirit'].map(s => lvl(s).L)), { hidden: true });   // back when Dexterity and Spirit return
/* Quests: one for each story finished */
[['main1', 10, 'Welcome to Grovewood', 'Getting Started'], ['main2', 25, 'Goblin-proof', 'Arming Up'], ['home1', 25, 'Home sweet home', 'A Place to Call Home'], ['home2', 50, 'King of the hill', 'Into the Hills']].forEach(([L, p, name, story]) => feat('quests', 'q_' + L, null, name, `Finish the story ${story}`, 1, p, () => lineDone(L) ? 1 : 0, { img: 'art/npc/' + ({ main1: 'bram', main2: 'hale', home1: 'bram', home2: 'hale' })[L] + '-face.webp' }));
/* Homestead (img: a picture shown instead of a skill icon) */
const hImg = (b, n) => ({ img: `art/home/b/${b}-${n}.webp` });
feat('homestead', 'h_claim', null, 'A place of my own', 'Unlock your Homestead', 1, 10, () => typeof homeOn === 'function' && homeOn() ? 1 : 0, hImg('home', 1));
feat('homestead', 'h_first', null, 'Groundbreaking', 'Build your first building', 1, 10, () => typeof homeBuilt === 'function' ? homeBuilt() : 0, hImg('kitchen', 1));
feat('homestead', 'h_five', null, 'Busy builder', 'Build or upgrade 5 times', 5, 25, () => typeof homeBuilt === 'function' ? homeBuilt() : 0, hImg('woodshed', 2));
feat('homestead', 'h_hills', null, 'Into the hills', 'Unlock Rocky Hills', 1, 25, () => typeof areaOpen === 'function' && areaOpen('north') ? 1 : 0, hImg('mine', 3));
feat('homestead', 'h_rush', null, 'No time to wait', 'Finish a build early with coins', 1, 10, () => st().rushed ? 1 : 0, hImg('forge', 1));
feat('homestead', 'h_all10', null, 'Village of ten', 'Get every building to level 10', () => bld().length || 5, 25, () => bld().filter(b => levelOf(b.id) >= 10).length, hImg('kitchen', 2));
feat('homestead', 'h_all20', null, 'Pillar of the community', 'Get every building to level 20', () => bld().length || 5, 50, () => bld().filter(b => levelOf(b.id) >= 20).length, hImg('woodshed', 3));
feat('homestead', 'h_max', null, 'Master builder', 'Get a building to level 29', 1, 25, () => bld().some(b => levelOf(b.id) >= H_MAX) ? 1 : 0, hImg('forge', 3));
feat('homestead', 'h_all', null, 'Grand estate', 'Get every building to level 29', 1, 100, () => bld().length && bld().every(b => levelOf(b.id) >= H_MAX) ? 1 : 0, hImg('home', 3));
feat('homestead', 'h_upkeep', null, 'Landlord', 'Pay 10,000 coins of upkeep', 10000, 10, () => st().upkeep || 0, hImg('mine', 1));
/* Wealth */
const W = { img: 'art/icons/wealth.webp' }, P = { img: 'art/icons/platinum.webp' };
[[1000, 10, 'coins1k', 'Pocket money'], [10000, 25, 'coins10k', 'Merchant'], [100000, 100, 'coins100k', 'Tycoon'], [1e6, 50, 'coins1m', 'Magnate'], [1e7, 100, 'coins10m', 'Golden touch']].forEach(([g, p, id, name]) => feat('wealth', id, null, name, `Earn ${g >= 1e6 ? `${g / 1e6} million` : n1(g)} coins from selling`, g, p, () => st().coins, W));
feat('wealth', 'hold1m', null, 'Wealthy', 'Have 1 million coins at once', 1e6, 50, () => S.coins, W);
feat('wealth', 'rare_sold', null, 'One in ten thousand', 'Sell a rare skill item', 1, 25, () => st().rareSold || 0, W);
feat('wealth', 'p_lucky', null, 'Lucky find', 'Find Platinum while skilling or fighting', 1, 10, () => st().plat || 0, P);
feat('wealth', 'p_100', null, 'Platinum hoard', 'Have 100 Platinum', 100, 25, () => S.plat || 0, P);
[[3, 10, 'd_3', 'Regular'], [7, 25, 'd_7', 'Faithful'], [30, 100, 'd_30', 'Devoted']].forEach(([g, p, id, name]) => feat('wealth', id, null, name, `Claim the daily reward ${g} days in a row`, g, p, () => S.daily?.best || 0, W));
/* Collection: a set counts when all 7 pieces are worn together */
const C1 = { img: 'art/icons/helmet.webp' };
feat('collection', 'gear5', null, 'Kitted out', 'Own 15 pieces of gear', 15, 10, gearOwned, C1);
feat('collection', 'legend', null, 'Legendary', 'Own a Legendary item', 1, 25, () => Object.keys(S.inv).filter(id => S.inv[id] > 0 && ITEMS[id]?.rarity === 'legendary').length, C1);
[['bronze', 10, 'Bronze age'], ['iron', 15, 'Iron-clad'], ['steel', 25, 'Steel-clad'], ['moon', 50, 'Moonlit'], ['ember', 100, 'Ember knight']].forEach(([k, p, name]) => feat('collection', 'set_' + k, null, name, `Wear a full ${({ bronze: 'Bronze', iron: 'Iron', steel: 'Steel', moon: 'Moonsilver', ember: 'Emberforged' })[k]} set`, 7, p, () => setWorn(k), { img: `art/icons/armor-${k}-plate.webp` }));
feat('collection', 'rare_all', null, 'The full collection', 'Own all 9 rare skill items', 9, 100, () => RARE_GEAR.filter(had).length, C1);
/* General */
const T = { img: 'art/icons/trophy.webp' };
[[25, 10, 'total25', 'Well rounded'], [50, 50, 'total50', 'Adventurer'], [100, 25, 'total100', 'Jack of all trades'], [200, 50, 'total200', 'Local hero'], [300, 50, 'total300', 'Pride of Grovewood'], [400, 100, 'total400', 'Living legend']].forEach(([g, p, id, name]) => feat('general', id, null, name, `Reach total level ${g}`, g, p, totalLvl, T));
feat('general', 'maxed', null, 'Maxed out', 'Reach level 70 in every skill', () => liveSkills().length, 100, () => liveSkills().filter(s => lvl(s.id).L >= MAX_LVL).length, T);
[[3600, 10, 'hour', 'Making yourself at home', 'Play for 1 hour'], [36000, 25, 'hour10', 'Regular face', 'Play for 10 hours'], [360000, 50, 'hour100', 'Part of the furniture', 'Play for 100 hours']].forEach(([g, p, id, name, desc]) => feat('general', id, null, name, desc, g, p, () => st().played, { ...T, fmtv: v => dur(v) }));
feat('general', 'idle24', null, 'Idle hands', 'Spend 24 hours away while your character works', 86400, 25, () => st().away, { ...T, fmtv: v => dur(v) });
feat('general', 'idle7d', null, 'Long nap', 'Spend 7 days away in total', 604800, 50, () => st().away, { ...T, fmtv: v => dur(v) });
feat('general', 'tq10', null, 'Planner', 'Finish 10 tasks from the Task queue', 10, 10, () => st().tqDone || 0, { img: 'art/icons/task-queue.webp' });
feat('general', 'tq100', null, 'Clockwork', 'Finish 100 tasks from the Task queue', 100, 25, () => st().tqDone || 0, { img: 'art/icons/task-queue.webp' });
/* a goal can be worked out when it's read (number of monsters, buildings or skills) */
ACHIEVEMENTS.forEach(a => { if (typeof a.goal === 'function') { const f = a.goal; Object.defineProperty(a, 'goal', { get: f }); } });


/* QUEST CHAINS (reworked 0.1.58): quests done one after another, told by the people of Grovewood.
   Progress counts from when a quest starts (what you did before doesn't count), except quests marked abs
   (owning or wearing something, reaching a level). Each has a goal, a coin reward, a hint (how to do it),
   an npc and a line they say (the story), and `go`: where its Go button takes you.
   unlock: skills that open when the quest is finished. The first chain doubles as the guide for new players. */
const NPCS = {
  bram: { name: 'Elder Bram',   img: 'art/npc/bram.webp' },
  marta: { name: 'Marta',       img: 'art/npc/marta.webp' },
  hale: { name: 'Captain Hale', img: 'art/npc/hale.webp' },
  wren: { name: 'Old Wren',     img: 'art/npc/wren.webp' },
};
const own = id => (S.inv[id] || 0) > 0 || (typeof isEquipped === 'function' && isEquipped(id));
const made = id => st().targets[id] || 0;
const cooked = () => made('c_chicken') + made('c_beef');
const cookedFish = () => Object.keys(st().targets).filter(k => /^c_/.test(k) && !['c_chicken', 'c_beef'].includes(k)).reduce((t, k) => t + made(k), 0);
const piecesHave = list => list.filter(p => own(p + '_bronze') || made('f_' + p + '_bronze') > 0).length;
const BRONZE_SET = ['helm', 'gloves', 'boots', 'sword', 'shield', 'legs', 'plate'];
const QUESTS = [
  /* Getting Started: every basic action, one skill at a time */
  { id: 'g1', npc: 'bram', say: 'New in Grovewood? Good, I need hands. Take this axe and fell me a few trees. Your arms will do the rest.',
    name: 'First logs', desc: 'Chop 10 logs', hint: 'Open Logging and pick a tree. Your character keeps chopping on their own, even while you\'re away.', go: 'skill:logging', goal: 10, reward: 50, progress: () => st().acts.logging || 0 },
  { id: 'g2', npc: 'bram', say: 'Logs don\'t carry themselves. Check your pack, see what you\'ve got.',
    name: 'Take a look', desc: 'Open your Inventory', hint: 'Everything you gather goes into your Inventory. Tap any item to see what it does.', go: 'bag', goal: 1, reward: 25, progress: () => st().bagOpens || 0 },
  { id: 'g3', npc: 'bram', say: 'Sell a few. Coin buys tools, and tools are next.', unlock: ['mining'],
    name: 'Pocket change', desc: 'Sell an item from your Inventory', hint: 'Tap an item in your Inventory and sell a few for coins.', go: 'bag', goal: 1, reward: 25, progress: () => st().sold || 0 },
  { id: 'g4', npc: 'bram', say: 'The hills are full of copper and tin. You\'ll want a pickaxe, not that axe.',
    name: 'A pick of your own', desc: 'Buy a Bronze pickaxe', hint: 'Open the Shop and buy a Bronze pickaxe from Tools. It costs 25 coins.', go: 'shop', goal: 1, reward: 25, abs: true, progress: () => own('pick_bronze') ? 1 : 0 },
  { id: 'g5', npc: 'bram', say: 'Copper and tin, both. Marta at the forge will know what to do with them.', unlock: ['smithing'],
    name: 'Dig in', desc: 'Mine 10 ores', hint: 'Open Mining and mine Copper and Tin. You need both to make bronze.', go: 'skill:mining', goal: 10, reward: 50, progress: () => st().acts.mining || 0 },
  { id: 'g6', npc: 'marta', say: 'Bram sent you? Fine. You\'ll need your own hammer. Mine stays with me.',
    name: 'Hammer time', desc: 'Buy a Bronze hammer', hint: 'Open the Shop and buy a Bronze hammer from Tools. It costs 25 coins.', go: 'shop', goal: 1, reward: 25, abs: true, progress: () => own('hammer_bronze') ? 1 : 0 },
  { id: 'g7', npc: 'marta', say: 'One copper, one tin, a lot of heat. Make me three bars.',
    name: 'Hot metal', desc: 'Make 3 Bronze bars', hint: 'In Smithing, open Bars and make Bronze bars. Each one takes 1 Copper and 1 Tin ore.', go: 'skill:smithing', goal: 3, reward: 75, progress: () => made('r_bronze') },
  { id: 'g8', npc: 'marta', say: 'Now turn a bar into something useful. A helmet. You\'ll thank me soon.',
    name: 'Something to wear', desc: 'Make a Bronze helmet', hint: 'In Smithing, open Armor and make a Bronze helmet from 1 Bronze bar. It needs Smithing level 2.', go: 'skill:smithing', goal: 1, reward: 75, abs: true, progress: () => own('helm_bronze') || made('f_helm_bronze') ? 1 : 0 },
  { id: 'g9', npc: 'hale', say: 'Goblins in the fields again. Put that helmet on and come to the farm.', unlock: ['strength'],
    name: 'Suit up', desc: 'Equip your Bronze helmet', hint: 'Open your Inventory, tap the Bronze helmet on the Gear tab, then tap Equip.', go: 'bag', goal: 1, reward: 50, abs: true, progress: () => isEquipped('helm_bronze') ? 1 : 0 },
  { id: 'g10', npc: 'hale', say: 'Start small. The slimes are slow, sticky and mostly harmless.',
    name: 'Into the fray', desc: 'Defeat 3 Slimes', hint: 'Tap Strength on the Skills screen, then fight a Slime on the Farm.', go: 'combat', goal: 3, reward: 50, progress: () => made('slime') },
  { id: 'g11', npc: 'hale', say: 'The goblins scattered the hens. Round some up. The village has to eat.', unlock: ['cooking'],
    name: 'Farm fresh', desc: 'Collect 5 Raw chicken', hint: 'Chickens unlock at Strength level 3. Each one drops Raw chicken.', go: 'combat', goal: 5, reward: 75, progress: () => (S.stats.loot?.chicken?.raw_chicken || 0) },
  { id: 'g12', npc: 'bram', say: 'Raw chicken won\'t do anyone good. Get it over a fire. Some will burn. Everyone\'s does.',
    name: 'Campfire cook', desc: 'Cook 5 Raw chicken', hint: 'Open Cooking and cook your Raw chicken. Some may burn at first.', go: 'skill:cooking', goal: 5, reward: 100, progress: cooked },
  { id: 'g13', npc: 'hale', say: 'Rats bite harder. Bring food: you\'ll eat it when you\'re hurt. Come back in one piece and you\'re one of us.', unlock: ['fishing'],
    name: 'Packed lunch', desc: 'Defeat a Giant rat', hint: 'Giant rats unlock at Strength level 5. Your cooked food is eaten automatically when your health runs low.', go: 'combat', goal: 1, reward: 125, progress: () => made('rat') },
  /* Arming Up: Fishing, a full Bronze set, and the first Goblins */
  { id: 'a1', npc: 'hale', say: 'We can\'t fight goblins on an empty stomach. See Old Wren by the river.',
    name: 'Down by the river', desc: 'Buy a Fishing net', hint: 'Open the Shop and buy a Fishing net from Tools. It costs 25 coins.', go: 'shop', goal: 1, reward: 25, abs: true, progress: () => own('fish_net') ? 1 : 0 },
  { id: 'a2', npc: 'wren', say: 'Crawfish! Easiest catch there is. Once pulled one out the size of a dog. True story.',
    name: 'Catch of the day', desc: 'Catch 15 Crawfish', hint: 'Open Fishing and fish for Crawfish with your net.', go: 'skill:fishing', goal: 15, reward: 75, progress: () => made('f_crawfish') },
  { id: 'a3', npc: 'wren', say: 'Don\'t eat them raw like I did that one winter. Cook them.',
    name: 'Fish supper', desc: 'Cook 10 fish', hint: 'Open Cooking and cook your fish. Any fish counts.', go: 'skill:cooking', goal: 10, reward: 100, progress: cookedFish },
  { id: 'a4', npc: 'marta', say: 'You want real armor? Then I want real ore. Copper and tin, plenty of both.',
    name: 'More ore', desc: 'Mine 30 ores', hint: 'Mine Copper and Tin. A full Bronze set takes 15 bars.', go: 'skill:mining', goal: 30, reward: 150, progress: () => st().acts.mining || 0 },
  { id: 'a5', npc: 'marta', say: 'A full set takes fifteen bars. Get smelting.',
    name: 'Bars for the forge', desc: 'Make 15 Bronze bars', hint: 'In Smithing, open Bars and make Bronze bars.', go: 'skill:smithing', goal: 15, reward: 200, progress: () => made('r_bronze') },
  { id: 'a6', npc: 'marta', say: 'Start with the small pieces. And a sword, since you\'ll be swinging something.',
    name: 'Hands and feet', desc: 'Make Bronze gloves, boots and a sword', hint: 'In Smithing, gloves and boots are under Armor and the sword is under Weapons. The sword needs Smithing level 5.', go: 'skill:smithing', goal: 3, reward: 150, abs: true, progress: () => piecesHave(['gloves', 'boots', 'sword']) },
  { id: 'a7', npc: 'marta', say: 'Now the hard part. Plate takes patience. Don\'t rush my anvil.',
    name: 'Heavy plate', desc: 'Make a Bronze shield, platelegs and platebody', hint: 'In Smithing, open Armor. The platebody needs Smithing level 10 and 5 bars.', go: 'skill:smithing', goal: 3, reward: 250, abs: true, progress: () => piecesHave(['shield', 'legs', 'plate']) },
  { id: 'a8', npc: 'marta', say: 'Look at that. You almost look like you know what you\'re doing.',
    name: 'Head to toe', desc: 'Equip all 7 Bronze pieces', hint: 'Open your Inventory, tap each Bronze piece on the Gear tab and tap Equip.', go: 'bag', goal: 7, reward: 100, abs: true, progress: () => BRONZE_SET.filter(p => isEquipped(p + '_bronze')).length },
  { id: 'a8s', npc: 'marta', say: 'A blade is only as good as its edge. Take these whetstones, and use one before that sword goes dull.', gift: { whet_coarse: 25 },
    name: 'Keep it sharp', desc: 'Sharpen your sword with a whetstone', hint: 'Swords wear as you fight. Fight any monster for a minute, then tap Sharp at the bottom right of the fight and Sharpen now. Whetstones are used by themselves at 50%, and the Shop sells more.', go: 'combat', goal: 1, reward: 50, progress: () => st().sharpened || 0 },
  { id: 'a9', npc: 'hale', say: 'Armor won\'t swing the sword for you. Train on the farm until you\'re ready.',
    name: 'Toughen up', desc: 'Reach Strength level 10', hint: 'Keep fighting on the Farm. Tougher monsters give more XP.', go: 'combat', goal: 10, reward: 300, abs: true, progress: () => lvl('strength').L },
  { id: 'a10', npc: 'hale', say: 'They\'re at the fences. Drive them back to the woods.',
    name: 'Goblin trouble', desc: 'Defeat 5 Goblins', hint: 'Goblins are on the Farm at Strength level 10. Bring cooked food.', go: 'combat', goal: 5, reward: 500, progress: () => made('goblin') },
  /* A Place to Call Home: finishing it opens the Homestead */
  { id: 'hs1', npc: 'bram', say: 'The village wants to thank you. There\'s a clearing past the old oaks. It\'s yours, once it\'s cleared.',
    name: 'Clearing the land', desc: 'Chop 50 logs', hint: 'Chop any trees in Logging. Every log counts.', go: 'skill:logging', goal: 50, reward: 150, progress: () => st().acts.logging || 0 },
  { id: 'hs2', npc: 'bram', say: 'A home needs a good foundation. Stone from the hills, and ore for Marta.',
    name: 'Stone and ore', desc: 'Mine 40 ores', hint: 'Mine any rocks in Mining. Every ore counts.', go: 'skill:mining', goal: 40, reward: 150, progress: () => st().acts.mining || 0 },
  { id: 'hs3', npc: 'marta', say: 'Nails, hinges, brackets. Ten bars\' worth. I\'m not doing it for free, so you are.',
    name: 'Nails and hinges', desc: 'Make 10 Bronze bars', hint: 'In Smithing, open Bars and make Bronze bars.', go: 'skill:smithing', goal: 10, reward: 200, progress: () => made('r_bronze') },
  { id: 'hs4', npc: 'bram', say: 'Half the village is coming to help you build. Builders eat. A lot.',
    name: 'Feeding the crew', desc: 'Cook 15 pieces of food', hint: 'Cook anything in Cooking: chicken, beef or fish.', go: 'skill:cooking', goal: 15, reward: 200, progress: () => cooked() + cookedFish() },
  { id: 'hs5', npc: 'hale', say: 'The goblins have found your clearing. Show them it\'s taken.',
    name: 'Trouble on the land', desc: 'Defeat 10 Goblins', hint: 'Fight Goblins on the Farm. Bring cooked food.', go: 'combat', goal: 10, reward: 500, progress: () => made('goblin') },
  /* Into the Hills: finishing it opens Rocky Hills (the Mine and the Woodshed) */
  { id: 'hh0', npc: 'bram', say: 'Every great house starts as a tent. Pitch yours.',
    name: 'Pitch your tent', desc: 'Build your Tent on the Homestead', hint: 'Tap the empty plot in the Clearing and pitch a Tent. It only needs a few Normal logs.', go: 'home', goal: 1, reward: 50, abs: true, progress: () => typeof levelOf === 'function' && levelOf('home') >= 1 ? 1 : 0 },
  { id: 'hh1', npc: 'bram', say: 'A tent and nothing else isn\'t a home. Build something. Anything.',
    name: 'Settling in', desc: 'Build 2 things on your Homestead', hint: 'Tap an empty plot or a building in the Clearing to build or upgrade it.', go: 'home', goal: 2, reward: 200, progress: () => typeof homeBuilt === 'function' ? homeBuilt() : 0 },
  { id: 'hh2', npc: 'bram', say: 'There\'s a rocky path north of your land. Break up the stone so you can climb it.',
    name: 'A path uphill', desc: 'Mine 60 ores', hint: 'Mine any rocks in Mining. Every ore counts.', go: 'skill:mining', goal: 60, reward: 250, progress: () => st().acts.mining || 0 },
  { id: 'hh3', npc: 'bram', say: 'The hillside needs timber to hold it up. I\'ve seen it slide. Twice.', unlock: ['fletching'],
    name: 'Timber supports', desc: 'Chop 80 logs', hint: 'Chop any trees in Logging. Every log counts.', go: 'skill:logging', goal: 80, reward: 250, progress: () => st().acts.logging || 0 },
  { id: 'hk1', npc: 'hale', say: 'Something\'s howling up there at night. My watch needs arrows. Get a knife.',
    name: 'A whittler\'s knife', desc: 'Buy a Fletching knife', hint: 'Open the Shop and buy a Fletching knife from Tools. It costs 25 coins.', go: 'shop', goal: 1, reward: 25, abs: true, progress: () => own('knife_bronze') ? 1 : 0 },
  { id: 'hk2', npc: 'hale', say: 'Straight shafts, from logs. Crooked ones go to the fire.',
    name: 'Shafts for the watch', desc: 'Make 60 Arrow shafts', hint: 'In Fletching, make Arrow shafts. Each Normal log makes 15.', go: 'skill:fletching', goal: 60, reward: 150, progress: () => made('fl_shafts') * 15 },
  { id: 'hk3', npc: 'hale', say: 'Feathers too. The hens you saved will have plenty.',
    name: 'Feathered flights', desc: 'Make 30 Headless arrows', hint: 'In Fletching, make Headless arrows from Arrow shafts and Feathers. Chickens drop Feathers, and the Shop sells them.', go: 'skill:fletching', goal: 30, reward: 200, progress: () => made('fl_headless') * 15 },
  { id: 'hh4', npc: 'hale', say: 'Wolves. A pack of them. Clear them out and the hills are yours.',
    name: 'Howling in the hills', desc: 'Defeat 5 Wolves', hint: 'Wolves are in the Whispering Woods at Strength level 15. Bring plenty of food.', go: 'combat', goal: 5, reward: 600, progress: () => made('wolf') },
];
/* Quest lines (stories): each is a run of steps in QUESTS, done one after another */
const QUEST_LINES = [
  { id: 'main1', name: 'Getting Started', kind: 'Main quests', quests: QUESTS.slice(0, 13) },
  { id: 'main2', name: 'Arming Up', kind: 'Main quests', quests: QUESTS.slice(13, 24) },
  { id: 'home1', name: 'A Place to Call Home', kind: 'Main quests', quests: QUESTS.slice(24, 29), unlocks: 'the Homestead', area: 'center' },
  { id: 'home2', name: 'Into the Hills', kind: 'Main quests', quests: QUESTS.slice(29, 37), unlocks: 'Rocky Hills on your Homestead', area: 'north' },
];
QUEST_LINES.forEach((L, i) => { L.start = i ? QUEST_LINES[i - 1].start + QUEST_LINES[i - 1].quests.length : 0; });
const lineOf = q => QUEST_LINES.find(L => L.quests.includes(q));
const lineDone = id => { const L = QUEST_LINES.find(x => x.id === id); return (S.qstep || 0) >= L.start + L.quests.length; };
const QUEST_CHAIN = 'Getting Started';   // the first story (the guide for new players)
/* Skills open one at a time as the story goes on: a skill unlocks when the quest that names it is finished.
   Saves from before 0.1.58 (S.skAll) keep every skill. Combat styles share Strength's lock. */
const SKILL_QUEST = {};
QUESTS.forEach((q, i) => (q.unlock || []).forEach(s => { SKILL_QUEST[s] = i; }));
function skillOpen(id) {
  if (S.skAll) return true;
  const k = SKILL[id]?.group === 'combat' ? 'strength' : id, i = SKILL_QUEST[k];
  return i == null || (S.qstep || 0) > i;
}
const skillLockQuest = id => QUESTS[SKILL_QUEST[SKILL[id]?.group === 'combat' ? 'strength' : id]];
/* Older saves: move to the matching point in the new quest lines (0.1.58), then skip any quest of the first
   two lines whose goal is already met. Skipped quests give no coins. */
function questSkip() {
  if (!S.qskip158) return;
  delete S.qskip158;
  const stop = QUEST_LINES.find(L => L.id === 'home1').start;
  while ((S.qstep || 0) < stop) { const q = QUESTS[S.qstep || 0]; let ok = false; try { ok = q.progress() >= q.goal; } catch (e) {} if (!ok) break; S.qstep = (S.qstep || 0) + 1; }
  S.qbase = {};
}
questSkip();

/* PATCH NOTES, newest first. Add one entry per update and bump GAME_VERSION in data.js.
   Bigger updates get the next number (0.0.73); small fixes add a letter (0.0.72a, 0.0.72b). */
const CHANGELOG = [
  { v: '0.1.70f', notes: ['More work behind the scenes to keep things fair.'] },
  { v: '0.1.70e', notes: ['A gift for everyone already playing: 50 Platinum, as a sorry for any time away lost to the building bug fixed in 0.1.70d.'] },
  { v: '0.1.70d', notes: ['Fixed: if a Homestead building finished while you were away, your time away could count as nothing. It now counts in full.'] },
  { v: '0.1.70c', notes: ['Small behind-the-scenes improvements to cloud saves. Nothing changes in how you play.'] },
  { v: '0.1.70b', notes: ['If a test notification can\'t reach the server, the message now says why.'] },
  { v: '0.1.70a', notes: ['New in Settings, under Notifications: Send a test notification, to check they reach your device.'] },
  { v: '0.1.70', notes: [
    'Smoother on phones: the game does much less work every frame. The painted backgrounds are no longer redrawn whenever a leaf falls or an ember rises, and the Homestead map, the top bar and the glowing buttons all cost far less to keep moving.',
    'Pictures for where you are now are prepared ahead, so switching skills stutters less.',
    'Pictures already saved on your device are no longer downloaded again every time they appear, which saves data and battery.'] },
  { v: '0.1.69', notes: ['More work behind the scenes to keep things fair. Your time away counts exactly as before.'] },
  { v: '0.1.68', notes: ['More work behind the scenes to keep the Rankings fair.'] },
  { v: '0.1.67', notes: ['The Rankings are now kept by the Grovewood server.'] },
  { v: '0.1.66', notes: [
    'New: notifications. Turn them on in Settings to hear when your AFK time is full, a building finishes, your Task queue is done, you run out of supplies, or your daily reward is ready. Choose which ones you want.',
    'On iPhone and iPad, notifications need Grovewood on your Home Screen: tap Share, then Add to Home Screen, and open it from there.',
    'On iPhone and iPad, the game\'s sound now follows the silent switch, and plays alongside your own music instead of stopping it. Want sound on silent? Turn on Play sound in silent mode in Settings.',
    'Signed-in saves now go through the Grovewood server.'] },
  { v: '0.1.65b', notes: ['A Perfect hit in a fight always lands now, and always does at least 1 damage.'] },
  { v: '0.1.65a', notes: ['A Perfect hit never fails: no failed bars, no burnt food, no empty casts.'] },
  { v: '0.1.65', notes: [
    'New: Perfect hits. While you watch a skill, a golden ring closes in on what you\'re working on just before the action lands.',
    'Tap the scene (or press Space on a computer) as the ring closes: that action gives +50% XP, or that attack deals +50% damage in a fight.',
    'Land 5 or more in a row for +75%. Tapping too early misses that one, so timing matters, not speed.',
    'Only while you\'re watching: away time and the Task queue are unchanged. Turn the rings off in Settings, under Perfect hits.'] },
  { v: '0.1.64b', notes: ['Whetstones now explain what they sharpen and when they\'re used.'] },
  { v: '0.1.64a', notes: ['Whetstones now sit under Resources, in their own Sharpening stones group.', 'Whetstone rarities fixed: Coarse is common, up to Starforged as legendary.'] },
  { v: '0.1.64', notes: [
    'New quest in Arming Up, Keep it sharp: Marta hands you 25 Coarse whetstones and shows you how to keep your sword sharp.',
    'Already past that point in the story? The 25 Coarse whetstones are in your Inventory.',
    'AFK Assistant: smaller item pictures in its list.'] },
  { v: '0.1.63a', notes: ['New art for the AFK Assistant and Auto-Restock.', 'Dull weapon warnings: you\'re told when your last whetstone is used, and when your weapon goes dull with none left. The Sharp button pulses red until it\'s sharpened.'] },
  { v: '0.1.63', notes: [
    'Sell spare gear while wearing one: extra copies of what you have equipped can now be sold, one at a time or all at once. The one you wear stays.',
    'Gems from Mining are now Uncut gems, with new art. Cut gems are coming with Jewelcrafting.'] },
  { v: '0.1.62', notes: [
    'Weapons now wear as you fight: about half their sharpness an hour. Damage stays full down to 50%, then drops as low as 25%. Training gear never wears.',
    'Whetstones bring a weapon back to 100%, and one is used automatically when it drops to 50%. Five kinds for different metals, sold in bundles of 25 in the Shop. Tap Sharp in a fight to choose which to use and when.',
    'New upgrade, the AFK Assistant: if you\'re knocked out, run out of materials or run out of bait, it switches you to Logging or Mining instead of stopping.',
    'New upgrade, Auto-Restock: buys bait and whetstones for you when you run out, even while you\'re away. You choose how much it buys and how many coins it must leave you.',
    'Welcome back now shows what was sharpened, bought or switched while you were away.'] },
  { v: '0.1.61', notes: [
    'Pin an achievement: tap Pin on any achievement and swipe the top banner to follow its progress.',
    'Daily reward coins now grow with your Total level.',
    'Welcome back shows the Homestead upkeep paid while you were away.',
    'The Homestead tab says BUILD when a builder is free and you can afford an upgrade.',
    'Settings: turn the story speech cards off if you like. Their lines stay in the Journal.',
    'All burnt food is worth 1 coin. Hold on to it: it may come in handy later.',
    'New skill icons, and three new skills on the way: Farming, Exploration and Pickpocketing.'] },
  { v: '0.1.60a', notes: ['Shop: upgrades show their coin price under the Platinum price, every tile is the same height, and Supplies now come before Tools.'] },
  { v: '0.1.60', notes: [
    'Achievements reworked: 145 achievements, up from 52. Every skill now climbs the same ladder up to level 70, with its own special feats.',
    'New achievement categories: Cooking and Quests. New goals for gear sets, rare skill items, the Homestead, the Task queue and much bigger coin totals.',
    'Already playing? Anything you\'d already done unlocks right away, with its points and Platinum.',
    'The Inventory space, Task queue and builder upgrades can now be bought with coins too: 1,000 coins for each Platinum.'] },
  { v: '0.1.59a', notes: ['The Shop now sells up to 500 feathers a day (was 200), so big feather orders get the 20% bulk deal.'] },
  { v: '0.1.59', notes: [
    'Economy update: forged gear and tools now sell for the value of their bars plus a bit for the work, instead of their old Shop price. Every forged item is worth forging now, even Bronze.',
    'Fish sell for 2.5 times as much, raw and cooked. Fishing now earns about as much as Mining and Logging.',
    'Sinew sells for 6 coins.',
    'Homestead: finish a build early for coins (1,000 coins for each hour left).',
    'Homestead upkeep: building levels past 20 cost 50 coins an hour each, while you play and while you\'re away, never more than your away limit. If you run out of coins, bonuses past level 20 pause until it\'s paid.',
    'Shop: bait and feathers are 10% off when you buy 100 or more, and 20% off from 500.'] },
  { v: '0.1.58a', notes: ['Rare skill gear (like the Lumberjack flannel, Mining helmet and Chef\'s hat) can now be sold for 25,000 coins each. Selling your last one asks you to tap twice.'] },
  { v: '0.1.58', notes: [
    'New: the quests have been rewritten as a story. Meet the people of Grovewood: Elder Bram, Marta the smith, Captain Hale and Old Wren. Each quest starts with a word from one of them.',
    'Four quest stories: Getting Started (13 quests), Arming Up (10), A Place to Call Home (5) and Into the Hills (8). Arming Up is new: catch and cook fish, forge a full Bronze set and take on the Goblins.',
    'New players now unlock skills one at a time as the story goes on, starting with Logging. A locked skill shows which quest opens it.',
    'Already playing? You keep every skill and your Homestead. Your quests moved to the matching point in the new stories, skipping anything you\'ve already done.',
    'Bronze gear can now be worn from Strength level 1.',
    'New players buy their first pickaxe in the Shop during Getting Started.'] },
  { v: '0.1.57h', notes: ['Inventory\'s NEW tag now clears once you\'ve opened the Inventory, even if the new item was on another tab.'] },
  { v: '0.1.57g', notes: ['Fixed a NEW tag on Inventory that wouldn\'t go away after a new item was used up or sold before you looked at it.'] },
  { v: '0.1.57f', notes: ['Task queue: when the queue finishes, you go back to whatever you were doing before you started it, even while you\'re away.'] },
  { v: '0.1.57e', notes: ['Fixed the 100 Platinum gift going missing when your account\'s save loaded. If you didn\'t get it, it\'s added now.'] },
  { v: '0.1.57d', notes: ['A gift for everyone already playing: 100 Platinum to try the Task queue.', 'Task queue: pictures no longer blink while the progress updates.', 'The queue button no longer shows a count after its last task is gone.'] },
  { v: '0.1.57c', notes: ['Task queue: a big play/pause button starts or pauses the queue.', 'Starting something yourself now pauses the queue instead of removing the task it was on. That task stays first with its progress, ready to resume.', 'Moving a task to the front makes it the current one. The task it replaces moves down to Up next and keeps its progress.', 'Top of queue starts that task right away when the queue is running.'] },
  { v: '0.1.57b', notes: ['Task queue: a Start queue button starts working through your queue. The queue no longer waits on what you started yourself.', 'The queue now shows whether it\'s running (with the current task\'s progress) or idle.', 'Adding a task: the quick buttons (+50, +100, +500, +1,000 and +1, +5, +10 levels) now add to the number instead of replacing it.', 'New Top of queue button puts a task first in line.'] },
  { v: '0.1.57a', notes: ['Fixed the Task queue pop-up that couldn\'t be closed: tapping anywhere in it, even Close, opened it again.'] },
  { v: '0.1.57', notes: [
    'New: the Task queue! Line up tasks one after another, each with a goal: an amount to gather, make or defeat, or a level to reach. When one is done, the next one starts.',
    'The queue keeps going while you\'re away, task by task, and the Welcome back report shows what each one did.',
    'Get it in the Shop for 100 Platinum. Each upgrade adds one more slot, up to 5.',
    'Tap the new list button next to any task to add it to your queue. The queue button next to pause shows what\'s running and what\'s next, and lets you reorder, remove or skip tasks.',
    'Crafting that runs out of materials moves on to the next task. Tasks that can\'t start (missing materials, tool or level) are skipped.'] },
  { v: '0.1.56a', notes: ['Homestead: fixed the map sometimes showing too small, zoomed out into the fog, after reopening the app.', 'Homestead: the next look shown in a building\'s pop-up is bigger, with its text lined up on the left.'] },
  { v: '0.1.56', notes: [
    'Homestead: buildings now have levels 1 to 29 instead of 3 tiers (level 30 is coming later). Every level makes its bonus a little bigger: the Home adds 6 minutes of AFK time a level, and skill buildings add 0.4% XP.',
    'Levels 10 and 20 are upgrades: the building gets a new look and you get Platinum (20, then 40). The levels in between are renovations.',
    'Upgrades cost much more than before, and later levels need better materials. Levels 21 to 29 need late-game materials: Maple logs, Steel bars, Coal and Cooked ray.',
    'Every renovation and upgrade takes time to build, from 5 minutes for the first levels up to 8 hours for the last. Builds keep going while the game is closed.',
    'Scaffolding goes up while something is being built, and your builder works on it, hammering and hopping around the building.',
    'Shop: hire a second builder for 100 Platinum to work on two buildings at once.',
    'Changed your mind? Cancel a build to get everything it cost back.',
    'The bar with your Homestead bonuses stays at the top while you scroll the map. Tap any bonus to see every bonus, which building gives it, what the next level adds and what\'s being built.',
    'New players now pitch their own Tent as the first step of "Into the Hills" (30 Normal logs, ready in a minute).',
    'Your buildings keep the look they had: tier 2 is now level 10 and tier 3 level 20. The Home\'s AFK time is lower than before for now: 9h at level 10 and 10h at level 20.'] },
  { v: '0.1.55s', notes: ['Combat XP rebalanced: monsters now give 40% of the XP they did, so Strength levels at the same pace as the other skills. Levels you already have are kept.'] },
  { v: '0.1.55r', notes: ['Armor is much stronger: a full set now takes about 9% off monster damage in Bronze, 17% in Iron, 23% in Steel, 38% in Moonsilver and 44% in Emberforged, on top of your level\'s Defense (never more than 75% in all).'] },
  { v: '0.1.55q', notes: ['Weapons and armor can no longer be bought: forge them in Smithing.', 'Only swords can be used in fights for now. Daggers, warhammers, great swords and battle axes are disabled, and anyone holding one has their best sword put back in their hand.', 'Armor can be worn in every slot (head, body, legs, hands and feet), and your body armor can be taken off.', 'Defense now counts every point: monster hits are no longer rounded, so even a little armor takes damage off over time. Sometimes armor blocks a hit completely.'] },
  { v: '0.1.55p', notes: ['Shop: new Tools section with the Bronze axe, Bronze pickaxe, Bronze hammer, Fletching knife and fishing gear. New players start with just an axe and a pickaxe, and buy the rest when they need them.', 'Better axes and pickaxes are no longer sold: forge them in Smithing. The Bronze axe and Bronze pickaxe can now be forged too.', 'New painted icons for the Training sword and shield, all metal bars, gems and the Inventory space upgrade.', 'Skills that need a tool now say so if you don\'t have one, and point you to the Shop.'] },
  { v: '0.1.55o', notes: ['New painted icons for every axe and pickaxe, from Bronze to Emberforged.', 'Rankings: a little more space between a player\'s name and their title on their card.'] },
  { v: '0.1.55n', notes: ['Rankings: your card at the top now stays in view while you scroll the list.', 'Rankings: player cards now show Date joined and Quests completed.', 'Ranged and Magic gear are put away until Dexterity and Spirit arrive, and the Padded tunic has been retired.'] },
  { v: '0.1.55m', notes: ['New painted icons for every forged weapon and shield: daggers, swords, warhammers, great swords, battle axes and shields in Bronze, Iron, Steel, Moonsilver and Emberforged.'] },
  { v: '0.1.55l', notes: ['New painted icons for all forged armor: helmets, gloves, boots, platelegs and platebodies in Bronze, Iron, Steel, Moonsilver and Emberforged.'] },
  { v: '0.1.55k', notes: ['Rankings: your own place is now pinned above #1, with how far you are from the next spot up. Tap it to see your stats.', 'Rankings: your row in the list stands out more.', 'Player cards: skills show two to a row on wider screens.', '"Wealth" is now "Total Wealth".'] },
  { v: '0.1.55j', notes: ['Rankings: fixed newer players\' progress not showing up for others.'] },
  { v: '0.1.55i', notes: ['Settings: new Report a problem button under Help. It copies details about your game and device to send with a bug report.'] },
  { v: '0.1.55h', notes: ['Fixed new players sometimes getting "That name couldn\'t be saved" when picking a player name.'] },
  { v: '0.1.55g', notes: ['Journal: the Events tab tag now reads "2X EXP READY" and no longer flickers when you tap the tab.', 'Android and Firefox: the menu sits right at the bottom of the screen, with no empty space under it.', 'The quest guide steps aside for every pop-up.'] },
  { v: '0.1.55f', notes: ['Journal: NEW tags on achievement categories sit in the top-right corner like everywhere else.', 'Journal: the Events tab shows a 2× XP tag when today\'s Double XP is ready.', 'The quest guide no longer shows on top of pop-ups like "Out of materials".', 'Fixed a gap under the menu bar on some phones and Home Screen apps.'] },
  { v: '0.1.55e', notes: ['Rankings: this week\'s and this month\'s boards show everyone\'s progress again.'] },
  { v: '0.1.55d', notes: ['Behind-the-scenes improvements to Rankings and accounts.'] },
  { v: '0.1.55c', notes: ['Rankings: behind-the-scenes improvements to keep the weekly and monthly competition fair.'] },
  { v: '0.1.55b', notes: ['Phones: the XP bar in the skill corner shows in fights again, ending just before your health bar.', 'Welcome back: "Your daily 2 hours of Double XP are ready to use", with a Go to event button.', 'The Journal shows an EVENT badge when your 2× XP is waiting and nothing else is new.'] },
  { v: '0.1.55a', notes: ['Rankings: your own place always shows where it belongs, using your latest numbers.', 'Weekly and monthly prizes show on their own line, with a clear "Ends in" countdown.', 'Skill boards no longer show skill icons next to names.', 'If your XP can\'t be saved to the Rankings, the board now says so.'] },
  { v: '0.1.55', notes: ['Rankings: new This week and This month tabs. Whoever gains the most XP wins Platinum: 30, 20 and 10 each week, and 120, 80 and 40 each month. Prizes arrive the next time you open the game. Weeks start Monday 00:00 UTC.', 'The old boards are under All-time.', 'When today\'s 2× XP hasn\'t been started yet, the Journal and its Events tab glow, and Welcome back has a Start 2× XP button.'] },
  { v: '0.1.54c', notes: ['Fixed: opening the game for only a few seconds didn\'t save, so the next open counted the same time away again and anything done in that visit was lost. It now saves right after Welcome back, and again when the app closes.'] },
  { v: '0.1.54b', notes: ['Fixed: with the game open in two tabs or windows on one device, the one in the background could save its older progress over the newer one. Now the newest one takes over and any older one pauses, with a "Play here instead" button.'] },
  { v: '0.1.54a', notes: ['Smithing: Bronze and Iron bars never fail. Steel bars and up can fail (66% to 50% at unlock, rising as you level), and a failed smelt uses up its ore and coal.', 'Steel, Moonsilver, Emberforged and Starmetal bars each need 1 less coal.', 'Making weapons, armor and tools never fails.'] },
  { v: '0.1.54', notes: ['Gentler success chances. Logging, Mining and Fishing now start at 75% to 50% depending on the tier (they were 60% to 20%) and top out at 95% to 80% (they were 90% to 50%). Tools still add their bonus.', 'Cooking starts at 75% instead of 60%, and still reaches 100% at the same levels.', 'Smithing never fails, so no more wasted ore or bars.', 'Each success gives a little less XP to match, so XP per hour and the time to max level stay about the same. You get more logs, ore and fish per hour.'] },
  { v: '0.1.53a', notes: ['Developer menu: Damage, Luck and Health regen boosts, and a God Mode switch.'] },
  { v: '0.1.53', notes: ['Developer menu, Account tab: Sync (what\'s in your account and which device saved it, plus Save now and Load from account), Version (Check for update, Clear cache and reload) and Copy debug info.', 'Developer menu, Dev tools: the test pop-ups are at the top, and Time skip can also test a full close and reopen.', 'The Developer menu remembers which tab you were on.'] },
  { v: '0.1.52a', notes: ['Developer menu: tabs for Dev tools and Account, and a red frame.'] },
  { v: '0.1.52', notes: ['Fixed: when the game loaded your account\'s save on opening, it skipped your time away (and could show a Welcome back for this device\'s older copy instead).', 'Fixed: a new character\'s XP could be converted to the new level curve twice, raising its levels.'] },
  { v: '0.1.51e', notes: ['Anything that uses materials now shows how long they last, for example "Fish bait lasts ~2h".', 'Welcome back says when you ran out and of what, and that missed or failed attempts still use materials.', 'Fixed: the Welcome back report said your character was "making" fish.'] },
  { v: '0.1.51d', notes: ['Dev Menu: update backups show only the 5 most recent, and the Away log keeps the last 10.'] },
  { v: '0.1.51c', notes: ['Fixed: reopening the game after closing it fully (or a fresh start of the app) could skip your time away.'] },
  { v: '0.1.51b', notes: ['Fixed: coming back could count your time away twice.', 'Dev Menu: an Away log shows each time you left and came back, and what was counted.'] },
  { v: '0.1.51a', notes: ['Fixed: on iPhone, coming back to the game could skip your away time and stop saving to your account.'] },
  { v: '0.1.51', notes: ['Fixed: closing a laptop lid could cut your away time short. A laptop that briefly wakes while shut no longer resets the clock.', 'Fixed: coming back to a game that was left open on another device now picks up your newest progress from your account, instead of carrying on from (and saving over it with) older progress.', 'Fixed: an iPhone storage error from the sign-in system no longer shows the "Something went wrong" bar. It sorts itself out.'] },
  { v: '0.1.50', notes: ['Text size is now Small, Large or Larger. Small is the old Normal, and Larger is new.', 'Desktop starts on Large. If you had picked Small before, you now get the new Small.', 'Desktop: pages stay the same width at every text size.'] },
  { v: '0.1.49e', notes: ['Desktop: the menu bar no longer shifts when you open a skill, and every page is the same width.'] },
  { v: '0.1.49d', notes: ['Desktop: the menu bar is centered.'] },
  { v: '0.1.49c', notes: ['Desktop: item details are back to the pop-up in the middle, and skills always show the scene with the list below.'] },
  { v: '0.1.49b', notes: ['Fixed: desktop skills could still show side by side after loading a cloud save.'] },
  { v: '0.1.49a', notes: ['Desktop: skills are back to the scene with the list below it.'] },
  { v: '0.1.49', notes: ['Desktop: item details open in a panel on the right, so the list stays in view. Click another item to switch, or press Esc to close.', 'Desktop: point at any item to see its name, value, how many you have and what it is used for.', 'Desktop: the Skills page shows skills in even rows.', 'Fixed: "Next unlock" no longer points to things that are still Coming soon.'] },
  { v: '0.1.48a', notes: ['Desktop: the progress and quest bars now stretch across the full width on every screen.'] },
  { v: '0.1.48', notes: ['Desktop: your skill progress and current quest now sit side by side at the top, and start expanded. Tap either one to shrink them; desktop remembers its own choice.'] },
  { v: '0.1.47', notes: ['Journal: new achievements keep their badge until you look at them. The Achievements tab, the category and the achievement itself all show NEW, and new ones sit at the top.', 'Rankings: tidier player details with full numbers, and your own row no longer opens.'] },
  { v: '0.1.46', notes: ['Recipes that unlock at the same level now give the same XP and take the same time (like Cooked beef and Cooked shrimp).', 'Shop: Upgrades are now above Supplies.', 'Rankings: tap any player to see all their stats, including every skill.', 'Rankings: Gold is now Wealth, your coins plus what everything in your Inventory would sell for.', 'Inventory: Worth is now called Total inventory value.'] },
  { v: '0.1.45', notes: ['Chickens now drop 1 to 5 feathers (1 is most common, 5 the rarest).', 'Gems! Every ore you mine has a small chance of an Opal, Sapphire, Emerald, Ruby or Diamond. Higher rocks find the rarer gems more often. Jewelcrafting will use them later; for now they sell well.', 'Rubies and Diamonds get the rare drop celebration.'] },
  { v: '0.1.44a', notes: ['Crafting XP retuned to count every material properly, including the chickens and cows you fight for feathers and beef: Smithing about 2.5x, Cooking about 2.7x and Fletching about 4x the old XP per item.'] },
  { v: '0.1.44', notes: ['Crafting skills now give much more XP per item: Smithing about 4x, Cooking about 3x, Fletching about 10x.', 'Gathering and crafting come in pairs: leveling Mining to 70 brings in about enough ore to take Smithing to 70, and the same for Fishing with Cooking and Logging with Fletching.'] },
  { v: '0.1.43', notes: ['XP rebalanced: level 10 takes about 30 minutes in every skill, and the cap (70) about 55-65 hours for gathering skills and about 50 for crafting.', 'Every new tree, rock, fish and recipe now gives clearly more XP per hour than the ones before it.', 'The XP needed per level changed. Your levels are exactly the same; only the numbers are bigger.', 'Smithing: every piece of armor and every weapon gives the same XP per bar. Bigger pieces take longer to forge.'] },
  { v: '0.1.42', notes: ['New level ladder, with room for future content: every skill now caps at level 70 for now, and the cap will rise as new tiers arrive.', 'Logging: Oak 20, Willow 30, Maple 40, Yew 60. Mining and Smithing: Iron 10, Coal and Steel 20, Moonsilver 50, Ember 60.', 'Axes, pickaxes and Strength gear unlock with their metal: Iron 10, Steel 20, Moonsilver 50, Emberforged 60.', 'Fletching: Bronze arrows 1, Iron 10, Steel 20, and new Moonsilver (50) and Emberforged (60) arrows.', 'Silver and Gold are coming soon, along with Starmetal at level 70.'] },
  { v: '0.1.41', notes: ['Smithing: forge full armor sets (helmet, platebody, platelegs, gloves, boots, shield) in Bronze, Iron, Steel, Moonsilver and Emberforged.', 'New weapons in every metal, each with its own style: daggers (fast and accurate), swords (balanced), warhammers (slow, harder crits), and two-handed great swords and battle axes (the biggest hits, but no shield).', 'Strength has three new gear slots: legs, hands and feet.', 'The Silver sword and shield, Iron helm and Chainmail are retired. If you had them, you got their full price back in coins.', 'New gear uses simple stand-in pictures for now; painted ones are on the way.'] },
  { v: '0.1.40', notes: ['Two new songs: Whimsical Realm (the new main song) and Cozy Village. Pick your favourite in Settings.', 'Fletching\'s knife sound is softer.'] },
  { v: '0.1.39c', notes: ['Fletching sound: a lighter, steadier knife scrape.'] },
  { v: '0.1.39b', notes: ['Fletching sound: a softer, fuller knife stroke.'] },
  { v: '0.1.39a', notes: ['Fletching has a new, more natural knife-on-wood sound.'] },
  { v: '0.1.39', notes: ['New sounds: a tune when you level up, unlock an achievement or find a rare drop (with Sound effects on).'] },
  { v: '0.1.38b', notes: ['Dev Menu: a test button for the Save restored pop-up.'] },
  { v: '0.1.38a', notes: ['When your save is restored, a pop-up in the middle of the screen now tells you, instead of a small message at the bottom.'] },
  { v: '0.1.38', notes: ['Admins can now restore a player\'s save from one of their update backups, right from the Dev Menu.', 'If your save is restored by the team, your game picks it up the next time it opens (or within a minute) and tells you.', 'Dev Menu tidied up: notes sit under each heading, and real account tools have their own section that works without Dev Mode.'] },
  { v: '0.1.37b', notes: ['A small test update to check that save backups work. Nothing in the game changed.'] },
  { v: '0.1.37a', notes: ['Update backups are now write-once: once made, nobody can change or delete them, so there is always a clean save to roll back to.'] },
  { v: '0.1.37', notes: ['If something in the game breaks, a message now says so, with a Reload button and a Copy details button to send us on Discord.', 'Signed-in players: each time you update, a backup of your save is stored with your account first (the last 5 are kept), so a bad update can be rolled back.', 'Welcome back: if you were gone longer than your character keeps working, it now tells you, and how to raise the limit.'] },
  { v: '0.1.36a', notes: ['Dev Menu: Dev Mode now follows the Inventory limit like normal play (its Give buttons still always fit). New: Fill to the limit, and an Inventory full pop-up test button.'] },
  { v: '0.1.36', notes: ['Fixed icons blinking every time the progress bar filled.', 'Inventory full: a pop-up now tells you, with buttons to buy more space or go sell items. It shows once each time you fill up.', 'While you\'re away, you keep everything you earn even past your Inventory space. Back in the game you can be over, but new kinds of items can\'t be picked up until you make room. The Welcome back report tells you when that happens.', 'Rare drops now get a big celebration like levelling up, with the item\'s picture. Tap it to see the item.'] },
  { v: '0.1.35b', notes: ['Shop: the Inventory space tile is now the same height as the other tiles.', 'Dev Menu: add or remove Inventory space upgrades, and show the rare drop message to test it.'] },
  { v: '0.1.35a', notes: ['Inventory: the space bar turns from green to yellow, orange and red as it fills, with a "left" badge when you\'re nearly full and Full when you are.', 'The + button\'s plus is now centered.', 'Shop: the Inventory space tile shows how full you are and the +25 as badges on its icon.'] },
  { v: '0.1.35', notes: ['Shop: new Upgrades section. Buy +25 Inventory space for 50 Platinum, as many times as you like.', 'Inventory: a + beside your space opens the upgrade too.', 'Get more buttons now come and go right away as you get each material (buying bait in the Shop, say).', 'The game now keeps its files on your device, so it opens even without signal and each update arrives all at once.'] },
  { v: '0.1.34', notes: ['Short of something? Each missing material now has its own Get more button right beside it, so recipes that need two things show you exactly which one to fetch.', 'A missing tool gets a Get tool button on its Needs line.', 'The corner of the card now just says Missing items (or Missing tool) instead of a single Get more button.'] },
  { v: '0.1.33', notes: ['Fletching has a sound: a knife scraping along the wood with each stroke.', 'Fishing has a sound: a splash as you pull out each catch.'] },
  { v: '0.1.32a', notes: ['Fletching: your character sits in the middle of the scene and holds the log upright in his fist.'] },
  { v: '0.1.32', notes: ['Fletching has its own scene: a fletcher\'s yard by the archery range, with your character whittling on a stool.', 'He holds the log (or whatever the recipe uses) in his free hand, wood shavings fly off the knife, and what you make drops out of it, with the item and XP rising from where it lands.', 'The "Turn your phone upright" screen is now centered on every phone.'] },
  { v: '0.1.31a', notes: ['Fixed the update screen sometimes asking you to update to an older version you already had.'] },
  { v: '0.1.31', notes: ['Menu: Homestead now sits after Inventory.', 'On narrower phones, Homestead and the Shop move into the More (☰) menu, which shows NEW when something inside it is new.', 'Phones turned sideways now ask you to turn back upright. Landscape stays on tablets and big folding phones.'] },
  { v: '0.1.30h', notes: ['Sliding labels pause at the end for a couple of seconds before starting over (no fade).', 'Fixed pop-ups being cut off at the top and bottom with Large text.', 'Journal: the Quest story complete badge no longer spills out of its pill.'] },
  { v: '0.1.30g', notes: ['Sliding labels now have soft faded edges and fade back to the start instead of snapping.'] },
  { v: '0.1.30f', notes: ['Fixed sliding labels jumping around instead of scrolling smoothly from the start.'] },
  { v: '0.1.30e', notes: ['Long text no longer gets cut off: Inventory names wrap onto two lines, and one-line labels like the progress bar slide sideways to show the rest.'] },
  { v: '0.1.30d', notes: ['Fixed new players sometimes starting in full-screen mode, which hid everything under the scene.', 'Fixed the coin and level chips overlapping the game title on narrow phones.', 'The quest guide\'s glow no longer spills over the menu bar.'] },
  { v: '0.1.30c', notes: ['Fixed lag when typing in the Inventory and Shop search bars.'] },
  { v: '0.1.30b', notes: ['Shop: a little more room under the sign, and prices in white.'] },
  { v: '0.1.30a', notes: ['Shop: a search bar, item counts in the same style as your Inventory, and no more duplicate coin and Platinum counts (they\'re in the top bar).'] },
  { v: '0.1.30', notes: ['New: Sinew and Bow strings. In Fletching\'s new Strings tab, turn Raw beef into Sinew, then Sinew into Bow strings.', 'Every bow now needs a Bow string as well as its logs.', 'The Shop has a fresh look: a painted Shop sign, gold Buy buttons, how many you own on each item, and a slimmer coins bar.'] },
  { v: '0.1.29e', notes: ['Fletching: five new bows to make, so every wood now has a shortbow and a longbow. Longbow (Lv 5), Oak longbow (Lv 20), Willow shortbow (Lv 25), Maple shortbow (Lv 40) and Yew shortbow (Lv 55).'] },
  { v: '0.1.29d', notes: ['New painted pictures for all five bows.', 'Item names in pop-ups are now white (the rarity underneath keeps its colour).', 'Arrows are now named the same everywhere: Arrow shafts, Headless arrows, Bronze arrows, Iron arrows and Steel arrows.'] },
  { v: '0.1.29c', notes: ['New painted pictures for Arrow shafts, Headless arrows, and Bronze, Iron and Steel arrows.'] },
  { v: '0.1.29b', notes: ['Shop: tiles are all the same height with rounded Buy buttons, the feather tile uses the usual Feather picture, and item pop-ups in the Shop skip "How to acquire".'] },
  { v: '0.1.29a', notes: ['Shop pop-up: a Buy | Sell switch, and buying now has a slider too.', 'Item counts now update live in your Inventory, item pop-ups, the Shop and Homestead pop-ups, without closing and reopening them.'] },
  { v: '0.1.29', notes: ['The Shop has a new look: each item is a tile. Tap one to see what it is and what it\'s for, and to buy or sell it.', 'Worm bait and Fish bait now have their own Bait category in your Inventory, with a description, and their pop-up shows they come from the Shop.', 'Item pop-ups have a little more room under the title.', 'Fixed the Coins and Platinum labels in the Shop sitting under the icons.'] },
  { v: '0.1.28b', notes: ['Fishing spots now say exactly what they need, like "Needs: Fishing pole + Worm bait". Each cast uses one bait.'] },
  { v: '0.1.28a', notes: ['New painted pictures for Worm bait, Fish bait and the Shop\'s feather pack.'] },
  { v: '0.1.28', notes: ['The Shop is open! Buy supplies with coins: Worm bait (2 coins), Fish bait (4 coins) and Feathers (packs of 5 for 10 coins, up to 200 a day).', 'Fishing: herring and trout now use a Fishing pole with Worm bait. Pike, salmon, bass and rays use the Reinforced fishing pole with Fish bait. Each cast uses one bait.', 'The Fishing pole now unlocks at level 10 and the Reinforced pole at level 20.', 'Running out of bait gives you a button straight to the Shop.'] },
  { v: '0.1.27c', notes: ['Fixed time away being undercounted when the game was left open in the background (for example overnight on a phone). It now uses the real time you were gone.'] },
  { v: '0.1.27b', notes: ['The Bag is now called Inventory.', 'Journal now sits right after Skills in the menu.', 'Smithing: the ores and bars sit a little further right on the anvil.'] },
  { v: '0.1.27a', notes: ['Smithing: the ores and bars sit lower and further left on the anvil, and your hammer now passes in front of them.'] },
  { v: '0.1.27', notes: ['Smithing: the ores or bars you\'re working now sit glowing on the anvil, turn into what you made, or crumble away on a fail.', 'Loot and XP now rise from where they come from: the beaten monster, the log or ore where it lands, the bar on the anvil and the fish in the air.', 'Fixed the anvil sometimes not showing on the first visit.'] },
  { v: '0.1.26c', notes: ['Fishing: the fish now rises with your lure, then fades out in the air, and the catch and XP numbers rise from it.', 'Your health bar sits a little higher, centred with its number over your head.'] },
  { v: '0.1.26b', notes: ['Fight health bars are slimmer and sit centred over each head, with no heart icon.', 'XP, loot and Failed/Miss pops show on top of the skill name again.', 'Fishing: a catch now flies up out of the water with your lure and away.'] },
  { v: '0.1.26a', notes: ['The skill name and level now sit in the top-left of the scene.', 'In fights, your health bar now floats over your head like the monster\'s, and both show their health numbers. Monster names show their level.'] },
  { v: '0.1.26', notes: ['Each skill now shows its name, level and how much XP is left to the next level in the top corner of its scene.'] },
  { v: '0.1.25r', notes: ["New painted icons for the Chef's apron, Fletching knife, Bronze hammer, Ornate hammer, Lumberjack flannel and Utility belt."] },
  { v: '0.1.25q', notes: ['New painted icons for the Fishing tools: Fishing net, Fishing pole, Reinforced fishing pole, Harpoon and Reinforced harpoon.'] },
  { v: '0.1.25p', notes: ['New painted skill icons for Fishing, Fletching, Crafting and Dexterity'] },
  { v: '0.1.25o', notes: ['New painted pictures for every fish you can catch now (raw, cooked and burnt): crawfish, shrimp, herring, trout, pike, salmon, bass and ray'] },
  { v: '0.1.25n', notes: ['Tuna, Swordfish, Marlin and Shark, and the Harpoon and Reinforced harpoon, are now marked Coming soon. They\'ll arrive in a future update'] },
  { v: '0.1.25m', notes: ['Fishing has a new painted backdrop: a lakeshore with mountains, lily pads and a big old tree'] },
  { v: '0.1.25l', notes: ['Fishing with the net has its own painted animation: you crouch down, dip the net into the water, wait, then stand back up with your catch'] },
  { v: '0.1.25k', notes: ['The Reinforced fishing pole now looks different from the plain one when you fish with it: a steel-grey rod with a red reel'] },
  { v: '0.1.25j', notes: ['Fishing with a rod looks more natural: you stand still holding the rod until you start, each catch is a quicker cast, a wait with the float in the water, and a short reel-in'] },
  { v: '0.1.25i', notes: ['Fishing with a rod: one slower cast for each catch. You wind up and cast, wait with the float in the water, then reel in just as the fish is caught (one splash, at the catch)'] },
  { v: '0.1.25h', notes: ['Fishing animation is now 7 frames: your feet stay planted while you cast, you wait with the float in the water, then pull the line back with a splash as the catch lands'] },
  { v: '0.1.25g', notes: ['Fishing: your character now has a real painted animation when using a fishing pole or reinforced fishing pole: winding up, casting the line and watching the float'] },
  { v: '0.1.25f', notes: ['Cooking: the Chef\'s hat now sits on your head instead of floating above it, and the hat and the Chef\'s apron lean forward with you as you cook'] },
  { v: '0.1.25e', notes: ['Skill cards and the Skills menu say NEW again for gear you can buy (in the new spot under the picture). ▲ UPGRADE is just for the Homestead',
    'Homestead building pop-up: more space under the header, the Home shows a picture of your home as its icon, and the glow sits behind the building',
    'iPhone: another fix for the gap under the menu when opened from the Home Screen'] },
  { v: '0.1.25d', notes: ['When you can buy a better tool or build/upgrade a building, you now get a gold ▲ UPGRADE tag (▲ BUILD on an empty plot) instead of a red NEW. On the menu at the bottom it\'s a small gold ▲',
    'iPhone: fixed a gap under the menu when the game is opened from the Home Screen'] },
  { v: '0.1.25c', notes: ['The Homestead tab stops glowing once you\'ve finished (or skipped) its guide', 'Every red notification dot is now a red NEW tag, like the one on the Homestead tab'] },
  { v: '0.1.25b', notes: ['Total Level: your Rank now shows your real place on the live Total level board (it showed #1 for everyone). Sign in and pick a player name to be ranked',
    'Homestead buildings: a tidier pop-up without the extra description and current-tier bar. The Home\'s bonus now reads as AFK time while you\'re away'] },
  { v: '0.1.25a', notes: ['Homestead buildings have a clearer pop-up: your current tier and bonus at the top, a row of tier steps (built, next, later) you can tap, and the bonus each tier gives in big numbers, with what it goes up from',
    'Every material, coins and the level a tier needs are listed one per line with what you have, and a Get more (or Train) button for anything you\'re short of',
    'Fixed the NEW tag on the Homestead tab overlapping the red dot'] },
  { v: '0.1.25', notes: ['Homestead: when it unlocks, its tab glows with a NEW tag until you open it',
    'Homestead: a short guide on your first visit explains building with resources, upgrading, the bonuses buildings give and opening new land. Tap the ? in the Homestead bar to see it again',
    'Homestead: areas you can unlock with a quest now say Locked, and areas still being made say Coming soon'] },
  { v: '0.1.24d', notes: ['Computers: the list in a skill no longer glides back up to the scene after 5 seconds, so you can read it with the mouse still. Phones and tablets keep it', 'Computers: Page Down, Page Up, the arrow keys, Space, Home and End now scroll the list'] },
  { v: '0.1.24c', notes: ['Tapping a tree, rock or fishing spot now opens its own details: a description, the level it needs, your success chance, time per try, XP per hour, the tool it needs and everything it can drop', 'Every card in a skill has a little (i) to show you can tap it for details'] },
  { v: '0.1.24b', notes: ['Tap any card in a skill to see the details of what it gives you: trees, rocks and fishing spots now open their log, ore or fish, like recipes already did', 'Tap an ingredient on a recipe to see its details too'] },
  { v: '0.1.24a', notes: ['Item details: How to acquire now reads like "Logging: Normal tree (Level 1)" with a Go there button that takes you straight to it', 'The slider is back for picking how many to sell, alongside the − and + buttons', 'Item detail boxes are a darker, neutral colour, and the how-many badges are white'] },
  { v: '0.1.24', notes: ['Item details got a makeover: every item now has its own bit of flavour text, and its Value and how many you\'ve Owned sit right under its name',
    '"Where it comes from" is now How to acquire, and "Used for" is now Usage (food says how much it heals when eaten)',
    'Selling is much more compact: one row to pick the amount (with All but 1 and All), and a single Sell button with Lock beside it'] },
  { v: '0.1.23e', notes: ['Bag tiles now use the same badges as the skill cards: what it\'s worth on the picture\'s top-left corner and how many you have on its bottom-right'] },
  { v: '0.1.23d', notes: ['The expand arrow on the progress bar moved to its left edge, next to the skill picture', 'Bag tiles: how many you have now sits in the top corner opposite the worth, and Equipped, Upgrade and New show as a label under the item\'s name so nothing overlaps'] },
  { v: '0.1.23c', notes: ['The progress bar at the top has a small arrow to show you can tap it for more details. It flips when the bar is open', 'Bag: Melee, Ranged and Magic gear come first in the Gear tab', 'Fixed spacing in the Total Level pop-up and under the Bag tabs'] },
  { v: '0.1.23b', notes: ['The Bag now has three tabs: Gear, Resources and Drops, in place of the long row of filters. Sections like Logs and Ores are still headings inside each tab, and search looks through every tab',
    'Total Level pop-up: your rank now sits next to your Total Level and Total XP. Tap it to open the Rankings'] },
  { v: '0.1.23a', notes: ['Gear you\'re using now says Equipped. Equipping something else swaps it out. Hats, belts and shields can still be taken off from the Bag',
    'Tap Total Level at the top to see what it is, your total XP, your top 3 skills, and a link to the Rankings'] },
  { v: '0.1.23', notes: ['You choose your gear again: put on axes, pickaxes, outfits, hats and other gear from the Bag, or take them off',
    'The game points out better gear you own but aren\'t using: a message when you get it, a red dot on the Bag, and a gold ▲ on the item until you equip it',
    'Logging and Mining: equip axes and pickaxes from the Axes and Pickaxes tabs too. Buying one puts it straight on. Taking one off goes back to your bronze starter',
    'Fishing still picks up the right tool for each spot',
    'Cooking has Meat and Fish tabs'] },
  { v: '0.1.22b', notes: ['The Update screen now always shows, even if a broken version can\'t start, so you can always get the fix'] },
  { v: '0.1.22a', notes: ['Fixed the game not starting for saved games after 0.1.22'] },
  { v: '0.1.22', notes: ['Gear outside of combat now goes on by itself. You always use the best tool you own, and rare outfits, hats and the like are put on as soon as you find them',
    'Smithing, Cooking and Fletching no longer have a gear tab',
    'Logging and Mining: the gear tab is now just Axes or Pickaxes, to see what you own and buy the next one. Your highest-level one is used automatically',
    'Fishing: the Fishing tools tab shows which tools you own and lets you buy new ones. Each spot still picks up the tool it needs'] },
  { v: '0.1.21b', notes: ['Fishing reworked: each kind of fish now needs its own tool instead of better and better rods. A fishing net (free) catches crawfish, shrimp and herring; a fishing pole catches trout and pike; a reinforced fishing pole catches salmon, bass and rays; a harpoon catches tuna and swordfish; and a reinforced harpoon catches marlin and sharks',
    '12 fish to catch and cook, from crawfish at level 1 to sharks at level 80. Sharks heal the most but burn half the time, even for good cooks',
    'Starting a fishing spot picks up the right tool for you. Buy new tools in Fishing gear',
    'New achievements: Bigger boat (catch a shark) and Tackle box (own every fishing tool)'] },
  { v: '0.1.21', notes: ['NEW SKILL: Fishing! Cast a line at the river for sardines, trout, salmon, pike and swordfish. You start with a bronze fishing rod, and better rods are in Fishing gear',
    'Cooking now cooks fish too: five new fish recipes, and bigger fish heal more in fights',
    'NEW SKILL: Fletching! Whittle logs into arrow shafts, add feathers, then tip them with bronze, iron or steel bars. Each go makes 15. You can also carve bows from every kind of log. You start with a fletching knife',
    'Arrows and bows will be used by Dexterity (ranged combat) when it arrives. For now they sell for coins',
    'New Fishing and Fletching achievements',
    'Bows and arrows have their own section in the Bag'] },
  { v: '0.1.20b', notes: ['What\'s new is now a simple history: the latest update is open at the top, older ones are one line each (tap to read), and the early Pre-Alpha updates are folded away at the bottom'] },
  { v: '0.1.20a', notes: ['What\'s new is tidier: smaller follow-up updates are grouped under their main update, with lines between updates and the latest one highlighted'] },
  { v: '0.1.20', notes: ['NEW EVENT: Yuletide! Every day until December 31, start 2 hours of double XP in every skill whenever you like. It keeps going while you\'re away. Find it in Journal > Events',
    'A 2× XP tag under the title shows when your double XP is ready or running, with a countdown',
    'The daily reward now also lives in Journal > Events, so you can check your streak and what\'s next'] },
  { v: '0.1.19a', notes: ['Achievements are tidier: each category is now a tile showing its progress. Tap one to see its achievements, with the closest to done at the top'] },
  { v: '0.1.19', notes: ['NEW: Daily reward! Come back each day for coins and Platinum. Keep your streak going for bigger gifts, with 5 Platinum on day 7',
    'NEW achievements: a Homestead set (unlocking it, building, upgrading and Rocky Hills), plus Lucky find, Platinum hoard and daily streaks of 3, 7 and 30 days',
    'Achievements you\'ve already earned are added automatically, Platinum included'] },
  { v: '0.1.18b', notes: ['New painted pictures for achievements and quest rewards (a trophy), What\'s new and updates (a scroll), and the Wealth pop-up (a coin bag)'] },
  { v: '0.1.18a', notes: ['New painted icons for Logging, Mining, Smithing, Cooking and Strength, plus new gold and Platinum coins', 'Slime gel is now Slime juice, with a new picture', 'The quest bar now says Current quest, with a new journal picture'] },
  { v: '0.1.18', notes: ['Landscape now works like portrait: the scene fills the screen and the list is underneath it. Prefer the old side-by-side view? Turn on Settings > Display > Side by side in landscape',
    'Tapping a skill\'s list tabs (like Trees or Logging gear) scrolls down to the list, and after 5 seconds without a tap the screen glides back up to your character. Turn this off in Settings > Display > Back to the scene',
    'The action banner is back to how it was'] },
  { v: '0.1.17b', notes: ['Landscape: the action banner is back in its full-width row (still slimmer)', 'Tablets and larger screens: Rankings and Settings have their own menu buttons again. The More menu is only used where space is tight'] },
  { v: '0.1.17a', notes: ['Landscape on phones and small tablets: a much slimmer top, the scene sits right under it, and the side menu fits every button with full names'] },
  { v: '0.1.17', notes: ['The gold-rimmed look is now the game\'s official look for everyone. Thanks to everyone who tried it and shared feedback',
    'Faster loading: the game only downloads art for what you\'ve unlocked, and the Homestead map is lighter',
    'Behind the scenes: tidied up old code and pictures'] },
  { v: '0.1.16d', notes: ['NEW: Bag space. Your Bag holds 50 different items (more of something you already have always fits). Space used is shown at the top of the Bag',
    'When your Bag is full, new kinds of items are left behind, so sell what you don\'t need. Rare finds always fit',
    'Bag tiles: cleaner count and value badges'] },
  { v: '0.1.16c', notes: ['Bag: each tile shows what that stack is worth, and the whole Bag\'s value is shown at the top'] },
  { v: '0.1.16b', notes: ['Cleaner Bag: items are now compact tiles with their count, and each category shows what it\'s worth. Prefer a list? Tap the button next to Sort for slim rows'] },
  { v: '0.1.16a', notes: ['NEW: The Shop tab (opening soon)', 'Rankings and Settings moved into the new More menu (☰) to make room',
    'Tap your coins and Platinum at the top to see how to earn them and what they\'re for'] },
  { v: '0.1.16', notes: ['NEW: Platinum, a rare new currency, shown next to your coins. It will be spent in the Shop, coming soon',
    'Earn it from achievements and finished quest stories, or find it by luck while skilling and fighting',
    'Platinum for the achievements and quest stories you\'ve already finished has been added to your account'] },
  { v: '0.1.15a', notes: ['Out of materials for a recipe? The button now says Get more and takes you straight to where you get them'] },
  { v: '0.1.15', notes: ['NEW quest story: "Into the Hills". Finish it to open Rocky Hills on your Homestead, home of the Mine and the Woodshed',
    'Each area of the Homestead now opens with its own quest story, and its fog lifts when you do',
    'A locked Homestead now shows your land under fog, with what to do to claim it'] },
  { v: '0.1.14b', notes: ['Behind the scenes: developer tools for the Homestead'] },
  { v: '0.1.14a', notes: ['Homestead: slimmer top bar, building pop-ups keep the same size between tiers, and the Home no longer sits under the up arrow'] },
  { v: '0.1.14', notes: ['NEW: The Homestead! Finish the new quest story "A Place to Call Home" to claim your own land',
    'Build and upgrade a Kitchen, Forge, Woodshed, Mine and Home, each with 3 tiers. Skill buildings boost that skill\'s XP, and a better Home lets you work longer while away',
    'Tap a building to see every tier and what it gives. Tap a material you\'re short of to go get it',
    'A red dot on the Homestead tab tells you when something can be built'] },
  { v: '0.1.13i', notes: ['Pinch and double-tap no longer zoom the game', 'More polish for the upcoming feature'] },
  { v: '0.1.13h', notes: ['More artwork for the upcoming feature'] },
  { v: '0.1.13g', notes: ['More polish for the upcoming feature'] },
  { v: '0.1.13f', notes: ['Behind the scenes: fresh artwork loads after every update'] },
  { v: '0.1.13e', notes: ['More polish for the upcoming feature'] },
  { v: '0.1.13d', notes: ['More artwork for the upcoming feature'] },
  { v: '0.1.13c', notes: ['More polish for the upcoming feature'] },
  { v: '0.1.13b', notes: ['New artwork for the upcoming feature'] },
  { v: '0.1.13a', notes: ['More behind-the-scenes work on the upcoming feature'] },
  { v: '0.1.13', notes: ['Behind the scenes: work has started on a big new feature. Stay tuned!'] },
  { v: '0.1.12i', notes: ['Cooking now sizzles each time the food hits the pan'] },
  { v: '0.1.12h', notes: ['Cooking has a new icon: the Chef\'s hat', 'The frying pan is empty when you\'re not cooking'] },
  { v: '0.1.12g', notes: ['Cooking: your character and the campfire are now centered in the scene'] },
  { v: '0.1.12f', notes: ['Cooking now happens in a cozy kitchen, over a crackling campfire', 'The food sits better in the pan and hops up when it\'s tossed', 'The items and XP you get while cooking now rise from the pan', 'Fixed: the Recipes tab in Cooking said "undefined"'] },
  { v: '0.1.12e', notes: ['Smoother cooking animation', 'The Chef\'s hat and Chef\'s apron now show on your character while cooking', 'New picture for the Chef\'s hat'] },
  { v: '0.1.12d', notes: ['Cooking has a new animation: your character tosses the food in a frying pan over a campfire, and it comes out cooked (or burnt!)'] },
  { v: '0.1.12c', notes: ['Cleaner Welcome back: your level progress (with a Level up! badge), your loot as pictures, what it\'s worth, and a short note for misses or health', 'Pop-ups get a gold rim with the Experimental look', 'The bottom menu is now evenly spaced'] },
  { v: '0.1.12b', notes: ['Locked trees, rocks, recipes and monsters are darker, with the padlock and level on their button and no badges on the picture'] },
  { v: '0.1.12a', notes: ['Trees, rocks, recipes and monsters now start with a play button, and the one you\'re doing shows a pause button you can tap', 'Locked ones show a lock', 'Each picture now has a level badge in its top corner'] },
  { v: '0.1.12', notes: ['Updates now show a loading screen while your progress saves and the new version loads', 'Grovewood can now go on your Home Screen like an app. iPhone and iPad: tap Share, then Add to Home Screen. Android: tap the menu, then Add to Home screen or Install app'] },
  { v: '0.1.11e', notes: ['Your damage on the top bar now shows with a minus, like -18', 'Loot that pops up on the top bar is grouped closer together'] },
  { v: '0.1.11d', notes: ['"The Chicken died!" on the top bar is now red, like a miss', 'Fighting on another screen: your hits, crits and misses now pop up on the top bar too', 'Each item and the XP now float up on their own, from slightly different spots'] },
  { v: '0.1.11c', notes: ['The "+XP" on the top bar now shows the items you got too', 'Cooking recipes show "+10 HP", and no longer say how many you can make', 'Run out of materials and a pop-up tells you what you need, with a button to go get more (like Fight Chickens or Mine Tin)'] },
  { v: '0.1.11b', notes: ['How many you have now shows as a badge on each tree, rock and recipe picture', 'Cooking recipes show how much health the food heals', 'Monster cards show what they drop along the bottom, with how many you have (tap a monster for the drop chances)', 'The "+XP" on the top bar now rises from the middle of the progress bar'] },
  { v: '0.1.11a', notes: ['The XP numbers stay on the top bar when a try fails or burns', 'On other screens, a little "+XP" now rises from the top bar each time you earn XP', 'No more empty page to swipe to on the top bar once your quests are done', 'Even spacing above and below the top bar'] },
  { v: '0.1.11', notes: ['Try the new look: turn on Experimental look in Settings > Display. It\'s still being worked on, so tell us what you think in Discord', 'New hand-painted pictures for raw, cooked and burnt chicken and beef, feathers and cowhides'] },
  { v: '0.1.10c', notes: ['The top bar now says when an action fails or burns, so you can see it from any screen'] },
  { v: '0.1.10b', notes: ['Feedback moved into the Profile', 'Guilds hidden until they\'re ready', 'Total Level at the top is now just a label', 'The developer title is now called Developer'] },
  { v: '0.1.10a', notes: ['Profile simplified: Profile, Combat Stats and Records', 'Combat Stats shown as a list', 'Settings: Songs now shows the main and combat background music; the save code only shows when you\'re not signed in'] },
  { v: '0.1.10', notes: ['New Profile: tap your profile picture (or Total Lv) for your title, skill levels, combat stats, records and account', 'Settings tidied into Sound, Display, Help and Save data'] },
  { v: '0.1.9g', notes: ['In combat, the top bar now shows the enemy\'s health and says when it dies', 'The Welcome back pop-up is wider in landscape'] },
  { v: '0.1.9f', notes: ['Developer panel tidied up', 'New Dev Mode for testing: your progress is put back when you turn it off or refresh'] },
  { v: '0.1.9e', notes: ['Fixed: the developer menu could stay hidden for the developer after signing in'] },
  { v: '0.1.9d', notes: ['Fixed: some text showed much too large on tablets held sideways', 'More space above See all updates in the What\'s new pop-up'] },
  { v: '0.1.9c', notes: ['Updates are noticed faster: every minute, when you switch screens and when you come back to the game'] },
  { v: '0.1.9b', notes: ['The developer menu is now only for the developer\'s account (no more secret taps)'] },
  { v: '0.1.9a', notes: ['The Founder title now follows the developer\'s account to any device'] },
  { v: '0.1.9', notes: ['Grovewood now checks for updates. When a new version is out, you will be asked to update before you keep playing, so everyone is always on the latest version. Your progress is saved first'] },
  { v: '0.1.8a', notes: ['Fixed: tablets held sideways (like an iPad in Safari) now get the landscape layout with the menu on the side, instead of the phone layout'] },
  { v: '0.1.8', notes: ['Accounts! Sign in with Google or email to save your progress online and play on any device. Find it under the new account button at the top, or in Settings', 'Pick a player name when you sign in (you can change it later)', 'Rankings are live: see the top 50 players in Total level, Gold, Achievement points and every skill, with their titles', 'If you played on the old link, copy your save code from Settings there and paste it here to bring your progress'] },
  { v: '0.1.7b', notes: ['Getting ready for accounts: soon you will be able to sign in and keep your progress safe on any device. For now, keep using the save code in Settings'] },
  { v: '0.1.7a', notes: ['New sound: a whoosh when your attack misses', 'Tapping the quest page of the top banner now expands it (with the step and a hint), just like the skill page'] },
  { v: '0.1.7', notes: ['Swipe the top banner to switch between your skill progress and your quest progress (the dots show which one you are on). The quest dot pulses when your quest moves forward', 'The quest pop-up is gone'] },
  { v: '0.1.6a', notes: ['The quest tracker no longer takes up space: it pops up under the top banner for a few seconds when your quest progress goes up, then fades away', 'The quest guide steps aside while a level-up is celebrated'] },
  { v: '0.1.6', notes: ['New quest tracker under the top banner: your current quest step and how far along you are (like 3 / 10 logs). Tap it to open the Journal', 'The quest guide now explains why you are doing each step and what comes next', 'The quest guide only points you to scroll when there is something you need to tap', 'Phones held upright: starting something (Start, Make or Fight) slides back up to the scene so you can watch'] },
  { v: '0.1.5', notes: ['Journal: finished quests are crossed off with a green Done, and the step labels have more room', 'When you finish every step of a quest story, it folds away with a Quest story complete badge (tap it to look back)'] },
  { v: '0.1.4h', notes: ['Skills that are not out yet now have their own section at the bottom of the Skills screen: Coming in a Future Update'] },
  { v: '0.1.4g', notes: ['Smithing: your character and the anvil are now centred in the scene too'] },
  { v: '0.1.4f', notes: ['Portrait too: your character and what they are working on are centred together in the scene'] },
  { v: '0.1.4e', notes: ['Full screen and wide scenes: your character and what they are working on (tree, rock, anvil or monster) are centred together'] },
  { v: '0.1.4d', notes: ['Your character and monsters now keep the same size against the scenery whatever the screen shape. Taller spaces show a closer view of the action, wider ones show more of the scenery'] },
  { v: '0.1.4c', notes: ['Full screen: the scene now fills all the space under the banner, with no empty band at the bottom'] },
  { v: '0.1.4b', notes: ['Landscape: the scene now fills its whole side of the screen top to bottom too, showing more sky and scenery on taller screens'] },
  { v: '0.1.4a', notes: ['Pop-ups are wider in landscape, so there is less scrolling', 'Updated the welcome message for the new menu and quest guide'] },
  { v: '0.1.4', notes: ['Tap Total Lv at the top, on any screen, to see your stats: every skill level plus your combat stats', 'The Stats button is gone from the fight scene', 'The Next unlock line under the scene is gone (expand the top banner to see it)'] },
  { v: '0.1.3a', notes: ['Landscape: the scene now fills its whole side of the screen (wider screens show more of the painting)'] },
  { v: '0.1.3', notes: ['The second progress bar under the scene is gone, along with its Pause button', 'The top banner has a pause button on the right (tap again to resume)', 'Tap the top banner to switch between compact (shows your XP) and expanded (also shows what unlocks next). Compact is the default, and your choice is remembered', 'To go to the skill you are training, use its tab in the menu'] },
  { v: '0.1.2c', notes: ['When your character is not training anything, the Idle tab is greyed out and can\'t be tapped'] },
  { v: '0.1.2b', notes: ['The tab for what you are training now comes first, before Skills', 'Fixed: the quest guide highlight no longer draws over the top bars or the menu; it only rings the part you can see'] },
  { v: '0.1.2a', notes: ['Quest guide: when the button you need is scrolled away or behind the menu bar, an arrow shows which way to scroll (tap it to jump there)', 'Quest guide: in full screen it points to the button that leaves full screen', 'Fixed: the quest guide ring could stay stuck on the scene or the menu bar'] },
  { v: '0.1.2', notes: ['The Combat tab is gone: Strength and the other fighting styles are at the top of the Skills screen', 'New tab for what you are training: it shows the skill (like Logging or Strength) and takes you straight there from anywhere', 'When your character is resting, the tab says Idle and opens the skill you last trained'] },
  { v: '0.1.1a', notes: ['The quest guide highlight stays steady instead of flickering when progress bars fill', 'The next quest guide shows right away, even while the Quest complete pop-up is up', 'The Quest complete pop-up no longer has a Go button: follow the guide to find your way'] },
  { v: '0.1.1', notes: ['New quest guide: during Getting started, a glowing ring and a speech bubble show you exactly what to tap next, step by step', 'It follows you around: if you wander off, it points the way back to your quest', 'You can turn it off in Settings (Quest guide)'] },
  { v: '0.1.0', notes: ['Welcome to the Grovewood Alpha! Thank you for testing', 'Feedback button at the top: it opens our Discord, where you can report bugs and share ideas', 'Everyone playing the alpha gets the Alpha Tester title (change it in Settings)', 'Your progress is saved in this browser only. Use the backup code in Settings to keep it safe or move it to another device', 'Some art is still placeholder, and Dexterity, Spirit and later stages are on the way. Numbers like XP and drops may change during the alpha'] },
  { v: '0.0.98', notes: ['Item, XP and Failed numbers while skilling stay solid like the combat numbers, and Failed and Burnt show in red', 'The Journal shows a red number for new achievements and finished quests'] },
  { v: '0.0.97', notes: ['New skill descriptions that say what each skill does', 'Coming soon badges line up at the bottom of their cards', 'The achievement pop-up says what you did; tap it to see the achievement in the Journal'] },
  { v: '0.0.96', notes: ['The Skills screen shows your current quest in one slim bar; tap it to go there. Full quest details are in the Journal', 'Skills screen sections are now Combat Skills and Non-Combat Skills', 'Coming soon: Faith (offer bones for blessings and buffs) and Taming (companions that help in fights and skills)'] },
  { v: '0.0.95', notes: ['New setting: Scenery. Turn it off to hide the picture of your character at work (in combat, your health and food show under your level instead)', 'Day and night is gone; scenes always show daytime', 'Combat now comes after Skills in the menu'] },
  { v: '0.0.94a', notes: ['Pop-up windows now sit in the middle of the screen with rounded corners on phones too', 'Quests are numbered Step 1, Step 2 and so on'] },
  { v: '0.0.94', notes: ['Bag: equipment categories are now called gear (Logging gear, Melee gear...), with new Food and Cooking gear categories', 'Bag: all bones, tails, hides and feathers are under Monster drops', 'The category row at the top of the Bag fades at the edge when there is more to swipe to', 'Goblins now drop Bones (Goblin ears are gone)'] },
  { v: '0.0.93a', notes: ['Fixed: the edge of the quest pop-up no longer shows at the top of the screen', 'Selling the last of an item now closes its details'] },
  { v: '0.0.93', notes: ['Quests only count what you do after they start (level quests still count your current level)', 'Getting started begins again from the first quest; coins you already got are kept'] },
  { v: '0.0.92', notes: ['Quests now complete by themselves: the reward is paid right away, a pop-up says so, and the next quest starts with a Go button', 'Achievements give achievement points instead of coins, as soon as you earn them. Your points count toward your rank in Rankings', 'Achievements are grouped into categories, and quest lines, achievement categories and Bag categories can be folded'] },
  { v: '0.0.91', notes: ['New quest chain: Getting started! 10 quests that show you around Grovewood, each with a coin reward. Find them in the Journal, and the current one sits at the top of the Skills screen with a Go button', 'Item details now say when an item heals you, or when it is being kept for later updates', 'Have raw meat but no cooked food? The Combat screen and Food menu now point you to Cooking'] },
  { v: '0.0.90c', notes: ['Dev testing: a Super Slime (2,500 health) appears on the Farm while the Dev Menu is unlocked'] },
  { v: '0.0.90b', notes: ['Misses show in solid red', 'Dev menu: dropdowns and number boxes work again, and Dexterity and Spirit levels can be set for testing'] },
  { v: '0.0.90a', notes: ['Damage numbers stay solid until the end of their rise', 'Your normal hits are white and no longer show a minus sign; damage you take still does'] },
  { v: '0.0.90', notes: ['Critical hits! Every hit has a 5% chance to crit for 150% damage, shown as a big orange number with a burst', 'Dexterity will raise crit chance (+0.25% a level) and Spirit will raise crit damage (+1% a level) once they can be trained', 'The Stats panel shows your crit chance and crit damage'] },
  { v: '0.0.89', notes: ['Damage now varies: each hit rolls between 25% of your max damage and your max', 'Max damage went up so your average damage stays about the same', 'Big hits (the top of your range) show in gold', 'Spirit will make high rolls more likely once it can be trained', 'The Stats panel shows your damage range and average'] },
  { v: '0.0.88c', notes: ['Fixed: the monster health bar no longer stretches in landscape and full screen; it sits just above the monster'] },
  { v: '0.0.88b', notes: ['Fixed: your character no longer flashes red when you switch screens', 'The Welcome back report now shows after 10 seconds away (it was 30)'] },
  { v: '0.0.88a', notes: ['Recipe ingredients now read "have / need" (like 0 / 1)'] },
  { v: '0.0.88', notes: ['Tap a monster to see its details: every drop with its chance and how many you have got from it, plus its stats against you', 'Cleaner Combat screen: the combat style line is gone (change it on the Skills screen) and drops moved into the monster details'] },
  { v: '0.0.87a', notes: ['New drop: Bones, from Cows and Goblins'] },
  { v: '0.0.87', notes: ['New Food button in the bottom-left of the battlefield: shows the food you will eat and how many you have', 'Tap it to turn auto-eat on or off, choose when to eat (10% to 50% health), and pick a food or let it eat the best one'] },
  { v: '0.0.86a', notes: ['Cooking: your character now stands by the campfire while cooking (full cooking animation coming later)'] },
  { v: '0.0.86', notes: ['Auto-eat: in fights, when your health drops below 20% you eat your best food', 'Food left shows next to your health, and each monster\'s "Lasts" time counts your food', 'The Welcome back report shows what you ate while away'] },
  { v: '0.0.85', notes: ['New skill: Cooking! Cook Raw chicken (Lv 1) and Raw beef (Lv 5) at a campfire', 'Cooked chicken heals 10 health and Cooked beef heals 15. Eating during fights is coming next', 'Food can burn: you start with a 60% chance to cook it right, +1% each level, and never burn chicken from Lv 40 or beef from Lv 45', "Rare Cooking gear: the Chef's hat (+10% Cooking XP) drops from Goblins, and the Chef's apron (10% less burning) will drop from a creature coming later", 'Chickens now always drop Raw chicken, and Cows always drop Raw beef', 'Faster loading: the game downloads art only for the skill and stage you are looking at'] },
  { v: '0.0.84a', notes: ['Sharper Cow and Goblin art'] },
  { v: '0.0.84', notes: ['New Farm monsters: Chicken and Cow, with their own attack and death animations', 'The Goblin has new attack and death animations', 'Farm levels are now: Slime 1, Chicken 3, Giant rat 5, Cow 7, Goblin 10', 'Chickens drop Feathers and Small bones; Cows drop Cowhide', 'The wind in the farm sky is gone'] },
  { v: '0.0.83', notes: ['New Welcome back report in the middle of the screen: time away, kills or items made, XP gained, every piece of loot, level ups and your health', 'It also shows after leaving the game in the background for 30 seconds or more', 'The farm battlefield: wind drifts through the sky, and the bird and shadows are gone'] },
  { v: '0.0.82', notes: ['The Slime is here, with its own attack and death animations', 'Monster list: every drop shows beside the monster\'s name, and painted monsters show their own picture', 'Monster list: "hit chance" and "Safe to idle" are easier to read'] },
  { v: '0.0.81', notes: ['Pick your combat style on the Skills screen; the Combat screen shows which one you are using', 'Monsters are now grouped into stages. Pick a stage from the dropdown: Farm (Lv 1-10), Whispering Woods, Troll Hills, and more coming soon', 'Every Farm monster fights on the farm battlefield'] },
  { v: '0.0.80a', notes: ['Getting hit is easier to see: your fighter flinches and flashes red, and the damage number is bigger', 'Giant rats bite harder (2 damage) but a little slower, every 3 seconds', 'Health comes back a bit slower during fights (0.75% a second), so monster damage matters more'] },
  { v: '0.0.80', notes: ['The Giant rat is here! It has its own farm battlefield, an attack animation when it bites and a death animation', 'Beaten monsters come back after 1 second', 'Giant rats always drop Small bones and drop a Rat tail half the time'] },
  { v: '0.0.79', notes: ['New combat: monsters now fight back. Each one has its own damage, attack speed and Evasion', 'Accuracy decides how often you hit. It starts at 5 and rises with Dexterity and your combat level. Missed attacks show "Miss"', 'Attack: your Strength level and your weapon both add damage. Swords attack once a second', 'Defense: your Strength level and armor both cut the damage you take, up to 75%', 'Health rises with your level and comes back over time, faster while resting. Lose it all and you get knocked out', 'Each monster shows your chance to hit and whether you can fight it forever', 'New Training shield to start with, plus art for the Training sword', 'Strength now uses the steel sword as its icon'] },
  { v: '0.0.78', notes: ['Strength: the Training sword you start with now shows in the fighter\'s hand, with its own icon', 'Checked every sword and shield from Bronze to Emberforged: each one can be forged in Smithing and equipped in Melee gear'] },
  { v: '0.0.77c', notes: ['Narrow screens held sideways: the scene spans the full width'] },
  { v: '0.0.77b', notes: ['Narrow screens held sideways (like a folding phone\'s outer display) keep the portrait layout', 'On phones held upright the scene fills the full width, and the full screen button only appears in landscape and on desktop'] },
  { v: '0.0.77a', notes: ['Sword slash sound for Strength attacks'] },
  { v: '0.0.77', notes: ['Strength: swords now show in the fighter\'s hand, with a full sword-and-shield attack', 'New Shield slot and six shields, from Bronze to Emberforged. Buy them in Strength gear or forge them in Smithing under Armor'] },
  { v: '0.0.76', notes: ['New combat music: “Dragon\'s Keep” by Fig plays while you train combat. Other skills play the song you picked', 'Music fades out and in when it switches'] },
  { v: '0.0.75', notes: ['Strength uses the hand-drawn fighter with a new attack animation (swords and shields to be added on top soon)'] },
  { v: '0.0.74', notes: ['New swords: Silver, Moonsilver and Emberforged, forged in Smithing or bought for Strength', 'Hand-painted pictures for all six swords', 'The Material dropdown no longer shows levels'] },
  { v: '0.0.73', notes: ['Smithing: Weapons and Armor have a Material dropdown, so you see one metal at a time. It remembers your choice'] },
  { v: '0.0.72d', notes: ['Smithing has a painted anvil icon', 'The anvil in the forge is bigger and sits right on the floor'] },
  { v: '0.0.72c', notes: ['Hand-painted pictures for all six bars'] },
  { v: '0.0.72b', notes: ['Logging and Mining icons now show the painted Steel axe and Steel pickaxe'] },
  { v: '0.0.72a', notes: ['Small fixes now get a letter (0.0.72a, 0.0.72b…) instead of a whole new version'] },
  { v: '0.0.72', notes: ['Dexterity and Spirit are locked for now and marked Coming soon'] },
  { v: '0.0.71', notes: ['Skills that are coming soon are clearly greyed out, locked and labelled Coming soon'] },
  { v: '0.0.70', notes: ['Each skill remembers what you were last doing. Coming back shows that tree, rock or recipe, and Start picks it up again'] },
  { v: '0.0.69', notes: ['Smithing remembers which recipe tab you were on, even after leaving the skill or closing the game'] },
  { v: '0.0.68', notes: ['Ore pictures in Smithing recipes are the right size again'] },
  { v: '0.0.67', notes: ['Anvil sound for Smithing, right on each hammer strike'] },
  { v: '0.0.66', notes: ['A warm, flickering glow and rising embers from the forge fire', 'No Resume or Start button when you don\'t have the materials for a recipe; the banner says what you\'re out of'] },
  { v: '0.0.65', notes: ['Smithing: a new hand-painted forge, and a painted anvil the hammer lands on'] },
  { v: '0.0.64', notes: ['The Leather apron and Forge goggles now show on the smith', 'Hand-painted icons for both'] },
  { v: '0.0.63', notes: ['Music and sound effects come back reliably after switching apps (if they don\'t straight away, any tap brings them back)'] },
  { v: '0.0.62', notes: ['Smithing uses the hand-drawn smith with a full hammer swing', 'Only two hammers now: the Bronze hammer you start with, and the Ornate hammer (+25% success, 25% chance to keep materials), a 0.01% dragon drop coming later', 'Iron, Steel, Moonsilver and Emberforged hammers are gone'] },
  { v: '0.0.61', notes: ['Smithing works like Logging and Mining: every bar and item has a success chance that rises with level. A failed attempt uses up its materials', 'Smithing levels follow the new ore levels: Iron bar 15, Steel 25, Silver 35, Moonsilver 45, Emberforged 60', 'Hammers add success instead of speed and unlock at 10, 20, 30 and 40', 'New Moonsilver and Emberforged hammers', 'Leather apron (+10% XP) and Forge goggles (+15% speed) are rare Smithing drops: 0.01% per item made, can\'t be bought or sold', 'The Heat-proof apron is gone'] },
  { v: '0.0.60', notes: ['Mining sound is half as loud'] },
  { v: '0.0.59', notes: ['Hand-painted pictures for all seven ores'] },
  { v: '0.0.58', notes: ['A second song, “Hearthstone Trail” by Fig. Pick it in Settings', 'Pickaxe sound for Mining', 'Painted Iron rock'] },
  { v: '0.0.57', notes: ['Every skill now caps at level 90', 'Mining: a new hand-painted mine, and painted rocks for copper, tin, coal, silver, moonsilver and ember'] },
  { v: '0.0.56', notes: ["Mining works like Logging: each ore can fail, with a success chance that rises 1% per level up to the rock's max", 'Rocks unlock at new levels: Iron 15, Coal 25, Silver 35, Moonsilver 45, Ember 60', 'Pickaxes add success instead of speed and unlock at 10, 20, 30 and 40', "Miner's overalls (+10% XP) and Mining helmet (+15% speed) are rare Mining drops: 0.01% per ore, can't be bought or sold", 'The Reinforced vest is gone'] },
  { v: '0.0.55', notes: ["Miner's overalls and the Mining helmet now show on the character", 'Hand-painted icons for both'] },
  { v: '0.0.54', notes: ['Axes unlock at new levels: Iron 10, Steel 20, Moonsilver 30, Emberforged 40'] },
  { v: '0.0.53', notes: ['Logging: trees unlock later. Oak at 15, Willow at 30, Maple at 45, Yew at 60', 'Dev: level and item boxes work with Small or Large text'] },
  { v: '0.0.52', notes: ['Success chance turns gold once your level has maxed it for that tree', 'How many you have now sits beside each tree, rock and recipe name'] },
  { v: '0.0.51', notes: ['Logging: the success roll now happens once per log, after all its swings, so the progress bar fills smoothly'] },
  { v: '0.0.50', notes: ['Mining uses the hand-drawn character, swinging each pickaxe', 'Hand-painted icons for all five pickaxes'] },
  { v: '0.0.49', notes: ['Logging: each log can now fail. Each tree has a success chance that rises 1% per level, up to its max', 'Normal 60–90%, Oak 50–80%, Willow 40–70%, Maple 30–60%, Yew 20–50%', 'Axes now add success chance instead of speed: Iron +5%, Steel +10%, Moonsilver +15%, Emberforged +20%'] },
  { v: '0.0.48', notes: ['Chopping sound for Logging, right on each hit', 'Sound effects switch and volume in Settings'] },
  { v: '0.0.47', notes: ['Hand-painted icons for all five axes', 'The storybook look is softer: lighter wood, thinner outlines'] },
  { v: '0.0.46', notes: ['New storybook look to match the hand-painted art: wood bars, parchment cards with ink outlines', 'New fantasy title and heading font', 'Chunkier buttons that press down when tapped'] },
  { v: '0.0.45', notes: ['Lumberjack flannel (+10% XP) and Utility belt (+15% speed) are now rare Logging drops: a 0.01% chance with every log', 'Rare drops can\'t be bought or sold', 'Update notes stay until you close them, and show every update you missed'] },
  { v: '0.0.44', notes: ['Logging: the Lumberjack flannel is now the only outfit, and you start with it', 'Logging: hats are gone for now; a new Waist slot holds the Utility belt (+10% XP)'] },
  { v: '0.0.43', notes: ['The Lumberjack flannel shows on the woodcutter', 'Woolly beanie is now a Trapper hat, and it shows on the woodcutter'] },
  { v: '0.0.42', notes: ['Logging character is now built in layers: the woodcutter and the axe are drawn separately'] },
  { v: '0.0.41', notes: ['New hand-drawn character with a full chopping animation', 'Each axe shows on the character'] },
  { v: '0.0.40', notes: ['New hand-painted art for Logging: every tree has its own scene', 'New tree and log pictures'] },
  { v: '0.0.39', notes: ['Claim all for achievements', 'Bigger achievement count', 'Rankings remembers where the category row was scrolled'] },
  { v: '0.0.38', notes: ['Dev: a DEV MENU button stays beside the title once unlocked', 'Dev: XP multiplier'] },
  { v: '0.0.37', notes: ['Item counts in skill lists update live as you collect'] },
  { v: '0.0.36', notes: ['Smithing recipes split into Bars, Weapons, Armor and Tools tabs', 'Trees, rocks, monsters and recipes show how many you have instead of coin values'] },
  { v: '0.0.35', notes: ['New skill: Mining. Seven rocks from copper to ember ore in a lantern-lit mine', 'New skill: Smithing. Smelt ores into bars, then forge axes, pickaxes, hammers, swords and armor at the anvil', 'Recipes use up materials and stop when you run out', 'Pickaxes, hammers, mining and smithing outfits, mining helmet and forge goggles', 'Item details show what an item is used for', 'Ores and Bars categories in the Bag', '8 new achievements'] },
  { v: '0.0.34', notes: ['Desktop: the menu fits on one row beside the scene'] },
  { v: '0.0.33', notes: ['Rankings rows keep the same height in every category', 'Full screen turns off when you come back from being away'] },
  { v: '0.0.32', notes: ['Titles: pick Founder or Alpha Tester in Settings, shown beside your name in Rankings', 'Phones: the progress banner stays large when upright and slim when sideways'] },
  { v: '0.0.31', notes: ['Phones: the title bar and menu stay put when you scroll past the ends', 'Start/Pause sits beside the level banner on phones too'] },
  { v: '0.0.30', notes: ['Rankings include every skill and Total Gold, with XP shown under each level'] },
  { v: '0.0.29', notes: ['Rankings show you at #1, by total level, gold, achievements or any skill'] },
  { v: '0.0.28', notes: ['Rankings and Guilds in the menu, ready for multiplayer', 'Events section in the Journal', 'Version and What\'s new next to the title'] },
  { v: '0.0.27', notes: ['Quests tab renamed to Journal', 'Full screen keeps the level banner and stretches the scene edge to edge, with wider forest, arena and meadow scenery'] },
  { v: '0.0.26', notes: ['Achievements have their own section in the Quests tab', 'Full-screen button on the scene hides the side panel'] },
  { v: '0.0.25', notes: ['Achievements in the Quests tab, with coin rewards to claim', 'What\'s new: these patch notes, shown once after each update and any time from Settings'] },
  { v: '0.0.24', notes: ['Version number in Settings'] },
  { v: '0.0.23', notes: ['Developer panel (tap the title 5 times)', 'Battery saver', 'Text size: Small, Normal, Large'] },
  { v: '0.0.22', notes: ['Item rarity: Common to Legendary', '"Where it comes from" in item details', 'Sale pop-up with Undo', 'New badges, item locking, Bag search', 'Save backup and restore'] },
  { v: '0.0.21', notes: ['Item details match the Bag\'s order and categories', 'Activity banner sits on the header green everywhere'] },
  { v: '0.0.20', notes: ['Coin values highlighted in gold in the Bag'] },
  { v: '0.0.19', notes: ['Sort menu stays open while items drop', 'Sell equipment for half price', 'Red dots clear once viewed', 'Non-Type sorts show one combined list'] },
  { v: '0.0.17', notes: ['Sell any amount with a slider', 'All but one shortcut', 'Item details update live', 'Tap indicators on rows'] },
  { v: '0.0.15', notes: ['Bag categories and sorting', 'Melee, Ranged and Magic gear names', 'Combat tab moved to the front', 'Music resumes after switching apps'] },
  { v: '0.0.14', notes: ['Birds, falling leaves and arena dust', 'Day and night follow your real clock', 'Monster names, spread-out damage numbers', 'Distance to unlocks', 'Statistics page'] },
  { v: '0.0.12', notes: ['Forest and arena scenery', 'Level-up celebration', 'XP and coins per hour', 'Item details sheet', 'Welcome-back summary', 'Background music: "Lanterns in the Pines"'] },
  { v: '0.0.8',  notes: ['Combat: fight monsters with sword, bow or staff', 'Player HP and a combat stats overlay', 'Gear slots work as tabs'] },
  { v: '0.0.5',  notes: ['New item, character and skill system behind the scenes', 'Hats as a new gear slot'] },
  { v: '0.0.3',  notes: ['Skills screen with Logging and upcoming skills', 'Quests and Settings tabs'] },
  { v: '0.0.2',  notes: ['Layouts for phones held upright, sideways, and desktop'] },
  { v: '0.0.1',  notes: ['First prototype: an animated woodcutter, axes and outfits'] },
];
/* Flavour text for every item, shown at the top of its details. The facts (what it heals, what it's for) are worked out separately */
const FLAVOR = {
  log_normal: 'A perfectly ordinary log. It has never done anything remarkable, and it is fine with that.',
  log_oak: 'Sturdy, dependable oak. The kind of wood that would help you move house.',
  log_willow: 'Bendy and light. Willow trees are known to weep, but this one seems at peace.',
  log_maple: 'Hard, handsome maple. Still smells faintly of pancakes, somehow.',
  log_yew: 'Ancient, dark and very proud of it. Bowyers would trade their own grandmother for this.',
  axe_bronze: 'Gets the job done, eventually. The trees are not especially worried.',
  axe_iron: 'A proper axe. Trees have started whispering about you.',
  axe_steel: 'Sharp, balanced and slightly smug about it.',
  axe_moon: 'Forged under a full moon. Glows faintly, chops loudly.',
  axe_ember: 'Still warm from the forge. Please do not use it on the furniture.',
  body_flannel: 'Thick, warm and impossibly plaid. Instantly adds a beard to your personality.',
  belt_utility: 'Loops for every tool you own, and a few you don\'t yet.',
  rat_tail: 'Long, pink and slightly too bendy. Try not to think about it.',
  bones: 'Big, sturdy bones. Something was very large once.',
  small_bones: 'A tidy little pile of bones. Snap one and make a wish.',
  slime_gel: 'Wobbly, green and faintly fizzy. Do not drink. Probably.',
  raw_chicken: 'Pink, cold and full of potential. Wash your hands afterwards.',
  raw_beef: 'A thick cut of beef, waiting patiently for a fire.',
  cooked_chicken: 'Golden, crispy skin and juicy inside. Tastes exactly like chicken.',
  cooked_beef: 'A delicious medium-rare piece of beef. Not too dry, not too raw, perfectly cooked.',
  burnt_chicken: 'Charcoal with feathers of regret. Even the dog said no.',
  burnt_beef: 'Black on the outside, black on the inside. A bold choice.',
  raw_crawfish: 'A tiny lobster with a big attitude. Mind the pinchers.',
  cooked_crawfish: 'Bright red, a little spicy and best eaten with your fingers.',
  burnt_crawfish: 'It pinched you on the way in, and now it has had the last laugh.',
  raw_shrimp: 'Small, curly and surprisingly slippery.',
  cooked_shrimp: 'Pink, plump and gone in one bite. Better make a few more.',
  burnt_shrimp: 'A crunchy little comma of disappointment.',
  raw_herring: 'Silvery and slim. Smells very strongly of the sea.',
  cooked_herring: 'Smoky, salty and full of flavour. Sailors swear by it.',
  burnt_herring: 'Smoked herring, if you are very generous with the word "smoked".',
  raw_trout: 'Speckled, slippery and still looking a bit surprised.',
  cooked_trout: 'Flaky, buttery trout with crispy skin. A riverside favourite.',
  burnt_trout: 'The speckles are all black now. That is not a good sign.',
  raw_pike: 'All teeth and bad temper. Hold it by the tail.',
  cooked_pike: 'Firm white fish with a bony reputation. Worth the effort.',
  burnt_pike: 'It was grumpy when you caught it, and it is grumpier now.',
  raw_salmon: 'Swam all the way upstream just to end up in your bag.',
  cooked_salmon: 'Rich, pink and perfectly flaky. Fancy enough for a feast.',
  burnt_salmon: 'All that swimming upstream, for this.',
  raw_bass: 'A big-mouthed fish with an even bigger fight in it.',
  cooked_bass: 'Mild, meaty and fried to a golden crunch.',
  burnt_bass: 'The bass has dropped. And then caught fire.',
  raw_ray: 'Flat, wide and gliding gracefully, even in your bag.',
  cooked_ray: 'Tender wings of fish, seared in butter. Surprisingly elegant.',
  burnt_ray: 'Flat as a pancake and black as a boot.',
  raw_tuna: 'A powerful, heavy fish. It took both arms and some swearing.',
  cooked_tuna: 'A thick tuna steak, seared on the outside and rosy in the middle.',
  burnt_tuna: 'The most expensive charcoal you will ever make.',
  raw_swordfish: 'Comes with its own sword. Handle with care.',
  cooked_swordfish: 'Meaty, smoky and hearty. You could cut it with its own nose.',
  burnt_swordfish: 'It lost the duel with your fire.',
  raw_marlin: 'A legendary catch. Fishermen will be telling this story for years.',
  cooked_marlin: 'A grand cut fit for a feast. You have earned this one.',
  burnt_marlin: 'A legendary catch, legendarily ruined.',
  raw_shark: 'All teeth, no manners. Count your fingers.',
  cooked_shark: 'Dense, meaty and seriously filling. Tastes like victory.',
  burnt_shark: 'Even the shark looks disappointed in you.',
  feather: 'Soft, white and a little bit ticklish.',
  cowhide: 'Thick, tough leather with spots. Smells strongly of field.',
  wolf_pelt: 'Thick grey fur that still bristles when the wind howls.',
  ore_copper: 'Shiny orange flecks in plain rock. The start of something.',
  ore_tin: 'Dull and grey on its own. Mix it with copper and something special happens.',
  ore_iron: 'Heavy, dark and dependable. The backbone of any good smithy.',
  coal: 'Black, dusty and very good at getting hot. Makes everything burn brighter.',
  ore_silver: 'Gleams in the lamplight. Werewolves hate this one trick.',
  ore_moon: 'Pale ore that glows softly, even in the dark of the mine.',
  ore_ember: 'Warm to the touch and faintly glowing. Do not keep it in your pocket.',
  bar_bronze: 'Copper and tin, happily married. The first metal every smith learns.',
  bar_iron: 'A solid, no-nonsense bar of iron.',
  bar_steel: 'Iron that took coal seriously. Stronger, sharper, better.',
  bar_silver: 'A gleaming bar of silver. Try not to stare at your reflection too long.',
  bar_moon: 'Cool, pale and humming quietly. It feels lighter than it should.',
  bar_ember: 'Glows like a coal that refuses to go out.',
  pick_bronze: 'A sturdy little pickaxe. The rocks are only mildly concerned.',
  pick_iron: 'Heavier, harder, louder. The mine echoes with your progress.',
  pick_steel: 'Bites into rock like it has a grudge.',
  pick_moon: 'Shimmers in the dark. Rocks seem to crack just to see it.',
  pick_ember: 'Glows red hot with every swing. Stone simply gives up.',
  mine_overalls: 'Pockets for every pebble, and a few for snacks.',
  mine_helmet: 'A trusty lamp on top, so the dark never gets the jump on you.',
  hammer_bronze: 'Simple, reliable and very good at going "clang".',
  hammer_ornate: 'Too pretty to hit things with. Hits things beautifully anyway.',
  smith_apron: 'Scorched, stained and full of stories.',
  smith_goggles: 'Keeps the sparks out of your eyes and makes you look very serious.',
  troll_tusk: 'Huge, yellowed and still slightly damp. Trolls do not brush.',
  chef_hat: 'Tall, white and full of confidence. You feel like a better cook already.',
  chef_apron: 'Spotless, somehow. Every great cook needs one.',
  fish_net: 'A simple hoop net. Perfect for scooping up the little ones.',
  fish_pole: 'A trusty rod with a bobber and a lot of patience. Bring worm bait.',
  fish_pole2: 'Steel-banded and strong. It will not snap when the big one bites. Bring fish bait.',
  fish_harpoon: 'For fish that are too big to argue with.',
  fish_harpoon2: 'Gold-bound and built for legends of the deep.',
  knife_bronze: 'Small, sharp and very good at making shavings.',
  fl_shafts: 'Straight, smooth sticks with big dreams of becoming arrows.',
  fl_headless: 'Feathered and ready to fly, but with nothing pointy on the end yet.',
  fl_arrow_bronze: 'Simple, straight and pointy. Everything an arrow needs to be.',
  fl_arrow_iron: 'Heavier tips for a meaner hit.',
  fl_arrow_steel: 'Sleek, sharp and dangerously well made.',
  fl_shortbow: 'Small, light and easy to draw. A great first bow.',
  fl_oak_bow: 'Sturdy oak with a satisfying twang.',
  fl_willow_bow: 'Long, springy and graceful. The willow finally stopped weeping.',
  fl_maple_bow: 'Strong maple with a beautiful grain. Shoots true and far.',
  fl_yew_bow: 'Dark, gleaming yew. Archers dream about bows like this.',
  fl_longbow: 'Taller than most people who use it.',
  fl_oak_longbow: 'Heavy, honest oak. Pull hard.',
  fl_willow_short: 'Light enough to carry all day, quick enough to matter.',
  fl_maple_short: 'Warm red maple with a lovely snap.',
  fl_yew_short: 'Small, dark and deadly. Hard to put down.',
  sword_training: 'Blunt, wooden and mostly good for practice. Still stings, though.',
  sword_bronze: 'Your first real blade. Shiny, if a little soft.',
  sword_iron: 'A solid iron sword. It means business.',
  sword_steel: 'Sharp, balanced and well loved by knights everywhere.',
  sword_moon: 'Cuts with a soft glow and a softer sound.',
  sword_ember: 'Leaves a trail of heat with every swing. Monsters keep their distance.',
  shield_training: 'Wooden and dented. It has taken a lot of practice hits for you.',
  shield_bronze: 'Bright bronze that rings like a bell when struck.',
  shield_iron: 'Heavy and reliable. Hide behind it with pride.',
  shield_steel: 'Polished steel. Arrows bounce off with a disappointed clink.',
  shield_moon: 'Glows softly under attack, like it is quietly laughing.',
  shield_ember: 'Hot to the touch. Attackers think twice.',
  str_padded: 'Thick and quilted. Not glamorous, but it absorbs a punch.',
  bow_training: 'A simple practice bow. Aim for the target and hope for the best.',
  bow_oak: 'Solid oak with a strong pull. Arrows go where you point them.',
  bow_willow: 'Light and springy, with a long, graceful draw.',
  bow_maple: 'Powerful and precise. A hunter\'s favourite.',
  dex_vest: 'Supple leather that moves with you. Great for ducking.',
  dex_scout: 'Long, light and full of pockets for arrows and secrets.',
  dex_cap: 'A jaunty cap with a feather on top. Instantly improves your aim, or at least your style.',
  staff_apprentice: 'A plain wooden staff that hums when you are not looking.',
  staff_ember: 'Crackles with fire. Keep it away from the bookshelves.',
  staff_frost: 'Cold enough to frost your fingers. Bring gloves.',
  staff_storm: 'Smells like rain and buzzes with lightning.',
  spi_novice: 'A simple robe for a beginner mage. Slightly too long in the sleeves.',
  spi_mystic: 'Woven with faint glowing runes that shift when you look away.',
  spi_hat: 'Tall, pointy and full of mystery. Every wizard needs one.',
};
for (const id in FLAVOR) if (ITEMS[id]) ITEMS[id].flavor = FLAVOR[id];
/* Flavour text for every tree, rock and fishing spot, shown when you tap its card */
const NODE_FLAVOR = {
  normal: 'A plain, friendly tree. It has been waiting its whole life for someone to chop it.',
  oak: 'A broad old oak with roots like knuckles. It will not go down without a fight.',
  willow: 'Long, drooping branches that sway in the breeze. Looks sad, chops nicely.',
  maple: 'Bright leaves and a tough trunk. Bring a sharp axe and a sweet tooth.',
  yew: 'Dark, ancient and a little bit spooky. Only skilled loggers can bring one down.',
  copper: 'Orange streaks glint in the rock. Every smith starts right here.',
  tin: 'Grey and unassuming. Swing hard: copper needs a partner.',
  iron: 'Dark, heavy rock packed with iron. The real work starts here.',
  coal: 'A black seam that leaves your hands filthy and your forge roaring.',
  silver: 'Pale veins shine when your lamp passes over them.',
  moon: 'A vein that glows softly in the dark, like moonlight trapped in stone.',
  ember: 'Warm rock that hums with heat. Mind your eyebrows.',
  f_crawfish: 'Muddy shallows full of tiny pinchers. Scoop carefully.',
  f_shrimp: 'Clear, shallow water where shrimp dart about in little clouds.',
  f_herring: 'A silvery shoal flickers just below the surface.',
  f_trout: 'A cool, quick stretch of river. Trout love to hide behind the rocks.',
  f_pike: 'A still, weedy pool. Something with a lot of teeth is waiting in there.',
  f_salmon: 'A rushing stretch of river where salmon leap upstream.',
  f_bass: 'Deep, lazy water under the reeds. The bass here bite hard.',
  f_ray: 'Wide, sandy shallows. Watch for shadows gliding over the bottom.',
  f_tuna: 'Open, deep water. Big shapes race past beneath your boat.',
  f_swordfish: 'Deep blue water where something fast slices the waves.',
  f_marlin: 'Far out where the water turns dark. Legends are caught here.',
  f_shark: 'A fin circles slowly. Are you fishing for it, or is it fishing for you?',
};
