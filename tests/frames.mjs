// How long a frame takes, drawing included, at each quality in the busiest places.
//   node tests/frames.mjs [W H] [scale]
import { open } from '../studio/film.mjs'; import { readFileSync } from 'node:fs'
const [, , W = 1440, H = 900, scale = 2] = process.argv
for (const tier of ['high', 'medium', 'low']) {
  const f = await open({ width: +W, height: +H, scale: +scale }), p = f.page, row = []
  for (const save of ['glide-early', 'carnage-boom', 'village-narrows', 'glide-shore', 'village-last']) {
    await p.evaluate(([t, tier]) => { hh.options.quality = tier; hh.stage.e.setTier(tier); hh.saves.read(t); hh.sim.shop(); hh.sim.ready(); hh.stage.newWinter(); hh.stage.cut(); hh.ui.auto = 1; hh.input.idle = 99; hh.sim.g.pad.weight = .95; hh.sim.throw() }, [readFileSync(`studio/saves/${save}.txt`, 'utf8'), tier])
    row.push(save + ' ' + await p.evaluate(() => { const gl = hh.stage.e.ctx.gl, px = new Uint8Array(4), t = []; for (let i = 0; i < 260; i++) { const a = performance.now(); hh.tick(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 60) t.push(performance.now() - a) } t.sort((a, b) => a - b); return `${t[t.length >> 1].toFixed(1)}/${t[t.length * .99 | 0].toFixed(1)}` }))
  }
  console.log(`${tier} ${W}x${H}@${scale} median/99th ms: ` + row.join(', ')); await f.close()
}
