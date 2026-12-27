import { clamp, lerp, smooth, stream } from './math.js'
import { M } from './solid.js'

// Snowbanks, cliffs and mountains, built in 160 m lengths as the stone nears.
const LONG = 160
const ALONG = 40
const SIDE = [0, .5, 1.1, 1.9, 2.8, 4, 6, 9, 14, 21, 30, 40, 52, 66, 84, 106, 134, 170, 215, 270, 340, 430, 540, 680, 850]

const perm = new Uint8Array(512)
{ const r = stream(1926), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]] } for (let i = 0; i < 512; i++) perm[i] = p[i & 255] }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10)
const grad = (h, x, y) => ((h & 1) ? x : -x) + ((h & 2) ? y : -y) * (h & 4 ? .6 : 1)
export function noise(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fade(fx), v = fade(fy)
  const a = perm[X & 255] + (Y & 255), b = perm[X + 1 & 255] + (Y & 255)
  return lerp(lerp(grad(perm[a & 511], fx, fy), grad(perm[b & 511], fx - 1, fy), u), lerp(grad(perm[a + 1 & 511], fx, fy - 1), grad(perm[b + 1 & 511], fx - 1, fy - 1), u), v)
}
function ridged(x, y, n) {
  let s = 0, a = .5, w = 1
  for (let i = 0; i < n; i++) { let r = 1 - Math.abs(noise(x, y) * 1.35); r *= r * w; s += r * a; w = clamp(r * 1.8); x = x * 2.03 + 11.3; y = y * 2.03 + 5.1; a *= .5 }
  return s
}

/** Shape of the land at y: how far back it stands, how high, and how icy. */
export function land(y) {
  const narrow = smooth(y, 880, 1250) * (1 - smooth(y, 3150, 3500))
  const glacier = smooth(y, 3440, 3560) * (1 - smooth(y, 7250, 7560))
  const shore = smooth(y, 7300, 7900)
  return {
    foot: lerp(lerp(lerp(120, 26, narrow), 9, glacier), 190, shore),
    peak: lerp(lerp(lerp(330, 400, narrow), 260, glacier), 360, shore),
    glacier, narrow,
  }
}

function heightAt(y, off, sgn, l, info) {
  // The ploughed ridge along the lane, lumpy and broken by gaps.
  const lump = noise(y * .16, sgn * 7 + off * .13), gap = smooth(noise(y * .021 + sgn * 3, 9.3), -.35, .1)
  let h = Math.exp(-(((off - 1.7) / 1.15) ** 2)) * (.62 + .55 * lump + .28 * noise(y * .6, off * .8 + sgn)) * (.35 + .75 * gap)
  h += Math.exp(-(((off - 5) / 3.2) ** 2)) * .5 * smooth(noise(y * .05, sgn * 4 + off * .07), -.05, .5)
  if (off < .4) h *= off / .4
  const foot = info.foot * (1 + .5 * noise(y * .006, sgn * 5.5))
  const u = off - foot
  if (u > 0) {
    const g = info.glacier
    const wild = ridged(y * .0031 + sgn * 9.1, off * .0036 + sgn * 2, 6)
    const rise = smooth(u, 0, 620)
    let m = info.peak * (rise * (.35 + 1.15 * wild) + .10 * smooth(u, 0, 90) * (.4 + wild)) + Math.min(u, 26) * .22
    // Glacier walls stand up out of the chute.
    const wall = (20 + 16 * ridged(y * .011, sgn * 3 + off * .008, 4)) * smooth(u, 0, 7 + 5 * noise(y * .05, sgn))
    m = lerp(m, wall + m * .75 * smooth(u, 30, 400), g)
    h += m * (1 + .12 * noise(y * .02, off * .02))
  }
  return Math.max(h, off > .4 ? .09 + .05 * noise(y * .11, off * .16 + sgn * 3) : 0)
}

// Where the narrows end: a wall of ice a hundred and ninety metres high, with a
// river frozen halfway down it. The ground tiles leave a gap for it to fill.
const FOOT = 3498, BROW = 3510, UP = 40
function front(ctx, laneAt) {
  const xs = [0]
  for (let x = 0, d = 1.1; x < 860; d *= 1.045) xs.push(x += d)
  const X = [...xs.slice(1).reverse().map(x => -x), ...xs], n = X.length, rows = UP + 3
  const a = { ...laneAt(FOOT - 4) }, b = { ...laneAt(BROW) }, ia = land(FOOT - 4), ib = land(BROW)
  const pos = new Float32Array(n * rows * 3), P = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) {
    const x = X[c], off = Math.abs(x) - a.w, s = Math.sign(x) || 1, v = Math.min(1, r / UP)
    const low = (off > 0 ? heightAt(FOOT - 4, off, s, a, ia) : 0) - .8, top = b.h + (off > 0 ? heightAt(BROW, off, s, b, ib) : 0)
    // Buttresses, then flutes, then ledges where the ice has let go in slabs.
    const butt = ridged(x * .013 + 3, v * .35, 3), flute = noise(x * .16, v * 1.2) * .9 + noise(x * .41, v * 3.1) * .4, ledge = noise(x * .03, v * 6.5), cleft = Math.exp(-((x / 24) ** 2))
    let out = butt * 15 * (1 - .3 * v) + flute * 2.2 + ledge * 3.2 - cleft * 9 + (1 - v) ** 3 * 14 * smooth(off, 3, 30)
    // The fall itself hangs in the cleft and spreads as it comes down.
    const wide = 11 + 11 * (1 - v) ** 2, fall = Math.exp(-((x / wide) ** 4))
    out += fall * (3.5 + 5 * (1 - v) ** 2 + 1.1 * noise(x * .8, v * 2.2))
    if (off < 4) out = Math.min(out, 5.5)
    const back = r > UP ? (r - UP) * 7 : 0
    P.push([x + a.x, lerp(low, top, v), out - back, fall])
  }
  P.forEach((p, i) => { pos[i * 3] = p[0] - a.x; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2] })
  const nrm = new Int8Array(n * rows * 3), col = new Uint8Array(n * rows * 4), mat = new Uint8Array(n * rows * 2), uv = new Int16Array(n * rows * 2), idx = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) {
    const i = r * n + c, l = P[r * n + Math.max(0, c - 1)], q = P[r * n + Math.min(n - 1, c + 1)], d = P[Math.max(0, r - 1) * n + c], u = P[Math.min(rows - 1, r + 1) * n + c]
    const e = [q[0] - l[0], q[1] - l[1], q[2] - l[2]], f = [u[0] - d[0], u[1] - d[1], u[2] - d[2]]
    const m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], k = Math.hypot(...m) || 1
    for (let j = 0; j < 3; j++) nrm[i * 3 + j] = m[j] / k * 127
    const deep = (l[2] + q[2] + d[2] + u[2]) / 4 - P[i][2]
    col[i * 4] = 70; col[i * 4 + 1] = 200; col[i * 4 + 2] = 200; col[i * 4 + 3] = clamp(1 - deep * .28, .35, 1) * 255
    mat[i * 2] = P[i][3] > .4 ? M.fall : M.berg; mat[i * 2 + 1] = 255
    if (r < rows - 1 && c < n - 1) idx.push(i, i + 1, i + n, i + 1, i + n + 1, i + n)
  }
  return { mesh: ctx.mesh({ attributes: { 0: [pos, 3], 1: [nrm, 3, true], 2: [col, 4, true], 3: [mat, 2, false, true], 4: [uv, 2] }, index: new Uint16Array(idx) }), x: a.x, y: FOOT }
}

export class Terrain {
  constructor(ctx, laneAt) { this.ctx = ctx; this.laneAt = laneAt; this.tiles = new Map(); this.queue = [] }
  clear() { if (this.front) { this.free(this.front); this.front = null } for (const t of this.tiles.values()) this.free(t); this.tiles.clear() }
  free(t) { this.ctx.gl.deleteVertexArray(t.mesh.vao) }

  build(k) {
    const n = SIDE.length, rows = ALONG + 1, verts = rows * n * 2
    const pos = new Float32Array(verts * 3), nrm = new Int8Array(verts * 4), col = new Uint8Array(verts * 4), mat = new Uint8Array(verts * 2), uv = new Int16Array(verts * 2)
    const idx = []
    const y0 = k * LONG, base = this.laneAt(y0)
    // One extra row and column on each side so normals meet across tiles.
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const sgn = sIdx ? 1 : -1
      const H = [], lanes = []
      for (let r = -1; r <= rows; r++) {
        const y = y0 + r * LONG / ALONG, l = { ...this.laneAt(y) }, info = land(y)
        lanes.push([y, l, info])
        H.push(SIDE.map(off => heightAt(y, off, sgn, l, info) + l.h))
      }
      for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) {
        const i = (sIdx * rows + r) * n + c, [y, l, info] = lanes[r + 1]
        const x = l.x + sgn * (l.w + SIDE[c])
        pos[i * 3] = x - base.x; pos[i * 3 + 1] = H[r + 1][c]; pos[i * 3 + 2] = -(y - y0)
        const c0 = Math.max(0, c - 1), c1 = Math.min(n - 1, c + 1)
        const dx = (H[r + 1][c1] - H[r + 1][c0]) / (SIDE[c1] - SIDE[c0]) * sgn
        const dy = (H[r + 2][c] - H[r][c]) / (2 * LONG / ALONG)
        const m = Math.hypot(dx, 1, dy)
        nrm[i * 4] = -dx / m * 127; nrm[i * 4 + 1] = 127 / m; nrm[i * 4 + 2] = dy / m * 127
        const nearBank = SIDE[c] < info.foot * .8
        col[i * 4] = nearBank ? 255 : 128 ; col[i * 4 + 1] = Math.min(255, SIDE[c] * 10); col[i * 4 + 2] = 200
        const hollow = c > 0 && c < n - 1 ? (H[r + 1][c0] + H[r + 1][c1]) / 2 - H[r + 1][c] : 0
        col[i * 4 + 3] = clamp(1 - hollow * (nearBank ? .8 : .02), .45, 1) * 255
        mat[i * 2] = nearBank ? M.snow : M.rock
        mat[i * 2 + 1] = nearBank ? 0 : info.glacier * 255 * (1 - smooth(SIDE[c], 90, 300))
      }
      for (let r = 0; r < rows - 1; r++) for (let c = 0; c < n - 1; c++) {
        if (lanes[r + 1][0] > FOOT && lanes[r + 1][0] < BROW - 4) continue
        const a = (sIdx * rows + r) * n + c
        sgn > 0 ? idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n) : idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1)
      }
    }
    const nrm3 = new Int8Array(verts * 3)
    for (let i = 0; i < verts; i++) { nrm3[i * 3] = nrm[i * 4]; nrm3[i * 3 + 1] = nrm[i * 4 + 1]; nrm3[i * 3 + 2] = nrm[i * 4 + 2] }
    const mesh = this.ctx.mesh({ attributes: { 0: [pos, 3], 1: [nrm3, 3, true], 2: [col, 4, true], 3: [mat, 2, false, true], 4: [uv, 2] }, index: new Uint16Array(idx) })
    return { mesh, x: base.x, y: y0 }
  }

  /** Keep the view filled, building at most `budget` tiles per call. */
  update(at, ahead, budget = 1) {
    const a = Math.max(-1, Math.floor((at - 90) / LONG)), b = Math.floor((at + ahead) / LONG)
    for (const [k, t] of this.tiles) if (k < a - 1 || k > b + 2) { this.free(t); this.tiles.delete(k) }
    for (let k = a; k <= b && budget > 0; k++) if (!this.tiles.has(k)) { this.tiles.set(k, this.build(k)); budget-- }
  }

  draw(program, origin, uniforms, limit = 1e9, at = 0) {
    if (at > FOOT - 2900 && at < BROW + 30) this.front ??= front(this.ctx, this.laneAt)
    for (const t of this.front && at > FOOT - 2900 && at < BROW + 30 ? [this.front, ...this.tiles.values()] : this.tiles.values()) {
      if (t.y - at > limit) continue
      program.use({ uAt: [t.x - origin.x, -origin.h, -(t.y - origin.y), 1], uQuant: [0, 0, 0, 1], uOwn: [0, 0, 0, 0], uBase: [t.x, 0, -t.y], ...uniforms })
      this.ctx.draw(t.mesh)
    }
  }
}
