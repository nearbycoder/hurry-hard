// Every upgrade, knitted piece, stone, broom, building and thank-you, one at a
// time: the same throws with it and without it.   node tests/bench.mjs [part of]
import { Sim, C } from '../docs/play/js/sim.js'
import { upgrades, stitches, stones, heads, works, favours } from '../docs/play/js/layout.js'
import { wasm, village, throws } from './lab.mjs'

const [part, of] = [+(process.argv[2] ?? 0), +(process.argv[3] ?? 1)]
const base = { LONG_SLIDE: 11, POLISH: 11, BRISTLES: 10, PRACTICE: 6, MARKET: 6, GRAN: 1, TWINS: 1, VICAR: 1, BAILIFF: 1 }
let o_form = 0
const sim = await Sim.load(wasm)
/** What some throws come to. The scene is late enough for everything to work. */
function scene(o = {}, camps = [0, 1, 2, 4, 0, 1, 2, 3], n = 6, bare = false) {
  const sum = { far: 0, purse: 0, chain: 0, hits: 0, time: 0 }
  for (const [i, camp] of camps.entries()) {
    const g = village(sim, { seed: 1926 + i * 31, far: 9400, winter: 6, answers: 4, camp, ...o, ranks: { ...base, ...o.ranks } })
    for (const [k, v] of Object.entries(o.set ?? {})) if (Array.isArray(v)) v.forEach((x, j) => { g[k][j] = x }); else g[k] = v
    sim.ask('home')
    const r = throws(sim, n, { shout: true, each: bare ? () => { sim.course.count = 0 } : undefined })
    for (const k in sum) sum[k] += r[k] / camps.length
  }
  return sum
}
const far = { ranks: { LONG_SLIDE: 16, POLISH: 14 } }
const out = [], jobs = []
/** On empty ice there is no luck, so a small change in how a stone runs shows. */
const both = (a, b) => { const q = pct(scene(a, [0, 1, 2, 4], 2, true), scene(b, [0, 1, 2, 4], 2, true)); return { ...pct(scene(a), scene(b)), bare: q.far, clean: q.purse } }
const pct = (a, b) => Object.fromEntries(Object.keys(a).map(k => [k, +((b[k] / (a[k] || 1) - 1) * 100).toFixed(1)]))
for (const u of upgrades) jobs.push(() => {
  const need = {}, chain = id => { const d = sim.deal(0, id), a = d[4]; if (a) { need[upgrades[a - 1].key] = 1; chain(a - 1) } }
  chain(u.id)
  const [, creed, , , , most, rival] = sim.deal(0, u.id), ranks = { ...need }
  if (u.key === 'DRILL_BOOK') o_form = 2; else o_form = 0
  if (rival) delete ranks[upgrades[rival - 1].key]
  delete ranks[u.key]
  // What it works with: the leaning upgrades need somebody to lean on.
  const o = { form: 0, creed, ranks: { ...ranks, ...(['SHOULDER', 'GOAT_SLEDGE'].includes(u.key) ? { SECOND_PUSH: 1 } : {}) }, set: u.key === 'HANDLE' ? {} : {} }
  if (most > 1) o.ranks[u.key] = base[u.key] ?? 0; else o.ranks[u.key] = 0
  if (u.key === 'HANDLE') sim.turned = 1
  const r = both(o, { ...o, form: o_form, ranks: { ...o.ranks, [u.key]: most > 1 ? (base[u.key] ?? 0) + 2 : 1 } })
  sim.turned = 0
  out.push({ kind: 'upgrade', key: u.key, creed, ...r })
})
for (const k of stitches) jobs.push(() => out.push({ kind: 'knit', key: k.key, ...both({}, { knits: { [k.key]: 1 } }) }))
for (const x of stones.slice(1)) jobs.push(() => { const creed = [6, 7, 8].includes(x.id) ? x.id - 5 : 0, set = { ranks: { ...(creed ? Object.fromEntries(upgrades.filter(u => sim.deal(0, u.id)[1] === creed).slice(0, 3).map(u => [u.key, 1])) : {}) }, creed, knits: { STONE_SHED: 1, SPLIT_GRAIN: 1, CHEESE_ROOM: 1, SAIL_LOFT: 1 } }; out.push({ kind: 'stone', key: x.key, ...both(set, { ...set, stone: x.id }) }) })
for (const x of heads.slice(1)) jobs.push(() => { const creed = [4, 5, 6].includes(x.id) ? x.id - 3 : 0, set = { ranks: { ...(creed ? Object.fromEntries(upgrades.filter(u => sim.deal(0, u.id)[1] === creed).slice(0, 3).map(u => [u.key, 1])) : {}) }, creed, knits: { TIDY_SHED: 1 } }; out.push({ kind: 'broom', key: x.key, ...both(set, { ...set, head: x.id }) }) })
for (const w of works) jobs.push(() => { const v = [0, 0, 0, 0, 0]; v[w.id >> 1] = 1 + (w.id & 1); out.push({ kind: 'work', key: w.key, ...both(far, { ...far, set: { works: v } }) }) })
for (const f of favours) jobs.push(() => out.push({ kind: 'thanks', key: f.key, ...both({}, { set: { thanks: 1 << f.id } }) }))
jobs.forEach((f, i) => { if (i % of === part) f() })
if (process.argv.includes('--json')) console.log(JSON.stringify(out))
else for (const r of out.sort((a, b) => Math.max(Math.abs(a.far), Math.abs(a.purse)) - Math.max(Math.abs(b.far), Math.abs(b.purse)))) console.log(`${r.kind.padEnd(8)} ${r.key.padEnd(16)} far ${String(r.far).padStart(6)}%  purse ${String(r.purse).padStart(6)}%  chain ${String(r.chain).padStart(6)}%  hits ${String(r.hits).padStart(6)}%  empty ice ${String(r.bare).padStart(6)}% ${String(r.clean).padStart(6)}%`)
