// The lamps of the last winter, for hands of every kind. Whoever steers at all,
// however badly, and whether or not they rub or shout, lights the whole road
// inside 25 minutes, with no more than six throws between one lamp and the next.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Sim, C } from '../docs/play/js/sim.js'
import { upgrades } from '../docs/play/js/layout.js'
import { wasm } from './lab.mjs'
import { campaign, players } from './campaign.mjs'

// How each pair of hands sweeps: strokes a second and their width in metres,
// whether they shout, seconds taken between throws, how much of the steering
// they do, and how many metres off the mark they wander.
const hands = {
  keen: { beat: 1.4, wide: .5, shout: 1, rest: 9 },
  quiet: { beat: 1.4, wide: .5, shout: 0, rest: 9 },
  gentle: { beat: .5, wide: .3, shout: 0, rest: 12 },
  resting: { beat: 0, wide: 0, shout: 0, rest: 12 },
  late: { beat: 1, wide: .4, shout: 0, rest: 12, steer: .35 },
  wander: { beat: 1, wide: .4, shout: 0, rest: 12, stray: 5 },
}
/** Light the road from where the village stands now. Answers minutes, throws, and throws between one lamp and the next. */
function road(sim, h, most = 40) {
  const g = sim.g; let T = 0, n = 0, last = 0; const each = []
  g.pad.auto = 0; sim.shop(); if (g.phase !== C.READY) sim.ready()
  while (g.road !== C.ROAD_LIT && T < most * 60) {
    let s = sim.shop(); if (g.camp !== s.lamp_camp) sim.ask('pick', 0, s.lamp_camp)
    g.pad.weight = .9; g.pad.aim = 0; sim.wasm.game_size_up(sim.pG, sim.pC); const was = s.lamps; sim.throw(); n++
    for (let t = 0; g.phase !== C.SETTLED && g.phase !== C.READY && t < 300; t += .05, T += .05) {
      const k = g.stones[0], i = [...Array(C.LAMPS).keys()].find(i => !(g.road >> i & 1) && sim.lamp(i)[1] > k.y), at = i === undefined ? null : sim.lamp(i)
      const near = at && at[1] < k.y + 30 + k.vy * 2.5, far = near ? Math.max(2, at[1] - k.y) : 6 + k.vy * .45, x = near ? at[0] : sim.lane(k.y + far, 1, 1)[0], time = Math.max(.35, far / Math.max(3, k.vy))
      const off = (x + Math.sin(T * .37 + n) * (h.stray ?? 0) - (k.x + k.vx * time * .75)) * (h.steer ?? 1); g.pad.down = 1; g.pad.rhythm = 0; g.pad.y = 2.1; g.pad.x = Math.max(-1.1, Math.min(1.1, off * .55)) + Math.sin(T * h.beat * Math.PI * 2) * h.wide
      if (g.breath >= 1 && h.shout) sim.shout(); sim.step(6, 1)
    }
    s = sim.shop(); T += h.rest
    if (s.lamps !== was) { each.push(n - last); last = n }
    for (;;) { const s = sim.shop(), u = upgrades.filter(u => s.shop[u.id].state === 3).sort((a, b) => s.shop[a.id].cost - s.shop[b.id].cost)[0]; if (!u || !sim.ask('buy', u.id)) break }
    sim.ready()
  }
  return { done: g.road === C.ROAD_LIT, minutes: +(T / 60).toFixed(1), throws: n, lamps: sim.shop().lamps, each }
}

for (const who in players) test(`${who} lights the road with any hands that steer`, async () => {
  for (const seed of [1926, 7]) {
    // From the throw that finds the last match won: until then the far ice is shut.
    let save; await campaign(who, { seed, watch(s) { if (!save && s.g.winter === 7 && s.g.answers === C.MATCHES) save = s.save() } })
    assert.ok(save, `${who} ${seed} gets to the last winter`)
    for (const h in hands) {
      const sim = await Sim.load(wasm); assert.equal(sim.load(save), 0); Object.assign(sim.g, { road: 0, camp: 0 })
      const r = road(sim, hands[h])
      assert.ok(r.done && r.minutes <= 25, `${who} ${seed}, ${h} hands: ${r.lamps} lamps in ${r.minutes} minutes`)
      assert.ok(Math.max(...r.each) <= 6, `${who} ${seed}, ${h} hands: ${r.each} throws for each lamp`)
    }
  }
})
