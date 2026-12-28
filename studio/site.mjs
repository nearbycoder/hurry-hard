// Everything on the landing page that shows the game: the horizon behind the
// title, three short silent films and six screenshots. All of it is the real
// build, played from saves in studio/saves by the same autopilot the game has.
//   node studio/site.mjs [horizon] [sweep] [hit] [crew] [shots] [card]
import { readFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { open } from './film.mjs'
const want = process.argv.slice(2), is = n => !want.length || want.includes(n), OUT = 'docs/media/'
mkdirSync('.work/shots', { recursive: true })
/** Put the game somewhere on the fjord with a stone already moving. */
export async function there(f, { save, y, v = 24, weight = .9, warm = 40, auto = 1, x = 0 }) {
  await f.page.evaluate(([t, y, v, w, auto, x]) => {
    const S = hh.sim; if (t) { const r = hh.saves.read(t); if (r.bad) console.log('BAD', r.bad) } hh.audio.wake()
    S.shop(); S.ready(); hh.talk?.clear?.(); hh.stage.newWinter(); document.getElementById('title').hidden = true; document.getElementById('result').classList.remove('on')
    const g = S.g; g.pad.weight = w; g.pad.skill = .9; S.throw(); S.step(110)
    if (y) { const s = g.stones[0]; s.y = y; s.x = hh.stage.lane(y).x + x; s.vy = v; s.vx = 0; g.start = Math.max(0, y - 200); S.ice.high = 0 }
    hh.ui.auto = auto; hh.input.idle = 99; hh.stage.cut()
  }, [save && readFileSync(`studio/saves/${save}.txt`, 'utf8'), y, v, weight, auto, x])
  for (let i = 0; i < 14; i++) await f.page.evaluate(() => hh.stage.e.terrain.update(hh.sim.g.stones[0].y, 3000, 40))
  for (let i = 0; i < warm; i++) await f.frame(false)
}
export const bare = f => f.page.addStyleTag({ content: '#hud,#caps{visibility:hidden!important}' })
const jpg = (from, to, w, q = 4) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', from, '-vf', `scale=${w}:-2:flags=lanczos`, '-q:v', String(q), OUT + to])
const clip = async (name, at, frames) => {
  const f = await open({ width: 1280, height: 720, fps: 30 }); await bare(f); await there(f, at)
  f.roll(`.work/shots/${name}.mp4`, { crf: 14 }); for (let i = 0; i < frames; i++) await f.frame(); await f.close()
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `.work/shots/${name}.mp4`, '-an', '-vf', 'scale=960:-2:flags=lanczos:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '27', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${OUT}clip-${name}.mp4`])
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', '2', '-i', `.work/shots/${name}.mp4`, '-frames:v', '1', '-vf', 'scale=960:-2', '-q:v', '4', `${OUT}clip-${name}.jpg`]); console.log(name)
}
if (process.argv[1].endsWith('site.mjs')) {
  const jobs = []
  if (is('horizon')) jobs.push((async () => {
    const f = await open({ width: 1920, height: 1080, fps: 30 }), p = f.page; await bare(f); await there(f, { y: 300, v: 6, warm: 20 })
    await p.evaluate(() => { const S = hh.stage, r = S.e.render.bind(S.e), put = S.e.put.bind(S.e); S.e.person = S.e.again = () => {}; S.e.put = (n, ...a) => { if (!/stone|bell|hut|ramp|barrel|snowman|lantern|ice|seal|gate|post|bunting|broom/.test(n)) put(n, ...a) }; S.e.motes.draw = () => {}; S.e.render = (v, y, s, dt) => r({ ...v, eye: [0, 3.4, 0], at: [0, 6.6, -40], up: [0, 1, 0], fov: .82 }, y, [99, 0, 0, 0], dt) })
    for (let i = 0; i < 20; i++) await f.frame(false); await p.screenshot({ path: '.work/shots/horizon.png' }); await f.close(); jpg('.work/shots/horizon.png', 'horizon.jpg', 1920, 5); console.log('horizon')
  })())
  if (is('sweep')) jobs.push(clip('sweep', { save: 'glide-early', y: 95, v: 14 }, 180))
  if (is('hit')) jobs.push(clip('hit', { save: 'carnage-crane', y: 640, v: 30 }, 180))
  if (is('crew')) jobs.push(clip('crew', { save: 'village-last', y: 8300, v: 24 }, 180))
  if (is('shots')) jobs.push((async () => {
    const f = await open({ width: 1920, height: 1080, fps: 30 }), p = f.page
    const shot = async (n, at, after) => { await there(f, at); await after?.(); await p.screenshot({ path: `.work/shots/shot-${n}.png` }); jpg(`.work/shots/shot-${n}.png`, `shot-${n}.jpg`, 1920, 3); console.log('shot', n) }
    for (let i = 0; i < 30; i++) await f.frame(false); await p.screenshot({ path: '.work/shots/shot-1.png' }); jpg('.work/shots/shot-1.png', 'shot-1.jpg', 1920, 3)
    await shot(2, { save: 'carnage-crane', y: 700, v: 30, warm: 110 }); await shot(3, { save: 'glide-crane', y: 1700, v: 30, warm: 50 }); await shot(4, { save: 'glide-glacier', y: 4300, v: 38, warm: 50 }); await shot(5, { save: 'village-last', y: 8500, v: 26, warm: 60 })
    await p.evaluate(t => { hh.saves.read(t); hh.sim.ready(); hh.stage.newWinter(); hh.stage.cut(); document.getElementById('result').classList.remove('on') }, readFileSync('studio/saves/village-narrows.txt', 'utf8')); for (let i = 0; i < 20; i++) await f.frame(false); await p.evaluate(() => { hh.act.shop(); hh.shop.show('crew') }); for (let i = 0; i < 40; i++) await f.frame(false); await p.screenshot({ path: '.work/shots/shot-6.png' }); jpg('.work/shots/shot-6.png', 'shot-6.jpg', 1920, 3)
    await f.close()
  })())
  await Promise.all(jobs)
}
