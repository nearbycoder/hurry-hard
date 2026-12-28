import { GL } from './gl.js'
import { bake } from './bake.js'
import { Sky } from './sky.js'
import { IceSheet } from './ice.js'
import { Solids } from './solid.js'
import { Terrain } from './terrain.js'
import { Post } from './post.js'
import { Motes } from './motes.js'
import { Rig } from './folk.js'
import { loadModels } from './models.js'
import { moodAt } from './moods.js'
import { tiers } from './tiers.js'
import { add, clamp, cross, dot, invert, look, mirror, mul, norm, ortho, perspective, times } from './math.js'

const BONES = 28, PEOPLE = 160

/** Draws one frame of the fjord from a list of things and a camera. */
export class Engine {
  constructor(canvas, tierName) {
    this.canvas = canvas
    this.ctx = new GL(canvas)
    this.tier = tiers[tierName]
    this.origin = { x: 0, y: 0, h: 0 }
    this.time = 0
    this.cracks = new Float32Array(24)
    this.frameBlock = this.ctx.uniformBlock('Frame', 48 + 12 * 4)
    this.grade = { bloom: .11, vignette: .42, saturation: 1.08, fade: 1, blur: 0, fringe: .012, grain: .022, exposure: 1 }
    this.build()
  }

  build() {
    const { ctx, tier } = this
    this.tex = bake(ctx, tier.ice)
    this.sky = new Sky(ctx, tier)
    this.solids = new Solids(ctx, tier)
    this.ice = new IceSheet(ctx, tier)
    this.post = new Post(ctx, tier)
    this.motes = new Motes(ctx, tier)
    this.shadow = ctx.target({ w: tier.shadow, h: tier.shadow, color: [], depth: true, compare: true })
    this.bones = ctx.texture({ w: BONES * 3, h: PEOPLE, format: 'rgba32f', filter: 'nearest' })
    this.boneData = new Float32Array(BONES * 3 * PEOPLE * 4)
    this.w = 0
  }

  async load(base) {
    this.models = await loadModels(this.ctx, base + 'models.bin.gz')
    this.rigs = {}
    for (const [n, m] of Object.entries(this.models)) if (m.head.anchors?.leg) this.rigs[n] = new Rig(m.head)
    // Row 0 of the bone texture is the rest pose, for rigged things at ease.
    for (let b = 0; b < BONES; b++) this.boneData.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], b * 12)
    return this
  }

  setLand(laneAt) { this.laneAt = laneAt; this.terrain?.clear(); this.terrain = new Terrain(this.ctx, laneAt) }

  /** Change quality without losing the scene. */
  setTier(name) {
    if (this.tier === tiers[name]) return
    this.tier = tiers[name]
    this.shadow.free(); this.scene?.free(); this.mir?.free(); this.sky.map.free()
    this.build()
  }

  resize() {
    const { canvas, tier } = this
    const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight, dpr = this.fixed ? this.fixed / cw : Math.min(devicePixelRatio || 1, 2)
    let s = dpr * (this.fixed ? 1 : tier.scale)
    if (!this.fixed) s = Math.min(s, Math.sqrt(tier.maxPixels / (cw * ch)))
    const w = Math.max(2, Math.round(cw * s)), h = Math.max(2, Math.round(ch * s))
    if (w === this.w && h === this.h) return
    this.w = w; this.h = h; canvas.width = w; canvas.height = h
    this.scene?.free(); this.mir?.free()
    this.scene = this.ctx.target({ w, h, depth: true, samples: tier.samples })
    this.mir = this.ctx.target({ w: Math.max(2, w * tier.mirror | 0), h: Math.max(2, h * tier.mirror | 0), depth: true, mips: true })
    this.post.size(w, h)
  }

  begin() { for (const k in this.models) this.models[k].n = 0; this.row = 1 }

  /** Queue a model: position in world metres (x, height, along), turn, scale, and own = [_, glow, snow, seed]. */
  put(name, x, h, y, yaw = 0, scale = 1, own = [0, 0, 1, 0], pitch = 0, roll = 0, sy = scale) {
    const m = this.models[name]
    if (!m) return
    const cy = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll)
    const o = this.origin
    this.push(m, (cy * cr + s * sp * sr) * scale, (-cy * sr + s * sp * cr) * sy, s * cp * scale, x - o.x, cp * sr * scale, cp * cr * sy, -sp * scale, h - o.h, (-s * cr + cy * sp * sr) * scale, (s * sr + cy * sp * cr) * sy, cy * cp * scale, -(y - o.y), own)
  }

  push(m, a, b, c, d, e, f, g, h, i, j, k, l, own) {
    if ((m.n + 1) * 16 > m.list.length) { const n = new Float32Array(m.list.length * 2); n.set(m.list); m.list = n }
    m.list.set([a, b, c, d, e, f, g, h, i, j, k, l, own[0], own[1], own[2], own[3]], m.n++ * 16)
  }

  /** Queue a person. Their position is already relative to the origin. */
  person(p, detail = '') {
    if (this.row >= PEOPLE) return
    p.write(this.boneData, this.row, BONES * 3)
    const m = this.models[p.model + detail] ?? this.models[p.model], c = Math.cos(p.yaw) * p.scale, s = Math.sin(p.yaw) * p.scale, ct = Math.cos(p.tilt), st = Math.sin(p.tilt)
    this.push(m, c, 0, s, p.x, st * -s, ct * p.scale, st * c, p.y, ct * -s, -st * p.scale, ct * c, p.z, [this.row, p.dye ?? 0, .0, p.seed])
    this.row++
  }

  /** The same pose again somewhere else: one solved person can stand in for ten. */
  again(p, row, detail, x, y, z, yaw, scale, dye) {
    const m = this.models[p.model + detail] ?? this.models[p.model], c = Math.cos(yaw) * scale, s = Math.sin(yaw) * scale
    this.push(m, c, 0, s, x, 0, scale, 0, y, -s, 0, c, z, [row, dye, 0, p.seed])
  }

  writeFrame(vp, eye, target, clip) {
    const d = this.frameBlock.data, m = this.mood, o = this.origin
    d.set(vp, 0); d.set(invert(vp), 16); d.set(this.shadowM, 32)
    d.set([...eye, this.time], 48)
    d.set([o.x, o.y, o.h, target.w / target.h], 52)
    d.set([...m.sun, .0022 * (2048 / 2048)], 56)
    d.set([...m.sunCol, 1], 60)
    d.set([...m.ambUp, m.aurora], 64)
    d.set([...m.ambDn, 0], 68)
    d.set([...m.fog, m.thick], 72)
    d.set([target.w, target.h, 1 / target.w, 1 / target.h], 76)
    d.set(clip, 80)
    d.set([m.aurora, m.turquoise, m.snow, m.night], 84)
    d.set(this.stoneAt, 88)
    d.set([this.plane.h, this.plane.slope, 0, this.speed ?? 0], 92)
    this.frameBlock.upload()
  }

  /** view: { eye, at, up, fov } in origin-relative metres; focus: metres along the fjord. */
  render(view, focus, stone, dt) {
    const { ctx, tier, origin: o } = this, { gl } = ctx
    ctx.calls = 0
    this.time += dt
    this.resize()
    this.mood = { ...moodAt(focus), ...this.moodPatch }
    const m = this.mood
    this.stoneAt = stone
    const lane = this.laneAt(focus)
    this.plane = { h: lane.h - o.h, slope: lane.dh, }
    // Plane of the ice at the focus, so the mirror tilts with the glacier.
    const n = norm([0, 1, lane.dh]), fz = -(focus - o.y), pd = n[1] * this.plane.h + n[2] * fz
    this.plane.h = pd / n[1] // height where z = 0
    const aspect = this.w / this.h
    const proj = perspective(view.fov, aspect, .12, 6500)
    if (view.shift) { proj[8] = view.shift[0] * 2; proj[9] = view.shift[1] * 2 }
    const V = look(view.eye, view.at, view.up)
    const vp = times(proj, V)
    // Shadow box around the action, stepped by whole texels so it does not crawl.
    const span = this.shadowSpan ?? 30, c = [stone[0] * .7, this.laneAt(focus + span * .5).h - o.h, fz - span * .5]
    const lv = look(add(c, mul(m.sun, 120)), c, [0, 1, 0]), texel = 2 * span / tier.shadow
    lv[12] = Math.round(lv[12] / texel) * texel; lv[13] = Math.round(lv[13] / texel) * texel
    this.shadowM = times(ortho(-span, span, -span, span, 10, 260), lv)

    for (const k in this.models) { const q = this.models[k]; if (q.n || q.mesh.n) q.mesh.instances(q.list, q.n) }
    if (this.row) this.bones.write(this.boneData.subarray(0, this.row * BONES * 12), 0, 0, BONES * 3, this.row)
    this.ice.lay(focus, o, this.laneAt)

    const common = { uNoise: this.tex.noise, uSky: this.sky.map.tex[0], uShadow: this.shadow.depth, uBones: this.bones, uTurquoise: m.shallow }
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND)
    // Sky map first: everything else is lit by it.
    this.writeFrame(vp, view.eye, { w: this.w, h: this.h }, [0, 1, 0, 1e3])
    this.sky.update(m, this.time, this.tex.noise)

    // Shadows.
    ctx.bind(this.shadow); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2)
    this.solidsPass('depth', common)
    gl.disable(gl.POLYGON_OFFSET_FILL)

    // Mirror.
    const R = mirror(n, pd), meye = [0, 1, 2].map(i => R[i] * view.eye[0] + R[4 + i] * view.eye[1] + R[8 + i] * view.eye[2] + R[12 + i])
    this.writeFrame(times(vp, R), meye, this.mir, [n[0], n[1], n[2], -pd + .015])
    ctx.bind(this.mir); gl.clear(gl.DEPTH_BUFFER_BIT)
    this.sky.draw(this.tex.noise)
    gl.frontFace(gl.CW) // only once the sky is down: this turns its one triangle's back to us
    this.solidsPass('mirror', common, focus)
    gl.frontFace(gl.CCW)
    this.mir.tex[0].mip()

    // The scene itself.
    this.writeFrame(vp, view.eye, this.scene, [0, 1, 0, 1e3])
    ctx.bind(this.scene); gl.clear(gl.DEPTH_BUFFER_BIT)
    this.solidsPass('main', common, focus)
    this.ice.draw({ ...common, uMirror: this.mir.tex[0], uInside: this.tex.ice, uDeep: m.deep, uShallow: m.shallow, uSpan: this.filmSpan ?? [0, 0], uHouse: this.house ?? [0, 0, 1, 0], uCracks: this.cracks, uOpen: this.open ?? 1e9 })
    gl.depthFunc(gl.LEQUAL)
    this.sky.drawBehind(this.tex.noise)
    gl.depthFunc(gl.LESS)
    this.motes.draw(this, common, view)
    this.scene.resolve()

    const g = this.grade
    this.post.run(this.scene, this.tex.noise, [m.exposure * g.exposure, g.bloom, g.vignette, g.saturation], [g.blur, g.fringe, g.fade, g.grain])
    this.vp = vp
  }

  solidsPass(pass, common, focus = 0) {
    const { solids, models, ctx } = this
    if (pass !== 'depth') this.terrain.draw(solids.set.plain[pass], this.origin, common, pass === 'mirror' ? 1700 : 1e9, focus)
    for (const kind of ['inst', 'skin']) {
      const prog = solids.set[kind][pass]
      for (const k in models) {
        const q = models[k]
        if (!q.n || q.skin !== (kind === 'skin')) continue
        if (pass === 'depth' && q.noShadow) continue
        prog.use({ ...common, uQuant: q.quant })
        ctx.draw(q.mesh)
      }
    }
  }

  /** Film texture straight from the simulation. */
  film(texels, low, high) { this.ice.film.write(texels); this.filmSpan = [low * .5, high * .5] }
}
