"""Away-time tests for Grovewood. Run before every update:
   python3 -m http.server 8766   (in the repo folder)   then   python3 tests/away_test.py
Each test leaves and comes back in a different way and checks the game counted the right amount of time, once."""
import sys, json
from playwright.sync_api import sync_playwright

import os
URL = os.environ.get('GW_URL', 'http://localhost:8766/')
KEY = 'grovewood.v2'
results = []

def check(name, ok, detail=''):
    results.append((name, ok)); print(('PASS ' if ok else 'FAIL ') + name + (f'  ({detail})' if detail else ''))

# A character that's mining with nothing that can run out, so XP should come in at a steady rate
SETUP = """(()=>{S.set.guide=false; S.skills.mining.xp=xpTo(25); const a=SKILL.mining.actions.find(x=>x.id==='coal'); S.inv.pick_steel=1; loadout('mining').mainHand='pick_steel';
  S.act={skill:'mining',action:'coal'}; S.on=true; S.cap=1e6; restart(); save(); return 1})()"""
RATE = "(()=>{const a=action(); return 3600*successFor(a,'mining')/(swingsFor(a,'mining')*swingT('mining'))*a.xp*(1+mods('mining').xp)})()"   # XP per hour, no boosts
XP = "S.skills.mining.xp"
CLOSE = "document.querySelector('#ok')?.click()"

def fresh(ctx):
    pg = ctx.new_page(); pg.on('pageerror', lambda e: check('no page errors', False, str(e)[:150]))
    pg.goto(URL); pg.wait_for_timeout(1400); pg.evaluate("xpBoostOverride = 1"); return pg

def saved(pg): return json.loads(pg.evaluate(f"localStorage['{KEY}']"))

def near(got, want, tol=.12): return abs(got - want) <= max(1, want * tol)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')

    # 1. Background for an hour
    ctx = b.new_context(); pg = fresh(ctx); pg.evaluate(SETUP); rate = pg.evaluate(RATE)
    x0 = pg.evaluate(XP); pg.evaluate("S.hiddenAt = Date.now() - 3600e3; document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(500)
    got = pg.evaluate(XP) - x0; check('1. background 1h counts 1h', near(got, rate), f'{got:.0f} XP, expected ~{rate:.0f}')
    pg.evaluate(CLOSE); ctx.close()

    # 2. Lid closed 3h: no hidden event, frames just stop; a brief wake saves in the middle
    ctx = b.new_context(); pg = fresh(ctx); pg.evaluate(SETUP)
    # (all in one go: if the game drew a frame in between, it would rightly have counted the time already)
    x0 = pg.evaluate(XP); kept = pg.evaluate(f"(()=>{{liveAt = Date.now() - 3*3600e3; save(); return Date.now() - JSON.parse(localStorage['{KEY}']).seen > 3*3600e3 - 5000}})()")
    pg.wait_for_timeout(600); got = pg.evaluate(XP) - x0
    check('2. lid closed 3h: a brief wake keeps the time', kept); check('2. lid closed 3h counts 3h', near(got, rate * 3), f'{got:.0f} XP, expected ~{rate*3:.0f}')
    pg.evaluate(CLOSE); ctx.close()

    # 3 + 9. Closed fully, reopened 1h later (startup saves before the catch-up must not reset the clock)
    ctx = b.new_context(); pg = fresh(ctx); pg.evaluate(SETUP)
    s = saved(pg); s['seen'] -= 3600e3; x0 = s['skills']['mining']['xp']; raw = json.dumps(s); pg.close()
    pg = ctx.new_page(); pg.add_init_script(f"if(!sessionStorage.t){{localStorage.setItem('{KEY}', {json.dumps(raw)}); sessionStorage.t=1}}")
    pg.goto(URL); pg.wait_for_timeout(1500)
    got = pg.evaluate(XP) - x0; check('3. reopen after 1h counts 1h', near(got, rate), f'{got:.0f} XP')
    check('3. saved right after the catch-up', pg.evaluate(f"Date.now() - JSON.parse(localStorage['{KEY}']).seen < 4000"))
    # 4. A 1-second look (Collect not tapped), then the app is killed with no warning (iOS): take what's saved at that moment, as is, to a new browser
    after = pg.evaluate(XP); store = pg.evaluate("JSON.stringify(Object.assign({}, localStorage))"); ctx.close()
    ctx = b.new_context(); pg = ctx.new_page()
    pg.add_init_script(f"if(!sessionStorage.k){{const o={store}; for (const k in o) if (k !== 'gw_tab') localStorage.setItem(k, o[k]); sessionStorage.k=1}}")
    pg.goto(URL); pg.wait_for_timeout(1400)
    again = pg.evaluate(XP) - after
    check('4. quick visit then reopen: no recount', again < rate * .02, f'{again:.0f} XP more')
    ctx.close()

    # 5. Reopen where your account's copy wins: count its time once, with its items
    ctx = b.new_context(); pg = fresh(ctx); pg.evaluate(SETUP)
    r = pg.evaluate("""(()=>{const acct = JSON.parse(JSON.stringify(S)); acct.seen = Date.now() - 40*60e3; acct.inv.coal = 7777;
       S.seen = Date.now() - 40*60e3; rep = null; booted = false; offline(); booted = true;
       const cs = mergeSave(acct), x0 = cs.skills.mining.xp; useCloud(cs, { updated: null });
       return { got: S.skills.mining.xp - x0, items: S.inv.coal >= 7777, reportSec: rep && rep.sec }})()""")
    check('5. account copy wins: counts 40m once', near(r['got'], rate * 40 / 60), f"{r['got']:.0f} XP, expected ~{rate*40/60:.0f}")
    check('5. account copy wins: keeps its items', r['items']); check('5. one report, for 40m', r['reportSec'] and abs(r['reportSec'] - 2400) < 30, str(r['reportSec']))
    pg.evaluate(CLOSE); ctx.close()

    # 6. Signed in and the account check hangs (iPhone): still counts after 3s, and saving resumes
    ctx = b.new_context(); pg = fresh(ctx); pg.evaluate(SETUP); x0 = pg.evaluate(XP)
    pg.evaluate("CLOUD.user = { uid: 'test' }; window.cloudNewer = () => new Promise(() => {}); resumeAway(Date.now() - 1800e3, 'test')"); pg.wait_for_timeout(3600)
    got = pg.evaluate(XP) - x0; check('6. account check hangs: counts 30m', near(got, rate / 2), f'{got:.0f} XP'); check('6. saving to the account resumes', not pg.evaluate("CLOUD.hold"))
    pg.evaluate("CLOUD.user = null"); pg.evaluate(CLOSE); ctx.close()

    # 7. An older copy of the game (another tab) can't save over the newer one
    ctx = b.new_context(); t1 = fresh(ctx); t1.evaluate(SETUP); t1.evaluate("S.hiddenAt = Date.now() - 2*3600e3; save()")
    t2 = fresh(ctx); t2.evaluate("save()"); before = saved(t2)['seen']; t1.evaluate("save()")
    check('7. older copy cannot overwrite the save', saved(t2)['seen'] == before); check('7. older copy pauses', t1.evaluate("tabAsleep"))
    ctx.close()

    # 8. Away longer than the limit: counts the limit and says so
    ctx = b.new_context(); pg = fresh(ctx); pg.evaluate(SETUP); hrs = pg.evaluate("typeof awayHours === 'function' ? awayHours() : 8"); x0 = pg.evaluate(XP)
    pg.evaluate("resumeAway(Date.now() - 40*3600e3, 'test')"); pg.wait_for_timeout(500)
    got = pg.evaluate(XP) - x0; check(f'8. 40h away counts the {hrs}h limit', near(got, rate * hrs), f'{got:.0f} XP'); check('8. report says it was capped', bool(pg.evaluate("rep && rep.capped")))
    ctx.close()

    # 10. Signed in, back after 1h, and closed again before the account answered (0.1.99w: this lost the whole hour)
    HANG = "CLOUD.user = { uid: 'test' }; window.cloudNewer = () => new Promise(() => {});"
    ctx = b.new_context(); pg = fresh(ctx); pg.evaluate(SETUP); x0 = pg.evaluate(XP)
    pg.evaluate(HANG + "resumeAway(Date.now() - 3600e3, 'test')"); pg.wait_for_timeout(500)
    store = pg.evaluate("(()=>{Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); save(); return JSON.stringify(Object.assign({}, localStorage))})()"); ctx.close()
    ctx = b.new_context(); pg = ctx.new_page()
    pg.add_init_script(f"if(!sessionStorage.k){{const o={store}; for (const k in o) if (k !== 'gw_tab') localStorage.setItem(k, o[k]); sessionStorage.k=1}}")
    pg.goto(URL); pg.wait_for_timeout(1400); got = pg.evaluate(XP) - x0
    check('10. a quick peek while signed in keeps the time away', near(got, rate), f'{got:.0f} XP, expected ~{rate:.0f}'); ctx.close()
    # 11. The same, but the phone froze the app instead of closing it, and its timer runs before the game hears it's back: count it once
    ctx = b.new_context(); pg = fresh(ctx); pg.evaluate(SETUP); x0 = pg.evaluate(XP)
    pg.evaluate(HANG + "resumeAway(Date.now() - 3*3600e3, 'test'); S.hiddenAt = Date.now() - 2*3600e3"); pg.wait_for_timeout(3400)
    pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(3500); got = pg.evaluate(XP) - x0
    check('11. frozen during the account check: counts 3h once', near(got, rate * 3), f'{got:.0f} XP, expected ~{rate*3:.0f}'); ctx.close()

    # 12. The device loads the game by itself in the background, throws it away, and the player opens it later (0.1.105a)
    HIDE = "Object.defineProperty(Document.prototype, 'hidden', { get: () => window.__hid === true, configurable: true });"
    for name, later in (('opened later in the same page', False), ('closed again and opened fresh', True)):
        ctx = b.new_context(); pg = fresh(ctx); pg.evaluate(SETUP); x0 = pg.evaluate(XP)
        store = pg.evaluate("(()=>{const o={...localStorage}, s=JSON.parse(o['%s']); s.seen=Date.now()-6*3600e3; s.hiddenAt=0; s.stats.played=9999; delete o.gw_new; o['%s']=JSON.stringify(s); return JSON.stringify(o)})()" % (KEY, KEY)); ctx.close()
        ctx = b.new_context(); pg = ctx.new_page(); pg.on('pageerror', lambda e: check('no page errors', False, str(e)[:150]))
        pg.add_init_script("window.__hid=true;" + HIDE + f"if(!localStorage.k12){{const o={store}; for (const k in o) if (k !== 'gw_tab') localStorage.setItem(k, o[k]); localStorage.k12=1}}")
        pg.goto(URL); pg.wait_for_timeout(1200); s0 = saved(pg)['seen']; pg.evaluate("save()"); pg.wait_for_timeout(5500)
        check(f'12. background load counts nothing ({name})', pg.evaluate(XP) == x0 and saved(pg)['seen'] == s0 and saved(pg)['skills']['mining']['xp'] == x0)
        log = pg.evaluate("localStorage.gw_awaylog"); check(f'12. not called opened ({name})', 'in the background' in log and 'Opened the game after 6h' not in log)
        if later: pg.close(); pg = ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(1400)
        else: pg.evaluate("window.__hid=false; document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(1500)
        got = pg.evaluate(XP) - x0; check(f'12. then the whole 6h counts once ({name})', near(got, rate * 6), f'{got:.0f} XP, expected ~{rate*6:.0f}')
        check(f'12. Welcome back shows it ({name})', pg.evaluate("!!rep && Math.abs(rep.sec - 6*3600) < 120 && !document.querySelector('#modal').hidden")); ctx.close()

    # 13. The same while signed in: the account isn't asked, or sent anything, until the game is on screen, and the 6h counts once
    ctx = b.new_context(); pg = ctx.new_page(); pg.on('pageerror', lambda e: check('no page errors', False, str(e)[:150]))
    pg.add_init_script("window.__hid=true;" + HIDE + f"if(!localStorage.k12){{const o={store}; for (const k in o) if (k !== 'gw_tab') localStorage.setItem(k, o[k]); localStorage.k12=1}}")
    pg.goto(URL); pg.wait_for_timeout(1000)
    pg.evaluate("""(()=>{const old=localStorage['%s'], s=JSON.parse(old); window.__asks=0; window.__sent=0; CLOUD.user={uid:'test'}; CLOUD.fnOff=Date.now(); window.pushRank=async()=>{};
      const doc={get:async()=>{window.__asks++; return {exists:true,data:()=>({save:old,total:totalLvl(),played:s.stats.played,at:s.seen,by:'other'})}},set:async()=>{window.__sent++}};
      const col={doc:()=>doc,orderBy:()=>({limit:()=>({get:async()=>({docs:[]})})})}; fbDb={collection:()=>col}; window.firebase={firestore:{FieldValue:{serverTimestamp:()=>0}}}; cloudPull().catch(()=>{}); save(); cloudPush()})()""" % KEY)
    pg.wait_for_timeout(1500); check('13. signed in: background load leaves the account alone', pg.evaluate("__asks === 0 && __sent === 0") and pg.evaluate(XP) == x0)
    pg.evaluate("window.__hid=false; document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(2500)
    got = pg.evaluate(XP) - x0; check('13. signed in: opening it asks the account and counts 6h once', pg.evaluate("__asks > 0") and near(got, rate * 6), f'{got:.0f} XP, expected ~{rate*6:.0f}'); ctx.close()

    b.close()

bad = [n for n, ok in results if not ok]
print(f"\n{len(results) - len(bad)}/{len(results)} passed")
sys.exit(1 if bad else 0)
