// Sculpting with signed distance fields. A model is a list of layers; each
// layer blends its shapes together and is meshed on its own grid, then gets
// colour, stitch coordinates, occlusion and bone weights from the shapes.
export const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => v / 255)
const { min, max, abs, sqrt, hypot, sin, cos, atan2, PI, exp, floor } = Math
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x
export const mix = (a, b, t) => a + (b - a) * t
export const mixc = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export function noise3(x, y, z) {
  const h = (i, j, k) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647 ^ 0x5bd1e995); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296 }
  const i = floor(x), j = floor(y), k = floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k)
  const L = (a, b, t) => a + (b - a) * t
  return L(L(L(h(i, j, k), h(i + 1, j, k), u), L(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), L(L(h(i, j, k + 1), h(i + 1, j, k + 1), u), L(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w) * 2 - 1
}

// ---- Shapes. Each returns { d, uv, box } in model space.
const frame = axis => { const y = norm(axis), a = abs(y[1]) > .9 ? [0, 0, 1] : [0, 1, 0], x = norm(cross(a, y)); return [x, y, cross(x, y)] }
export function ball(c, r) {
  const R = typeof r === 'number' ? [r, r, r] : r, m = min(...R)
  return {
    d: p => { const q = [(p[0] - c[0]) / R[0], (p[1] - c[1]) / R[1], (p[2] - c[2]) / R[2]], k = hypot(...q); if (k < 1e-5) return -m; const g = hypot(q[0] / R[0], q[1] / R[1], q[2] / R[2]); return k * (k - 1) / g },
    uv: p => [atan2(p[0] - c[0], p[2] - c[2]) * (R[0] + R[2]) / 2, p[1] - c[1]], per: PI * (R[0] + R[2]),
    box: [c.map((v, i) => v - R[i]), c.map((v, i) => v + R[i])],
  }
}
/** A limb: a cone with rounded ends, from a to b. */
export function limb(a, b, ra, rb, flat = 1) {
  const ax = sub(b, a), L = hypot(...ax), [X, Y, Z] = frame(ax)
  const k = (ra - rb) / L, s = sqrt(max(0, 1 - k * k))
  return {
    d: p => {
      const q = sub(p, a), y = dot(q, Y), x = dot(q, X), z = dot(q, Z) / flat, r = hypot(x, z)
      const t = r * -k + y * s
      const m = flat < 1 ? flat : 1
      if (t < 0) return (hypot(r, y) - ra) * m
      if (t > s * L) return (hypot(r, y - L) - rb) * m
      return (r * s + y * k - ra) * m
    },
    uv: p => { const q = sub(p, a); return [atan2(dot(q, X), dot(q, Z)) * (ra + rb) / 2, dot(q, Y)] }, per: PI * (ra + rb),
    box: [a.map((v, i) => min(v - ra, b[i] - rb)), a.map((v, i) => max(v + ra, b[i] + rb))], at: p => clamp(dot(sub(p, a), Y) / L),
  }
}
/** A tube along a list of points with a radius at each. */
export function rope(pts, rs, flat = 1) {
  const segs = pts.slice(1).map((b, i) => limb(pts[i], b, rs[i], rs[i + 1], flat))
  const lens = pts.slice(1).map((b, i) => hypot(...sub(b, pts[i]))), start = lens.map((_, i) => lens.slice(0, i).reduce((a, b) => a + b, 0)), total = lens.reduce((a, b) => a + b, 0)
  const near = p => { let bi = 0, bd = 1e9; segs.forEach((s, i) => { const d = s.d(p); if (d < bd) { bd = d; bi = i } }); return [bi, bd] }
  return {
    d: p => { let v = 1e9; for (const s of segs) v = min(v, s.d(p)); return v },
    uv: p => { const [i] = near(p), u = segs[i].uv(p); return [u[0], u[1] + start[i]] }, per: PI * (rs[0] + rs.at(-1)),
    at: p => { const [i] = near(p); return (start[i] + segs[i].at(p) * lens[i]) / total },
    box: [0, 1, 2].map(i => min(...segs.map(s => s.box[0][i]))).concat().length && [[0, 1, 2].map(i => min(...segs.map(s => s.box[0][i]))), [0, 1, 2].map(i => max(...segs.map(s => s.box[1][i])))],
  }
}
/** Points on a cubic curve. */
export const bend = (a, b, c, d, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1, 2].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]) })
export function box(c, h, r = .01, yaw = 0, pitch = 0) {
  const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch)
  const inv = p => { const q = sub(p, c), x = q[0] * cy - q[2] * sy, z = q[0] * sy + q[2] * cy; return [x, q[1] * cp + z * sp, -q[1] * sp + z * cp] }
  const R = hypot(...h) + r
  return {
    d: p => { const l = inv(p), q = l.map((v, i) => abs(v) - h[i] + r); return hypot(max(q[0], 0), max(q[1], 0), max(q[2], 0)) + min(max(q[0], q[1], q[2]), 0) - r },
    uv: p => { const l = inv(p), q = l.map((v, i) => abs(v) / h[i]); return h[1] >= h[0] && h[1] >= h[2] ? [q[0] > q[2] ? l[2] : l[0], l[1]] : h[0] >= h[2] ? [q[1] > q[2] ? l[2] : l[1], l[0]] : [q[1] > q[0] ? l[0] : l[1], l[2]] },
    box: [c.map(v => v - R), c.map(v => v + R)],
  }
}
export function ring(c, R, r, axis = [0, 1, 0], sx = 1, sz = 1) {
  const [X, Y, Z] = frame(axis), S = R * max(sx, sz) + r
  return {
    d: p => { const q = sub(p, c), x = dot(q, X) / sx, z = dot(q, Z) / sz, y = dot(q, Y); return hypot(hypot(x, z) - R, y) - r },
    uv: p => { const q = sub(p, c), x = dot(q, X) / sx, z = dot(q, Z) / sz; return [atan2(x, z) * R, atan2(dot(q, Y), hypot(x, z) - R) * r] },
    box: [c.map(v => v - S), c.map(v => v + S)],
  }
}
/** A turned shape: profile is [[radius, height], ...], bottom to top. */
export function turn(c, profile, round = .004) {
  const pts = [[0, profile[0][1]], ...profile, [0, profile.at(-1)[1]]], R = max(...profile.map(p => p[0]))
  return {
    d: p => {
      const x = hypot(p[0] - c[0], p[2] - c[2]), y = p[1] - c[1]
      let d = 1e9, s = 1
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay
        const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12))
        d = min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx
        if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s
      }
      return s * sqrt(d) - round
    },
    uv: p => [atan2(p[0] - c[0], p[2] - c[2]) * R * .8, p[1] - c[1]], per: PI * 2 * R * .8,
    box: [[c[0] - R, c[1] + min(...profile.map(p => p[1])), c[2] - R], [c[0] + R, c[1] + max(...profile.map(p => p[1])), c[2] + R]],
  }
}
/** A flared skirt or cassock: radius r0 at the top to r1 at the hem, with folds. */
export function skirt(c, top, hem, r0, r1, folds = 9, deep = .016, thick = .014, squash = 1) {
  return {
    d: p => {
      const x = p[0] - c[0], z = (p[2] - c[2]) / squash, y = p[1], t = clamp((top - y) / (top - hem)), a = atan2(x, z)
      const R = mix(r0, r1, t ** .8) + deep * t * sin(a * folds + sin(a * 2.3) * 1.4)
      const wall = abs(hypot(x, z) - R + thick) - thick
      const lid = hypot(x, z) - R
      const cap = max(y - top, hem - y)
      return max(t < .25 ? lid : wall, cap) * .82
    },
    uv: p => [atan2(p[0] - c[0], p[2] - c[2]) * (r0 + r1) / 2, p[1]], per: PI * (r0 + r1),
    box: [[c[0] - r1 - deep, hem, c[2] - r1 - deep], [c[0] + r1 + deep, top, c[2] + r1 + deep]],
  }
}
/** Displace a shape: positive amounts push the surface out. */
export const rough = (s, f) => ({ ...s, d: p => s.d(p) - f(p, s.uv(p)) })
export const grow = (s, k) => ({ ...s, d: p => s.d(p) - k, box: [s.box[0].map(v => v - k), s.box[1].map(v => v + k)] })

// ---- Models
export class Model {
  constructor(name) { this.name = name; this.bones = []; this.layers = []; this.anchors = {} }
  bone(name, pos, parent = null) { this.bones.push({ name, pos, parent }); return this }
  index(name) { const i = this.bones.findIndex(b => b.name === name); if (i < 0) throw Error(`${this.name}: no bone ${name}`); return i }
  /** A layer to be meshed at `cell` metres. `group` keeps separate things from shading each other. */
  layer(cell, group = 'body') {
    const L = { cell, group, prims: [], cuts: [] }
    this.layers.push(L)
    const api = {
      /** Blend a shape in. o: { mat, col, k, bone, var } — bone is a name, or p => [[name, weight]...] */
      add: (shape, o) => { L.prims.push({ k: .02, var: 0, ...o, ...shape }); return api },
      cut: (shape, o = {}) => { L.cuts.push({ k: .008, ...o, ...shape }); return api },
    }
    return api
  }
}
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25 }
function field(L) {
  const { prims, cuts } = L
  return p => {
    let d = 1e9
    for (const s of prims) d = smin(d, s.d(p), s.k)
    for (const c of cuts) d = -smin(-d, c.d(p), c.k)
    return d
  }
}
function nets(L, f) {
  const c = L.cell, pad = c * 2.5
  const lo = [0, 1, 2].map(i => min(...L.prims.map(s => s.box[0][i])) - pad), hi = [0, 1, 2].map(i => max(...L.prims.map(s => s.box[1][i])) + pad)
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / c) + 1), B = 6
  const grid = new Float32Array(n[0] * n[1] * n[2]).fill(1), at = (i, j, k) => i + n[0] * (j + n[1] * k)
  for (let z = 0; z < n[2]; z += B) for (let y = 0; y < n[1]; y += B) for (let x = 0; x < n[0]; x += B) {
    const m = [lo[0] + (x + B / 2) * c, lo[1] + (y + B / 2) * c, lo[2] + (z + B / 2) * c], d = f(m)
    const far = abs(d) > B * c * 1.45
    for (let k = z; k < min(z + B, n[2]); k++) for (let j = y; j < min(y + B, n[1]); j++) for (let i = x; i < min(x + B, n[0]); i++) grid[at(i, j, k)] = far ? d : f([lo[0] + i * c, lo[1] + j * c, lo[2] + k * c])
  }
  const verts = [], tris = [], id = new Int32Array(grid.length).fill(-1), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const v = [0, 1, 2, 3, 4, 5, 6, 7].map(q => grid[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))])
    let s = 0; for (const a of v) if (a < 0) s++
    if (s === 0 || s === 8) continue
    const p = [0, 0, 0]; let m = 0
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); for (let q = 0; q < 3; q++) p[q] += (a >> q & 1) + ((b >> q & 1) - (a >> q & 1)) * t; m++ }
    id[at(i, j, k)] = verts.length
    verts.push([lo[0] + (i + p[0] / m) * c, lo[1] + (j + p[1] / m) * c, lo[2] + (k + p[2] / m) * c])
  }
  const S = [1, n[0], n[0] * n[1]]
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const o = at(i, j, k), a = grid[o]
    for (let q = 0; q < 3; q++) {
      const b = grid[o + S[q]]
      if ((a < 0) === (b < 0)) continue
      const u = S[(q + 1) % 3], v = S[(q + 2) % 3], w = [id[o], id[o - u], id[o - u - v], id[o - v]]
      if (w.some(t => t < 0)) continue
      a < 0 ? tris.push(w[0], w[1], w[2], w[0], w[2], w[3]) : tris.push(w[0], w[2], w[1], w[0], w[3], w[2])
    }
  }
  return { verts, tris }
}

/** Mesh a model at full detail. */
export function carve(model) {
  const groups = {}
  for (const L of model.layers) (groups[L.group] ??= []).push(field(L))
  const out = { pos: [], nrm: [], col: [], mat: [], uv: [], bone: [], wt: [], idx: [], per: [] }
  for (const L0 of model.layers) {
    const L = L0
    const f = field(L), { verts, tris } = nets(L, f), base = out.pos.length / 3, all = groups[L.group]
    const whole = p => { let d = 1e9; for (const s of L.prims) d = smin(d, s.d(p), s.k); return d }
    const world = p => { let d = 1e9; for (const g of all) d = min(d, g(p)); return d }
    const grad = (p, e) => norm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])])
    for (const v of verts) {
      let p = v, g = grad(p, L.cell * .35)
      const d = clamp(f(p), -L.cell * .6, L.cell * .6); p = p.map((x, i) => x - g[i] * d)
      g = grad(p, L.cell * .5)
      let occ = 0
      for (const [h, w] of [[.02, .30], [.05, .28], [.11, .24], [.22, .18]]) occ += w * clamp((h - world(p.map((x, i) => x + g[i] * h))) / h)
      // Whichever shape is nearest names the material; every near shape shares the bones.
      let best = null, bd = 1e9; const ds = L.prims.map(s => { const q = s.d(p); if (q < bd - 1e-5) { bd = q; best = s } return q })
      // A cut's colour starts below the rim, so it never runs out over the skin.
      const inside = L.cuts.find(c => c.col && c.d(p) < L.cell * .45 && whole(p) < -L.cell * .6), own = inside ?? best
      const weights = {}
      L.prims.forEach((s, i) => { const w = exp(-(ds[i] - bd) / .022); if (w > .02) for (const [b, q] of typeof s.bone === 'function' ? s.bone(p) : [[s.bone ?? model.bones[0]?.name, 1]]) weights[b] = (weights[b] ?? 0) + w * q })
      const top = Object.entries(weights).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0) || 1
      const c = typeof own.col === 'function' ? own.col(p, g, own.uv(p), own.at?.(p)) : own.col, uv = own.uv(p)
      out.pos.push(...p); out.nrm.push(...g)
      out.col.push(...c.map(x => clamp(x) * 255), clamp(1 - occ * .85) * 255)
      out.mat.push(own.mat, typeof own.var === 'function' ? own.var(p) : own.var)
      out.uv.push(clamp(uv[0], -3.9, 3.9), clamp(uv[1], -3.9, 3.9)); out.per.push(own.per ?? 0)
      for (let i = 0; i < 4; i++) { out.bone.push(top[i] && model.bones.length ? model.index(top[i][0]) : 0); out.wt.push(top[i] ? top[i][1] / sum * 255 : 0) }
    }
    for (const t of tris) out.idx.push(t + base)
  }
  return out
}

/** Where stitches meet round the back of a limb, split the seam. */
export function seams(out) {
  const { per } = out, twin = new Map()
  for (let i = 0; i < out.idx.length; i += 3) {
    const t = [0, 1, 2].map(k => out.idx[i + k]), u = t.map(v => out.uv[v * 2]), P = min(...t.map(v => per[v])), hi = max(...u)
    if (!P || hi - min(...u) < P / 2) continue
    t.forEach((v, k) => {
      if (u[k] > hi - P / 2) return
      if (!twin.has(v)) {
        twin.set(v, out.pos.length / 3)
        for (const [a, n] of [['pos', 3], ['nrm', 3], ['col', 4], ['mat', 2], ['bone', 4], ['wt', 4]]) for (let q = 0; q < n; q++) out[a].push(out[a][v * n + q])
        out.uv.push(min(3.9, out.uv[v * 2] + P), out.uv[v * 2 + 1])
      }
      out.idx[i + k] = twin.get(v)
    })
  }
  return out
}
