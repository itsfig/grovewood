/* =========================================================
   DRAWING
   SVG for the scene (trees, the character) and item icons.
   The character is built in layers from the equipped items'
   `look`, so new gear shows up without new drawing code.
   ========================================================= */
if (navigator.userAgent === 'server') Object.assign(globalThis, { actHas: () => false, actSpot: () => null, actWon: null, warHit: null });   // the server plays without the animations in js/acts.js

/* ---------- scenery: one backdrop per skill (SKILLS[].scene) ----------
   Scenes are drawn from x=-360 to x=720 (three screens wide) so the
   full-screen view can show more of the world on both sides. */
const XL = -360, XW = 1080;
/* Smooth rolling hill through the given points, filled down to the bottom */
function hill(pts, col, extra = '') {
  let d = `M${XL} 240V${pts[0][1]}L${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i], [nx, ny] = pts[i + 1]; d += `Q${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}`; }
  const last = pts[pts.length - 1];
  return `<path d="${d}L${last[0]} ${last[1]}V240H${XL}Z" fill="${col}"${extra}/>`;
}
const row = (step, ys) => ys.map((y, i) => [XL + i * step, y]);
function pines(step, base, hMin, hVar, col, skip) {
  let o = '';
  for (let i = 0, x = XL - 12; x < XL + XW + 12; i++, x += step) {
    if (skip && x > skip[0] && x < skip[1]) continue;
    const h = hMin + (i * 37) % hVar, w = h * .36;
    o += `<path d="M${x} ${base}l${w} -${h} ${w} ${h}z"/>`;
  }
  return `<g fill="${col}">${o}</g>`;
}
const SKY = id => `<rect x="${XL}" y="-240" width="${XW}" height="480" fill="url(#${id})"/>`;   // reaches above the scene for taller views
const GROUND = (c, top) => `<rect x="${XL}" y="200" width="${XW}" height="40" fill="${c}"/><rect x="${XL}" y="200" width="${XW}" height="4" fill="${top}"/>`;
const CLOUDS = `<g class="cloud" fill="#fff" opacity=".85">${[[-260, 30], [50, 40], [150, 24], [430, 36], [610, 22]].map(([x, y], i) =>
  i % 2 ? `<ellipse cx="${x}" cy="${y}" rx="20" ry="6"/>` : `<ellipse cx="${x}" cy="${y}" rx="28" ry="9"/><ellipse cx="${x + 18}" cy="${y - 7}" rx="18" ry="9"/>`).join('')}</g>`;

/* Small moving things that make each place feel alive */
const BIRDS = `<g fill="none" stroke="#3d4a4a" stroke-width="1.6" stroke-linecap="round"><path class="bird b1" d="M0 0q4-4 8 0q4-4 8 0"/><path class="bird b2" d="M0 0q3-3 6 0q3-3 6 0"/></g>`;
const LEAVES = [[-260, 2, '#b8862f'], [-120, 7, '#7fae4a'], [90, 0, '#7fae4a'], [180, 3, '#c9a03a'], [250, 6, '#6f9a3f'], [320, 9, '#b8862f'], [460, 4, '#6f9a3f'], [620, 8, '#c9a03a']]
  .map(([x, d, c]) => `<ellipse class="leaf" style="--x:${x}px;animation-delay:-${d}s" cx="0" cy="0" rx="3.2" ry="1.8" fill="${c}"/>`).join('');
const DUST = [[0, 0], [1, 9], [2, 18], [0, 24]].map(([i, d]) => `<ellipse class="dust" style="--y:${206 + i * 9}px;animation-delay:-${d}s" cx="0" cy="0" rx="${10 + i * 4}" ry="3" fill="#e8d2a2"/>`).join('');
const MOTES = (c, n) => Array.from({ length: n }, (_, i) => `<circle class="mote" style="--x:${XL + 40 + i * (XW - 80) / n + (i * 37) % 30}px;animation-delay:-${(i * 1.7) % 9}s" cx="0" cy="0" r="${i % 3 ? 1.2 : 1.8}" fill="${c}"/>`).join('');
const AMBIENT = { river: BIRDS, meadow: BIRDS, forest: BIRDS + LEAVES, arena: BIRDS + DUST, cave: MOTES('#d8cbb0', 10), forge: MOTES('#ffb347', 12) };   // 0.1.70: fewer specks, about the same look, much less work for phones

/* Night sky, shown by the real clock (see rTime in ui.js) */
const STARS = [[30,22],[62,48],[96,16],[128,40],[160,12],[196,34],[230,18],[262,46],[288,10],[330,28],[46,76],[140,70],[214,64],[344,62],
  [-330,30],[-280,58],[-230,14],[-170,44],[-110,20],[-50,60],[390,40],[440,16],[500,52],[560,24],[620,48],[680,18],[-200,80],[520,78]]
  .map(([x, y], i) => `<circle class="star" style="animation-delay:-${i * .7}s" cx="${x}" cy="${y}" r="${i % 3 ? 1 : 1.5}" fill="#fff"/>`).join('');
const MOON = `<circle cx="300" cy="42" r="13" fill="#f6f1d8" style="filter:drop-shadow(0 0 6px #f6f1d8)"/><circle cx="295" cy="38" r="2.5" fill="#e0dabd"/><circle cx="304" cy="47" r="1.8" fill="#e0dabd"/>`;

const tinyPine = (x, base, h) => `<path d="M${x} ${base}l${h * .4} -${h} ${h * .4} ${h}z"/>`;
const SCENES = {
  meadow: `<defs><linearGradient id="skyM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd0e8"/><stop offset="1" stop-color="#e6f3d0"/></linearGradient></defs>
    ${SKY('skyM')}<circle class="sun" cx="306" cy="38" r="18" fill="#fff4c2"/>${CLOUDS}
    ${hill(row(60, [158, 146, 160, 144, 156, 150, 170, 140, 158, 150, 148, 155, 160, 150, 162, 146, 156, 142, 158]), '#9cc98a')}
    <g fill="#5e9a5a">${[[-220, 26], [-200, 20], [-90, 24], [30, 26], [48, 20], [300, 28], [318, 20], [430, 24], [450, 18], [600, 26]].map(([x, h]) => tinyPine(x, 162, h)).join('')}</g>
    ${hill(row(90, [180, 172, 184, 176, 186, 172, 182, 176, 178, 184, 172, 182, 176]), '#7db36d')}
    ${GROUND('#6a9e52', '#83b866')}`,
  /* Logging: a pine forest clearing with light falling through the trees */
  forest: `<defs><linearGradient id="skyF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a7d6c2"/><stop offset="1" stop-color="#eaf2d2"/></linearGradient></defs>
    ${SKY('skyF')}
    ${pines(20, 160, 58, 26, '#86b394')}
    <g fill="#fff" opacity=".2"><path d="M262 0h28L178 210h-42z"/><path d="M308 0h16L236 210h-26z"/><path d="M-120 0h22L-190 210h-34z"/><path d="M560 0h24L480 210h-36z"/></g>
    ${pines(30, 186, 74, 34, '#4f8a5a', [150, 210])}
    ${hill(row(90, [186, 180, 190, 182, 190, 178, 188, 182, 184, 188, 180, 186, 182]), '#5f9a4e')}
    ${GROUND('#4f8a42', '#6aa856')}
    <g fill="#4a3424">${[-300, -150, -6, 348, 500, 660].map(x => `<rect x="${x}" y="0" width="20" height="212"/>`).join('')}</g>
    <g fill="#3f7a3a"><path d="M20 212q6-16 14-18q-4 8-6 18zM34 212q2-14 12-16q-6 8-8 16z"/><path d="M318 214q6-14 14-16q-4 8-6 16z"/><path d="M-130 212q6-16 14-18q-4 8-6 18z"/><path d="M520 213q6-14 14-16q-4 8-6 16z"/></g>
    ${[[300, 203], [-80, 205], [580, 204]].map(([x, y]) => `<rect x="${x}" y="${y}" width="4" height="8" fill="#f3e6d0"/><path d="M${x - 6} ${y + 2}q8-12 16 0z" fill="#d0463a"/><circle cx="${x - 1}" cy="${y - 2}" r="1.4" fill="#fff"/>`).join('')}`,
  /* Fishing: a riverbank, grass under your feet and open water to the right (drawn until the painted one is made) */
  river: `<defs><linearGradient id="skyR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93cde6"/><stop offset="1" stop-color="#e4f1dc"/></linearGradient>
    <linearGradient id="watR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5aa6cc"/><stop offset="1" stop-color="#2c6f99"/></linearGradient></defs>
    ${SKY('skyR')}<circle class="sun" cx="320" cy="36" r="17" fill="#fff4c2"/>${CLOUDS}
    ${hill(row(70, [150, 140, 152, 138, 148, 142, 160, 136, 150, 144, 140, 150, 154, 146, 156, 140, 150]), '#a3c98e')}
    <g fill="#5e9a5a">${[[-250, 24], [-232, 18], [-60, 22], [60, 24], [78, 18], [360, 26], [378, 20], [470, 22], [560, 24], [640, 18]].map(([x, h]) => tinyPine(x, 168, h)).join('')}</g>
    ${hill(row(90, [178, 174, 180, 176, 182, 176, 180, 177, 179, 182, 176, 180, 178]), '#7fb36c')}
    <rect x="${XL}" y="182" width="${XW}" height="58" fill="url(#watR)"/>
    <g class="shim" stroke="#e8f6ff" stroke-width="1.6" stroke-linecap="round" opacity=".55">${[[-300, 190], [-200, 222], [-90, 198], [230, 192], [300, 218], [380, 200], [470, 228], [560, 196], [650, 214]].map(([x, y], i) => `<path style="animation-delay:-${i * .9}s" d="M${x} ${y}h${14 + (i * 7) % 12}"/>`).join('')}</g>
    <path d="M${XL} 240V198Q-200 196 -60 200Q60 203 140 199Q186 197 202 206Q212 216 210 240Z" fill="#6a9e52"/>
    <path d="M${XL} 198Q-200 196 -60 200Q60 203 140 199Q186 197 202 206" stroke="#86ba66" stroke-width="4" fill="none"/>
    <path d="M140 199Q186 197 202 206Q212 216 210 240" stroke="#8a6a44" stroke-width="3" fill="none" opacity=".6"/>
    <g stroke="#4f7f3a" stroke-width="2.2" stroke-linecap="round" fill="none">${[182, 188, 193, 480, 486, 492, 600, 606].map((x, i) => `<path d="M${x} ${i < 3 ? 214 : 206}q${i % 2 ? 3 : -3}-12 ${i % 2 ? 1 : -1}-${18 + (i * 5) % 8}"/>`).join('')}</g>
    <g fill="#7a4a2a">${[188, 486, 604].map(x => `<rect x="${x - 2}" y="188" width="4" height="9" rx="2"/>`).join('')}</g>
    <g fill="#5e8f4a">${[[-300, 200], [-140, 203], [20, 205], [110, 202]].map(([x, y]) => `<path d="M${x} ${y + 4}q4-12 9-13q-3 7-4 13zM${x + 8} ${y + 4}q2-10 9-11q-4 6-5 11z"/>`).join('')}</g>`,
  /* Mining: a lantern-lit mine with timber supports and a cart track */
  cave: `<defs><linearGradient id="skyC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2723"/><stop offset="1" stop-color="#4a4239"/></linearGradient>
      <radialGradient id="lampC"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient></defs>
    ${SKY('skyC')}
    ${hill(row(60, [120, 96, 128, 104, 118, 92, 124, 100, 130, 98, 116, 104, 126, 94, 120, 108, 122, 98, 118]), '#3a342e')}
    ${hill(row(90, [160, 146, 166, 150, 158, 144, 164, 152, 156, 162, 148, 160, 152]), '#4e463d')}
    <g fill="#2a2621">${Array.from({ length: 36 }, (_, i) => { const x = XL + i * 30 + (i * 13) % 17, h = 10 + (i * 29) % 26; return `<path d="M${x} 0l7 ${h} 7 -${h}z"/>`; }).join('')}</g>
    <g>${[[-250, 120, '#7fb8f0'], [-40, 150, '#b58ae0'], [88, 128, '#7fb8f0'], [330, 140, '#b58ae0'], [600, 124, '#7fb8f0']].map(([x, y, c]) => `<path d="M${x} ${y}l4-12 4 12z M${x + 6} ${y}l3-8 3 8z" fill="${c}" opacity=".85"/>`).join('')}</g>
    <g>${[-310, -160, -10, 150, 330, 480, 640].map(x => `<rect x="${x}" y="40" width="10" height="164" fill="#6b4a2e"/><rect x="${x - 26}" y="36" width="62" height="9" fill="#7a5534"/>`).join('')}</g>
    <g>${[-80, 60, 420].map(x => `<circle cx="${x}" cy="74" r="46" fill="url(#lampC)"/><rect x="${x - 1}" y="44" width="2" height="18" fill="#2a2621"/><rect x="${x - 6}" y="62" width="12" height="16" rx="3" fill="#ffcf7a" class="flick"/><rect x="${x - 7}" y="60" width="14" height="3" fill="#2a2621"/>`).join('')}</g>
    ${GROUND('#5e5448', '#6e6356')}
    <rect x="${XL}" y="214" width="${XW}" height="2" fill="#8a8a8a"/><rect x="${XL}" y="224" width="${XW}" height="2" fill="#8a8a8a"/>
    <g fill="#4a3424">${Array.from({ length: 60 }, (_, i) => `<rect x="${XL + i * 18}" y="212" width="6" height="16"/>`).join('')}</g>
    <g transform="translate(-200 0)"><rect x="0" y="184" width="44" height="26" rx="3" fill="#5a5f66"/><circle cx="10" cy="212" r="5" fill="#2a2a2a"/><circle cx="34" cy="212" r="5" fill="#2a2a2a"/><path d="M4 184q8-10 18-4q10-8 18 4z" fill="#8a5a4a"/></g>`,
  /* Smithing: a brick smithy with a glowing furnace */
  forge: `<defs><linearGradient id="skyS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2a22"/><stop offset="1" stop-color="#6b3d2e"/></linearGradient>
      <radialGradient id="fireS"><stop offset="0" stop-color="#ffd27a"/><stop offset=".5" stop-color="#ff7a2a"/><stop offset="1" stop-color="#b8321a"/></radialGradient>
      <radialGradient id="glowS"><stop offset="0" stop-color="#ff9a4a" stop-opacity=".45"/><stop offset="1" stop-color="#ff9a4a" stop-opacity="0"/></radialGradient></defs>
    ${SKY('skyS')}
    <g stroke="#3a2019" stroke-width="1.2" opacity=".55">${Array.from({ length: 18 }, (_, r) => `<path d="M${XL} ${r * 12}H${XL + XW}"/>`).join('')}${Array.from({ length: 18 }, (_, r) => Array.from({ length: 46 }, (_, c) => `<path d="M${XL + c * 24 + (r % 2) * 12} ${r * 12}v12"/>`).join('')).join('')}</g>
    <g>${[[-260, '#7a5534'], [430, '#7a5534']].map(([x, c]) => `<rect x="${x}" y="70" width="70" height="70" fill="#2a1a14"/><rect x="${x + 4}" y="74" width="62" height="62" fill="#8fb8d8" opacity=".5"/><path d="M${x + 35} 74v62M${x + 4} 105h62" stroke="${c}" stroke-width="4"/>`).join('')}</g>
    <g><rect x="286" y="96" width="78" height="108" rx="6" fill="#5a4a44"/><rect x="292" y="40" width="34" height="60" fill="#4a3e39"/><path d="M298 196v-40q0-22 27-22t27 22v40z" fill="#1a0f0c"/><path d="M302 196v-36q0-18 23-18t23 18v36z" fill="url(#fireS)" class="flick"/><circle cx="325" cy="170" r="70" fill="url(#glowS)" class="flick"/></g>
    <g fill="#3a3330">${[-120, 40, 560].map(x => `<rect x="${x}" y="60" width="80" height="5"/>${[0, 18, 36, 54].map(d => `<rect x="${x + 6 + d}" y="65" width="3" height="${20 + (d % 3) * 6}"/>`).join('')}`).join('')}</g>
    <g>${[[-200, 172], [-40, 176], [620, 174]].map(([x, y]) => `<rect x="${x}" y="${y}" width="30" height="${204 - y}" rx="4" fill="#6b4a2e"/><rect x="${x}" y="${y + 6}" width="30" height="3" fill="#3a2a1a"/><rect x="${x}" y="${y + 18}" width="30" height="3" fill="#3a2a1a"/>`).join('')}</g>
    ${GROUND('#5a4f4a', '#6e625b')}
    <g stroke="#4a403b" stroke-width="1">${Array.from({ length: 45 }, (_, i) => `<path d="M${XL + i * 24} 204v36"/>`).join('')}</g>`,
  /* Combat: a training ground with a wooden palisade at sunset */
  arena: `<defs><linearGradient id="skyA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2c28a"/><stop offset="1" stop-color="#fbe8c8"/></linearGradient></defs>
    ${SKY('skyA')}<circle class="sun" cx="296" cy="74" r="24" fill="#ffd98a"/>${CLOUDS}
    <path d="M${XL} 200V140${Array.from({ length: 23 }, (_, i) => `L${XL + i * 50} ${i % 2 ? 100 + (i * 17) % 16 : 140 + (i * 13) % 12}`).join('')}L${XL + XW} 130V200Z" fill="#b69aa6" opacity=".85"/>
    ${hill(row(80, [170, 160, 174, 158, 170, 162, 176, 152, 170, 166, 168, 158, 172, 160]), '#b89a62')}
    <g fill="#7a5534">${Array.from({ length: 78 }, (_, i) => `<path d="M${XL + i * 14 - 4} 196v-26l5-6 5 6v26z"/>`).join('')}</g>
    <rect x="${XL}" y="176" width="${XW}" height="4" fill="#5e4026"/>
    ${[[34, 120, '#c0392b'], [322, 126, '#2f5a9e'], [-200, 124, '#2f5a9e'], [520, 122, '#c0392b']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="3" height="${200 - y}" fill="#5e4026"/><path d="M${x + 3} ${y + 2}h22l-6 8 6 8h-22z" fill="${c}"/>`).join('')}
    ${GROUND('#c9a56a', '#d9b97c')}
    <g fill="#a98a5a">${[[40, 216, 8], [200, 228, 10], [320, 214, 6], [-140, 220, 9], [-300, 212, 6], [470, 224, 8], [640, 216, 7]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="3"/>`).join('')}</g>`,
};

/* ---------- trees ---------- */
function treeBody(t) {
  const [a, b] = t.leaf;
  let c = '';
  const trunk = `<path d="M226 204L231 88H245L250 204Z" fill="${t.bark}"/><path d="M236 150v40M242 120v24" stroke="#000" opacity=".18" stroke-width="2"/>`;
  if (t.shape === 'round') c = `<circle cx="238" cy="70" r="40" fill="${b}"/><circle cx="212" cy="84" r="26" fill="${a}"/><circle cx="264" cy="82" r="26" fill="${a}"/><circle cx="238" cy="46" r="28" fill="${a}"/><circle cx="226" cy="40" r="10" fill="#fff" opacity=".18"/>`;
  if (t.shape === 'wide') c = `<ellipse cx="238" cy="72" rx="62" ry="34" fill="${b}"/><ellipse cx="204" cy="82" rx="30" ry="22" fill="${a}"/><ellipse cx="272" cy="80" rx="30" ry="22" fill="${a}"/><ellipse cx="238" cy="50" rx="40" ry="24" fill="${a}"/><ellipse cx="222" cy="44" rx="12" ry="6" fill="#fff" opacity=".15"/>`;
  if (t.shape === 'willow') {
    c = `<ellipse cx="238" cy="62" rx="50" ry="36" fill="${b}"/>`;
    for (let x = 192; x <= 284; x += 9) { if (Math.abs(x - 232) < 8) continue; c += `<path d="M${x} 66q2 20 ${x < 238 ? -3 : 3} ${34 + Math.abs(x - 238) * .5}" stroke="${a}" stroke-width="5" fill="none" stroke-linecap="round"/>`; }
    c += `<ellipse cx="238" cy="50" rx="36" ry="22" fill="${a}"/>`;
  }
  if (t.shape === 'cone') c = `<path d="M238 36L294 112H182Z" fill="${b}"/><path d="M238 18L284 84H192Z" fill="${a}"/><path d="M238 2L272 54H204Z" fill="${b}"/>`;
  return trunk + c;
}
/* Tree pictures (each centred on its trunk; tall ones reach the top of the scene; dx moves a thin trunk to where the axe lands): the picture stands on the ground line (y 204), centred on the trunk at x 240 */
const treeImg = t => `<image href="${t.img}" x="${132 + (t.dx || 0)}" y="${t.tall ? 6 : 30}" width="216" height="${t.tall ? 206 : 182}" preserveAspectRatio="xMidYMax meet"/>`;
const treeSVG = t => t.img ? treeImg(t) : treeBody(t) + `<path d="M231 116q-7 6 0 12z" fill="#f3d9a8"/>`;
const stTree = t => { const m = typeof story === 'function' && story('logging') && t.img?.match(/(logging\/tree|mining\/rock)2-(\w+)/); return m && (m[1][0] === 'l' ? 'tree-' : 'ore-') + m[2]; };   // the storybook look's own trees
const ST_ITEM = /^((sword|shield)_training|whet_(coarse|slate|diamond|ember|star)|hammer_bronze|slime_gel|rat_tail|wolf_fang|bear_claw|troll_tusk|vampire_(fang|cape)|ogre_club|giant_seed|old_skull|zombie_hand|phantom_wisp|wraith_cloak|(helm|plate|legs|gloves|boots|shield|sword|dagger|whammer|gsword|baxe)_(bronze|iron|steel|mith|ebony|moon|ember|star)|(raw|cooked|burnt)_(crawfish|shrimp|herring|trout|pike|salmon|bass|ray|tuna|swordfish|marlin|shark|beef|wolf|bear|chicken)|(small_|big_|giant_)?bones|bone_shards|grave_dust|feather|faith_robes|pick_(mask|robe|gloves)|gem_(cut_)?(opal|sapphire|emerald|ruby|diamond)|jewel_(glass|gloves)|limbs_\w+|chef_(hat|apron)|(worm|fish)_bait|fish_(net|pole2?|harpoon2?|hat|vest|gloves)|hat_trapper|body_flannel|belt_utility|axe_(bronze|iron|steel|mith|moon|ember)|log_(normal|oak|willow|maple|spruce|yew|cedar|redwood)|pick_(bronze|iron|steel|mith|moon|ember)|mine_(helmet|overalls)|bar_(bronze|iron|steel|mith|silver|gold|moon|ember|star)|smith_(goggles|apron|gloves)|hammer_ornate|needle_(bone|steel)|hunter_quiver|stitch_gloves|cowhide|wolf_pelt|bear_hide|leather|cured_(wolf|bear)|shadow_leather|rotten_cloth|ectoplasm|fletch_(hat|gloves)|knife_bronze|sinew|bow_string|fl_(shafts|headless|bolt_shafts|(arrow|bolt)_\w+|stock_\w+|shortbow|longbow|(oak|willow|maple|spruce|yew)_(bow|short|longbow))|xbow_\w+|coal|ore_(copper|tin|iron|mith|silver|gold|moon|ember|star))$/;
const stImg = (id, src) => ST_ITEM.test(id) && typeof story === 'function' && story('logging') ? `art/story/item-${id}.webp?v=2` : src;   // items with a storybook picture of their own
const miniTree = t => stTree(t) ? `<svg viewBox="0 0 100 100"><image href="art/story/${stTree(t)}.webp" x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid meet"/></svg>` : t.img ? `<svg viewBox="0 0 100 100"><image href="${t.img}" x="2" y="2" width="96" height="96" preserveAspectRatio="xMidYMid meet"/></svg>`
  : `<svg viewBox="176 0 124 208">${treeBody(t)}</svg>`;
/* Hand-painted backgrounds are 3:1. They fill the scene and are re-fitted in full screen (see fitBg). */
const sceneImg = src => `<image class="bgimg" href="${src}" x="-180" y="0" width="720" height="240" preserveAspectRatio="xMidYMax slice"/>`;
/* Living effects laid over a painted backdrop, in the painting's own pixels (2172 x 724) */
const EMBERS = Array.from({ length: 9 }, (_, i) => `<circle class="ember" cx="${1110 + (i * 37) % 160}" cy="390" r="${(5 + i % 3 * 2) * 2.4}" style="--d:${2.2 + i % 4 * .6}s;--w:${(i % 2 ? 1 : -1) * (20 + i * 6)}px;animation-delay:-${i * .45}s"/>`).join('');
/* Wind: thin streaks drifting across the sky near the clouds */
const WIND = Array.from({ length: 7 }, (_, i) => { const y = 40 + (i * 53) % 190, w = 180 + (i * 71) % 160;
  return `<path class="wind" style="--d:${5.5 + (i % 3) * 1.6}s;animation-delay:-${i * 1.3}s" d="M0 ${y}q${w * .3}-14 ${w * .55}-2t${w * .45}-6${i % 2 ? `q30-4 34-22q-2-14-16-10` : ''}"/>`; }).join('');
const WINDFX = `<svg class="bgfx" x="-180" y="0" width="720" height="240" viewBox="0 0 2172 724" preserveAspectRatio="none" overflow="hidden"><g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round">${WIND}</g></svg>`;
const ART_FX = {
  'art/smithing/bg-forge.webp': `<svg class="bgfx" x="-180" y="0" width="720" height="240" viewBox="0 0 2172 724" preserveAspectRatio="none" overflow="visible">
    <defs><radialGradient id="fireAura"><stop offset="0" stop-color="#ffd27a" stop-opacity=".75"/><stop offset=".35" stop-color="#ff8a2a" stop-opacity=".45"/><stop offset="1" stop-color="#ff5a1a" stop-opacity="0"/></radialGradient></defs>
    <ellipse class="aura a1" cx="1185" cy="340" rx="560" ry="380" fill="url(#fireAura)"/>
    <ellipse class="aura a2" cx="1185" cy="350" rx="230" ry="150" fill="url(#fireAura)"/>
    <radialGradient id="emberGlow"><stop offset="0" stop-color="#fff1c2"/><stop offset=".35" stop-color="#ffb347"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient><g fill="url(#emberGlow)">${EMBERS}</g></svg>`,
};
/* Download all the art early so switching trees never flashes an empty scene */
/* Download art only when it's needed: a skill's scenes and the gear it's wearing when you open it,
   and for combat only the stage being shown. Icons load as they appear on screen. */
const fetched = new Set();
function preloadArt(sk) {
  const s = SKILL[sk]; if (!s?.actions) return;
  const stage = typeof shown === 'function' && vs === sk ? shown().stage : null;
  const L = lvl(sk).L, acts = (s.group === 'combat' ? s.actions.filter(a => a.stage === (stage || action().stage)) : s.actions).filter(a => a.lvl <= L || a.id === S.act.action);   // only what you can use now: locked ones load when you get there
  const act = actHas(sk), st = typeof story === 'function' && story(sk); /* st: the storybook scene brings its own pictures, so the older ones in the game's lists aren't fetched */ if (act && !st) actWarm(sk); const urls = [act ? null : s.heroBase];
  if (stage === 'ebony' || S.act.action === 'ebony') { const nx = DUN_ROOMS[((S.dun?.room | 0) + 1) % DUN_ROOMS.length]; urls.push(nx.bg, nx.look.sheet); }   // the next room
  acts.filter(a => !a.soon).forEach(a => urls.push(a.look?.mark, a.look?.stall, a.look?.img, a.look?.bg, a.look?.sheet, a.look?.attack, a.look?.death));
  Object.values(loadout(sk)).forEach(id => { const k = ITEMS[id]?.look; if (k && !act) urls.push(k.layer, k.sprite, k.full, k.base); });
  /* The pictures for where you are now are fetched ahead and kept, so switching to them is quick. Only this place's are kept,
     so phones don't run short of memory. (0.1.70o: no longer unpacked ahead with decode(): iPhones could then skip drawing
     a picture that was still being unpacked, and leave the scene empty) */
  const keep = new Map();
  urls.forEach(u => {
    u = typeof nightArt === 'function' ? nightArt(u) : u; if (!u || keep.has(u) || isUi3() && !u.startsWith('art/story/')) return; fetched.add(u);
    let i = artKeep.get(u);
    if (!i) { i = new Image(); i.onerror = () => { if (artKeep.get(u) === i) artKeep.delete(u); }; i.src = u; }   // didn't arrive: fetched again next time
    keep.set(u, i);
  });
  artKeep = keep;
}
let artKeep = new Map();

/* ---------- monsters (facing left, standing on y=204) ---------- */
const MONSTER_ART = {
  rat: `<path d="M286 196q20-4 24-18" stroke="#c9a0a0" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="252" y="198" width="5" height="7" rx="2" fill="#6f6a65"/><rect x="274" y="198" width="5" height="7" rx="2" fill="#6f6a65"/><ellipse cx="266" cy="191" rx="24" ry="13" fill="#8a8580"/><circle cx="244" cy="187" r="10" fill="#9a958f"/><circle cx="249" cy="177" r="5" fill="#c9a0a0"/><circle cx="241" cy="185" r="2" fill="#1d1d1d"/><circle cx="234" cy="189" r="2.5" fill="#e08a9a"/>`,
  slime: `<path d="M234 204q0-44 30-44t30 44z" fill="#6fcf6a" opacity=".92"/><ellipse cx="256" cy="175" rx="7" ry="4" fill="#fff" opacity=".5"/><circle cx="252" cy="188" r="3" fill="#1d1d1d"/><circle cx="268" cy="188" r="3" fill="#1d1d1d"/><path d="M254 196q6 4 12 0" stroke="#1d1d1d" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  goblin: `<rect x="254" y="180" width="8" height="24" rx="3" fill="#5a4a2a"/><rect x="266" y="180" width="8" height="24" rx="3" fill="#5a4a2a"/><rect x="250" y="158" width="28" height="28" rx="8" fill="#8a6a3a"/><path d="M252 166l-14-18" stroke="#6b4a2e" stroke-width="5" stroke-linecap="round"/><circle cx="237" cy="147" r="7" fill="#6b4a2e"/><path d="M252 146l-11-7 9 11zM276 146l11-7-9 11z" fill="#6faa4a"/><circle cx="264" cy="148" r="12" fill="#6faa4a"/><circle cx="259" cy="147" r="2" fill="#c0392b"/><circle cx="269" cy="147" r="2" fill="#c0392b"/><path d="M259 155h9" stroke="#2f4a20" stroke-width="2" stroke-linecap="round"/>`,
  wolf: `<path d="M296 178q16-8 12-22" stroke="#6f7a86" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="250" y="186" width="6" height="18" rx="2" fill="#5f6a76"/><rect x="262" y="188" width="6" height="16" rx="2" fill="#5f6a76"/><rect x="280" y="188" width="6" height="16" rx="2" fill="#5f6a76"/><rect x="291" y="186" width="6" height="18" rx="2" fill="#5f6a76"/><ellipse cx="272" cy="181" rx="28" ry="14" fill="#7f8a96"/><path d="M252 168l-22 11 4 6 22-2z" fill="#7f8a96"/><circle cx="253" cy="173" r="11" fill="#7f8a96"/><path d="M251 163l4-11 6 12z" fill="#5f6a76"/><circle cx="247" cy="171" r="1.8" fill="#ffd24a"/><circle cx="231" cy="181" r="2" fill="#1d1d1d"/>`,
  troll: `<rect x="250" y="176" width="16" height="28" rx="5" fill="#5f6b4a"/><rect x="272" y="176" width="16" height="28" rx="5" fill="#5f6b4a"/><rect x="242" y="122" width="56" height="62" rx="22" fill="#7f8f5f"/><ellipse cx="270" cy="160" rx="18" ry="16" fill="#9aa878"/><path d="M247 138l-14 26" stroke="#7f8f5f" stroke-width="10" stroke-linecap="round"/><path d="M233 162l-5 22" stroke="#6b4a2e" stroke-width="9" stroke-linecap="round"/><circle cx="262" cy="113" r="16" fill="#7f8f5f"/><circle cx="255" cy="110" r="2.5" fill="#1d1d1d"/><circle cx="265" cy="110" r="2.5" fill="#1d1d1d"/><path d="M255 121l2 6 3-6zM264 121l2 6 3-6z" fill="#f3ead0"/>`,
};
/* Height of each monster's head, for its health bar */
const MONSTER_TOP = { rat: 166, slime: 150, goblin: 126, wolf: 146, troll: 86 };
/* Painted monster: its attack and death sheets stacked, one shown at a time (see monFrame in game.js).
   0.1.78: `sheet` is both in one picture, attack on the top row and death below (half the files) */
/* 0.2.00, new design: monsters drawn for it. One sheet, 5 columns: attack, fall, and a row of gentle breathing.
   cell: the size of one picture in the sheet; box: where it goes in the scene (x, y, width); fit: where the monster is in it, in 512ths of the width; back: how far it holds back in each picture of its attack */
const STORY_MON = {
  treant: { sheet: 'art/story/mon-treant.webp', cell: [654, 481], box: [145.3, 47.4, 215.8], fit: [149, 0, 404], top: 51, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 0, 19, 21, 0], toss: 7, fell: 358 },
  eb_knight: { sheet: 'art/story/mon-eb_knight.webp', cell: [714, 547], box: [126.6, 25.7, 235.6], fit: [138, 0, 434], top: 37, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 0, 21, 32, 3], toss: 29, mid: 275.9, fell: 356 },
  eb_king: { sheet: 'art/story/mon-eb_king.webp', cell: [767, 591], box: [136.2, 10.8, 253.1], fit: [97, 0, 490], top: 14, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 0, 31, 5, 0], toss: 65, mid: 299.8, fell: 387 },
  skeleton: { sheet: 'art/story/mon-skeleton.webp', cell: [747, 469], box: [136.8, 51.4, 246.5], fit: [86, 0, 389], top: 53, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 0, 6, 24, 12], mid: 261.9, fell: 382 },
  zombie: { sheet: 'art/story/mon-zombie.webp', cell: [727, 487], box: [136.0, 45.5, 239.9], fit: [141, 0, 366], top: 51, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 0, 9, 33, 0], fell: 374 },
  vampire: { sheet: 'art/story/mon-vampire.webp', cell: [750, 482], box: [125.5, 47.1, 247.5], fit: [162, 0, 397], top: 48, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 1, 41, 43, 0], mid: 254.4, fell: 371 },
  phantom: { sheet: 'art/story/mon-phantom.webp', cell: [561, 338], box: [147.9, 95.6, 185.1], fit: [161, 0, 393], top: 90, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 0, 11, 16, 0], float: 9, fell: 328 },
  wraith: { sheet: 'art/story/mon-wraith.webp', cell: [639, 429], box: [148.6, 64.6, 210.9], fit: [154, 0, 360], top: 57, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 0, 0, 20, 0], float: 9, fell: 358 },
  wolf: { sheet: 'art/story/mon-wolf.webp', cell: [577, 331], box: [162.7, 96.9, 190.4], fit: [90, 0, 445], top: 106, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 0, 10, 12, 0], fell: 351 },
  bear: { sheet: 'art/story/mon-bear.webp', cell: [745, 462], box: [158.7, 53.7, 245.9], fit: [74, 0, 455], top: 60, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 0, 0, 10, 0], fell: 403 },
  ogre: { sheet: 'art/story/mon-ogre.webp', cell: [756, 517], box: [141.4, 35.2, 249.5], fit: [87, 0, 454], top: 36, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 0, 2, 15, 11], toss: 2, mid: 287.6, fell: 389 },
  troll: { sheet: 'art/story/mon-troll.webp', cell: [725, 541], box: [139.9, 28.0, 239.2], fit: [120, 0, 458], top: 29, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 16, 30, 27, 2], toss: 17, fell: 378 },
  giant: { sheet: 'art/story/mon-giant.webp', cell: [748, 597], box: [123.1, 9.2, 246.8], fit: [159, 0, 444], top: 10, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 3, 42, 42, 27], toss: 39, fell: 368 },
  slime: { sheet: 'art/story/mon-slime.webp', cell: [327, 172], box: [198.6, 149.3, 108.2], fit: [102, 0, 404], top: 158, hitFrame: 3, idle: [260, 260, 300, 260], fell: 305 },
  superslime: { sheet: 'art/story/mon-superslime.webp', cell: [327, 172], box: [186.3, 132.5, 141.2], fit: [102, 0, 404], top: 144, hitFrame: 3, idle: [260, 260, 300, 260], tint: '', fell: 325 },
  chicken: { sheet: 'art/story/mon-chicken.webp', cell: [277, 189], box: [202.2, 142.8, 92.9], fit: [79, 0, 403], top: 149, hitFrame: 3, idle: [260, 260, 300, 260], fell: 293 },
  rat: { sheet: 'art/story/mon-rat.webp', cell: [475, 229], box: [167.7, 130.3, 157.4], fit: [111, 0, 489], top: 145, hitFrame: 3, idle: [260, 260, 300, 260], mid: 253.7, fell: 323 },
  cow: { sheet: 'art/story/mon-cow.webp', cell: [756, 469], box: [153.4, 53.1, 247.3], fit: [91, 0, 466], top: 65, hitFrame: 3, idle: [260, 260, 300, 260], back: [0, 4, 18, 27, 8], fell: 399 },
  goblin: { sheet: 'art/story/mon-goblin.webp', cell: [525, 319], box: [180.8, 99.9, 175.0], fit: [100, 0, 363], top: 101, hitFrame: 3, idle: [260, 260, 300, 260], fell: 354 },
};
/* The Treant came with the new look, so there is no old picture of it: the old look shows the same one, as small as its neighbors there */
{ const a = MONSTERS.find(m => m.id === 'treant'), s = STORY_MON.treant, [x, y, w] = s.box, k = .78, g = 204.2; a.look = { ...a.look, ...s, box: [x + w * (1 - k) * .42, g - (g - y) * k, w * k].map(v => Math.round(v * 10) / 10), top: Math.round(g - (g - s.top) * k), back: s.back.map(v => Math.round(v * .5)) }; }
/* The places to fight in the new look (2 to 1, see fitBg): the areas, and the castle's rooms */
const bgOf = (on, was, id) => on ? `art/story/bg-${id}.webp` : was;
function storyBg(on) {
  if (storyBg.on === on) return; storyBg.on = on;
  const keep = o => o.bg0 === undefined ? o.bg0 = o.bg || '' : o.bg0, put = (o, id) => { const w = keep(o); o.bg = bgOf(on, w, id) || undefined; };
  for (const s of STAGES) put(s, s.dungeon ? 'eb1' : s.id);
  for (const m of MONSTERS) if (!m.dun) { const s = STAGES.find(x => x.id === m.stage); if (s?.bg) m.look.bg = s.bg; }
  DUN_ROOMS.forEach((r, i) => { put(r, 'eb' + (i + 1)); r.look.bg = r.bg; });
}
function storyMon(on) { for (const a of [...MONSTERS, ...DUN_FOES, ...DUN_ROOMS]) { const s = STORY_MON[a.id || a.foe]; if (!s || !a.look || !!a.look0 === on) continue; if (on) { a.look0 = a.look; a.look = { ...a.look, ...s }; } else { a.look = a.look0; delete a.look0; } } storyBg(on); }
/* The middle of a monster in the scene, and how far right it reaches */
const monMid = k => { if (k.cell && k.mid) return k.mid; const [x, , s] = k.box || [210, 0, 100]; return k.fit ? x + (k.fit[0] + k.fit[2]) / 1024 * s : x + s * .52; };
const monFar = k => k.box ? k.fit ? k.box[0] + k.fit[2] / 512 * k.box[2] + 20 : k.box[0] + k.box[2] : 310;
const monImg = (k, id) => { const [x, y, s] = k.box, [cw, ch] = k.cell || [512, 512]; return `<g class="mslide"><ellipse cx="${monMid(k)}" cy="205" rx="${k.fit ? (k.fit[2] - k.fit[0]) / 512 * s * .46 : s * .36}" ry="5" fill="#000" opacity=".18"/><g class="mtip" data-x="${monMid(k)}"><svg class="mon" data-id="${id}" x="${x}" y="${y}" width="${s}" height="${s * ch / cw}" viewBox="0 0 ${cw} ${ch}" overflow="hidden"${k.tint ? ` style="filter:${k.tint}"` : ''}>
  ${k.sheet ? `<image data-s="both" href="${k.sheet}" width="${cw * 5}" height="${ch * (k.idle ? 3 : 2)}" preserveAspectRatio="none"/>` : `<image data-s="attack" href="${k.attack}" width="2560" height="512" preserveAspectRatio="none"/><image data-s="death" href="${k.death}" width="2560" height="512" preserveAspectRatio="none" style="display:none"/>`}</svg></g></g>`; };
/* Whatever an action targets: a tree or a monster */
/* Mining rock: a boulder with veins of ore in its colour */
function rockSVG(k) {
  if (k.img) return `<image href="${k.img}" x="194" y="98" width="140" height="112" preserveAspectRatio="xMidYMax meet"/>`;
  const c = k.rock, g = k.glow ? `style="filter:drop-shadow(0 0 3px ${c})"` : '';
  return `<path d="M216 204q-10-44 8-70q14-24 40-22q28 4 34 34q8 32-4 58z" fill="#7a7468"/><path d="M224 140q14-24 40-22q20 4 28 20q-24-14-46-6q-14 4-22 8z" fill="#8e887b"/>
    <path d="M262 160q14 8 24 0q-4 20-20 22q-14-2-18-12z" fill="#5f5a50"/>
    <g fill="${c}" ${g}><path d="M236 150l9-5 5 8-8 6z"/><path d="M266 132l8-3 3 7-8 4z"/><path d="M250 176l10-4 4 9-10 4z"/><path d="M280 170l6-2 3 6-6 3z"/><path d="M230 186l7-3 3 6-7 3z"/></g>
    <path d="M222 117q-7 6 0 12z" fill="#b8b2a4"/>`;
}
/* Smithing anvil with a glowing piece of metal on it */
const ANV = { x: 157.8, y: 165.1, w: 87.4, r: 2.31 };   // anvil placement in the scene (r = width / height)   // anvil placement in the scene
function anvilSVG(k) {
  /* Hand-painted anvil, sized so the hammer's strike frame lands on its face, with the hot metal on top */
  if (k.img) return `<g transform="translate(${ANV.x} ${ANV.y})"><image href="art/hero/act/prop-anvil.webp" width="${ANV.w}" height="${ANV.w / ANV.r}"/></g><g id="anvItem" class="anvitem"></g>`;   // what's being worked lies on top (see anvilItem in ui.js)
  return `<path d="M232 204h52l-6-22h-40z" fill="#3a3f46"/><rect x="242" y="150" width="32" height="32" fill="#4a4f57"/>
    <path d="M202 128h86v12h-14l-8 12h-42l-8-12h-14z" fill="#5a6069"/><path d="M202 128q-14 2-22 8h22z" fill="#5a6069"/><rect x="202" y="128" width="86" height="3" fill="#7a818a"/>
    <rect x="214" y="121" width="34" height="7" rx="2" fill="${k.glow}" style="filter:drop-shadow(0 0 5px ${k.glow})" class="flick"/>
    <rect x="290" y="178" width="22" height="26" rx="3" fill="#4a6a7a"/><rect x="290" y="178" width="22" height="5" fill="#6a8a9a"/>`;
}
/* Cooking: a campfire with food roasting on a spit */
/* Pan cooking: a small campfire right under the frying pan (the food itself rides in the pan, see heroFrame) */
const panFireSVG = () => `<ellipse cx="206" cy="207" rx="28" ry="4" fill="#000" opacity=".25"/><image class="pfire" href="art/cooking/fire.webp" x="174" y="148.5" width="64" height="64"/>`;   // your campfire, right under the pan
const fireSVG = k => k.pan ? (actHas('cooking') ? actProp('cooking') : panFireSVG()) : `<ellipse cx="256" cy="205" rx="34" ry="5" fill="#000" opacity=".2"/>
  <g fill="#8a8478"><ellipse cx="228" cy="201" rx="7" ry="5"/><ellipse cx="284" cy="201" rx="7" ry="5"/><ellipse cx="244" cy="204" rx="6" ry="4"/><ellipse cx="270" cy="204" rx="6" ry="4"/></g>
  <rect x="230" y="192" width="52" height="8" rx="4" fill="#6b4423" transform="rotate(-14 256 196)"/><rect x="230" y="192" width="52" height="8" rx="4" fill="#7a5030" transform="rotate(14 256 196)"/>
  <g class="flames"><path class="flame f1" d="M256 196q-20-10-12-34q4 12 10 13q2-14-4-26q24 14 18 47z" fill="#ff7a2a"/><path class="flame f2" d="M257 196q-11-6-6-20q3 7 7 7q1-8-2-14q13 9 9 27z" fill="#ffd27a"/></g>
  <rect x="214" y="146" width="4" height="58" rx="2" fill="#5a3a22"/><rect x="294" y="146" width="4" height="58" rx="2" fill="#5a3a22"/><rect x="208" y="146" width="96" height="3" rx="1.5" fill="#6b5a4a"/>
  <ellipse cx="256" cy="150" rx="15" ry="9" fill="${k.food}" stroke="#3a2416" stroke-width="1.2"/><path d="M247 146q6-3 13 0" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none" stroke-linecap="round"/>`;
/* Fishing: the spot you cast into, with rings on the water and a fish's shadow (your line and float are in the rod, see TOOLS) */
const spotSVG = k => `<g class="spot"><ellipse class="ring r1" cx="249" cy="207" rx="16" ry="4" fill="none" stroke="#e8f6ff" stroke-width="1.4"/><ellipse class="ring r2" cx="249" cy="207" rx="16" ry="4" fill="none" stroke="#e8f6ff" stroke-width="1.4"/>
  <g class="fshadow"><path d="M238 224q14-7 30 0q-16 7-30 0zM268 224l8-5v10z" fill="${k.spot}" opacity=".55"/></g></g>`;
/* Fletching: a tree stump to work on, with the piece being made lying on it */
const benchSVG = k => `<ellipse cx="214" cy="206" rx="30" ry="4" fill="#000" opacity=".2"/><path d="M194 172h40l3 34h-46z" fill="#7a4e2c"/><path d="M198 178v26M210 176v30M224 178v26" stroke="#5e3a20" stroke-width="1.6"/>
  <ellipse cx="214" cy="172" rx="20" ry="5" fill="#c79a62"/><ellipse cx="214" cy="172" rx="12" ry="3" fill="none" stroke="#9a7044" stroke-width="1.2"/><ellipse cx="214" cy="172" rx="5" ry="1.4" fill="none" stroke="#9a7044"/>
  <rect x="196" y="163" width="40" height="5" rx="2.5" fill="${k.bench}" stroke="#3a2416" stroke-width="1" transform="rotate(-6 216 165)"/>
  <g fill="#e8c89a"><path d="M240 204q4-3 8 0q-4 2-8 0z"/><path d="M186 205q3-3 7 0q-3 2-7 0z"/></g>`;
/* 0.1.90c: Faith: the stone offering basin, standing on the floor to the right; its rim sits just under the hands held out */
const BASIN = { x: 188, y: 206, w: 82, r: 1.037 };   // left edge, floor line, width (r = width / height)
const basinSVG = k => `<ellipse cx="${BASIN.x + BASIN.w / 2}" cy="${BASIN.y - 1}" rx="${BASIN.w * .42}" ry="3.5" fill="#000" opacity=".22"/><image href="${k.basin}" x="${BASIN.x}" y="${BASIN.y - BASIN.w / BASIN.r}" width="${BASIN.w}" height="${BASIN.w / BASIN.r}"/>`;
/* 0.1.100: Pickpocketing: a person with his back to you (markFrame in game.js turns him round when he catches you), or a market stall. fit: standing still inside the 512 frame */
const MARK = { x: 163, y: 61.2, s: 144.5 }, STALL = { x: 164, y: 37.5, s: 174 };
const markSVG = k => `<ellipse cx="236" cy="205" rx="27" ry="5" fill="#000" opacity=".18"/><svg x="${MARK.x}" y="${MARK.y}" width="${MARK.s}" height="${MARK.s}" viewBox="0 0 512 512" overflow="hidden"><image id="markPic" href="${k.mark}" width="2560" height="512" preserveAspectRatio="none"/></svg>`;
const stallSVG = k => `<ellipse cx="252" cy="204" rx="74" ry="5" fill="#000" opacity=".2"/><image href="${k.stall}" x="${STALL.x}" y="${STALL.y}" width="${STALL.s}" height="${STALL.s}"/>`;
const targetSVG = (k, id) => k.mark ? markSVG(k) : k.stall ? stallSVG(k) : k.whittle ? '' : k.basin ? basinSVG(k) : k.spot ? spotSVG(k) : k.bench ? benchSVG(k) : k.sheet || k.attack ? monImg(k, id) : k.fire ? fireSVG(k) : k.monster ? MONSTER_ART[k.monster] : k.rock ? rockSVG(k) : k.anvil ? anvilSVG(k) : treeSVG(k);
const miniBox = k => { if (!k.fit) return '60 200 400 290'; const u = k.cell && k.cell[0] / k.box[2], [l, t, r] = k.cell ? [k.fit[0] * k.cell[0] / 512, (k.top - k.box[1]) * u, k.fit[2] * k.cell[0] / 512] : k.fit, F = k.cell ? (204.5 - k.box[1]) * u : 468, w = Math.max(r - l, (F - t) * 1.15) * 1.12, h = Math.max(F - t, w * .72) * 1.06; return `${(l + r - w) / 2} ${F + h * .03 - h} ${w} ${h}`; };   // just the monster, not its whole frame
const miniTarget = k => k.mark && typeof story === 'function' && story('pickpocketing') ? `<svg viewBox="88 2 150 150"><svg width="256" height="372" viewBox="0 0 256 372" overflow="hidden"><image href="${npcPic((MARKS.find(x => x.look === k) || MARKS.find(x => x.look?.mark === k.mark))?.id)}" width="2560" height="372" preserveAspectRatio="none"/></svg></svg>` : k.mark ? `<svg viewBox="130 8 250 250"><svg width="512" height="512" viewBox="0 0 512 512" overflow="hidden"><image href="${k.mark}" width="2560" height="512" preserveAspectRatio="none"/></svg></svg>` : k.stall && typeof story === 'function' && story('pickpocketing') ? `<svg viewBox="0 0 104 82"><image href="${stallPic(k)}" x="2" y="1" width="100" height="78"/></svg>` : k.stall ? `<svg viewBox="0 0 100 100"><image href="${k.stall}" x="0" y="-1" width="100" height="100"/></svg>` : k.sheet || k.attack ? `<svg viewBox="${miniBox(k)}"${k.tint ? ` style="filter:${k.tint}"` : ''}>${(([w, h]) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" overflow="hidden"><image href="${k.sheet || k.attack}" width="${w * 5}" height="${h * (k.idle ? 3 : k.sheet ? 2 : 1)}" preserveAspectRatio="none"/></svg>`)(k.cell || [512, 512])}</svg>` : k.img && !k.monster && !k.anvil ? miniTree(k) : k.anvil && k.img ? `<svg viewBox="0 0 100 100"><image href="${k.img}" x="2" y="29" width="96" height="42" preserveAspectRatio="xMidYMid meet"/><rect x="10" y="26" width="26" height="5" rx="2" fill="${k.glow}" style="filter:drop-shadow(0 0 3px ${k.glow})"/></svg>` : k.monster ? `<svg viewBox="214 96 100 112">${MONSTER_ART[k.monster]}</svg>`
  : k.spot ? `<svg viewBox="0 0 100 100"><image href="${stImg((k.icon.match(/raw-([a-z]+)/) || []).slice(1).map(x => 'raw_' + x)[0] || '', k.icon)}" x="4" y="4" width="92" height="92"/></svg>`   // the fish on its own, like the ones that need bait (0.1.117)
  : k.rock || k.anvil ? `<svg viewBox="${k.anvil ? '176 96 140 112' : '196 96 120 112'}">${targetSVG(k)}</svg>` : miniTree(k);

/* ---------- item icons ---------- */
const fillOf = c => c === 'plaid' ? 'url(#plaid)' : c;
const ICONS = {
  res: {
    rawchicken: `<path d="M12 30q-6-4-3-12q3-8 12-8q10 0 11 9q1 9-9 12q-6 2-11-1z" fill="#f2c4b0" stroke="#a8705e" stroke-width="1.3"/><path d="M27 26l6 6" stroke="#f3ead8" stroke-width="3.4" stroke-linecap="round"/><circle cx="34" cy="33" r="2.4" fill="#f3ead8"/>`,
    rawbeef: `<path d="M7 20q2-11 14-12q13 0 13 10q0 12-14 14q-13 0-13-12z" fill="#c8484a" stroke="#7a2224" stroke-width="1.3"/><path d="M13 17q6-4 12 0M12 23q7 3 15-1" stroke="#f2c8c0" stroke-width="2" fill="none" stroke-linecap="round"/>`,
    cookedchicken: `<path d="M12 30q-6-4-3-12q3-8 12-8q10 0 11 9q1 9-9 12q-6 2-11-1z" fill="#d9a066" stroke="#7a4a22" stroke-width="1.3"/><path d="M14 16q4-3 9-1" stroke="#f3d29a" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M27 26l6 6" stroke="#f3ead8" stroke-width="3.4" stroke-linecap="round"/><circle cx="34" cy="33" r="2.4" fill="#f3ead8"/>`,
    cookedbeef: `<path d="M7 20q2-11 14-12q13 0 13 10q0 12-14 14q-13 0-13-12z" fill="#8a4a32" stroke="#4a2414" stroke-width="1.3"/><path d="M12 15l16 10M10 21l14 8M16 11l14 9" stroke="#5a2a18" stroke-width="1.6"/>`,
    burntchicken: `<path d="M12 30q-6-4-3-12q3-8 12-8q10 0 11 9q1 9-9 12q-6 2-11-1z" fill="#3a2e28" stroke="#1a1410" stroke-width="1.3"/><path d="M27 26l6 6" stroke="#8a8078" stroke-width="3.4" stroke-linecap="round"/><path d="M15 8q2-3 0-6M21 7q2-3 0-6" stroke="#9a948e" stroke-width="1.5" fill="none"/>`,
    burntbeef: `<path d="M7 20q2-11 14-12q13 0 13 10q0 12-14 14q-13 0-13-12z" fill="#2e2622" stroke="#140e0c" stroke-width="1.3"/><path d="M16 6q2-3 0-6M23 6q2-3 0-6" stroke="#9a948e" stroke-width="1.5" fill="none"/>`,
    chefhat: `<path d="M11 26q-7-2-6-9q2-6 8-5q2-6 7-6t7 6q6-1 8 5q1 7-6 9z" fill="#fbfaf6" stroke="#8a8478" stroke-width="1.4"/><rect x="11" y="25" width="18" height="8" rx="2" fill="#fbfaf6" stroke="#8a8478" stroke-width="1.4"/>`,
    apron: `<path d="M13 6h14v6l6 3-2 20H9L7 15l6-3z" fill="#f4efe4" stroke="#8a8478" stroke-width="1.4"/><path d="M13 12h14" stroke="#c0662a" stroke-width="2"/><rect x="15" y="20" width="10" height="7" rx="1.5" fill="none" stroke="#c0662a" stroke-width="1.4"/>`,
    worm: `<ellipse cx="20" cy="29" rx="14" ry="6" fill="#6b4a2e"/><path d="M6 27a14 5 0 0 0 28 0v4a14 6 0 0 1-28 0z" fill="#4a3220"/><ellipse cx="20" cy="27" rx="12" ry="4" fill="#3b2a1c"/><path d="M11 26q2-12 9-9t3 7q-1 5 6 2" fill="none" stroke="#8a3f3c" stroke-width="5.2" stroke-linecap="round"/><path d="M11 26q2-12 9-9t3 7q-1 5 6 2" fill="none" stroke="#e58c88" stroke-width="3.6" stroke-linecap="round"/><path d="M14 16l1.5 2M19 15.5l.3 2.3" stroke="#b85e5a" stroke-width="1"/>`,
    fishbait: `<path d="M6 30l8-14h12l8 14z" fill="#c9b48a" stroke="#6b5a3a" stroke-width="1.4"/><path d="M10 26q5-6 10-3t10 0" fill="none" stroke="#8a7650" stroke-width="1"/><path d="M12 22q4-5 8-2-4 4-8 2z" fill="#9fb6cf" stroke="#4b5f75" stroke-width="1"/><path d="M19 25q5-6 10-2-5 4-10 2z" fill="#c47c6b" stroke="#6e3d34" stroke-width="1"/><circle cx="14" cy="21" r=".8" fill="#222"/><path d="M15 11q5-4 10 0" fill="none" stroke="#8a7650" stroke-width="1.6"/>`,
    feather: `<path d="M30 6q-16 2-20 16l-3 12 4-3q14-2 19-25z" fill="#f4efe4" stroke="#8a7f70" stroke-width="1.2"/><path d="M28 8L9 33" stroke="#b9ab94" stroke-width="1.4"/>`,
    hide: `<path d="M9 8q6 3 11 0q5 3 11 0l1 8-2 6 3 10q-13 5-26 0l3-10-2-6z" fill="#efe6d6" stroke="#5a4a3a" stroke-width="1.2"/><path d="M13 14q4-2 6 2-2 4-6 2zM23 22q5-2 6 3-4 3-7 0z" fill="#3a332e"/>`,
    tail: `<path d="M8 30q12 4 18-8t6-14" stroke="#c9a0a0" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    gel: `<path d="M7 32q0-22 13-22t13 22z" fill="#6fcf6a"/><ellipse cx="16" cy="19" rx="3" ry="2" fill="#fff" opacity=".6"/>`,
    ear: `<path d="M9 33L31 7q3 18-9 26z" fill="#6faa4a"/>`,
    pelt: `<path d="M8 10q12-6 24 0l-2 8 4 12q-14 6-28 0l4-12z" fill="#7f8a96"/>`,
    tusk: `<path d="M12 34q-3-22 18-28q-9 10-9 28z" fill="#f3ead0" stroke="#c9bfa0"/>`,
  },
  ore: k => `<svg viewBox="0 0 40 40"><path d="M6 30q-2-12 8-18q10-6 18 2q6 6 2 16z" fill="#7a7468"/><path d="M12 20l5-2 2 4-5 2zM22 16l5-1 1 4-5 2zM20 26l5-2 2 4-5 2z" fill="${k.ore}"/></svg>`,
  bar: k => `<svg viewBox="0 0 40 40"><path d="M6 28l6-12h18l4 12z" fill="${k.bar}"/><path d="M12 16h18l4 12H24z" fill="#000" opacity=".12"/><path d="M13 18h10" stroke="#fff" stroke-width="2" opacity=".5"/></svg>`,
  pick: k => `<svg viewBox="0 0 40 40"><rect x="18" y="8" width="4" height="30" rx="2" fill="#8a5a2e" transform="rotate(35 20 22)"/><path d="M8 12q14-10 30 2q-16-4-30-2z" fill="${k.col}" ${k.glow ? `style="filter:drop-shadow(0 0 3px ${k.glow})"` : ''}/></svg>`,
  hammer: k => `<svg viewBox="0 0 40 40"><rect x="18" y="12" width="4" height="26" rx="2" fill="#8a5a2e" transform="rotate(35 20 25)"/><rect x="16" y="4" width="18" height="11" rx="2" fill="${k.col}" transform="rotate(35 25 10)"/></svg>`,
  sword: k => `<svg viewBox="0 0 40 40"><g transform="rotate(45 20 20)"><rect x="18.5" y="2" width="3" height="24" fill="${k.col}"/><rect x="13" y="25" width="14" height="3" rx="1" fill="#c9a24a"/><rect x="18.5" y="28" width="3" height="9" fill="#5a3a1e"/></g></svg>`,
  bow: k => `<svg viewBox="0 0 40 40"><path d="M13 4q22 16 0 32" stroke="${k.col}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M13 4v32" stroke="#ccc" stroke-width="1"/></svg>`,
  staff: k => `<svg viewBox="0 0 40 40"><rect x="18" y="12" width="4" height="27" rx="2" fill="#6b4a2e" transform="rotate(25 20 25)"/><circle cx="26" cy="10" r="6" fill="${k.col}" style="filter:drop-shadow(0 0 3px ${k.col})"/></svg>`,
  log: k => k.img ? `<svg viewBox="0 0 40 40"><image href="${k.img}" x="1" y="1" width="38" height="38" preserveAspectRatio="xMidYMid meet"/></svg>` : `<svg viewBox="0 0 40 40"><rect x="4" y="12" width="28" height="16" rx="8" fill="${k.bark}"/><ellipse cx="31" cy="20" rx="6" ry="8" fill="#e8c98f" stroke="${k.bark}" stroke-width="2"/><ellipse cx="31" cy="20" rx="2.5" ry="3.5" fill="none" stroke="#b88a4f"/></svg>`,
  axe: k => `<svg viewBox="0 0 40 40"><g transform="rotate(35 20 20)"><rect x="18" y="5" width="4" height="32" rx="2" fill="#8a5a2e"/><path d="M21 5h5q8 0 9 7q-1 7-9 7h-5z" fill="${k.col}" ${k.glow ? `style="filter:drop-shadow(0 0 3px ${k.glow})"` : ''}/><path d="M31 6.5q5 2 5 5.5t-5 5.5" stroke="${k.edge}" stroke-width="2" fill="none"/></g></svg>`,
  belt: k => `<svg viewBox="0 0 40 40"><rect x="3" y="15" width="34" height="9" rx="2" fill="${k.belt}"/><rect x="7" y="20" width="7" height="11" rx="1.5" fill="#8a5a2e"/><rect x="26" y="20" width="7" height="9" rx="1.5" fill="#8a5a2e"/><rect x="16" y="13" width="9" height="13" rx="2" fill="none" stroke="${k.buckle}" stroke-width="2.5"/></svg>`,
  body: k => `<svg viewBox="0 0 40 40"><path d="M14 6l-10 6 4 8 5-3v19h14V17l5 3 4-8-10-6q-6 5-12 0z" fill="${fillOf(k.shirt)}"/>${k.cloak ? `<path d="M14 6q-6 14-3 30h4V17z" fill="${k.cloak}"/>` : ''}</svg>`,
  hat: {
    beanie: `<path d="M8 27q12-28 24 0z" fill="#c0392b"/><rect x="6" y="24" width="28" height="7" rx="3.5" fill="#8e2a20"/><circle cx="20" cy="8" r="4" fill="#f3e6d0"/>`,
    hood: `<path d="M6 34q-2-28 14-28t14 28q-4-14-14-14T6 34z" fill="#2f5a2c"/>`,
    minehelm: `<path d="M8 28q0-20 12-20t12 20z" fill="#e8b830"/><rect x="5" y="26" width="30" height="5" rx="2" fill="#c99a20"/><circle cx="20" cy="16" r="4" fill="#fff6c0" stroke="#8a6a10" stroke-width="1.5"/>`,
    goggles: `<rect x="4" y="18" width="32" height="5" rx="2" fill="#5a3a24"/><circle cx="13" cy="20" r="7" fill="#2a6a7a" stroke="#c9a24a" stroke-width="2"/><circle cx="27" cy="20" r="7" fill="#2a6a7a" stroke="#c9a24a" stroke-width="2"/>`,
    helm: `<path d="M8 32q0-26 12-26t12 26z" fill="#9aa3ab"/><rect x="18" y="6" width="4" height="26" fill="#7f8992"/>`,
    cap: `<path d="M6 28q14-22 28 0z" fill="#4f6b3a"/><path d="M26 15q10-8 6-13" stroke="#c0392b" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    wizard: `<path d="M9 30h22L22 4q-3-3-5 1z" fill="#3f5a9e"/><rect x="4" y="28" width="32" height="6" rx="3" fill="#2f4a8e"/><circle cx="18" cy="18" r="1.6" fill="#f2d36b"/>`,
    leaf: `<path d="M6 26q14-10 28 0" stroke="#4f9a4a" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="11" cy="20" rx="5" ry="3" fill="#6fbf5a" transform="rotate(-30 11 20)"/><ellipse cx="20" cy="16" rx="5" ry="3" fill="#6fbf5a"/><ellipse cx="29" cy="20" rx="5" ry="3" fill="#6fbf5a" transform="rotate(30 29 20)"/>`,
  },
};
/* Stand-in icons for forged gear that doesn't have its painted icon yet: a simple shape in the metal's colors */
let icN = 0;   // each drawn icon gets its own gradient name: one inside a hidden pop-up can't color the others
const gGrad = (k, id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="${k.col}"/><stop offset="1" stop-color="${k.dk}"/></linearGradient></defs>`;
const GEAR_IC = {
  dagger: g => `<path d="M27 6l3 3-12 14-3-3z" fill="${g}" stroke="#2a1c10" stroke-width="1.2" stroke-linejoin="round"/><path d="M11 21l8 8M13 25l-5 5" stroke="#6b4226" stroke-width="3.4" stroke-linecap="round"/><path d="M10 22l8 8" stroke="#c9a24a" stroke-width="2.4" stroke-linecap="round"/>`,
  whammer: g => `<path d="M10 33L24 14" stroke="#6b4226" stroke-width="3.6" stroke-linecap="round"/><rect x="18" y="4" width="16" height="12" rx="2.5" transform="rotate(37 26 10)" fill="${g}" stroke="#2a1c10" stroke-width="1.2"/>`,
  gsword: g => `<path d="M31 3l4 2-19 22-4-3z" fill="${g}" stroke="#2a1c10" stroke-width="1.2" stroke-linejoin="round"/><path d="M8 22l10 9" stroke="#c9a24a" stroke-width="3" stroke-linecap="round"/><path d="M12 29l-6 6" stroke="#6b4226" stroke-width="3.6" stroke-linecap="round"/>`,
  baxe: g => `<path d="M9 35L28 9" stroke="#6b4226" stroke-width="3.4" stroke-linecap="round"/><path d="M21 6q10-3 15 7q-7 1-11 6q-5-6-4-13z" fill="${g}" stroke="#2a1c10" stroke-width="1.2" stroke-linejoin="round"/><path d="M24 18q-9 2-12-6q6-3 10 0z" fill="${g}" stroke="#2a1c10" stroke-width="1.2" stroke-linejoin="round"/>`,
  helm: g => `<path d="M8 27q0-19 12-19t12 19v5H8z" fill="${g}" stroke="#2a1c10" stroke-width="1.2"/><rect x="11" y="20" width="18" height="3.4" rx="1.4" fill="#1d150d"/><path d="M20 8v24" stroke="#2a1c10" stroke-width="1" opacity=".5"/>`,
  gloves: g => `<path d="M9 33V17q0-3 3-3t3 3v-6q0-3 2.5-3t2.5 3v4q0-3 2.5-3t2.5 3v4q1-3 3-2t2 3l-3 13z" fill="${g}" stroke="#2a1c10" stroke-width="1.2" stroke-linejoin="round"/><rect x="8" y="29" width="20" height="5" rx="1.5" fill="${'#6b4226'}"/>`,
  boots: g => `<path d="M12 6h10v18l10 3q2 1 2 4v3H8V28z" fill="${g}" stroke="#2a1c10" stroke-width="1.2" stroke-linejoin="round"/><rect x="8" y="31" width="26" height="3" fill="#3a2716"/><path d="M12 12h10" stroke="#2a1c10" opacity=".5"/>`,
  shield: g => `<path d="M20 5l13 4v10q0 11-13 16Q7 30 7 19V9z" fill="${g}" stroke="#2a1c10" stroke-width="1.2"/><path d="M20 9v22M10 17h20" stroke="#2a1c10" opacity=".35"/>`,
  legs: g => `<path d="M10 6h20l1 28h-8l-3-17-3 17H9z" fill="${g}" stroke="#2a1c10" stroke-width="1.2" stroke-linejoin="round"/><rect x="10" y="6" width="20" height="4" fill="#6b4226"/>`,
  plate: g => `<path d="M8 10l7-4h10l7 4-3 7v17H11V17z" fill="${g}" stroke="#2a1c10" stroke-width="1.2" stroke-linejoin="round"/><path d="M15 6q5 6 10 0" stroke="#2a1c10" fill="none"/><path d="M20 12v20M13 20h14" stroke="#2a1c10" opacity=".35"/>`,
};
const gearIcon = k => { const id = 'gg' + (++icN); return `<svg viewBox="0 0 40 40" class="gearic"${k.glow ? ` style="filter:drop-shadow(0 0 3px ${k.glow})"` : ''}>${gGrad(k, id)}${(GEAR_IC[k.gicon] || GEAR_IC.shield)(`url(#${id})`)}</svg>`; };
/* Gems: a cut stone in the gem's colors, with a sparkle */
const gemIcon = k => { const id = 'gm' + (++icN); return `<svg viewBox="0 0 40 40" class="gearic"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".3" stop-color="${k.gem}"/><stop offset="1" stop-color="${k.gem2}"/></linearGradient></defs>
  <path d="M10 13l5-6h10l5 6-10 21z" fill="url(#${id})" stroke="#1d150d" stroke-width="1.3" stroke-linejoin="round"/><path d="M10 13h20M15 7l2 6 3-6 3 6 2-6M17 13l3 21 3-21" fill="none" stroke="#1d150d" stroke-width=".9" opacity=".55"/>
  <path d="M31 4l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#fff" opacity=".9"/></svg>`; };
function itemIcon(id) {
  const it = ITEMS[id], k = it.look || {};
  if (k.iconImg || stImg(id, '')) return `<img class="iimg" src="${stImg(id, k.iconImg)}" alt="" draggable="false" loading="lazy" decoding="async">`;   // hand-painted icon
  if (k.gicon) return gearIcon(k);   // forged gear without its painted icon yet
  if (k.gem) return gemIcon(k);
  if (k.jewel) return jewelIcon(k.jewel, it.insc);   // 0.1.86: drawn ring or amulet until painted ones
  if (k.icon && ICONS.res[k.icon] && it.type !== 'resource') return `<svg viewBox="0 0 40 40">${ICONS.res[k.icon]}</svg>`;   // drawn icon for gear
  if (it.type === 'resource') return k.ore ? ICONS.ore(k) : k.bar ? ICONS.bar(k) : k.icon ? `<svg viewBox="0 0 40 40">${ICONS.res[k.icon]}</svg>` : ICONS.log(k);
  if (it.slot === 'mainHand') return (ICONS[k.tool] || ICONS.axe)(k);
  if (it.slot === 'body') return ICONS.body(k);
  if (it.slot === 'waist') return ICONS.belt(k);
  if (it.slot === 'head') return `<svg viewBox="0 0 40 40">${ICONS.hat[k.hat] || ''}</svg>`;
  return '';
}

/* ---------- the character ---------- */
const HATS = {
  beanie: `<path d="M125 90q16-26 32 0z" fill="#c0392b"/><rect x="123" y="85" width="36" height="7" rx="3.5" fill="#8e2a20"/><circle cx="141" cy="66" r="4.5" fill="#f3e6d0"/>`,
  hood: `<path d="M123 104q-4-32 19-32q20 0 19 26q-7-13-19-13q-11 0-19 19z" fill="#2f5a2c"/>`,
  minehelm: `<path d="M125 92q0-20 16-20t16 20z" fill="#e8b830"/><rect x="122" y="89" width="38" height="5" rx="2" fill="#c99a20"/><circle cx="150" cy="82" r="4" fill="#fff6c0" stroke="#8a6a10" stroke-width="1.2" style="filter:drop-shadow(0 0 4px #fff2a0)"/>`,
  goggles: `<rect x="125" y="84" width="33" height="4" rx="2" fill="#5a3a24"/><circle cx="146" cy="86" r="5" fill="#2a6a7a" stroke="#c9a24a" stroke-width="1.6"/><circle cx="134" cy="86" r="4" fill="#2a6a7a" stroke="#c9a24a" stroke-width="1.4"/>`,
  helm: `<path d="M125 98q0-24 16-24t16 24z" fill="#9aa3ab"/><rect x="139" y="74" width="4" height="24" fill="#7f8992"/><rect x="124" y="94" width="34" height="5" rx="2" fill="#7f8992"/>`,
  cap: `<path d="M125 91q16-22 32 0z" fill="#4f6b3a"/><path d="M150 80q12-12 7-22" stroke="#c0392b" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  wizard: `<path d="M126 89h32l-11-34q-4-6-8 1z" fill="#3f5a9e"/><rect x="121" y="85" width="42" height="7" rx="3.5" fill="#2f4a8e"/><circle cx="141" cy="72" r="2" fill="#f2d36b"/>`,
  leaf: `<path d="M127 83q14-7 28 0" stroke="#4f9a4a" stroke-width="3.5" fill="none" stroke-linecap="round"/><ellipse cx="131" cy="79" rx="4" ry="2.4" fill="#6fbf5a" transform="rotate(-30 131 79)"/><ellipse cx="141" cy="76" rx="4" ry="2.4" fill="#6fbf5a"/><ellipse cx="151" cy="79" rx="4" ry="2.4" fill="#6fbf5a" transform="rotate(30 151 79)"/>`,
};
/* Tool held in the swinging arm; add pickaxe, rod and so on here */
const TOOLS = {
  rod: k => `<path d="M172 124L234 66" stroke="#6b3d20" stroke-width="3.4" stroke-linecap="round"/><path d="M196 102L234 66" stroke="${k.col}" stroke-width="2.6" stroke-linecap="round" ${k.glow ? `style="filter:drop-shadow(0 0 4px ${k.glow})"` : ''}/>
    <circle cx="184" cy="117" r="4.5" fill="${k.col}" stroke="#3a2416" stroke-width="1"/>${k.band ? '<g stroke="#5a6069" stroke-width="3.6"><path d="M204 95.5l1.6 1.6M216 84.5l1.6 1.6M226 75l1.4 1.4"/></g>' : ''}<path d="M234 66Q262 110 266 196" stroke="#f4f4f0" stroke-width=".9" fill="none" opacity=".9"/>
    <g class="bob"><circle cx="266" cy="198" r="4" fill="#e04a3a" stroke="#3a2416" stroke-width=".8"/><path d="M262 198h8" stroke="#fff" stroke-width="1.4"/></g>`,
  /* Fishing net: a pole with a hoop dipped in the water */
  net: k => `<path d="M172 124L246 186" stroke="#8a5a2e" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="256" cy="194" rx="14" ry="5" fill="none" stroke="${k.col}" stroke-width="2.4" transform="rotate(20 256 194)"/>
    <path d="M243 190q6 20 14 20q8 0 12-16" fill="#e8dcc0" fill-opacity=".35" stroke="#e8dcc0" stroke-width="1"/><path d="M248 192l6 16M256 194l2 15M263 196l-2 12" stroke="#e8dcc0" stroke-width=".8"/>`,
  /* Harpoon: a long spear held point down toward the water (the arm thrusts it, see .spear) */
  harpoon: k => `<rect x="160" y="120" width="88" height="4" rx="2" fill="#7a4a24"/>${k.band ? '<g fill="#c9a24a"><rect x="196" y="119" width="4" height="6" rx="1"/><rect x="226" y="119" width="4" height="6" rx="1"/></g>' : ''}
    <path d="M246 117l20 5-20 5z" fill="${k.col}" stroke="#3a2416" stroke-width=".8"/><path d="M250 117l-6-5M250 127l-6 5" stroke="${k.col}" stroke-width="2.2" stroke-linecap="round"/><path d="M160 122q-10 4-14 14" stroke="#e8dcc0" stroke-width="1.2" fill="none"/>`,
  knife: k => `<rect x="170" y="119" width="14" height="6" rx="2.5" fill="#7a4a24"/><path d="M184 118.5l18 2.6q2 .9 0 1.8l-18 2.6z" fill="${k.col}"/>`,
  pick: k => `<rect x="172" y="119.5" width="44" height="5" rx="2.5" fill="#8a5a2e"/><path d="M208 102q14 4 14 20q0 16-14 20q6-20 0-40z" fill="${k.col}" ${k.glow ? `style="filter:drop-shadow(0 0 4px ${k.glow})"` : ''}/><path d="M218 112q3 10 0 20" stroke="#fff" opacity=".35" stroke-width="2" fill="none"/>`,
  hammer: k => `<rect x="172" y="119.5" width="36" height="5" rx="2.5" fill="#8a5a2e"/><rect x="204" y="110" width="14" height="24" rx="3" fill="${k.col}"/><rect x="206" y="112" width="3" height="20" fill="#fff" opacity=".3"/>`,
  sword: k => `<rect x="174" y="120" width="10" height="4" fill="#5a3a1e"/><rect x="183" y="113" width="4" height="18" rx="1.5" fill="#c9a24a"/><path d="M187 119.5h34l7 2.5-7 2.5h-34z" fill="${k.col}"/><path d="M189 121h30" stroke="#fff" opacity=".5"/>`,
  bow: k => `<path d="M183 94q20 28 0 56" stroke="${k.col}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M183 94l-7 28 7 28" stroke="#eee" stroke-width="1" fill="none"/><path d="M176 122h34" stroke="#8a5a2e" stroke-width="2"/><path d="M210 119l7 3-7 3z" fill="#c9c9c9"/>`,
  staff: k => `<rect x="168" y="120" width="46" height="4" rx="2" fill="#6b4a2e"/><circle cx="218" cy="122" r="6.5" fill="${k.col}" style="filter:drop-shadow(0 0 5px ${k.col})"/>`,
  axe: k => `<rect x="172" y="119.5" width="46" height="5" rx="2.5" fill="#8a5a2e"/><path d="M206 111h8q12 0 14 11q-2 11-14 11h-8z" fill="${k.col}" ${k.glow ? `style="filter:drop-shadow(0 0 4px ${k.glow})"` : ''}/><path d="M222 113q8 3 8 9t-8 9" stroke="${k.edge}" stroke-width="2.5" fill="none"/>`,
};

/* Hand-drawn character: a 5-frame sheet (ready, raise, overhead, strike, follow-through).
   Each frame is 453 x 506; the frame shown is picked by the .frames animation in sync with the swing. */
const spriteHero = src => `<ellipse cx="152" cy="205" rx="30" ry="5" fill="#000" opacity=".18"/>
  <svg x="107" y="67.5" width="126" height="141" viewBox="0 0 453 506" overflow="hidden"><image class="frames" href="${src}" width="2265" height="506" preserveAspectRatio="none"/></svg>`;
/* Layered character: the skill's base sheet (no tool) with outfit, hat and tool sheets stacked on top.
   Every layer is a 5-frame sheet on the same 512 x 512 grid, so they all move together. */
/* n: frames in the sheet, fw: each frame's width (5 frames of 512 unless the art says otherwise; the fishing sheet is 7 frames of 600, wider for the cast) */
const layerHero = (srcs, [x, y, s] = [98, 67, 144.5], n = 5, fw = 512, mode = '') => `<ellipse cx="152" cy="205" rx="30" ry="5" fill="#000" opacity=".18"/>
  <svg x="${x}" y="${y}" width="${s * fw / 512}" height="${s}" viewBox="0 0 ${fw} 512" overflow="hidden">${srcs.map(s => `<image class="frames" data-w="${fw}" data-n="${n}"${mode ? ` data-mode="${mode}"` : ''} href="${s}" width="${fw * n}" height="512" preserveAspectRatio="none"/>`).join('')}</svg>`;
/* The fighting character (0.1.73): every frame has a margin around the usual 512 x 512, so long weapons aren't cut off.
   Same 5 frames and timing. Its art is in art/hero/fight: base, then the shield, then the weapon */
const padHero = (srcs, [x, y, s], pad) => { const k = s / 512, w = 512 + pad * 2; return `<ellipse cx="152" cy="205" rx="30" ry="5" fill="#000" opacity=".18"/>
  <svg x="${x - pad * k}" y="${y - pad * k}" width="${w * k}" height="${w * k}" viewBox="0 0 ${w} ${w}" overflow="hidden">${srcs.map(u => `<image class="frames" data-w="${w}" data-n="5" href="${u}" width="${w * 5}" height="${w}" preserveAspectRatio="none"/>`).join('')}</svg>`; };
/* Armor on the fighter (0.1.74). The hero is put together from parts: feet, legs, body, head and both hands, each either his own
   (parts-base) or from the metal he's wearing there (parts-<metal>). The armored figure stands a little differently in each frame,
   so parts are lined up at the neck, waist, wrists and ankles, and the weapon follows the fist.
   DOLL, for each kind of figure and each of the 5 frames:
     p: part -> [x, y, w, h in its sheet, then where it goes on the figure]; n, w, h1, h2, f1, f2: neck, waist, wrists, ankles; g: middle of the weapon fist
   The finished 5-frame sheet is kept, so it's one picture to animate however much he's wearing. */
const DOLL = {base:[{p:{f1:[1628,207,70,60,198,517],f2:[1848,207,90,58,366,517],legs:[226,207,209,149,212,378],body:[1749,0,169,161,215,259],head:[1349,0,203,166,222,119],h2:[1310,207,44,62,357,323],h1:[339,367,58,54,219,382]},n:[325,280],w:[320,374],h1:[248,392],h2:[366,362],f1:[234,527],f2:[394,527],g:[245,414]},{p:{f1:[1777,207,69,59,189,517],f2:[188,367,89,56,362,517],legs:[0,207,224,158,207,369],body:[1554,0,193,162,195,259],head:[976,0,198,168,230,121],h2:[1262,207,46,65,361,321],h1:[399,367,59,50,154,274]},n:[328,282],w:[326,374],h1:[203,303],h2:[370,364],f1:[229,527],f2:[392,527],g:[181,300]},{p:{f1:[1700,207,75,60,178,517],f2:[1940,207,95,58,355,517],legs:[437,207,240,146,197,381],body:[0,0,188,205,224,219],head:[190,0,201,189,289,133],h2:[1435,207,49,61,383,339],h1:[279,367,58,56,215,188]},n:[376,290],w:[351,378],h1:[256,236],h2:[392,380],f1:[222,527],f2:[388,527],g:[244,213]},{p:{f1:[1486,207,78,61,165,517],f2:[95,367,91,57,344,517],legs:[679,207,256,144,185,383],body:[1176,0,171,168,263,258],head:[577,0,196,171,296,138],h1:[1200,207,60,66,388,369]},n:[385,287],w:[345,380],h1:[416,382],h2:0,f1:[210,527],f2:[378,527],g:[419,405]},{p:{f1:[1356,207,77,62,159,517],f2:[0,367,93,58,339,517],legs:[937,207,261,138,179,389],body:[393,0,182,173,249,263],head:[775,0,199,169,286,139],h1:[1566,207,60,61,383,398]},n:[380,288],w:[336,383],h1:[414,408],h2:0,f1:[204,527],f2:[374,527],g:[413,433]}],armor:[{p:{f1:[1710,268,69,60,39,501],f2:[103,424,96,59,213,501],legs:[770,0,228,165,47,346],body:[1415,0,185,159,62,240],head:[932,268,187,145,79,128],h2:[1372,268,53,71,207,295],h1:[404,424,62,58,65,364]},n:[181,263],w:[184,358],h1:[96,375],h2:[216,342],f1:[71,511],f2:[243,511],g:[96,396]},{p:{f1:[1781,268,74,60,36,501],f2:[201,424,98,59,219,501],legs:[1173,0,240,160,43,351],body:[358,0,205,175,43,225],head:[1121,268,194,143,79,129],h2:[1317,268,53,74,210,298],h1:[468,424,58,54,0,236]},n:[184,263],w:[184,357],h1:[50,263],h2:[219,343],f1:[69,511],f2:[252,511],g:[26,259]},{p:{f1:[1557,268,74,61,39,501],f2:[1857,268,99,60,223,501],legs:[690,268,240,149,48,362],body:[0,0,179,266,68,139],head:[1000,0,171,164,112,134],h2:[1427,268,54,69,207,313],h1:[654,424,64,46,87,127]},n:[189,273],w:[186,360],h1:[119,168],h2:[216,356],f1:[74,511],f2:[256,511],g:[127,149]},{p:{f1:[1633,268,75,61,40,501],f2:[301,424,101,59,235,501],legs:[1602,0,256,155,48,356],body:[181,0,175,183,103,223],head:[0,268,211,154,113,132],h1:[528,424,61,53,229,346]},n:[226,266],w:[200,361],h1:[255,358],h2:0,f1:[74,511],f2:[270,511],g:[260,375]},{p:{f1:[1483,268,72,62,38,501],f2:[0,424,101,60,209,501],legs:[431,268,257,150,45,361],body:[565,0,203,169,103,236],head:[213,268,216,152,124,135],h1:[591,424,61,53,240,371]},n:[246,266],w:[199,361],h1:[267,381],h2:0,f1:[72,511],f2:[246,511],g:[271,402]}]};
const DOLL_W = 800, DOLL_PAD = 144;   // frame size of the finished sheet, and its margin round the usual 512 (armor lifts the weapon higher than the art's own 96)
const dolls = new Map();              // what's worn -> { url } once it's ready; the last few are kept
const dollPart = m => `art/hero/fight/parts4-${m}.webp`;
const dollImg = src => new Promise((ok, no) => { let n = 0; const go = () => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { if (n++ < 3) setTimeout(go, 800 * n); else no(new Error('art ' + src)); }; i.src = src + (n ? `?r=${n}` : ''); }; go(); });
function dollDraw(x, wear, pic, shield, weapon, base) {
  const pad = (DOLL_W - 704) / 2, bare = !Object.keys(wear).length;
  /* 0.1.74c: the back foot stays planted. The art drifts left through the swing, so each frame is moved to keep that ankle where it is in the first frame */
  const ankle = i => { const L = DOLL[wear.legs ? 'armor' : 'base'][i]; return DOLL.base[i].w[0] - L.w[0] + L.f1[0]; };
  for (let i = 0; i < 5; i++) {
    const slide = Math.round(ankle(0) - ankle(i)) + (wear.feet ? 0 : [0, 4, 8, 9, 9][i]), lift = wear.feet ? 0 : [0, 1, 0, -1, -2][i];   // his own boots tip over the heel: measured by the heel instead
    const kind = s => DOLL[wear[s] ? 'armor' : 'base'][i], B = DOLL.base[i], legs = kind('legs'), body = kind('body'), head = kind('head'), feet = kind('feet'), hand = kind('hands');
    const add = (a, b, c) => [a[0] + b[0] - c[0], a[1] + b[1] - c[1]];
    const lo = [B.w[0] - legs.w[0], 527 - legs.f1[1]], bo = add(lo, legs.w, body.w), ho = add(bo, body.n, head.n), h1 = add(bo, body.h1, hand.h1), h2 = body.h2 && hand.h2 && add(bo, body.h2, hand.h2);
    x.save(); x.beginPath(); x.rect(i * DOLL_W, 0, DOLL_W, DOLL_W); x.clip(); x.translate(i * DOLL_W + pad + slide, pad + lift);
    const put = (slot, k, o) => { const c = kind(slot).p[k]; if (c && o) x.drawImage(pic[wear[slot] || 'base'], c[0], c[1], c[2], c[3], c[4] + o[0], c[5] + o[1], c[2], c[3]); };
    const sheet = (im, o) => im && x.drawImage(im, i * 704, 0, 704, 704, o[0], o[1], 704, 704);
    const so = body.h2 ? add(bo, body.h2, B.h2) : add(bo, body.w, B.w), behind = !body.h2;   // last two frames: the shield arm is behind him
    if (behind && shield && wear.body) { const k = .8, r = i === 3 ? 478 : 462, t = i === 3 ? 298 : 301; x.drawImage(shield, 0, 0, 704, 704, so[0] - 12 + r - 458 * k, so[1] + t - 276 * k, 704 * k, 704 * k); }   // those frames' art is trimmed round the unarmored body: in armor, the first frame's whole shield goes there, a bit smaller
    else if (behind) sheet(shield, so);
    if (bare) sheet(base, [0, 0]); else {
    put('feet', 'f1', add(lo, legs.f1, feet.f1)); put('feet', 'f2', add(lo, legs.f2, feet.f2)); put('legs', 'legs', lo);
    if (i === 2) { put('head', 'head', ho); put('body', 'body', bo); } else { put('body', 'body', bo); put('head', 'head', ho); }
    put('hands', 'h2', h2); }
    if (!behind) sheet(shield, so);
    if (!bare) put('hands', 'h1', h1); const wo = add(h1, hand.g, B.g), near = wear.hands && [0, 0, 0, [-13, -3], [-13, -8]][i];   // a gauntlet is smaller than the bare fist the grip was drawn for: closer in on the strike
    sheet(weapon, near ? [wo[0] + near[0], wo[1] + near[1]] : wo);
    x.restore();
  }
}
async function dollMake(key, wear, off, main, base) {
  const d = {}; dolls.set(key, d);
  try {
    const pic = {}, need = Object.keys(wear).length ? [...new Set(['head', 'body', 'legs', 'hands', 'feet'].map(s => wear[s] || 'base'))] : [];   // without armor his own whole picture is used
    const [sh, wp, bs] = await Promise.all([off && dollImg(off), main && dollImg(main), !need.length && dollImg(base), ...need.map(async m => { pic[m] = await dollImg(dollPart(m)); })]);
    const c = document.createElement('canvas'); c.width = DOLL_W * 5; c.height = DOLL_W;
    dollDraw(c.getContext('2d'), wear, pic, sh, wp, bs);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/png')); c.width = c.height = 0;   // give the memory back right away (iPhones keep it otherwise)
    if (!blob) throw new Error('no picture');
    d.url = URL.createObjectURL(blob);
    await new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = no; i.src = d.url; d.img = i; });
    dollBad.delete(key);
    dollShow(key);
    for (const [k, v] of dolls) { if (dolls.size <= 4) break; if (k !== key && v.url && !document.querySelector(`svg[data-doll="${k}"]`)) { URL.revokeObjectURL(v.url); dolls.delete(k); } }
  } catch (e) { dolls.delete(key); dollBad.add(key); dollShow(key); }   // didn't load: he's drawn without the armor, and it's tried again the next time
}
const dollBad = new Set();
const dollPic = (key, plain) => { const u = dolls.get(key)?.url; if (!u) return dollBad.has(key) ? `<svg x="48" y="48" width="704" height="704" viewBox="0 0 704 704" overflow="hidden">${plain.split('|').map(h => `<image class="frames" decoding="sync" data-w="704" data-n="5" href="${h}" width="3520" height="704" preserveAspectRatio="none"/>`).join('')}</svg>` : ''; return [u].map(h => `<image class="frames" decoding="sync" data-w="${DOLL_W}" data-n="5" href="${h}" width="${DOLL_W * 5}" height="${DOLL_W}" preserveAspectRatio="none"/>`).join(''); };
/* It's ready (or couldn't be made): put it in wherever that outfit is on screen, the fight and the Equipment pop-up */
function dollShow(key) {
  document.querySelectorAll('svg[data-doll]').forEach(g => {
    if (g.dataset.doll !== key) return;
    const still = !!g.closest('.eqhero'), x = still ? 0 : g.querySelector('.frames')?.getAttribute('x') || 0;
    g.innerHTML = dollPic(key, g.dataset.plain).replace(/<image class="frames"/g, still ? '<image x="0"' : `<image class="frames" x="${x}"`);
  });
}
function dollHero(wear, layers, [x, y, s]) {
  const key = JSON.stringify([wear, layers]).replace(/"/g, "'"), k = s / 512, w = DOLL_W * k, [base, off, main] = layers;
  if (!dolls.get(key)) dollMake(key, wear, off, main, base);
  return `<ellipse cx="152" cy="205" rx="30" ry="5" fill="#000" opacity=".18"/><svg data-doll="${key}" data-plain="${layers.filter(Boolean).join('|')}" x="${x - DOLL_PAD * k}" y="${y - DOLL_PAD * k}" width="${w}" height="${w}" viewBox="0 0 ${DOLL_W} ${DOLL_W}" overflow="hidden">${dollPic(key, layers.filter(Boolean).join('|'))}</svg>`;
}
function heroSVG(sk) {
  if (actHas(sk)) return heroAct(sk, shown());   // the new heroes (js/acts.js)
  const ld = loadout(sk);
  const tool = ITEMS[ld.mainHand || (sk === vs && shown()?.tool)]?.look || {};   // Fishing before your first catch: the tool this spot uses
  const skill = typeof sk === 'string' ? SKILL[sk] : sk;
  if (skill?.heroBase) {
    const lay = slot => ITEMS[ld[slot]]?.look?.layer;
    const wear = {}; if (skill.heroPad) for (const s of ['head', 'body', 'legs', 'hands', 'feet']) { const m = ITEMS[ld[s]]?.look?.part; if (m) wear[s] = m; }
    if (skill.heroPad) return dollHero(wear, [skill.heroBase, lay('offHand') || null, lay('mainHand') || null], skill.heroRect);   // the fighter is always put together on a canvas (armor, planted feet)
    const h = skill.heroPad ? padHero([skill.heroBase, lay('offHand'), lay('mainHand')].filter(Boolean), skill.heroRect, skill.heroPad) : layerHero([ITEMS[ld.body]?.look?.base || skill.heroBase, lay('body'), lay('head'), lay('waist'), lay('offHand'), lay('mainHand'), lay('hands')].filter(Boolean), skill.heroRect);   // heroRect: where that base's figure sits
    if (skill.hold && (skill.id === 'jewel' || skill.id === 'faith')) return h.replace(/<\/svg>\s*$/, '<g id="holdItem"></g></svg>');   // 0.1.86a: the gem sits on the bench, in front of it
    if (skill.hold) return h.replace('<image class="frames"', '<g id="holdItem"></g><image class="frames"');   // Fletching: what you're working on sits in the empty hand, behind the fist
    return skill.pan && !(typeof story === 'function' && story('cooking')) ? h.replace(/<\/svg>$/, '<image id="panFood" width="54" height="54" href="" preserveAspectRatio="xMidYMid meet"/></svg>') : h;   // food in the frying pan
  }
  if (tool.full) { const lay = slot => ITEMS[ld[slot]]?.look?.layer; return layerHero([tool.full, lay('body'), lay('head')].filter(Boolean), [97, 64, 155.4], tool.frames || 5, tool.frameW || 512, tool.cast ? 'cast' : ''); }   // a whole character drawn with its tool (512 frames, figure a little smaller)
  if (tool.sprite) return spriteHero(tool.sprite);
  const body = ITEMS[ld.body]?.look || { shirt: '#9a8f80', pants: '#4a3b2e' };
  const hat = ld.head ? ITEMS[ld.head]?.look?.hat : null;
  const shirt = fillOf(body.shirt);
  return `<g class="body">
  <ellipse cx="141" cy="205" rx="28" ry="5" fill="#000" opacity=".18"/>
  ${body.cloak ? `<path d="M124 116q-16 32-8 66l34-6z" fill="${body.cloak}"/>` : ''}
  <rect x="128" y="160" width="11" height="38" rx="4" fill="${body.pants}"/><rect x="143" y="160" width="11" height="38" rx="4" fill="${body.pants}"/>
  <rect x="124" y="195" width="17" height="9" rx="3" fill="#3a2716"/><rect x="141" y="195" width="18" height="9" rx="3" fill="#3a2716"/>
  <rect x="121" y="120" width="10" height="34" rx="5" fill="${shirt}" transform="rotate(14 126 122)"/>
  <rect x="122" y="113" width="38" height="${body.robe ? 62 : 52}" rx="12" fill="${shirt}"/>
  ${body.overalls ? `<rect x="128" y="128" width="26" height="34" rx="4" fill="${body.overalls}"/><rect x="130" y="113" width="4" height="18" fill="${body.overalls}"/><rect x="148" y="113" width="4" height="18" fill="${body.overalls}"/>` : ''}
  ${body.apron ? `<path d="M128 124h26v46q-13 6-26 0z" fill="${body.apron}"/><path d="M131 124l5-10M151 124l-5-10" stroke="${body.apron}" stroke-width="2"/>` : ''}
  <rect x="122" y="155" width="38" height="7" fill="#3a2716"/><rect x="137" y="155" width="8" height="7" rx="1" fill="#f2b43c"/>
  <rect x="136" y="104" width="10" height="10" fill="#e0a77c"/>
  <circle cx="141" cy="94" r="15" fill="#f0bf93"/>
  <path d="M126 93q0-17 15-17q15 0 16 12q-10-4-18-2q-6 2-13 7z" fill="#6b3d20"/>
  <circle cx="149" cy="93" r="2" fill="#2a1d14"/>
  <path d="M147 101q4 2.5 7-1" stroke="#9a5a3a" fill="none" stroke-width="1.6" stroke-linecap="round"/>
  ${hat ? HATS[hat] || '' : ''}
  </g>
  <g class="arm">
  <rect x="145" y="117" width="31" height="10" rx="5" fill="${shirt}"/>
  ${(TOOLS[tool.tool] || TOOLS.axe)(tool)}
  <circle cx="178" cy="122" r="6" fill="#f0bf93"/>
  </g>`;
}

/* 0.1.86: a ring or an amulet in its metal with its gem (a glow when inscribed) */
const JEWEL_SHEET = { src: 'art/icons/jewelry-v1.webp', gems: ['opal', 'sapphire', 'emerald', 'ruby', 'diamond'], rows: ['silver-ring', 'silver-amulet', 'gold-ring', 'gold-amulet'] };
function jewelIcon(j, insc) {
  const glow = insc ? '<circle cx="20" cy="20" r="18" fill="none" stroke="#f4d77a" stroke-width="1.5" stroke-dasharray="2 3" opacity=".8"/>' : '';
  /* 0.1.90e: the painted rings and amulets, all 20 on one sheet (one file): a column per gem, a row per metal and piece */
  const col = JEWEL_SHEET.gems.indexOf(j.gem), row = JEWEL_SHEET.rows.indexOf(`${j.metal}-${j.piece}`);
  if (col >= 0 && row >= 0 && typeof story === 'function' && story('logging')) return `<svg viewBox="0 0 40 40"><image href="art/story/item-jw_${j.piece}_${j.metal}_${j.gem}.webp" width="40" height="40"/>${glow}</svg>`;   // the storybook look's own
  if (col >= 0 && row >= 0) return `<svg viewBox="0 0 40 40"><svg width="40" height="40" viewBox="${col * 192} ${row * 192} 192 192"><image href="${JEWEL_SHEET.src}" width="960" height="768"/></svg>${glow}</svg>`;
  if (j.piece === 'ring') return `<svg viewBox="0 0 40 40">${glow}<ellipse cx="20" cy="24" rx="11" ry="10" fill="none" stroke="${j.c2}" stroke-width="5"/><ellipse cx="20" cy="24" rx="11" ry="10" fill="none" stroke="${j.c}" stroke-width="3"/><path d="M14 11l6-5 6 5-6 6z" fill="${j.g}" stroke="${j.g2}" stroke-width="1.2"/><path d="M17 10l3-2.5 2 2" stroke="#fff" stroke-width="1" fill="none" opacity=".7"/></svg>`;
  return `<svg viewBox="0 0 40 40">${glow}<path d="M8 6q12 22 24 0" fill="none" stroke="${j.c2}" stroke-width="3"/><path d="M8 6q12 22 24 0" fill="none" stroke="${j.c}" stroke-width="1.6" stroke-dasharray="2 1.5"/><circle cx="20" cy="26" r="8" fill="${j.c}" stroke="${j.c2}" stroke-width="2"/><path d="M20 20l5 6-5 6-5-6z" fill="${j.g}" stroke="${j.g2}" stroke-width="1"/></svg>`;
}
