/* =========================================================
   GAME DATA
   Everything the game knows about lives here: equipment slots,
   items and skills. To add content, add entries; the rest of
   the code reads these lists and does not need to change.
   ========================================================= */

/* GAME VERSION: bump the last number with every update you publish.
   Pre-Alpha 0.0.x → Alpha 0.1.0 when it's ready for testers. */
/* PLATINUM: the premium currency. For now it's only earned: from achievements, quest stories,
   and a very small chance with every successful action (chopping, mining, smithing, cooking, beating a monster) */
/* BAG SPACE: how many different items the Bag holds (stacks of the same item take one space). Can be upgraded later */
const BAG_CAP = 50;
const PLAT_P = 1 / 5000;   // 0.1.82a: was 1 / 2500          // chance per successful action

/* 0.1.83: names on the Rankings. Blocked words are stored scrambled (ROT13) so this file isn't a list of slurs.
   ROOTS are blocked anywhere in a name (spacing, symbols and number-for-letter swaps like 4 for a are seen through);
   WORDS only on their own, so ordinary names that happen to contain them (Glass, Cassidy, Grape) stay fine.
   Also blocks names that pretend to be staff. Used by the game when you pick a name and by the server (functions/index.js) */
const NAME_BLOCK = (() => { const r = s => s.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 97 + 13) % 26 + 97)).split(' ');
  return { roots: r('shpx shx spx fuvg phag avtt avttn avtn avte sntt snttbg ergneq cbea cravf intvan chffl juber fyhg ovgpu onfgneq qvyqb wvmm gjng jnax xvxr puvax jrgonpx genaal zbyrfg crqbcuvyr cnrqb uvgyre anmv xxx encvfg nffubyr obbo ubeal ahqr pbpxfhpx oybjwbo unaqwbo znfgheo betnfz rerpgvba grfgvpyr frzra'), words: r('nff qvpx pbpx phz encr nany frk frkl gvg gvgf crqb fcvp snt sntf ubr ubrf uber avt xlf nqzva nqzvavfgengbe zbqrengbe zbq zbqf fgnss qrirybcre qri qrif tebirjbbq flfgrz fhccbeg tz') }; })();
function nameBad(n) {
  const leet = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', '$': 's', '!': 'i', '|': 'i' };
  const low = String(n || '').toLowerCase().replace(/[0-9@$!|]/g, c => leet[c]);
  const joined = low.replace(/[^a-z]/g, ''), squeezed = joined.replace(/(.)\1+/g, '$1');
  if (NAME_BLOCK.roots.some(w => joined.includes(w) || squeezed.includes(w))) return true;
  const toks = low.split(/[^a-z]+/).filter(Boolean);
  return [...toks, joined, squeezed].some(t => NAME_BLOCK.words.includes(t) || NAME_BLOCK.words.includes(t.replace(/(.)\1+/g, '$1')));
}
const PLAT_STORY = 10;            // for finishing a quest story
const platOf = a => Math.max(1, Math.round(a.pts / 5));   // for an achievement: 5 pts = 1, 100 pts = 20
/* THE GAME'S NAME: change it here and the game uses it everywhere it's shown (title bar, top of the screen, messages).
   A few spots can't read it and need the same change by hand: index.html (<title>, og:title, apple-mobile-web-app-title,
   the loading screen's title, the brand at the top) and manifest.webmanifest (name, short_name for the Home Screen app). */
const GAME_NAME = 'IdleGlade';   // 0.1.93: was Grovewood. Save keys and the Firebase project keep the old name
const GAME_VERSION = 'Alpha 0.2.00';
const FEEDBACK_URL = 'https://discord.gg/Kz6uPJhjs3';   // the Feedback button at the top opens this

/* TITLES the player can show beside their name (one at a time, chosen in Settings).
   Shown in Rankings for now; later on profiles, chat and guilds.
   has() says who can pick it: Founder is only for the developer, Alpha Tester for everyone playing the alpha.
   ach: earned with that achievement (0.1.99i). Those are put on the Rankings by the server (as tt), once it has checked the achievement */
const YULE_TREES = 7500;   // Spruce trees for the Yuletide title (see yuleCount in js/events.js)
const TITLES = [
  { id: 'founder', name: 'Developer',      c: '#c98a14', has: () => !!S.set.dev || (typeof CLOUD !== 'undefined' && !!CLOUD.admin) },   // the developer: Dev Menu, or an account marked admin in Firebase
  { id: 'alpha',   name: 'Alpha Tester', c: '#2f7fd0', has: () => true },
  /* 0.1.103d: all much harder than before. They have new ids, so the easy ones stop showing on the Rankings too */
  { id: 'hero2',     name: 'Local Hero',      c: '#3f8a4a', ach: 'total500' },
  { id: 'devoted2',  name: 'Devoted',         c: '#2c8088', ach: 'd_100' },
  { id: 'recruiter', name: 'Recruiter',       c: '#a3427c', ach: 'invite10' },
  { id: 'forged2',   name: 'Forgeborn',       c: '#c04a1c', ach: 'set_star_f' },
  { id: 'hunter2',   name: 'Treasure Hunter', c: '#b8661a', ach: 'rare_all' },
  { id: 'builder2',  name: 'Master Builder',  c: '#7d5a3a', ach: 'h_all' },
  { id: 'ebonyking', name: 'Ebony King',      c: '#54466e', ach: 'castle1000' },
  { id: 'curator',   name: 'Curator',         c: '#4a7fa8', ach: 'col250' },
  { id: 'slayer2',   name: 'Slayer',          c: '#b0382e', ach: 'kill100k' },
  { id: 'tycoon2',   name: 'Tycoon',          c: '#8f7414', ach: 'coins10m' },
  /* 0.1.118: one for every skill (level 80), and some for doing one thing for a very long time */
  { id: 'timber',    name: 'Timber Baron',      c: '#5f7a2c', ach: 'logging_l80' },
  { id: 'mountain',  name: 'Mountain Mover',    c: '#5c7088', ach: 'mining_l80' },
  { id: 'river',     name: 'Lord of the River', c: '#1f7aa8', ach: 'fishing_l80' },
  { id: 'chef',      name: 'Master Chef',       c: '#b0403a', ach: 'cooking_l80' },
  { id: 'fletcher',  name: 'Master Fletcher',   c: '#857c30', ach: 'fletching_l80' },
  { id: 'shadow',    name: 'Shadow Hand',       c: '#4c5080', ach: 'pickpocketing_l80' },
  { id: 'blessed',   name: 'The Blessed',       c: '#a8842e', ach: 'faith_l80' },
  { id: 'gemcutter', name: 'Gemcutter',         c: '#5a48b0', ach: 'jewel_l80' },
  { id: 'warlord',   name: 'Warlord',           c: '#96282e', ach: 'strength_l80' },
  { id: 'deadeye',   name: 'Deadeye',           c: '#247a56', ach: 'dexterity_l80' },
  { id: 'tailor',    name: 'Tailor of Shadows', c: '#6b4684', ach: 'crafting_l80' },
  { id: 'shark',     name: 'Shark Hunter',      c: '#34688c', ach: 'shark25k' },
  { id: 'perfect',   name: 'Perfectionist',     c: '#a06a14', ach: 'perfect25k' },
  { id: 'pincushion', name: 'Pincushion',       c: '#9c546a', ach: 'dx_shots2' },
  { id: 'nightowl',  name: 'Night Owl',         c: '#34448c', ach: 'hour1000' },
  { id: 'yule2026',  name: 'Yuletide Champion', c: '#1f7a44', ach: 'yule2026' },   // only in December 2026: next year gets its own
  { id: 'legend2',   name: 'Living Legend',   c: '#7a4fc0', ach: 'maxed' },
];
TITLES.forEach(t => { if (t.ach) t.has = () => achGot(t.ach); });
const achGot = (id, s = S) => !!s?.ach?.[id] && s.ach[id] !== 'ready';   // 0.1.106a: earned and collected ('ready': earned, waiting to be collected)
const titleOfAch = id => TITLES.find(t => t.ach === id);
/* The earned title a save shows, if it really has it (used by the server; unmet: achievements it didn't accept) */
const earnedTitle = (s, unmet) => { const t = TITLES.find(x => x.ach && x.id === s?.title); return t && achGot(t.ach, s) && !(unmet || []).includes(t.ach) ? t.id : ''; };

/* Rare gear: an item with `drop` (a chance per action) can drop while training its skill. Not sold in the gear shop. */
const rareDrops = sk => Object.keys(ITEMS).filter(id => ITEMS[id].drop && ITEMS[id].skill === sk);

/* Background songs players can pick in Settings */
const SONGS = [
  { id: 'vibrant',     name: 'Vibrant Realm',         src: 'music/vibrant-realm.mp3' },   // the main song since 0.1.117a
  { id: 'whimsical',   name: 'Whimsical Realm',       src: 'music/whimsical-realm.mp3' },
  { id: 'cozy',        name: 'Cozy Village',          src: 'music/cozy-village.mp3' },
  { id: 'lanterns',    name: 'Lanterns in the Pines', src: 'music/lanterns-in-the-pines.mp3' },
  { id: 'hearthstone', name: 'Hearthstone Trail',     src: 'music/hearthstone-trail.mp3' },
];

/* Combat: each place to fight has its own song (STAGES below). Dragon's Keep plays where a place has none */
const COMBAT_SONG = { id: 'dragon', name: "Dragon's Keep", src: 'music/dragons-keep.mp3' };

/* Equipment slots on the character, in display order.
   Later: legs, feet, hands, offHand, neck, ring. */
const SLOTS = [
  { id: 'mainHand', name: 'Tool' },
  { id: 'body',     name: 'Body' },
  { id: 'head',     name: 'Head' },
  { id: 'offHand',  name: 'Shield' },
  { id: 'waist',    name: 'Waist' },
  { id: 'legs',     name: 'Legs' },
  { id: 'hands',    name: 'Hands' },
  { id: 'feet',     name: 'Feet' },
];
/* Slots each skill shows; a skill can list its own (Logging has a belt instead of a hat) */
/* SKILLS[].gear: 'none' for skills that make things (Smithing, Cooking, Fletching): their screen has no list tab, just the Equipment button.
   What each skill can wear is its own `slots`, or these three. The Equipment pop-up (js/ui.js) shows them all */
/* 0.1.92: Faith, Jewelcrafting, Silver, Gold and their stories are out for everyone */
const JF_LIVE = true;
var JEWEL_DEV = false;   // 0.1.86: Rings and Amulets show for Dev accounts only (set by devJewelFaith)
const slotsOf = sk => [...(SKILL[sk]?.slots || ['mainHand', 'body', 'head']), ...(JEWEL_DEV ? ['amulet', 'ring'] : [])].map(id => SLOTS.find(s => s.id === id));   // 0.1.86: Ring and Amulet (Dev for now)

/* ITEMS: one format for everything.
   type   resource | tool | weapon | armor  (later: food, potion)
   slot   which equipment slot it goes in (gear only)
   skill  which skill's gear set it belongs to (gear only)
   req    level needed in that skill to equip or buy
   cost   coins to buy in the shop (gear)
   value  coins when sold (resources)
   mods   skilling bonuses while training that skill:
            speed (+0.25 = 25% faster), xp (+0.1 = 10% more XP),
            dbl (0.2 = 20% chance of a double drop, 1 = always double)
   stats  combat stats, unused until combat arrives: atk, def
   desc   one line shown when you tap the item
   look   how it is drawn on the character or as an icon */
const ITEMS = {
  /* Logs */
  log_normal: { name: 'Normal log', type: 'resource', value: 2,  desc: 'Plain logs. Fletching turns them into arrow shafts and shortbows.', look: { img: 'art/logging/log2-normal.webp', bark: '#7a4f2c' } },
  log_oak:    { name: 'Oak log',    type: 'resource', value: 6,  desc: 'Sturdy oak. Fletching turns it into oak shortbows.', look: { img: 'art/logging/log2-oak.webp', bark: '#6b4423' } },
  log_willow: { name: 'Willow log', type: 'resource', value: 12, desc: 'Light, springy willow wood, prized by bowyers.', look: { img: 'art/logging/log2-willow.webp', bark: '#8a6a3f' } },
  log_maple:  { name: 'Maple log',  type: 'resource', value: 25, desc: 'Hard maple, used for strong bows and handles.', look: { img: 'art/logging/log2-maple.webp', bark: '#5e3b22' } },
  log_spruce: { name: 'Spruce log', type: 'resource', value: 40, desc: 'Straight, pale mountain wood. Light for its size.', look: { img: 'art/logging/log2-spruce.webp', bark: '#6a5a4c' } },
  log_yew:    { name: 'Yew log',    type: 'resource', value: 60, desc: 'Rare yew wood for the finest bows.', look: { img: 'art/logging/log2-yew.webp', bark: '#4a2f1c' } },
  log_cedar:  { name: 'Cedar log',  type: 'resource', value: 90, desc: 'Fragrant red cedar that never rots.', look: { img: 'art/logging/log2-cedar.webp', bark: '#9a5238' } },
  log_redwood: { name: 'Redwood log', type: 'resource', value: 130, desc: 'Deep red heartwood from a giant of the forest.', look: { img: 'art/logging/log2-redwood.webp', bark: '#7e3a24' } },

  /* Logging tools */
  axe_bronze: { name: 'Bronze axe',      type: 'tool', slot: 'mainHand', skill: 'logging', req: 1,  cost: 25,    mods: {},             stats: { atk: 2 },  look: { iconImg: 'art/icons/tool-axe-bronze.webp', layer: 'art/hero/log2-axe-bronze.webp', tool: 'axe', col: '#c8843e', edge: '#f0c08a' } },
  axe_iron:   { name: 'Iron axe',        noBuy: true, type: 'tool', slot: 'mainHand', skill: 'logging', req: 10,  cost: 60,   mods: { acc: .05 }, stats: { atk: 4 },  look: { iconImg: 'art/icons/tool-axe-iron.webp', layer: 'art/hero/log2-axe-iron.webp', tool: 'axe', col: '#7f8992', edge: '#d3d9de' } },
  axe_steel:  { name: 'Steel axe',       noBuy: true, type: 'tool', slot: 'mainHand', skill: 'logging', req: 20, cost: 300,  mods: { acc: .10 },  stats: { atk: 7 },  look: { iconImg: 'art/icons/tool-axe-steel.webp', layer: 'art/hero/log2-axe-steel.webp', tool: 'axe', col: '#aebbc4', edge: '#ffffff' } },
  axe_mith:   { name: 'Mithril axe',     noBuy: true, type: 'tool', slot: 'mainHand', skill: 'logging', req: 30, cost: 600,  mods: { acc: .15 }, stats: { atk: 9 },  look: { iconImg: 'art/icons/tool-axe-mith.webp', layer: 'art/hero/log2-axe-mith.webp', tool: 'axe', col: '#6f9bd6', edge: '#e4f0ff' } },   // 0.1.76
  axe_moon:   { name: 'Moonsilver axe',  noBuy: true, type: 'tool', slot: 'mainHand', skill: 'logging', req: 50, cost: 1200, mods: { acc: .20 }, stats: { atk: 11 }, look: { iconImg: 'art/icons/tool-axe-moon.webp', layer: 'art/hero/log2-axe-moon.webp', tool: 'axe', col: '#6fa9e6', edge: '#e2f1ff', glow: '#8cc4ff' } },
  axe_ember:  { name: 'Emberforged axe', noBuy: true, type: 'tool', slot: 'mainHand', skill: 'logging', req: 60, cost: 5000, mods: { acc: .25 }, stats: { atk: 16 }, look: { iconImg: 'art/icons/tool-axe-ember.webp', layer: 'art/hero/log2-axe-ember.webp', tool: 'axe', col: '#e0552b', edge: '#ffd27a', glow: '#ff8a3d' } },

  /* Logging outfit and belt */
  body_flannel: { name: 'Lumberjack flannel', type: 'armor', slot: 'body',  skill: 'logging', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { xp: .1 },     stats: { def: 2 }, look: { iconImg: 'art/icons/flannel.webp', layer: 'art/hero/log2-body-flannel.webp', shirt: 'plaid', pants: '#2f4a6b' } },
  hat_trapper:  { name: 'Trapper hat',        type: 'armor', slot: 'head',  skill: 'logging', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { acc: .1 },    stats: { def: 1 }, look: { iconImg: 'art/icons/trapper-hat.webp', layer: 'art/hero/log2-head-trapper.webp' } },   // 0.1.99a: back again
  belt_utility: { name: 'Utility belt',       type: 'armor', slot: 'waist', skill: 'logging', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { speed: .15 }, stats: { def: 1 }, look: { iconImg: 'art/icons/belt-utility.webp', layer: 'art/hero/log2-waist-belt.webp', belt: '#6b4423', buckle: '#d9a441' } },

  /* Monster drops */
  rat_tail:    { name: 'Rat tail',    type: 'resource', value: 3,  desc: 'A tail from a giant rat. Alchemy will use it.', look: { iconImg: 'art/icons/new-rat-tail.webp' } },
  bones:       { name: 'Bones', pl: 'Bones', type: 'resource', value: 3, desc: 'Sturdy bones from bigger creatures. Offer them in Faith, or sell them for a few coins.', look: { iconImg: 'art/icons/new-bones.webp' } },
  big_bones:   { name: 'Big bones', pl: 'Big bones', type: 'resource', value: 8, desc: 'Heavy bones from big beasts. Offer them in Faith.', look: { iconImg: 'art/icons/new-big-bones.webp' } },
  giant_bones: { name: 'Giant bones', pl: 'Giant bones', type: 'resource', value: 20, desc: 'Bones as long as your arm. Faith prizes them.', look: { iconImg: 'art/icons/new-giant-bones.webp' } },
  bone_shards: { name: 'Bone shards', pl: 'Bone shards', type: 'resource', value: 4, desc: 'Sharp splinters of bone. Fletching will turn them into arrowheads.', look: { iconImg: 'art/icons/new-bone-shards.webp' } },
  grave_dust:  { name: 'Grave dust', pl: 'Grave dust', type: 'resource', value: 10, desc: 'Cold dust from the restless dead. Offer it in Faith.', look: { iconImg: 'art/icons/new-grave-dust.webp' } },
  ectoplasm:   { name: 'Ectoplasm', pl: 'Ectoplasm', type: 'resource', value: 25, desc: 'Glowing residue left by spirits. Offer it in Faith.', look: { iconImg: 'art/icons/new-ectoplasm.webp' } },
  wolf_fang:   { name: 'Wolf fang', type: 'resource', value: 15, desc: 'A sharp fang. Alchemy will use it.', look: { iconImg: 'art/icons/new-wolf-fang.webp' } },
  bear_claw:   { name: 'Bear claw', type: 'resource', value: 25, desc: 'A long, curved claw. Alchemy will use it.', look: { iconImg: 'art/icons/new-bear-claw.webp' } },
  vampire_fang:{ name: 'Vampire fang', type: 'resource', value: 60, desc: 'Still faintly cold. Alchemy will use it.', look: { iconImg: 'art/icons/new-vampire-fang.webp' } },
  rotten_cloth:{ name: 'Torn cloth', pl: 'Torn cloth', type: 'resource', value: 6, desc: 'Ragged but still useful. Crafting will use it.', look: { iconImg: 'art/icons/new-torn-cloth.webp' } },   // called Rotten cloth before 0.1.99s
  /* The three pets don't drop for now (0.1.99r): they come back with Taming. Anyone who found one keeps it */
  wolf_pup:    { name: 'Wolf pup', type: 'resource', found: true, rarity: 'legendary', value: 2500, desc: 'A very rare find. Taming will raise it into a companion.', look: { iconImg: 'art/icons/wolf-pup.webp' } },
  bear_cub:    { name: 'Bear cub', type: 'resource', found: true, rarity: 'legendary', value: 2500, desc: 'A very rare find. Taming will raise it into a companion.', look: { iconImg: 'art/icons/bear-cub.webp' } },
  troll_whelp: { name: 'Troll whelp', type: 'resource', found: true, rarity: 'legendary', value: 2500, desc: 'A very rare find. Taming will raise it into a companion.', look: { iconImg: 'art/icons/troll-whelp.webp' } },
  ogre_club:   { name: "Ogre's club", type: 'resource', rarity: 'legendary', value: 2500, trophy: true, desc: 'A rare trophy (0.01% from Ogres). Far too heavy to swing.', look: { iconImg: 'art/icons/new-ogre-club.webp' } },
  giant_seed:  { name: "Giant's beanstalk seed", pl: "Giant's beanstalk seeds", type: 'resource', rarity: 'legendary', value: 2500, desc: 'A very rare find. One day it might grow in your Homestead.', look: { iconImg: 'art/icons/new-giant-seed.webp' } },
  old_skull:   { name: 'Old skull', type: 'resource', rarity: 'legendary', value: 2500, trophy: true, desc: 'A rare trophy (0.01% from Skeletons). It grins at you.', look: { iconImg: 'art/icons/new-old-skull.webp' } },
  zombie_hand: { name: 'Zombie hand', type: 'resource', found: true, rarity: 'legendary', value: 2500, desc: 'A very rare trophy. It still twitches.', look: { iconImg: 'art/icons/new-zombie-hand.webp' } },
  vampire_cape:{ name: "Vampire's cape", type: 'resource', found: true, rarity: 'legendary', value: 2500, desc: 'A very rare trophy. Spirit gear, coming later.', look: { iconImg: 'art/icons/new-vampire-cape.webp' } },
  phantom_wisp:{ name: 'Phantom wisp', type: 'resource', found: true, rarity: 'legendary', value: 2500, desc: 'A very rare find. Spirit will make use of it.', look: { iconImg: 'art/icons/new-phantom-wisp.webp' } },
  wraith_cloak:{ name: 'Wraith cloak', type: 'resource', found: true, rarity: 'legendary', value: 2500, desc: 'A very rare trophy. Spirit gear, coming later.', look: { iconImg: 'art/icons/new-wraith-cloak.webp' } },
  small_bones: { name: 'Small bones', pl: 'Small bones', type: 'resource', value: 1,  desc: 'Left behind by small creatures. Offer them in Faith, or sell them for a coin each.', look: { iconImg: 'art/icons/new-small-bones.webp' } },
  slime_gel:   { name: 'Slime juice', pl: 'Slime juice', type: 'resource', value: 8,  desc: 'Sticky, glowing slime juice. Alchemy will use it.', look: { icon: 'gel', iconImg: 'art/icons/slime-juice.webp' } },
  raw_chicken:    { name: 'Raw chicken', pl: 'Raw chicken',    type: 'resource', value: 3, desc: 'Cook it to make Cooked chicken.', look: { iconImg: 'art/icons/raw-chicken.webp', icon: 'rawchicken' } },
  raw_beef:       { name: 'Raw beef', pl: 'Raw beef',       type: 'resource', value: 5, desc: 'Cook it to make Cooked beef (Cooking Lv 5), or make Sinew from it in Fletching.', look: { iconImg: 'art/icons/raw-beef.webp', icon: 'rawbeef' } },
  cooked_chicken: { name: 'Cooked chicken', pl: 'Cooked chicken', short: 'Chicken', type: 'resource', value: 8,  heal: 10, desc: 'Heals 10 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-chicken.webp', icon: 'cookedchicken' } },
  cooked_beef:    { name: 'Cooked beef', pl: 'Cooked beef', short: 'Beef',    type: 'resource', value: 12, heal: 15, desc: 'Heals 15 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-beef.webp', icon: 'cookedbeef' } },
  burnt_chicken:  { name: 'Burnt chicken', pl: 'Burnt chicken',  type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-chicken.webp', icon: 'burntchicken' } },
  raw_wolf:       { name: 'Raw wolf meat', pl: 'Raw wolf meat', type: 'resource', value: 8, desc: 'Lean and gamey. Cook it to make Cooked wolf meat (Cooking Lv 15), or make Sinew from it in Fletching.', look: { iconImg: 'art/icons/raw-wolf.webp', icon: 'rawbeef' } },
  cooked_wolf:    { name: 'Cooked wolf meat', pl: 'Cooked wolf meat', short: 'Wolf', type: 'resource', value: 16, heal: 30, desc: 'Heals 30 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-wolf.webp', icon: 'cookedbeef' } },
  burnt_wolf:     { name: 'Burnt wolf meat', pl: 'Burnt wolf meat', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-wolf.webp', icon: 'burntbeef' } },
  raw_bear:       { name: 'Raw bear meat', pl: 'Raw bear meat', type: 'resource', value: 12, desc: 'A thick, hearty cut. Cook it to make Cooked bear meat (Cooking Lv 22), or make 2 Sinew from it in Fletching.', look: { iconImg: 'art/icons/raw-bear.webp', icon: 'rawbeef' } },
  cooked_bear:    { name: 'Cooked bear meat', pl: 'Cooked bear meat', short: 'Bear', type: 'resource', value: 22, heal: 42, desc: 'Heals 42 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-bear.webp', icon: 'cookedbeef' } },
  burnt_bear:     { name: 'Burnt bear meat', pl: 'Burnt bear meat', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-bear.webp', icon: 'burntbeef' } },
  burnt_beef:     { name: 'Burnt beef', pl: 'Burnt beef',     type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-beef.webp', icon: 'burntbeef' } },
  /* 0.1.104a: food heals about 8-15% of your health at the level you can cook it (health grows 10 a level), so an hour of fighting
     something near your level takes about an hour of fishing and cooking */
  /* Fish (Fishing): each kind needs its own tool. Raw ones cook into food that heals; bigger fish heal more */
  raw_crawfish: { name: 'Raw crawfish', pl: 'Raw crawfish', type: 'resource', value: 2, desc: 'Caught with a fishing net. Cook it (Cooking level 1) to make Cooked crawfish.', look: { iconImg: 'art/icons/raw-crawfish.webp?v=2' } },
  cooked_crawfish: { name: 'Cooked crawfish', pl: 'Cooked crawfish', short: 'Crawfish', type: 'resource', value: 8, heal: 8, desc: 'Heals 8 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-crawfish.webp?v=2' } },
  burnt_crawfish: { name: 'Burnt crawfish', pl: 'Burnt crawfish', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-crawfish.webp?v=2' } },
  raw_shrimp: { name: 'Raw shrimp', pl: 'Raw shrimp', type: 'resource', value: 5, desc: 'Caught with a fishing net. Cook it (Cooking level 5) to make Cooked shrimp.', look: { iconImg: 'art/icons/raw-shrimp.webp?v=2' } },
  cooked_shrimp: { name: 'Cooked shrimp', pl: 'Cooked shrimp', short: 'Shrimp', type: 'resource', value: 12, heal: 12, desc: 'Heals 12 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-shrimp.webp?v=2' } },
  burnt_shrimp: { name: 'Burnt shrimp', pl: 'Burnt shrimp', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-shrimp.webp?v=2' } },
  raw_herring: { name: 'Raw herring', pl: 'Raw herring', type: 'resource', value: 8, desc: 'Caught with a fishing net. Cook it (Cooking level 10) to make Cooked herring.', look: { iconImg: 'art/icons/raw-herring.webp?v=2' } },
  cooked_herring: { name: 'Cooked herring', pl: 'Cooked herring', short: 'Herring', type: 'resource', value: 18, heal: 20, desc: 'Heals 20 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-herring.webp?v=2' } },
  burnt_herring: { name: 'Burnt herring', pl: 'Burnt herring', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-herring.webp?v=2' } },
  raw_trout: { name: 'Raw trout', pl: 'Raw trout', type: 'resource', value: 12, desc: 'Caught with a fishing pole. Cook it (Cooking level 15) to make Cooked trout.', look: { iconImg: 'art/icons/raw-trout.webp?v=2' } },
  cooked_trout: { name: 'Cooked trout', pl: 'Cooked trout', short: 'Trout', type: 'resource', value: 25, heal: 28, desc: 'Heals 28 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-trout.webp?v=2' } },
  burnt_trout: { name: 'Burnt trout', pl: 'Burnt trout', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-trout.webp?v=2' } },
  raw_pike: { name: 'Raw pike', pl: 'Raw pike', type: 'resource', value: 18, desc: 'Caught with a fishing pole. Cook it (Cooking level 20) to make Cooked pike.', look: { iconImg: 'art/icons/raw-pike.webp?v=2' } },
  cooked_pike: { name: 'Cooked pike', pl: 'Cooked pike', short: 'Pike', type: 'resource', value: 35, heal: 36, desc: 'Heals 36 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-pike.webp?v=2' } },
  burnt_pike: { name: 'Burnt pike', pl: 'Burnt pike', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-pike.webp?v=2' } },
  raw_salmon: { name: 'Raw salmon', pl: 'Raw salmon', type: 'resource', value: 25, desc: 'Caught with a reinforced fishing pole. Cook it (Cooking level 25) to make Cooked salmon.', look: { iconImg: 'art/icons/raw-salmon.webp?v=2' } },
  cooked_salmon: { name: 'Cooked salmon', pl: 'Cooked salmon', short: 'Salmon', type: 'resource', value: 50, heal: 45, desc: 'Heals 45 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-salmon.webp?v=2' } },
  burnt_salmon: { name: 'Burnt salmon', pl: 'Burnt salmon', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-salmon.webp?v=2' } },
  raw_bass: { name: 'Raw bass', pl: 'Raw bass', type: 'resource', value: 32, desc: 'Caught with a reinforced fishing pole. Cook it (Cooking level 30) to make Cooked bass.', look: { iconImg: 'art/icons/raw-bass.webp?v=2' } },
  cooked_bass: { name: 'Cooked bass', pl: 'Cooked bass', short: 'Bass', type: 'resource', value: 65, heal: 55, desc: 'Heals 55 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-bass.webp?v=2' } },
  burnt_bass: { name: 'Burnt bass', pl: 'Burnt bass', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-bass.webp?v=2' } },
  raw_ray: { name: 'Raw ray', pl: 'Raw ray', type: 'resource', value: 45, desc: 'Caught with a reinforced fishing pole. Cook it (Cooking level 40) to make Cooked ray.', look: { iconImg: 'art/icons/raw-ray.webp?v=2' } },
  cooked_ray: { name: 'Cooked ray', pl: 'Cooked ray', short: 'Ray', type: 'resource', value: 90, heal: 75, desc: 'Heals 75 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-ray.webp?v=2' } },
  burnt_ray: { name: 'Burnt ray', pl: 'Burnt ray', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-ray.webp?v=2' } },
  raw_tuna: { name: 'Raw tuna', pl: 'Raw tuna', type: 'resource', value: 65, desc: 'Caught with a harpoon. Cook it (Cooking level 50) to make Cooked tuna.', look: { iconImg: 'art/icons/raw-tuna2.webp' } },
  cooked_tuna: { name: 'Cooked tuna', pl: 'Cooked tuna', short: 'Tuna', type: 'resource', value: 130, heal: 100, desc: 'Heals 100 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-tuna2.webp' } },
  burnt_tuna: { name: 'Burnt tuna', pl: 'Burnt tuna', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-tuna2.webp' } },
  raw_swordfish: { name: 'Raw swordfish', pl: 'Raw swordfish', type: 'resource', value: 90, desc: 'Caught with a harpoon. Cook it (Cooking level 60) to make Cooked swordfish.', look: { iconImg: 'art/icons/raw-swordfish2.webp' } },
  cooked_swordfish: { name: 'Cooked swordfish', pl: 'Cooked swordfish', short: 'Swordfish', type: 'resource', value: 180, heal: 130, desc: 'Heals 130 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-swordfish2.webp' } },
  burnt_swordfish: { name: 'Burnt swordfish', pl: 'Burnt swordfish', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-swordfish2.webp' } },
  raw_marlin: { name: 'Raw marlin', pl: 'Raw marlin', type: 'resource', value: 125, desc: 'Caught with a reinforced harpoon. Cook it (Cooking level 70) to make Cooked marlin.', look: { iconImg: 'art/icons/raw-marlin2.webp' } },
  cooked_marlin: { name: 'Cooked marlin', pl: 'Cooked marlin', short: 'Marlin', type: 'resource', value: 250, heal: 160, desc: 'Heals 160 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-marlin2.webp' } },
  burnt_marlin: { name: 'Burnt marlin', pl: 'Burnt marlin', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-marlin2.webp' } },
  raw_shark: { name: 'Raw shark', pl: 'Raw shark', type: 'resource', value: 175, desc: 'Caught with a reinforced harpoon. Cook it (Cooking level 80) to make Cooked shark.', look: { iconImg: 'art/icons/raw-shark2.webp' } },
  cooked_shark: { name: 'Cooked shark', pl: 'Cooked shark', short: 'Shark', type: 'resource', value: 350, heal: 200, desc: 'Heals 200 health. Eaten automatically in fights (tap Food on the battlefield to choose).', look: { iconImg: 'art/icons/cooked-shark2.webp' } },
  burnt_shark: { name: 'Burnt shark', pl: 'Burnt shark', type: 'resource', value: 1, desc: 'Charred beyond saving. Worth a coin.', look: { iconImg: 'art/icons/burnt-shark2.webp' } },
  worm_bait:   { name: 'Worm bait', pl: 'Worm bait', type: 'resource', value: 1,  shop: 2, desc: 'A handful of fresh, wriggly worms. A Fishing pole needs one per cast to catch herring and trout.', look: { iconImg: 'art/icons/worm-bait.webp', icon: 'worm' } },
  fish_bait:   { name: 'Fish bait', pl: 'Fish bait', type: 'resource', value: 2,  shop: 4, desc: 'Smelly bait that big fish can\'t resist. The Reinforced fishing pole needs one per cast for pike, salmon, bass and rays.', look: { iconImg: 'art/icons/fish-bait.webp', icon: 'fishbait' } },
  /* 0.1.62: whetstones keep a weapon sharp (see WHETSTONES in ui.js). Each one brings a weapon back to 100% */
  whet_coarse:  { name: 'Coarse whetstone', pl: 'Coarse whetstones', rarity: 'common', type: 'resource', value: 50, whet: { metals: ['bronze', 'iron'], req: 1 }, desc: 'A rough sharpening stone for Bronze and Iron weapons. Each one brings a weapon back to full sharpness.', look: { iconImg: 'art/icons/whet-coarse.webp', icon: 'ore' } },
  whet_slate:   { name: 'Slate whetstone', pl: 'Slate whetstones', rarity: 'uncommon', type: 'resource', value: 125, whet: { metals: ['iron', 'steel', 'mith'], req: 10 }, desc: 'A fine slate stone for Iron, Steel and Mithril weapons. Needs Strength level 10.', look: { iconImg: 'art/icons/whet-slate.webp', icon: 'ore' } },
  whet_diamond: { name: 'Diamond-dust whetstone', pl: 'Diamond-dust whetstones', rarity: 'rare', type: 'resource', value: 250, whet: { metals: ['steel', 'ebony', 'moon'], req: 20 }, desc: 'A stone dusted with crushed diamond, for Steel, Ebony and Moonsilver weapons. Needs Strength level 20.', look: { iconImg: 'art/icons/whet-diamond-dust.webp', icon: 'ore' } },
  whet_ember:   { name: 'Emberforge whetstone', pl: 'Emberforge whetstones', rarity: 'epic', type: 'resource', value: 375, whet: { metals: ['ember'], req: 60 }, desc: 'A stone still warm from the forge, for Emberforged weapons. Needs Strength level 60.', look: { iconImg: 'art/icons/whet-emberforge.webp', icon: 'ore' } },
  whet_star:    { name: 'Starforged whetstone', pl: 'Starforged whetstones', rarity: 'legendary', type: 'resource', value: 625, whet: { metals: ['star'], req: 70 }, desc: 'A stone that glitters like the night sky, for Starmetal weapons.', look: { iconImg: 'art/icons/whet-starforged.webp', icon: 'ore' } },
  feather:     { name: 'Feather',     type: 'resource', value: 2,  desc: 'A soft white feather. Fletching uses these to make arrows.', look: { iconImg: 'art/icons/feather.webp', icon: 'feather' } },
  cowhide:     { name: 'Cowhide', pl: 'Cowhides',     type: 'resource', value: 12, desc: 'A sturdy hide. Crafting will turn it into leather gear.', look: { iconImg: 'art/icons/new-cowhide.webp', icon: 'hide' } },
  wolf_pelt:   { name: 'Wolf hide',   type: 'resource', value: 15, desc: 'A thick, warm hide. Crafting will turn it into leather gear.', look: { iconImg: 'art/icons/new-wolf-hide.webp' } },
  bear_hide:   { name: 'Bear hide',   type: 'resource', value: 25, desc: 'A heavy, shaggy hide. Crafting will turn it into leather gear.', look: { iconImg: 'art/icons/new-bear-hide.webp' } },
  /* Ores (Mining) */
  ore_copper: { name: 'Copper ore',     type: 'resource', value: 3,  desc: 'Soft reddish ore. Smelt it with tin to make bronze.',           look: { iconImg: 'art/icons/ore2-copper.webp', ore: '#c8743e' } },
  ore_tin:    { name: 'Tin ore',        type: 'resource', value: 3,  desc: 'Pale grey ore. Smelt it with copper to make bronze.',           look: { iconImg: 'art/icons/ore2-tin.webp', ore: '#c9ced2' } },
  ore_iron:   { name: 'Iron ore',       type: 'resource', value: 8,  desc: 'Dark, heavy ore. Smelts into iron, or steel with coal.',        look: { iconImg: 'art/icons/ore2-iron.webp', ore: '#8a5a4a' } },
  coal:       { name: 'Coal', pl: 'Coal',           type: 'resource', value: 10, desc: 'Burns hot. Needed for steel and the rarer metals.',             look: { iconImg: 'art/icons/ore2-coal.webp', ore: '#2a2a2a' } },
  ore_silver: { name: 'Silver ore',     type: 'resource', value: 18, desc: 'Bright ore. Smelt it into bars for Jewelcrafting.',               look: { iconImg: 'art/icons/ore2-silver.webp', ore: '#e8eef2' } },
  ore_mith:   { name: 'Mithril ore',    type: 'resource', value: 20, desc: 'Cool blue ore, light as a feather. Smelts into mithril with coal.', look: { iconImg: 'art/icons/ore2-mith.webp', ore: '#7fa9e0' } },
  ore_moon:   { name: 'Moonsilver ore', type: 'resource', value: 35, desc: 'Glows faintly blue. Smelts into moonsilver with plenty of coal.', look: { iconImg: 'art/icons/ore2-moon.webp', ore: '#7fb8f0' } },
  ore_ember:  { name: 'Ember ore',      type: 'resource', value: 70, desc: 'Warm to the touch. The hottest forges can turn it into emberforged metal.', look: { iconImg: 'art/icons/ore2-ember.webp', ore: '#f06a2a' } },
  ore_gold:   { name: 'Gold ore',       type: 'resource', value: 25, desc: 'Soft, heavy and gleaming. Smelt it into bars for Jewelcrafting.', look: { iconImg: 'art/icons/ore2-gold.webp', ore: '#e8b428' } },
  ore_star:   { name: 'Starmetal ore',  type: 'resource', value: 120, desc: 'Fallen from the night sky, still faintly humming.', look: { iconImg: 'art/icons/ore2-star.webp', ore: '#7864e6' } },

  /* Bars (Smithing) */
  bar_bronze: { name: 'Bronze bar',     type: 'resource', value: 10,  desc: 'Forge it into bronze swords and tools.',     look: { iconImg: 'art/icons/item-bar-bronze.webp', bar: '#c8843e' } },
  bar_iron:   { name: 'Iron bar',       type: 'resource', value: 20,  desc: 'Forge it into iron axes, pickaxes, swords and armor.', look: { iconImg: 'art/icons/item-bar-iron.webp', bar: '#8c959e' } },
  bar_steel:  { name: 'Steel bar',      type: 'resource', value: 40,  desc: 'Strong, light metal for steel gear.',         look: { iconImg: 'art/icons/item-bar-steel.webp', bar: '#c4ced6' } },
  bar_mith:   { name: 'Mithril bar',    type: 'resource', value: 60,  desc: 'Light, tough metal for mithril gear.',        look: { iconImg: 'art/icons/item-bar-mith.webp', bar: '#7fa9e0' } },
  bar_silver: { name: 'Silver bar',     type: 'resource', value: 45,  desc: 'Jewelcrafting sets gems in it.',          look: { iconImg: 'art/icons/item-bar-silver.webp', bar: '#eef3f6' } },
  bar_moon:   { name: 'Moonsilver bar', type: 'resource', value: 100, desc: 'Forge it into moonsilver tools.',             look: { iconImg: 'art/icons/item-bar-moon.webp', bar: '#7fb8f0' } },
  bar_ember:  { name: 'Emberforged bar', type: 'resource', value: 200, desc: 'Hot-forged metal, second only to starmetal.',             look: { iconImg: 'art/icons/item-bar-ember.webp', bar: '#f06a2a' } },
  bar_gold:   { name: 'Gold bar',       type: 'resource', value: 60, desc: 'Jewelcrafting sets gems in it.', look: { iconImg: 'art/icons/item-bar-gold.webp', bar: '#e8b428' } },
  bar_star:   { name: 'Starmetal bar',  type: 'resource', value: 300, desc: 'A bar of starmetal, forged into the finest weapons and armor there are.', look: { iconImg: 'art/icons/item-bar-star.webp', bar: '#7864e6' } },

  /* Mining gear */
  pick_bronze: { name: 'Bronze pickaxe',      type: 'tool', slot: 'mainHand', skill: 'mining', req: 1,  cost: 25,    mods: {},             stats: { atk: 2 },  look: { iconImg: 'art/icons/tool-pick-bronze.webp', layer: 'art/hero/mine2-pick-bronze.webp', tool: 'pick', col: '#c8843e' } },
  pick_iron:   { name: 'Iron pickaxe',        noBuy: true, type: 'tool', slot: 'mainHand', skill: 'mining', req: 10,  cost: 60,   mods: { acc: .05 }, stats: { atk: 4 },  look: { iconImg: 'art/icons/tool-pick-iron.webp', layer: 'art/hero/mine2-pick-iron.webp', tool: 'pick', col: '#7f8992' } },
  pick_steel:  { name: 'Steel pickaxe',       noBuy: true, type: 'tool', slot: 'mainHand', skill: 'mining', req: 20, cost: 300,  mods: { acc: .10 },  stats: { atk: 7 },  look: { iconImg: 'art/icons/tool-pick-steel.webp', layer: 'art/hero/mine2-pick-steel.webp', tool: 'pick', col: '#aebbc4' } },
  pick_mith:   { name: 'Mithril pickaxe',     noBuy: true, type: 'tool', slot: 'mainHand', skill: 'mining', req: 30, cost: 600,  mods: { acc: .15 }, stats: { atk: 9 },  look: { iconImg: 'art/icons/tool-pick-mith.webp', layer: 'art/hero/mine2-pick-mith.webp', tool: 'pick', col: '#6f9bd6' } },   // 0.1.76
  pick_moon:   { name: 'Moonsilver pickaxe',  noBuy: true, type: 'tool', slot: 'mainHand', skill: 'mining', req: 50, cost: 1200, mods: { acc: .20 }, stats: { atk: 11 }, look: { iconImg: 'art/icons/tool-pick-moon.webp', layer: 'art/hero/mine2-pick-moon.webp', tool: 'pick', col: '#6fa9e6', glow: '#8cc4ff' } },
  pick_ember:  { name: 'Emberforged pickaxe', noBuy: true, type: 'tool', slot: 'mainHand', skill: 'mining', req: 60, cost: 5000, mods: { acc: .25 }, stats: { atk: 16 }, look: { iconImg: 'art/icons/tool-pick-ember.webp', layer: 'art/hero/mine2-pick-ember.webp', tool: 'pick', col: '#e0552b', glow: '#ff8a3d' } },
  mine_overalls: { name: "Miner's overalls", type: 'armor', slot: 'body', skill: 'mining', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { xp: .1 },         stats: { def: 1 }, look: { iconImg: 'art/icons/mining-overalls2.webp', layer: 'art/hero/mine2-body-overalls.webp', shirt: '#b8a07a', pants: '#3f4a5a', overalls: '#3f4a5a' } },
  mine_helmet:   { name: 'Mining helmet',    type: 'armor', slot: 'head', skill: 'mining', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { speed: .15 }, stats: { def: 2 }, look: { iconImg: 'art/icons/mining-helmet2.webp', layer: 'art/hero/mine2-head-helmet.webp', hat: 'minehelm' } },

  /* Smithing gear */
  hammer_bronze: { name: 'Bronze hammer',    type: 'tool', slot: 'mainHand', skill: 'smithing', req: 1,  cost: 25,   mods: {},             stats: { atk: 2 }, look: { iconImg: 'art/icons/hammer-bronze.webp', layer: 'art/hero/smith2-hammer.webp', tool: 'hammer', col: '#c8843e' } },
  hammer_ornate: { name: 'Ornate hammer',    type: 'tool', slot: 'mainHand', skill: 'smithing', req: 1,  cost: 0, from: 'Dropped by dragons (0.1%). Dragons are coming later', sell: 2500, rarity: 'legendary', mods: { acc: .25, save: .25 }, stats: { atk: 16 }, look: { iconImg: 'art/icons/new-hammer-ornate.webp', layer: 'art/hero/smith2-hammer-ornate.webp', tool: 'hammer', col: '#3a3a3e', glow: '#e0b040' } },
  smith_apron:   { name: 'Leather apron',    type: 'armor', slot: 'body', skill: 'smithing', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { xp: .1 },         stats: { def: 1 }, look: { iconImg: 'art/icons/forge-apron2.webp', layer: 'art/hero/smith2-body-apron.webp', shirt: '#c9b48a', pants: '#3b3226', apron: '#6b4a2e' } },
  smith_goggles: { name: 'Forge goggles',    type: 'armor', slot: 'head', skill: 'smithing', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { speed: .15 }, stats: { def: 1 }, look: { iconImg: 'art/icons/forge-goggles2.webp', layer: 'art/hero/smith2-head-goggles.webp', hat: 'goggles' } },
  smith_gloves:  { name: 'Forge gloves',     type: 'armor', slot: 'hands', skill: 'smithing', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { acc: .1 },     stats: { def: 1 }, look: { iconImg: 'art/icons/new-forge-gloves.webp', layer: 'art/hero/smith2-hands-gloves.webp' } },   // 0.1.99c
  troll_tusk:  { name: 'Troll tusk',  type: 'resource', value: 35, desc: 'A heavy, cracked tusk. Alchemy will use it.', look: { iconImg: 'art/icons/new-troll-tusk.webp' } },

  /* Cooking gear: rare drops only */
  chef_hat:   { name: "Chef's hat",   type: 'armor', slot: 'head', skill: 'cooking', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { xp: .10 }, look: { icon: 'chefhat', iconImg: 'art/icons/new-chef-hat.webp', layer: 'art/hero/cook-head-chefhat.webp?v=2' } },
  chef_apron: { name: "Chef's apron", type: 'armor', slot: 'body', skill: 'cooking', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { acc: .10 }, look: { iconImg: 'art/icons/chef-apron.webp', icon: 'apron', layer: 'art/hero/cook-body-chefapron.webp?v=2' } },
  /* 0.1.100: Pickpocketing gear: rare drops only. base: the character drawn already wearing it (the robe covers his own clothes) */
  pick_mask: { name: "Thief's mask", type: 'armor', slot: 'head', skill: 'pickpocketing', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { acc: .05 }, desc: 'Nobody remembers a face they never saw.', look: { iconImg: 'art/icons/pick-mask.webp', layer: 'art/hero/pick-head-mask.webp' } },
  pick_robe: { name: 'Black robe', type: 'armor', slot: 'body', skill: 'pickpocketing', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { xp: .10 }, desc: 'Dark, quiet and full of pockets.', look: { iconImg: 'art/icons/pick-robe.webp', base: 'art/hero/pick-robe-full.webp' } },
  /* outfits for the skills that had none. How they look on you is in js/acts.js. All are monster drops except the Fishing gloves: gloves for a
     gathering skill are bought in the Shop for Platinum only (plat) and double the drops, never the XP. Crafting skills' gloves are drops with
     a normal bonus (Crafting's own pair too, when it opens) */
  fish_hat: { name: "Fishing hat", type: 'armor', slot: 'head', skill: 'fishing', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { xp: .10 }, desc: 'The hooks in the brim are for show. Mostly.', look: { iconImg: 'art/icons/outfit-fish-hat.webp' } },
  wood_gloves: { name: 'Logging gloves', type: 'armor', slot: 'hands', skill: 'logging', req: 1, cost: 0, plat: 1000, noSell: true, later: 1, rarity: 'legendary', mods: { dbl: 1 }, desc: 'Thick leather. The splinters gave up.', look: { iconImg: 'art/icons/outfit-wood-gloves.webp' } },   // later: hidden from players until GEAR_LIVE
  mine_gloves: { name: 'Mining gloves', type: 'armor', slot: 'hands', skill: 'mining', req: 1, cost: 0, plat: 1000, noSell: true, later: 1, rarity: 'legendary', mods: { dbl: 1 }, desc: 'Padded knuckles. The rocks started it.', look: { iconImg: 'art/icons/outfit-mine-gloves.webp' } },
  cook_gloves: { name: 'Cooking gloves', type: 'armor', slot: 'hands', skill: 'cooking', req: 1, cost: 0, plat: 1000, noSell: true, later: 1, rarity: 'legendary', mods: { dbl: 1 }, desc: 'Hot pans are now just pans.', look: { iconImg: 'art/icons/outfit-cook-gloves.webp' } },
  pick_gloves: { name: "Thief's gloves", type: 'armor', slot: 'hands', skill: 'pickpocketing', req: 1, cost: 0, plat: 1000, noSell: true, later: 1, rarity: 'legendary', mods: { loot2: .10 }, desc: 'They know where everything is before you do.', look: { iconImg: 'art/icons/outfit-pick-gloves.webp' } },   // loot2: a chance that a try gives double what was stolen
  fish_vest: { name: 'Fishing vest', type: 'armor', slot: 'body', skill: 'fishing', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { acc: .10 }, desc: 'Lost at sea with its owner. The snacks in the pockets did not make it.', look: { iconImg: 'art/icons/outfit-fish-vest.webp' } },   // 0.1.119o: hidden from players until GEAR_LIVE
  fish_gloves: { name: "Fishing gloves", type: 'armor', slot: 'hands', skill: 'fishing', req: 1, cost: 0, plat: 1000, noSell: true, rarity: 'legendary', mods: { dbl: 1 }, desc: 'No fingertips, so you can feel every nibble.', look: { iconImg: 'art/icons/outfit-fish-gloves.webp' } },
  fletch_hat: { name: "Fletcher's hat", type: 'armor', slot: 'head', skill: 'fletching', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { xp: .10 }, desc: 'The feather is a sample of your work.', look: { iconImg: 'art/icons/outfit-fletch-hat.webp' } },
  fletch_gloves: { name: "Fletching gloves", type: 'armor', slot: 'hands', skill: 'fletching', req: 1, cost: 0, plat: 1000, noSell: true, rarity: 'legendary', mods: { ammo2: 1 }, desc: 'Padded palms. Your thumbs say thank you.', look: { iconImg: 'art/icons/outfit-fletch-gloves.webp' } },
  faith_robes: { name: "Faith robes", type: 'armor', slot: 'body', skill: 'faith', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { xp: .10 }, desc: 'They smell of candle smoke and old stone.', look: { iconImg: 'art/icons/outfit-faith-robes.webp' } },
  jewel_glass: { name: "Jeweler's loupe", type: 'armor', slot: 'head', skill: 'jewel', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { xp: .10 }, desc: 'Every flaw looks enormous. So does your nose.', look: { iconImg: 'art/icons/outfit-jewel-glass.webp' } },
  jewel_apron: { name: "Jeweler's apron", type: 'armor', slot: 'body', skill: 'jewel', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { save: .10 }, from: 'Dropped by Giants (0.1%)', desc: 'Wide enough to catch every chip that tries to escape.', look: { iconImg: 'art/icons/outfit-jewel-apron.webp' } },   // 0.1.119w: hidden from players until GEAR_LIVE
  jewel_gloves: { name: "Jeweler's gloves", type: 'armor', slot: 'hands', skill: 'jewel', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { speed: .15 }, desc: 'Thin enough to feel the edge of a gem.', look: { iconImg: 'art/icons/outfit-jewel-gloves.webp' } },
  /* Coins taken while Pickpocketing. They go straight to your coins, never into the Inventory (see addItem) */
  coin: { name: 'Coin', type: 'resource', value: 1, rarity: 'common', coin: true, noSell: true, offBag: true, desc: 'Goes straight into your purse.', look: { iconImg: 'art/icons/gold.webp' } },
  /* Fishing gear: not upgrades but different tools. Each fishing spot needs its own (the spot's tool) */
  fish_net:      { name: 'Fishing net',             type: 'tool', slot: 'mainHand', skill: 'fishing', req: 1,  cost: 25,     mods: {}, stats: { atk: 1 }, desc: 'For small catches: crawfish and shrimp.', look: { iconImg: 'art/icons/fish-net.webp?v=3', tool: 'net', col: '#c8a46a', full: 'art/hero/fish-net.webp', frameW: 600, cast: true, castSeq: { in: [1, 2, 3, 4], out: [3, 2, 1, 0] } } },
  fish_pole:     { name: 'Fishing pole',            type: 'tool', slot: 'mainHand', skill: 'fishing', req: 10, cost: 150,   mods: {}, stats: { atk: 2 }, desc: 'A standard pole for herring and trout. Uses worm bait.', look: { iconImg: 'art/icons/fish-pole.webp?v=3', tool: 'rod', col: '#c8843e', full: 'art/hero/fish-pole.webp?v=3', frameW: 600, cast: true } },
  fish_pole2:    { name: 'Reinforced fishing pole', type: 'tool', slot: 'mainHand', skill: 'fishing', req: 20, cost: 800,   mods: {}, stats: { atk: 3 }, desc: 'Strong enough for pike, salmon, bass and rays. Uses fish bait.', look: { iconImg: 'art/icons/fish-pole2.webp?v=3', tool: 'rod', col: '#8c959e', band: true, full: 'art/hero/fish-pole2.webp', frameW: 600, cast: true } },
  fish_harpoon:  { name: 'Harpoon',                 type: 'tool', slot: 'mainHand', skill: 'fishing', req: 50, cost: 3000,  mods: {}, stats: { atk: 6 }, desc: 'For big fish: tuna and swordfish.', look: { iconImg: 'art/icons/fish-harpoon.webp?v=3', tool: 'harpoon', col: '#8c959e' } },
  fish_harpoon2: { name: 'Reinforced harpoon',      type: 'tool', slot: 'mainHand', skill: 'fishing', req: 70, cost: 12000, mods: {}, stats: { atk: 9 }, desc: 'The only thing that will hold a marlin or a shark.', look: { iconImg: 'art/icons/fish-harpoon2.webp?v=3', tool: 'harpoon', col: '#c9d3dc', band: true } },
  /* Fletching gear */
  fletch_apron: { name: "Fletcher's apron", type: 'armor', slot: 'body', skill: 'fletching', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { speed: .10 }, desc: 'The pockets are full of feathers. They always are.', look: { iconImg: 'art/icons/outfit-fletch-apron.webp' } },   // 0.1.119v: hidden from players until GEAR_LIVE
  knife_bronze: { name: 'Fletching knife', type: 'tool', slot: 'mainHand', skill: 'fletching', req: 1, cost: 25, mods: {}, stats: { atk: 1 }, look: { iconImg: 'art/icons/knife-bronze.webp?v=2', tool: 'knife', col: '#d08a44' } },
  /* Fletched goods (Fletching). Arrows and bows are for Dexterity (ranged combat) when it arrives; for now they sell */
  knife_steel: { name: 'Steel fletching knife', soon: true, type: 'tool', slot: 'mainHand', skill: 'fletching', req: 20, cost: 100, noBuy: true, rarity: 'uncommon', mods: { speed: .10 }, stats: { atk: 2 }, desc: 'Keeps its edge through a whole forest.', look: { iconImg: 'art/icons/knife-steel.webp', tool: 'knife', col: '#c9d3dc' } },   // 0.1.119w: soon: hidden from players until GEAR_LIVE (gearLinks)
  knife_star:  { name: 'Starmetal fletching knife', soon: true, type: 'tool', slot: 'mainHand', skill: 'fletching', req: 60, cost: 5000, noBuy: true, rarity: 'legendary', mods: { speed: .20 }, stats: { atk: 3 }, desc: 'The shavings glitter on the way down.', look: { iconImg: 'art/icons/knife-star.webp', tool: 'knife', col: '#b9a6ff' } },
  cross_string:    { name: 'Crossbow string', type: 'resource', value: 12, desc: 'Braided twice as thick as a bow string. A crossbow would snap anything less.', look: { iconImg: 'art/icons/cross-string.webp' } },
  sinew:           { name: 'Sinew',      type: 'resource', value: 6,  desc: 'Tough, stringy cord taken from raw beef, wolf or bear meat. Fletching twists it into bow strings.', look: { iconImg: 'art/icons/sinew.webp' } },
  bow_string:      { name: 'Bow string', type: 'resource', value: 6,  desc: 'A strong twisted cord. Every bow needs one.', look: { iconImg: 'art/icons/bow-string.webp' } },
  fl_shafts:       { name: 'Arrow shafts', pl: 'Arrow shafts', type: 'resource', value: 0, noSell: true, desc: 'Whittled from logs. Add feathers to make headless arrows.', look: { iconImg: 'art/icons/fl-shafts.webp?v=2' } },
  fl_headless:     { name: 'Headless arrows', pl: 'Headless arrows', type: 'resource', value: 1, desc: 'Add a metal bar to tip them into proper arrows.', look: { iconImg: 'art/icons/fl-headless.webp?v=2' } },
  fl_arrow_bronze: { name: 'Bronze arrows', pl: 'Bronze arrows', type: 'resource', value: 2, desc: 'Ammunition for bows. Dexterity (ranged combat) will use these when it arrives.', look: { iconImg: 'art/icons/fl-arrow-bronze.webp?v=2' } },
  fl_arrow_iron:   { name: 'Iron arrows', pl: 'Iron arrows', type: 'resource', value: 4, desc: 'Sturdier arrows for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/fl-arrow-iron.webp?v=2' } },
  fl_arrow_steel:  { name: 'Steel arrows', pl: 'Steel arrows', type: 'resource', value: 7, desc: 'Sharp steel arrows for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/fl-arrow-steel.webp?v=2' } },
  fl_arrow_mith:   { name: 'Mithril arrows', pl: 'Mithril arrows', type: 'resource', value: 10, desc: 'Light mithril arrows that fly true, for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/fl-arrow-mith.webp' } },
  fl_arrow_moon:   { name: 'Moonsilver arrows', pl: 'Moonsilver arrows', type: 'resource', value: 14, desc: 'Arrows tipped with glowing moonsilver, for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/fl-arrow-moon.webp' } },
  fl_arrow_ember:  { name: 'Emberforged arrows', pl: 'Emberforged arrows', type: 'resource', value: 28, desc: 'Arrows with smouldering emberforged tips, for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/fl-arrow-ember.webp' } },
  fl_arrow_star:   { name: 'Starmetal arrows', pl: 'Starmetal arrows', type: 'resource', value: 40, desc: 'The finest arrows there are, tipped with starmetal, for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/fl-arrow-star.webp' } },
  fl_shortbow:     { name: 'Shortbow',        type: 'resource', value: 10,  desc: 'A simple bow. Dexterity (ranged combat) will put it to use when it arrives.', look: { iconImg: 'art/icons/bow-shortbow.webp' } },
  fl_oak_bow:      { name: 'Oak shortbow',    type: 'resource', value: 40,  desc: 'A sturdy oak bow for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/bow-oak-shortbow.webp' } },
  fl_willow_bow:   { name: 'Willow longbow',  type: 'resource', value: 90,  desc: 'A springy willow longbow for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/bow-willow-longbow.webp' } },
  fl_maple_bow:    { name: 'Maple longbow',   type: 'resource', value: 180, desc: 'A fine maple longbow for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/bow-maple-longbow.webp' } },
  fl_yew_bow:      { name: 'Yew longbow',     type: 'resource', value: 320, desc: 'The finest bow there is. Dexterity (ranged combat) will put it to use when it arrives.', look: { iconImg: 'art/icons/bow-yew-longbow.webp' } },
  fl_longbow:      { name: 'Longbow',         type: 'resource', value: 15,  desc: 'A tall, plain longbow. Dexterity (ranged combat) will put it to use when it arrives.', look: { iconImg: 'art/icons/bow-longbow.webp' } },
  fl_oak_longbow:  { name: 'Oak longbow',     type: 'resource', value: 55,  desc: 'A long oak bow with a strong pull, for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/bow-oak-longbow.webp' } },
  fl_willow_short: { name: 'Willow shortbow', type: 'resource', value: 70,  desc: 'A quick, light willow bow for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/bow-willow-shortbow.webp' } },
  fl_maple_short:  { name: 'Maple shortbow',  type: 'resource', value: 150, desc: 'A handsome maple shortbow for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/bow-maple-shortbow.webp' } },
  fl_spruce_short: { name: 'Spruce shortbow', type: 'resource', value: 200, desc: 'A light, springy spruce shortbow for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/bow-spruce-shortbow.webp' } },
  fl_spruce_bow:   { name: 'Spruce longbow',  type: 'resource', value: 240, desc: 'A tall spruce longbow for Dexterity (ranged combat), coming later.', look: { iconImg: 'art/icons/bow-spruce-longbow.webp' } },
  fl_yew_short:    { name: 'Yew shortbow',    type: 'resource', value: 270, desc: 'A swift yew shortbow. Dexterity (ranged combat) will put it to use when it arrives.', look: { iconImg: 'art/icons/bow-yew-shortbow.webp' } },
  /* Strength gear: atk adds damage per hit */
  sword_training: { name: 'Training sword', type: 'weapon', slot: 'mainHand', skill: 'strength', spd: 1, req: 1,  cost: 25,    mods: {}, stats: { atk: 2 },  look: { layer: 'art/hero/fight/sword-training2.webp', iconImg: 'art/icons/wep-training-sword.webp', tool: 'sword', col: '#c9b48a' } },
  sword_bronze:   { name: 'Bronze sword',   type: 'weapon', slot: 'mainHand', skill: 'strength', spd: 1, req: 5,  cost: 80,   mods: {}, stats: { atk: 5 },  look: { layer: 'art/hero/str-sword-bronze.webp', iconImg: 'art/icons/sword-bronze.webp', tool: 'sword', col: '#d09050' } },
  sword_iron:     { name: 'Iron sword',     type: 'weapon', slot: 'mainHand', skill: 'strength', spd: 1, req: 12, cost: 400,  mods: {}, stats: { atk: 9 },  look: { layer: 'art/hero/str-sword-iron.webp', iconImg: 'art/icons/sword-iron.webp', tool: 'sword', col: '#a7b0b8' } },
  sword_steel:    { name: 'Steel sword',    type: 'weapon', slot: 'mainHand', skill: 'strength', spd: 1, req: 20, cost: 1500, mods: {}, stats: { atk: 14 }, look: { layer: 'art/hero/str-sword-steel.webp', iconImg: 'art/icons/sword-steel.webp', tool: 'sword', col: '#e4ebf0' } },
  sword_moon:     { name: 'Moonsilver sword', type: 'weapon', slot: 'mainHand', skill: 'strength', spd: 1, req: 36, cost: 10000, mods: {}, stats: { atk: 25 }, look: { layer: 'art/hero/str-sword-moon.webp', iconImg: 'art/icons/sword-moon.webp', tool: 'sword', col: '#9fc8f5' } },
  sword_ember:    { name: 'Emberforged sword', type: 'weapon', slot: 'mainHand', skill: 'strength', spd: 1, req: 45, cost: 25000, mods: {}, stats: { atk: 32 }, look: { layer: 'art/hero/str-sword-ember.webp', iconImg: 'art/icons/sword-ember.webp', tool: 'sword', col: '#f07a3a' } },
  /* Shields (off hand) */
  shield_training: { name: 'Training shield', type: 'armor', slot: 'offHand', skill: 'strength', req: 1, cost: 25, mods: {}, stats: { def: 1 }, look: { iconImg: 'art/icons/wep-training-shield.webp', layer: 'art/hero/fight/shield-front-training2.webp', shield: '#9a6a3a' } },
  shield_bronze: { name: 'Bronze shield', type: 'armor', slot: 'offHand', skill: 'strength', req: 5, cost: 60, mods: {}, stats: { def: 2 }, look: { iconImg: 'art/icons/shield-bronze.webp', layer: 'art/hero/str-shield-bronze.webp', shield: '#d09050' } },
  shield_iron: { name: 'Iron shield', type: 'armor', slot: 'offHand', skill: 'strength', req: 12, cost: 300, mods: {}, stats: { def: 4 }, look: { iconImg: 'art/icons/shield-iron.webp', layer: 'art/hero/str-shield-iron.webp', shield: '#a7b0b8' } },
  shield_steel: { name: 'Steel shield', type: 'armor', slot: 'offHand', skill: 'strength', req: 20, cost: 1200, mods: {}, stats: { def: 6 }, look: { iconImg: 'art/icons/shield-steel.webp', layer: 'art/hero/str-shield-steel.webp', shield: '#e4ebf0' } },
  shield_moon: { name: 'Moonsilver shield', type: 'armor', slot: 'offHand', skill: 'strength', req: 36, cost: 8000, mods: {}, stats: { def: 12 }, look: { iconImg: 'art/icons/shield-moon.webp', layer: 'art/hero/str-shield-moon.webp', shield: '#9fc8f5' } },
  shield_ember: { name: 'Emberforged shield', type: 'armor', slot: 'offHand', skill: 'strength', req: 45, cost: 20000, mods: {}, stats: { def: 16 }, look: { iconImg: 'art/icons/shield-ember.webp', layer: 'art/hero/str-shield-ember.webp', shield: '#f07a3a' } },
  str_padded:     { name: 'Padded tunic',   type: 'armor',  slot: 'body', skill: 'strength', req: 1,  cost: 0,   mods: {},          stats: { def: 2 }, look: { shirt: '#8a6a4a', pants: '#4a3b2e' } },

  /* Dexterity gear */
  bow_training: { name: 'Training bow', type: 'weapon', slot: 'mainHand', skill: 'dexterity', req: 1,  cost: 0,    mods: {}, stats: { atk: 2 },  look: { tool: 'bow', col: '#b08a55' } },
  bow_oak:      { name: 'Oak bow',      type: 'weapon', slot: 'mainHand', skill: 'dexterity', req: 5,  cost: 80,   mods: {}, stats: { atk: 5 },  look: { tool: 'bow', col: '#7a5a33' } },
  bow_willow:   { name: 'Willow bow',   type: 'weapon', slot: 'mainHand', skill: 'dexterity', req: 12, cost: 400,  mods: {}, stats: { atk: 9 },  look: { tool: 'bow', col: '#a8a050' } },
  bow_maple:    { name: 'Maple bow',    type: 'weapon', slot: 'mainHand', skill: 'dexterity', req: 20, cost: 1500, mods: {}, stats: { atk: 14 }, look: { tool: 'bow', col: '#c9632a' } },
  dex_vest:     { name: 'Leather vest', type: 'armor',  slot: 'body', skill: 'dexterity', req: 1,  cost: 0,   mods: {},             stats: { def: 1 }, look: { shirt: '#7a5532', pants: '#4a3b2e' } },
  dex_scout:    { name: 'Scout coat',   type: 'armor',  slot: 'body', skill: 'dexterity', req: 10, cost: 500, mods: { speed: .1 },  stats: { def: 4 }, look: { shirt: '#4f6b3a', pants: '#3b3226', cloak: '#3a4f2a' } },
  dex_cap:      { name: 'Feathered cap', type: 'armor', slot: 'head', skill: 'dexterity', req: 8,  cost: 200, mods: { dbl: .05 },   stats: { def: 1 }, look: { hat: 'cap' } },

  /* Spirit gear */
  staff_apprentice: { name: 'Apprentice staff', type: 'weapon', slot: 'mainHand', skill: 'spirit', req: 1,  cost: 0,    mods: {}, stats: { atk: 2 },  look: { tool: 'staff', col: '#8cc4ff' } },
  staff_ember:      { name: 'Ember staff',      type: 'weapon', slot: 'mainHand', skill: 'spirit', req: 5,  cost: 80,   mods: {}, stats: { atk: 5 },  look: { tool: 'staff', col: '#ff8a3d' } },
  staff_frost:      { name: 'Frost staff',      type: 'weapon', slot: 'mainHand', skill: 'spirit', req: 12, cost: 400,  mods: {}, stats: { atk: 9 },  look: { tool: 'staff', col: '#9be3ff' } },
  staff_storm:      { name: 'Storm staff',      type: 'weapon', slot: 'mainHand', skill: 'spirit', req: 20, cost: 1500, mods: {}, stats: { atk: 14 }, look: { tool: 'staff', col: '#c9a6ff' } },
  spi_novice:       { name: 'Novice robe',      type: 'armor',  slot: 'body', skill: 'spirit', req: 1,  cost: 0,   mods: {},          stats: { def: 1 }, look: { shirt: '#3f5a9e', pants: '#2f3f6e', robe: true } },
  spi_mystic:       { name: 'Mystic robe',      type: 'armor',  slot: 'body', skill: 'spirit', req: 10, cost: 500, mods: { xp: .1 },  stats: { def: 3 }, look: { shirt: '#5a3f9e', pants: '#3f2f6e', robe: true } },
  spi_hat:          { name: 'Wizard hat',       type: 'armor',  slot: 'head', skill: 'spirit', req: 8,  cost: 200, mods: { xp: .05 }, stats: { def: 1 }, look: { hat: 'wizard' } },
};

/* ---------- Gems: a rare find while mining (see GEMS below). Jewelcrafting will use them; for now they sell well ---------- */
const GEM_LIST = [
  { id: 'gem_opal', rarity: 'uncommon',     name: 'Opal',     value: 30,  c: '#e6f0f2', c2: '#9fd0e8', low: 60, high: 25 },
  { id: 'gem_sapphire', rarity: 'rare', name: 'Sapphire', value: 75,  c: '#4a7fe8', c2: '#1d3f9a', low: 25, high: 25 },
  { id: 'gem_emerald', rarity: 'rare',  name: 'Emerald',  value: 150, c: '#3fcf7a', c2: '#14704a', low: 10, high: 22 },
  { id: 'gem_ruby', rarity: 'epic',     name: 'Ruby',     value: 300, c: '#ef4a5a', c2: '#8a1424', low: 4,  high: 18, big: true },
  { id: 'gem_diamond', rarity: 'legendary',  name: 'Diamond',  value: 750, c: '#f4fbff', c2: '#9ab8cf', low: 1,  high: 10, big: true },
];
/* 0.1.63: mining finds uncut gems; cut gems (gem_cut_*) will come from Jewelcrafting and can't be got yet */
GEM_LIST.forEach(g => {
  const k = g.id.slice(4), lc = g.name.toLowerCase();
  ITEMS[g.id] = { name: `Uncut ${lc}`, pl: g.id === 'gem_ruby' ? 'Uncut rubies' : `Uncut ${lc}s`, type: 'resource', value: g.value, rarity: g.rarity, desc: `A rough ${lc}, a rare find while mining. Cut it in Jewelcrafting, or sell it for ${g.value} coins.`, look: { gem: g.c, gem2: g.c2, iconImg: `art/icons/item-gem-${k}-uncut.webp` } };
  ITEMS['gem_cut_' + k] = { name: g.name, ...(g.id === 'gem_ruby' ? { pl: 'Rubies' } : {}), type: 'resource', value: g.value * 2, rarity: g.rarity, desc: `A cut and polished ${lc}. Cut from an uncut gem in Jewelcrafting, ready to set in a ring or amulet.`, look: { gem: g.c, gem2: g.c2, iconImg: `art/icons/item-gem-${k}.webp` } };
});
/* ---------- Strength gear forged in Smithing: 5 metals x 11 pieces ----------
   Weapons each play differently (see WEAPONS). Two-handed ones leave no hand for a shield.
   Bars per piece follow its size; stats and prices scale from the metal's sword and shield.
   All of it is drawn on the character while fighting. */
const FORGE_METALS = [
  { k: 'bronze', name: 'Bronze',      req: 1,  cost: 80,    atk: 5,  def: 2,  col: '#d09050', dk: '#7a4a22', lvl: 1,  base: .60, max: .90, sw: 5, xp: 12.5 },
  { k: 'iron',   name: 'Iron',        req: 10, cost: 400,   atk: 9,  def: 4,  col: '#a7b0b8', dk: '#5f6870', lvl: 10, base: .50, max: .80, sw: 5, xp: 27.5 },
  { k: 'steel',  name: 'Steel',       req: 20, cost: 1500,  atk: 14, def: 6,  col: '#e4ebf0', dk: '#8a96a0', lvl: 20, base: .45, max: .75, sw: 6, xp: 37 },
  { k: 'mith',   name: 'Mithril',     req: 30, cost: 4000,  atk: 17, def: 8,  col: '#8fb4e6', dk: '#2f4f80', lvl: 30, base: .40, max: .70, sw: 6, xp: 50 },   // 0.1.76
  { k: 'ebony',  name: 'Ebony',       req: 40, cost: 7000,  atk: 21, def: 10, col: '#5a5d66', dk: '#1d1e22', lvl: 40, drop: 'Found in the Ebony Castle' },   // 0.1.77: never forged
  { k: 'moon',   name: 'Moonsilver',  req: 50, cost: 10000, atk: 25, def: 12, col: '#9fc8f5', dk: '#4a76b0', lvl: 50, base: .30, max: .60, sw: 7, xp: 73, glow: '#8cc4ff' },
  { k: 'ember',  name: 'Emberforged', req: 60, cost: 25000, atk: 32, def: 16, col: '#f07a3a', dk: '#9a3412', lvl: 60, base: .20, max: .50, sw: 8, xp: 140, glow: '#ff8a3d' },
  { k: 'star',   name: 'Starmetal',   req: 70, cost: 60000, atk: 40, def: 20, col: '#b6a6ff', dk: '#4b3a9a', lvl: 70, base: .20, max: .50, sw: 8, xp: 270, glow: '#a48cff' },   // 0.1.75
];
/* off: Smithing levels above the metal's bar; k: share of the metal's sword price (and Attack, for weapons) */
const WEAPONS = [
  { p: 'dagger',  name: 'dagger',     bars: 1, off: 0, k: .5,  spd: .7,  atk: .48, acc: .2, crit: .2, solo: true, desc: 'Fast and accurate, and lands far more critical hits than any other weapon. Can\'t be used with a shield.' },
  { p: 'sword',   name: 'sword',      bars: 2, off: 4, k: 1,   spd: 1,   atk: 1,   desc: 'Balanced in speed and damage.' },
  { p: 'whammer', name: 'warhammer',  bars: 3, off: 6, k: 1.4, spd: 1.4, atk: 1.4, critDmg: .25, desc: 'Slow, heavy blows, and its critical hits land even harder.' },
  { p: 'gsword',  name: 'greatsword', bars: 4, off: 8, k: 1.8, spd: 1.3, atk: 1.9, two: true, desc: 'Two-handed: big hits, but no hand left for a shield.' },
  { p: 'baxe',    name: 'greataxe', bars: 4, off: 9, k: 2,   spd: 1.6, atk: 2.4, crit: .03, two: true, desc: 'Two-handed: the hardest hits of all and the slowest, with no hand left for a shield.' },
];
const ARMOR = [
  { p: 'helm',   name: 'helmet',    slot: 'head',    bars: 1, off: 1,  k: .5,  def: .6, desc: 'Protects your head.' },
  { p: 'gloves', name: 'gloves',    slot: 'hands',   bars: 1, off: 2,  k: .4,  def: .4, many: true, desc: 'Protects your hands.' },
  { p: 'boots',  name: 'boots',     slot: 'feet',    bars: 1, off: 3,  k: .4,  def: .4, many: true, desc: 'Protects your feet.' },
  { p: 'shield', name: 'shield',    slot: 'offHand', bars: 2, off: 5,  k: .75, def: 1,  desc: 'Blocks blows. Needs a free hand, so not with two-handed weapons.' },
  { p: 'legs',   name: 'platelegs', slot: 'legs',    bars: 3, off: 7,  k: 1,   def: 1, many: true, desc: 'Plate armor for your legs.' },
  { p: 'plate',  name: 'platebody', slot: 'body',    bars: 5, off: 10, k: 1.5, def: 1.6, desc: 'Heavy plate armor for your body: the best protection.' },
];
const OFF9 = o => Math.min(9, Math.round(o * .9));   // 11 pieces spread over the 10 levels from the bar up
const FORGED = [];   // [item id, piece, metal] in the order Smithing lists them
FORGE_METALS.forEach(m => {
  [...WEAPONS.map(w => ({ ...w, weapon: true })), ...ARMOR].sort((a, b) => a.off - b.off).forEach(pc => {
    const id = `${pc.p}_${m.k}`, name = `${m.name} ${pc.name}`, old = ITEMS[id];
    const look = { ...(old?.look || {}), col: m.col, dk: m.dk, glow: m.glow, gicon: pc.p };
    if (pc.weapon || pc.p === 'shield') look.layer = `art/hero/fight/${pc.p === 'shield' ? 'shield-front' : pc.p}-${m.k}.webp`;   // 0.1.73: every weapon and shield has its own art in the hand
    else look.part = m.k;   // 0.1.74: armor shows on the hero (see DOLL in draw.js)
    if (pc.weapon) look.tool = 'sword';
    look.iconImg = pc.weapon || pc.p === 'shield' ? `art/icons/wep-${m.k}-${pc.p}.webp` : `art/icons/armor-${m.k}-${pc.p}.webp`;   // painted icons (armor 0.1.55l, weapons and shields 0.1.55m)
    const st = pc.weapon ? { atk: Math.max(1, Math.round(m.atk * pc.atk)) } : { def: Math.max(1, Math.round(m.def * pc.def)) };
    if (pc.acc) st.acc = Math.round(pc.acc * (4 + m.req));   // 0.1.75: daggers add about 20% to the Accuracy you have when you can wear them
    if (pc.crit) st.crit = pc.crit; if (pc.critDmg) st.critDmg = pc.critDmg;
    ITEMS[id] = { ...(old || {}), name, ...(pc.many ? { pl: name } : {}), type: pc.weapon ? 'weapon' : 'armor', slot: pc.weapon ? 'mainHand' : pc.slot, skill: 'strength',
      ...(pc.weapon ? { spd: pc.spd, wkind: pc.p } : {}), ...(pc.two ? { twoHand: true } : {}), ...(pc.solo ? { noShield: true } : {}),
      noBuy: true,                                                  // 0.1.55q: weapons and armor are forged, never bought
      req: m.req, cost: Math.round(m.cost * pc.k / 5) * 5,
      mods: {}, stats: st, desc: pc.desc, look, ...(m.drop ? { from: m.drop, rarity: 'epic' } : {}) };
    if (!m.drop) FORGED.push([id, pc, m]);
  });
});

/* MINING rocks: like trees, each swing chips away until ore drops */
const ROCKS = [
  { id: 'copper', name: 'Copper rock',     lvl: 1,  base: .60, max: .90, swings: 3, xp: 10,  drop: 'ore_copper', look: { img: 'art/mining/rock2-copper.webp', bg: 'art/mining/bg2-mine.webp', rock: '#c8743e' } },
  { id: 'tin',    name: 'Tin rock',        lvl: 1,  base: .60, max: .90, swings: 3, xp: 10,  drop: 'ore_tin',    look: { img: 'art/mining/rock2-tin.webp', bg: 'art/mining/bg2-mine.webp', rock: '#c9ced2' } },
  { id: 'iron',   name: 'Iron rock',       lvl: 10, base: .50, max: .80, swings: 4, xp: 25,  drop: 'ore_iron',   look: { img: 'art/mining/rock2-iron.webp', bg: 'art/mining/bg2-mine.webp', rock: '#8a5a4a' } },
  { id: 'coal',   name: 'Coal seam',       lvl: 20, base: .45, max: .75, swings: 4, xp: 30,  drop: 'coal',       look: { img: 'art/mining/rock2-coal.webp', bg: 'art/mining/bg2-mine.webp', rock: '#1f1f1f' } },
  { id: 'mith',   name: 'Mithril rock',    lvl: 30, base: .40, max: .70, swings: 5, xp: 45,  drop: 'ore_mith',   look: { img: 'art/mining/rock2-mith.webp', bg: 'art/mining/bg2-mith.webp', rock: '#7fa9e0' } },
  { id: 'silver', soon: true, name: 'Silver rock',     lvl: 30, base: .40, max: .70, swings: 5, xp: 45,  drop: 'ore_silver', look: { img: 'art/mining/rock2-silver.webp', bg: 'art/mining/bg2-silver.webp', rock: '#e8eef2' } },
  { id: 'gold', soon: true, name: 'Gold rock', lvl: 40, base: .20, max: .50, swings: 8, xp: 60, drop: 'ore_gold',  look: { img: 'art/mining/rock2-gold.webp', bg: 'art/mining/bg2-gold.webp', rock: '#f2c23a', glow: true } },
  { id: 'moon',   name: 'Moonsilver vein', lvl: 50, base: .30, max: .60, swings: 6, xp: 80,  drop: 'ore_moon',   look: { img: 'art/mining/rock2-moon.webp', bg: 'art/mining/bg2-moon.webp', rock: '#7fb8f0', glow: true } },
  { id: 'ember',  name: 'Ember vein',      lvl: 60, base: .20, max: .50, swings: 8, xp: 150, drop: 'ore_ember',  look: { img: 'art/mining/rock2-ember.webp', bg: 'art/mining/bg2-ember.webp', rock: '#f06a2a', glow: true } },
  { id: 'star',   name: 'Starmetal vein',  lvl: 70, base: .20, max: .50, swings: 8, xp: 220, drop: 'ore_star',   look: { img: 'art/mining/rock2-star.webp', bg: 'art/mining/bg2-star.webp', rock: '#9b8cff', glow: true } },
];

/* SMITHING recipes. inputs are used up each time one is made; the character stops when they run out.
   group sorts the list on the Smithing screen. */
const anvil = c => ({ anvil: true, glow: c, img: 'art/smithing/anvil-bare.webp', bg: 'art/smithing/bg-forge.webp' });
const RECIPES = [
  { id: 'r_bronze', group: 'Bars', name: 'Bronze bar',      lvl: 1,  base: .60, max: .90, swings: 3, xp: 8,   drop: 'bar_bronze', inputs: { ore_copper: 1, ore_tin: 1 }, look: anvil('#ff9a4a') },
  { id: 'r_iron',   group: 'Bars', name: 'Iron bar',        lvl: 10, base: .50, max: .80, swings: 3, xp: 18,  drop: 'bar_iron',   inputs: { ore_iron: 1 },               look: anvil('#ff8a3d') },
  { id: 'r_steel',  group: 'Bars', name: 'Steel bar',       lvl: 20, base: .45, max: .75, swings: 4, xp: 30,  drop: 'bar_steel',  inputs: { ore_iron: 1, coal: 1 },      look: anvil('#ffb04a') },
  { id: 'r_mith',   group: 'Bars', name: 'Mithril bar',     lvl: 30, base: .40, max: .70, swings: 4, xp: 45,  drop: 'bar_mith',   inputs: { ore_mith: 1, coal: 2 },      look: anvil('#a8c8ff') },
  { id: 'r_silver', soon: true, group: 'Bars', name: 'Silver bar',      lvl: 30, base: .40, max: .70, swings: 4, xp: 35,  drop: 'bar_silver', inputs: { ore_silver: 1 },             look: anvil('#ffd27a') },
  { id: 'r_gold', soon: true,  group: 'Bars', name: 'Gold bar', lvl: 40, base: .20, max: .50, swings: 6, xp: 45, drop: 'bar_gold',  inputs: { ore_gold: 1 },     look: anvil('#ff6a2a') },
  { id: 'r_moon',   group: 'Bars', name: 'Moonsilver bar',  lvl: 50, base: .30, max: .60, swings: 5, xp: 60,  drop: 'bar_moon',   inputs: { ore_moon: 1, coal: 2 },      look: anvil('#9fd0ff') },
  { id: 'r_ember',  group: 'Bars', name: 'Emberforged bar', lvl: 60, base: .20, max: .50, swings: 6, xp: 110, drop: 'bar_ember',  inputs: { ore_ember: 1, coal: 3 },     look: anvil('#ff6a2a') },
  { id: 'r_star',   group: 'Bars', name: 'Starmetal bar',   lvl: 70, base: .20, max: .50, swings: 6, xp: 180, drop: 'bar_star',   inputs: { ore_star: 1, coal: 4 },      look: anvil('#b9a6ff') },
  { id: 'f_axe_bronze',   group: 'Tools',   name: 'Bronze axe',       lvl: 3,  base: .60, max: .90, swings: 5, xp: 25,  drop: 'axe_bronze',   inputs: { bar_bronze: 2 }, look: anvil('#ff9a4a') },
  { id: 'f_pick_bronze',  group: 'Tools',   name: 'Bronze pickaxe',   lvl: 3,  base: .60, max: .90, swings: 5, xp: 25,  drop: 'pick_bronze',  inputs: { bar_bronze: 2 }, look: anvil('#ff9a4a') },
  { id: 'f_axe_iron',     group: 'Tools',   name: 'Iron axe',         lvl: 13, base: .50, max: .80, swings: 5, xp: 50,  drop: 'axe_iron',     inputs: { bar_iron: 2 },   look: anvil('#ff8a3d') },
  { id: 'f_pick_iron',    group: 'Tools',   name: 'Iron pickaxe',     lvl: 13, base: .50, max: .80, swings: 5, xp: 50,  drop: 'pick_iron',    inputs: { bar_iron: 2 },   look: anvil('#ff8a3d') },
  { id: 'f_axe_steel',    group: 'Tools',   name: 'Steel axe',        lvl: 23, base: .45, max: .75, swings: 6, xp: 95,  drop: 'axe_steel',    inputs: { bar_steel: 2 },  look: anvil('#ffb04a') },
  { id: 'f_pick_steel',   group: 'Tools',   name: 'Steel pickaxe',    lvl: 23, base: .45, max: .75, swings: 6, xp: 95,  drop: 'pick_steel',   inputs: { bar_steel: 2 },  look: anvil('#ffb04a') },
  { id: 'f_axe_mith',     group: 'Tools',   name: 'Mithril axe',      lvl: 33, base: .40, max: .70, swings: 6, xp: 140, drop: 'axe_mith',     inputs: { bar_mith: 2 },   look: anvil('#a8c8ff') },
  { id: 'f_pick_mith',    group: 'Tools',   name: 'Mithril pickaxe',  lvl: 33, base: .40, max: .70, swings: 6, xp: 140, drop: 'pick_mith',    inputs: { bar_mith: 2 },   look: anvil('#a8c8ff') },
  { id: 'f_axe_moon',     group: 'Tools',   name: 'Moonsilver axe',   lvl: 53, base: .30, max: .60, swings: 7, xp: 200, drop: 'axe_moon',     inputs: { bar_moon: 2 },   look: anvil('#9fd0ff') },
  { id: 'f_pick_moon',    group: 'Tools',   name: 'Moonsilver pickaxe', lvl: 53, base: .30, max: .60, swings: 7, xp: 200, drop: 'pick_moon',  inputs: { bar_moon: 2 },   look: anvil('#9fd0ff') },
  { id: 'f_axe_ember',    group: 'Tools',   name: 'Emberforged axe',  lvl: 63, base: .20, max: .50, swings: 8, xp: 400, drop: 'axe_ember',    inputs: { bar_ember: 2 },  look: anvil('#ff6a2a') },
  { id: 'f_pick_ember',   group: 'Tools',   name: 'Emberforged pickaxe', lvl: 63, base: .20, max: .50, swings: 8, xp: 400, drop: 'pick_ember', inputs: { bar_ember: 2 }, look: anvil('#ff6a2a') },
];
/* Forging recipes for all the Strength gear above */
FORGED.forEach(([id, pc, m]) => RECIPES.push({ id: 'f_' + id, group: pc.weapon ? 'Weapons' : 'Armor', name: ITEMS[id].name, lvl: Math.max(1, m.lvl + OFF9(pc.off)), base: m.base, max: m.max,
  swings: m.sw + (pc.bars >= 4 ? 1 : 0), xp: Math.round(m.xp * pc.bars), drop: id, inputs: { [`bar_${m.k}`]: pc.bars }, look: anvil({ bronze: '#ff9a4a', iron: '#ff8a3d', steel: '#ffb04a', mith: '#a8c8ff', moon: '#9fd0ff', ember: '#ff6a2a', star: '#b9a6ff' }[m.k]) }));

/* MONSTERS: shared by all three combat styles.
   hp: health. evade: Evasion, set against your Accuracy. hit: damage per attack
   (before your Defense). spd: seconds between its attacks. See the combat section of state.js.
   drop: always dropped. extra: more drops, each with chance p.
   Painted monsters: look.attack and look.death are 5-frame sheets (512 x 512 frames, facing left);
   box is [x, y, size] of a frame in the scene, top is the head height for the health bar,
   hitFrame is the attack frame (counting from 0) where the hit lands (default 2).
   fit is [left, top, right] of the monster standing still inside its 512 frame (feet at 468): its shadow, health bar,
   the camera and its small picture use it (0.1.99v). Without it they go by the whole frame.
   A beaten monster comes back after RESPAWN seconds. */
const MONSTERS = [
  { id: 'slime',   stage: 'farm', name: 'Slime',     lvl: 1,  hp: 10,  xp: 12,  evade: 10, hit: 3,  spd: 3.0, drop: 'slime_gel', extra: [{ id: 'fish_hat', p: .001 }], look: { monster: 'slime', sheet: 'art/monsters/slime2.webp', box: [173, 57.3, 161], fit: [157, 322, 355], top: 158, hitFrame: 3 } },
  /* Dev testing only (shows while the Dev Menu is unlocked): a big gold slime with lots of health */
  { id: 'superslime', dev: true, stage: 'farm', name: 'Super Slime', lvl: 1, hp: 2500, xp: 12, evade: 10, hit: 3, spd: 3.0, drop: 'slime_gel', look: { monster: 'slime', sheet: 'art/monsters/slime2.webp', box: [156, 31.7, 189], fit: [157, 322, 355], top: 150, hitFrame: 3, tint: 'hue-rotate(-42deg) saturate(1.5) brightness(1.18)' } },
  { id: 'chicken', stage: 'farm', name: 'Chicken',   lvl: 3,  hp: 18,  xp: 20,  evade: 14, hit: 3,  spd: 2.6, drop: 'raw_chicken', extra: [{ id: 'fletch_hat', p: .001 }, { id: 'feather', p: 1, amt: [40, 25, 17, 11, 7] }, { id: 'small_bones', p: 1 }], look: { monster: 'chicken', sheet: 'art/monsters/chicken2.webp', box: [161, 62.8, 155], fit: [180, 283, 350], top: 148, hitFrame: 2 } },
  { id: 'rat',     stage: 'farm', name: 'Giant rat', lvl: 6,  hp: 28,  xp: 32,  evade: 18, hit: 4,  spd: 3.0, drop: 'small_bones', extra: [{ id: 'rat_tail', p: .5 }, { id: 'chef_apron', p: .001 }], look: { monster: 'rat', sheet: 'art/monsters/rat2.webp', box: [182, 53.7, 165], fit: [83, 313, 391], top: 154, hitFrame: 2 } },
  { id: 'cow',     stage: 'farm', name: 'Cow',       lvl: 9,  hp: 45,  xp: 48,  evade: 16, hit: 6,  spd: 3.6, drop: 'raw_beef', extra: [{ id: 'bones', p: 1 }, { id: 'cowhide', p: 1 }, { id: 'smith_apron', p: .001 }], look: { monster: 'cow', sheet: 'art/monsters/cow2.webp', box: [190, 45.5, 174], fit: [57, 206, 426], top: 116, hitFrame: 2 } },
  { id: 'goblin',  stage: 'farm', name: 'Goblin',    lvl: 12, hp: 70,  xp: 75,  evade: 28, hit: 5,  spd: 2.2, drop: 'bones', extra: [{ id: 'chef_hat', p: .001 }, { id: 'belt_utility', p: .001 }, { id: 'pick_mask', p: .001 }], look: { monster: 'goblin', sheet: 'art/monsters/goblin2.webp', box: [181, 47.3, 172], fit: [101, 188, 355], top: 110, hitFrame: 2 } },
  /* 0.1.78: ten monsters from 15 to 50 (numbers: safe to idle a few levels after reaching them, each worth at least the one before) */
  { id: 'wolf', stage: 'woods', name: 'Wolf', lvl: 15, hp: 90, xp: 100, evade: 38, hit: 6, spd: 1.6, drop: 'bones', extra: [{ id: 'raw_wolf', p: 1 }, { id: 'wolf_fang', p: .3 }, { id: 'wolf_pelt', p: .5 }, { id: 'hat_trapper', p: .001 }], look: { monster: 'wolf', sheet: 'art/monsters/wolf.webp', box: [176, 54, 165], top: 134, hitFrame: 3 } },
  { id: 'bear', stage: 'woods', name: 'Bear', lvl: 19, hp: 155, xp: 150, evade: 41, hit: 14, spd: 3.0, drop: 'big_bones', extra: [{ id: 'raw_bear', p: 1 }, { id: 'raw_salmon', p: .25 }, { id: 'bear_claw', p: .3 }, { id: 'bear_hide', p: .5 }, { id: 'body_flannel', p: .001 }], look: { monster: 'bear', sheet: 'art/monsters/bear.webp', box: [176, 35, 185], top: 101, hitFrame: 3 } },
  /* 0.2.00: slow, tough and easy to hit. It has only the new art, so both looks use it (STORY_MON in draw.js) */
  { id: 'treant', stage: 'woods', name: 'Treant', lvl: 21, hp: 215, xp: 185, evade: 30, hit: 17, spd: 3.8, drop: 'log_oak', extra: [{ id: 'log_willow', p: .5 }], look: { monster: 'treant', sheet: 'art/story/mon-treant.webp', box: [0, 0, 100], top: 60, hitFrame: 3 } },
  { id: 'ogre', stage: 'hills', name: 'Ogre', lvl: 23, hp: 250, xp: 215, evade: 43, hit: 19, spd: 3.2, drop: 'big_bones', extra: [{ id: 'coal', p: .5 }, { id: 'ore_iron', p: .5 }, { id: 'gem_sapphire', p: .02 }, { id: 'ogre_club', p: .0001 }, { id: 'mine_overalls', p: .001 }], look: { monster: 'ogre', sheet: 'art/monsters/ogre.webp', box: [188, 33, 188], top: 93, hitFrame: 4 } },
  { id: 'troll', stage: 'hills', name: 'Troll', lvl: 27, hp: 210, xp: 195, evade: 62, hit: 18, spd: 2.6, drop: 'big_bones', extra: [{ id: 'troll_tusk', p: .3 }, { id: 'ore_mith', p: .3 }, { id: 'gem_emerald', p: .02 }, { id: 'mine_helmet', p: .001 }], look: { monster: 'troll', sheet: 'art/monsters/troll.webp', box: [171, 31, 190], top: 85, hitFrame: 4 } },
  { id: 'giant', stage: 'hills', name: 'Giant', lvl: 30, hp: 400, xp: 320, evade: 54, hit: 30, spd: 3.6, drop: 'giant_bones', extra: [{ id: 'gem_ruby', p: .02 }, { id: 'giant_seed', p: .0001 }, { id: 'smith_gloves', p: .001 }], look: { monster: 'giant', sheet: 'art/monsters/giant.webp', box: [194, 43, 176], top: 83, hitFrame: 4 } },
  { id: 'skeleton', stage: 'marsh', name: 'Skeleton', lvl: 32, hp: 165, xp: 150, evade: 72, hit: 14, spd: 1.6, drop: 'bones', extra: [{ id: 'fl_arrow_iron', p: .5, amt: [10, 20, 30, 25, 15] }, { id: 'bone_shards', p: .5 }, { id: 'old_skull', p: .0001 }, { id: 'smith_goggles', p: .001 }], look: { monster: 'skeleton', sheet: 'art/monsters/skeleton.webp', box: [183, 54, 165], top: 105, hitFrame: 3 } },
  { id: 'zombie', stage: 'marsh', name: 'Zombie', lvl: 37, hp: 395, xp: 300, evade: 66, hit: 32, spd: 3.2, drop: 'grave_dust', extra: [{ id: 'jewel_gloves', p: .001 }, { id: 'bones', p: .5 }, { id: 'rotten_cloth', p: .4 }, { id: 'zombie_hand', p: .0001 }], look: { monster: 'zombie', sheet: 'art/monsters/zombie.webp', box: [172, 54, 165], top: 99, hitFrame: 3 } },
  { id: 'vampire', stage: 'marsh', name: 'Vampire', lvl: 41, hp: 250, xp: 220, evade: 99, hit: 22, spd: 1.8, drop: 'grave_dust', extra: [{ id: 'jewel_glass', p: .001 }, { id: 'vampire_fang', p: .3 }, { id: 'gem_ruby', p: .03 }, { id: 'pick_robe', p: .001 }, { id: 'vampire_cape', p: .0001 }], look: { monster: 'vampire', sheet: 'art/monsters/vampire.webp', box: [165, 54, 165], top: 90, hitFrame: 3 } },
  { id: 'phantom', stage: 'marsh', name: 'Phantom', lvl: 45, hp: 205, xp: 210, evade: 147, hit: 32, spd: 2.4, drop: 'ectoplasm', extra: [{ id: 'faith_robes', p: .001 }, { id: 'gem_opal', p: .05 }, { id: 'phantom_wisp', p: .0001 }], look: { monster: 'phantom', sheet: 'art/monsters/phantom.webp', box: [163, 49, 170], top: 92, hitFrame: 4 } },
  { id: 'wraith', stage: 'marsh', name: 'Wraith', lvl: 50, hp: 355, xp: 335, evade: 151, hit: 41, spd: 2.6, drop: 'ectoplasm', extra: [{ id: 'gem_diamond', p: .01 }, { id: 'wraith_cloak', p: .0001 }], look: { monster: 'wraith', sheet: 'art/monsters/wraith.webp', box: [179, 35, 185], top: 76, hitFrame: 3 } },
];
/* STAGES: places to fight, shown in a dropdown on the Combat screen. Monsters pick theirs with `stage`.
   bg is the painted battlefield for every monster there (a monster's own look.bg wins).
   soon: a placeholder with no monsters yet. */
const STAGES = [
  { id: 'farm',    name: 'Farm',             lv: '1-12',  bg: 'art/combat/bg-farm.webp',  song: { id: 'tinybattle', name: 'Tiny Battle', src: 'music/tiny-battle.mp3' } },
  { id: 'woods',   name: 'Whispering Woods', lv: '15-21', bg: 'art/combat/bg-woods.webp', song: { id: 'forest', name: 'Forest Realm', src: 'music/forest-realm.mp3' } },
  { id: 'hills',   name: 'Troll Hills',      lv: '23-30', bg: 'art/combat/bg-hills.webp', song: { id: 'trollhill', name: 'Troll Hillside', src: 'music/troll-hillside.mp3' } },
  { id: 'marsh',   name: 'Haunted Marsh',    lv: '32-50', bg: 'art/combat/bg-swamp.webp', song: { id: 'bog', name: 'Bog Whispers', src: 'music/bog-whispers.mp3' } },
  { id: 'caverns', name: 'Crystal Caverns',  lv: '50-65', soon: true },
  { id: 'peak',    name: "Dragon's Peak",    lv: '65-80', soon: true },
];
/* 0.1.99j: rare skilling gear is a 1 in 1,000 drop from one kind of monster each (before, 1 in 10,000 while training its skill).
   from marks it as a rare drop; the item's own page finds the monster by itself */
/* 0.1.118b: drop chances as a fraction: 1/500. 1/N when that's close enough, then the simplest fraction that is (3/5) */
const odds = p => {
  if (p >= 1) return 'Always'; const n = Math.round(1 / p); if (Math.abs(1 / n / p - 1) < .05) return `1/${n.toLocaleString('en-US')}`;
  for (let d = 2; d <= 100; d++) { const t = Math.round(p * d); if (t && Math.abs(t / d / p - 1) < .025) return `${t}/${d}`; }
  return `1/${n.toLocaleString('en-US')}`;
};
MONSTERS.forEach(m => (m.extra || []).forEach(e => { const it = ITEMS[e.id]; if (it?.slot && e.p < .01) it.from = `Dropped by ${m.name.replace(/f$/, 've')}s (${odds(e.p)})`; }));
MONSTERS.forEach(m => { const st = STAGES.find(s => s.id === m.stage); if (st?.bg && !m.look.bg) m.look.bg = st.bg; });


/* PICKPOCKETING (0.1.100): people and market stalls to steal from. One try is all its swings; getting caught just means nothing that time.
   range: [fewest, most] coins at level 1, growing 2% a level (see coinRange in state.js). pool: what a stall can give, one at a time, [item, weight].
   look.mark: a person, 5 frames (standing, then noticing you). look.stall: a market stall. soon: not out yet (note: what it waits for) */
const PICK_BG = 'art/pick/bg-market.webp';
const MARKS = [
  { id: 'pp_man', name: 'Townsman', doing: 'Pickpocketing the Townsman', steal: 'the Townsman', lvl: 1, base: .60, max: .90, swings: 3, xp: 10, drop: 'coin', range: [4, 12], look: { mark: 'art/pick/townsman.webp', bg: PICK_BG } },
  { id: 'pp_food', name: 'Food stall', doing: 'Stealing from the Food stall', steal: 'the Food stall', lvl: 5, base: .55, max: .85, swings: 4, xp: 20, drop: 'cooked_chicken', look: { stall: 'art/pick/stall-food.webp', bg: PICK_BG },
    pool: [['cooked_chicken', 24], ['cooked_crawfish', 20], ['cooked_beef', 18], ['cooked_shrimp', 16], ['cooked_herring', 12], ['cooked_trout', 6], ['cooked_pike', 3], ['cooked_salmon', 1]] },
  /* 0.1.103 (Fig's art): bars of every common metal; a few coins and now and then a gem; more coins than the Townsman and, rarely, jewelry. gives: what the card says you get */
  { id: 'pp_smith', name: "Smith's stall", doing: "Stealing from the Smith's stall", steal: "the Smith's stall", lvl: 10, base: .50, max: .80, swings: 5, xp: 30, drop: 'bar_bronze', gives: 'Metal bars', look: { stall: 'art/pick/stall-smith.webp', bg: PICK_BG },
    pool: [['bar_bronze', 40], ['bar_iron', 28], ['bar_steel', 16], ['bar_silver', 10], ['bar_gold', 6]] },
  { id: 'pp_gem', name: 'Gem stall', doing: 'Stealing from the Gem stall', steal: 'the Gem stall', lvl: 20, base: .45, max: .75, swings: 5, xp: 50, drop: 'coin', range: [8, 20], gives: 'uncut gems', look: { stall: 'art/pick/stall-gem.webp', bg: PICK_BG },
    extra: [{ id: 'gem_opal', p: 1 / 8 }, { id: 'gem_sapphire', p: 1 / 16 }, { id: 'gem_emerald', p: 1 / 32 }, { id: 'gem_ruby', p: 1 / 64 }, { id: 'gem_diamond', p: 1 / 128 }] },   // 0.1.103a: each half as likely as the one before; about 1 in 4 gives a gem
  { id: 'pp_leather', name: 'Hide stall', doing: 'Stealing from the Hide stall', steal: 'the Hide stall', soon: true, lvl: 30, base: .45, max: .75, swings: 7, xp: 70, drop: 'cowhide', gives: 'Hides', note: 'Steal hides and leather. Opens with Crafting', pool: [['cowhide', 50], ['wolf_pelt', 25], ['bear_hide', 15], ['rotten_cloth', 10]], look: { stall: 'art/pick/stall-leather.webp', bg: PICK_BG } },
  { id: 'pp_lady', name: 'Merchant', doing: 'Pickpocketing the Merchant', steal: 'the Merchant', lvl: 40, base: .40, max: .70, swings: 6, xp: 150, drop: 'coin', range: [32, 76], gives: 'rare jewelry', look: { mark: 'art/pick/merchant.webp', bg: PICK_BG },
    extra: [{ id: 'jw_ring_silver_opal', p: .012 }, { id: 'jw_amulet_silver_opal', p: .006 }, { id: 'jw_ring_silver_sapphire', p: .006 }, { id: 'jw_ring_gold_opal', p: .003 }, { id: 'jw_ring_gold_ruby', p: .001 }] },
  { id: 'pp_potion', name: 'Potion stall', soon: true, lvl: 50, note: 'Steal potions. Opens with Alchemy', look: { stall: 'art/pick/stall-potion.webp', bg: PICK_BG } },
  { id: 'pp_soon55', name: 'Coming soon', soon: true, lvl: 55, look: {} },
  { id: 'pp_soon60', name: 'Coming soon', soon: true, lvl: 60, look: {} },
  { id: 'pp_soon70', name: 'Coming soon', soon: true, lvl: 70, look: {} },
];

/* SKILLS, in the order shown on the Skills screen (pairs sit side by side).
   A skill with an `actions` list is playable; one without shows "Soon".
   Each action: lvl needed, swings per drop, xp per drop, item dropped, look. */
const SKILLS = [
  { id: 'logging', gear: 'list', iconImg: 'art/icons/skill-logging.webp', name: 'Logging', gearName: 'Logging', verb: 'Chopping', heroBase: 'art/hero/log2-base.webp', heroRect: [98, 62.8, 144.5], slots: ['mainHand', 'head', 'body', 'waist'], bareBody: true, scene: 'forest', fx: 'wood', d: 'Chop trees for logs, from Normal to Redwood', c: '#3f7a4a',
    actionsLabel: 'Trees', toolLabel: 'Axes',
    icon: '<g transform="rotate(35 16 16)"><rect x="14.5" y="3" width="3" height="27" rx="1.5" fill="#f3d9a8"/><path d="M17 3h4q7 0 7 6.5T21 16h-4z"/></g>',
    actions: [
      { id: 'normal', name: 'Normal tree', lvl: 1,  base: .60, max: .90, swings: 3, xp: 10,  drop: 'log_normal', look: { img: 'art/logging/tree2-normal.webp', dx: -5, bg: 'art/logging/bg2-normal.webp', bark: '#7a4f2c', leaf: ['#5aa64f', '#3d8040'], shape: 'round' } },
      { id: 'oak',    name: 'Oak tree',    lvl: 20,  base: .50, max: .80, swings: 4, xp: 25,  drop: 'log_oak',    look: { img: 'art/logging/tree2-oak.webp', bg: 'art/logging/bg2-oak.webp', bark: '#6b4423', leaf: ['#4a8a3f', '#2f6530'], shape: 'wide' } },
      { id: 'willow', name: 'Willow tree', lvl: 30, base: .40, max: .70, swings: 5, xp: 45,  drop: 'log_willow', look: { img: 'art/logging/tree2-willow.webp', dx: -5, bg: 'art/logging/bg2-willow.webp', bark: '#8a6a3f', leaf: ['#9cc760', '#6fa04a'], shape: 'willow' } },
      { id: 'maple',  name: 'Maple tree',  lvl: 40, base: .30, max: .60, swings: 6, xp: 80,  drop: 'log_maple',  look: { img: 'art/logging/tree2-maple.webp', dx: -3, bg: 'art/logging/bg2-maple.webp', bark: '#5e3b22', leaf: ['#f08a35', '#c9471f'], shape: 'round' } },
      { id: 'spruce', name: 'Spruce tree', lvl: 50, base: .25, max: .55, swings: 7, xp: 110, drop: 'log_spruce', look: { img: 'art/logging/tree2-spruce.webp', dx: -7, bg: 'art/logging/bg2-spruce.webp', bark: '#6a5a4c', leaf: ['#3f6a55', '#2a4a3e'], shape: 'cone', tall: 1 } },
      { id: 'yew',    name: 'Yew tree',    lvl: 60, base: .20, max: .50, swings: 8, xp: 150, drop: 'log_yew',    look: { img: 'art/logging/tree2-yew.webp', bg: 'art/logging/bg2-yew.webp', bark: '#4a2f1c', leaf: ['#2f7a6a', '#1e5248'], shape: 'cone' } },
      { id: 'cedar', name: 'Cedar tree', lvl: 70, base: .20, max: .50, swings: 8, xp: 220, drop: 'log_cedar', look: { img: 'art/logging/tree2-cedar.webp', dx: -4, bg: 'art/logging/bg2-cedar.webp', bark: '#9a5238', leaf: ['#6a8a4a', '#48663a'], shape: 'cone', tall: 1 } },
      { id: 'redwood', name: 'Redwood tree', lvl: 80, base: .15, max: .45, swings: 9, xp: 280, drop: 'log_redwood', look: { img: 'art/logging/tree2-redwood.webp', bg: 'art/logging/bg2-redwood.webp', bark: '#7e3a24', leaf: ['#5a6a30', '#3e4c22'], shape: 'cone', tall: 1 } },
    ] },
  { id: 'fletching', iconImg: 'art/icons/skill-fletching.webp', gear: 'none', name: 'Fletching', gearName: 'Fletching', verb: 'Fletching', heroBase: 'art/hero/fletch-base.webp', hold: true, scene: 'forest', fx: 'shave', actionsLabel: 'Recipes', toolLabel: 'Knives', slots: ['mainHand', 'head', 'hands'], groupOrder: ['Arrows', 'Bolts', 'Strings', 'Bows', 'Crossbows'], d: 'Turn logs and feathers into bows and arrows', c: '#5f7a2e',
    /* Batches: qty is how many one go makes (from what it uses). Fletching never fails */
    actions: [
      { id: 'fl_shafts',   group: 'Arrows', name: 'Arrow shafts',    lvl: 1,  base: 1, max: 1, swings: 2, xp: 6,   drop: 'fl_shafts',       qty: 15, inputs: { log_normal: 1 },                 look: { whittle: '#d8b47c', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_headless', group: 'Arrows', name: 'Headless arrows', lvl: 1,  base: 1, max: 1, swings: 2, xp: 12,  drop: 'fl_headless',     qty: 15, inputs: { fl_shafts: 15, feather: 5 },     look: { whittle: '#f4efe4', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_bronze',   group: 'Arrows', name: 'Bronze arrows',   lvl: 1,  base: 1, max: 1, swings: 3, xp: 25,  drop: 'fl_arrow_bronze', qty: 15, inputs: { fl_headless: 15, bar_bronze: 1 }, look: { whittle: '#d08a44', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_iron',     group: 'Arrows', name: 'Iron arrows',     lvl: 10, base: 1, max: 1, swings: 3, xp: 50,  drop: 'fl_arrow_iron',   qty: 15, inputs: { fl_headless: 15, bar_iron: 1 },   look: { whittle: '#8c959e', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_steel',    group: 'Arrows', name: 'Steel arrows',    lvl: 20, base: 1, max: 1, swings: 4, xp: 90,  drop: 'fl_arrow_steel',  qty: 15, inputs: { fl_headless: 15, bar_steel: 1 },  look: { whittle: '#c9d3dc', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_mith',     group: 'Arrows', name: 'Mithril arrows',  lvl: 30, base: 1, max: 1, swings: 4, xp: 120, drop: 'fl_arrow_mith',  qty: 15, inputs: { fl_headless: 15, bar_mith: 1 },  look: { whittle: '#c9d3dc', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_moon',    group: 'Arrows', name: 'Moonsilver arrows', lvl: 50, base: 1, max: 1, swings: 4, xp: 160,  drop: 'fl_arrow_moon',  qty: 15, inputs: { fl_headless: 15, bar_moon: 1 },  look: { whittle: '#c9d3dc', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_ember',    group: 'Arrows', name: 'Emberforged arrows', lvl: 60, base: 1, max: 1, swings: 4, xp: 260,  drop: 'fl_arrow_ember',  qty: 15, inputs: { fl_headless: 15, bar_ember: 1 },  look: { whittle: '#c9d3dc', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_star',     group: 'Arrows', name: 'Starmetal arrows', lvl: 70, base: 1, max: 1, swings: 6, xp: 400,  drop: 'fl_arrow_star',  qty: 15, inputs: { fl_headless: 15, bar_star: 1 },  look: { whittle: '#c9d3dc', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_sinew',    group: 'Strings', name: 'Sinew from beef', lvl: 1,  base: 1, max: 1, swings: 2, xp: 4,   drop: 'sinew',           inputs: { raw_beef: 1 },   look: { whittle: '#b88850', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_sinew_wolf', group: 'Strings', name: 'Sinew from wolf', lvl: 1, base: 1, max: 1, swings: 2, xp: 68,  drop: 'sinew',           inputs: { raw_wolf: 1 },   look: { whittle: '#b88850', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_sinew_bear', group: 'Strings', name: 'Sinew from bear', lvl: 1, base: 1, max: 1, swings: 2, xp: 68,  drop: 'sinew', qty: 2,   inputs: { raw_bear: 1 },   look: { whittle: '#b88850', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_string',   group: 'Strings', name: 'Bow string',     lvl: 1,  base: 1, max: 1, swings: 2, xp: 6,   drop: 'bow_string',      inputs: { sinew: 1 },      look: { whittle: '#b88850', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_short',    group: 'Bows',   name: 'Shortbow',        lvl: 1,  base: 1, max: 1, swings: 3, xp: 12,  drop: 'fl_shortbow',   inputs: { log_normal: 2, bow_string: 1 }, look: { whittle: '#b88850', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_long',     group: 'Bows',   name: 'Longbow',         lvl: 5,  base: 1, max: 1, swings: 3, xp: 18,  drop: 'fl_longbow',      inputs: { log_normal: 2, bow_string: 1 }, look: { whittle: '#b88850', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_oak',      group: 'Bows',   name: 'Oak shortbow',    lvl: 10, base: 1, max: 1, swings: 4, xp: 30,  drop: 'fl_oak_bow',    inputs: { log_oak: 2, bow_string: 1 },    look: { whittle: '#a0703a', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_oak_long', group: 'Bows',   name: 'Oak longbow',     lvl: 15, base: 1, max: 1, swings: 4, xp: 38,  drop: 'fl_oak_longbow',  inputs: { log_oak: 2, bow_string: 1 },    look: { whittle: '#a0703a', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_willow_s', group: 'Bows',   name: 'Willow shortbow', lvl: 20, base: 1, max: 1, swings: 4, xp: 45,  drop: 'fl_willow_short', inputs: { log_willow: 2, bow_string: 1 }, look: { whittle: '#c8b070', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_willow',   group: 'Bows',   name: 'Willow longbow',  lvl: 25, base: 1, max: 1, swings: 5, xp: 55,  drop: 'fl_willow_bow', inputs: { log_willow: 2, bow_string: 1 }, look: { whittle: '#c8b070', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_maple_s',  group: 'Bows',   name: 'Maple shortbow',  lvl: 30, base: 1, max: 1, swings: 6, xp: 80,  drop: 'fl_maple_short',  inputs: { log_maple: 2, bow_string: 1 },  look: { whittle: '#c0582a', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_maple',    group: 'Bows',   name: 'Maple longbow',   lvl: 35, base: 1, max: 1, swings: 6, xp: 95,  drop: 'fl_maple_bow',  inputs: { log_maple: 2, bow_string: 1 },  look: { whittle: '#c0582a', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_spruce_s', group: 'Bows',   name: 'Spruce shortbow', lvl: 40, base: 1, max: 1, swings: 7, xp: 110, drop: 'fl_spruce_short', inputs: { log_spruce: 2, bow_string: 1 }, look: { whittle: '#7d9484', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_spruce',   group: 'Bows',   name: 'Spruce longbow',  lvl: 45, base: 1, max: 1, swings: 7, xp: 125, drop: 'fl_spruce_bow',   inputs: { log_spruce: 2, bow_string: 1 }, look: { whittle: '#7d9484', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_yew_s',    group: 'Bows',   name: 'Yew shortbow',    lvl: 50, base: 1, max: 1, swings: 7, xp: 140, drop: 'fl_yew_short',    inputs: { log_yew: 2, bow_string: 1 },    look: { whittle: '#4f6e5a', bg: 'art/fletching/bg-range.webp' } },
      { id: 'fl_yew',      group: 'Bows',   name: 'Yew longbow',     lvl: 55, base: 1, max: 1, swings: 8, xp: 170, drop: 'fl_yew_bow',    inputs: { log_yew: 2, bow_string: 1 },    look: { whittle: '#4f6e5a', bg: 'art/fletching/bg-range.webp' } },
    ],
    icon: '<path d="M6 26L25 7" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M28 4l-2.5 9-6.5-6.5z"/><path d="M5 27l1.5-7 3.5 3.5zM5 27l7-1.5-3.5-3.5z"/>' },
  { id: 'mining', gear: 'list', iconImg: 'art/icons/skill-mining.webp', name: 'Mining', gearName: 'Mining', verb: 'Mining', heroBase: 'art/hero/log2-base.webp', heroRect: [98, 62.8, 144.5], bareBody: true, scene: 'cave', indoor: true, fx: 'stone', actionsLabel: 'Rocks', toolLabel: 'Pickaxes', actions: ROCKS, d: 'Mine ores and coal to smelt into bars', c: '#6b7280',
    icon: '<path d="M4 12Q16 1 28 12Q16 6 4 12z"/><rect x="14.5" y="8" width="3" height="21" rx="1.5" fill="#f3d9a8"/>' },
  { id: 'smithing', gear: 'none', iconImg: 'art/icons/skill-smithing.webp', name: 'Smithing', gearName: 'Smithing', verb: 'Smithing', heroBase: 'art/hero/log2-base.webp', heroRect: [98, 62.8, 144.5], slots: ['mainHand', 'head', 'body', 'hands'], bareBody: true, scene: 'forge', indoor: true, fx: 'sparks', actionsLabel: 'Recipes', toolLabel: 'Hammers', actions: RECIPES, groupOrder: ['Bars', 'Weapons', 'Armor', 'Tools'], d: 'Smelt bars and forge tools, weapons and armor', c: '#9a3b2f',
    icon: '<path d="M3 8h20q5 0 6 5h-9v4h-3l2 6h5v4H8v-4h5l2-6h-3v-4H6q-3 0-3-5z"/>' },
  { id: 'fishing', iconImg: 'art/icons/skill-fishing.webp', gear: 'list', name: 'Fishing', gearName: 'Fishing', verb: 'Fishing', scene: 'river', fx: 'splash', actionsLabel: 'Fishing spots', toolLabel: 'Fishing tools', slots: ['mainHand', 'head', 'hands'], d: 'Catch fish to cook into healing food', c: '#2f7fb0',
    actions: [
      { id: 'f_crawfish', name: 'Crawfish', lvl: 1, tool: 'fish_net', base: 0.65, max: 0.95, swings: 3, xp: 10, drop: 'raw_crawfish', look: { spot: '#c0503a', icon: 'art/icons/raw-crawfish.webp?v=2', bg: 'art/fishing/bg-lake.webp' } },
      { id: 'f_shrimp', name: 'Shrimp', lvl: 5, tool: 'fish_net', base: 0.6, max: 0.9, swings: 3, xp: 15, drop: 'raw_shrimp', look: { spot: '#e8907a', icon: 'art/icons/raw-shrimp.webp?v=2', bg: 'art/fishing/bg-lake.webp' } },
      { id: 'f_herring', name: 'Herring', lvl: 10, tool: 'fish_pole', inputs: { worm_bait: 1 }, base: 0.55, max: 0.85, swings: 4, xp: 22, drop: 'raw_herring', look: { spot: '#9fb6cf', icon: 'art/icons/raw-herring.webp?v=2', bg: 'art/fishing/bg-lake.webp' } },
      { id: 'f_trout', name: 'Trout', lvl: 15, tool: 'fish_pole', inputs: { worm_bait: 1 }, base: 0.5, max: 0.8, swings: 4, xp: 30, drop: 'raw_trout', look: { spot: '#8f9f6a', icon: 'art/icons/raw-trout.webp?v=2', bg: 'art/fishing/bg-lake.webp' } },
      { id: 'f_pike', name: 'Pike', lvl: 20, tool: 'fish_pole2', inputs: { fish_bait: 1 }, base: 0.45, max: 0.75, swings: 5, xp: 40, drop: 'raw_pike', look: { spot: '#6f8f4e', icon: 'art/icons/raw-pike.webp?v=2', bg: 'art/fishing/bg-lake.webp' } },
      { id: 'f_salmon', name: 'Salmon', lvl: 25, tool: 'fish_pole2', inputs: { fish_bait: 1 }, base: 0.45, max: 0.75, swings: 5, xp: 50, drop: 'raw_salmon', look: { spot: '#c47c6b', icon: 'art/icons/raw-salmon.webp?v=2', bg: 'art/fishing/bg-lake.webp' } },
      { id: 'f_bass', name: 'Bass', lvl: 30, tool: 'fish_pole2', inputs: { fish_bait: 1 }, base: 0.4, max: 0.7, swings: 6, xp: 60, drop: 'raw_bass', look: { spot: '#5f7f4a', icon: 'art/icons/raw-bass.webp?v=2', bg: 'art/fishing/bg-lake.webp' } },
      { id: 'f_ray', name: 'Ray', lvl: 40, tool: 'fish_pole2', inputs: { fish_bait: 1 }, base: 0.4, max: 0.7, swings: 6, xp: 80, drop: 'raw_ray', look: { spot: '#7a6a5a', icon: 'art/icons/raw-ray.webp?v=2', bg: 'art/fishing/bg-lake.webp' } },
      { id: 'f_tuna', name: 'Tuna', lvl: 50, tool: 'fish_harpoon', base: 0.35, max: 0.65, swings: 7, xp: 100, drop: 'raw_tuna', look: { spot: '#3f5a8a', icon: 'art/icons/raw-tuna2.webp', bg: 'art/fishing/bg-lake.webp' } },
      { id: 'f_swordfish', name: 'Swordfish', lvl: 60, tool: 'fish_harpoon', base: 0.3, max: 0.6, swings: 8, xp: 125, drop: 'raw_swordfish', look: { spot: '#4f6f9f', icon: 'art/icons/raw-swordfish2.webp', bg: 'art/fishing/bg-lake.webp' } },
      { id: 'f_marlin', name: 'Marlin', lvl: 70, tool: 'fish_harpoon2', base: 0.3, max: 0.6, swings: 9, xp: 155, drop: 'raw_marlin', look: { spot: '#2f5f9a', icon: 'art/icons/raw-marlin2.webp', bg: 'art/fishing/bg-lake.webp' } },
      { id: 'f_shark', name: 'Shark', lvl: 80, tool: 'fish_harpoon2', base: 0.25, max: 0.55, swings: 10, xp: 190, drop: 'raw_shark', look: { spot: '#7d8a96', icon: 'art/icons/raw-shark2.webp', bg: 'art/fishing/bg-lake.webp' } },
    ],
    icon: '<path d="M3 16q9-10 19 0q-10 10-19 0z"/><path d="M21 16l8-6v12z"/><circle cx="9" cy="15" r="1.6" fill="#2f7fb0"/>' },
  { id: 'cooking', groupOrder: ['Meat', 'Fish'], gear: 'none', iconImg: 'art/icons/skill-cooking.webp', name: 'Cooking', d: 'Cook raw meat and fish into food that heals you', c: '#c0662a', gearName: 'Cooking', verb: 'Cooking', heroBase: 'art/hero/cook-base.webp', heroRect: [83, 40.6, 176.4] /* figure drawn smaller in its frames (room for the hat), so shown bigger */, pan: true, slots: ['head', 'body'], bareBody: true, scene: 'forge', indoor: true, fx: 'ember', actionsLabel: 'Recipes',
    /* Each recipe: base chance not to burn at its unlock level, +1% a level, and always max from level maxAt.
       A burnt attempt uses the raw food and gives the `fail` item instead. */
    actions: [
      { id: 'c_chicken', group: 'Meat', name: 'Cooked chicken', doing: 'Cooking chicken', lvl: 1, base: .60, max: 1, maxAt: 40, swings: 3, xp: 15, drop: 'cooked_chicken', fail: 'burnt_chicken', inputs: { raw_chicken: 1 }, look: { fire: true, pan: true, food: '#d9a066', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_beef', group: 'Meat',    name: 'Cooked beef', doing: 'Cooking beef',    lvl: 5, base: .60, max: 1, maxAt: 45, swings: 3, xp: 28, drop: 'cooked_beef',    fail: 'burnt_beef',    inputs: { raw_beef: 1 },    look: { fire: true, pan: true, food: '#9a4a3a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_crawfish', group: 'Fish', name: 'Cooked crawfish', doing: 'Cooking crawfish', lvl: 1, base: .60, max: 1, maxAt: 36, swings: 3, xp: 10, drop: 'cooked_crawfish', fail: 'burnt_crawfish', inputs: { raw_crawfish: 1 }, look: { fire: true, pan: true, food: '#c98a4a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_shrimp', group: 'Fish', name: 'Cooked shrimp', doing: 'Cooking shrimp', lvl: 5, base: .60, max: 1, maxAt: 40, swings: 3, xp: 14, drop: 'cooked_shrimp', fail: 'burnt_shrimp', inputs: { raw_shrimp: 1 }, look: { fire: true, pan: true, food: '#c98a4a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_herring', group: 'Fish', name: 'Cooked herring', doing: 'Cooking herring', lvl: 10, base: .60, max: 1, maxAt: 45, swings: 3, xp: 20, drop: 'cooked_herring', fail: 'burnt_herring', inputs: { raw_herring: 1 }, look: { fire: true, pan: true, food: '#c98a4a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_wolf', group: 'Meat',    name: 'Cooked wolf meat', doing: 'Cooking wolf meat', lvl: 15, base: .60, max: 1, maxAt: 50, swings: 3, xp: 28, drop: 'cooked_wolf', fail: 'burnt_wolf', inputs: { raw_wolf: 1 }, look: { fire: true, pan: true, food: '#8a4a42', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_bear', group: 'Meat',    name: 'Cooked bear meat', doing: 'Cooking bear meat', lvl: 22, base: .60, max: 1, maxAt: 57, swings: 3, xp: 28, drop: 'cooked_bear', fail: 'burnt_bear', inputs: { raw_bear: 1 }, look: { fire: true, pan: true, food: '#7a3a2a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_trout', group: 'Fish', name: 'Cooked trout', doing: 'Cooking trout', lvl: 15, base: .60, max: 1, maxAt: 50, swings: 3, xp: 28, drop: 'cooked_trout', fail: 'burnt_trout', inputs: { raw_trout: 1 }, look: { fire: true, pan: true, food: '#c98a4a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_pike', group: 'Fish', name: 'Cooked pike', doing: 'Cooking pike', lvl: 20, base: .60, max: 1, maxAt: 55, swings: 3, xp: 36, drop: 'cooked_pike', fail: 'burnt_pike', inputs: { raw_pike: 1 }, look: { fire: true, pan: true, food: '#c98a4a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_salmon', group: 'Fish', name: 'Cooked salmon', doing: 'Cooking salmon', lvl: 25, base: .60, max: 1, maxAt: 60, swings: 3, xp: 45, drop: 'cooked_salmon', fail: 'burnt_salmon', inputs: { raw_salmon: 1 }, look: { fire: true, pan: true, food: '#c98a4a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_bass', group: 'Fish', name: 'Cooked bass', doing: 'Cooking bass', lvl: 30, base: .60, max: 1, maxAt: 65, swings: 3, xp: 55, drop: 'cooked_bass', fail: 'burnt_bass', inputs: { raw_bass: 1 }, look: { fire: true, pan: true, food: '#c98a4a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_ray', group: 'Fish', name: 'Cooked ray', doing: 'Cooking ray', lvl: 40, base: .60, max: 1, maxAt: 75, swings: 3, xp: 75, drop: 'cooked_ray', fail: 'burnt_ray', inputs: { raw_ray: 1 }, look: { fire: true, pan: true, food: '#c98a4a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_tuna', group: 'Fish', name: 'Cooked tuna', doing: 'Cooking tuna', lvl: 50, base: .60, max: 1, maxAt: 85, swings: 3, xp: 95, drop: 'cooked_tuna', fail: 'burnt_tuna', inputs: { raw_tuna: 1 }, look: { fire: true, pan: true, food: '#c98a4a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_swordfish', group: 'Fish', name: 'Cooked swordfish', doing: 'Cooking swordfish', lvl: 60, base: .60, max: 1, maxAt: 95, swings: 3, xp: 120, drop: 'cooked_swordfish', fail: 'burnt_swordfish', inputs: { raw_swordfish: 1 }, look: { fire: true, pan: true, food: '#c98a4a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_marlin', group: 'Fish', name: 'Cooked marlin', doing: 'Cooking marlin', lvl: 70, base: .60, max: 1, maxAt: 105, swings: 3, xp: 150, drop: 'cooked_marlin', fail: 'burnt_marlin', inputs: { raw_marlin: 1 }, look: { fire: true, pan: true, food: '#c98a4a', bg: 'art/cooking/bg-kitchen.webp' } },
      { id: 'c_shark', group: 'Fish', name: 'Cooked shark', doing: 'Cooking shark', lvl: 80, base: .50, max: .60, maxAt: 90, swings: 3, xp: 185, drop: 'cooked_shark', fail: 'burnt_shark', inputs: { raw_shark: 1 }, look: { fire: true, pan: true, food: '#c98a4a', bg: 'art/cooking/bg-kitchen.webp' } },
    ],
    icon: '<rect x="3" y="12" width="26" height="3" rx="1.5"/><path d="M5 15h22v2q0 10-11 10T5 17z"/><path d="M11 3q2 3 0 6M16 2q2 3 0 6M21 3q2 3 0 6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>' },
  { id: 'farming', iconImg: 'art/icons/skill-farming.webp', name: 'Farming', d: 'Grow crops and herbs. Burnt food makes good compost', c: '#7a8a2a', icon: '' },
  { id: 'exploration', iconImg: 'art/icons/skill-exploration.webp', name: 'Exploration', d: 'Map new lands and find hidden treasures', c: '#3a6a8a', icon: '' },
  { id: 'pickpocketing', gear: 'list', iconImg: 'art/icons/skill-pickpocketing.webp', name: 'Pickpocketing', gearName: 'Pickpocketing', verb: 'Pickpocketing', heroBase: 'art/hero/pick-base.webp', heroRect: [98, 61.2, 144.5], slots: ['head', 'body'], bareBody: true, scene: 'meadow', fx: '', steal: true, actionsLabel: 'Targets', actions: MARKS, d: 'Lift coins and goods from unwary townsfolk', c: '#6a5a4a', icon: '' },
  { id: 'foraging', iconImg: 'art/icons/skill-foraging.webp', name: 'Foraging', d: 'Gather herbs and mushrooms for potions', c: '#9a6a2a',
    icon: '<path d="M4 17q12-16 24 0z"/><rect x="13" y="16" width="6" height="11" rx="2.5" fill="#f3d9a8"/><circle cx="11" cy="12" r="1.6" fill="#9a6a2a"/><circle cx="19" cy="10" r="1.6" fill="#9a6a2a"/>' },
  { id: 'alchemy', iconImg: 'art/icons/skill-alchemy.webp', name: 'Alchemy', d: 'Brew potions that boost skills and combat', c: '#2f8a7a',
    icon: '<path d="M12 3h8v2h-1v7l7 11q2 6-5 6H11q-7 0-5-6l7-11V5h-1z"/><path d="M8 21h16" stroke="#2f8a7a" stroke-width="2"/>' },
  { id: 'crafting', iconImg: 'art/icons/skill-crafting2.webp', name: 'Crafting', d: 'Sew hides and cloth into leather gear', c: '#8a5a3a',
    icon: '<rect x="8" y="4" width="16" height="4" rx="1.5"/><rect x="8" y="24" width="16" height="4" rx="1.5"/><rect x="11" y="8" width="10" height="16"/><path d="M11 12h10M11 16h10M11 20h10" stroke="#8a5a3a" stroke-width="1.5"/><path d="M27 6L18 28" stroke="#fff" stroke-width="1.6"/>' },
  { id: 'jewel', iconImg: 'art/icons/skill-jewel.webp', name: 'Jewelcrafting', d: 'Cut gems and craft rings and amulets', c: '#6a4d8a',
    icon: '<path d="M8 5h16l5 8-13 15L3 13z"/><path d="M3 13h26M12 5l4 23 4-23" stroke="#6a4d8a" stroke-width="1.5" fill="none"/>' },
  { id: 'faith', iconImg: 'art/icons/skill-faith.webp', name: 'Faith', d: 'Offer bones for blessings and buffs', c: '#b08a3a',
    icon: '<path d="M14 3h4v7h7v4h-7v15h-4V14H7v-4h7z"/><circle cx="16" cy="12" r="9" fill="none" stroke="#fff" stroke-width="1.6" opacity=".55"/>' },
  { id: 'taming', iconImg: 'art/icons/skill-taming.webp', name: 'Taming', d: 'Tame companions that help in fights and skills', c: '#5a8a3a',
    icon: '<ellipse cx="16" cy="21" rx="7" ry="6"/><ellipse cx="8" cy="13" rx="3" ry="4"/><ellipse cx="13.5" cy="8" rx="3" ry="4"/><ellipse cx="18.5" cy="8" rx="3" ry="4"/><ellipse cx="24" cy="13" rx="3" ry="4"/>' },

  /* Combat skills (group: 'combat') show on the Combat screen */
  { id: 'strength', bareBody: true, iconImg: 'art/icons/skill-strength.webp', hitSfx: 'slash', slots: ['mainHand', 'offHand', 'head', 'body', 'legs', 'hands', 'feet'], heroBase: 'art/hero/fight/base.webp', heroRect: [95.5, 67, 148.2], heroPad: 96, group: 'combat', gearName: 'Strength', scene: 'arena', name: 'Strength', verb: 'Fighting', actionsLabel: 'Monsters', toolLabel: 'Swords', actions: MONSTERS, d: 'Melee fighting with swords and shields. Raises Attack and Defense', c: '#a8392e',
    icon: '<path d="M28 4v5L15 22l-5-5L23 4z"/><path d="M6 15l11 11" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M9 23l-5 5" stroke="#f3d9a8" stroke-width="3.4" stroke-linecap="round"/>' },
  { id: 'dexterity', iconImg: 'art/icons/skill-dexterity2.webp', soon: true, group: 'combat', gearName: 'Ranged', scene: 'arena', name: 'Dexterity', verb: 'Fighting', actionsLabel: 'Monsters', toolLabel: 'Bows', actions: MONSTERS, d: 'Ranged fighting with bows. Raises Accuracy and crit chance', c: '#a0782a',
    icon: '<path d="M9 3q19 13 0 26" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M9 3v26" stroke="#f3d9a8" stroke-width="1.2"/><path d="M5 16h19" stroke="#fff" stroke-width="2.2"/><path d="M29 16l-6-4v8z"/>' },
  { id: 'spirit', iconImg: 'art/icons/skill-spirit.webp', soon: true, group: 'combat', gearName: 'Magic', scene: 'arena', name: 'Spirit', verb: 'Fighting', actionsLabel: 'Monsters', toolLabel: 'Staves', actions: MONSTERS, d: 'Magic fighting with staves. Raises crit damage and lucky hits', c: '#5a4fb0',
    icon: '<path d="M16 3q9 8 9 16a9 9 0 0 1-18 0q0-5 4-8 0 5 3 6-1-8 2-14z"/><circle cx="16" cy="21" r="3.5" fill="#5a4fb0"/>' },
];
const SKILL = Object.fromEntries(SKILLS.map(s => [s.id, s]));

/* RARITY. Give any item `rarity: 'rare'` to set it by hand; otherwise it is worked out
   from its level (gear) or sell value (resources).
   0.1.106a: Legendary is only for what's truly hard to get: rare monster drops, diamonds and Starmetal gear.
   Before, a third of all items were (every Mithril piece, many logs, fish and bows) */
const RARITY = {
  common:    { name: 'Common',    c: '#9a9585' },
  uncommon:  { name: 'Uncommon',  c: '#3f9a4a' },
  rare:      { name: 'Rare',      c: '#2f7fd0' },
  epic:      { name: 'Epic',      c: '#9a4fd8' },
  legendary: { name: 'Legendary', c: '#e0861e' },
};
for (const id in ITEMS) {
  const it = ITEMS[id];
  if (it.rarity) continue;
  const v = it.slot ? it.req : it.value;
  it.rarity = it.slot ? (v >= 70 ? 'legendary' : v >= 40 ? 'epic' : v >= 30 ? 'rare' : v >= 10 ? 'uncommon' : 'common')
                      : (v >= 100 ? 'epic' : v >= 50 ? 'rare' : v >= 15 ? 'uncommon' : 'common');
}

/* BAG CATEGORIES, in display order. Each item lands in the first one whose test matches.
   Add a category here when a new kind of item arrives (Ores, Bars, Fish, Food, Potions...). */
/* Everything monsters drop (bones, tails, hides...) goes under Monster drops */
const MONSTER_DROPS = new Set(MONSTERS.flatMap(m => [m.drop, ...(m.extra || []).map(e => e.id)]));
const BAG_CATS = [
  { id: 'logs',      name: 'Logs',              one: 'Log',              test: (it, id) => it.type === 'resource' && id.startsWith('log_') },
  { id: 'gems',      name: 'Gems',              one: 'Gem',              test: (it, id) => id.startsWith('gem_') },
  { id: 'ores',      name: 'Ores',              one: 'Ore',              test: (it, id) => id.startsWith('ore_') || id === 'coal' },
  { id: 'bars',      name: 'Bars',              one: 'Bar',              test: (it, id) => id.startsWith('bar_') },
  { id: 'food',      name: 'Food',              one: 'Food',             test: (it, id) => it.type === 'resource' && (it.heal || /^(raw|cooked|burnt)_/.test(id)) },
  { id: 'leathers',  name: 'Leather',           one: 'Leather',          test: (it, id) => ['leather', 'cured_wolf', 'cured_bear', 'shadow_leather'].includes(id) },
  { id: 'fletchmat', name: 'Fletching materials', one: 'Fletching material', test: (it, id) => id === 'sinew' || id === 'bow_string' || id === 'cross_string' || id.startsWith('fl_stock_') || id.startsWith('limbs_') || id === 'fl_shafts' || id === 'fl_headless' || id === 'fl_bolt_shafts' },
  { id: 'bolts',     name: 'Bolts',             one: 'Bolts',            test: (it, id) => id.startsWith('fl_bolt_') },
  { id: 'hidearmor', name: 'Leather armor',     one: 'Leather armor',    test: (it, id) => it.type === 'resource' && !!HIDE_WAS[id] },   // until Dexterity is out
  { id: 'fletched',  name: 'Bows and arrows',   one: 'Bow or arrow',     test: (it, id) => id.startsWith('fl_') && !it.slot },
  { id: 'bait',      name: 'Bait',              one: 'Bait',             test: (it, id) => id.endsWith('_bait') },
  { id: 'whet',      name: 'Sharpening stones', one: 'Sharpening stone', test: it => !!it.whet },
  { id: 'drops',     name: 'Monster drops',     one: 'Monster drop',     test: (it, id) => it.type === 'resource' && (MONSTER_DROPS.has(id) || it.look?.icon || it.found) },
  { id: 'melee',     name: 'Strength gear',        test: it => it.slot && it.skill === 'strength' },
  { id: 'ranged',    name: 'Dexterity gear',       test: it => it.slot && it.skill === 'dexterity' },
  { id: 'magic',     name: 'Magic gear',        test: it => it.slot && it.skill === 'spirit' },
  { id: 'rings',     name: 'Rings',             test: it => it.slot === 'ring' },
  { id: 'amulets',   name: 'Amulets',           test: it => it.slot === 'amulet' },
  { id: 'logging',   name: 'Logging gear',      test: it => it.slot && it.skill === 'logging' },
  { id: 'mininggear', name: 'Mining gear',      test: it => it.slot && it.skill === 'mining' },
  { id: 'smithgear', name: 'Smithing gear',     test: it => it.slot && it.skill === 'smithing' },
  { id: 'cookgear',  name: 'Cooking gear',      test: it => it.slot && it.skill === 'cooking' },
  { id: 'fishgear',  name: 'Fishing gear',      test: it => it.slot && it.skill === 'fishing' },
  { id: 'pickgear',  name: 'Pickpocketing gear', test: it => it.slot && it.skill === 'pickpocketing' },
  { id: 'fletchgear', name: 'Fletching gear',   test: it => it.slot && it.skill === 'fletching' },
  { id: 'other',     name: 'Other',             one: 'Item',             test: () => true },
];
/* 0.1.109e: every skill gets its own gear heading, so a new skill's outfit never ends up under Other */
for (const s of SKILLS) if (!BAG_CATS.some(c => c.name === s.name + ' gear' || c.test({ slot: 'body', skill: s.id }, '') && c.id !== 'other')) BAG_CATS.splice(-1, 0, { id: 'gear_' + s.id, name: s.name + ' gear', test: it => it.slot && it.skill === s.id });
const catOf = id => BAG_CATS.find(c => c.test(ITEMS[id], id)).id;

/* The Shop: supplies bought with coins. pack: how many you get per buy; daily: most you can buy a day */
const SHOP = [
  /* Tools: one of each is all you need. Better axes and pickaxes are forged in Smithing */
  { id: 'axe_bronze', price: 25, pack: 1, tool: true },
  { id: 'pick_bronze', price: 25, pack: 1, tool: true },
  { id: 'hammer_bronze', price: 25, pack: 1, tool: true },
  { id: 'knife_bronze', price: 25, pack: 1, tool: true },
  { id: 'fish_net', price: 25, pack: 1, tool: true },
  { id: 'fish_pole', price: 150, pack: 1, tool: true },
  { id: 'fish_pole2', price: 800, pack: 1, tool: true },
  { id: 'fish_harpoon', price: 3000, pack: 1, tool: true },
  { id: 'fish_harpoon2', price: 12000, pack: 1, tool: true },
  { id: 'sword_training', price: 25, pack: 1, tool: true }, { id: 'shield_training', price: 25, pack: 1, tool: true },   // 0.1.99j: sellable, so they can be bought back
  { id: 'worm_bait', price: 2, pack: 1 },
  { id: 'fish_bait', price: 4, pack: 1 },
  { id: 'feather', price: 10, pack: 5, daily: 500 },
  { id: 'whet_coarse', price: 5000, pack: 25 },
  { id: 'whet_slate', price: 12500, pack: 25 },
  { id: 'whet_diamond', price: 25000, pack: 25 },
  { id: 'whet_ember', price: 37500, pack: 25 },
  { id: 'whet_star', price: 62500, pack: 25 },
];

/* ---------- XP balance (0.1.43) ----------
   Worked out so the best choice at each level follows a steady curve: level 10 in about 30 minutes, the level cap (70)
   in about 55-65 hours for gathering and about 50 for crafting, and every new tier is worth at least 8% more XP per hour
   than anything before it. (Smithing's numbers here are replaced further down: see SMITH_XP)
   Monsters keep their old pace on the new curve until combat is balanced. */
const XP_TUNE = { pp_leather: 640, pp_man: 60, pp_food: 105, pp_smith: 180, pp_gem: 310, pp_lady: 830, normal: 40, oak: 151, willow: 292, maple: 568, spruce: 910, yew: 1431, cedar: 1970, redwood: 3020, copper: 38, tin: 38, iron: 109, coal: 163, mith: 300, moon: 557, ember: 1203, star: 2500, f_crawfish: 21, f_shrimp: 44, f_herring: 96, f_trout: 139, f_pike: 236, f_salmon: 283, f_bass: 458, f_ray: 618, f_tuna: 975, f_swordfish: 1541, f_marlin: 2122, f_shark: 3322, c_chicken: 20, c_beef: 60, c_crawfish: 20, c_shrimp: 45, c_herring: 73, c_trout: 100, c_wolf: 100, c_bear: 140, c_pike: 127, c_salmon: 153, c_bass: 186, c_ray: 235, c_tuna: 278, c_swordfish: 327, c_marlin: 386, c_shark: 573, r_bronze: 38, r_iron: 100, r_steel: 235, r_moon: 887, r_ember: 2299, f_axe_iron: 267, f_pick_iron: 267, f_dagger_iron: 133, f_helm_iron: 133, f_gloves_iron: 133, f_boots_iron: 133, f_sword_iron: 267, f_shield_iron: 267, f_whammer_iron: 400, f_legs_iron: 400, f_gsword_iron: 533, f_baxe_iron: 533, f_plate_iron: 666, f_axe_steel: 470, f_pick_steel: 470, f_dagger_steel: 235, f_helm_steel: 235, f_gloves_steel: 235, f_boots_steel: 235, f_sword_steel: 470, f_shield_steel: 470, f_whammer_steel: 704, f_legs_steel: 704, f_gsword_steel: 939, f_baxe_steel: 939, f_plate_steel: 1174, f_axe_moon: 1419, f_pick_moon: 1419, f_dagger_moon: 710, f_helm_moon: 710, f_gloves_moon: 710, f_boots_moon: 710, f_sword_moon: 1419, f_shield_moon: 1419, f_whammer_moon: 2129, f_legs_moon: 2129, f_gsword_moon: 2838, f_baxe_moon: 2838, f_plate_moon: 3548, f_axe_ember: 3757, f_pick_ember: 3757, f_dagger_ember: 1876, f_helm_ember: 1876, f_gloves_ember: 1876, f_boots_ember: 1876, f_sword_ember: 3757, f_shield_ember: 3757, f_whammer_ember: 5633, f_legs_ember: 5633, f_gsword_ember: 7511, f_baxe_ember: 7511, f_plate_ember: 9393, f_dagger_bronze: 56, f_helm_bronze: 56, f_gloves_bronze: 56, f_boots_bronze: 56, f_sword_bronze: 111, f_shield_bronze: 111, f_whammer_bronze: 167, f_legs_bronze: 167, f_gsword_bronze: 222, f_baxe_bronze: 222, f_plate_bronze: 278, fl_shafts: 17, fl_headless: 17, fl_bronze: 25, fl_iron: 56, fl_steel: 118, fl_moon: 246, fl_ember: 287, fl_sinew: 19, fl_string: 19, fl_short: 13, fl_long: 40, fl_oak: 83, fl_oak_long: 105, fl_willow_s: 127, fl_willow: 201, fl_maple_s: 288, fl_maple: 337, fl_yew_s: 447, fl_yew: 574 };
const SWINGS_TUNE = { f_axe_iron: 8, f_pick_iron: 8, f_dagger_iron: 4, f_helm_iron: 4, f_gloves_iron: 4, f_boots_iron: 4, f_sword_iron: 8, f_shield_iron: 8, f_whammer_iron: 12, f_legs_iron: 12, f_gsword_iron: 16, f_baxe_iron: 16, f_plate_iron: 20, f_axe_steel: 8, f_pick_steel: 8, f_dagger_steel: 4, f_helm_steel: 4, f_gloves_steel: 4, f_boots_steel: 4, f_sword_steel: 8, f_shield_steel: 8, f_whammer_steel: 12, f_legs_steel: 12, f_gsword_steel: 16, f_baxe_steel: 16, f_plate_steel: 20, f_axe_moon: 8, f_pick_moon: 8, f_dagger_moon: 4, f_helm_moon: 4, f_gloves_moon: 4, f_boots_moon: 4, f_sword_moon: 8, f_shield_moon: 8, f_whammer_moon: 12, f_legs_moon: 12, f_gsword_moon: 16, f_baxe_moon: 16, f_plate_moon: 20, f_axe_ember: 8, f_pick_ember: 8, f_dagger_ember: 4, f_helm_ember: 4, f_gloves_ember: 4, f_boots_ember: 4, f_sword_ember: 8, f_shield_ember: 8, f_whammer_ember: 12, f_legs_ember: 12, f_gsword_ember: 16, f_baxe_ember: 16, f_plate_ember: 20, f_dagger_bronze: 4, f_helm_bronze: 4, f_gloves_bronze: 4, f_boots_bronze: 4, f_sword_bronze: 8, f_shield_bronze: 8, f_whammer_bronze: 12, f_legs_bronze: 12, f_gsword_bronze: 16, f_baxe_bronze: 16, f_plate_bronze: 20 };
/* 0.1.44: crafting counts the gathering behind it. Each crafting skill's XP is raised so that taking its gathering partner
   to 70 (Mining for Smithing, Fishing for Cooking, Logging for Fletching) brings in about enough materials to take it to 70 too.
   Feathers and raw meat count as the time to win them in fights; bait (from the Shop) costs coins, not time. */
const CRAFT_K = { smithing: 2.45, cooking: 2.7, fletching: 4.2 };   // 0.1.44a: counts every material's source, fights for feathers and beef included, with players picking the best XP for their total time
SKILLS.forEach(s => (s.actions || []).forEach(a => { if (XP_TUNE[a.id] != null) a.xp = Math.round(XP_TUNE[a.id] * (CRAFT_K[s.id] || 1)); if (SWINGS_TUNE[a.id] != null) a.swings = SWINGS_TUNE[a.id]; }));

/* 0.1.46: recipes that unlock at the same level in a skill give the same XP and take the same time
   (each one's XP had come from its own list, so Cooked beef and Cooked shrimp, both Lv 5, differed) */
SKILLS.filter(s => s.actions && !s.group).forEach(s => {
  const by = {}; s.actions.filter(a => !a.soon && !a.hp).forEach(a => (by[a.lvl] ||= []).push(a));
  Object.values(by).filter(l => l.length > 1).forEach(l => {
    const sw = Math.round(l.reduce((t, a) => t + a.swings, 0) / l.length), perSw = l.reduce((t, a) => t + a.xp / a.swings, 0) / l.length;
    l.forEach(a => { a.swings = sw; a.xp = Math.round(perSw * sw); });
  });
});
/* 0.1.106c: bows pay about 20% more than arrows of the same level (the matching above had tied them): you only need one bow,
   while arrows are used up. Mithril arrows had never been tuned, which also held the Willow longbow below the shortbow */
const BOW_SWINGS = { fl_iron: 3, fl_steel: 4, fl_mith: 5, fl_moon: 4, fl_ember: 6, fl_star: 6, fl_maple_s: 6, fl_maple: 6, fl_spruce_s: 7, fl_spruce: 7, fl_yew_s: 7, fl_yew: 7 };
const FLETCH_XP = { fl_short: 85, fl_long: 200, fl_oak: 420, fl_oak_long: 565, fl_willow_s: 640, fl_willow: 900, fl_maple_s: 1450, fl_maple: 1700, fl_spruce_s: 2050, fl_spruce: 2150, fl_yew_s: 2250, fl_yew: 2530, fl_iron: 235, fl_steel: 469, fl_mith: 750, fl_moon: 1033, fl_ember: 1808, fl_star: 2070 };   // 0.1.106d: arrows too, so moving a bow to another level doesn't change the arrows at that level
SKILLS.find(s => s.id === 'fletching').actions.forEach(a => { if (FLETCH_XP[a.id]) a.xp = FLETCH_XP[a.id]; if (BOW_SWINGS[a.id]) a.swings = BOW_SWINGS[a.id]; });
/* 0.1.54: gentler success chances. Gathering went from 60% (low tiers) to 20% (Ember) at unlock, topping out at 90% to 50%;
   now 75% to 50% at unlock, topping out at 95% to 80% (tools still add their accuracy). Cooking starts at 75% instead of 60%
   and still reaches 100% at the same levels. Fletching and making Smithing gear always succeed.
   0.1.54a: smelting Bronze and Iron bars never fails; Steel bars and up can (a fail uses up the ore and coal), and cost 1 less coal than before
   XP per success drops by the same factor the chance rose (measured 10 levels after unlock, with the best tool you could make or buy),
   so XP per hour and the time to max level stay as they were. Runs after the same-level matching above,
   so a recipe that can fail keeps its own higher XP per success */
const SUCC_V2 = { base: b => .50 + .625 * (b - .20), max: m => m >= 1 ? 1 : .80 + .375 * (m - .50), never: ['fletching'] };   // Smithing: see the line below (only Steel bars and up can fail)
SKILLS.forEach(s => (s.actions || []).forEach(a => {
  if (a.base == null || a.hp) return;
  const L = a.lvl + 10, tools = Object.values(ITEMS).filter(t => t.skill === s.id && t.slot === 'mainHand' && t.mods?.acc && !t.drop && !t.from && (t.req || 1) < 30 && (t.req || 1) <= L);   // tools anyone can make or buy
  const acc = a.tool ? ITEMS[a.tool]?.mods?.acc || 0 : Math.max(0, ...tools.map(t => t.mods.acc));
  const at = (b, m) => Math.min(1, (a.maxAt && L >= a.maxAt ? m : Math.min(m, b + (L - a.lvl) * .01)) + acc);
  const before = at(a.base, a.max);
  if (SUCC_V2.never.includes(s.id) || (s.id === 'smithing' && !(a.group === 'Bars' && a.lvl >= 20))) { a.base = a.max = 1; delete a.maxAt; }
  else { a.base = +SUCC_V2.base(a.base).toFixed(3); a.max = +SUCC_V2.max(a.max).toFixed(3); }
  a.xp = Math.max(1, Math.round(a.xp * before / at(a.base, a.max)));
}));
/* 0.1.72: Smithing's XP comes from using bars, not making them (about 15% / 85%). Forging pays by the bars a piece uses,
   so platebodies give the most. Set last, after everything above. [XP to make a bar, XP for each bar used]
   0.1.72b: pieces that use the same number of bars take the same time, in every metal: 3 swings (3.3s) for 1 bar, and
   2 more (2.2s) for each extra bar, so bigger pieces take longer but still give the most XP for the time.
   Iron bars take 5 swings: matching them to the Bronze platebody above had made them 9 */
const SMITH_XP = { bronze: [30, 160], iron: [65, 375], steel: [110, 625], mith: [190, 1050], moon: [300, 1700], ember: [600, 3400], star: [1200, 6800] };
RECIPES.forEach(a => {
  const metal = a.id.split('_').pop(), [make, use] = SMITH_XP[metal] || [];
  if (!make) return;
  if (a.group === 'Bars') { a.xp = make; if (a.id === 'r_iron') a.swings = 5; return; }
  const bars = a.inputs[`bar_${metal}`]; a.xp = use * bars; a.swings = 1 + bars * 2;
});
MONSTERS.forEach(m => { const L = m.lvl + 4; m.xp = Math.round(m.xp * (30 * L ** 2.25) / (40 * L ** 1.6)); });
/* 0.1.55s: combat was levelling 2.5-3x faster than gathering. Every monster gives 40% of its XP, so Strength keeps pace with the other skills */
const MON_XP_K = .4;
MONSTERS.forEach(m => { m.xp = Math.max(1, Math.round(m.xp * MON_XP_K)); });
/* Gems: every ore mined has a small chance of a gem. Higher rocks lean toward the rarer gems
   (the odds slide from the Copper column at Lv 1 to the Ember column at Lv 60) */
const GEM_P = 1 / 75;   // 0.1.109e: twice as often (was 1 in 150)
/* 0.1.90f: the chance of a gem grows with how long the rock takes to mine (3 swings: 1 in 75), so you find gems at about
   the same pace at every rock instead of fewer as you level up */
const gemP = a => GEM_P * Math.max(3, a?.swings || 3) / 3;
const gemOdds = rock => { const f = Math.min(1, Math.max(0, (rock.lvl - 1) / 59)); return GEM_LIST.map(g => [g.id, g.low + (g.high - g.low) * f]); };
function rollGem(rock) { const w = gemOdds(rock), tot = w.reduce((t, [, x]) => t + x, 0); let r = Math.random() * tot; for (const [id, x] of w) { if ((r -= x) < 0) return id; } return w[0][0]; }

/* =========================================================
   JEWELCRAFTING AND FAITH (0.1.86, Dev accounts only for now: see devJewelFaith in js/state.js)
   The plan: "Faith and Jewelcrafting plan" doc. Every skill gets a Ring and an Amulet slot.
   Jewelcrafting cuts gems from Mining and sets them in Silver or Gold; the gem decides what a piece does
   (a different bonus in skills and in fights), the metal how strong it is. Faith offers bones for XP and Favor
   (an item, like coins you keep in the Inventory); Favor runs blessings, or pays once to inscribe one into
   a ring or amulet: always on, weaker (30% of the blessing in Silver, 40% in Gold), fixed at the Faith level it was made at.
   ========================================================= */
SLOTS.push({ id: 'amulet', name: 'Amulet' }, { id: 'ring', name: 'Ring' });
const JEWEL_SLOTS = ['amulet', 'ring'];
const JEWEL_METALS = [
  { k: 'silver', name: 'Silver', bar: 'bar_silver', mult: 1, c: '#dfe4ea', c2: '#8f98a3', insc: .3, inscCost: 2000 },
  { k: 'gold', name: 'Gold', bar: 'bar_gold', mult: 1.6, c: '#f2c23a', c2: '#a8741c', insc: .4, inscCost: 5000 },
];
/* [ring, amulet] values for Silver (Gold is mult x). skill: in a skilling slot; combat: in a fighting slot.
   Emerald in a skilling slot: double drops for gathering skills, keep materials for crafting ones */
/* 0.1.90f: Jewelcrafting XP is 20x what it was: it can only run on the gems Mining finds.
   0.1.91b (Fig): lvl and xp here are for cutting the gem; about a quarter of the XP comes from cutting and the rest from
   setting it in a ring or amulet (JEWEL_LV, JEWEL_XP below) */
const JEWEL_GEMS = {
  opal:     { lvl: 1, xp: 400,  skill: { xp: [.02, .03] },                      combat: { xp: [.02, .03] } },
  sapphire: { lvl: 10, xp: 800,  skill: { speed: [.03, .04] },                   combat: { acc: [3, 4] } },
  emerald:  { lvl: 15, xp: 1300, skill: { dbl: [.02, .03] },                     combat: { luck: [.05, .08] } },
  ruby:     { lvl: 20, xp: 2000, skill: { acc: [.02, .03] },                     combat: { atk: [3, 4] } },
  diamond:  { lvl: 25, xp: 3000, skill: { xp: [.01, .015], speed: [.01, .015] }, combat: { def: [3, 4] } },
};
const CRAFT_SKILLS = ['smithing', 'cooking', 'fletching', 'jewel', 'crafting'], GATHER_SKILLS = ['logging', 'mining', 'fishing', 'pickpocketing'];
const JEWEL_BG = 'art/jewel/bg-jewel.webp', FAITH_BG = 'art/faith/bg-shrine.webp';   // 0.1.90c: the shrine (Faith)
/* 0.1.91b (Fig): the level for each piece: silver opal 5, then every 5 levels a gem; gold 25 levels later. Ring and amulet the same */
const JEWEL_LV = { silver: { opal: 5, sapphire: 10, emerald: 15, ruby: 20, diamond: 25 }, gold: { opal: 30, sapphire: 35, emerald: 40, ruby: 45, diamond: 50 } };
/* XP for setting a cut gem: a ring 3x the cut, an amulet (2 bars, longer to make) 1.5x a ring, gold about 1.6x silver */
const JEWEL_XP = {
  silver: { ring: { opal: 1200, sapphire: 2400, emerald: 3900, ruby: 6000, diamond: 9000 }, amulet: { opal: 1800, sapphire: 3600, emerald: 5850, ruby: 9000, diamond: 13500 } },
  gold:   { ring: { opal: 1900, sapphire: 3800, emerald: 6200, ruby: 9600, diamond: 14400 }, amulet: { opal: 2900, sapphire: 5800, emerald: 9400, ruby: 14400, diamond: 21600 } },
};
const JEWEL_ACTIONS = [];
GEM_LIST.forEach(g => { const k = g.id.slice(4), G = JEWEL_GEMS[k];
  JEWEL_ACTIONS.push({ id: 'jc_cut_' + k, group: 'Gems', name: 'Cut ' + g.name.toLowerCase(), lvl: G.lvl, base: 1, max: 1, swings: 3, xp: G.xp, drop: 'gem_cut_' + k, inputs: { [g.id]: 1 }, look: { whittle: g.c, bg: JEWEL_BG } }); });
for (const m of JEWEL_METALS) GEM_LIST.forEach(g => { for (const piece of ['ring', 'amulet']) {   /* 0.1.91b: each gem's ring, then its amulet */
  const k = g.id.slice(4), G = JEWEL_GEMS[k], id = `jw_${piece}_${m.k}_${k}`, P = piece === 'ring' ? 'ring' : 'amulet';
  const val = Math.round(((ITEMS[m.bar]?.value || 50) * (piece === 'ring' ? 1 : 2) + (ITEMS['gem_cut_' + k]?.value || 0)) * 1.5);
  ITEMS[id] = { name: `${m.name} ${g.name.toLowerCase()} ${P}`, type: 'armor', slot: piece, jewel: { piece, metal: m.k, gem: k }, rarity: g.rarity, value: val, sell: val, noBuy: true,
    desc: `A ${m.name.toLowerCase()} ${P} set with ${/^[aeiou]/i.test(g.name) ? 'an' : 'a'} ${g.name.toLowerCase()}. Worn in any skill's ${P === 'ring' ? 'Ring' : 'Amulet'} slot.`, look: { jewel: { piece, metal: m.k, gem: k, c: m.c, c2: m.c2, g: g.c, g2: g.c2 } } };
  JEWEL_ACTIONS.push({ id: 'jc_' + id.slice(3), group: m.name, name: ITEMS[id].name, lvl: JEWEL_LV[m.k][k], base: 1, max: 1, swings: piece === 'ring' ? 4 : 6,
    xp: JEWEL_XP[m.k][piece][k], drop: id, inputs: { [m.bar]: piece === 'ring' ? 1 : 2, ['gem_cut_' + k]: 1 }, look: { whittle: g.c, bg: JEWEL_BG } });
} });
/* Faith: offer a bone, get Faith XP and Favor (an item: qty = Favor per bone) */
ITEMS.favor = { name: 'Favor', pl: 'Favor', type: 'resource', value: 0, noSell: true, offBag: true, desc: 'Earned by offering bones at the Shrine. Keeps blessings running and pays for inscriptions.', look: { iconImg: 'art/icons/skill-faith.webp' } };
/* [item, level, XP, Favor]. 0.1.101b: 10x the XP it was (Small bones 15x): bones only come one or two at a time from fights, so level 10 took over 1,100 of them. Now about 25 Small bones and 105 Bones */
const FAITH_BONES = [['small_bones', 1, 60, 1], ['bones', 5, 120, 3], ['big_bones', 15, 360, 9], ['bone_shards', 25, 200, 5], ['grave_dust', 30, 500, 12], ['giant_bones', 35, 900, 22], ['ectoplasm', 45, 1200, 30]];
const FAITH_ACTIONS = FAITH_BONES.filter(([id]) => ITEMS[id]).map(([id, lvl, xp, fav]) => ({ id: 'fa_' + id, group: 'Offerings', name: 'Offer ' + (ITEMS[id].pl || ITEMS[id].name + 's').toLowerCase(), doing: 'Offering ' + (ITEMS[id].pl || ITEMS[id].name + 's').toLowerCase(), lvl, base: 1, max: 1, swings: 2, xp, drop: 'favor', qty: fav, inputs: { [id]: 1 }, look: { basin: 'art/faith/basin.webp', bg: FAITH_BG } }));
/* Blessings: a at the level they unlock, b at Faith 80 (straight line between); cost: Favor per minute while active.
   kind: what it boosts (see faithFx in js/state.js) */
const BLESSINGS = [
  { id: 'scholar', name: "Scholar's Light", lvl: 1, a: .03, b: .08, cost: 3, kind: 'xp', d: 'More XP in every skill' },
  { id: 'woodsman', name: "Woodsman's Blessing", lvl: 5, a: .08, b: .20, cost: 2, kind: 'speed:logging', d: 'Faster Logging' },
  { id: 'miner', name: "Miner's Fortune", lvl: 10, a: .25, b: .75, cost: 2, kind: 'gem', d: 'More gems while Mining' },
  { id: 'angler', name: "Angler's Patience", lvl: 15, a: .08, b: .20, cost: 2, kind: 'speed:fishing', d: 'Faster Fishing' },
  { id: 'ironskin', name: 'Iron Skin', lvl: 20, a: .03, b: .08, cost: 5, kind: 'cut', d: 'Less damage taken in fights' },
  { id: 'steady', name: 'Steady Hands', lvl: 25, a: .05, b: .12, cost: 3, kind: 'save', d: 'Smithing, Fletching, Cooking and Jewelcrafting keep materials more often' },
  { id: 'fury', name: 'Battle Fury', lvl: 30, a: .04, b: .10, cost: 5, kind: 'dmg', d: 'More damage in fights' },
  { id: 'wind', name: 'Second Wind', lvl: 35, a: .20, b: .40, cost: 5, kind: 'regen', d: 'Faster healing while fighting' },
  { id: 'hearth', name: "Hearth's Grace", lvl: 45, a: .05, b: .12, cost: 3, kind: 'acc:cooking', d: 'Better Cooking success' },
  { id: 'keen', name: 'Keen Eye', lvl: 50, a: .05, b: .12, cost: 5, kind: 'accP', d: 'Better hit chance in fights' },
  { id: 'harvest', name: 'Bountiful Harvest', lvl: 55, a: .03, b: .08, cost: 4, kind: 'dbl', d: 'Double drops while gathering' },
  { id: 'fortune', name: "Fortune's Favor", lvl: 60, a: .10, b: .25, cost: 6, kind: 'luck', d: 'Better rare drop chance' },
];
const BLESS = Object.fromEntries(BLESSINGS.map(b => [b.id, b]));
const blessVal = (b, L) => b.a + (b.b - b.a) * Math.max(0, Math.min(1, (L - b.lvl) / Math.max(1, 80 - b.lvl)));
const blessSlots = L => 1 + (L >= 40) + (L >= 70);
/* Inscribed pieces: their own item id, base~blessing~faithLevel, made on demand from the base piece */
function inscItem(id) {
  if (ITEMS[id] || typeof id !== 'string' || !id.includes('~')) return ITEMS[id];
  const [base, bid, Ls] = id.split('~'), it = ITEMS[base], b = BLESS[bid], L = +Ls;
  if (!it?.jewel || !b || !(L >= 1)) return undefined;
  const m = JEWEL_METALS.find(x => x.k === it.jewel.metal);
  ITEMS[id] = { ...it, name: `${it.name} of ${b.name.replace(/'s /, "'s ")}`, insc: { b: bid, L, v: blessVal(b, L) * m.insc }, sell: it.sell, value: it.value,
    desc: `${it.desc} Inscribed with ${b.name} at Faith ${L}: ${b.d[0].toLowerCase() + b.d.slice(1)}, always on.` };
  return ITEMS[id];
}
function regInsc(s) { for (const id of [...Object.keys(s?.inv || {}), ...Object.values(s?.load || {}).flatMap(l => Object.values(l || {}))]) if (typeof id === 'string' && id.includes('~')) inscItem(id); }
SKILL.jewel.slots = ['head', 'hands']; SKILL.faith.slots = ['body'];   // 0.1.109f: here, before a save is loaded (they were set after, so loading took the Jeweler's gloves off)
if (JF_LIVE) { SKILL.jewel.actions = JEWEL_ACTIONS; SKILL.faith.actions = FAITH_ACTIONS; }   // 0.1.92: here too, so the server's Rankings count them

/* =========================================================
   CRAFTING (0.1.111; the plan: "Crafting and Dexterity plan" doc). Out since 0.2.00 (CR_LIVE). Dexterity comes next: DEX_LIVE turns on
   everything that belongs to it (dexLinks, its story, the quiver, slower fights); until then only Dev accounts see that (devPill in js/dev.js calls craftOn).
   The armor can be made from the start, but it's only something to keep or sell until Dexterity is out, like bows (HIDE_GEAR).
   Tan hides into leather, then sew the leather into armor for archers. Nothing ever fails.
   ========================================================= */
const CR_LIVE = true, DEX_LIVE = false;
const CR_BG = 'art/crafting/bg-crafting.webp', crLook = hide => ({ whittle: '#b9793f', hide, bg: CR_BG });
Object.assign(ITEMS, {
  leather:        { name: 'Leather', pl: 'Leather', type: 'resource', value: 15, desc: 'Tanned cowhide, soft and strong. Sew it into Leather and Studded armor.', look: { iconImg: 'art/icons/cr-leather.webp' } },
  cured_wolf:     { name: 'Cured wolf hide', type: 'resource', value: 20, rarity: 'uncommon', desc: 'Thick gray fur on soft leather. Sew it into Wolf armor.', look: { iconImg: 'art/icons/cr-wolf.webp' } },
  cured_bear:     { name: 'Cured bear hide', type: 'resource', value: 32, rarity: 'uncommon', desc: 'Heavy, warm and hard to cut. Sew it into Bear armor.', look: { iconImg: 'art/icons/cr-bear.webp' } },
  shadow_leather: { name: 'Shadow leather', pl: 'Shadow leather', type: 'resource', value: 45, rarity: 'rare', desc: 'Torn cloth soaked in ectoplasm. It swallows the light. Sew it into Shadow armor.', look: { iconImg: 'art/icons/cr-shadow.webp' } },
  needle_bone:    { name: 'Bone needle', type: 'tool', slot: 'mainHand', skill: 'crafting', req: 1, cost: 0, noSell: true, mods: {}, desc: 'Carved from a rib, by someone patient.', look: { iconImg: 'art/icons/cr-needle-bone.webp', tool: 'needle' } },
  needle_steel:   { name: 'Steel needle', type: 'tool', slot: 'mainHand', skill: 'crafting', req: 20, cost: 100, noBuy: true, rarity: 'uncommon', mods: { speed: .10 }, desc: 'Goes through bear hide like butter. Mind your thumb.', look: { iconImg: 'art/icons/cr-needle-steel.webp', tool: 'needle' } },
  needle_star:    { name: 'Starmetal needle', type: 'tool', slot: 'mainHand', skill: 'crafting', req: 60, cost: 5000, noBuy: true, rarity: 'legendary', mods: { speed: .20 }, desc: 'It leaves a tiny trail of light behind every stitch.', look: { iconImg: 'art/icons/needle-star.webp', tool: 'needle' } },
  stitch_gloves:  { name: "Stitcher's gloves", pl: "Stitcher's gloves", type: 'armor', slot: 'hands', skill: 'crafting', req: 1, cost: 0, plat: 1000, noSell: true, rarity: 'legendary', mods: { hides: 1 }, desc: 'A hundred tiny needle marks, and not one in your fingers.', look: { iconImg: 'art/icons/cr-gloves.webp' } },
  craft_hat:      { name: 'Raccoon tail hat', type: 'armor', slot: 'head', skill: 'crafting', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { xp: .10 }, from: 'Dropped by Chickens (0.1%)', desc: 'The raccoon was after the chickens. The chickens had other plans.', look: { iconImg: 'art/icons/outfit-craft-hat.webp' } },   // 0.1.119v: the user's Crafting Equipment pack; dropped once Crafting is out (CRAFT_DROPS)
  craft_apron:    { name: 'Crafting apron', type: 'armor', slot: 'body', skill: 'crafting', req: 1, cost: 0, sell: 2500, rarity: 'legendary', mods: { speed: .10 }, from: 'Dropped by Ogres (0.1%)', desc: 'One big pocket for the thread, and one more for the needle you lost.', look: { iconImg: 'art/icons/outfit-craft-apron.webp' } },
  hunter_quiver:  { name: "Hunter's Quiver", pl: "Hunter's Quivers", type: 'resource', value: 0, noSell: true, rarity: 'legendary', desc: 'Reach over your shoulder and there is always one more. Nobody has found the bottom.', look: { iconImg: 'art/icons/cr-quiver-v1.webp' } },
});
/* k, name, level, the leather it's made from, XP a leather, sell price of one leather's worth. def, acc: for each piece in CRAFT_PIECES' order */
const CRAFT_SETS = [
  { k: 'leather', name: 'Leather', lvl: 1,  mat: 'leather',        xp: 105,  v: 15, hide: 'leather', def: [1, 1, 1, 1, 2], acc: [0, 0, 0, 0, 1] },
  { k: 'studded', name: 'Studded', lvl: 10, mat: 'leather',        xp: 180,  v: 15, hide: 'leather', def: [1, 1, 2, 2, 4], acc: [1, 1, 1, 1, 2], extra: 'bar_iron' },
  { k: 'wolf',    name: 'Wolf',    lvl: 20, mat: 'cured_wolf',     xp: 350,  v: 20, hide: 'wolf',    def: [2, 2, 3, 3, 5], acc: [1, 1, 1, 2, 2] },
  { k: 'bear',    name: 'Bear',    lvl: 30, mat: 'cured_bear',     xp: 470,  v: 32, hide: 'bear',    def: [3, 3, 4, 5, 7], acc: [1, 1, 2, 2, 3] },
  { k: 'shadow',  name: 'Shadow',  lvl: 50, mat: 'shadow_leather', xp: 1150, v: 45, hide: 'shadow',  def: [4, 4, 5, 7, 11], acc: [2, 2, 3, 3, 4] },
];
const CRAFT_PIECES = [
  { p: 'vambraces', slot: 'hands', n: 1, off: 0, sw: 3, many: 1 }, { p: 'boots', slot: 'feet', n: 1, off: 2, sw: 3, many: 1 }, { p: 'hood', slot: 'head', n: 2, off: 4, sw: 5 },
  { p: 'chaps', slot: 'legs', n: 3, off: 6, sw: 7, many: 1 }, { p: 'tunic', slot: 'body', n: 5, off: 8, sw: 11 }];
const CRAFT_ACTIONS = [
  { id: 'cr_leather', name: 'Leather',         lvl: 1,  xp: 20,  drop: 'leather',        inputs: { cowhide: 1 },    look: crLook('leather') },
  { id: 'cr_wolf',    name: 'Cured wolf hide', lvl: 20, xp: 55,  drop: 'cured_wolf',     inputs: { wolf_pelt: 1 },  look: crLook('wolf') },
  { id: 'cr_bear',    name: 'Cured bear hide', lvl: 30, xp: 80,  drop: 'cured_bear',     inputs: { bear_hide: 1 },  look: crLook('bear') },
  { id: 'cr_shadow',  name: 'Shadow leather',  lvl: 50, xp: 150, drop: 'shadow_leather', inputs: { rotten_cloth: 1, ectoplasm: 1 }, look: crLook('shadow') },
].map(a => ({ ...a, group: 'Leather', base: 1, max: 1, swings: 4, dq: a.xp + CRAFT_SETS.find(s => s.mat === a.drop).xp / 2 }));   // dq: in daily quests a hide counts for half of what sewing it gives, like bars in Smithing
for (const s of CRAFT_SETS) CRAFT_PIECES.forEach((q, i) => {
  const id = `${q.p}_${s.k}`, name = `${s.name} ${q.p}`, inputs = { [s.mat]: q.n, sinew: 1, ...(s.extra ? { [s.extra]: 1 } : {}) };
  ITEMS[id] = { name, ...(q.many ? { pl: name } : {}), type: 'armor', slot: q.slot, skill: 'dexterity', req: s.lvl, noBuy: true,
    cost: 2 * Math.round(Object.entries(inputs).reduce((t, [k, n]) => t + n * (ITEMS[k]?.value || 0), 0) * 1.6),   // sells for half: what went into it x1.6, like forged gear
    rarity: s.lvl >= 50 ? 'epic' : s.lvl >= 30 ? 'rare' : s.lvl >= 10 ? 'uncommon' : 'common', mods: {}, stats: { def: s.def[i], ...(s.acc[i] ? { acc: s.acc[i] } : {}), crit: .01 },
    desc: `Part of the ${s.name} set, for archers.`, look: { iconImg: `art/icons/cr-${s.k}-${q.p}.webp`, part: s.k } };
  CRAFT_ACTIONS.push({ id: 'cr_' + id, group: 'Armor', set: s.k, name, lvl: s.lvl + q.off, base: 1, max: 1, swings: q.sw, xp: s.xp * q.n, drop: id, inputs, look: crLook(s.hide) });
});
/* what each piece is before Dexterity is out, and after (dexLinks) */
const HIDE_GEAR = {}, HIDE_WAS = {};
for (const s of CRAFT_SETS) for (const q of CRAFT_PIECES) { const id = `${q.p}_${s.k}`, it = ITEMS[id]; it.value = it.cost / 2;
  HIDE_GEAR[id] = Object.fromEntries(['type', 'slot', 'skill', 'req', 'noBuy', 'cost', 'mods', 'stats', 'desc'].map(k => [k, it[k]])); HIDE_WAS[id] = { type: 'resource', desc: `Part of the ${s.name} set, for archers. You can wear it once Dexterity comes out.` }; }
/* 0.1.113: the Hunter's Quiver. Made once (once), and only with the recipe from its side quest (recipe: SIDE_QUESTS in js/content.js). 4,000 XP after the pacing below.
   While you own it, some of your arrows and bolts come back: QUIVER_BACK by how many upgrades it has (S.quiver), QUIVER_PRICES in Platinum */
CRAFT_ACTIONS.push({ id: 'cr_quiver', group: 'Other', name: "Hunter's Quiver", lvl: 50, base: 1, max: 1, swings: 20, xp: 7080, drop: 'hunter_quiver', once: true, recipe: 'quiver', inputs: { cured_bear: 25, troll_tusk: 10, ectoplasm: 50, bar_moon: 10, gem_diamond: 1 }, look: crLook('bear') });
const FEATHER_PLAT = 500;   // 0.1.113b: the Double Feathers upgrade in the Shop (S.featherOwn)
const QUIVER_BACK = [.25, .35, .45, .55, .65, .75], QUIVER_PRICES = [250, 500, 1000, 1500, 2000];
const CRAFT_NOW = CRAFT_ACTIONS.filter(a => a.id !== 'cr_quiver');   // without what waits for Dexterity
CRAFT_ACTIONS.forEach(a => { a.xpWas = a.xp; });   // the server's limits go by this, like every other skill's
Object.assign(SKILL.crafting, { gear: 'none', gearName: 'Crafting', verb: 'Crafting', heroBase: 'art/hero/fletch-base.webp', scene: 'forge', indoor: true, fx: 'stitch', actionsLabel: 'Recipes', toolLabel: 'Needles', bareBody: true, slots: ['mainHand', 'body', 'head', 'hands'], groupOrder: ['Leather', 'Armor', 'Other'], d: 'Tan hides into leather and sew it into armor' });
const NEEDLE_RECIPE = { id: 'f_needle_steel', group: 'Tools', name: 'Steel needle', lvl: 20, base: 1, max: 1, swings: 4, xp: 1, drop: 'needle_steel', inputs: { bar_steel: 1 }, look: anvil('#ffb04a') };
/* 0.1.119w: the Starmetal needle, and two better knives for Fletching. XP and time like that metal's dagger (like) */
const TOOL_STAR = { id: 'f_needle_star', group: 'Tools', name: 'Starmetal needle', lvl: 70, base: 1, max: 1, swings: 4, xp: 1, drop: 'needle_star', inputs: { bar_star: 1 }, look: anvil('#b9a6ff'), like: 'f_dagger_star' };
const KNIFE_RECIPES = [{ id: 'f_knife_steel', group: 'Tools', name: 'Steel fletching knife', lvl: 20, base: 1, max: 1, swings: 4, xp: 1, drop: 'knife_steel', inputs: { bar_steel: 1 }, look: anvil('#ffb04a'), like: 'f_dagger_steel' }, { id: 'f_knife_star', group: 'Tools', name: 'Starmetal fletching knife', lvl: 70, base: 1, max: 1, swings: 4, xp: 1, drop: 'knife_star', inputs: { bar_star: 1 }, look: anvil('#b9a6ff'), like: 'f_dagger_star' }];
const toolIn = (r, on) => { const R = SKILL.smithing.actions, i = R.indexOf(r); if (on && i < 0) R.splice(R.findIndex(a => a.id === (r.like === 'f_dagger_star' ? 'f_dagger_star' : 'f_axe_steel')), 0, r); if (!on && i >= 0) R.splice(i, 1); };
/* Crossbow bolts, in Fletching: a log makes 15 shafts, and 15 shafts and a bar make 15 bolts. No feathers. XP and time are the same as arrows of that metal
   (copied at the end of the XP pacing below). They come out with Crafting and Dexterity */
ITEMS.fl_bolt_shafts = { name: 'Bolt shafts', pl: 'Bolt shafts', type: 'resource', value: 1, desc: 'Short, thick sticks for crossbow bolts. Add metal tips to finish them.', look: { iconImg: 'art/icons/fl-bolt-shafts.webp' } };
const BOLT_LOOK = w => ({ whittle: w, bg: 'art/fletching/bg-range.webp' });
const BOLT_ACTIONS = [{ id: 'fl_bshafts', group: 'Bolts', name: 'Bolt shafts', lvl: 1, base: 1, max: 1, swings: 2, xp: 6, drop: 'fl_bolt_shafts', qty: 15, inputs: { log_normal: 1 }, look: BOLT_LOOK('#d8b47c'), like: 'fl_shafts' }];
for (const m of FORGE_METALS) if (!m.drop) {
  const like = SKILL.fletching.actions.find(a => a.drop === 'fl_arrow_' + m.k), name = `${m.name} bolts`;
  ITEMS['fl_bolt_' + m.k] = { name, pl: name, type: 'resource', value: ITEMS['fl_arrow_' + m.k].value, rarity: ITEMS['fl_arrow_' + m.k].rarity, desc: `Heavy bolts with ${m.name.toLowerCase()} tips, for crossbows.`, look: { iconImg: `art/icons/fl-bolt-${m.k}.webp` } };
  BOLT_ACTIONS.push({ id: 'fl_b_' + m.k, group: 'Bolts', name, lvl: like.lvl, base: 1, max: 1, swings: like.swings, xp: like.xp, drop: 'fl_bolt_' + m.k, qty: 15, inputs: { fl_bolt_shafts: 15, ['bar_' + m.k]: 1 }, look: BOLT_LOOK('#c9d3dc'), like: like.id });
}
/* =========================================================
   DEXTERITY (0.1.112): bows, crossbows and ammo. It comes out together with Crafting (CR_LIVE); until then only Dev accounts see it.
   Bows are the ones Fletching has always made: craftLinks turns them from materials into weapons. A crossbow is a stock (Fletching),
   limbs (Smithing) and a crossbow string. Every shot uses one arrow or bolt, and its Attack is added to the weapon's.
   Bows and crossbows never need sharpening: the ammo is what they cost.
   ========================================================= */
const AMMO_ATK = { bronze: 2, iron: 4, steel: 6, mith: 8, ebony: 10, moon: 12, ember: 16, star: 20 };
const BOW_KINDS = {
  shortbow: { spd: 1.1, desc: 'The quickest shots of all. Uses arrows.' },
  longbow:  { spd: 1.5, critDmg: .25, desc: 'A strong pull, and its critical hits land even harder. Uses arrows.' },
  crossbow: { spd: 1.9, desc: 'Slow, very hard hits that seldom miss, and the thriftiest with ammo. Uses bolts.' },
};
/* level: [Attack of the shortbow, the longbow, the crossbow] */
const BOW_ATK = { 1: [5, 10, 14], 10: [11, 19, 28], 20: [17, 27, 41], 30: [21, 30, 46], 40: [26, 37, 58], 50: [29, 43, 68], 60: [0, 0, 90], 70: [0, 0, 115] };
const BOW_LIST = [['fl_shortbow', 'fl_longbow', 1, 'normal'], ['fl_oak_bow', 'fl_oak_longbow', 10, 'oak'], ['fl_willow_short', 'fl_willow_bow', 20, 'willow'], ['fl_maple_short', 'fl_maple_bow', 30, 'maple'], ['fl_spruce_short', 'fl_spruce_bow', 40, 'spruce'], ['fl_yew_short', 'fl_yew_bow', 50, 'yew']];
const bowStats = (kind, L) => ({ atk: BOW_ATK[L][['shortbow', 'longbow', 'crossbow'].indexOf(kind)], ...(BOW_KINDS[kind].critDmg ? { critDmg: BOW_KINDS[kind].critDmg } : {}), ...(kind === 'crossbow' ? { acc: Math.round(.1 * (5 + 3.5 * (L - 1))) } : {}) });   // a crossbow adds about 10% to the Accuracy you have when you can use it
const BOW_GEAR = {};   // what each bow becomes once it's a weapon
BOW_LIST.forEach(([s, l, L, wood]) => [[s, 'shortbow'], [l, 'longbow']].forEach(([id, kind]) => {
  BOW_GEAR[id] = { type: 'weapon', slot: 'mainHand', skill: 'dexterity', req: L, cost: ITEMS[id].value * 2, noBuy: true, spd: BOW_KINDS[kind].spd, wkind: kind, twoHand: true, mods: {}, stats: bowStats(kind, L), desc: BOW_KINDS[kind].desc, wood };
}));
const BOW_WAS = Object.fromEntries(Object.keys(BOW_GEAR).map(id => [id, { type: ITEMS[id].type, desc: ITEMS[id].desc }]));
const AMMO_WAS = {}, AMMO_DESC = {};
for (const e of ['arrow', 'bolt']) ITEMS[`fl_${e}_ebony`] = { name: `Ebony ${e}s`, pl: `Ebony ${e}s`, type: 'resource', value: 12, rarity: 'rare', found: 'Found in the Ebony Castle', desc: `Black ${e}s the castle guards carry. They can't be made.`, look: { iconImg: `art/icons/fl-${e}-ebony.webp` } };
for (const k in AMMO_ATK) for (const e of ['arrow', 'bolt']) { const id = `fl_${e}_${k}`; AMMO_WAS[id] = ITEMS[id].desc; AMMO_DESC[id] = `${e === 'arrow' ? 'For shortbows and longbows' : 'For crossbows'}. Adds ${AMMO_ATK[k]} Attack to every shot.${k === 'ebony' ? ' Can\'t be made, only found.' : ''}`; }
/* the first bows and leather, from before Fletching: never given out again */
['bow_training', 'bow_oak', 'bow_willow', 'bow_maple', 'dex_vest', 'dex_scout', 'dex_cap'].forEach(id => { ITEMS[id].soon = true; });
/* wood, level, XP before the pacing below */
const STOCKS = [['normal', 'Normal', 1, 130], ['oak', 'Oak', 10, 315], ['willow', 'Willow', 20, 480], ['maple', 'Maple', 30, 725], ['spruce', 'Spruce', 40, 880], ['yew', 'Yew', 50, 965], ['cedar', 'Cedar', 60, 1085], ['redwood', 'Redwood', 70, 1240]];
const XBOWS = [['bronze', 'normal', 305], ['iron', 'oak', 755], ['steel', 'willow', 1150], ['mith', 'maple', 1740], ['ebony', 'spruce', 2110], ['moon', 'yew', 2310], ['ember', 'cedar', 2600], ['star', 'redwood', 2980]];
const XBOW_ACTIONS = [], LIMB_RECIPES = [];
for (const [w, name, L, xp] of STOCKS) {
  ITEMS['fl_stock_' + w] = { name: `${name} stock`, type: 'resource', value: Math.round(ITEMS['log_' + w].value * 2 * 1.3), rarity: ITEMS['log_' + w].rarity, desc: 'The body of a crossbow. Add limbs and a crossbow string.', look: { iconImg: `art/icons/fl-stock-${w}.webp` } };
  XBOW_ACTIONS.push({ id: 'fl_st_' + w, group: 'Crossbows', name: `${name} stock`, lvl: L, base: 1, max: 1, swings: 3, xp, drop: 'fl_stock_' + w, inputs: { ['log_' + w]: 2 }, look: BOLT_LOOK('#b88850') });
}
for (const [k, wood, xp] of XBOWS) {
  const m = FORGE_METALS.find(x => x.k === k), L = m.req, bar = ITEMS['bar_' + k]?.value ?? ITEMS.bar_mith.value * 1.3;
  ITEMS['limbs_' + k] = { name: `${m.name} limbs`, pl: `${m.name} limbs`, type: 'resource', value: Math.round(bar * 2 * 1.6), rarity: ITEMS['bar_' + k]?.rarity, ...(k === 'ebony' ? { found: 'Found in the Ebony Castle', rarity: 'epic' } : {}), desc: k === 'ebony' ? 'The arms of a crossbow, black and unbending. Fit them to a Spruce stock.' : 'The arms of a crossbow. Fit them to a stock with a crossbow string.', look: { iconImg: `art/icons/limbs-${k}.webp` } };
  const inputs = { ['fl_stock_' + wood]: 1, ['limbs_' + k]: 1, cross_string: 1 };
  ITEMS['xbow_' + k] = { name: `${m.name} crossbow`, type: 'weapon', slot: 'mainHand', skill: 'dexterity', req: L, noBuy: true, spd: BOW_KINDS.crossbow.spd, wkind: 'crossbow', twoHand: true, rarity: ITEMS['sword_' + k].rarity, mods: {}, stats: bowStats('crossbow', L),
    cost: 2 * Math.round(Object.keys(inputs).reduce((t, id) => t + (ITEMS[id]?.value || 0), 0) * 1.2), desc: BOW_KINDS.crossbow.desc, look: { iconImg: `art/icons/xbow-${k}.webp` } };
  XBOW_ACTIONS.push({ id: 'fl_x_' + k, group: 'Crossbows', name: `${m.name} crossbow`, lvl: L, base: 1, max: 1, swings: 7, xp, drop: 'xbow_' + k, inputs, look: BOLT_LOOK('#c9d3dc') });
  if (!m.drop) LIMB_RECIPES.push({ id: 'f_limbs_' + k, group: 'Weapons', name: `${m.name} limbs`, lvl: L, drop: 'limbs_' + k, inputs: { ['bar_' + k]: 2 }, look: RECIPES.find(a => a.id === 'f_sword_' + k).look, like: 'f_sword_' + k, base: 1, max: 1, swings: 4, xp: 1 });
}
const XSTRING = { id: 'fl_xstring', group: 'Strings', name: 'Crossbow string', lvl: 1, base: 1, max: 1, swings: 4, xp: 1, drop: 'cross_string', inputs: { sinew: 2 }, look: BOLT_LOOK('#b88850') };   // twice a bow string's sinew, time and XP
XBOW_ACTIONS.sort((a, b) => a.lvl - b.lvl);   // each stock right before its crossbow
/* who carries ammo */
const AMMO_DROPS = [['goblin', 'fl_arrow_bronze', .25], ['ogre', 'fl_arrow_steel', .25], ['troll', 'fl_arrow_mith', .25], ['eb_knight', 'fl_arrow_ebony', .2], ['eb_knight', 'fl_bolt_ebony', .2]].map(([m, id, p]) => [m, { id, p, amt: [1, 1, 1] }]);
Object.assign(SKILL.dexterity, { bareBody: true, slots: ['mainHand', 'head', 'body', 'legs', 'hands', 'feet'], hitSfx: 'arrow', heroRect: [36, 71, 148], gearName: 'Dexterity', d: 'Fighting from afar with bows and crossbows. Raises Accuracy and crit chance' });
/* Dexterity on or off (craftLinks) */
function dexLinks(on) {
  SKILL.dexterity.soon = !on;
  for (const id in BOW_GEAR) { const it = ITEMS[id]; if (on) Object.assign(it, BOW_GEAR[id]); else { for (const k in BOW_GEAR[id]) delete it[k]; Object.assign(it, BOW_WAS[id]); } }
  for (const id in HIDE_GEAR) { const it = ITEMS[id]; if (on) Object.assign(it, HIDE_GEAR[id]); else { for (const k in HIDE_GEAR[id]) delete it[k]; Object.assign(it, HIDE_WAS[id]); } }
  for (const id in AMMO_WAS) ITEMS[id].desc = (on ? AMMO_DESC : AMMO_WAS)[id];
  const F = SKILL.fletching.actions, fb = F.indexOf(BOLT_ACTIONS[0]); if (on && fb < 0) F.push(...BOLT_ACTIONS); if (!on && fb >= 0) F.splice(fb, BOLT_ACTIONS.length);
  const at = F.indexOf(XBOW_ACTIONS[0]); if (on && at < 0) F.push(...XBOW_ACTIONS); if (!on && at >= 0) F.splice(at, XBOW_ACTIONS.length); { const i = F.indexOf(XSTRING); if (on && i < 0) F.splice(F.findIndex(a => a.id === 'fl_string') + 1, 0, XSTRING); if (!on && i >= 0) F.splice(i, 1); }
  const R = SKILL.smithing.actions; for (const r of LIMB_RECIPES) { const i = R.indexOf(r); if (on && i < 0) R.splice(R.findIndex(a => a.id === r.like) + 1, 0, r); if (!on && i >= 0) R.splice(i, 1); }
  for (const [m, e] of [...AMMO_DROPS, ...DUN_FOES.map(f => [f.id, f.limbs])]) { const X = foeById(m).extra, i = X.indexOf(e); if (on && i < 0) X.push(e); if (!on && i >= 0) X.splice(i, 1); }
}
/* everything Crafting changes in other skills: the needles in Smithing, more Torn cloth, and the Hide stall */
/* New outfit pieces (0.1.119o): the Fishing vest (a place to wear it, and the Wraith that drops it) and gloves for every skilling skill, Logging first. Only developers until GEAR_LIVE */
const GEAR_LIVE = true, NEW_GLOVES = { logging: 'wood_gloves', mining: 'mine_gloves', cooking: 'cook_gloves', pickpocketing: 'pick_gloves' }, VEST_DROP = { id: 'fish_vest', p: .001 }, APRON_DROP = { id: 'fletch_apron', p: .001 }, JEWEL_DROP = { id: 'jewel_apron', p: .001 };
function gearLinks(on) {
  for (const sk in NEW_GLOVES) { const l = SKILL[sk].slots ||= ['mainHand', 'body', 'head'], i = l.indexOf('hands'); if (on && i < 0) l.push('hands'); if (!on && i >= 0) l.splice(i, 1); if (on) delete ITEMS[NEW_GLOVES[sk]].later; else ITEMS[NEW_GLOVES[sk]].later = 1; }
  const F = SKILL.fishing.slots, X = MONSTERS.find(m => m.id === 'wraith').extra, i = F.indexOf('body'), j = X.indexOf(VEST_DROP);
  ITEMS.fish_vest.from = 'Dropped by Wraiths (0.1%)'; SKILL.fishing.bareBody = true;   // it can be taken off again
  if (on && i < 0) F.splice(F.indexOf('head') + 1, 0, 'body'); if (!on && i >= 0) F.splice(i, 1);
  if (on && j < 0) X.splice(X.length - 1, 0, VEST_DROP); if (!on && j >= 0) X.splice(j, 1);
  KNIFE_RECIPES.forEach(r => { toolIn(r, on); if (on) delete ITEMS[r.drop].soon; else ITEMS[r.drop].soon = true; });
  const A = SKILL.fletching.slots, Y = MONSTERS.find(m => m.id === 'skeleton').extra, a = A.indexOf('body'), b = Y.indexOf(APRON_DROP);   // the Fletcher's apron
  ITEMS.fletch_apron.from = 'Dropped by Skeletons (0.1%)'; SKILL.fletching.bareBody = true;
  if (on && a < 0) A.splice(1, 0, 'body'); if (!on && a >= 0) A.splice(a, 1);
  if (on && b < 0) Y.push(APRON_DROP); if (!on && b >= 0) Y.splice(b, 1);
  const J = SKILL.jewel.slots, G = MONSTERS.find(m => m.id === 'giant').extra, c = J.indexOf('body'), d = G.indexOf(JEWEL_DROP);   // the Jeweler's apron
  SKILL.jewel.bareBody = true; if (on && c < 0) J.push('body'); if (!on && c >= 0) J.splice(c, 1);
  if (on && d < 0) G.push(JEWEL_DROP); if (!on && d >= 0) G.splice(d, 1);
}
/* More to steal from (0.1.119x, the user's NPCs and Market Stalls). Only developers until PICK_LIVE. The Farmer and the Seed stall wait for Farming, like the Potion stall for Alchemy.
   XP and chances are final numbers (nothing above tunes them): the Jewelry stall and the Noblewoman pay a little more than what comes before them, and about what Fishing pays at the same level.
   st: the stall's picture in the storybook look. At release: the quests 'Soft hands' and 'Ask him the time' still say Townsman */
const PICK_LIVE = true, MARKS_WAS = [...MARKS], FOLK = { name: 'Townsfolk', doing: 'Pickpocketing the Townsfolk', steal: 'the Townsfolk' }, MAN = { name: 'Townsman', doing: 'Pickpocketing the Townsman', steal: 'the Townsman' };
const MARKS_MORE = {
  pp_farmer: { id: 'pp_farmer', name: 'Farmer', steal: 'the Farmer', soon: true, lvl: 15, note: 'Coins and farm goods. Opens with Farming', look: { mark: 'art/pick/townsman.webp', bg: PICK_BG } },
  pp_seed: { id: 'pp_seed', name: 'Seed stall', steal: 'the Seed stall', soon: true, lvl: 25, note: 'Steal seeds. Opens with Farming', look: { stall: 'art/pick/stall-food.webp', st: 'seed', bg: PICK_BG } },
  pp_jewel: { id: 'pp_jewel', name: 'Jewelry stall', doing: 'Stealing from the Jewelry stall', steal: 'the Jewelry stall', lvl: 55, base: .625, max: .875, swings: 7, xp: 225, drop: 'coin', range: [20, 50], gives: 'jewelry', look: { stall: 'art/pick/stall-gem.webp', st: 'jewelry', bg: PICK_BG },
    extra: [{ id: 'jw_ring_silver_opal', p: 1 / 6 }, { id: 'jw_amulet_silver_opal', p: 1 / 10 }, { id: 'jw_ring_gold_opal', p: 1 / 12 }, { id: 'jw_ring_silver_sapphire', p: 1 / 20 }, { id: 'jw_amulet_gold_opal', p: 1 / 25 }, { id: 'jw_ring_gold_sapphire', p: 1 / 40 }] },   // about 2 in 5 gives a piece
  pp_noble: { id: 'pp_noble', name: 'Noblewoman', doing: 'Pickpocketing the Noblewoman', steal: 'the Noblewoman', lvl: 60, base: .594, max: .856, swings: 8, xp: 305, drop: 'coin', range: [65, 150], gives: 'the finest jewelry', look: { mark: 'art/pick/merchant.webp', bg: PICK_BG },
    extra: [{ id: 'jw_ring_gold_ruby', p: 1 / 300 }, { id: 'jw_amulet_gold_ruby', p: 1 / 500 }, { id: 'jw_ring_gold_diamond', p: 1 / 1000 }, { id: 'jw_amulet_gold_diamond', p: 1 / 2000 }] },
};
for (const k in MARKS_MORE) if (MARKS_MORE[k].xp) MARKS_MORE[k].xpWas = MARKS_MORE[k].xp;
function pickLinks(on) {
  Object.assign(MARKS_WAS[0], on ? FOLK : MAN);
  const more = Object.values(MARKS_MORE), at = more.filter(m => !m.soon).map(m => m.lvl);   // the ones you can steal from take the place of a 'Coming soon' at their level
  MARKS.splice(0, MARKS.length, ...(on ? [...MARKS_WAS.filter(m => !(/^pp_soon/.test(m.id) && at.includes(m.lvl))), ...more].sort((a, b) => a.lvl - b.lvl) : MARKS_WAS));
}
const CRAFT_DROPS = [['chicken', { id: 'craft_hat', p: .001 }], ['ogre', { id: 'craft_apron', p: .001 }]];   // the Crafting outfit
/* on: Crafting. dex: Dexterity too */
function craftLinks(on, dex = on) {
  for (const [m, e] of CRAFT_DROPS) { const X = MONSTERS.find(x => x.id === m).extra, i = X.indexOf(e); if (on && i < 0) X.push(e); if (!on && i >= 0) X.splice(i, 1); }
  gearLinks(on || GEAR_LIVE); pickLinks(on || PICK_LIVE);
  if (on) SKILL.crafting.actions = dex ? CRAFT_ACTIONS : CRAFT_NOW; else delete SKILL.crafting.actions;
  const R = SKILL.smithing.actions, at = R.indexOf(NEEDLE_RECIPE); if (on && at < 0) R.splice(R.findIndex(a => a.id === 'f_axe_steel'), 0, NEEDLE_RECIPE); if (!on && at >= 0) R.splice(at, 1); toolIn(TOOL_STAR, on);
  const Z = MONSTERS.find(m => m.id === 'zombie').extra.find(e => e.id === 'rotten_cloth');
  Z.p = on ? .6 : .4;
  MARKS.find(m => m.id === 'pp_leather').soon = !on;
  dexLinks(dex);
  if (typeof colLinks === 'function') colLinks();   // the Collection Log's list
}


/* =========================================================
   DUNGEONS (0.1.101): the Ebony Castle. Five rooms, a few knights in each and the king in the last, over and over until
   you stop or are knocked out (then you start again from the first room). S.dun = { room, k: beaten in this room, hp: what the
   one you're fighting has left }.
   For the rest of the game the castle is one "monster" (CASTLE): its name, health, drops and scene are whatever you're facing now.
   Its counter (stats.targets.ebony) counts finished runs; the knights and the king are counted under their own ids.
   lvl on the castle is what it takes to go in; lvl on the knights and king is how strong they are.
   ========================================================= */
const EBONY_GEAR = [...WEAPONS, ...ARMOR].map(p => `${p.p}_ebony`);   // any piece, each as likely
const ebonyP = p => EBONY_GEAR.map(id => ({ id, p: p / EBONY_GEAR.length }));
const DUN_FOES = [
  { id: 'eb_knight', stage: 'ebony', name: 'Ebony Knight', lvl: 38, hp: 300, xp: 950, evade: 85, hit: 20, spd: 2.2, drop: 'bones', ebony: 1 / 500, extra: [{ id: 'coal', p: .25 }, { id: 'bar_steel', p: .1 }, { id: 'gem_ruby', p: .02 }, ...ebonyP(1 / 500)],
    look: { monster: 'eb_knight', sheet: 'art/monsters/ebony-knight.webp', box: [197, 21.2, 200], fit: [68, 139, 351], top: 74, hitFrame: 2 } },
  { id: 'eb_king', stage: 'ebony', name: 'Ebony King', lvl: 45, hp: 2600, xp: 8000, evade: 90, hit: 45, spd: 3.0, drop: 'coin', range: [1500, 3000], flat: true, ebony: 1 / 20, extra: [{ id: 'giant_bones', p: 1 }, { id: 'bar_mith', p: .5 }, { id: 'whet_diamond', p: .2 }, { id: 'gem_diamond', p: .05 }, ...ebonyP(1 / 20)],
    look: { monster: 'eb_king', sheet: 'art/monsters/ebony-king.webp', box: [197, 21.2, 200], fit: [75, 72, 439], top: 48, hitFrame: 2 } },
];
const DUN_ROOMS = [
  { name: 'Gatehouse Approach', foe: 'eb_knight', n: 3, bg: 'art/dungeon/ebony-1.webp' },
  { name: 'Inner Courtyard',    foe: 'eb_knight', n: 3, bg: 'art/dungeon/ebony-2.webp' },
  { name: 'Guard Armory',       foe: 'eb_knight', n: 4, bg: 'art/dungeon/ebony-3.webp' },
  { name: 'Grand Gallery',      foe: 'eb_knight', n: 4, bg: 'art/dungeon/ebony-4.webp' },
  { name: 'Throne Room',        foe: 'eb_king',   n: 1, bg: 'art/dungeon/ebony-5.webp' },
];
DUN_FOES.forEach(f => { f.limbs = { id: 'limbs_ebony', p: f.ebony / EBONY_GEAR.length }; });   // each as rare as any one piece of Ebony gear
const foeOf = r => DUN_FOES.find(f => f.id === r.foe);
DUN_ROOMS.forEach(r => { r.look = { ...foeOf(r).look, bg: r.bg }; });
const dunAt = () => { let i = 0; try { i = S.dun?.room | 0; } catch (e) {} return DUN_ROOMS[i] || DUN_ROOMS[0]; };   // (S isn't there yet while the game starts)
const dunFoe = () => foeOf(dunAt());
const CASTLE = { id: 'ebony', dun: true, stage: 'ebony', lvl: 30, best: 40, title: 'The Ebony Castle' };
/* ---------- THE PACE OF THE GAME (0.1.109) ----------
   How much of its old XP everything gives, by the level it opens at (straight lines between the points). To make the whole game
   faster or slower, change these and nothing else. The first ten levels stay about as quick as they were; from level 50 on,
   levels take about 2.5 to 3 times as long. The points are fitted so a new tree, rock, fish, target or recipe that used to beat
   the one before it still does. Logging and Mining take about 170 hours to level 80 with plain tools, about half that with good gear.
   Smithing goes by metal. Fights were already the slowest, so they slow down less.
   xpWas: what it gave before, which the server's limits still go by for now (functions/rules.js) */
const PACE = {
  logging:       [[1, 1], [20, .5], [30, .445], [40, .395], [50, .375], [60, .36], [70, .33]],
  mining:        [[1, 1], [10, .62], [20, .51], [30, .445], [50, .437], [60, .39], [70, .33]],
  fishing:       [[1, 1], [5, .96], [10, .78], [15, .64], [20, .57], [25, .525], [30, .475], [40, .415]],
  pickpocketing: [[1, 1], [5, .95], [10, .82], [20, .61], [40, .4]],
  cooking:       [[1, 1], [5, .96], [10, .8], [15, .64], [20, .55], [22, .525], [25, .51], [30, .46], [40, .415]],
  fletching:     [[1, 1], [5, .96], [10, .84], [15, .69], [20, .62], [25, .56], [30, .45], [35, .395], [40, .39], [45, .38], [50, .37], [55, .34], [70, .33]],
  arrows:        [[1, 1], [10, .75], [20, .56], [30, .46], [50, .38], [60, .36], [70, .34]],   // always a bit under the bows
  faith:         [[1, 1], [5, .96], [15, .7], [30, .51], [35, .44], [45, .36]],
  jewel:         [[1, .9], [5, .8], [10, .65], [15, .55], [20, .47], [25, .42], [30, .4]],
  combat:        [[1, 1], [10, 1], [20, .85], [40, .65], [50, .6]],
};
/* 0.1.110: level 80 went from about 140 hours to about 210 for most skills, so that a cap of 90, 100, 110 and 120 can come later.
   Every action in a skill is slowed by the same amount: tiers are only 2-4% apart, so slowing some more than others would make old ones better.
   Smithing was the fastest (slowed more) and Cooking the slowest (hardly slowed). Crafting takes about 230 hours. xpWas stays what it was */
const PACE2 = { logging: .667, mining: .667, fishing: .75, pickpocketing: .667, cooking: .92, fletching: .667, smithing: .55, faith: .667, jewel: .667, crafting: .565, combat: DEX_LIVE ? .445 : .667 };   // fights slow down by another third when Dexterity comes out: Strength alone about 230 hours to 80, Dexterity about 150 plus its ammo
/* Quick start: a new skill keeps the old speed until level 20, then the bonus fades out by level 35 (added to your other XP bonuses, see mods in js/state.js) */
const QUICK_FULL = 20, QUICK_END = 35;
const quickAt = (sk, L) => L >= QUICK_END ? 0 : Math.min(.5, 1 / (PACE2[SKILL[sk]?.group === 'combat' ? 'combat' : sk] || 1) - 1) * Math.min(1, (QUICK_END - L) / (QUICK_END - QUICK_FULL));
const PACE_METAL = { bronze: 1, iron: .75, steel: .62, mith: .52, moon: .44, ember: .34, star: .33 };
const paceAt = (sk, L) => { const P = PACE[sk]; for (let i = 1; i < P.length; i++) if (L <= P[i][0]) { const [a, x] = P[i - 1], [b, y] = P[i]; return x + (y - x) * (L - a) / (b - a); } return P[P.length - 1][1]; };
{ const slow = (a, k) => { if (!(a.xp > 0)) return; a.xpWas = a.xp; a.xp = Math.max(1, Math.round(a.xp * k)); };
  for (const s of SKILLS) if (s.actions && PACE[s.id]) s.actions.forEach(a => slow(a, paceAt(a.group === 'Arrows' ? 'arrows' : s.id, a.lvl || 1)));
  /* 0.1.109e: 20x XP a gem (0.1.90f) was for when only Mining had them. The Gem stall gives about 15x as many, so a gem gives about a third of that now (level 80 in about 140 hours), about as fast as Smithing and Fletching with the gathering counted */
  JEWEL_ACTIONS.forEach(a => { a.xp = Math.max(1, Math.round(a.xp * .336)); });
  RECIPES.forEach(a => slow(a, PACE_METAL[a.id.split('_').pop()] ?? PACE_METAL.mith));   // Silver and Gold bars: like Mithril's
  [...MONSTERS, ...DUN_FOES].forEach(m => slow(m, paceAt('combat', m.lvl)));
  /* 0.1.109d: Silver and Gold still gave the little XP they had when they were only for selling. Now they're close to Mithril's (never better than the best ore for your level) */
  const act = (sk, id) => SKILL[sk].actions.find(a => a.id === id);
  for (const [sk, id, xp] of [['mining', 'silver', 83], ['mining', 'gold', 200], ['smithing', 'r_silver', 90], ['smithing', 'r_gold', 110]]) { const a = act(sk, id); a.xp = xp; a.xpWas = Math.max(a.xpWas || 0, xp); }
  /* What a bar counts for in daily quests: most Smithing XP comes from forging, so a bar brings half of forging a one-bar piece with it */
  for (const a of SKILL.smithing.actions) if (a.group === 'Bars') { const m = a.id.split('_').pop(), d = act('smithing', 'f_dagger_' + (m === 'silver' || m === 'gold' ? 'mith' : m)); if (d) a.dq = a.xp + Math.round(d.xp / 2); }
  /* 0.1.110: daily quests keep paying what they did before (dq) */
  const slow2 = (a, k) => { if (!(a.xp > 0)) return; a.dq ||= a.xp; a.xp = Math.max(1, Math.round(a.xp * k)); };
  for (const s of SKILLS) if (s.actions && s.group !== 'combat' && PACE2[s.id]) s.actions.forEach(a => slow2(a, PACE2[s.id]));
  if (!SKILL.crafting.actions) CRAFT_ACTIONS.forEach(a => slow2(a, PACE2.crafting));   // (while it's hidden, it isn't in the skills yet)
  if (!SKILL.smithing.actions.includes(NEEDLE_RECIPE)) slow2(NEEDLE_RECIPE, 1);
  { const k = act('smithing', 'f_dagger_steel'); for (const p of ['xp', 'xpWas', 'dq', 'swings']) NEEDLE_RECIPE[p] = k[p]; }
  for (const a of [TOOL_STAR, ...KNIFE_RECIPES]) { const k = act('smithing', a.like); for (const p of ['xp', 'xpWas', 'dq', 'swings']) a[p] = k[p]; }
  { const k = act('fletching', 'fl_string'); for (const p of ['xp', 'xpWas', 'dq', 'swings']) XSTRING[p] = k[p] * 2; }
  for (const a of BOLT_ACTIONS) { const k = act('fletching', a.like); for (const p of ['xp', 'xpWas', 'dq', 'swings']) a[p] = k[p]; }
  for (const a of XBOW_ACTIONS) if (!a.xpWas) { slow(a, paceAt('fletching', a.lvl)); slow2(a, PACE2.fletching); }
  for (const a of LIMB_RECIPES) { const k = act('smithing', a.like); for (const p of ['xp', 'xpWas', 'dq', 'swings', 'base', 'max']) a[p] = k[p]; }
  [...MONSTERS, ...DUN_FOES].forEach(m => slow2(m, PACE2.combat)); }
/* 0.1.105: dungeons the Rankings count clears for. id: the counter in stats.targets (Rankings field c_<id>); xp: what one clear gives. A new dungeon is one more line here */
const CLEARS = [{ id: 'ebony', name: 'Ebony Castle', pic: 'art/icons/dungeon-ebony-v1.webp', lvl: CASTLE.lvl, xp: DUN_ROOMS.reduce((t, r) => t + foeOf(r).xp * r.n, 0) }];
for (const k of ['name', 'hp', 'xp', 'evade', 'hit', 'spd', 'drop', 'range', 'flat', 'extra']) Object.defineProperty(CASTLE, k, { enumerable: true, get: () => dunFoe()[k] });
Object.defineProperty(CASTLE, 'mlvl', { get: () => dunFoe().lvl });
Object.defineProperty(CASTLE, 'look', { get: () => dunAt().look });
MONSTERS.push(CASTLE);
STAGES.push({ id: 'ebony', dungeon: true, name: CASTLE.title, lv: '30+', bg: DUN_ROOMS[0].bg, song: { id: 'knights', name: "Knight's Castle", src: 'music/knights-castle.mp3' } });
const foeById = id => id === 'ebony' ? dunFoe() : MONSTERS.find(m => m.id === id) || DUN_FOES.find(m => m.id === id);
/* 0.1.112a: Wolf meat gives 2 Sinew from level 15, Bear meat 3 from level 35. (Set here, after the XP is worked out: recipes at the same level share their XP, so moving them earlier would change others too) */
{ const F = SKILL.fletching.actions, at = id => F.find(a => a.id === id); Object.assign(at('fl_sinew_wolf'), { lvl: 15, qty: 2 }); Object.assign(at('fl_sinew_bear'), { lvl: 35, qty: 3 });
  const s = F.splice(F.indexOf(at('fl_string')), 1)[0]; F.splice(F.indexOf(at('fl_sinew')) + 1, 0, s); }   // Bow string before them: it's level 1
craftLinks(CR_LIVE, DEX_LIVE);   // (here, once the XP pacing and the castle are set up)
