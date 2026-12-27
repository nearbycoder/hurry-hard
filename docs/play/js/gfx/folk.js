import { clamp, damp, lerp, smooth, sub, add, mul, dot, cross, norm, len } from './math.js'

// People. Every pose is solved from where the feet, hands and broom need to
// be, so a grandmother at forty metres a second still puts each foot down.
// Local space: forward is -z, y is up, metres.

// 3x3 rotations are column triples [X, Y, Z].
const rot = (yaw, pitch = 0, roll = 0) => {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll)
  // yaw about y, then pitch about x, then roll about z
  return [[cy * cr + sy * sp * sr, cp * sr, -sy * cr + cy * sp * sr], [-cy * sr + sy * sp * cr, cp * cr, sy * sr + cy * sp * cr], [sy * cp, -sp, cy * cp]]
}
const apply = (m, v) => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]]
const mulm = (a, b) => [apply(a, b[0]), apply(a, b[1]), apply(a, b[2])]
const flip = m => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]]
const basis = (dir, pole) => { const y = norm(dir), x = norm(cross(y, pole)); return [x, y, cross(x, y)] }
const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]

/** Two bones from a to a goal, bending towards the pole. Returns the joint and end. */
function reach(a, goal, l1, l2, pole) {
  let d = sub(goal, a), D = len(d)
  const most = (l1 + l2) * .999
  if (D > most) { d = mul(d, most / D); D = most }
  D = Math.max(D, Math.abs(l1 - l2) + .01)
  const n = norm(d), c = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), s = Math.sqrt(1 - c * c)
  const p = norm(sub(pole, mul(n, dot(pole, n))))
  return [add(a, add(mul(n, c * l1), mul(p, s * l1))), add(a, mul(n, D))]
}

export class Rig {
  constructor(head) {
    this.head = head
    this.bones = head.bones
    this.at = Object.fromEntries(head.bones.map((b, i) => [b.name, i]))
    this.rest = head.bones.map(b => b.pos)
    this.n = head.bones.length
    this.a = head.anchors
    this.goat = head.name.startsWith('goat')
    const D = (a, b) => len(sub(this.rest[this.at[b]], this.rest[this.at[a]])), r = n => this.rest[this.at[n]]
    if (!this.goat) {
      this.thigh = D('thighL', 'shinL'); this.shin = D('shinL', 'footL'); this.upper = D('armL', 'foreL'); this.fore = D('foreL', 'handL')
      this.restB = {}
      for (const s of 'LR') {
        this.restB['thigh' + s] = flip(basis(sub(r('shin' + s), r('thigh' + s)), [0, 0, -1]))
        this.restB['shin' + s] = flip(basis(sub(r('foot' + s), r('shin' + s)), [0, 0, -1]))
        this.restB['arm' + s] = flip(basis(sub(r('fore' + s), r('arm' + s)), [0, 0, 1]))
        this.restB['fore' + s] = flip(basis(sub(r('hand' + s), r('fore' + s)), [0, 0, 1]))
      }
    }
  }
}

let made = 0
export class Person {
  constructor(rig, model) {
    this.rig = rig; this.model = model
    this.seed = (++made * .618034) % 1
    this.phase = this.seed; this.speed = 0
    this.x = 0; this.z = 0; this.y = 0; this.yaw = 0; this.tilt = 0; this.scale = 1
    this.mode = 'stand'; this.modeT = 0
    this.tip = [0.4, 0, -.7]          // broom head on the ice, local
    this.lookAt = null                // local point
    this.shout = 0; this.hop = 0; this.effort = 0; this.lean = 0
    this.chain = {}; this.pose = Array.from({ length: rig.n }, () => ({ r: I, p: [0, 0, 0] }))
    this.headYaw = 0; this.headPitch = 0; this.twist = 0
    this.w = {} // blend weight per mode
    this.mouth = [0, 1.3, -.2]
  }

  set(mode) { if (mode !== this.mode) { this.mode = mode; this.modeT = 0 } }

  update(dt, time) {
    this.modeT += dt
    for (const m of ['stand', 'run', 'deliver', 'cheer', 'droop']) this.w[m] = damp(this.w[m] ?? (m === this.mode ? 1 : 0), m === this.mode ? 1 : 0, 9, dt)
    // Longer strides first, then simply faster ones. There is no upper limit to dignity.
    const L = this.rig.a.leg, stride = clamp(.9 + this.speed * .12, .9, 2.5) * (L / .6)
    const rate = Math.min(this.speed / stride, 2.6 + Math.min(this.speed, 60) * .035)
    this.phase = (this.phase + rate * dt) % 1
    this.shout = Math.max(0, this.shout - dt)
    if (this.rig.goat) this.solveGoat(dt, time); else this.solve(dt, time)
  }

  bone(name, r, p) { const i = this.rig.at[name]; if (i !== undefined) { const b = this.pose[i]; b.r = r; b.p = p } }
  /** Where a rest-pose point ends up under a bone. */
  carry(name, rest) { const i = this.rig.at[name], b = this.pose[i]; return add(b.p, apply(b.r, sub(rest, this.rig.rest[i]))) }

  solve(dt, time) {
    const { rig, w } = this, { a } = rig, R = rig.rest, at = rig.at, L = a.leg
    const run = w.run, stand = w.stand + w.droop, del = w.deliver, cheer = w.cheer
    const t = this.phase * Math.PI * 2, breathe = Math.sin(time * 2.1 + this.seed * 6) * .006
    const fast = smooth(this.speed, 2, 30), idle = Math.sin(time * .9 + this.seed * 20)
    // Which side of the body the broom is on, softened as it passes the middle.
    const tip = this.tip, side = clamp(tip[0] / .35, -1, 1)
    this.twist = damp(this.twist, clamp(-tip[0] * .55, -.6, .6), 12, dt)

    // Hips: low and driving when sweeping.
    const bob = Math.cos(t * 2) * .035 * (L / .6) * (1 - fast * .4)
    const hop = cheer * Math.abs(Math.sin(this.modeT * 7 + this.seed * 5)) * .20
    let hip = [Math.sin(t) * .022 * run + idle * .012 * stand, a.hipY * (1 - .23 * run - .015 * stand) + bob * run + breathe + hop, 0]
    const dip = [0.02, a.hipY * .50, .05]
    hip = hip.map((v, i) => lerp(v, dip[i], del))
    const pitch = -(.80 + .10 * fast + .06 * Math.sin(t * 2)) * run - .06 * stand - .72 * del - .28 * w.droop + .12 * cheer
    const roll = Math.sin(t) * .07 * run + idle * .02 * stand
    const hipsR = rot(this.twist * .25 * run + Math.sin(t) * .12 * run, pitch * .42, roll)
    this.bone('hips', hipsR, hip)
    const spineP = this.carry('hips', R[at.spine]); const spineR = rot(this.twist * .6 * run - Math.sin(t) * .05 * run, pitch * .78, roll * .4)
    this.bone('spine', spineR, spineP)
    const chestP = this.carry('spine', R[at.chest]); const chestR = rot(this.twist * run - Math.sin(t) * .13 * run + .25 * del, pitch * 1.0 + breathe, -roll * .5 - side * .10 * run)
    this.bone('chest', chestR, chestP)

    // Head: levels itself and looks where the story is.
    const neck = this.carry('chest', R[at.head])
    let ty = 0, tp = 0
    if (this.lookAt) { const d = norm(sub(this.lookAt, neck)); ty = clamp(Math.atan2(-d[0], -d[2]), -1.75, 1.75); tp = clamp(Math.asin(d[1]), -.75, .5) }
    this.headYaw = damp(this.headYaw, ty, 7, dt); this.headPitch = damp(this.headPitch, tp * .8 - w.droop * .35 + (cheer ? .25 * cheer : 0), 7, dt)
    const headR = rot(this.headYaw, this.headPitch + Math.sin(t * 2 + .6) * .04 * run, Math.sin(t) * .04 * run + this.headYaw * .12 * run)
    this.bone('head', headR, neck)
    const yell = clamp(this.shout * 4) * (.75 + .25 * Math.sin(time * 23)), talk = this.effort * .25
    this.bone('jaw', mulm(headR, rot(0, .42 * Math.max(yell, talk) - .02, 0)), this.carry('head', R[at.jaw]))
    this.bone('pom', mulm(headR, this.spring('pom', dt, [Math.sin(t * 2) * .35 * run + this.speed * .012, Math.sin(t) * .3 * run], 150, 9)), this.carry('head', R[at.pom] ?? R[at.head]))
    // Brows and lids: cross while working, delighted, or heartbroken; and blinking.
    if (at.browL !== undefined) {
      const joy = Math.max(cheer, run * (this.glee ?? 0)), sad = w.droop, blink = (time * .29 + this.seed * 7) % 1 > .965 ? 1 : 0, r = a.hr
      const lift = r * (.05 * joy + .05 * sad + .02 * idle * stand), tilt = -.22 * cheer - .95 * sad + .34 * run * (1 - .45 * (this.glee ?? 0)) + .02 * w.stand
      for (const [k, s] of [['L', -1], ['R', 1]]) this.bone('brow' + k, mulm(headR, rot(0, 0, s * tilt)), this.carry('head', add(R[at['brow' + k]], [0, lift, -r * .02])))
      this.lid = damp(this.lid ?? 0, blink ? .95 : .40 * sad - .28 * joy + .04 * run * this.effort, blink ? 40 : 18, dt)
      this.bone('lids', mulm(headR, rot(0, -this.lid, 0)), this.carry('head', R[at.lids]))
    }
    this.mouth = add(neck, apply(headR, [0, a.hr * .35, -a.hr * 1.25]))

    // Feet.
    const S = clamp(.42 + this.speed * .05, .4, .98) * (L / .6), lift = (.17 + .16 * fast) * (L / .6)
    for (const [k, s] of [['L', -1], ['R', 1]]) {
      const p = (this.phase + (s > 0 ? .5 : 0)) % 1, stance = .42
      let z, y, fp
      if (p < stance) { const u = p / stance; z = lerp(-.55, .48, u) * S; y = 0; fp = lerp(.18, -.35, smooth(u, .5, 1)) * run }
      else { const u = (p - stance) / (1 - stance), e = u * u * (3 - 2 * u); z = lerp(.48, -.55, e) * S + Math.sin(u * Math.PI) * -.05; y = Math.sin(Math.PI * Math.min(1, u * 1.12)) * lift; fp = lerp(-.95, .25, smooth(u, .1, .9)) }
      const wide = R[at['foot' + k]][0]
      const runF = [wide * .75, a.ank + y, z + .10], standF = [wide * 1.35, a.ank, s * .05 + .02], delF = s < 0 ? [wide * .9 - .02, a.ank, -.10] : [wide * 1.0, a.ank * .75, L * 1.42]
      const cheerF = [wide * 1.5, a.ank + hop * .85, .02]
      const g = [0, 1, 2].map(i => runF[i] * run + standF[i] * stand + delF[i] * del + cheerF[i] * cheer)
      const hipJ = this.carry('hips', R[at['thigh' + k]])
      const [knee, ankle] = reach(hipJ, g, rig.thigh, rig.shin, [s * .22, .1 - del * (s > 0 ? .8 : 0), -1])
      const tb = basis(sub(knee, hipJ), [0, 0, -1]), sb = basis(sub(ankle, knee), [0, 0, -1])
      this.bone('thigh' + k, mulm(tb, rig.restB['thigh' + k]), hipJ)
      this.bone('shin' + k, mulm(sb, rig.restB['shin' + k]), knee)
      this.bone('foot' + k, rot(-s * .10, (fp * run - (s > 0 ? 1.15 : 0) * del) * 1, 0), ankle)
    }

    // Broom: the head stays on its mark and the handle comes up to the hands.
    const push = this.effort
    const ribs = add(chestP, apply(chestR, [side * -.02 + .02, .02, -.10])), strike = [tip[0], Math.max(0, tip[1]), tip[2]]
    const upR = norm(sub(add(ribs, [-side * .16, .10, .12]), strike))
    const staff = [.34 * (this.seed < .5 ? 1 : -1), 0, -.20], upS = norm([-.04 * Math.sign(staff[0]), 1, .04])
    const flat = [-.62, .06, -.42], upD = norm([.80, .30, .52]), hold = add(neck, [.10, .42 + hop, -.05]), upC = norm([.95, .22 + .5 * Math.sin(this.modeT * 9), .1])
    let base = [0, 1, 2].map(i => strike[i] * run + staff[i] * stand + flat[i] * del + (hold[i] - upC[i] * .8) * cheer)
    const up = norm([0, 1, 2].map(i => upR[i] * run + upS[i] * stand + upD[i] * del + upC[i] * cheer))
    const spin = basis(up, [0, 0, 1])
    this.bone('broom', spin, base)
    // Hands slide down the handle as the strokes get harder.
    const low = lerp(.80, .62, push) * run + (.98 * a.height / 1.62) * stand + .72 * del + .66 * cheer, high = 1.16 * run + (.80 * a.height / 1.62) * stand + .95 * del + .98 * cheer
    const near = side >= 0 ? 'R' : 'L'
    for (const [k, s] of [['L', -1], ['R', 1]]) {
      const sh = this.carry('chest', R[at['arm' + k]])
      let grip = add(base, mul(up, k === near ? low : high))
      if (this.free && (k !== 'R') === (staff[0] > 0)) { // a spare hand waves, points or rests on a hip
        const g2 = add(sh, [s * (.30 + .1 * Math.sin(time * 8)), .32 + .08 * Math.sin(time * 9), -.12]); grip = grip.map((v, i) => lerp(v, g2[i], stand * this.free))
      } else if (stand > .5 && ((staff[0] > 0) !== (s > 0))) grip = grip.map((v, i) => lerp(v, [s * (a.shoulder + .13), a.hipY + .05, -.03][i], stand))
      if (del > .02 && s > 0 && this.stone) grip = grip.map((v, i) => lerp(v, this.stone[i], del))
      const [elbow, hand] = reach(sh, grip, rig.upper, rig.fore, [s * 1.1, -.55, .55])
      const ub = basis(sub(elbow, sh), [0, 0, 1]), fb = basis(sub(hand, elbow), [0, 0, 1])
      this.bone('arm' + k, mulm(ub, rig.restB['arm' + k]), sh)
      this.bone('fore' + k, mulm(fb, rig.restB['fore' + k]), elbow)
      this.bone('hand' + k, mulm(fb, rig.restB['fore' + k]), hand)
    }

    // Scarf and braid stream out behind.
    const wind = clamp(this.speed * .075, 0, 1.45), flap = Math.sin(time * (9 + this.speed * .25) + this.seed * 9)
    if (at.tail1) this.tail('tail', 'chest', chestR, wind * 1.02 - pitch * .2, flap * .10 * (.3 + wind), dt, 60, 6)
    if (at.braid1) this.tail('braid', 'head', headR, wind * .85, -flap * .08 * (.3 + wind) + Math.sin(t) * .2 * run, dt, 90, 7)
  }

  /** A damped spring on a pitch and a roll. */
  spring(key, dt, goal, k, c) {
    const s = this.chain[key] ??= [0, 0, 0, 0], h = Math.min(dt, .033)
    for (let i = 0; i < 2; i++) { s[i + 2] += ((goal[i] - s[i]) * k - s[i + 2] * c) * h; s[i] = clamp(s[i] + s[i + 2] * h, -1.6, 1.6) }
    return rot(0, s[0], s[1])
  }

  tail(name, root, rootR, lift, sway, dt, k, c) {
    const R = this.rig.rest, at = this.rig.at
    let parent = root, prev = lift
    for (let i = 1; i <= 3; i++) {
      const n = name + i
      if (at[n] === undefined) break
      const p = this.carry(parent, R[at[n]])
      const s = this.spring(n, dt, [-prev * (1 + .06 * i), sway * i], k * (1.15 - i * .22), c)
      this.bone(n, s, p)
      prev = -this.chain[n][0]; parent = n
    }
  }

  solveGoat(dt, time) {
    const { rig, w } = this, R = rig.rest, at = rig.at, run = w.run, t = this.phase * Math.PI * 2, fast = smooth(this.speed, 2, 25)
    const butt = this.butt = Math.max(0, (this.butt ?? 0) - dt * 2.6)
    const bound_ = Math.sin(t) * .11 * run, tip = this.tip, turn = clamp(-tip[0] * .6, -.7, .7)
    const hop = w.cheer * Math.abs(Math.sin(this.modeT * 9)) * .3
    this.bone('hips', rot(0, Math.sin(t) * .20 * run, 0), [0, .60 + bound_ + hop, .24])
    this.bone('spine', rot(0, Math.sin(t + .5) * .10 * run, 0), this.carry('hips', R[at.spine]))
    const chestR = rot(turn * .3, Math.sin(t + 1.1) * -.16 * run, 0)
    this.bone('chest', chestR, this.carry('spine', R[at.chest]))
    const nod = -.75 * run - butt * .4 + Math.sin(time * 1.7 + this.seed * 9) * .05 * (1 - run), chew = Math.sin(time * 7) * .5 + .5
    this.headYaw = damp(this.headYaw, run > .5 ? turn : this.lookAt ? clamp(Math.atan2(-this.lookAt[0], -this.lookAt[2]), -1.2, 1.2) : 0, 8, dt)
    const headR = rot(this.headYaw, nod + Math.sin(time * 19) * .06 * this.effort, 0)
    const neck = this.carry('chest', R[at.head]); this.bone('head', headR, neck)
    this.bone('jaw', mulm(headR, rot(0, (this.shout > 0 ? .4 : chew * .16 * (1 - run)), 0)), this.carry('head', R[at.jaw]))
    for (const [n, s] of [['earL', -1], ['earR', 1]]) this.bone(n, mulm(headR, rot(s * fast * .7, 0, s * (Math.sin(time * 3 + s) > .93 ? .5 : 0) - s * fast * .3)), this.carry('head', R[at[n]]))
    this.bone('tail1', rot(0, .3 + Math.sin(time * 15) * .25, Math.sin(time * 17) * .4), this.carry('hips', R[at.tail1]))
    for (const [u, l, o, root] of [['armL', 'foreL', 0, 'chest'], ['armR', 'foreR', .12, 'chest'], ['thighL', 'shinL', .5, 'hips'], ['thighR', 'shinR', .62, 'hips']]) {
      const p = (this.phase + o) % 1, sw = Math.sin(p * 6.283) * (.75 + .25 * fast) * run, ub = rot(0, sw, 0), j = this.carry(root, R[at[u]])
      this.bone(u, ub, j); this.bone(l, rot(0, sw - Math.max(0, Math.cos(p * 6.283)) * 1.25 * run * (root === 'chest' ? 1 : 1), 0), this.carry(u, R[at[l]]))
    }
    // The broom is lashed to the horns; whatever the head does, it does.
    const horn = this.carry('head', [0, 1.10, -.38]), upR = norm(sub(horn, [tip[0], 0, tip[2]])), upS = norm([.94, .28, .1])
    const up = norm([0, 1, 2].map(i => upR[i] * run + upS[i] * (1 - run))), base = run > .5 ? [tip[0], .0, tip[2]] : sub(add(horn, [0, .10, 0]), mul(up, .62))
    this.bone('broom', basis(up, [0, 0, 1]), base)
    this.mouth = add(neck, apply(headR, [0, -.02, -.36]))
  }

  /** Three rows of a 3x4 matrix per bone, for the vertex shader. */
  write(out, row, width) {
    const { rest, n } = this.rig
    let k = row * width * 4
    for (let i = 0; i < n; i++) {
      const { r, p } = this.pose[i], q = rest[i]
      for (let j = 0; j < 3; j++) {
        out[k++] = r[0][j]; out[k++] = r[1][j]; out[k++] = r[2][j]
        out[k++] = p[j] - (r[0][j] * q[0] + r[1][j] * q[1] + r[2][j] * q[2])
      }
    }
  }

  /** Local point to world. */
  world(p) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), k = this.scale; return [this.x + (p[0] * c + p[2] * s) * k, this.y + p[1] * k, this.z + (-p[0] * s + p[2] * c) * k] }
  local(p) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), k = 1 / this.scale, x = p[0] - this.x, z = p[2] - this.z; return [(x * c - z * s) * k, (p[1] - this.y) * k, (x * s + z * c) * k] }
}
