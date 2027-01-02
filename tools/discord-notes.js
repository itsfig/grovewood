/* Posts the newest patch notes to Discord once that version is live (run by .github/workflows/discord.yml).
   Needs DISCORD_UPDATES_WEBHOOK. Sent as an embed with no pings. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const SITE = process.env.SITE || 'https://idleglade.com';
const src = fs.readFileSync(path.join(__dirname, '../js/content.js'), 'utf8');
const at = src.indexOf('const CHANGELOG = ['), end = src.indexOf('\n];', at);
if (at < 0 || end < 0) throw new Error("Can't find CHANGELOG in js/content.js");
const [top] = vm.runInNewContext('(' + src.slice(src.indexOf('[', at), end) + '\n])');
const want = JSON.parse(fs.readFileSync(path.join(__dirname, '../version.json'), 'utf8')).v;
if (top.v !== want) throw new Error(`The newest patch notes are ${top.v} but version.json says ${want}`);

let text = '';
for (const n of top.notes) { const line = `• ${n}\n`; if (text.length + line.length > 3900) { text += 'See the rest in the game.\n'; break; } text += line; }
const body = { username: 'IdleGlade Updates', avatar_url: 'https://idleglade.com/icons/glade-512.png', allowed_mentions: { parse: [] },
  embeds: [{ title: `Alpha ${top.v}`, url: 'https://idleglade.com', color: 0xc98a14, description: text.trim(), footer: { text: 'Reload the game to get this update' } }] };

const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  if (process.argv.includes('--show')) return console.log(JSON.stringify(body, null, 1));
  const hook = (process.env.DISCORD_UPDATES_WEBHOOK || '').trim();
  if (!hook) return console.log('::notice::No DISCORD_UPDATES_WEBHOOK secret yet, so nothing was posted.');
  // wait for the site (up to 5 minutes), so players who read the post can already get the update
  for (let i = 0; i < 20; i++) {
    const v = await fetch(`${SITE}/version.json?d=${Date.now()}`, { signal: AbortSignal.timeout(10000) }).then(r => r.json()).then(j => j.v).catch(() => null);
    if (v === want) break;
    await wait(+process.env.STEP || 15000);
  }
  for (let i = 0; i < 4; i++) {
    const r = await fetch(hook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) return console.log(`Posted Alpha ${want}`);
    if (r.status !== 429 && r.status < 500) throw new Error(`Discord said ${r.status}`);   // never print the address: it's a secret
    await wait((+r.headers.get('retry-after') || 5) * 1000);
  }
  throw new Error('Discord did not accept the post');
})().catch(e => { console.log(`::error::${e.message}`); process.exit(1); });
