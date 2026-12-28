// Films every shot of the trailer from the real build, one frame at a time.
//   node studio/trailer.mjs still [shot ...]   three stills of each shot
//   node studio/trailer.mjs film [shot ...]    .work/trailer/<shot>.mp4 and <shot>.json (sounds asked for)
import { mkdirSync, writeFileSync } from 'node:fs'
import { open } from './film.mjs'
import { there, bare } from './site.mjs'
const FPS = 60, OUT = '.work/trailer/'; mkdirSync(OUT, { recursive: true })
// eye and at are metres from the stone: right, up, ahead. A pair is a move.
const shots = {
  dawn: { secs: 5.2, at: { warm: 30 }, hold: true, eye: [[7.5, 1.1, 9], [4.6, 1.5, 6.5]], look: [[-1.2, 1.3, 0], [-.6, 1.0, -.6]], fov: .72 },
  away: { secs: 5.4, at: { save: 'glide-early', y: 14, v: 17, warm: 2 }, eye: [[-2.6, .55, -4.2], [-1.5, .8, -3.2]], look: [[.2, .6, 5], [.2, .5, 6]], fov: .95 },
  broom: { secs: 5.6, at: { save: 'glide-early', y: 46, v: 15, warm: 26 }, eye: [[2.9, .9, 5.2], [1.8, 1.15, 5.8]], look: [[-.3, .8, 0], [-.2, .9, 1]], fov: .72 },
  chain: { secs: 6.2, at: { save: 'carnage-crane', y: 620, v: 31, warm: 40 }, hud: true },
  seal: { secs: 2.8, at: { save: 'glide-crane', y: 260, v: 17, warm: 30 }, trial: 4, bump: 26, eye: [[1.9, .75, 3.4], [2.5, .95, 3.9]], look: [[-.3, .5, -1.6], [-.1, .5, -.4]], fov: .8 },
  shop: { secs: 4.6, at: { save: 'carnage-narrows' }, shop: true, hud: true },
  cheese: { secs: 2.2, at: { save: 'carnage-crane', y: 1180, v: 24, warm: 40 }, stone: 4, eye: [[4.2, .8, 3.2], [4.0, .75, 3.3]], look: [[.1, .45, 0], [.1, .4, .1]], fov: .66 },
  help: { secs: 7.4, clear: true, at: { save: 'village-narrows', y: 700, v: 22, warm: 50 }, eye: [[2.4, 1.5, 12.5], [-1.2, 1.2, 10]], look: [[0, 1, 2.4], [-.2, 1, 3]], fov: .74 },
  narrows: { secs: 4.4, at: { save: 'glide-crane', y: 2380, v: 32, warm: 40 }, eye: [[-2, 9, -15], [0, 3.6, -8.5]], look: [[0, 7, 30], [0, 2, 16]], fov: 1.02 },
  glacier: { secs: 4.4, at: { save: 'glide-glacier', y: 4700, v: 44, warm: 40 }, eye: [[5.6, 1.3, -6], [3, 2.4, -7.5]], look: [[-.4, .8, 9], [0, 1.2, 14]], fov: 1.05 },
  hundred: { secs: 6.4, at: { save: 'village-last', y: 8700, v: 25, warm: 60 }, eye: [[0, 9.5, 21], [2, 1.7, 13]], look: [[0, .6, 2], [0, 1, 3]], fov: .86, call: 2.3 },
  rush: { secs: 4, at: { save: 'village-last', y: 8160, v: 30, warm: 50 }, hud: true },
  alone: { secs: 6.4, at: { save: 'village-last', y: 9620, v: 9, warm: 10 }, empty: true, eye: [[3.4, .7, 4.8], [4.6, 1.3, 7.2]], look: [[-.4, .45, 0], [-1, .9, -4]], fov: .7 },
  card: { secs: 6.4, at: { save: 'village-last', y: 9900, v: 5, warm: 10 }, empty: true, eye: [[0, 2.2, -6], [0, 2.8, -7]], look: [[0, 7.2, 30], [0, 8, 30]], fov: .95, card: true },
}
const [mode = 'still', ...only] = process.argv.slice(2), names = only.length ? only : Object.keys(shots)
async function take(name) {
  const s = shots[name], still = mode === 'still', f = await open({ ...(s.hud ? { width: 1280, height: 720, scale: 1.5 } : { width: 1920, height: 1080 }), fps: still ? 30 : FPS }), p = f.page
  if (!s.hud) await bare(f)
  await p.addStyleTag({ content: '#bLast,#quick,.kit,#hint,#caps{visibility:hidden!important}' + (s.shop ? '#metres,#chain,#pops,#result{visibility:hidden!important}' : '#bMenu,#bAuto,#bShop,#task{visibility:hidden!important}') })
  if (s.hold || s.shop) {
    if (s.at.save) await there(f, { ...s.at, y: 0, warm: 0 })
    await p.evaluate(() => { const S = hh.sim; if (S.g.phase === 2) { S.g.stones[0].mode = 3; S.step(1) } S.ready(); hh.stage.newWinter(); hh.stage.cut(); document.getElementById('title').hidden = true; document.getElementById('result').classList.remove('on'); hh.ui.auto = 0 }); for (let i = 0; i < 30; i++) await f.frame(false)
  } else await there(f, s.at)
  if (s.trial !== undefined) { await p.evaluate(([t, y]) => { const S = hh.sim, g = S.g; g.stones[0].mode = 3; S.step(1); S.ready(); S.ask('trial', t, 0); hh.stage.newWinter(); g.pad.weight = .9; S.throw(); S.step(110); g.stones[0].y = y; g.stones[0].x = hh.stage.lane(y).x; g.stones[0].vy = 18; hh.stage.cut() }, [s.trial, s.at.y]); for (let i = 0; i < 24; i++) await f.frame(false) }
  await p.evaluate(([s, name]) => {
    const g = hh.sim.g; if (s.stone !== undefined) { g.stone = s.stone; g.stones[0].kind = s.stone }
    if (s.empty) { const st = hh.stage; st.e.person = st.e.again = () => {}; hh.ui.auto = 0; hh.input.idle = 0; st.spray = () => {} }
    if (s.empty) hh.stage.things = hh.stage.works = () => {}
    if (s.empty) { hh.stage.bits = []; hh.stage.e.motes.n = 0; for (let i = 1; i < g.stones.length; i++) g.stones[i].mode = 0; const put = hh.stage.e.put.bind(hh.stage.e); hh.stage.e.put = (n, ...a) => { if (!/bell|bunting|barrel|hut|seal|snowman|mound|lantern|iceblock|log|pole|ramp|stave|fish|capstan|mast|angler/.test(n)) put(n, ...a) }; window.clear = () => { const c = hh.sim.course; for (let i = 0; i < c.count; i++) { const t = c.things[i]; t.y = -9e5; c.things[i] = t } } }
    // A seal that is about to have company: the camera waits beside it.
    let post = null; if (s.bump) { const c = hh.sim.course, q = g.stones[0], t = [...Array(c.count).keys()].map(i => c.things[i]).find(t => t.kind === hh.C.SEAL && t.y > 60); console.log('seal', t?.x, t?.y); post = { x: t.x, y: t.y }; q.x = t.x + .12; q.y = t.y - s.bump; q.vx = 0; q.vy = 13; g.start = 0; hh.ui.auto = 0; hh.input.idle = 0; hh.stage.cut() }
    if (s.near) { const c = hh.sim.course, q = g.stones[0], t = [...Array(c.count).keys()].map(i => c.things[i]).find(t => t.kind === hh.C[s.near] && t.y > q.y + 30 && Math.abs(t.x - hh.stage.lane(t.y).x) < 5); q.y = t.y - 22; q.x = t.x + .1; g.start = q.y - 200; hh.ui.auto = 0; hh.input.idle = 0; hh.stage.cut() }
    // Breath and snow that would land on the lens stay off it.
    let eye = null; const m = hh.stage.e.motes, add = m.add.bind(m); if (s.eye) m.add = (x, h, y, ...a) => { const o = hh.stage.e.origin; if (a[3]?.kind === 1 && eye && Math.hypot(x - o.x - eye[0], h - o.h - eye[1], -(y - o.y) - eye[2]) < 9) return; add(x, h, y, ...a) }
    window.T = 0; const shy = new Set, seen = new Set, real = hh.stage.e.put.bind(hh.stage.e)
    // A gate whose post would pass through the lens is left out from the start.
    if (s.eye && !s.empty) hh.stage.e.put = (n, x, h, y, ...a) => { if (/bell|bunting/.test(n) && eye) { const k = Math.round(y), dx = Math.abs(x - hh.stage.e.origin.x - eye[0]); if (!seen.has(k)) { seen.add(k); if (n === 'bunting' ? s.at.save === 'village-last' : s.clear ? dx < 11 : Math.abs(dx - 2.4) < 1.5) shy.add(k) } if (shy.has(k)) return } real(n, x, h, y, ...a) }
    if (s.shop) g.herring = 90000
    if (s.eye) hh.stage.watch = (v, o) => {
      const q = post ?? g.stones[0], h = hh.stage.lane(q.y).h, k = Math.min(1, T / s.secs), e = k * k * (3 - 2 * k), m = p => p[0].map((a, i) => a + (p[1][i] - a) * e), at = a => { const y = q.y + a[2]; return [q.x + a[0] - o.x, (h + hh.stage.lane(y).h) / 2 - o.h + a[1], -(y - o.y)] }
      eye = at(m(s.eye)); return { ...v, eye, at: at(m(s.look)), up: [0, 1, 0], fov: s.fov, shift: undefined }
    }
    if (s.card) { const d = document.createElement('div'); d.innerHTML = '<h1>Hurry Hard</h1><p>One stone. One broom. Eleven kilometres of ice.</p><p class="u">Free in your browser</p>'; d.id = 'endcard'; document.body.append(d); const c = document.createElement('style'); c.textContent = '#endcard{position:fixed;inset:0;display:grid;align-content:center;justify-items:center;text-align:center;color:#f6ecd8}#endcard h1{font:900 236px/1 Sign;text-transform:uppercase;text-shadow:0 .03em 0 #d8382c,0 .07em .14em #04101ecc;animation:in .5s both}#endcard p{font:650 40px Plain;margin-top:22px;text-shadow:0 2px 10px #04101e;animation:in .5s .9s both}#endcard .u{font-size:30px;margin-top:44px;padding:14px 34px;border-radius:16px;background:#cf3126;animation-delay:1.9s;text-shadow:none}@keyframes in{from{opacity:0;transform:translateY(26px)}}'; document.head.append(c) }
  }, [s, name])
  for (let i = 0; i < 3; i++) await f.frame(false)
  await p.evaluate(() => { heard.length = 0; filmTime = 0 })
  const n = Math.round(s.secs * f.fps), pics = [.12, .5, .92].map(k => Math.round(n * k))
  if (!still) f.roll(`${OUT}${name}.mp4`, { crf: 14 })
  if (s.shop) { await p.mouse.move(900, 420); await p.evaluate(() => { hh.act.shop(); hh.shop.show('stone') }) }
  for (let i = 0; i < n; i++) {
    await p.evaluate(t => { T = t; window.clear?.() }, i / f.fps)
    if (s.call && Math.abs(i / f.fps - s.call) < .5 / f.fps) await p.evaluate(() => { hh.sim.g.breath = 1; hh.sim.shout() })
    if (s.shop) { const t = i / f.fps; for (const at of [1.3, 2.4, 3.4]) if (Math.abs(t - at) < .5 / f.fps) { const b = await p.evaluate(() => { const l = [...document.querySelectorAll('#shop .list button')].find(b => /s3/.test(b.className) && b.getBoundingClientRect().top < 460); const r = l?.getBoundingClientRect(); return r && [r.right - 60, r.top + r.height / 2] }); if (b) { await p.mouse.move(...b); await p.mouse.click(...b) } } }
    await f.frame(!still); if (still && pics.includes(i)) await p.screenshot({ path: `${OUT}${name}-${pics.indexOf(i)}.jpg`, type: 'jpeg', quality: 82 })
  }
  writeFileSync(`${OUT}${name}.json`, JSON.stringify({ secs: s.secs, heard: await f.heard() })); await f.close(); console.log(name)
}
const queue = [...names]; await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) { const n = queue.shift(); try { await take(n) } catch (e) { console.log('FAILED', n, e.message) } } }))
