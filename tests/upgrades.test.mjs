// Everything in the shop can be bought, and everything bought does something.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { Sim, C } from '../docs/play/js/sim.js'
import { upgrades, stitches, stones, heads, works, favours } from '../docs/play/js/layout.js'
import { wasm, village, throws, id } from './lab.mjs'

const run = promisify(execFile), bench = fileURLToPath(new URL('bench.mjs', import.meta.url)), parts = 6
const running = Promise.all([...Array(parts).keys()].map(async i => JSON.parse((await run('node', [bench, i, parts, '--json'], { maxBuffer: 1 << 26 })).stdout)))
const sim = await Sim.load(wasm)
const buy = i => sim.ask('buy', i) === 1, knit = i => sim.ask('knit', i) === 1
const deal = i => { const [cost, creed, winter, , after, most, rival] = sim.deal(0, i); return { cost, creed, winter, after, most, rival } }

test('every upgrade can be bought, in order, from an empty village', () => {
  for (const u of upgrades) {
    const d = deal(u.id), g = village(sim, { far: 11000, winter: 7, creed: d.creed, herring: 1e15 })
    const chain = []; for (let i = u.id; ;) { chain.unshift(i); const a = deal(i).after; if (!a) break; i = a - 1 }
    for (const i of chain) assert.equal(buy(i), true, `${upgrades[i].key} on the way to ${u.key}`)
    const before = 1e15 - g.herring; assert.ok(before > 0)
    for (let r = 1; r < d.most; r++) assert.equal(buy(u.id), true, `${u.key} rank ${r + 1}`)
    assert.equal(g.ranks[u.id], d.most, u.key)
    assert.equal(buy(u.id), false, `${u.key} sold past its last rank`)
  }
})

test('an either/or can be swapped for nothing, and never held twice', () => {
  let pairs = 0
  for (const u of upgrades) {
    const d = deal(u.id); if (!d.rival) continue
    pairs++
    const other = d.rival - 1, need = {}; for (let a = d.after; a; a = deal(a - 1).after) need[upgrades[a - 1].key] = 1
    const g = village(sim, { far: 11000, winter: 7, creed: d.creed, herring: 1e15, ranks: need })
    assert.equal(buy(u.id), true, u.key); const purse = g.herring
    assert.equal(buy(other), true, `${u.key} for ${upgrades[other].key}`)
    assert.deepEqual([g.ranks[u.id], g.ranks[other], g.herring], [0, 1, purse], u.key)
  }
  assert.ok(pairs >= 14)
})

test('the whole gansey can be knitted', () => {
  const g = village(sim, { far: 11000, winter: 7 }); g.stitches = 10000
  for (let left = stitches.length, go = 0; left && go < 40; go++) for (const k of stitches) if (!g.knits[k.id] && knit(k.id)) left--
  assert.deepEqual(stitches.filter(k => !g.knits[k.id]).map(k => k.key), [])
})

// Things a throw on fresh ice cannot show.
const seen = {
  GOOD_EYE: g => g.stats.preview > 60, PAINTED_HOUSE: g => g.house_r > 0, LEAVE_IT: g => g.stats.old === 3, ECHO: g => g.stats.lively > 1.2,
  FIRM_WRIST: g => g.stats.steer > 1.5 && g.stats.settle > 2,
}
test('everything in the shop does something', async t => {
  const all = (await running).flat()
  assert.equal(all.length, upgrades.length + stitches.length + stones.length - 1 + heads.length - 1 + works.length + favours.length)
  const weak = []
  for (const r of all) {
    const best = Math.max(r.far, r.purse, r.chain, r.hits, r.bare, r.clean)
    if (seen[r.key]) { village(sim, { far: 9400, winter: 6, ranks: { [r.key]: 1 } }); throws(sim, 1); assert.ok(seen[r.key](sim.g), r.key); continue }
    // Empty ice has no luck in it, so a little is proof there. Elsewhere it takes more.
    if (Math.max(r.bare, r.clean) < 1.5 && Math.max(r.far, r.purse, r.chain, r.hits) < 4) weak.push(`${r.kind} ${r.key} ${JSON.stringify(r)}`)
    t.diagnostic(`${r.kind} ${r.key}: at best ${best}%`)
  }
  assert.deepEqual(weak, [])
})
