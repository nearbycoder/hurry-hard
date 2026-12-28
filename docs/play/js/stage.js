import { C } from './sim.js'
import { Person } from './gfx/folk.js'
import { clamp, damp, lerp, project, smooth, stream } from './gfx/math.js'

// Turns simulation state into things to draw: the bridge between the rules in
// Blood and the picture. Nothing here can change the outcome of a throw.
const NAMES = { [C.HUT]: 'hut', [C.SEAL]: 'seal', [C.MOUND]: 'mound', [C.BARREL]: 'barrel', [C.SNOWMAN]: 'snowman', [C.RAMP]: 'ramp' }
const STONE = ['stone', 'stone', 'kettle', 'stone', 'cheese', 'stone', 'ailsa', 'anvil', 'drum']
// Village works: what stands on each bank, and how far back.
const WORK = [null, null, 'capstan', 'smokehouse', 'sluice', 'fort', 'mill', 'fold', 'table', 'light']
const CREW = ['gran', 'pip', 'dot', 'vicar', 'goat', 'anders', 'post', 'olaf']
const SIZE = [1.3, 1.25, 1.25, 1.3, 1.35, 1.3, 1.3, 1.3]
const CROWD = ['wife', 'lad', 'elder', 'gran', 'pip', 'dot', 'olaf', 'post']
const DRIFT = [.9, .95, 1]

export class Stage {
  constructor(engine, sim) {
    this.e = engine; this.sim = sim
    this.lanes = new Map()
    engine.setLand(y => this.lane(y))
    const cast = (m, k) => { const p = new Person(engine.rigs[m], m); p.scale = k; return p }
    this.una = cast('una', 1.3)
    this.crew = CREW.map((m, i) => cast(m, SIZE[i]))
    // Sixteen solved poses are enough for a hundred people.
    this.poses = CROWD.flatMap(m => [cast(m, 1.25), cast(m, 1.25)])
    this.poses.forEach((p, i) => { p.phase = i * .37 % 1; p.seed = i * .61 % 1 })
    this.host = [cast('morven', 1.3), cast('tam', 1.3)]
    const r = stream(77); this.seats = Array.from({ length: 110 }, () => [r(), r(), r(), r()])
    this.cam = { shake: 0, back: 4.4, up: 2, mode: '' }
    this.side = -1
    this.soft = [-.6, 2.2]
    this.time = 0
    this.shake = 1            // set to 0 for reduced motion
    this.flash = 1
    this.bits = []
    this.aimLine = null
    this.open = 0             // how open the shop is; slides the view aside
    this.cheer = 0
    this.thaw = 0
  }

  /** Lane geometry, cached per half metre and interpolated. */
  lane(y) {
    const k = Math.floor(y * 2), f = y * 2 - k
    const a = this.sample(k), b = this.sample(k + 1)
    return { x: lerp(a[0], b[0], f), dx: lerp(a[1], b[1], f), w: lerp(a[2], b[2], f), h: lerp(a[3], b[3], f), dh: (b[3] - a[3]) * 2 }
  }
  sample(k) {
    const page = Math.floor(k / 256)
    let p = this.lanes.get(page)
    if (!p) { p = this.sim.lane(page * 128, .5, 256).slice(); this.lanes.set(page, p); if (this.lanes.size > 90) this.lanes.delete(this.lanes.keys().next().value) }
    const i = (k - page * 256) * 4
    return [p[i], p[i + 1], p[i + 2], p[i + 3]]
  }
  newWinter() { this.lanes.clear(); this.lamps = null; this.e.setLand(y => this.lane(y)); this.warm = false }
  /** Jump rather than glide on the next frame: a new throw from another hack. */
  cut() { this.snap = true; this.warm = false }

  draw(dt) {
    const { e, sim } = this, { g } = sim, s = g.stones[0]
    this.time += dt
    for (const k in this.rung ?? {}) this.rung[k] += dt
    const y = s.y, l = this.lane(y), o = e.origin
    // Step the origin so floats stay small, in jumps the shaders cannot see.
    if (Math.abs(y - o.y) > 48 || Math.abs(l.h - o.h) > 24 || Math.abs(l.x - o.x) > 24) { o.y = Math.round(y / 32) * 32; o.x = Math.round(l.x / 8) * 8; o.h = Math.round(l.h / 8) * 8 }
    e.begin()
    const v = Math.hypot(s.vx, s.vy), sh = l.h + s.z
    this.v = v
    for (let i = 0; i < C.STONES; i++) {
      const q = g.stones[i]
      if (!q.mode || q.y < y - 40 || q.y > y + 260) continue
      const ql = i ? this.lane(q.y) : l, h = ql.h + q.z, chip = q.kind === C.CHIP
      const tilt = Math.atan(ql.dh)
      if (chip) { e.put('stone', q.x, h, q.y, -q.angle, .62, [0, 0, .3, .3], tilt); continue }
      e.put(q.kind === C.BLUE ? 'bluestone' : i < 2 ? STONE[q.kind] ?? 'stone' : g.matched ? 'stone' : 'oldstone', q.x, h, q.y, -q.angle, 1, [0, 0, i < 2 || g.matched ? .12 : .8, .3], tilt)
      if (i < 2 && q.kind === C.STONE_SAIL) {
        const f = .75 + .3 * g.wind
        e.put('mast', q.x, h + .52, q.y, -Math.atan2(q.vx, Math.max(4, q.vy)), 1.15, [0, 0, .1, .4], -.05 * f, Math.sin(this.time * 3) * .05 * f)
      }
    }
    if (g.old_state) this.oldStone(dt, g.old)
    this.things(y, dt)
    this.dressing(y, dt)
    this.works(y, dt)
    if (this.restAt) this.restMark(dt)
    this.rubble(dt)
    this.people(dt, s, v, l)
    this.camera(dt, s, v, l)
    e.speed = v
    e.house = [g.house_x, g.house_y, Math.max(1, g.house_r), g.house_r > 0 ? 1 : 0]
    e.open = g.finale || g.trial || g.matched ? 1e9 : this.sim.edge() + 3
    // Spring: the open water comes up the fjord to meet you.
    if (this.thaw > 0) { e.open = Math.min(e.open, y + 150 - 165 * smooth(this.thaw, 0, 3.4)); this.cam.shake = Math.max(this.cam.shake, .5 * this.shake) }
    e.film(sim.ice.texels, sim.ice.low, sim.ice.high)
    e.terrain.update(y, e.tier.ahead, this.warm ? 1 : 40); this.warm = true
    e.motes.vel = [s.vx, 0, s.vy]; e.motes.update(dt, l.h)
    if (this.aimLine) this.dots()
    if (this.watch) this.view = this.watch(this.view, o)
    e.grade.blur = this.shake * smooth(v, 30, 80) * .05
    e.render(this.view, y, [s.x - o.x, sh - o.h, -(s.y - o.y), s.radius], dt)
    this.snap = false
  }

  /** A string of lights where the stone would run untouched. */
  dots() {
    const { e } = this, a = this.aimLine
    for (let i = 1; i < a.length / 2; i++) {
      const k = 1 - i / (a.length / 2), pulse = .6 + .4 * Math.sin(this.time * 5 - i * .55)
      e.motes.add(a[i * 2], this.lane(a[i * 2 + 1]).h + .08, a[i * 2 + 1], 0, 0, 0, { life: .02, size: .10 + .05 * k, col: this.aimHot ? [1, .75, .3] : [.4, 1, .85], a: .55 * (.35 + k) * pulse, kind: 3, fall: 0 })
    }
  }

  oldStone(dt, q) {
    const { e } = this, l = this.lane(q.y), h = l.h
    e.put('ghost', q.x, h, q.y, -q.angle, 1.04, [0, .7, .1, .5], Math.atan(l.dh))
    const m = e.motes
    for (let i = 0; i < 46 * dt * m.rate * (q.mode === C.MOVING ? 1 : .3); i++) {
      const a = Math.random() * 6.28, r = .55 + Math.random() * .25
      m.add(q.x + Math.cos(a) * r, h + .1 + Math.random() * .5, q.y + Math.sin(a) * r, Math.cos(a) * .3, .5 + Math.random() * .7, q.vy * .75, { life: 1 + Math.random(), size: .03 + Math.random() * .03, col: [.35, .9, 1], a: .5, kind: 3, fall: -.03 })
    }
  }

  things(y, dt) {
    const { e, sim } = this, c = sim.course, n = c.count
    let lo = 0, hi = n, cracks = 0
    while (lo < hi) { const m = lo + hi >> 1; if (c.things[m].y < y - 30) lo = m + 1; else hi = m }
    e.cracks.fill(0)
    for (let i = lo; i < n; i++) {
      const t = c.things[i], ty = t.y
      if (ty > y + 330) break
      const { kind, x, state } = t
      if (kind === C.CRACK) { if (cracks < 6) e.cracks.set([x, ty, t.r, t.face], 4 * cracks++); continue }
      if (kind >= C.PATCH_BLACK || state === 9) continue
      const l = this.lane(ty), h = l.h, face = -Math.atan(l.dx), seed = (i * .618) % 1, tt = t.t
      if (kind === C.BELL) {
        const sw = state ? Math.sin(tt * 8.5) * Math.exp(-tt * .9) * 1.05 : Math.sin(this.time * .9 + seed * 9) * .03
        // The frame would fill the lens as the camera passes under it.
        if (ty < y - 2.6 && ty > y - 9) continue
        const q0 = this.sim.g.stones[0], miss = Math.abs(Math.abs(q0.x - x) - 2.17)
        if (this.v > 2 && Math.abs(ty - y) < .6 && miss < .75 && q0.z < 1 && this.jolt?.i !== i) { this.jolt = { i, t: 0 }; this.burst(C.SEAL, q0.x, ty + .6, .5); this.knocked?.(q0.x) }
        const jar = this.jolt?.i === i ? Math.sin((this.jolt.t += dt) * 38) * Math.exp(-this.jolt.t * 5) * .07 : 0
        e.put('bellframe', x, h, ty, face, 1.6, [0, 0, .9, seed], 0, jar); e.put('bell', x, h + 3.58, ty, face, 1.7, [0, 0, .15, seed], sw)
      } else if (kind === C.LANTERN) {
        const lit = state === 1 || state === 2, gold = t.which === C.GOLD
        e.put('lantern', x, h + (lit ? -.3 : .12), ty, seed * 6, gold ? 1.3 : 1.05, [0, lit ? 1.5 : gold ? 2 : .5, .7, seed]); if (!lit) e.put('iceblock', x, h, ty, seed * 6, gold ? 1.22 : 1, [0, gold ? 1.6 : .5, 1, seed])
      } else if (kind === C.SNOWMAN && state === 1) {
        const f = Math.min(1, tt * 2.4), d = Math.min(tt, .7) * 5
        e.put('snowman', x + Math.sin(t.face) * d, h + Math.sin(f * 3.14) * .5, ty + Math.cos(t.face) * d, Math.PI - t.face, 1, [0, 0, 0, seed], -f * 1.5)
      } else if (kind === C.BARREL && state === 1) continue
      else if (kind === C.HUT) {
        const rock = Math.exp(-tt * 3) * Math.sin(tt * 26) * .06
        e.put('hut', x, h, ty, face + (seed - .5) * .9, 1, [0, 1, 1, seed], rock, rock * .7)
        if (state && tt < 4) e.put('angler', x + .2, h + 2.0 + Math.sin(Math.min(1, tt * 3) * 1.57) * smooth(tt, 4, 3.4), ty, face + Math.PI + Math.sin(tt * 14) * .12, 1.1)
      } else if (NAMES[kind]) {
        const sq = kind === C.SEAL ? 1 + Math.sin(tt * 16) * Math.exp(-tt * 4) * .22 : 1
        e.put(NAMES[kind], x, h, ty, kind === C.SEAL ? Math.PI + t.face : kind === C.SNOWMAN ? Math.PI + (seed - .5) : seed * 6 * (kind === C.MOUND), 1, [0, 0, .8, seed], 0, 0, sq)
      }
    }
  }

  /** Harbours, hacks and gates: places the rules only know as a number. */
  dressing(y, dt) {
    const { e, sim } = this, { g } = sim, near = (a, b = 330) => a > y - 70 && a < y + b
    const at = (name, u, yy, yaw = 0, k = 1, own = [0, 1, 1, .4], lift = 0) => { const l = this.lane(yy), x = l.x + (Math.abs(u) > 3 ? Math.sign(u) * (l.w + Math.abs(u) - 3) : u * l.w); e.put(name, x, l.h + lift, yy, yaw, k, own) }
    // Nether Skerry, and Over Skerry at the far end, each facing the ice.
    for (const [base, way] of [[-22, 1], [C.OVER_SKERRY - 60, -1]]) if (near(base, 900)) {
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) at('house', s * (9 + (i % 3) * 7 + (s > 0 ? 2 : 0)), Math.max(.5, base + way * (i * 14 - 6)) + (base < 0 ? -34 : 0), s * (1.2 + (i * .7 % .5)), .92 + (i * .37 % .2), [0, 1, 1, (i * .37 + (s > 0) * .5) % 1])
      at('kirk', 34, base + way * 46, -.7, 1, [0, 1, 1, .2])
      for (let i = 0; i < 4; i++) at('boat', (i % 2 ? 1 : -1) * (4.6 + i * .7), base + way * (12 + i * 15), i * 1.3 + .4, 1, [0, 0, 1, i * .3])
    }
    // Hacks: a lantern either side and a sled of kit.
    for (const c of [0, 1000, 2000, 3520, 5540, 7560, 9300]) if (near(c)) { at('lantern', -.32, c + .6, 1, 1.15, [0, 1.6, .5, .3], -.33); at('lantern', .32, c + .6, 2, 1.15, [0, 1.6, .5, .7], -.33); at('sled', -.5, c + 1.2, .7, 1.2); at('mic', .5, c + 1.4, 3, 1.3) }
    // The Herring Boom: logs and barrels chained from bank to bank.
    if (near(C.NARROWS) && !g.gates) {
      const l = this.lane(C.NARROWS)
      for (let i = -3; i <= 3; i++) { e.put('log', l.x + i * l.w * .3, l.h + .32, C.NARROWS + .5 + (i & 1) * .3, .06 * i, .9, [0, 0, .7, i * .13 + .5]); e.put('barrel', l.x + (i + .5) * l.w * .3, l.h, C.NARROWS + 1.2, i, 1.2, [0, 0, .7, .2]) }
    }
    if (near(C.NARROWS, 600)) for (const s of [-1, 1]) at('tower', s * 4.6, C.NARROWS + 1, 0, 1)
    // Pines along the banks, thickest where the walls close in, and marker poles.
    for (let i = Math.floor((y - 60) / 11); i < (y + (e.tier.ahead > 2000 ? 420 : 260)) / 11; i++) {
      const yy = i * 11, h = n => Math.abs(Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1
      if (yy < 90 || yy > C.OVER_SKERRY - 160 || yy > 3380 && yy < 7700) continue
      if (i % 6 === 0) for (const s of [-1, 1]) at('pole', s * 4.3, yy, h(9) * .6 - .3, 1, [0, 0, 1, h(3)], -.1)
      for (const s of [-1, 1]) if (h(s + 2) < (yy > 1050 && yy < 3380 ? .8 : .32)) at('pine', s * (13 + h(s + 4) ** 1.6 * 22), yy + h(s + 6) * 9, h(1) * 6, .8 + h(s + 8) * 1.1, [0, 0, 1, h(5)], -.3)
    }
    // Mist hangs where the frozen fall comes down.
    if (near(3490, 1500)) {
      const m = e.motes, l = this.lane(3488)
      this.fogged = (this.fogged ?? 0) + dt * 7 * Math.max(.5, m.rate) + (this.snap ? 44 * m.rate : 0)
      for (; this.fogged > 1; this.fogged--) { const u = Math.random() - .5; m.add(l.x + u * 170, l.h + 1 + Math.random() ** 2 * 26 * (1 - Math.abs(u)), 3484 + Math.random() * 9, (Math.random() - .5) * 1.4, .5 + Math.random() * .5, -.6, { life: 5 + Math.random() * 4, size: 6 + Math.random() * 9, grow: .4, kind: 1, a: .10, drag: 0, fall: 0 }) }
    }
    // The Herring Crane.
    if (near(C.GLACIER - 10, 600)) {
      const yy = C.GLACIER - 8, l = this.lane(yy), lift = g.lift >= 0 ? clamp(g.lift / C.LIFT_TIME) : 0
      at('tower', -4.4, yy, 0, 1.5); at('tower', 4.4, yy, 0, 1.5)
      e.put('jib', l.x - l.w - 1.4, l.h + 14, yy, -1.57 + lift * .9, 1.7, [0, 0, .7, .3], lift * .7); e.put('jib', l.x + l.w + 1.4, l.h + 14, yy, 1.57 - lift * .9, 1.7, [0, 0, .7, .6], lift * .7)
    }
    // Where the ice gives out: a rope of lanterns and somebody's boat.
    const edge = this.sim.edge()
    if (!g.finale && !g.trial && !g.matched && edge < C.OVER_SKERRY - 10 && near(edge)) {
      for (let i = -3; i <= 3; i++) at('lantern', i * .3, edge + 1.6, i, .95, [0, 1.3, .6, (i + 3) / 7], -.27)
      at('boat', .35, edge + 9, 1.1, 1, [0, 0, .8, .2], -.25); at('boat', -.5, edge + 15, -.6, 1, [0, 0, .8, .7], -.25)
    }
  }

  /** What the village has built, dragged along to whichever hack is in use. */
  works(y, dt) {
    const { e, sim } = this, { g } = sim, m = e.motes
    this.turning = (this.turning ?? 0) + dt * (g.gust > 0 ? 3.4 : .55 + g.wind * .5)
    const row = (yy, f) => { const l = this.lane(yy); f(l, -Math.atan(l.dx)) }
    // The letter box, when there is a letter.
    if (g.favour && [C.FAV_POST, C.FAV_LETTERS].includes(g.favour - 1) && g.house_r && !g.matched) row(g.house_y, l => { for (const s of [-1, 1]) e.put('bunting', l.x + s * (l.w + .4), l.h, g.house_y, s > 0 ? Math.PI : 0, 1, [0, 0, .8, .3]) })
    // A match: flags either side of the house, so there is something to aim at.
    if (g.matched) { row(g.house_y + 5, l => { for (const s of [-1, 1]) { e.put('bunting', l.x + s * (l.w - .5), l.h, g.house_y + 7, s > 0 ? Math.PI : 0, 1, [0, 0, .8, .3]); for (const q of [-6, 6]) e.put('lantern', l.x + s * 7.4, l.h - 0.32, g.house_y + q, s, 1.1, [0, 1.6, .5, .4]) } }); return }
    // The road over: dark until it is lit, and lit for the last throw of all.
    if (!g.trial && (sim.s.road || g.finale || g.ended)) for (let i = 0; i < C.LAMPS; i++) {
      const [x, yy] = (this.lamps ??= Array.from({ length: C.LAMPS }, (_, k) => sim.lamp(k)))[i]
      if (yy < y - 30 || yy > y + 520) continue
      const lit = g.finale || g.ended || g.road >> i & 1, l = this.lane(yy)
      e.put('lantern', x, l.h - .27, yy, 0, 3.1, [0, lit ? 2.6 : 0, .5, .4])
      e.put('capstan', x, l.h - .55, yy, 0, .8, [0, 0, .8, .3])
      if (lit) { if (Math.random() < dt * 12) m.add(x + Math.random() - .5, l.h + 3.4, yy, (Math.random() - .5) * .8, .8 + Math.random(), 0, { life: 2.4, size: .06, kind: 2, a: 1, fall: -.02, col: [1, .7, .3] }) }
      else if (sim.s.road) for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283 + this.turning * .4; m.add(x + Math.cos(a) * 3, l.h + .1, yy + Math.sin(a) * 3, 0, 0, 0, { life: .05, size: .16, kind: 2, a: .9, col: [1, .78, .35] }) }
    }
    if (g.trial || g.finale) return
    for (let i = 0; i < C.WORKS; i++) {
      const w = g.works[i]; if (!w) continue
      const kind = i * 2 + w - 1, yy = g.start + [150, 380, 700, 1100, 1600][i] + this.shunt(g.start + [150, 380, 700, 1100, 1600][i])
      if (yy < y - 30 || yy > y + 420) continue
      row(yy, (l, face) => {
        const own = [0, 1, .7, i * .19 + .1]
        if (kind === C.WORK_SLIP) { for (let k = -2; k <= 2; k++) e.put('ramp', l.x + k * 3.5, l.h, yy - 1.2, face, 1.12, own); return }
        for (const s of [-1, 1]) if (yy > y - 5 || kind !== C.WORK_ARCH) e.put('bunting', l.x + s * (l.w - .1), l.h, yy, face + (s > 0 ? Math.PI : 0), 1, own)
        if (kind === C.WORK_ARCH) { for (let k = -2; k <= 2; k++) { const t = this.rung?.[i] ?? 9; e.put('bell', l.x + k * 4.2, l.h + 5.0 - Math.abs(k) * -.35, yy, face, 1.5, own, Math.sin(t * 8 + k) * Math.exp(-t * .8) * .9) } return }
        for (const s of [-1, 1]) {
          if (s > 0 && [C.WORK_MILL, C.WORK_LIGHT].includes(kind)) continue
          const off = { [C.WORK_MILL]: 4.5, [C.WORK_LIGHT]: 5, [C.WORK_SMOKE]: 2.6, [C.WORK_FOLD]: 3, [C.WORK_FORT]: 1.4, [C.WORK_TABLE]: 1.6 }[kind] ?? 1.8
          const x = l.x + s * (l.w + off), turn = face + (s > 0 ? Math.PI : 0)
          e.put(WORK[kind], x, l.h, yy + 2.5, turn, 1, own)
          if (kind === C.WORK_MILL) e.put('sails', x + 2.1, l.h + 7.9, yy + 2.5, turn, 1, own, -this.turning)
          if (kind === C.WORK_SMOKE && Math.random() < dt * 9 * m.rate) m.add(x, l.h + 6.2, yy + 2.5, .5, 1.6, .3, { life: 4, size: .5, grow: .55, kind: 1, a: .16, fall: -.02, drag: .2, col: [.7, .68, .66] })
          if (kind === C.WORK_FORT && g.stones[0].y > yy && g.stones[0].y < yy + 170 && Math.random() < dt * 22) m.add(x, l.h + 2.4, yy + 2.5, -s * (3 + Math.random() * 5), 4 + Math.random() * 3, 24 + Math.random() * 26, { life: 1.6, size: .11, kind: 2, a: 1, fall: .8 })
          if (kind === C.WORK_LIGHT) m.add(x, l.h + 10.5, yy + 2.5, 0, 0, 0, { life: .02, size: 3.2 + Math.sin(this.time * 2), col: [1, .75, .35], a: .16, kind: 3, fall: 0 })
        }
      })
    }
  }
  /** Works keep clear of the gates between one act and the next, as the rules do. */
  shunt(y) { let d = 0; while ([C.NARROWS, C.GLACIER, C.SHORE].some(q => y + d > q - 30 && y + d < q + 45)) d += 20; return d }

  /** Where the stone would stop if you lifted the broom now: a ring of lights. */
  restMark(dt) {
    const { e, sim } = this, { g } = sim, [x, y] = this.restAt
    if (Math.abs(y - g.stones[0].y) > 330) return
    this.rx = damp(this.rx ?? x, x, 7, dt); this.ry = damp(this.ry ?? y, y, 7, dt)
    const l = this.lane(this.ry), good = Math.hypot(this.rx - g.house_x, this.ry - g.house_y) < g.house_r, px = clamp(this.rx, l.x - l.w, l.x + l.w), far = clamp((this.ry - g.stones[0].y) / 60, 1, 3)
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + this.time * .9; e.motes.add(px + Math.sin(a) * .85 * far ** .5, l.h + .07, this.ry + Math.cos(a) * .85 * far ** .5, 0, 0, 0, { life: .02, size: .14 * far, col: good ? [.4, 1, .6] : [1, .75, .3], a: .85, kind: 3, fall: 0 }) }
    e.motes.add(px, l.h + .07, this.ry, 0, 0, 0, { life: .02, size: .24 * far, col: good ? [.4, 1, .6] : [1, .75, .3], a: .9, kind: 3, fall: 0 })
  }

  people(dt, s, v, l) {
    const { e, sim } = this, { g } = sim, o = e.origin, b = g.broom, u = this.una, phase = g.phase, m = e.motes
    // Una keeps to one side of the stone and only crosses when the sweeping does.
    this.soft[0] = damp(this.soft[0], b.x, 3.2, dt); this.soft[1] = damp(this.soft[1], b.y, 3.5, dt)
    if (this.soft[0] > .75) this.side = -1; else if (this.soft[0] < -.75) this.side = 1
    this.off = damp(this.off ?? this.side, this.side, 3.4, dt)
    const run = phase === C.SLIDING, end = phase === C.MEASURE || phase === C.ENDED
    this.cheer = Math.max(0, this.cheer - dt)
    u.speed = damp(u.speed, run ? v : 0, 8, dt)
    const lifting = g.lift >= 0
    if (phase === C.READY || phase === C.DELIVERY) {
      u.set('deliver'); u.x = s.x - .52 - o.x; u.z = -(s.y - .62 - o.y); u.yaw = this.snap ? 0 : damp(u.yaw, 0, 9, dt)
      u.y = l.h - o.h; u.stone = u.local([s.x - o.x, l.h + .86 - o.h, -(s.y - .02 - o.y)]); u.lookAt = [0, .6, -8]; u.effort = 0
      this.stopAt = null
    } else if (run && !lifting) {
      // Beside the stone and a little ahead, never over it.
      const px = s.x + this.soft[0] * .8 + this.off * 1.62, wy = s.y + Math.max(.55, this.soft[1] - .9), wx = damp(this.stopAt?.[2] ?? px, this.clear(px, wy, v, this.off), 12, dt)
      u.set(v > .3 ? 'run' : 'stand')
      u.x = wx - o.x; u.z = -(wy - o.y); u.y = l.h - o.h
      u.yaw = damp(u.yaw, this.off * .70 - Math.atan(l.dx) * .5, 7, dt)
      u.tip = u.local([s.x + b.x - o.x, l.h - o.h + (1 - b.down) * .22, -(s.y + b.y - o.y)])
      u.effort = b.stroke * b.down
      u.lookAt = u.local([s.x - o.x, l.h - o.h + .4, -(s.y + (Math.sin(this.time * .7) > .2 ? .2 : 12) - o.y)])
      this.stopAt = [wx, wy, wx]; u.glee = damp(u.glee ?? .3, g.chain >= 4 ? 1 : g.chain > 1 ? .65 : .3, 3, dt)
    } else {
      // Afterwards: straighten up, turn round, have feelings about it.
      const p = this.stopAt ??= [s.x + 1.3, s.y + 1.2], k = end ? [s.x - 1.5, s.y + .4] : p
      u.set(this.cheer > 0 ? 'cheer' : this.sad > 0 ? 'droop' : 'stand'); this.sad = Math.max(0, (this.sad ?? 0) - dt)
      u.x = k[0] - o.x; u.z = -(k[1] - o.y); u.y = this.lane(k[1]).h - o.h
      u.yaw = damp(u.yaw, Math.atan2(u.x - (s.x - o.x), u.z + (s.y - o.y)) + (end ? 0 : 0), 5, dt)
      u.lookAt = this.cheer > 0 ? null : u.local([s.x - o.x, l.h - o.h + .3, -(s.y - o.y)]); u.effort = 0
    }
    u.update(dt, this.time)
    e.person(u)
    if (run && b.down > .5 && !lifting) this.spray(dt, s.x + b.x, l.h, s.y + b.y, b.vx, s.vy, b.stroke, .8 + .5 * b.groove)
    if (run && b.groove > .85 && g.stats.groove > 0) for (let i = 0; i < 30 * dt * m.rate; i++) m.add(s.x + b.x + (Math.random() - .5) * .6, l.h + .1, s.y + b.y, (Math.random() - .5) * .4, 1.2 + Math.random(), s.vy * .8, { life: .7, size: .12, grow: .7, kind: 1, a: .12, fall: -.05 })
    if (run && s.z <= 0 && v > 2) for (let i = 0; i < v * dt * 9 * m.rate; i++) { const a = Math.random() * 6.28; m.add(s.x + Math.cos(a) * .5, l.h + .03, s.y + Math.sin(a) * .5, Math.cos(a) * 1.1, Math.random() * .9, s.vy * .55 + Math.sin(a), { life: .5 + Math.random() * .5, size: .004 + Math.random() * .007, kind: 2, a: .7 }) }
    // Breath, in time with the work.
    this.puff = (this.puff ?? 0) - dt
    if (this.puff < 0) { this.puff = run ? .42 : 1.5; const q = u.world(u.mouth); for (let i = 0; i < 5; i++) m.add(q[0] + o.x, q[1] + o.h, -q[2] + o.y, (Math.random() - .5) * .25, .12 + Math.random() * .2, (run ? s.vy * .8 : 0) + .5, { life: .9 + Math.random() * .5, size: .04, grow: .30, kind: 1, a: .11, drag: 1.6, fall: -.01 }) }
    this.crewmates(dt, s, v, run && !lifting)
    this.crowd(dt, s, v, run && !lifting, end)
  }

  /** A place to run that is not through a gate post: sidestep early, on the side you are already. */
  clear(x, y, v, side) {
    const c = this.sim.course, n = c.count
    let lo = 0, hi = n
    while (lo < hi) { const m = lo + hi >> 1; if (c.things[m].y < y - 1.2) lo = m + 1; else hi = m }
    for (let i = lo; i < n; i++) {
      const t = c.things[i]
      if (t.y > y + 1.5 + v * .3) break
      if (t.kind !== C.BELL) continue
      for (const w of [-2.17, 2.17]) { const d = x - t.x - w; if (Math.abs(d) < .8) return t.x + w + (d * side > -.3 * Math.abs(side) ? Math.sign(side) : -Math.sign(side)) * .8 }
    }
    return x
  }

  crewmates(dt, s, v, run) {
    const { e, sim } = this, { g } = sim, o = e.origin, calling = g.calling > 0
    let rank = 0
    for (let i = 0; i < this.crew.length; i++) {
      const q = g.crew[i], p = this.crew[i]
      if (!q.here) { p.was = false; continue }
      const ready = g.phase === C.READY || g.phase === C.DELIVERY
      let wx, wy
      if (ready) { wx = this.lane(s.y + 3 + i).x + (i % 2 ? 1 : -1) * (2.6 + (i >> 1) * .8); wy = s.y + 3.2 + i * .7 } else {
        // They stand beside where they sweep, broom reaching in to the mark.
        // Two files, one either side of the wet road, each a step wider than the
        // last, so nobody hides anybody and the stone always has a clear view.
        const n = rank++, side = n % 2 ? 1 : -1, k = (n >> 1) + 1
        p.side = damp(p.side ?? side, side, 5, dt)
        if (q.errand) { wx = s.x + q.x + side * .6; wy = s.y + q.y - .3 } else { wx = this.clear(s.x + side * (1.25 + .72 * k) + q.x * .25, s.y + q.y, v, side); wy = s.y + Math.max(2.6 + k * 1.1, q.y - .4) }
      }
      if (!p.was || this.snap) { p.px = wx; p.py = wy; p.was = true }
      const kx = run ? 14 : 3
      p.px = run ? damp(p.px + s.vx * dt, wx, kx, dt) : damp(p.px, wx, kx, dt); p.py = run ? damp(p.py + s.vy * dt, wy, kx, dt) : damp(p.py, wy, kx, dt)
      if (g.phase === C.SETTLED) { p.px = p.hx ?? p.px; p.py = p.hy ?? p.py }
      p.hx = p.px; p.hy = p.py
      const l = this.lane(p.py)
      p.x = p.px - o.x; p.z = -(p.py - o.y); p.y = l.h - o.h
      p.speed = damp(p.speed, run ? v : ready && Math.hypot(wx - p.px, wy - p.py) > .4 ? 3 : 0, 6, dt)
      p.set(run && v > .3 ? 'run' : ready && p.speed > 1 ? 'run' : this.cheer > 0 ? 'cheer' : 'stand')
      // Reach in towards the mark, as far as arms go.
      const tx = p.px + clamp(s.x + q.x - p.px, -1.25, 1.25), ty = clamp(s.y + q.y, p.py + .35, p.py + 1.1)
      p.tip = p.local([tx - o.x, p.y, -(ty - o.y)]); p.glee = .4
      p.effort = run ? clamp(q.work, 0, 1) : 0
      p.yaw = damp(p.yaw, run ? (p.side ?? 1) * .6 - Math.atan(l.dx) * .5 : Math.atan2(p.x - (s.x - o.x), p.z + (s.y - o.y)), 6, dt)
      if (calling && p.shout <= 0) p.shout = .8 + Math.random()
      p.lookAt = p.local([s.x - o.x, p.y + .4, -(s.y - o.y)])
      if (i === C.FOLK_BAILIFF) {
        // In for the butt, and away again as if nothing had happened.
        const k = Math.max(0, 1 - q.t * 1.6); if (k > 0 && run) { p.x = lerp(p.x, s.x - o.x + .2, k); p.z = lerp(p.z, -(s.y - .95 - o.y), k); p.yaw *= 1 - k; if (q.t < .1) p.butt = 1 }
      }
      if (i === C.FOLK_VICAR && q.t < 1.2 && run) { const k = Math.sin(Math.min(1, q.t / 1.2) * 3.14); p.x = lerp(p.x, s.x - o.x - .2, k); p.z = lerp(p.z, -(s.y - 1 - o.y), k) }
      p.update(dt, this.time)
      e.person(p, Math.abs(p.py - s.y) > 16 ? ':far' : '')
      if (run && q.work > .3) this.spray(dt, tx, l.h, ty, Math.sin(this.time * 9 + i) * 3, s.vy, .5, .22)
    }
  }

  /** The rest of the village, down both flanks so the road stays clear. */
  crowd(dt, s, v, run, end) {
    const { e, sim } = this, { g } = sim, o = e.origin, here = [...g.crew].filter(q => q.here).length
    let n = Math.min(100, Math.round(g.stats.crowd - 1 - here))
    if (g.finale || end) n = 100
    n = Math.round(n * (n > 20 ? e.tier.crowdDetail * .4 + .6 : 1))
    if (n <= 0) return
    const rows = []
    for (const p of this.poses) {
      p.speed = damp(p.speed, run ? v : 0, 5, dt)
      p.set(run && v > .3 ? 'run' : end || this.cheer > 0 ? 'cheer' : 'stand'); p.effort = run ? .8 : 0
      p.tip = [Math.sin(this.time * 8 + p.seed * 20) * .35, 0, -.95]; p.yaw = 0; p.x = p.y = p.z = 0
      if ((g.calling > 0 || end) && p.shout <= 0) p.shout = .6 + Math.random() * 1.5
      p.update(dt, this.time)
      if (e.row >= 158) break
      p.write(e.boneData, e.row, 84); rows.push(e.row++)
    }
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = this.seats[i], sgn = i % 2 ? 1 : -1, k = i % rows.length, p = this.poses[k]
      const yy = s.y + (end ? -5 + a * 16 : g.phase === C.READY || g.phase === C.DELIVERY ? 1 + a * 14 : 3 + a * (12 + n * .16) + Math.sin(this.time * .5 + b * 20) * 1.2)
      if (yy < .5) continue
      const l = this.lane(yy), inner = end ? 4.2 : 3.4 + Math.max(0, 1 - a) * .8, x = end ? s.x + sgn * (inner + b * 6) : l.x + sgn * clamp(lerp(inner, l.w - .8, b), 3, l.w - .5) + (run ? (s.x - l.x) * .25 : 0)
      const face = run ? sgn * .35 * c - Math.atan(l.dx) : Math.atan2(x - s.x, -(yy - s.y))
      const dist = Math.abs(yy - s.y) + Math.abs(x - s.x)
      e.again(p, rows[k], dist > 14 ? ':tiny' : dist > 6 ? ':far' : ':far', x - o.x, l.h - o.h, -(yy - o.y), face, 1.12 + .28 * c * (p.model === 'pip' || p.model === 'dot' ? .3 : 1), .02 + d * .96)
      if (run && Math.random() < dt * 5) this.spray(dt, x, l.h, yy - .9, 0, s.vy, 1, .4)
    }
  }

  spray(dt, x, h, y, vx, vy, k, amount = 1) {
    const m = this.e.motes, n = dt * (40 + 420 * k) * m.rate * amount
    for (let i = 0; i < n || Math.random() < n - i; i++) {
      const a = (Math.random() - .5) * 2, f = Math.random()
      m.add(x + a * .28, h + .02, y + (Math.random() - .3) * .3, a * 1.5 + vx * .32, .6 + f * 1.7 * k, vy * (.72 + .3 * Math.random()) + f, { life: .35 + .5 * f, size: f < .35 ? .04 + .08 * f : .003 + .007 * Math.random(), grow: f < .35 ? .5 : 0, kind: f < .35 ? 0 : 2, a: f < .35 ? .22 : .9 })
      if (i > 60) break
    }
  }

  /** Pieces of things, thrown about and forgotten. */
  burst(kind, x, y, power = 1) {
    const m = this.e.motes, h = this.lane(y).h, vy = this.sim.g.stones[0].vy, r = () => Math.random() - .5
    const add = (n, o, up = 2, out = 3) => { for (let i = 0; i < n * m.rate; i++) m.add(x + r() * .8, h + .3 + Math.random() * .9, y + r() * .6, r() * out * 2, Math.random() * up * 1.6 + .4, vy * (.3 + .5 * Math.random()) + r() * out, typeof o === 'function' ? o() : o) }
    if (kind === C.BELL) add(16, () => ({ life: .8, size: .035, col: [1, .72, .25], a: .8, kind: 3, fall: .1 }), 2.4, 1.6)
    if (kind === C.LANTERN || kind === C.HIT_GOLD) { add(46, () => ({ life: .7 + Math.random() * .5, size: .014 + .03 * Math.random(), col: [.7, 1, 1], a: .95, kind: 2 }), 3, 4); add(kind === C.HIT_GOLD ? 60 : 20, () => ({ life: 1.1, size: .05, col: [1, .55, .15], a: .8, kind: 3, fall: .05 }), 3, 2) }
    if (kind === C.SNOWMAN || kind === C.MOUND || kind === C.HIT_BANK || kind === C.HUT) add(kind === C.HIT_BANK ? 26 : 40, () => ({ life: .8 + Math.random() * .7, size: .10 + .14 * Math.random(), grow: .7, col: [.86, .93, 1], a: .55, kind: 0, fall: .35 }), 2.4, 3.2)
    if (kind === C.BARREL || kind === C.HUT) for (let i = 0; i < 12; i++) this.bits.push({ name: i % 3 ? 'stave' : 'fish', x, h: h + .5, y, vx: r() * 6, vh: 2.5 + Math.random() * 3.4, vy: vy * (.35 + .4 * Math.random()), a: Math.random() * 6, b: Math.random() * 6, va: r() * 14, vb: r() * 14, t: 2.6 })
    if (kind === C.CRACK || kind === C.HIT_STONE) add(34, () => ({ life: .6, size: .008 + .014 * Math.random(), col: [.8, .97, 1], a: .95, kind: 2 }), 2, 4)
    if (kind === C.SEAL) add(14, () => ({ life: .8, size: .10, grow: .5, col: [.9, .95, 1], a: .2, kind: 0, fall: .3 }), 1.5, 2)
    if (this.bits.length > 90) this.bits.splice(0, this.bits.length - 90)
    this.cam.shake = Math.min(1.6, this.cam.shake + power * .5 * this.shake)
  }
  rubble(dt) {
    for (const b of this.bits) {
      b.t -= dt; b.vh -= 9.8 * dt; b.x += b.vx * dt; b.h += b.vh * dt; b.y += b.vy * dt; b.a += b.va * dt; b.b += b.vb * dt
      const f = this.lane(b.y).h + .05; if (b.h < f) { b.h = f; b.vh *= -.35; b.vx *= .7; b.vy *= .85; b.va *= .6; b.vb *= .6 }
      this.e.put(b.name, b.x, b.h, b.y, b.a, Math.min(1, b.t * 3) * 1.15, [0, 0, 0, .3], b.b)
    }
    this.bits = this.bits.filter(b => b.t > 0)
  }

  /** Let the picture answer what just happened. */
  react(ev) {
    const g = this.sim.g
    switch (ev.kind) {
      case C.EV_HIT: this.burst(ev.which, ev.x, ev.y, ev.which === C.BELL ? .12 : ev.which === C.SEAL ? .7 : .45); break
      case C.EV_BANK: this.burst(C.HIT_BANK, ev.x, ev.y, Math.min(1, ev.value * .12)); break
      case C.EV_KNOCK: this.burst(C.HIT_STONE, ev.x, ev.y, Math.min(1.6, .3 + ev.value * .12)); break
      case C.EV_LAND: this.burst(C.CRACK, ev.x, ev.y, Math.min(1.2, ev.value)); break
      case C.EV_GATE: this.burst(C.BARREL, ev.x, ev.y, ev.which === 1 ? 2 : .5); if (ev.which === 1) for (let i = -4; i <= 4; i++) this.burst(C.BARREL, ev.x + i * 2.2, ev.y + 1, .1); break
      case C.EV_AVALANCHE: this.cam.shake = 2 * this.shake; break
      case C.EV_CALL: this.una.shout = 1.1; for (const p of this.crew) p.shout = .5 + Math.random(); break
      case C.EV_PUSH: case C.EV_RELAY: this.una.shout = .7; this.burst(C.CRACK, ev.x, ev.y - .6, .3); break
      case C.EV_WORK: (this.rung ??= {})[ev.which >> 1] = 0; this.cam.shake = Math.min(1.6, this.cam.shake + .4 * this.shake); if (ev.which === C.WORK_ROPE || ev.which === C.WORK_SLIP) this.burst(C.CRACK, ev.x, ev.y, .5); break
      case C.EV_LAMP: this.burst(C.LANTERN, ev.x, ev.y, .5); this.una.shout = .8; break
      case C.EV_END: if (ev.which === 1) this.cheer = 2.6; else if (ev.which === 2) this.sad = 1.8; break
      case C.EV_ROSETTE: this.cheer = 3; break
      case C.EV_FAVOUR: this.una.shout = .8; for (const p of this.crew) p.shout = .6 + Math.random() * .4; break
      case C.EV_STOP: if (g.matched) break; if (ev.which || g.ring >= 2 || g.edge) { this.cheer = 2.6; this.una.shout = .8 } else if (g.last_purse < g.best_purse * .3) this.sad = 1.8; break
      case C.EV_ENDED: this.cheer = 1e9; break
    }
  }

  camera(dt, s, v, l) {
    const c = this.cam, o = this.e.origin, { g } = this.sim, wide = this.e.canvas.clientWidth / this.e.canvas.clientHeight
    const tall = clamp(1.15 - wide * .5, 0, .6), fast = smooth(v, 6, 60), crew = smooth(g.stats.crowd, 2, 30)
    const still = g.phase === C.READY || g.phase === C.DELIVERY, rest = g.phase === C.SETTLED && !g.matched, watch = g.phase === C.WATCH || g.phase === C.SETTLED && g.matched > 0, end = g.phase === C.MEASURE || g.phase === C.ENDED
    let back = 4.1 + fast * 1.8 + tall * 3.0 + crew * .9 + (still ? .5 : 0), up = 1.85 + fast * .7 + tall * 1.7 + crew * .75 + s.z * .4
    if (rest) { back = 5.2 + tall * 2; up = 1.7 + tall }
    if (end) { back = 5.4 + tall * 4; up = 2.1 + tall * 2 }
    if (g.lift >= 0) { back = 11; up = 2.5 }
    // Watching the house from behind it, high enough to see who lies nearest.
    if (watch) { back = 5.5 + tall * 5; up = 5.6 + tall * 4 }
    const go = this.snap ? 1e6 : 1
    c.back = damp(c.back, back, 2.2 * go, dt || .001); c.up = damp(c.up, up, 2.2 * go, dt || .001)
    // Follow the lane, not every wobble of the stone.
    const ahead = 7.5 + v * .32, la = this.lane(s.y + ahead)
    if (this.snap) { c.x = s.x; c.dir = Math.atan(l.dx) }
    c.x = damp(c.x ?? s.x, s.x, 6, dt)
    let dir = Math.atan(l.dx) * .55 + Math.atan2(s.vx, Math.max(4, s.vy)) * .45
    if (still) dir = Math.atan(l.dx) + g.pad.aim * .3 * .7
    if (rest) { c.spin = Math.min(1, (c.spin ?? 0) + dt * .25); dir += c.spin * .5 * (this.side > 0 ? -1 : 1) } else c.spin = 0
    if (end) dir += Math.sin(this.time * .12) * .5
    c.dir = damp(c.dir ?? 0, dir, 2.6, dt)
    const ex = c.x - Math.sin(c.dir) * c.back, ey = s.y - Math.cos(c.dir) * c.back
    const f = rest || end ? .12 : 1; let tx = lerp(c.x + Math.sin(c.dir) * ahead * f, la.x + (s.x - l.x), still || rest || end ? 0 : .35), ty = s.y + Math.cos(c.dir) * ahead * f
    if (watch) { tx = g.house_x; ty = g.house_y + 1.5 }
    const lb = this.lane(Math.max(0, ey)), th = this.lane(ty).h
    const j = c.shake * .055
    c.shake = damp(c.shake, 0, 5, dt)
    const r = () => (Math.random() - .5) * j, sh = l.h + s.z
    this.view = {
      eye: [ex - o.x + r(), Math.max(lb.h, l.h + s.z * .8) + c.up - o.h + r(), -(ey - o.y)], at: [tx - o.x + r(), (g.lift >= 0 ? sh : lerp(th, sh, f < 1 ? 1 : .3)) + .55 - o.h, -(ty - o.y)],
      up: [Math.sin(-c.dir * .12), 1, 0], fov: (wide < 1 ? 1.12 : .92) + fast * .22 * (.4 + .6 * this.shake),
    }
    // Leave room for whatever is open over the picture.
    this.shiftX = damp(this.shiftX ?? 0, this.open * (wide > 1.2 ? .2 : 0), 7, dt)
    this.view.shift = [this.shiftX, this.open * (wide > 1.2 ? 0 : -.30)]
  }

  /** Where a place in the world lands on the screen, h metres above the ice. */
  project(x, h, y) {
    const { e } = this, o = e.origin
    if (!e.vp) return null
    const q = project(e.vp, [x - o.x, this.lane(y).h + h - o.h, -(y - o.y)])
    return q[2] > .1 ? [(q[0] + 1) / 2 * e.canvas.clientWidth, (1 - q[1]) / 2 * e.canvas.clientHeight] : null
  }

  /** Where a point on screen meets the ice, relative to the stone. */
  pick(px, py) {
    const { e } = this, v = this.view, s = this.sim.g.stones[0]
    if (!v) return null
    const w = e.canvas.clientWidth, h = e.canvas.clientHeight, o = e.origin
    const nx = px / w * 2 - 1 + (v.shift?.[0] ?? 0) * 2, ny = 1 - py / h * 2 + (v.shift?.[1] ?? 0) * 2, t = Math.tan(v.fov / 2)
    const z = [v.eye[0] - v.at[0], v.eye[1] - v.at[1], v.eye[2] - v.at[2]], zl = Math.hypot(...z), f = z.map(k => k / zl)
    const xl = Math.hypot(f[2], f[0]), x = [f[2] / xl, 0, -f[0] / xl], y = [f[1] * x[2], f[2] * x[0] - f[0] * x[2], -f[1] * x[0]]
    const d = [0, 1, 2].map(i => x[i] * nx * t * w / h + y[i] * ny * t - f[i])
    const plane = this.lane(s.y).h - o.h, k = (plane - v.eye[1]) / Math.min(d[1], -.02)
    return [v.eye[0] + d[0] * k + o.x - s.x, -(v.eye[2] + d[2] * k) + o.y - s.y]
  }
}
