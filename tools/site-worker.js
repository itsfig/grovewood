/* The only code that runs on Cloudflare for idleglade.com: Google sign-in under our own name (0.1.104c).
   Firebase's sign-in pages live at grovewood-71e04.firebaseapp.com/__/auth/. Requests for idleglade.com/__/auth/ are passed on
   to them, so Google can say "continue to idleglade.com". Everything else is a file of the site, served without coming here
   (only addresses that aren't a file do, and they get the usual "not found"). */
const FROM = 'https://grovewood-71e04.firebaseapp.com';
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!/^\/__\/(auth\/|firebase\/init\.json$)/.test(url.pathname) || !['GET', 'POST', 'HEAD'].includes(req.method)) return env.ASSETS.fetch(req);
    const h = new Headers(req.headers); for (const k of [...h.keys()]) if (/^(cookie|cf-|x-forwarded|x-real-ip|host$)/i.test(k)) h.delete(k);
    return fetch(FROM + url.pathname + url.search, { method: req.method, headers: h, body: req.method === 'POST' ? req.body : undefined, redirect: 'manual' });
  },
};
