/* AWAY CATCH-UP REPLAY (0.1.69)
   The game works out the time away with the clock standing still at the moment you came back and with seeded dice
   (js/game.js: offline), and sends what it started from and what came out (the "receipt"). Here the server runs the
   game's own code on the same starting save and the same moment, and checks it gets the same result.
   All of the game's scripts are loaded (the ones that draw the screen too), with harmless stand-ins for the page. */
const vm = require('vm'), fs = require('fs'), path = require('path');

const FILES = ['crash.js', 'data.js', 'state.js', 'content.js', 'draw.js', 'ui.js', 'guide.js', 'home.js', 'daily.js', 'events.js', 'dev.js', 'game.js'];
let CTX = null;
function ctx() {
  if (CTX) return CTX;
  const store = {};
  const stub = () => new Proxy(function () {}, {
    get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : k === 'length' ? 0 : stub(),
    apply: () => stub(), construct: () => stub(), set: () => true, has: () => true,
  });
  const c = {
    console: { log() {}, warn() {}, error() {}, info() {} }, Math, JSON, Date, Promise, URL, URLSearchParams, Intl, TextEncoder,
    setTimeout: () => 0, setInterval: () => 0, clearTimeout() {}, clearInterval() {}, performance: { now: () => 0 },
    requestAnimationFrame() {}, cancelAnimationFrame() {}, queueMicrotask() {},
    ResizeObserver: class { observe() {} unobserve() {} }, MutationObserver: class { observe() {} }, IntersectionObserver: class { observe() {} },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: stub(), navigator: { userAgent: 'server' }, location: { hostname: 'server', search: '', href: '', origin: 'null', reload() {} }, history: stub(),
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), getComputedStyle: () => stub(),
    Image: class {}, Audio: class { play() { return Promise.resolve(); } pause() {} }, fetch: () => Promise.reject(new Error('offline')),
    innerWidth: 400, innerHeight: 800, outerWidth: 400, outerHeight: 800, screen: { width: 400, height: 800 }, devicePixelRatio: 1, visualViewport: stub(),
  };
  c.window = c; c.self = c; c.globalThis = c;
  vm.createContext(c);
  const dir = [path.join(__dirname, 'game'), path.join(__dirname, '..', 'js')].find(d => fs.existsSync(path.join(d, 'game.js')));
  for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c, { filename: f });
  return (CTX = c);
}

/* Run the catch-up from this starting save (a JSON string) to this moment; returns the save that comes out (JSON) */
function replay(start, to) {
  const c = ctx();
  c.__start = start; c.__to = to;
  return vm.runInContext(`(() => {
    S = JSON.parse(__start); if (typeof regInsc === 'function') regInsc(S); DEVSNAP = null; rep = null; awayNotes = []; for (const k in awayBuys) delete awayBuys[k];
    xpBoostOverride = null; wearOverride = null; upkPending = 0; afkGrant = false;
    offline({ to: __to, replay: true });
    return JSON.stringify(S);
  })()`, c, { timeout: 20000 });
}

/* What differs between two saves, in the parts the catch-up changes (up to 12 differences) */
function differences(a, b) {
  const out = [], add = (k, x, y) => { if (out.length < 12) out.push({ k, phone: x, server: y }); };
  const num = v => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v ?? 0);
  for (const id of new Set([...Object.keys(a.skills || {}), ...Object.keys(b.skills || {})])) if (num(a.skills?.[id]?.xp) !== num(b.skills?.[id]?.xp)) add('xp.' + id, a.skills?.[id]?.xp, b.skills?.[id]?.xp);
  for (const id of new Set([...Object.keys(a.inv || {}), ...Object.keys(b.inv || {})])) if (num(a.inv?.[id]) !== num(b.inv?.[id])) add('inv.' + id, a.inv?.[id], b.inv?.[id]);
  for (const k of ['coins', 'plat', 'hp', 'on', 'upkOff']) if (num(a[k]) !== num(b[k])) add(k, a[k], b[k]);
  if (JSON.stringify(a.act) !== JSON.stringify(b.act)) add('act', a.act, b.act);
  if (JSON.stringify(a.home || {}) !== JSON.stringify(b.home || {})) add('home', a.home, b.home);
  if (num(a.stats?.away) !== num(b.stats?.away)) add('stats.away', a.stats?.away, b.stats?.away);
  return out;
}

module.exports = { ctx, replay, differences };
