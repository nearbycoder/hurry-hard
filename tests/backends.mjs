// The same moments drawn through different graphics back ends, to catch maths
// that only one of them forgives.  ANGLE=swiftshader is Vulkan (in software);
// metal and gl are the Mac's own.  Pictures go to .work/backends/<tag>-<n>.png
//   ANGLE=swiftshader TAG=vulkan node tests/backends.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { open } from '../studio/film.mjs'
import { there, bare } from '../studio/site.mjs'
const tag = process.env.TAG ?? process.env.ANGLE ?? 'metal', out = process.env.OUT ?? '.work/backends/'; mkdirSync(out, { recursive: true })
const tier = process.env.TIER ?? 'high', only = process.env.ONLY?.split(',').map(Number), f = await open({ width: 640, height: 360 }), p = f.page
console.log(tag, await p.evaluate(() => { const g = hh.stage.e.ctx.gl, x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x.UNMASKED_RENDERER_WEBGL) }))
await bare(f); await p.evaluate(t => { hh.stage.e.setTier(t) }, tier)
// Read the canvas in the same breath as drawing it: software is slow, and a screenshot would wait on frames.
const shoot = async n => writeFileSync(`${out}${tag}-${n}.png`, Buffer.from((await p.evaluate(() => { stepFilm(1 / 30); return hh.stage.e.ctx.canvas.toDataURL('image/png') })).split(',')[1], 'base64'))
const spots = [{ save: 'glide-early', y: 95, v: 14 }, { save: 'carnage-crane', y: 640, v: 30 }, { save: 'glide-crane', y: 1700, v: 30 }, { save: 'glide-narrows', y: 2200, v: 26 }, { save: 'glide-glacier', y: 4300, v: 38 }, { save: 'village-last', y: 8500, v: 26 }]
let n = 0
for (const at of spots) { if (only && !only.includes(n)) { n++; continue } await there(f, { ...at, warm: 6 }); await shoot(n++) }
// And her face, close to: the far side of the stone, looking back at whoever sweeps it.
await there(f, { save: 'glide-early', y: 46, v: 15, warm: 50 })
await p.evaluate(() => { hh.stage.watch = (v, o) => { const u = hh.stage.una, dx = hh.sim.g.stones[0].x - o.x - u.x; return { ...v, eye: [u.x + dx * .9, u.y + 1.05, u.z - 1.5], at: [u.x, u.y + .95, u.z], up: [0, 1, 0], fov: .62, shift: undefined } } })
await shoot(n++)
console.log(tag, 'gl error', await p.evaluate(() => hh.stage.e.ctx.gl.getError())); await f.close()
