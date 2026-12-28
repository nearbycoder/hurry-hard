// One whole game in a real browser by one input method, first throw to credits.
//
//   node tests/play.mjs                                   a mouse at 1280x720
//   KIND=touch SIZE=844x390 node tests/play.mjs           a phone on its side
//   URL=https://nearbycoder.github.io/hurry-hard/ node tests/play.mjs
//
// The page is the real one and so is everything the player does to it: mouse,
// touch, keys, or a stand-in gamepad.  Its clock is not.  The script steps it a
// thirtieth of a second at a time, so two hours of play pass in a few minutes,
// and only one frame in DRAW is drawn.  The player reads the game's own state to
// know what lies ahead, so it says nothing about how hard the game is to read.
// Touch goes through Chromium's own input; WebKit and Firefox have no such door,
// so there drags are pointer events made in the page.  What it proves is that
// the game can be finished from an empty save with that kind of input; how fast
// frames come is tests/frames.mjs.
//
//   KIND     mouse, touch, keys or pad                               mouse
//   SIZE     the window, WIDTHxHEIGHT                                1280x720
//   PLAYER   glide, carnage, village, thrifty or clumsy              village
//   BROWSER  chromium, firefox or webkit                             chromium
//   CHANNEL  a browser that is installed already: chrome, msedge...  Playwright's own
//   ANGLE    Chromium's back end: metal, gl, vulkan, swiftshader...  metal on a Mac, else Chromium's choice
//   FLAGS    more launch flags, with spaces between
//   HEADED   1 to watch
//   URL      a site to play, in place of this folder's docs
//   MINUTES  real minutes before giving up (touch takes about 15)     60
//   QUALITY  high, medium or low                                     low
//   DRAW     draw one frame in this many                             40
//   COMFORT  1 for comfort sweeping, steering only
//   START    a file with a save to start from
//   OUT      where the pictures, the save and the result go          .work/play/
//   TRACE    1 to print every decision
//
// Ends with 0 only if the credits came and the page had no errors.
import * as pw from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { serve } from '../tools/serve.mjs'

const env = (k, d) => process.env[k] || d
const kind = env('KIND', 'mouse'), engine = env('BROWSER', 'chromium'), who = env('PLAYER', 'village'), most = +env('MINUTES', 60), out = env('OUT', '.work/play/').replace(/\/?$/, '/')
const [w, h] = env('SIZE', '1280x720').split('x').map(Number), touchy = kind === 'touch', chromium = engine === 'chromium'
const angle = chromium ? env('ANGLE', process.platform === 'darwin' ? 'metal' : '') : ''
if (!['mouse', 'touch', 'keys', 'pad'].includes(kind) || !pw[engine]?.launch || !(w > 0 && h > 0)) { console.error('KIND, BROWSER or SIZE is not one this script knows; see the top of tests/play.mjs'); process.exit(2) }
mkdirSync(out, { recursive: true })
const args = chromium ? ['--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', ...(angle ? [`--use-angle=${angle}`] : []), ...(angle === 'vulkan' ? ['--enable-features=Vulkan'] : [])] : []
args.push(...env('FLAGS', '').split(/\s+/).filter(Boolean))
const local = process.env.URL ? null : await serve(), site = (process.env.URL || local.addr).replace(/\/?$/, '/').replace(/play\/$/, '')
const b = await pw[engine].launch({ args, headless: !process.env.HEADED, ...(process.env.CHANNEL ? { channel: process.env.CHANNEL } : {}) })
const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touchy, ...(chromium ? { isMobile: touchy } : {}) }), p = await ctx.newPage()
const tag = `${kind}-${process.env.CHANNEL || engine}${angle ? '-' + angle : ''}-${w}${process.env.COMFORT ? '-comfort' : ''}`
const errs = []; p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message.slice(0, 300), (e.stack ?? '').split('\n')[1]) }); p.on('console', m => { if (m.type() === 'error') { errs.push(m.text()); console.log('ERR', m.text().slice(0, 300)) } })
// A gamepad to hold, for browsers that have none plugged in.
await p.addInitScript(() => {
  const pad = { index: 0, id: 'Standard Gamepad (test)', mapping: 'standard', connected: true, timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })) }
  let on = false; window.__pad = pad; navigator.getGamepads = () => on ? [pad, null, null, null] : [null, null, null, null]
  window.__padOn = v => { on = v; const e = new Event(v ? 'gamepadconnected' : 'gamepaddisconnected'); e.gamepad = pad; window.dispatchEvent(e) }
  window.__btn = (i, d) => { pad.buttons[i] = { pressed: !!d, value: +!!d, touched: !!d } }
})
// The quality goes in before the page looks, or a slow back end spends minutes on the first few frames.
await p.addInitScript(q => { if (!localStorage.getItem('hurry-hard:settings')) localStorage.setItem('hurry-hard:settings', JSON.stringify({ quality: q })) }, env('QUALITY', 'low'))
if (process.env.START) await p.addInitScript(s => { if (!localStorage.getItem('hurry-hard:save')) localStorage.setItem('hurry-hard:save', s) }, readFileSync(process.env.START, 'utf8'))
await p.goto(site + 'play/?test'); await p.waitForFunction('window.hh', null, { timeout: 180000 }); await p.waitForTimeout(800)
console.log(site, engine, b.version(), args.join(' '))
const drawn = await p.evaluate(() => { const g = hh.stage.e.ctx.gl, x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER) }), t0 = Date.now()
console.log('drawn by', drawn, /SwiftShader|llvmpipe/i.test(drawn) && angle !== 'swiftshader' ? '\nNOTE  that is software, not the graphics card: this browser would not use ' + (angle || 'it') : '')
await p.evaluate(({ who, tier, draw }) => {
  // The page's clock, by hand.
  let now = performance.now(), id = 1; const start = now, date = Date.now(), jobs = new Map(); let raf = []
  performance.now = () => now; Date.now = () => date + (now - start)
  window.setTimeout = (f, ms = 0, ...a) => { jobs.set(++id, [now + ms, f, a]); return id }; window.clearTimeout = i => jobs.delete(i)
  window.requestAnimationFrame = f => { raf.push(f); return ++id }
  const render = hh.engine.render.bind(hh.engine); let n = 0
  hh.engine.render = (...a) => { if (window.__see || ++n % draw === 0) render(...a) }
  hh.options.quality = tier; hh.engine.setTier(tier)
  window.go = async (k, dt = 1 / 30) => { for (let i = 0; i < k; i++) { now += dt * 1000; for (const [j, [t, f, a]] of jobs) if (t <= now) { jobs.delete(j); f(...a) } const r = raf; raf = []; for (const f of r) f(now); if (i % 4 === 3) await 0 } await 0 }
  window.clock = () => (now - start) / 1000
  const C = hh.C, sim = hh.sim, vis = e => e && e.offsetParent && !e.hidden, ids = { trial: 0 }
  const want = { glide: 1, carnage: 2, village: 3, thrifty: 1, clumsy: 3 }[who]
  window.plan = { turn: 0, tries: 0, trial: 0, since: 0, thawAt: 0, sum: {} }
  /** What to do next. */
  window.decide = () => {
    const g = sim.g, P = hh.act.panel(), f = hh.act.phase(), $ = s => document.querySelector(s), L = window.plan
    if (g.ended && P === 'credits') return { done: 1 }
    if (P === 'sheet') return L.leave && $('[data-do=leave]') ? { sel: '[data-do=leave]', note: 'leave trick shot', after: 'leave' } : { sel: '#sheet .btn.main' }
    if (P === 'measure') return { measure: 1 }
    if (hh.ui.scene || f === 'scene' || f === 'end') return { wait: 10 }
    if (P === 'shop') {
      const s = sim.shop(), tab = hh.shop.tab, go = t => tab === t ? null : { tab: t }
      const want_ = L.shop
      if (want_ === 'last') return s.can_finish ? go('asks') ?? { sel: '[data-key=last]', note: 'the last throw' } : { close: 1 }
      if (want_ === 'match') return s.can_match ? go('asks') ?? { sel: '[data-key=match]', note: `match ${g.answers + 1} begins` } : { close: 1 }
      if (want_ === 'gansey') { const k = [...s.chart].findIndex(o => o.state === 3); return k < 0 ? { close: 1 } : go('gansey') ?? { sel: `[data-key=knit${k}]`, sum: 'knits' } }
      if (want_ === 'creed') return g.creed ? { close: 1 } : go('creed') ?? { sel: `[data-key=creed${want}]`, note: 'creed' }
      if (want_ === 'ask') { if (g.favour || s.thanked > 2) return { close: 1 }; const i = [0, 1, 2].map(i => (i + L.turn) % 3).find(i => !(g.thanks >> s.asks[i] & 1)); return i === undefined ? { close: 1 } : go('asks') ?? { sel: `[data-key=ask${i}]`, sum: 'favours taken' } }
      if (want_ === 'drop') { if (!g.favour) { L.turn++; L.fAt = g.throws; L.shop = 'ask'; return { wait: 1 } } return go('asks') ?? { sel: `.ask[aria-pressed=true]` } }
      if (want_ === 'work') { const i = [...s.works].indexOf(2); return i < 0 ? { close: 1 } : go('asks') ?? { sel: `[data-key=work${i * 2 + (i + want) % 2}]`, note: `works ${i + 1}` } }
      if (want_ === 'pair') { const u = pair(s); if (!u) return { close: 1 }; const t = ['throw', 'stone', 'broom', 'crew', 'fjord'][hh.shop.tabOf(u.id)] ?? 'creed'; return go(t) ?? { sel: `[data-key=up${u.id}]`, sum: 'pairs' } }
      if (want_ === 'buy') { const u = hh.upgrades_.filter(u => s.shop[u.id].state === 3 && !hh.shop.rival(u.id)).sort((a, b) => (hh.shop.rows.has(b.id) - hh.shop.rows.has(a.id)) || s.shop[a.id].cost - s.shop[b.id].cost)[0]; if (!u) return { close: 1 }; const t = ['throw', 'stone', 'broom', 'crew', 'fjord'][hh.shop.tabOf(u.id)] ?? 'creed'; return go(t) ?? { sel: `[data-key=up${u.id}]`, sum: 'bought in the shop' } }
      if (want_ === 'trial') { const open = [...s.trials].map((v, i) => v && !g.medals[i] ? i : -1).filter(i => i >= 0); if (!open.length || s.rosettes >= s.rosettes_due) return { close: 1 }; const t = open[L.trial % open.length]; return go('trials') ?? { sel: `[data-key=trial${t}]`, sum: 'trick shots' } }
      if (want_ === 'spring') return s.can_thaw ? go('spring') ?? { sel: `.winter:nth-of-type(${1 + (g.winter * 2 + 1) % [...s.rules].filter(r => r < 90).length})`, note: `winter ${g.winter + 2}`, set: 'gansey' } : { close: 1 }
      if (want_ === 'camp') { const best = L.camp; return g.camp === best || best >= s.camps ? { close: 1 } : go('fjord') ?? { sel: `[data-key=camp${best}]`, sum: 'moved camp' } }
      if (want_ === 'gear') { const st = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(i => s.stones[i]).at(-1), hd = [0, 1, 2, 3, 4, 5, 6].filter(i => s.heads[i]).at(-1); if (g.stone !== st) return go('stone') ?? { sel: `[data-key=stone${st}]`, note: `stone ${st}` }; if (g.head !== hd) return go('broom') ?? { sel: `[data-key=head${hd}]`, note: `broom ${hd}` }; return { close: 1 } }
      return { close: 1 }
    }
    if (f === 'go' || f === 'watch') return { wait: 3 }
    if (f === 'slide') return { sweep: 1 }
    if (f === 'rest') { if (g.since < .7) return { wait: 6 }; if (L.stuck !== g.throws) { L.stuck = g.throws; L.tries++ } return { next: 1 } }
    // In the hack.
    const s = sim.shop()
    if (g.trial) { if (L.now !== g.trial) { L.now = g.trial; L.t0 = g.throws } if (g.medals[g.trial - 1] || g.throws - L.t0 > 4) { if (!g.medals[g.trial - 1]) L.trial++; L.leave = 1; return { menu: 1 } } return { throw: 1 } }
    L.now = 0
    if (g.matched) return { throw: 1 }
    const shop = k => { L.shop = k; return { shop: 1 } }
    if (g.finale) return { throw: 1 }
    if (s.can_finish && !g.ended) return shop('last')
    if (s.can_match) return shop('match')
    if (vis($('#quick .all'))) return { quickAll: 1 }
    const qs = [...document.querySelectorAll('#quick button:not(.all)')], i = qs.findIndex(b => !b.className.includes('goodwill') && !b.className.includes('challenge') && !b.className.includes('not') && !b.className.includes('two'))
    if (i >= 0) return { quick: i, sum: 'bought from suggestions' }
    if (pair(s)) return shop('pair')
    if (g.throws < 2) return { throw: 1 }
    if (g.winter > 0 && [...s.chart].some(o => o.state === 3)) return shop('gansey')
    if (s.can_creed && !g.creed && g.winter > 0) return shop('creed')
    if ([...s.works].includes(2)) return shop('work')
    const late = s.road && g.answers === C.MATCHES
    if (s.asking && s.thanked < 2 && !late) { if (!g.favour) { L.fAt = g.throws; return shop('ask') } if (g.throws - (L.fAt ?? 0) > 2) return shop('drop') }
    if (g.winter > 0 && s.rosettes < s.rosettes_due && (s.thanked >= 2 || late)) return shop('trial')
    const st = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(i => s.stones[i]).at(-1), hd = [0, 1, 2, 3, 4, 5, 6].filter(i => s.heads[i]).at(-1)
    if ((g.stone !== st || g.head !== hd) && L.gearAt !== g.winter * 100 + st * 10 + hd) { L.gearAt = g.winter * 100 + st * 10 + hd; return shop('gear') }
    const camp = late && s.lamps < C.LAMPS ? s.lamp_camp : s.camps - 1
    if (g.camp !== camp && L.campAt !== g.throws * 10 + camp) { L.campAt = g.throws * 10 + camp; L.camp = camp; return shop('camp') }
    const min = (clock() - L.thawAt) / 60
    if (s.can_thaw && !s.can_finish && !late && (g.winter < 7 && s.edge >= sim.edge() && (s.thanked > 1 || g.winter === 0) && g.winter_far >= s.edge - 5 && s.rosettes >= Math.min(s.rosettes_due, g.winter * 1.3) || min > 24)) { L.thawAt = clock(); return shop('spring') }
    return { throw: 1 }
  }
  const pair = s => { const forks = [...document.forks]; return hh.upgrades_.find(u => s.shop[u.id].state === 3 && hh.shop.rival(u.id) && forks.includes(u.key)) }
  document.forks = []
  /** Where the broom should be, in metres from the stone, and whether to press. */
  window.broom = () => {
    const g = sim.g, s = g.stones[0], L = window.plan
    let far = 6 + s.vy * .45, lane = sim.lane(s.y + far, 1, 1), best = lane[0], val = .5
    const stopAt = g.matched || (g.house_r && g.favour && [C.FAV_POST, C.FAV_LETTERS].includes(g.favour - 1)) || [2, 12].includes(g.trial)
    if (!stopAt) {
      const c = sim.course, quiet = g.trial === 3 || g.favour && [C.FAV_EGGS, C.FAV_NAP, C.FAV_CRADLE, C.FAV_BREAKFAST].includes(g.favour - 1)
      const lamp = sim.s.road && !g.trial ? [...Array(C.LAMPS).keys()].find(i => !(g.road >> i & 1) && sim.lamp(i)[1] > s.y) : undefined
      if (lamp !== undefined && sim.lamp(lamp)[1] < s.y + 30 + s.vy * 2.5) { best = sim.lamp(lamp)[0]; far = Math.max(2, sim.lamp(lamp)[1] - s.y) } else if (!quiet) {
        let lo = L.lo ?? 0; if (lo > 0 && c.things[lo].y > s.y) lo = 0; while (lo < c.count && c.things[lo].y < s.y + 3) lo++; L.lo = lo
        for (let j = lo; j < c.count && c.things[j].y < s.y + 14 + s.vy * 1.5; j++) { const t = c.things[j]; if (t.state) continue; const T = (t.y - s.y) / Math.max(3, s.vy), need = Math.abs(t.x - s.x - s.vx * T * .5) / Math.max(.4, T); if (need > 3.8) continue; const v = ({ [C.BELL]: 2, [C.LANTERN]: 2.4, [C.RAMP]: 2.4, [C.BARREL]: 2, [C.SEAL]: 2.4, [C.SNOWMAN]: 1.4 }[t.kind] ?? 0) / (1 + need * .6 + T * .5); if (v > val) { val = v; best = t.x; far = t.y - s.y } }
      }
      if (quiet) { // look for the clearest way through
        const c = sim.course; let lo = L.lo ?? 0; if (lo > 0 && c.things[lo].y > s.y) lo = 0; while (lo < c.count && c.things[lo].y < s.y + 1) lo++; L.lo = lo
        let top = -1e9; const near = []; for (let j = lo; j < c.count && c.things[j].y < s.y + 12 + s.vy * 2.2; j++) if (!c.things[j].state && c.things[j].kind < C.PATCH_BLACK) near.push(c.things[j])
        const l = sim.lane(s.y + 15, 1, 1)
        for (let x = l[0] - 11; x <= l[0] + 11; x += .5) { let v = -Math.abs(x - s.x) * .05 - Math.abs(x - l[0]) * .02; for (const t of near) { const gap = Math.abs(t.x - x) - 1.1 - (t.r ?? .6), T = (t.y - s.y) / Math.max(4, s.vy); if (gap < .8) v -= (.9 - gap) * 3 / (.4 + T) } if (v > top) { top = v; best = x } }
        far = Math.min(far, 14)
      }
    } else best = g.house_x
    const T = Math.max(.35, far / Math.max(3, s.vy)), off = best - (s.x + s.vx * T * .75)
    let lift = false
    if (stopAt && g.since > 1) { const r = sim.rest(); lift = r[1] > g.house_y - .3 }
    const x = Math.max(-1.1, Math.min(1.1, off * .55)), q = clock() * 9
    const a = hh.stage.project(s.x, 0, s.y + 2.2)
    return { x, wob: Math.sin(q) * .5, wy: 2.1 + Math.cos(q) * .3, lift, breath: g.breath >= 1 && !stopAt && !(g.favour && [C.FAV_NAP, C.FAV_CRADLE].includes(g.favour - 1)), puff: g.broom.puff, ready: g.phase, px: lift ? null : hh.stage.project(s.x + x + Math.sin(q) * .5, 0, s.y + 2.1 + Math.cos(q) * .3) }
  }
  window.sizeUp = () => { const g = sim.g; if (g.trial === 3) return [.55 + g.throws * 5 % 7 * .06, (g.throws * 7 % 11 - 5) * .05]; const keep = [g.pad.weight, g.pad.aim]; g.pad.weight = .9; g.pad.aim = 0; sim.wasm.game_size_up(sim.pG, sim.pC); const r = [g.pad.weight, g.pad.aim]; [g.pad.weight, g.pad.aim] = keep; return r }
  window.tell = () => { const g = sim.g; return { t: clock(), far: g.far, w: g.winter, throws: g.throws, her: g.herring, ans: g.answers, ros: sim.s.rosettes, up: [...g.ranks].filter(Boolean).length, lamps: sim.s.lamps, tier: hh.ui.tier, mode: hh.input.mode } }
}, { who, tier: env('QUALITY', 'low'), draw: +env('DRAW', 40) })
// Which side of each fork this player takes, as in tests/campaign.mjs.
const forks = {}; for (const [, n, f] of readFileSync(new URL('campaign.mjs', import.meta.url), 'utf8').matchAll(/^  (\w+): \{.*forks: '([^']+)'/gm)) forks[n] = f.split(' ')
await p.evaluate(async f => { document.forks = f; hh.upgrades_ = (await import('./js/layout.js')).upgrades }, forks[who])
if (process.env.COMFORT) await p.evaluate(() => { hh.options.easy = true; const b = window.broom; window.broom = () => ({ ...b(), puff: 0, breath: false }) })
// ---- hands
const cdp = chromium ? await ctx.newCDPSession(p) : null
const go = (n, dt) => p.evaluate(([n, dt]) => go(n, dt), [n, dt ?? 1 / 30])
let last_ = [0, 0]; const touch = (type, pts) => !cdp ? p.evaluate(([t, q]) => { const e = t === 'pointerdown' ? (window.__t = document.elementFromPoint(...q)) : window.__t; e?.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, composed: true, pointerType: 'touch', pointerId: 7, isPrimary: true, clientX: q[0], clientY: q[1], button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1 })) }, [{ touchStart: 'pointerdown', touchMove: 'pointermove', touchEnd: 'pointerup' }[type], last_ = pts[0] ?? last_]) : cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id = 0]) => ({ x, y, id })) })
const btn = (i, d) => p.evaluate(([i, d]) => __btn(i, d), [i, d]), tapPad = async i => { await btn(i, 1); await go(2); await btn(i, 0); await go(2) }
if (kind === 'pad') await p.evaluate(() => __padOn(true))
// A tap with a second finger. The points named in a touchEnd are the ones that lift.
const shoutTap = async (x, y) => { if (cdp) { await touch('touchStart', [[x, y], [w * .2, h * .5, 1]]); await touch('touchEnd', [[w * .2, h * .5, 1]]) } else await p.evaluate(() => document.getElementById('bShout').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 8 }))) }
const down = async (x, y) => touchy ? touch('touchStart', [[x, y]]) : (await p.mouse.move(x, y), p.mouse.down()), up = () => touchy ? touch('touchEnd', []) : p.mouse.up(), move = (x, y) => touchy ? touch('touchMove', [[x, y]]) : p.mouse.move(x, y)
const lost = {}
async function reach(sel) { // by keyboard or stick, the way a person would hunt for it
  const path = []
  for (let i = 0; i < 70; i++) {
    const d = await p.evaluate(sel => { const e = document.querySelector(sel), a = document.activeElement; if (!e) return null; if (a === e) return [0, 0]; const q = e.getBoundingClientRect(), r = a.getBoundingClientRect(); return [q.left + q.width / 2 - r.left - r.width / 2, q.top + q.height / 2 - r.top - r.height / 2, a === document.body] }, sel)
    if (!d) return false
    path.push(await p.evaluate(() => (document.activeElement.dataset.key ?? document.activeElement.dataset.tab ?? document.activeElement.className) + '@' + Math.round(document.activeElement.getBoundingClientRect().top)))
    if (!d[0] && !d[1] && !d[2]) return true
    const flip = i > 14 && i % 5 > 2, hor = (Math.abs(d[0]) > Math.abs(d[1]) * 1.4) !== flip
    const k = hor ? (d[0] > 0 ? ['ArrowRight', 15] : ['ArrowLeft', 14]) : d[1] > 0 ? ['ArrowDown', 13] : ['ArrowUp', 12]
    if (kind === 'keys') { await p.keyboard.press(k[0]); await go(1) } else await tapPad(k[1])
  }
  if (!lost[sel]) console.log('LOST', sel, path.join(' ')); lost[sel] = (lost[sel] ?? 0) + 1; return false
}
async function press(sel) {
  if (kind === 'keys' || kind === 'pad') { if (!await reach(sel)) return false; if (kind === 'keys') { await p.keyboard.press('Enter'); await go(2) } else await tapPad(0); return true }
  let was; for (let i = 0; i < 24; i++) {
    const r = await p.evaluate(sel => { const e = document.querySelector(sel); if (!e || !e.offsetParent) return null; const q = e.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2, at = document.elementFromPoint(x, y), l = e.closest('.list, .tabs, #sheet'); const b = l?.getBoundingClientRect(); return { x, y, ok: !!at && (e === at || e.contains(at)), l: b && [b.left + b.width / 2, b.top + b.height / 2, b.left, b.top, b.right, b.bottom] } }, sel)
    if (!r) return false
    if (r.ok && touchy && !cdp) { await p.touchscreen.tap(r.x, r.y); await go(3); return true }
    if (touchy && !cdp && r.l) { await p.evaluate(([sel]) => document.querySelector(sel).scrollIntoView({ block: 'center', inline: 'center' }), [sel]); continue }
    if (r.ok) { await down(r.x, r.y); await go(1); await up(); await go(2); return true }
    if (!r.l) return false
    const by = (d, room) => Math.sign(d) * Math.min(160, room, Math.abs(d) + 12), dx = r.x > r.l[4] || r.x < r.l[2] ? by(r.x - r.l[0], w) : 0, dy = r.y > r.l[5] - 10 || r.y < r.l[3] + 10 ? by(r.y - r.l[1], h) : 0
    if (touchy) { await touch('touchStart', [[r.l[0], r.l[1]]]); for (let k = 1; k <= 6; k++) { await touch('touchMove', [[r.l[0] - dx * k / 6, r.l[1] - dy * k / 6]]); await p.waitForTimeout(16) } await p.waitForTimeout(90); await touch('touchEnd', []); await p.waitForTimeout(120) } else { await p.mouse.move(r.l[0], r.l[1]); await p.mouse.wheel(dx, dy); await p.waitForTimeout(40) }
    if (!dx && !dy) { await p.evaluate(sel => document.querySelector(sel).scrollIntoView({ block: 'center' }), sel) }
    was = r
  }
  console.log('LOST', sel, JSON.stringify(was), await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.outerHTML.slice(0, 160), [was?.x ?? 0, was?.y ?? 0])); lost[sel] = (lost[sel] ?? 0) + 1; return false
}
async function throwIt() {
  const [weight, aim] = await p.evaluate(() => { const r = sizeUp(); plan.w = r.map(v => v.toFixed(2)).join('/'); return r }), secs = Math.max(.16, Math.min(1.13, (weight - .3) / .7 * 1.15)), n = Math.max(5, Math.round(secs * 60)), pull = Math.max(-1, Math.min(1, aim)) * Math.min(420, w * .4)
  const bias = Math.round(Math.abs(aim) / .9 * 60), y = h * .45, x = w * .5
  if (kind === 'keys') { const k = aim < 0 ? 'KeyA' : 'KeyD'; if (bias) { await p.keyboard.down(k); await go(bias, 1 / 60); await p.keyboard.up(k) } await p.keyboard.down('Space'); await go(n, 1 / 60); await p.keyboard.up('Space') }
  else if (kind === 'pad') { if (bias) { await p.evaluate(a => { __pad.axes[0] = Math.sign(a) }, aim); await go(bias, 1 / 60); await p.evaluate(() => { __pad.axes[0] = 0 }) } await btn(0, 1); await go(n, 1 / 60); await btn(0, 0) }
  else { await down(x, y); await go(2, 1 / 60); await move(x + pull, y); await go(n - 2, 1 / 60); await up() }
  await go(2)
}
let held = false, keysDown = new Set()
const key = async (k, on) => { if (on === keysDown.has(k)) return; on ? keysDown.add(k) : keysDown.delete(k); await p.keyboard[on ? 'down' : 'up'](k) }
async function letGo() { if (held && touchy) { await touch('touchEnd', []); held = false } for (const k of [...keysDown]) await key(k, false); if (kind === 'pad') await p.evaluate(() => { __btn(0, 0); __pad.axes[0] = __pad.axes[1] = 0 }) }
async function sweep() {
  const d = await p.evaluate(() => broom())
  if (kind === 'mouse') { if (d.px) await move(Math.max(2, Math.min(w - 2, d.px[0])), Math.max(2, Math.min(h - 2, d.px[1]))); if (d.breath) await p.mouse.click(d.px?.[0] ?? w / 2, d.px?.[1] ?? h / 2, { button: 'right' }) }
  if (kind === 'touch') { const x = d.px ? Math.max(4, Math.min(w - 4, d.px[0])) : w / 2, y = d.px ? Math.max(4, Math.min(h - 4, d.px[1] + 58)) : h * .6; if (d.lift) { if (held) { await touch('touchEnd', []); held = false } } else if (!held) { await touch('touchStart', [[x, y]]); held = true } else await touch('touchMove', [[x, y]]); if (d.breath && held) await shoutTap(x, y) }
  if (kind === 'keys') { await key('KeyA', !d.lift && d.x < -.25); await key('KeyD', !d.lift && d.x > .25); await key('Space', !d.lift && d.puff > .15); if (d.breath) await p.keyboard.press('KeyF') }
  if (kind === 'pad') { await p.evaluate(([x, on]) => { __pad.axes[0] = x; __btn(0, on) }, [d.lift ? 0 : Math.abs(d.x) < .2 ? 0 : Math.max(-1, Math.min(1, d.x / 1.1)), !d.lift && d.puff > .15]); if (d.breath) await tapPad(2) }
  await go(3)
}
const sums = {}, marks = [], shots = new Set(); let steps = 0, last = '', same = 0
const mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const note = async n => { const s = await p.evaluate(() => tell()); marks.push([n, s.t]); console.log(mm(s.t), n, `far ${s.far.toFixed(0)} throws ${s.throws} upgrades ${s.up} rosettes ${s.ros} lamps ${s.lamps}`) }
const shoot = async n => { if (shots.has(n)) return; shots.add(n); await p.evaluate(async () => { window.__see = 1; await go(2) }); await p.screenshot({ path: `${out}${tag}-${n.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 80 }); await p.evaluate(() => { window.__see = 0 }) }
let lit = await p.evaluate(() => hh.sim.shop().lamps), sweeps = 0, lastTh = -1, fuss = 0, done = false, wins = 0, winter = -1, shopWas = ''
let why = `the ${most} minute limit`
while (Date.now() - t0 < most * 60000) {
  const d = await p.evaluate(() => decide()); steps++
  const id = JSON.stringify(d); if (!d.sweep && !d.wait && !d.throw && !d.next && !d.menu) { const th = await p.evaluate(() => hh.sim.g.throws); if (th !== lastTh) { lastTh = th; fuss = 0 } else if (++fuss > 400) { why = 'going round in the shop'; console.log('GOING ROUND', id); await shoot('stuck'); break } } if (!d.sweep && !d.wait && id === last) { if (++same > 25) { why = 'stuck on one step'; console.log('STUCK', id, JSON.stringify(await p.evaluate(() => tell())), await p.evaluate(() => [hh.act.panel(), hh.act.phase(), hh.shop.tab, plan.shop, document.activeElement?.outerHTML?.slice(0, 160)].join(' | '))); await shoot('stuck'); break } } else if (!d.sweep && !d.wait) same = 0
  if (process.env.TRACE && !d.sweep && !d.wait) console.log(steps, id, await p.evaluate(() => [hh.act.panel(), hh.act.phase(), hh.sim.g.favour, hh.sim.g.throws, plan.shop, plan.turn, document.querySelector('.ask')?.textContent.slice(0, 40)].join(' | ')))
  if (d.sweep || d.wait) { if (++sweeps > 3000) { why = 'the stone never rests'; console.log('NEVER RESTS', await p.evaluate(() => { const g = hh.sim.g, s = g.stones[0]; return JSON.stringify({ x: s.x, y: s.y, vx: s.vx, vy: s.vy, since: g.since, phase: g.phase, uiphase: hh.act.phase(), panel: hh.act.panel(), scene: hh.ui.scene, body: document.body.className, trial: g.trial, camp: g.camp, n: hh.sim.course.count, all: [...g.stones].slice(0, 6).map(t => [t.x, t.y, t.vy, t.live ?? t.on]) }) })); await shoot('never'); break } } else sweeps = 0
  if (!d.sweep) { last = id; await letGo() }
  if (d.done) { done = true; why = 'credits'; await note('CREDITS'); await shoot('credits'); break }
  if (d.sum) sums[d.sum] = (sums[d.sum] ?? 0) + 1
  if (d.note) { await note(d.note); if (d.sel) await shoot(d.note) }
  if (d.wait) await go(d.wait)
  else if (d.sweep) await sweep()
  else if (d.throw) await throwIt()
  else if (d.next) { const n = await p.evaluate(() => { const g = hh.sim.g; return { lamps: hh.sim.s.lamps, line: `   from ${g.start.toFixed(0)} ran ${g.last.toFixed(0)} to ${(g.start + g.last).toFixed(0)}, purse ${g.last_purse.toFixed(0)}, herring ${g.herring.toFixed(0)}, help ${g.dark}` } }); if (process.env.TRACE) console.log(n.line); if (n.lamps !== lit) { lit = n.lamps; if (lit) await note(`lamp ${lit} lit`) }
   
    if (kind === 'keys') await p.keyboard.press('Space'); else if (kind === 'pad') await tapPad(0); else { await down(w * .5, h * .45); await go(1); await up() } await go(3) }
  else if (d.measure) { if (await p.evaluate(() => hh.sim.g.measure > .4)) await shoot('measure'); if (kind === 'keys') { await p.keyboard.press('ArrowRight'); await go(1) } else if (kind === 'pad') { const a = steps * .5; await p.evaluate(a => { __pad.axes[0] = Math.sin(a); __pad.axes[1] = -Math.cos(a) }, a); await go(1) } else { const r = await p.evaluate(() => { const r = document.querySelector('#measure button').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width * .35] }); await shoot('measure'); await down(r[0] + r[2], r[1]); for (let i = 1; i < 24; i++) { await move(r[0] + r[2] * Math.cos(i * .4), r[1] + r[2] * Math.sin(i * .4)); await go(1) } await up() } }
  else if (d.menu) { if (kind === 'keys') await p.keyboard.press('Escape'); else if (kind === 'pad') await tapPad(9); else await press('#bMenu'); await go(2) }
  else if (d.shop) { if (kind === 'keys') await p.keyboard.press('KeyB'); else if (kind === 'pad') await tapPad(3); else await press('#bShop'); await go(4); await shoot('shop') }
  else if (d.close) { if (kind === 'keys') await p.keyboard.press('Escape'); else if (kind === 'pad') await tapPad(1); else await press('#shop .close'); await go(3); await p.evaluate(() => { plan.shop = '' }) }
  else if (d.tab) { if (kind === 'keys') await p.keyboard.press('KeyE'); else if (kind === 'pad') await tapPad(5); else await press(`.tabs [data-tab=${d.tab}]`); await go(2) }
  else if (d.quickAll) { if (kind === 'keys') await p.keyboard.press('Digit0'); else if (kind === 'pad') { await tapPad(3); await p.evaluate(() => { plan.shop = 'buy' }) } else await press('#quick .all'); await go(2) }
  else if (d.quick !== undefined) { if (kind === 'keys') await p.keyboard.press(`Digit${d.quick + 1}`); else if (kind === 'pad') { await tapPad(3); await p.evaluate(() => { plan.shop = 'buy' }) } else await press(`#quick button:not(.all):nth-of-type(${d.quick + 1})`); await go(2) }
  else if (d.sel) { if (!await press(d.sel)) await go(5); if (d.set) await p.evaluate(k => { plan.shop = k }, d.set); if (d.after) await p.evaluate(() => { plan.leave = 0 }) }
  if (steps % 500 === 0) writeFileSync(`${out}${tag}.save`, await p.evaluate(() => hh.saves.text()))
  if (steps % 40 === 0) { const s = await p.evaluate(() => tell()); if (s.w !== winter) { winter = s.w; writeFileSync(`${out}${tag}-winter-${winter + 1}.save`, await p.evaluate(() => hh.saves.text())) } if (s.ans !== wins) { wins = s.ans; await note(`match ${wins} won`) } }
}
const s = await p.evaluate(() => tell())
const end = { kind, browser: process.env.CHANNEL || engine, angle, drawn, site, size: [w, h], who, done, why, minutes: +(s.t / 60).toFixed(1), real: +((Date.now() - t0) / 60000).toFixed(1), steps, sums, lost, errs: errs.length, ...s }
console.log(JSON.stringify(end)); writeFileSync(`${out}${tag}.json`, JSON.stringify({ ...end, marks, save: await p.evaluate(() => hh.saves.text()) }))
await b.close(); local?.server.close()
process.exitCode = done && !errs.length ? 0 : 1
