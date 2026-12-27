// A bench for one upgrade at a time: the same throws with it and without it.
import { readFileSync } from 'node:fs'
import { Sim, C } from '../docs/play/js/sim.js'
import { upgrades, stitches } from '../docs/play/js/layout.js'

export const wasm = readFileSync(new URL('../docs/play/game.wasm', import.meta.url))
export const id = Object.fromEntries(upgrades.map(u => [u.key, u.id]))
export const kid = Object.fromEntries(stitches.map(u => [u.key, u.id]))

/** A village part of the way through, with nothing on it that hides an effect. */
export function village(sim, { seed = 1926, far = 3000, winter = 2, creed = 0, ranks = {}, knits = {}, stone = 0, head = 0, camp = 0, rule = 0, form = 0, herring = 0, answers = [0, 1, 1, 2, 2, 3, 3, 4][winter] ?? 4 } = {}) {
  sim.start(seed)
  const g = sim.g
  Object.assign(g, { far, winter, creed, stone, head, camp, rule, form, herring, answers, gates: 1 })
  for (const k in knits) g.knits[kid[k]] = knits[k]
  for (const k in ranks) g.ranks[id[k]] = ranks[k]
  // Going home makes the rules read all of that afresh.
  // Out and in again, so the ice freezes for this village.
  g.far = Math.max(g.far, 1); const bad = sim.load(sim.save()); if (bad) throw new Error('bench village refused: ' + bad)
  sim.ask('home')
  return g
}

/** Throw n times with the pilot on the broom. Answers averages. */
export function throws(sim, n, { skill = .7, weight = .9, shout = false, each } = {}) {
  if (sim.turned !== undefined) sim.g.pad.turn = sim.turned
  const g = sim.g, sum = { far: 0, purse: 0, chain: 0, hits: 0, time: 0, launch: 0, wet: 0, top: 0, bells: 0 }
  g.pad.skill = skill; g.pad.auto = 1
  for (let i = 0; i < n; i++) {
    g.pad.weight = weight; g.pad.aim = Math.sin(i * 2.7) * .12
    const hits = g.hits; let t = 0, wet = 0
    sim.throw()
    while (g.phase !== C.SETTLED && t < 300) { sim.step(12, 1); t += .1; wet += g.stones[0].wet; if (shout && g.breath >= 1) sim.shout(); each?.(g, t, i); sum.top = Math.max(sum.top, g.stones[0].vy) }
    sum.far += g.last; sum.purse += g.last_purse; sum.chain += g.longest; sum.hits += g.hits - hits; sum.time += t; sum.launch += g.launch; sum.wet += wet / (t / .1)
    sim.ready()
  }
  for (const k in sum) if (k !== 'top') sum[k] /= n
  return sum
}
