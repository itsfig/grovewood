/* The new heroes' looks: skin, hair, eyes and clothes.
   Each hero has one picture with every part drawn in rows (12 frames each), and a mask of the same size that says what every dot is:
   red = which part, green = how much it is skin, blue = the shaved side of his head. The colours are worked out here, on the
   player's own device, so any mix of colours needs no extra downloads. */

const LOOK_ART = {
  /* the relaxed pose for making a hero and for profiles. rows: [x, y, w, h in the picture, x, y on the hero], back to front */
  idle: { src: 'art/hero/look/idle-', w: 164, h: 384, foot: 380, face: [88, 84], ms: [300, 310, 310, 310, 280, 80, 80, 80, 300, 330, 330, 300], rows: {"m":[[0,339,93,129,4,163],[0,642,22,46,109,54],[0,0,126,337,32,44],[266,642,14,4,97,98],[436,642,41,16,79,74],[930,642,42,10,77,68],[0,470,121,105,23,8],[0,577,108,63,29,108]],"f":[[0,342,93,133,5,158],[0,590,83,62,44,56],[0,0,124,340,35,41],[0,711,13,7,98,95],[158,711,41,16,78,70],[652,711,42,10,77,65],[0,477,132,111,15,13],[0,654,104,55,30,113]]} },
};
/* how light and warm each drawing's own skin is, and the colours its parts were drawn in */
const LOOK_REF = {
  m: { skin: [78.857, 20.172, 30.734], hair: [141, 90, 61], eyes: [96, 86, 74], cape: [80, 80, 70] },
  f: { skin: [81.458, 17.375, 25.734], hair: [98, 64, 49], eyes: [86, 112, 70], cape: [70, 89, 95] },
  both: { shirt: [205, 178, 152], tunic: [116, 76, 52], pants: [93, 71, 58], leather: [114, 75, 52] },
};
const LOOK_PART = { 1: 'hair', 2: 'eyes', 3: 'cape', 4: 'shirt', 5: 'tunic', 6: 'pants', 7: 'leather', 8: 'leather' };

/* ---------- the colours ----------
   [id, name, colour, how it's earned]. No 4th value: free for everyone. 'quest': a quest reward. 'dye': made with a dye */
const DYES = [['white', 'White', '#dcd8d0', 'dye'], ['red', 'Red', '#a22f2f', 'dye'], ['gold', 'Gold', '#cf942f', 'dye'], ['teal', 'Teal', '#2f7f7a', 'dye'], ['blue', 'Blue', '#2f4f9a', 'dye'], ['purple', 'Purple', '#6a3a94', 'dye'], ['pink', 'Pink', '#c26a93', 'dye'], ['black', 'Black', '#262229', 'dye']];
const LOOKS = {
  skin: { name: 'Skin', face: 1, of: [['1', 'Very light', '#ffe0cc'], ['2', 'Light', '#f9bf99'], ['3', 'Light tan', '#e2ab82'], ['4', 'Tan', '#c0865c'], ['5', 'Medium brown', '#ad744a'], ['6', 'Brown', '#99633f'], ['7', 'Dark brown', '#744833'], ['8', 'Very dark brown', '#573324'], ['vampire', 'Vampire White', '#e6e3ec', 'quest'], ['goblin', 'Goblin Green', '#7fa650', 'quest']] },
  hair: { name: 'Hair', face: 1, of: [['black', 'Black', '#1f2028'], ['dark', 'Dark brown', '#3b2a22'], ['chestnut', 'Chestnut', '#624031'], ['brown', 'Light brown', '#8d5a3d'], ['ginger', 'Ginger', '#b9552b'], ['blonde', 'Blonde', '#d9b064'], ['white', 'White', '#c9ccd4'], ['red', 'Red', '#8f2f2a'], ['pink', 'Pink', '#d2809f'], ['purple', 'Purple', '#7d56a8'], ['blue', 'Blue', '#4a78b0'], ['green', 'Green', '#4f8a68']] },
  eyes: { name: 'Eyes', face: 1, of: [['brown', 'Brown', '#7c5238'], ['dark', 'Dark brown', '#4a2f20'], ['green', 'Green', '#6f9246'], ['teal', 'Teal', '#3f8f7c'], ['blue', 'Blue', '#4f88c4'], ['gray', 'Gray', '#8c95a3'], ['pink', 'Pink', '#d27fb0'], ['indigo', 'Indigo', '#5a6fd0'], ['lime', 'Lime', '#a7c94a'], ['vampire', 'Vampire Red', '#e3262f', 'quest'], ['valkyrie', 'Valkyrie Gold', '#ffc832', 'quest'], ['phantom', 'Phantom Purple', '#a45cf5', 'quest']] },
  cape: { name: 'Cape', of: [['moss', 'Moss gray', '#4b5046'], ['slate', 'Slate', '#46595f'], ['brown', 'Brown', '#6b4630'], ['tan', 'Tan', '#8f8068'], ...DYES] },
  tunic: { name: 'Tunic', of: [['brown', 'Brown', '#744c34'], ['gray', 'Gray', '#5d5d66'], ['green', 'Green', '#3f5f3a'], ['tan', 'Tan', '#9a8262'], ...DYES] },
  shirt: { name: 'Shirt', of: [['cream', 'Cream', '#cdb298'], ['gray', 'Gray', '#8f8f96'], ['brown', 'Brown', '#7a5a42'], ['green', 'Green', '#66775a'], ...DYES] },
  pants: { name: 'Pants', of: [['brown', 'Brown', '#5d473a'], ['gray', 'Gray', '#4b4b52'], ['green', 'Green', '#3f5038'], ['tan', 'Tan', '#8a7354'], ...DYES] },
  leather: { name: 'Leather', of: [['brown', 'Brown', '#724b34'], ['dark', 'Dark brown', '#3f2a1e'], ['gray', 'Gray', '#5a5f68'], ['tan', 'Tan', '#9a6a3c'], ...DYES] },
};
const LOOK_DEF = {
  m: { h: 'm', skin: '2', hair: 'brown', eyes: 'brown', cape: 'moss', tunic: 'brown', shirt: 'cream', pants: 'brown', leather: 'brown' },
  f: { h: 'f', skin: '2', hair: 'chestnut', eyes: 'green', cape: 'slate', tunic: 'brown', shirt: 'cream', pants: 'brown', leather: 'brown' },
};
const LOOK_SOON = { quest: true, dye: true };   // neither is in the game yet: turned off with the first quest that gives a colour, and with Alchemy's dyes
const lookColor = (part, id) => LOOKS[part].of.find(c => c[0] === id);
const lookFree = (part, id, s = S) => { const c = lookColor(part, id); return !!c && (!c[3] || !LOOK_SOON[c[3]] && !!s.looks?.[part + ':' + id]); };   // S.looks: the colours this player has earned
/* a look that's safe to show: every part known, and (for your own hero) only colours you have */
function cleanLook(l, own = true, s = S) {
  const d = LOOK_DEF[l?.h === 'f' ? 'f' : 'm'], o = { h: d.h };
  for (const p in LOOKS) o[p] = l && lookColor(p, l[p]) && (!own || lookFree(p, l[p], s)) ? l[p] : d[p];
  return o;
}
/* a look as one short line for the Rankings, and back. Everyone's device works out the picture itself */
const packLook = s => s?.look && typeof s.look === 'object' ? Object.values(cleanLook(s.look, true, s)).join('.') : '';
function readLook(t) { const v = typeof t === 'string' ? t.split('.') : []; if (v[0] !== 'm' && v[0] !== 'f') return null; const o = { h: v[0] }; Object.keys(LOOKS).forEach((p, i) => { o[p] = v[i + 1]; }); return cleanLook(o, false); }

/* ---------- working out the colours ---------- */
const LK = (() => {
  const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }
  const gam = new Uint8ClampedArray(4097); for (let i = 0; i < 4097; i++) { const c = i / 4096; gam[i] = 255 * (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055) + .5; }
  const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, fi = t => t ** 3 > .008856 ? t ** 3 : (t - 16 / 116) / 7.787, sm = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const lab = (r, g, b) => { r = lin[r]; g = lin[g]; b = lin[b]; const x = f((.412453 * r + .35758 * g + .180423 * b) / .950456), y0 = .212671 * r + .71516 * g + .072169 * b, y = f(y0), z = f((.019334 * r + .119193 * g + .950227 * b) / 1.088754); return [y0 > .008856 ? 116 * y - 16 : 903.3 * y0, 500 * (x - y), 200 * (y - z)]; };
  const out = c => gam[Math.min(4096, Math.max(0, Math.round(c * 4096)))];
  const hex = s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16));

  /* one part in a new colour, keeping the drawing's own light and shade */
  function lut(ref, c, eye) {
    const rl = ref[0] * .3 + ref[1] * .59 + ref[2] * .11, o = new Uint8ClampedArray(768); c = hex(c);
    if (Math.abs(c[0] - ref[0]) + Math.abs(c[1] - ref[1]) + Math.abs(c[2] - ref[2]) < 6) return null;   // the colour it was drawn in
    for (let y = 0; y < 256; y++) { const u = y / rl; for (let k = 0; k < 3; k++) o[y * 3 + k] = u <= 1 ? c[k] * u ** .95 + (eye ? 0 : 5 * u * (1 - u)) : c[k] + (255 - c[k]) * Math.min(1, (u - 1) * .42); }
    return o;
  }
  /* skin: its own shading, blush and shine on the new tone. Real skin stays warm even where it shines; Vampire and Goblin skin doesn't have to */
  function skinTone(ref, c, id) {
    if (id === '2') return null;
    const [L0, a0, b0] = ref, t = lab(...hex(c)), dark = sm(74 - t[0], 0, 40), odd = isNaN(id), k = odd ? (id === 'goblin' ? .3 : .45) : .62 - .12 * dark, p = 1 + .12 * dark, q = 1 + .3 * dark;
    const stub = Math.min(1.08, Math.max(.42, (t[0] + 6) / (L0 + 6))) - 1;
    return { stub, px(d, i, w) {
      const [L, a, b] = lab(d[i], d[i + 1], d[i + 2]), u = L / L0, v = Math.min(u, 1), e = v ** .8;
      let nL = u <= 1 ? t[0] * u ** p : t[0] + (L - L0) * q, na = t[1] * e + (a - a0 * v) * k, nb = t[2] * e + (b - b0 * v) * k;
      if (!odd) { na = Math.max(na, t[1] * e * .6); nb = Math.max(nb, t[2] * e * .72); }
      nL = Math.min(100, Math.max(0, L + (nL - L) * w)); na = a + (na - a) * w; nb = b + (nb - b) * w;
      const y = nL > 7.9996 ? (nL + 16) / 116 : 7.787 * nL / 903.3 + 16 / 116, x = fi(y + na / 500) * .950456, z = fi(y - nb / 200) * 1.088754, Y = fi(y);
      return [out(3.240479 * x - 1.53715 * Y - .498535 * z), out(-.969256 * x + 1.875991 * Y + .041556 * z), out(.055648 * x - .204043 * Y + 1.057311 * z)];
    } };
  }
  function recolor(img, mask, luts, skin) {
    const d = img.data, m = mask.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const part = Math.round(m[i] / 20), w = m[i + 1] / 255, g = m[i + 2] / 255, l = luts[part], y = Math.round(d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) * 3, hair = part === 1;
      const t = skin && w > .003 ? skin.px(d, i, w) : null;
      if (hair) {
        const r = l ? l[y] : d[i], gg = l ? l[y + 1] : d[i + 1], b = l ? l[y + 2] : d[i + 2], T = t || [d[i], d[i + 1], d[i + 2]], s = skin ? skin.stub * .85 : 0, s1 = 1 + s * g, s2 = 1 + s * g * (1 - w);
        d[i] = (r * (1 - w) + T[0] * s1 * w) * s2; d[i + 1] = (gg * (1 - w) + T[1] * s1 * w) * s2; d[i + 2] = (b * (1 - w) + T[2] * s1 * w) * s2;
      } else {
        if (t) { d[i] = t[0]; d[i + 1] = t[1]; d[i + 2] = t[2]; }
        if (l) { const q = t ? Math.round(d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) * 3 : y; d[i] = l[q]; d[i + 1] = l[q + 1]; d[i + 2] = l[q + 2]; }
      }
    }
  }

  const pics = {};
  const load = src => pics[src] || (pics[src] = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); let again = 0; i.onerror = () => { if (!again++) { setTimeout(() => { i.src = src + (src.includes('?') ? '&' : '?') + 'r=1'; }, 500); return; } delete pics[src]; no(new Error('picture')); }; i.src = src; }));   // a picture that fails is asked for once more, straight from the site (sw.js)
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const px = (im, x, y, w, h) => { const c = canvas(w, h), t = c.getContext('2d', { willReadFrequently: true }); t.drawImage(im, x, y, w, h, 0, 0, w, h); return [c, t, t.getImageData(0, 0, w, h)]; };
  /* which colours each row needs, so changing the cape doesn't redo the face */
  const USES = [['cape'], ['hair'], ['skin', 'shirt', 'tunic', 'pants', 'leather'], ['skin'], ['skin', 'eyes'], ['skin'], ['skin', 'hair'], ['cape']], parts = {};
  /* the finished hero: one canvas with the 12 frames side by side */
  async function sheet(anim, look) {
    const A = LOOK_ART[anim], h = look.h, [im, mk] = await Promise.all([load(A.src + h + '.webp'), load(A.src + h + '-mask.webp')]);
    const c = canvas(A.w * 12, A.h), x = c.getContext('2d'), R = LOOK_REF[h];
    A.rows[h].forEach((r, n) => {
      const slot = anim + h + n, key = USES[n].map(p => look[p]).join();
      if (parts[slot]?.key !== key) {
        const [cv, t, d] = px(im, r[0], r[1], r[2] * 12, r[3]), m = px(mk, r[0], r[1], r[2] * 12, r[3])[2], luts = {};
        for (const q in LOOK_PART) { const p = LOOK_PART[q]; if (USES[n].includes(p)) luts[q] = lut(R[p] || LOOK_REF.both[p], lookColor(p, look[p])[2], p === 'eyes'); }
        recolor(d, m, luts, USES[n].includes('skin') ? skinTone(R.skin, lookColor('skin', look.skin)[2], look.skin) : null);
        t.putImageData(d, 0, 0); parts[slot] = { key, cv };
      }
      for (let i = 0; i < 12; i++) x.drawImage(parts[slot].cv, i * r[2], 0, r[2], r[3], i * A.w + r[4], r[5], r[2], r[3]);
    });
    return c;
  }
  /* one drawn layer of a skill's hero (js/acts.js) in this look. mk: its mask, or null when nothing in it changes colour */
  function layer(im, mk, x, y, w, h, look, ref, dye) {   // dye: { part: colour } for parts that take another colour than the look's (an archer's leather)
    const [cv, t, d] = px(im, x, y, w, h); if (!mk) return cv;
    const R = LOOK_REF[look.h], own = lookKey(look); if (layer.key !== own) { layer.key = own; layer.luts = {}; for (const q in LOOK_PART) { const p = LOOK_PART[q]; layer.luts[q] = lut(R[p] || LOOK_REF.both[p], lookColor(p, look[p])[2], p === 'eyes'); } }
    let luts = layer.luts; if (dye) { luts = { ...luts }; for (const q in dye) luts[q] = lut([84, 84, 84], dye[q]); }
    recolor(d, px(mk, x, y, w, h)[2], luts, skinTone(ref, lookColor('skin', look.skin)[2], look.skin)); t.putImageData(d, 0, 0); return cv;
  }
  const lookKey = l => Object.values(l).join();
  /* just the face, for the small round pictures: a square canvas, from the first frame */
  const FACE = [24, 6, 126];
  async function face(look) {
    const A = LOOK_ART.idle, h = look.h, [im, mk] = await Promise.all([load(A.src + h + '.webp'), load(A.src + h + '-mask.webp')]), R = LOOK_REF[h], [fx, fy, n] = FACE, c = canvas(n, n), x = c.getContext('2d');
    const luts = {}; for (const q in LOOK_PART) { const p = LOOK_PART[q]; luts[q] = lut(R[p] || LOOK_REF.both[p], lookColor(p, look[p])[2], p === 'eyes'); }
    const skin = skinTone(R.skin, lookColor('skin', look.skin)[2], look.skin);
    A.rows[h].forEach(([sx, sy, w, hh, dx, dy]) => {
      const x0 = Math.max(dx, fx), y0 = Math.max(dy, fy), W = Math.min(dx + w, fx + n) - x0, H = Math.min(dy + hh, fy + n) - y0; if (W <= 0 || H <= 0) return;
      const [cv, t, d] = px(im, sx + x0 - dx, sy + y0 - dy, W, H); recolor(d, px(mk, sx + x0 - dx, sy + y0 - dy, W, H)[2], luts, skin); t.putImageData(d, 0, 0); x.drawImage(cv, x0 - fx, y0 - fy);
    });
    return c;
  }
  /* The storybook heroes. Their map (art/story/look/) says for every dot which two parts it belongs to (red: first x 16 + second) and how much of each (green, blue).
     One pose at a time with a breath in between, so the game never stops. Gives back a canvas as big as the sheet x k */
  async function story(im, mk, h, look, k = 1, N = 12) {
    const R = STORY_REF[h], w = Math.round(im.naturalWidth / 12), H = im.naturalHeight, kw = Math.round(w * k), kh = Math.round(H * k), c = canvas(kw * N, kh), x = c.getContext('2d'), one = canvas(w, H), t = one.getContext('2d', { willReadFrequently: true }), two = canvas(w, H), q = two.getContext('2d', { willReadFrequently: true });
    const luts = STORY_PARTS.map(p => p && look[p] !== R.own[p] && p !== 'skin' ? lut(R[p], lookColor(p, look[p])[2], p === 'eyes') : null), skin = look.skin !== R.own.skin ? skinTone(R.skin, lookColor('skin', look.skin)[2], look.skin) : null, does = STORY_PARTS.map((p, i) => !!luts[i] || p === 'skin' && !!skin);
    x.imageSmoothingQuality = 'high'; q.imageSmoothingEnabled = false;   // a map's numbers must never be mixed
    const mw = mk.naturalWidth / 12, sm = canvas(Math.ceil(w / 8), Math.ceil(H / 8)), z = sm.getContext('2d', { willReadFrequently: true });
    for (let f = 0; f < N; f++) {
      if (f) await new Promise(ok => setTimeout(ok, 0));
      t.clearRect(0, 0, w, H); t.drawImage(im, f * w, 0, w, H, 0, 0, w, H); q.clearRect(0, 0, w, H); q.drawImage(mk, f * mw, 0, mw, mk.naturalHeight, 0, 0, w, H);
      z.clearRect(0, 0, sm.width, sm.height); z.drawImage(one, 0, 0, sm.width, sm.height); const e = z.getImageData(0, 0, sm.width, sm.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;   // only where something is drawn
      for (let i = 3, n = 0; i < e.length; i += 4, n++) if (e[i]) { const c = n % sm.width, r = (n - c) / sm.width; if (c < x0) x0 = c; if (c > x1) x1 = c; if (r < y0) y0 = r; if (r > y1) y1 = r; }
      if (x1 < 0) continue; x0 = Math.max(0, x0 * 8 - 8); y0 = Math.max(0, y0 * 8 - 8); const W1 = Math.min(w, x1 * 8 + 16) - x0, H1 = Math.min(H, y1 * 8 + 16) - y0;
      const D = t.getImageData(x0, y0, W1, H1), d = D.data, m = q.getImageData(x0, y0, W1, H1).data;
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3] || !m[i]) continue; const a = m[i] >> 4, b = m[i] & 15, A = does[a], B = b && does[b]; if (!A && !B) continue;
        const r = d[i], g = d[i + 1], u = d[i + 2], y = Math.round(r * .3 + g * .59 + u * .11) * 3; let wa = A ? m[i + 1] / 255 : 0, wb = B ? m[i + 2] / 255 : 0, o = Math.max(0, 1 - wa - wb), R0 = r * o, G0 = g * o, B0 = u * o;
        if (A) { const l = luts[a]; if (l) { R0 += l[y] * wa; G0 += l[y + 1] * wa; B0 += l[y + 2] * wa; } else { const z = skin.px(d, i, 1); R0 += z[0] * wa; G0 += z[1] * wa; B0 += z[2] * wa; } }
        if (B) { const l = luts[b]; if (l) { R0 += l[y] * wb; G0 += l[y + 1] * wb; B0 += l[y + 2] * wb; } else { const z = skin.px(d, i, 1); R0 += z[0] * wb; G0 += z[1] * wb; B0 += z[2] * wb; } }
        d[i] = R0; d[i + 1] = G0; d[i + 2] = B0;
      }
      t.putImageData(D, x0, y0); x.drawImage(one, 0, 0, w, H, f * kw, 0, kw, kh);
    }
    one.width = two.width = sm.width = 0; return c;
  }
  /* THE LIGHT AT NIGHT. Each place has its own, from what really shines there (0.2.01b).
     rim: the lights, [where it is from you: x, y; its colour; how strong]. shade: [the light it falls away from: x, y; how dark; its colour]; lights on both sides leave almost none. tint: the colour of the dark there, over everything
     fire: a fire or hot metal right beside you, drawn in the same picture: [x, y, where its stove or anvil starts, how dark it is far from it, colour], in a 512 frame */
  const MOON = '#8ebcff', LAMP = '#ffcb85', FIRE = '#ff9b48', GOLD = '#ffdf9e', NIGHT = '#36406e', DUSK = '#4a3b52';
  const PLACES = {
    moon: { rim: [[.72, -.7, MOON, 1.2]], shade: [.72, -.5, .5, NIGHT] },   // the lakes, the woods you log in, Troll Hills: only the moon, up on the right
    forest: { rim: [[.72, -.7, '#a4dcd2', 1.1]], shade: [.72, -.5, .5, '#2d4a4c'] },   // moonbeams through the leaves
    marsh: { rim: [[.72, -.7, '#aebcff', 1.1]], shade: [.72, -.5, .5, '#3a3a66'] },
    farm: { rim: [[-.8, -.5, LAMP, .62], [.7, -.72, MOON, .6]], shade: [-.8, -.3, .2, NIGHT], tint: ['#bcc8f0', .4] },   // the farmhouse's lantern on the left, the moon on the right
    peak: { rim: [[-.8, -.55, LAMP, .5], [.8, -.55, LAMP, .5], [-.3, -.95, MOON, .5]], shade: [0, -1, .24, NIGHT] },
    caverns: { rim: [[-.85, -.4, '#8fe6ff', .6], [.85, -.4, '#c9a4ff', .6]], shade: [0, -1, .24, '#37306a'] },
    castle: { rim: [[-.8, -.5, LAMP, .55], [.8, -.5, LAMP, .55]], shade: [0, -1, .24, DUSK] },   // torches all along the wall
    town: { rim: [[-.8, -.5, LAMP, .5], [.8, -.5, LAMP, .5]], shade: [0, -1, .16, DUSK] },   // stalls on both sides
    chapel: { rim: [[-.75, -.6, GOLD, .42], [.75, -.6, GOLD, .42]], shade: [0, -1, .14, '#4c4268'], glow: [340, 296, 190, GOLD, .3] },   // candles on both sides, and the offering's flame
    jewel: { rim: [[-.75, -.6, LAMP, .42], [.75, -.6, LAMP, .42]], shade: [0, -1, .14, DUSK] },   // the lantern and the desk lamp
    sew: { rim: [[-.8, -.55, LAMP, .6]], shade: [-.8, -.4, .24, DUSK] },   // one lantern, on the left
    yard: { rim: [[.85, -.4, LAMP, 1], [-.7, -.72, MOON, .36]], shade: [.85, -.25, .68, NIGHT] },   // the lantern by the door (or in the shed) leads; the moon is behind, on the left
    kitchen: { fire: [316, 378, 256, .8, FIRE], rim: [[-.75, -.65, LAMP, .2]] },
    furnace: { fire: [325, 372, 248, .72, FIRE], rim: [[-.75, -.65, LAMP, .2]] },
    anvil: { fire: [332, 306, 266, .42, FIRE], rim: [[-.8, -.55, LAMP, .42]] },   // the hot metal, and the lantern behind
    cave: { rim: [[-.8, -.5, LAMP, .55], [.8, -.5, LAMP, .5], [.1, -1, MOON, .3]], shade: [0, -1, .2, DUSK] },   // lanterns on both walls, and the moon in the opening
    silver: { rim: [[-.8, -.5, LAMP, .42], [.8, -.5, LAMP, .42], [-.15, -1, '#7fc0ea', .6]], shade: [0, -1, .28, NIGHT], tint: ['#a3b6e6', .62] },
    ember: { rim: [[-.85, .1, '#ff8a3c', .75], [.85, -.05, '#ff8a3c', .65]], shade: [0, .9, .26, '#43263c'] },   // lava behind, lower than you
    star: { rim: [[-.85, -.4, '#c3a2ff', .6], [.85, -.4, '#8fd8ff', .5]], shade: [0, -1, .26, '#37306a'], tint: ['#b9acec', .5] },
  };
  /* lights a whole sheet of drawings for a place. u: how big the drawing is in it, k: how much (the big trees: less) */
  function relight(cv, place, u = 1, k = 1) {
    const P = PLACES[place] || PLACES.moon, W = cv.width, H = cv.height, x = cv.getContext('2d'), t = canvas(W, H), q = t.getContext('2d'), own = canvas(W, H), cell = H / 512; own.getContext('2d').drawImage(cv, 0, 0);
    const soft = d => { const c = canvas(Math.ceil(W / d), Math.ceil(H / d)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(own, 0, 0, W / d, H / d); return c; };   // the same shape with soft edges: made small, then drawn big again
    const near = soft(1.4 * u), far = soft(14 * u), wide = soft(26 * u), clear = () => { q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, W, H); }, paint = c => { q.globalCompositeOperation = 'source-in'; q.fillStyle = c; q.fillRect(0, 0, W, H); };
    /* the edge on the side (dx, dy): what the shape, moved n the other way, doesn't cover */
    const edge = (c, dx, dy, n, color) => { clear(); q.drawImage(own, 0, 0); q.globalCompositeOperation = 'destination-out'; q.drawImage(c, -dx * n * u, -dy * n * u, W, H); paint(color); };
    const lay = (how, a) => { x.globalCompositeOperation = how; x.globalAlpha = Math.min(1, a * k); x.drawImage(t, 0, 0); };
    const cells = f => { for (let X = 0; X < W - 2; X += 512 * cell) f(X); }, pool = (X, [fx, fy, r, stops, sy = 1]) => { q.save(); q.beginPath(); q.rect(X, 0, 512 * cell, H); q.clip(); q.translate(X + fx * cell, fy * cell); q.scale(1, sy); const g = q.createRadialGradient(0, 0, 0, 0, 0, r * cell); for (const [o, c] of stops) g.addColorStop(o, c); q.fillStyle = g; q.fillRect(-W, -H * 4, W * 2, H * 8); q.restore(); };
    const only = () => { q.globalCompositeOperation = 'destination-in'; q.drawImage(own, 0, 0); };
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); const halos = [];
    const rim = (dx, dy, col, a) => { edge(wide, dx, dy, 20, col); lay('soft-light', .5 * a); edge(near, dx, dy, 5, col); lay('screen', .3 * a); edge(near, dx, dy, 2.4, col); lay('screen', .85 * a); };
    if (P.tint) { clear(); q.drawImage(own, 0, 0); paint(P.tint[0]); lay('multiply', P.tint[1]); }
    if (P.shade) { const [dx, dy, a, c] = P.shade; edge(far, -dx, -dy, 20, c); lay('multiply', a * .7); edge(wide, -dx, -dy, 34, c); lay('multiply', a * .6); }
    for (const [dx, dy, col, a] of P.rim || []) { if (P.fire) { x.save(); x.beginPath(); cells(X => x.rect(X, 0, P.fire[2] * cell, H)); x.clip(); } rim(dx, dy, col, a); if (P.fire) x.restore(); halos.push([dx, dy, col, a]); }
    if (P.fire) {   // the further from the fire, the darker; the side that faces it is lit, the back isn't
      const [fx, fy, px, a, col] = P.fire;
      clear(); cells(X => pool(X, [fx, fy, 265, [[0, 'rgba(46,38,72,0)'], [.38, 'rgba(46,38,72,.05)'], [.7, 'rgba(46,38,72,.5)'], [1, 'rgba(40,36,78,.95)']], 2.1])); only(); lay('multiply', a);
      x.save(); x.beginPath(); cells(X => x.rect(X, 0, px * cell, H)); x.clip();   // the stove itself isn't lit from outside
      edge(far, -1, -.2, 20, '#2e2a52'); lay('multiply', a * .8); edge(wide, -1, -.2, 40, '#2e2a52'); lay('multiply', a * .5); rim(.9, .38, col, .95); x.restore();
      clear(); cells(X => pool(X, [fx, fy, 210, [[0, col], [.4, col + '88'], [1, col + '00']]])); only(); lay('soft-light', .75);
      halos.push([.9, .38, col, .8, px]);
    }
    if (P.glow) { const [fx, fy, r, col, a] = P.glow; clear(); cells(X => pool(X, [fx, fy, r, [[0, col], [.45, col + '77'], [1, col + '00']]])); only(); lay('soft-light', a * 2); }
    x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; x.drawImage(near, 0, 0, W, H);   // no hard, jagged edge
    for (const [dx, dy, col, a, px] of halos) { clear(); q.drawImage(near, dx * 1.1 * u, dy * 1.1 * u, W, H); paint(col); if (px) { x.save(); x.beginPath(); cells(X => x.rect(X, 0, px * cell, H)); x.clip(); } lay('destination-over', .72 * a * a); if (px) x.restore(); }   // and a thin glow just outside
    x.restore(); for (const c of [t, own, near, far, wide]) c.width = 0; return cv;
  }
  return { sheet, face, load, layer, canvas, lookKey, story, relight };
})();

/* ---------- your colours on the storybook heroes ----------
   STORY_REF: the colours they were drawn in (own: which of yours those are; picking them needs no work at all). STORY_LOOKS: the sheets that have a map */
const STORY_PARTS = [null, 'hair', 'skin', 'eyes', 'shirt', 'pants', 'leather'];
const STORY_REF = {
  m: { own: { skin: '2', hair: 'brown', eyes: 'green', shirt: 'cream', pants: 'brown', leather: 'brown' }, skin: [85.9, 10.8, 18.6], hair: [178, 118, 91], eyes: [105, 93, 55], shirt: [227, 193, 172], pants: [130, 96, 79], leather: [145, 107, 90] },
  f: { own: { skin: '2', hair: 'blonde', eyes: 'brown', shirt: 'cream', pants: 'brown', leather: 'brown' }, skin: [87.2, 9.9, 18.2], hair: [245, 199, 162], eyes: [107, 64, 42], shirt: [224, 186, 159], pants: [125, 92, 74], leather: [144, 103, 81] },
};
const STORY_LOOKS = new Set('cook-f cook-f-apron2 cook-f-hat2 cook-m-apron2 cook-m-hat2 cook-m-t craft-f-sew craft-f-sew-apron craft-f-sew-hat craft-f-tan craft-f-tan-apron craft-f-tan-hat craft-m-sew-apron craft-m-sew-hat craft-m-sew-t craft-m-tan-apron craft-m-tan-hat craft-m-tan-t faith-f faith-f-robe faith-m-robe-t faith-m-t fisher-f-harpoon fisher-f-harpoon2h fisher-f-harpoonh fisher-f-net fisher-f-neth fisher-f-rod fisher-f-rod2h fisher-f-rodh fisher-m-harpoon-t fisher-m-harpoon2h fisher-m-harpoonh fisher-m-net-t fisher-m-neth fisher-m-rod-t fisher-m-rod2h fisher-m-rodh fletch-f-carve fletch-f-carve-apron fletch-f-carve-hat fletch-f-fiber fletch-f-fiber-apron fletch-f-fiber-hat fletch-m-carve-apron fletch-m-carve-hat fletch-m-carve-t fletch-m-fiber-apron fletch-m-fiber-hat fletch-m-fiber-t jewel-f jewel-f-apron jewel-m-apron-t jewel-m-t logger-f-000 logger-f-001 logger-f-010 logger-f-011 logger-f-100 logger-f-101 logger-f-110 logger-f-111 logger-m-000 logger-m-001 logger-m-010 logger-m-011 logger-m-100 logger-m-101 logger-m-110 logger-m-111 miner-f-00 miner-f-01 miner-f-10 miner-f-11 miner-m-00 miner-m-01 miner-m-10 miner-m-11 pocket-f pocket-f-robe pocket-m pocket-m-robe smith-f-anvil2 smith-f-anvil2-apron smith-f-anvil2-goggles smith-f-furnace smith-f-furnace-apron smith-f-furnace-goggles smith-m-anvil2-apron smith-m-anvil2-goggles smith-m-anvil2-t smith-m-furnace-apron smith-m-furnace-goggles smith-m-furnace-t'.split(' ')), storyPics2 = new Map(), STORY_KEEP = 6;   // finished pictures: sheet|colours -> { url, ready }, the last few kept
const storyHero = n => /(^|-)f(-|$)/.test(n) ? 'f' : 'm';
/* A scene's pictures with your colours in them. What isn't ready yet keeps its own address, and is swapped when it is (storyMade) */
const STORY_TAGS = /(?:<image [^>]*preserveAspectRatio="none" href="art\/story\/(?!pick-sparks)(?:cook|smith|craft|fletch|jewel|faith|pocket|miner|logger|fisher|axe|pick)-[\w-]+\.webp(?:\?v=\d+)?"\/>)+/g;
function storyDress(html) {
  if (darkNow()) return html.replace(STORY_TAGS, all => { const p = storyNight([...all.matchAll(/href="([^"]+)"/g)].map(m => m[1])); return p.url ? all.slice(0, all.indexOf('/>') + 2).replace(/href="[^"]+"/, `href="${p.url}"`) : `<g data-night-pic="${p.key}">${all}</g>`; });
  return html.replace(/href="art\/story\/([\w-]+)\.webp"/g, (all, n) => {
    if (!STORY_LOOKS.has(n)) return all; const look = cleanLook(S.look), h = storyHero(n), own = STORY_REF[h].own; if (Object.keys(own).every(p => look[p] === own[p])) return all;
    const p = storyMake(n, h, look); return p.url ? `href="${p.url}"` : `data-dress="${p.key}" ${all}`;
  });
}
const darkNow = () => typeof isNight === 'function' && isNight();
/* which light a hero's picture needs: the place it's used in */
const storyLight = n => /furnace/.test(n) ? 'furnace' : /anvil/.test(n) ? 'anvil' : n.startsWith('cook') ? 'kitchen' : n.startsWith('jewel') ? 'jewel' : n.startsWith('faith') ? 'chapel' : /-sew/.test(n) ? 'sew' : /^(fletch|craft)/.test(n) ? 'yard' : n.startsWith('pocket') ? 'town' : n.startsWith('miner') ? lightOf(`mine-${CAVE[vs === 'mining' && shown()?.id] || 'common'}`) : 'moon';
const fightLight = () => ({ farm: 'farm', woods: 'forest', marsh: 'marsh', ebony: 'castle', caverns: 'caverns', peak: 'peak' })[S.mstage] || 'moon';
/* At night the hero, what they wear and the tool they hold are put together into one picture, in your colours, and lit as one: a light line only ever follows the outside */
function storyNight(urls) {
  const look = cleanLook(S.look), names = urls.map(u => u.match(/([\w-]+)\.webp/)[1]), place = storyLight(names[0]), key = [names.join('+'), LK.lookKey(look), place].join('|'); let p = storyPics2.get(key); if (p) { storyPics2.delete(key); storyPics2.set(key, p); return p; }
  p = { key, url: '', ready: null }; storyPics2.set(key, p);
  p.ready = (async () => {
    const ims = await Promise.all(urls.map((u, i) => Promise.all([LK.load(u), STORY_LOOKS.has(names[i]) ? LK.load(`art/story/look/${names[i]}.webp?v=2`) : null]))), big = ims[0][0].naturalWidth > 8000, k = big ? .62 : 1; let cv = null;
    for (const [i, [im, mk]] of ims.entries()) {
      const c = mk ? await LK.story(im, mk, storyHero(names[i]), look, k) : im; if (!cv) { if (mk) { cv = c; continue; } cv = LK.canvas(Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k)); }
      const x = cv.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, cv.width, cv.height); if (mk) c.width = 0;
    }
    LK.relight(cv, place, big ? 1.46 : 1); const u = await actUrl(cv); cv.width = 0;
    await new Promise(ok => { const i = p.img = new Image(); i.onload = i.onerror = ok; i.src = u; }); p.url = u; storyMade(p);
  })().catch(() => { if (storyPics2.get(key) === p) setTimeout(() => storyPics2.delete(key), 4000); storyMade(p); });
  storyTrim(key); return p;
}
const storyTrim = key => { for (const [k, v] of storyPics2) { if (storyPics2.size <= STORY_KEEP) break; if (k !== key && v.url && !document.querySelector(`image[href="${v.url}"]`)) { storyPics2.delete(k); URL.revokeObjectURL(v.url); } } };
function storyMake(n, h, look) {
  const key = n + '|' + Object.keys(STORY_REF[h].own).map(p => look[p]).join('.'); let p = storyPics2.get(key); if (p) { storyPics2.delete(key); storyPics2.set(key, p); return p; }
  p = { key, url: '', ready: null }; storyPics2.set(key, p);
  p.ready = (async () => {
    const [im, mk] = await Promise.all([LK.load(`art/story/${n}.webp`), LK.load(`art/story/look/${n}.webp?v=2`)]), cv = await LK.story(im, mk, h, look, im.naturalWidth > 8000 ? .62 : 1); const u = await actUrl(cv); cv.width = 0;
    await new Promise(ok => { const i = p.img = new Image(); i.onload = i.onerror = ok; i.src = u; }); p.url = u; storyMade(p);
  })().catch(() => { if (storyPics2.get(key) === p) setTimeout(() => storyPics2.delete(key), 4000); storyMade(p); });
  storyTrim(key);
  return p;
}
function storyMade(p) { document.querySelectorAll(`[data-night-pic="${CSS.escape(p.key)}"]`).forEach(e => { if (!p.url) return; const f = e.firstElementChild; while (f.nextElementSibling) f.nextElementSibling.remove(); f.setAttribute('href', p.url); e.removeAttribute('data-night-pic'); }); document.querySelectorAll(`[data-dress="${CSS.escape(p.key)}"]`).forEach(e => { if (p.url) e.setAttribute('href', p.url); e.removeAttribute('data-dress'); }); }

/* ---------- a hero standing in a place ----------
   heroStage(canvas): .show(look), .zoom(1 for the face, 0 for the whole hero), .stop() */
/* 0.1.118b: Safari (and every browser on iPhone and iPad) redraws the whole pop-up window each time a picture inside it moves. In a tall window
   that left it flickering and blank, so heroes stand still there. The welcome screens and the hero maker aren't in that window and still move */
const POP_STILL = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium|Android/.test(navigator.userAgent);
const popStill = () => POP_STILL && !S.set?.dev;   // 0.2.00: developers see it move on iPhone and iPad too, to find out if it still flickers in the new design
/* In the storybook look the hero standing in the maker and in your profile is the storybook one (the standing pose from Pickpocketing). left, mid: where the drawing starts, and the middle of the feet */
const STORY_STAND = { m: { n: 'pocket-m', x: 105, y: 84, w: 172, h: 346, foot: 338, mid: 85, face: [95, 84] }, f: { n: 'pocket-f', x: 105, y: 84, w: 172, h: 346, foot: 336, mid: 82, face: [90, 100] } };
const storyOn = () => document.documentElement.classList.contains('ui3');
async function storyStand(look, box) {   // one pose, in these colours: a canvas. box: just a part of it
  const A = STORY_STAND[look.h], [im, mk] = await Promise.all([LK.load(`art/story/${A.n}.webp`), LK.load(`art/story/look/${A.n}.webp?v=2`)]), one = await LK.story(im, mk, look.h, look, 1, 1), b = box || [A.x, A.y, A.w, A.h], c = LK.canvas(b[2], b[3]);
  c.getContext('2d').drawImage(one, b[0], b[1], b[2], b[3], 0, 0, b[2], b[3]); one.width = 0; return c;
}
/* ...and breathing (the user's Cozy Hero Idle on that same pose, story/idle.py): 12 pictures side by side, each the size of STORY_STAND's */
const STORY_IDLE = { ms: [230, 220, 210, 210, 210, 200, 190, 100, 90, 110, 210, 230], blink: 8, open: 4 };   // every second breath the eyes stay open: picture 4 has the same breath in it
async function storyIdle(look) { const n = 'idle-' + look.h, [im, mk] = await Promise.all([LK.load(`art/story/${n}.webp`), LK.load(`art/story/look/${n}.webp`)]); return LK.story(im, mk, look.h, look, 1, 12); }
function heroStage(cv, { bg = storyOn() ? 'art/story/wood-full.webp' : 'art/logging/bg2-normal.webp', top = 16, foot = 26, at = .5, face = 0, near = 168, quiet = false } = {}) {
  const ui3 = storyOn(); let A = LOOK_ART.idle, mid = 82; if (ui3) near *= 1.1; const x = cv.getContext('2d'), MS = ui3 ? STORY_IDLE.ms : A.ms, SUM = MS.reduce((a, b) => a + b), still = quiet || matchMedia('(prefers-reduced-motion:reduce)').matches; let pic = null, moving = false, back = null, job = 0, z = face, to = face, last = '', on = true;
  if (bg && typeof nightArt === 'function') bg = nightArt(bg); if (bg) LK.load(bg).then(i => { back = i; last = ''; }).catch(() => {});
  const draw = now => {
    if (!on) return; if (!cv.isConnected) { on = false; return; } requestAnimationFrame(draw);
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const q = Math.min(3, devicePixelRatio || 1), W = Math.round(r.width * q), H = Math.round(r.height * q); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; last = ''; }
    z = still || Math.abs(to - z) < .003 ? to : z + (to - z) * .16;
    let t = still || ui3 && !moving ? 0 : now % SUM, i = 0; while (t >= MS[i] && i < 11) t -= MS[i++]; if (ui3 && i === STORY_IDLE.blink && Math.floor(now / SUM) % 2) i = STORY_IDLE.open;
    const key = i + '|' + z.toFixed(3) + '|' + job; if (key === last) return; last = key;   // nothing moved: no work
    const T = top * q, G = H - foot * q, s0 = (G - T) / (A.foot - 8), s1 = Math.max(s0, Math.min((H - T) / near, W / 160)), s = s0 * (s1 / s0) ** z, cy = (G + ((H + T) / 2 - G) * z) - (A.foot + (A.face[1] - A.foot) * z) * s, cx = W * at - (mid + (A.face[0] - mid) * z) * s;
    x.clearRect(0, 0, W, H); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    if (back) { const u = ui3 ? [.62, 1, .5, .9] : [.4, .9, .49, .86], k = Math.max(W / (back.width * u[0]), H / (back.height * u[1])) * (1 + .5 * z), w = back.width * k, h = back.height * k; x.drawImage(back, W * .5 - w * u[2], Math.min(0, Math.max(H - h, G - h * u[3] + H * .14 * z)), w, h); }
    if (pic) { x.fillStyle = 'rgba(20,30,10,.3)'; x.beginPath(); x.ellipse(cx + (mid + (ui3 ? 0 : 6)) * s, cy + (A.foot - 3) * s, 62 * s, 8 * s, 0, 0, 7); x.fill(); x.drawImage(pic, i * A.w, 0, A.w, A.h, cx, cy, A.w * s, A.h * s); }
  };
  requestAnimationFrame(draw);
  return { zoom(v) { to = v; }, stop() { on = false; }, live: () => on, async show(look) { const moon = c0 => { let c = c0; if (bg && typeof isNight === 'function' && isNight()) { c = document.createElement('canvas'); c.width = c0.width; c.height = c0.height; const m = c.getContext('2d'); m.drawImage(c0, 0, 0); m.save(); m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'multiply'; m.fillStyle = '#c6cde6'; m.fillRect(0, 0, c.width, c.height); m.globalCompositeOperation = 'destination-in'; m.drawImage(c0, 0, 0); m.restore(); LK.relight(c, 'moon'); } return c; }; const me = ++job, c = ui3 ? await storyStand(look) : await LK.sheet('idle', look); if (me === job) { pic = ui3 && bg ? moon(c) : c; moving = false; if (ui3) { A = STORY_STAND[look.h]; mid = A.mid; if (!still) storyIdle(look).then(k => { if (me === job) { pic = moon(k); moving = true; last = ''; } }).catch(() => {}); } last = ''; } return me === job; } };
}

/* ---------- making a hero ----------
   heroMaker(box, { look, title, next, done, back }): puts the whole screen in a box. done(look) gets the finished look */
const LOOK_IC = {
  quest: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7.500a5 5 0 0 1 10 0V10h.5A1.500 1.500 0 0 1 19 11.500v8a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19.500v-8A1.500 1.500 0 0 1 6.500 10H7Zm2.400 0h5.200V7.500a2.600 2.600 0 0 0-5.200 0V10Z" fill="currentColor"/></svg>',
  dye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500c3.600 4.600 6.500 8 6.500 11.800a6.500 6.500 0 0 1-13 0C5.500 10.500 8.400 7.100 12 2.500Z" fill="currentColor"/></svg>',
};
function heroMaker(box, { look, title = 'Create your hero', next = 'Next', done, head = '' }) {
  const L = { m: { ...LOOK_DEF.m }, f: { ...LOOK_DEF.f } }; let h = look?.h || (Math.random() < .5 ? 'm' : 'f'), tab = 'skin', msg = '', busy = false; if (look) L[h] = cleanLook(look);
  const good = { m: { ...L.m }, f: { ...L.f } };   // the last colours they can really have
  box.classList.add('hmk');
  box.innerHTML = `<div class="hmstage"><canvas role="img" aria-label="Your hero"></canvas><p class="hmload" role="status" hidden></p><div class="hmwho" role="group" aria-label="Hero"><button type="button" data-hm="m">Male</button><button type="button" data-hm="f">Female</button></div></div>
    <div class="hmpan">${head}<h2 class="hmt" aria-live="polite"></h2><div class="hmtabs" role="group" aria-label="What to change"></div><div class="hmsw" role="group"></div><div class="hmrow"><button class="btn ghost" type="button" data-hmrnd="1">Surprise me</button><button class="btn gold" type="button" data-hmok="1">${next}</button></div></div>`;
  const q = s => box.querySelector(s), stage = heroStage(q('canvas'), { top: 70 });
  const show = async () => { try { await stage.show(L[h]); q('.hmload').hidden = true; } catch (e) { q('.hmload').hidden = false; q('.hmload').innerHTML = 'Your hero couldn\'t load. Check your connection.<button class="btn ghost" type="button" data-hmagain="1">Try again</button>'; } };
  const ui = () => {
    box.querySelectorAll('[data-hm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.hm === h));
    q('.hmtabs').innerHTML = Object.entries(LOOKS).filter(([k]) => !storyOn() || STORY_PARTS.includes(k)).map(([k, p]) => `<button type="button" data-hmtab="${k}" aria-pressed="${k === tab}">${p.name}</button>`).join('');
    const P = LOOKS[tab], n = P.of.length, c = lookColor(tab, L[h][tab]), lk = c[3] && !lookFree(tab, c[0]);
    q('.hmsw').className = 'hmsw' + (n === 10 ? ' five' : ''); q('.hmsw').setAttribute('aria-label', P.name + ' color');
    q('.hmsw').innerHTML = P.of.map(([id, name, col, how]) => `<button type="button" data-hmc="${id}" aria-pressed="${L[h][tab] === id}" aria-label="${name}${how && !lookFree(tab, id) ? LOOK_SOON[how] ? ', coming later' : how === 'dye' ? ', needs a dye' : ', a quest reward' : ''}" style="background:${col}">${how && !lookFree(tab, id) ? `<i>${LOOK_IC[how]}</i>` : ''}</button>`).join('');
    q('.hmt').className = 'hmt' + (msg || lk ? ' hmlk' : ''); q('.hmt').innerHTML = msg ? `<span>${msg}</span>` : !lk ? title : LOOK_IC[c[3]] + `<span>${LOOK_SOON[c[3]] ? `<b>${c[1]} ${c[3] === 'dye' ? 'dye' : P.name.toLowerCase()}</b>: coming later` : c[3] === 'dye' ? `Needs <b>${c[1]} dye</b>` : `<b>${c[1]} ${P.name.toLowerCase()}</b>: quest reward`}</span>`;
    stage.zoom(P.face ? 1 : 0);
  };
  const tap = e => {
    const b = e.target.closest('button'), d = b?.dataset; if (!b) return; msg = '';
    if (d.hm) { h = d.hm; ui(); show(); }
    else if (d.hmtab) { tab = d.hmtab; ui(); q(`[data-hmtab="${tab}"]`).focus({ preventScroll: true }); }
    else if (d.hmc) { L[h][tab] = d.hmc; if (lookFree(tab, d.hmc)) good[h][tab] = d.hmc; ui(); show(); q(`[data-hmc="${d.hmc}"]`).focus({ preventScroll: true }); }
    else if (d.hmrnd) { for (const p in LOOKS) { const f = LOOKS[p].of.filter(c => lookFree(p, c[0])); good[h][p] = L[h][p] = f[Math.floor(Math.random() * f.length)][0]; } ui(); stage.zoom(0); show(); }
    else if (d.hmagain) show();
    else if (d.hmok) {
      const bad = Object.keys(LOOKS).filter(p => !lookFree(p, L[h][p]));   // trying on a colour they don't have yet
      if (bad.length) { L[h] = { ...good[h] }; tab = bad.includes(tab) ? tab : bad[0]; msg = 'Not yours yet. Your last color is back.'; ui(); show(); return; }
      if (!busy) { busy = true; stage.stop(); done({ ...L[h] }); }
    }
  };
  box.addEventListener('click', tap); ui(); stage.zoom(0); show();
  return { end() { stage.stop(); box.removeEventListener('click', tap); box.classList.remove('hmk'); } };
}

/* ---------- where it's used ---------- */
/* the whole screen, over the game: once for everyone who played before there were looks, and from the profile */
function openMaker({ first = false, then } = {}) {
  document.querySelector('.hmpop')?.remove(); const from = document.activeElement;
  const el = document.createElement('div'); el.className = 'fullpop welcome hmpop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', first ? 'Create your hero' : 'Change your look');
  el.innerHTML = '<div class="welcard"><div class="welstep w-hero"></div></div>'; document.body.append(el);
  const shut = () => { m.end(); el.classList.add('out'); setTimeout(() => el.remove(), 400); document.removeEventListener('keydown', key, true); try { from?.focus?.({ preventScroll: true }); } catch (e) {} };
  const m = heroMaker(el.querySelector('.welstep'), { look: S.look || null, title: first ? 'Create your hero' : 'Change your look', next: first ? 'Done' : 'Save',
    head: first ? '<p class="hmnote"><b>The heroes have a new look!</b> Make yours. <span>You can change it any time in your profile.</span></p>' : '<button class="hmx" type="button" data-hmx="1" aria-label="Close without saving"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>',
    done: l => { S.look = l; save(); shut(); then?.(); if (storyOn() && stageView()) rScene(); if (typeof cloudChip === 'function') cloudChip(); } });
  const key = e => { if (e.key === 'Escape' && !first) { e.stopPropagation(); shut(); } }; document.addEventListener('keydown', key, true);
  el.addEventListener('click', e => { if (e.target.closest('[data-hmx]')) shut(); });
  el.tabIndex = -1; el.focus({ preventScroll: true });
}
/* ---------- small round pictures of a player's hero ----------
   faceTag(look, letter, class) goes in the page: it shows the letter until facesOn() has drawn the hero over it. One picture for each look, kept */
const FACES = new Map();
const faceTag = (look, letter, cls = '') => look ? `<span class="lkf ${cls}" data-face="${Object.values(look).join('.')}">${FACES.get(Object.values(look).join('.')) ? `<img src="${FACES.get(Object.values(look).join('.'))}" alt="" draggable="false">` : letter}</span>` : `<span class="lkf no ${cls}">${letter}</span>`;
let facesBusy = false;
async function facesOn() {
  if (facesBusy) return; facesBusy = true;
  try {
    for (let el; (el = document.querySelector('.lkf[data-face]:not(:has(img)):not([data-bad])'));) {
      const k = el.dataset.face, look = readLook(k); let u = FACES.get(k);
      try { if (!u) { const A = STORY_STAND[look.h], c = storyOn() ? await storyStand(look, look.h === 'f' ? [112, 88, 152, 152] : [112, 84, 152, 152]) : await LK.face(look); u = c.toDataURL('image/png'); FACES.set(k, u); if (FACES.size > 120) FACES.delete(FACES.keys().next().value); await new Promise(ok => setTimeout(ok, 0)); } } catch (e) { u = ''; }
      document.querySelectorAll(`.lkf[data-face="${k}"]`).forEach(x => { if (u) { if (!x.querySelector('img')) x.innerHTML = `<img src="${u}" alt="" draggable="false">`; } else x.dataset.bad = '1'; });
    }
  } catch (e) {} finally { facesBusy = false; }
}
/* what a player's Rankings entry says about their hero: { k: the skill they show, s: gear, look } */
const myFace = () => S.look ? cleanLook(S.look) : null;
function rankHero(d) { let L = null; try { L = JSON.parse(d.eq || ''); } catch (e) {} return L && typeof L === 'object' ? { k: L.k, s: L.s, look: readLook(L.l) } : null; }
/* your hero at the top of your profile. The same canvas is kept while the pop-up redraws, so it doesn't blink */
const PROF_HERO = { cv: null, st: null, was: '' };
function profHero() {
  const at = document.getElementById('profHero'); if (!at) return; const P = PROF_HERO, l = cleanLook(S.look);
  if (!P.cv || !P.st.live()) { P.cv = document.createElement('canvas'); P.cv.setAttribute('role', 'img'); P.cv.setAttribute('aria-label', 'Your hero'); P.was = ''; at.prepend(P.cv); P.st = heroStage(P.cv, { top: 14, foot: 20, at: .33, quiet: popStill() }); } else at.prepend(P.cv);
  const k = JSON.stringify(l); if (k !== P.was) { P.was = k; P.st.show(l).catch(() => { P.was = ''; at.hidden = true; }); }
}
if (navigator.userAgent !== 'server') {
  document.addEventListener('click', e => { if (e.target.closest('[data-look]')) openMaker({ then: () => { if (typeof profUp === 'function' && profUp()) openProfile(); } }); });
  /* players from before: once, when nothing else is on the screen */
  addEventListener('load', () => { const t = setInterval(() => {
    if (S.look) return clearInterval(t);
    if (window.BOOT_FAIL || document.hidden || document.getElementById('welcome') || !$('splash').hidden || document.querySelector('.modal:not([hidden]), .sheet:not([hidden]), .fullpop, .lvlup, #daily:not([hidden]), .updwall:not([hidden]), .tabsleep:not([hidden])')) return;
    if (typeof CLOUD !== 'undefined' && CLOUD.state === 'loading') return;   // the account's save may already have a look
    clearInterval(t); openMaker({ first: true });
  }, 700); });
}
