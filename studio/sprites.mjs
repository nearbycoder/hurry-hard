// Renders the landing page's stone, sweepers and creatures from the game's own
// models, seen from in front and above, with real transparency. Each picture is
// drawn over black and over white; the difference is the transparency.
//   node studio/sprites.mjs [name ...]
import { open } from './film.mjs'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const OUT = 'docs/media/site/', RAW = '.work/sprites/'; mkdirSync(OUT, { recursive: true }); mkdirSync(RAW, { recursive: true })
// name: [frames, cell width, cell height, metres across, what, columns, height of the middle]
const jobs = {
  stone: [24, 220, 190, 1.5, 'stone', 6, .2], old: [24, 220, 190, 1.5, 'oldstone', 6, .2],
  una: [12, 280, 320, 2.1, 'una', 6, .36], unastand: [1, 280, 320, 2.1, 'una:stand', 1, .5], unacheer: [10, 280, 320, 2.1, 'una:cheer', 5, .85],
  gran: [10, 200, 230, 2.1, 'gran', 10, .36], pip: [10, 200, 230, 2.1, 'pip', 10, .36], dot: [10, 200, 230, 2.1, 'dot', 10, .36], vicar: [10, 200, 230, 2.1, 'vicar', 10, .36], anders: [10, 200, 230, 2.1, 'anders', 10, .36], goat: [10, 200, 230, 2.1, 'goat', 10, .36],
  seal: [1, 420, 300, 3.4, 'seal', 1, .3], bell: [1, 300, 330, 4.1, 'bell', 1, 1.6], lantern: [1, 180, 260, 1.5, 'lantern', 1, .6], snowman: [1, 220, 280, 2.2, 'snowman', 1, .9],
}
const want = process.argv.slice(2), film = await open({ width: 900, height: 900 }), p = film.page
await p.evaluate(async () => {
  const { Person } = await import('./js/gfx/folk.js'), e = hh.engine, { gl } = e.ctx
  document.querySelectorAll('body > :not(canvas)').forEach(x => { if (x.tagName !== 'SCRIPT') x.style.display = 'none' })
  hh.stage.draw = () => {}
  let back = 0
  e.terrain.draw = () => {}; e.ice.draw = () => {}; e.ice.lay = () => {}; e.sky.drawBehind = () => {}; e.motes.draw = () => {}
  const pass = e.solidsPass.bind(e); e.solidsPass = (k, c, f) => { if (k === 'main') { gl.clearColor(back, back, back, 1); gl.clear(gl.COLOR_BUFFER_BIT) } pass(k, c, f); gl.clearColor(0, 0, 0, 1) }
  Object.assign(e.grade, { bloom: 0, vignette: 0, fringe: 0, grain: 0, blur: 0, fade: 1, exposure: 1.15, saturation: 1.05 })
  e.origin = { x: 0, y: 0, h: 0 }; e.laneAt = () => ({ x: 0, w: 14, h: 0, dh: 0, dx: 0 }); e.moodPatch = { fog: [0, 0, 0], thick: 0, aurora: .5, sunCol: [1.8, 1.55, 1.35], sun: [.35, .72, .6].map(v => v / Math.hypot(.35, .72, .6)) }
  const people = {}
  window.pose = (what, i, n, w, h, span, mid, white) => {
    back = white ? 40 : 0
    const cv = e.canvas; cv.style.width = w + 'px'; cv.style.height = h + 'px'; e.fixed = w * 2
    e.begin(); const [name, mode] = what.split(':')
    const tall = span * h / w, dist = 40, fov = 2 * Math.atan(tall / 2 / dist), a = .72 // the tilt of the camera
    if (e.rigs[name]) {
      const P = people[what] ??= Object.assign(new Person(e.rigs[name], name), { scale: 1.12, seed: .3 })
      P.set(mode ?? 'run'); P.speed = mode ? 0 : 11; P.yaw = Math.PI; P.x = 0; P.z = 0; P.glee = 1; P.effort = mode ? 0 : .7; P.lookAt = mode === 'cheer' ? null : [.2, .4, -4]
      if (!P.warm) { P.warm = 1; for (let k = 0; k < 90; k++) { P.phase = k / n * (mode ? .25 : 1) % 1; P.update(1 / 60, k / 60) } }
      if (!white) { // one stroke of the broom to every two steps, so the sheet loops
        const f = i / n
        P.tip = mode ? [.45, 0, -.55] : [.30 + Math.sin(f * 6.283) * .32, 0, -1.02 + Math.cos(f * 6.283) * .1]
        const t = P.w.t = f; for (let k = 0; k < 8; k++) { P.phase = f; const s = P.speed; P.speed = s; const rate = P.phase; P.update(1e-4 + 1 / 60, mode === 'cheer' ? f * .7 : f * 1.2); P.phase = rate; if (mode === 'cheer') P.modeT = f * 6.283 / 7 } P.phase = f; P.update(1e-5, f * 1.2)
      }
      e.person(P)
    } else if (what.endsWith('stone')) e.put(what, 0, 0, 0, -i / n * Math.PI * 2, 1, [0, 0, .05, .3])
    else if (what === 'bell') { e.put('bellframe', 0, 0, 0, 0, 1, [0, 0, .9, .3]); e.put('bell', 0, 2.2, 0, 0, 1.06, [0, 0, .15, .3]) }
    else if (what === 'lantern') e.put('lantern', 0, 0, 0, .6, 1, [0, 1.5, .5, .4])
    else if (what === 'seal') e.put('seal', 0, 0, 0, .6, 1, [0, 0, .1, .3])
    else e.put(what, 0, 0, 0, Math.PI, 1, [0, 0, 0, .3])
    e.render({ eye: [0, mid + Math.sin(a) * dist, Math.cos(a) * dist], at: [0, mid, 0], up: [0, 1, 0], fov }, 0, [99, 0, 0, 0], 0)
    return cv.toDataURL('image/png')
  }
})
for (const [name, [n, w, h, span, what, cols, mid]] of Object.entries(jobs)) {
  if (want.length && !want.includes(name)) continue
  for (let i = 0; i < n; i++) for (const c of [0, 1]) writeFileSync(`${RAW}${name}-${i}-${c}.png`, Buffer.from((await p.evaluate(a => pose(...a), [what, i, n, w, h, span, mid, c])).split(',')[1], 'base64'))
  console.log(name, n)
}
await film.close()
writeFileSync(RAW + 'jobs.json', JSON.stringify(Object.fromEntries(Object.entries(jobs).filter(([k]) => !want.length || want.includes(k)))))
execFileSync('python3', ['studio/sprites.py'], { stdio: 'inherit' })
