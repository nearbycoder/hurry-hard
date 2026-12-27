// Edge collapse with quadric error (Garland and Heckbert). A vertex is only
// ever merged into a neighbour, so colour, stitches and bones stay valid, and
// edges where the material or colour changes are expensive to cross.
// Plane distances overstate the real error on curved surfaces about fivefold.
const PASSES = 26
export function simplify(m, tol, { colour = .5 } = {}) {
  const n = m.pos.length / 3, P = m.pos, idx = Int32Array.from(m.idx), T = idx.length / 3
  const Q = new Float64Array(n * 10), dead = new Uint8Array(T), to = new Int32Array(n).map((_, i) => i)
  const faces = Array.from({ length: n }, () => [])
  const cross = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] }
  for (let t = 0; t < T; t++) {
    const [a, b, c] = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]], N = cross(a, b, c), l = Math.hypot(...N)
    faces[a].push(t); faces[b].push(t); faces[c].push(t)
    if (l < 1e-14) continue
    const x = N[0] / l, y = N[1] / l, z = N[2] / l, d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]), q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d]
    for (const v of [a, b, c]) for (let i = 0; i < 10; i++) Q[v * 10 + i] += q[i]
  }
  const err = (u, v) => { // cost of moving u onto v
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], q = i => Q[u * 10 + i]
    const e = q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9)
    if (m.mat[u * 2] !== m.mat[v * 2]) return 1
    const len2 = (P[u * 3] - x) ** 2 + (P[u * 3 + 1] - y) ** 2 + (P[u * 3 + 2] - z) ** 2
    let c = 0; for (let i = 0; i < 4; i++) c += ((m.col[u * 4 + i] - m.col[v * 4 + i]) / 255) ** 2 * (i === 3 ? .15 : 1)
    let b = 0; if (m.bone.length) for (let i = 0; i < 4; i++) { let w = m.wt[u * 4 + i]; for (let j = 0; j < 4; j++) if (m.bone[v * 4 + j] === m.bone[u * 4 + i]) w -= m.wt[v * 4 + j]; b += Math.abs(w) / 255 }
    return Math.max(e, 0) + len2 * (c * colour + b * b * .012) + len2 * .0004
  }
  // A few passes with a rising threshold behave like a priority queue, faster.
  for (let pass = 0; pass < PASSES; pass++) {
    const lim = (5 * tol * ((pass + 1) / PASSES) ** 1.6) ** 2, touched = new Uint8Array(n)
    let gone = 0
    for (let u = 0; u < n; u++) {
      if (to[u] !== u || touched[u]) continue
      let best = -1, be = lim
      const ring = new Map()
      for (const t of faces[u]) if (!dead[t]) for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k]; if (v !== u) ring.set(v, (ring.get(v) ?? 0) + 1) }
      if (!ring.size || [...ring.values()].some(c => c !== 2)) continue // open or pinched
      for (const v of ring.keys()) if (!touched[v]) { const e = err(u, v); if (e < be) { be = e; best = v } }
      if (best < 0) continue
      const v = best
      // Keep the surface a surface, and never fold it over.
      let shared = 0; const rv = new Set(); for (const t of faces[v]) if (!dead[t]) for (let k = 0; k < 3; k++) rv.add(idx[t * 3 + k])
      for (const w of ring.keys()) if (w !== v && rv.has(w)) shared++
      if (shared !== 2) continue
      let flip = false
      for (const t of faces[u]) {
        if (dead[t]) continue
        const a = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]]; if (a.includes(v)) continue
        const n0 = cross(...a), n1 = cross(...a.map(w => w === u ? v : w)), l0 = Math.hypot(...n0), l1 = Math.hypot(...n1)
        if (l1 < l0 * 1e-3 || n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < .35 * l0 * l1) { flip = true; break }
      }
      if (flip) continue
      for (const t of faces[u]) { if (dead[t]) continue; let has = false; for (let k = 0; k < 3; k++) if (idx[t * 3 + k] === v) has = true; if (has) { dead[t] = 1; continue } for (let k = 0; k < 3; k++) if (idx[t * 3 + k] === u) idx[t * 3 + k] = v; faces[v].push(t) }
      faces[v] = faces[v].filter(t => !dead[t]); faces[u] = []; to[u] = v
      for (let i = 0; i < 10; i++) Q[v * 10 + i] += Q[u * 10 + i]
      touched[v] = 1; for (const w of ring.keys()) touched[w] = 1
      gone++
    }
    if (!gone && pass > PASSES - 4) break
  }
  const map = new Int32Array(n).fill(-1), out = { pos: [], nrm: [], col: [], mat: [], uv: [], bone: [], wt: [], idx: [], per: [] }
  const width = { pos: 3, nrm: 3, col: 4, mat: 2, uv: 2, bone: 4, wt: 4, per: 1 }
  for (let t = 0; t < T; t++) {
    if (dead[t]) continue
    for (let k = 0; k < 3; k++) {
      const v = idx[t * 3 + k]
      if (map[v] < 0) { map[v] = out.pos.length / 3; for (const a in width) if (m[a].length) for (let i = 0; i < width[a]; i++) out[a].push(m[a][v * width[a] + i]) }
      out.idx.push(map[v])
    }
  }
  return out
}
