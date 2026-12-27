import { Model, ball, bend, box, clamp, grow, hex, limb, mix, mixc, noise3, ring, rope, rough, skirt, turn } from './sdf.mjs'
import { M } from '../../docs/play/js/gfx/solid.js'

// Villagers. All face -z in an A-pose, built from one skeleton whose lengths
// each person changes. The broom is modelled upright and hangs off its own bone.
const { sin, cos, PI, abs, atan2 } = Math
const C = Object.fromEntries(Object.entries({
  skin: 0xf0b596, blush: 0xe07a66, lip: 0xa8483e, mouth: 0x3a0f12, tooth: 0xf7efe0, white: 0xf6f4ee, black: 0x15161a,
  boot: 0x5a4136, sole: 0x2c2624, strap: 0x6b4631, buckle: 0xb88a45, fleece: 0xe9dcc3, mitten: 0x6a4838, straw: 0xe2bd74, pole: 0xc69460, red: 0xb0272f,
}).map(([k, v]) => [k, hex(v)]))
const two = f => { f(-1); f(1) }

export function person(name, o) {
  const p = {
    leg: .60, torso: .44, arm: .43, shoulder: .165, hip: .095, girth: .155, belly: 0, limb: 1, head: .175, headUp: .20, skin: C.skin, face: 1, eye: hex(0x3d8fb8),
    brow: hex(0x6b2c14), mouth: 'shout', nose: .034, boots: C.boot, foot: 1, trouser: hex(0x8d8474), trouserMat: M.quilt, mitten: C.mitten, bind: C.red, broom: 1, ...o,
  }
  const m = new Model(name)
  const hipY = p.leg, knee = p.leg * .53, ank = .085, chest = hipY + p.torso * .72, neck = hipY + p.torso, H = neck + p.headUp, hr = p.head
  const w = p.girth, ax = .70, ay = .714
  const sh = s => [s * p.shoulder, neck - .055, 0], el = s => [s * (p.shoulder + p.arm * .5 * ax), neck - .055 - p.arm * .5 * ay, 0], wr = s => [s * (p.shoulder + p.arm * ax), neck - .055 - p.arm * ay, 0]
  const hp = s => [s * p.hip, hipY - .02, 0], kn = s => [s * p.hip * 1.05, knee, -.01], an = s => [s * p.hip * 1.08, ank, .015]
  m.bone('hips', [0, hipY, 0]).bone('spine', [0, hipY + p.torso * .28, 0], 'hips').bone('chest', [0, chest, 0], 'spine').bone('head', [0, neck + .03, 0], 'chest')
  for (const [n, s] of [['L', -1], ['R', 1]]) {
    m.bone('arm' + n, sh(s), 'chest').bone('fore' + n, el(s), 'arm' + n).bone('hand' + n, wr(s), 'fore' + n)
    m.bone('thigh' + n, hp(s), 'hips').bone('shin' + n, kn(s), 'thigh' + n).bone('foot' + n, an(s), 'shin' + n)
  }
  m.bone('jaw', [0, H - hr * .35, 0], 'head').bone('lids', [0, H + hr * .115, -hr * .745], 'head').bone('browL', [-hr * .36, H + hr * .44, -hr * .93], 'head').bone('browR', [hr * .36, H + hr * .44, -hr * .93], 'head')
  const L = s => s < 0 ? 'L' : 'R'
  const spine = q => { const t = clamp((q[1] - hipY) / (chest - hipY)); return t < .5 ? [['hips', 1 - t * 2], ['spine', t * 2]] : [['spine', 2 - t * 2], ['chest', t * 2 - 1]] }

  // Legs and boots.
  const legs = m.layer(.0135)
  two(s => {
    const up = 'thigh' + L(s), dn = 'shin' + L(s), ft = 'foot' + L(s), g = p.limb
    const bendy = q => { const t = clamp((q[1] - knee + .06) / .12); return [[up, t], [dn, 1 - t]] }
    legs.add(limb(hp(s), kn(s), .092 * g, .074 * g), { mat: p.trouserMat, col: p.trouser, bone: bendy, k: .03 })
    legs.add(limb(kn(s), [an(s)[0], ank + .14, .008], .074 * g, .066 * g), { mat: p.trouserMat, col: p.trouser, bone: bendy, k: .02 })
    legs.add(rough(ring([an(s)[0], ank + .155, .006], .058 * g, .024, [0, 1, 0]), q => .005 * noise3(q[0] * 70, q[1] * 70, q[2] * 70)), { mat: M.fleece, col: p.cuff ?? C.fleece, bone: dn, k: .006 })
    const f = p.foot
    legs.add(limb([an(s)[0], ank + .12, .01], [an(s)[0], ank + .0, .012], .060 * g, .062 * f), { mat: M.leather, col: p.boots, bone: q => { const t = clamp((q[1] - .08) / .08); return [[dn, t], [ft, 1 - t]] }, k: .006 })
    legs.add(ball([an(s)[0] + s * .006, .062 * f, -.055 * f], [.066 * f, .058 * f, .118 * f]), { mat: M.leather, col: p.boots, bone: ft, k: .03 })
    legs.add(box([an(s)[0] + s * .005, .016, -.04 * f], [.060 * f, .016, .118 * f], .014), { mat: M.leather, col: C.sole, bone: ft, k: .008 })
    legs.add(ring([an(s)[0], ank + .03, .005], .062 * f, .010, [0, 1, .25]), { mat: M.leather, col: C.strap, bone: ft, k: .004 })
    legs.add(box([an(s)[0] + s * .068 * f, ank + .032, -.004], [.006, .014, .016], .003), { mat: M.bronze, col: C.buckle, bone: ft, k: .002 })
  })

  // Body and sleeves.
  const body = m.layer(.0135)
  const cm = p.coatMat ?? M.tweed, cc = p.coat, belly = p.belly
  body.add(limb([0, hipY + .03, 0], [0, neck - .09, .0], w * 1.02 + belly * .5, w * .93), { mat: cm, col: cc, bone: spine, k: .05 })
  if (belly) body.add(ball([0, hipY + p.torso * .33, -belly * .55], [w * .95 + belly * .5, w * .95 + belly * .3, w * .9 + belly * .3]), { mat: cm, col: cc, bone: spine, k: .06 })
  two(s => {
    const a = 'arm' + L(s), f = 'fore' + L(s), g = p.limb
    const bendy = q => { const t = clamp(((q[0] - el(s)[0]) * s * ax - (q[1] - el(s)[1]) * ay + .035) / .07); return [[a, 1 - t], [f, t]] }
    const shoulder = q => { const t = clamp((q[0] * s - p.shoulder * .62) / .07); return [['chest', 1 - t], [a, t]] }
    body.add(limb(sh(s), el(s), .079 * g, .070 * g), { mat: p.sleeveMat ?? cm, col: p.sleeve ?? cc, bone: q => abs(q[0]) < p.shoulder * 1.15 ? shoulder(q) : bendy(q), k: .045 })
    const wx = wr(s).map((v, i) => mix(el(s)[i], v, .9))
    body.add(limb(el(s), wx, .069 * g, .063 * g), { mat: p.sleeveMat ?? cm, col: p.sleeve ?? cc, bone: bendy, k: .02 })
    if (p.cuffs !== false) body.add(rough(ring(wx, .044 * g, .026, [s * ax, -ay, 0]), q => .006 * noise3(q[0] * 65, q[1] * 65, q[2] * 65)), { mat: M.fleece, col: p.cuffs ?? C.fleece, bone: f, k: .006 })
  })
  if (p.tails) { // the skirts of a coat, flaring over the hips
    const t = m.layer(.0135)
    const q2 = q => { const s = q[0] < 0 ? 'L' : 'R', k = clamp((hipY + .02 - q[1]) / .16) * .62 * clamp(abs(q[0]) / .05); return [['hips', 1 - k], ['thigh' + s, k]] }
    t.add(skirt([0, 0, 0], hipY + .10, hipY - p.tails, w * .98 + belly * .5, w * 1.02 + .05 + belly * .45, 5, .008, .016, 1), { mat: cm, col: cc, bone: q2 })
    t.add(rough(ring([0, hipY - p.tails + .008, 0], w * 1.02 + .035 + belly * .45, .020), q => .006 * noise3(q[0] * 60, q[1] * 60, q[2] * 60)), { mat: p.hem === false ? cm : M.fleece, col: p.hem || (p.hem === false ? cc : C.fleece), bone: q2, k: .01 })
  }
  if (p.belt) {
    const b = m.layer(.0095)
    b.add(ring([0, hipY + .095, -belly * .2], w * 1.04 + belly * .55, .014, [0, 1, 0]), { mat: M.leather, col: C.strap, bone: spine })
    b.add(box([0, hipY + .095, -(w * 1.06 + belly * .75)], [.026, .022, .007], .004), { mat: M.bronze, col: C.buckle, bone: spine, k: .002 })
  }
  if (p.buttons) { const b = m.layer(.007); for (let i = 0; i < 4; i++) { const y = mix(hipY + .15, neck - .10, i / 3); b.add(ball([.028, y, -(w * mix(1.0, .92, i / 3) + belly * .42 * (1 - i / 3))], [.013, .013, .008]), { mat: M.bronze, col: C.buckle, bone: spine }) } }
  if (p.skirt) {
    const k = m.layer(.0135), top = hipY + .05, hem = p.skirt.hem ?? knee - .02
    k.add(skirt([0, 0, 0], top, hem, w * .92 + belly * .3, p.skirt.wide ?? .235, p.skirt.folds ?? 9, .015, .013), {
      mat: p.skirt.mat ?? M.tweed, col: (q, g, uv) => { const t = (q[1] - hem) / (top - hem); return p.skirt.trim && t < .13 && t > .06 ? p.skirt.trim : p.skirt.col },
      bone: q => { const s = q[0] < 0 ? 'L' : 'R', t = clamp((top - q[1]) / (top - hem)), side = clamp(abs(q[0]) / .07), t2 = hem < knee ? clamp((knee - q[1]) / (knee - hem + .001)) : 0; return [['hips', 1 - t * .72], ['thigh' + s, t * .72 * (.5 + .5 * side) * (1 - t2 * .75)], ['thigh' + (s === 'L' ? 'R' : 'L'), t * .72 * (.5 - .5 * side)], ['shin' + s, t * .54 * t2]] },
    })
  }

  // Mittens.
  const hands = m.layer(.0095)
  two(s => {
    const h = wr(s), b = 'hand' + L(s), d = [s * ax, -ay, 0]
    hands.add(ball([h[0] + d[0] * .045, h[1] + d[1] * .045, -.004], [.050, .056, .044]), { mat: p.mitMat ?? M.knit, col: p.mitten, bone: b, k: .02 })
    hands.add(limb([h[0] + d[0] * .015, h[1], -.03], [h[0] + d[0] * .06, h[1] + d[1] * .03, -.062], .021, .019), { mat: p.mitMat ?? M.knit, col: p.mitten, bone: b, k: .018 })
    hands.add(ring([h[0] - d[0] * .006, h[1] - d[1] * .006, 0], .036, .014, d), { mat: M.knit, col: p.mitten.map(v => v * .8), bone: b, k: .006 })
  })

  face(m, p, H, hr, neck)
  p.dress?.(m, { p, H, hr, neck, hipY, chest, w, knee, spine, sh, el, wr })
  if (p.broom) broom(m, p.bind, p.broom)
  m.anchors = { hipY, knee, ank, neck, H, hr, arm: p.arm, leg: p.leg, shoulder: p.shoulder, height: H + hr }
  return m
}

/** Eyes high and wide, a big nose, brows that do the acting, a mouth mid-shout. */
function face(m, p, H, r, neck) {
  const L = m.layer(.0078, 'body'), head = 'head', s0 = p.skin, z = v => -r * v
  const tone = (q, g) => {
    const cheek = Math.exp(-((abs(q[0]) - r * .52) ** 2 + (q[1] - H + r * .22) ** 2) / (r * r * .055)) * (q[2] < 0 ? 1 : 0), nose = Math.exp(-(q[0] ** 2 + (q[1] - H + r * .06) ** 2) / (r * r * .03)) * (q[2] < -r * .95 ? 1 : 0)
    let c = mixc(s0, C.blush, clamp(cheek * .62 + nose * .55))
    if (p.freckles && q[2] < 0 && abs(q[1] - H + r * .12) < r * .2 && noise3(q[0] * 190, q[1] * 190, 3) > .52) c = mixc(c, hex(0xa65a38), .55)
    return c
  }
  const o = { mat: M.skin, col: tone, bone: head }, jawB = q => { const t = clamp((H - r * .30 - q[1]) / (r * .28)) * clamp(-q[2] / (r * .4)); return [[head, 1 - t], ['jaw', t]] }
  L.add(limb([0, neck - .05, .012], [0, H - r * .4, .01], r * .36, r * .36), { ...o, k: .03 })
  L.add(ball([0, H + r * .10, 0], [r * .93, r * .96, r * .95]), { ...o, k: .03 })
  L.add(ball([0, H - r * .38, z(.20)], [r * .74, r * .60, r * .70]), { ...o, bone: jawB, k: .06 })
  L.add(ball([0, H - r * .84, z(.50)], [r * .30, r * .20, r * .24]), { ...o, bone: jawB, k: .05 })
  two(s => {
    L.add(ball([s * r * .52, H - r * .26, z(.62)], [r * .28, r * .24, r * .24]), { ...o, k: .04 })
    if (!p.hideEars) L.add(ball([s * r * .95, H - r * .08, r * .05], [r * .12, r * .22, r * .17]), { ...o, k: .015 })
    L.cut(ball([s * r * .37, H + r * .10, z(1.02)], [r * .245, r * .235, r * .20]), { k: .012 })
  })
  L.add(ball([0, H - r * .07, z(1.0)], [p.nose * 1.0, p.nose * .92, p.nose * 1.15]), { ...o, k: .022 })
  L.add(limb([0, H + r * .22, z(.86)], [0, H - r * .03, z(.98)], p.nose * .5, p.nose * .75), { ...o, k: .025 })
  if (p.mouth === 'grin') {
    // Corners up and top teeth showing; the jaw does the rest when she shouts.
    const lips = q => q[2] < z(.74) && q[1] < H - r * .60 ? C.lip : C.mouth, o2 = { k: .010, mat: M.matte, col: lips, var: 0, uv: q => [q[0], q[1]] }
    L.cut(rope(bend([-r * .43, H - r * .36, z(.88)], [-r * .22, H - r * .60, z(.99)], [r * .22, H - r * .60, z(.99)], [r * .43, H - r * .36, z(.88)], 9), [.035, .07, .11, .135, .145, .145, .135, .11, .07, .035].map(k => k * r), 1), o2)
    L.cut(ball([0, H - r * .55, z(.96)], [r * .25, r * .15, r * .30]), o2)
    const t = m.layer(.0068, 'teeth')
    t.add(rope(bend([-r * .33, H - r * .385, z(.80)], [-r * .15, H - r * .475, z(.875)], [r * .15, H - r * .475, z(.875)], [r * .33, H - r * .385, z(.80)], 7), Array(8).fill(r * .062)), { mat: M.tooth, col: C.tooth, bone: head })
    t.add(ball([0, H - r * .68, z(.66)], [r * .20, r * .07, r * .14]), { mat: M.skin, col: hex(0xc2505a), bone: 'jaw' })
  } else if (p.mouth === 'shout' || p.mouth === 'laugh') {
    const wide = p.mouth === 'laugh' ? .40 : .34, tall = p.mouth === 'laugh' ? .20 : .25
    L.cut(ball([0, H - r * .52, z(.98)], [r * wide, r * tall, r * .34]), { k: .010, mat: M.matte, col: q => q[2] < z(.72) && abs(q[1] - H + r * .52) > r * tall * .75 ? C.lip : C.mouth, var: 0, uv: q => [q[0], q[1]] })
    const t = m.layer(.0068, 'teeth')
    t.add(ball([0, H - r * .37, z(.80)], [r * wide * .82, r * .085, r * .12]), { mat: M.tooth, col: C.tooth, bone: head })
    t.add(ball([0, H - r * .69, z(.66)], [r * wide * .58, r * .07, r * .14]), { mat: M.skin, col: hex(0xc2505a), bone: 'jaw' })
  } else {
    L.cut(rope(bend([-r * .28, H - r * .47, z(.93)], [-r * .1, H - r * .54, z(1.0)], [r * .1, H - r * .54, z(1.0)], [r * .28, H - r * .47, z(.93)], 5), Array(6).fill(r * .035)), { k: .010, mat: M.matte, col: C.lip, var: 0, uv: q => [q[0], q[1]] })
  }
  const E = m.layer(.0060, 'eyes')
  two(s => {
    const c = [s * r * .355, H + r * .10, z(.745)], R = r * .235, look = [s * .02 - s * .10, -.05, -1], ll = Math.hypot(...look)
    E.add(ball(c, R), { mat: M.eye, bone: head, col: (q, g) => { const d = [0, 1, 2].map(i => (q[i] - c[i]) / R), a = Math.acos(clamp((d[0] * look[0] + d[1] * look[1] + d[2] * look[2]) / ll, -1, 1)); const hi = Math.hypot(d[0] - look[0] - .16, d[1] - look[1] - .22); return hi < .13 ? [1, 1, 1] : a < .23 ? C.black : a < .47 ? mixc(p.eye, C.black, clamp((a - .37) * 5) * .7) : C.white } })
    const lid = m.layer(.0066, 'lids')
    lid.add(ball([c[0], c[1] + r * .015, c[2] + r * .012], R * 1.13), { mat: M.skin, col: p.skin.map(v => v * .92), bone: 'lids' })
    lid.cut(box([c[0], c[1] - R * (p.lids ?? .42) - R, c[2]], [R * 3, R * 1.55, R * 3], .001), { k: .004 })
  })
  const B = m.layer(.0068, 'brows'), fierce = p.fierce ?? .5
  two(s => B.add(rope([[s * r * .13, H + r * (.42 - .16 * fierce), z(.98)], [s * r * .36, H + r * (.47), z(.93)], [s * r * .60, H + r * (.40 + .06 * fierce), z(.74)]], [r * .062, r * .075 * (p.browy ?? 1), r * .035]), { mat: M.hair, col: p.brow, bone: s < 0 ? 'browL' : 'browR' }))
}

export function broom(m, bind, size = 1) {
  m.bone('broom', [0, 0, 0])
  const g = 'broom', b = { bone: 'broom' }, R = .098 * size
  const L = m.layer(.0105, g)
  L.add(limb([0, .30, 0], [0, 1.36, 0], .0205, .0185), { mat: M.wood, col: C.pole, k: .004, ...b })
  L.add(turn([0, 0, 0], [[.052, .235], [.060, .26], [.056, .30], [.034, .335], [.026, .345]], .006), { mat: M.knit, col: bind, k: .006, ...b })
  L.add(ring([0, .245, 0], .052, .010), { mat: M.straw, col: C.straw, k: .003, ...b })
  L.add(ring([0, .325, 0], .032, .009), { mat: M.knit, col: C.fleece, k: .003, ...b })
  const S = m.layer(.0098, g)
  S.add(rough(turn([0, 0, 0], [[R * 1.16, .006], [R * 1.22, .03], [R * 1.05, .10], [R * .78, .18], [R * .54, .245]], .004), (q, uv) => { const a = atan2(q[0], q[2]), t = clamp((.25 - q[1]) / .25); return t * .012 * (sin(a * 23) * .5 + noise3(a * 9, q[1] * 6, 1) * .9) - (q[1] < .04 ? .012 * (noise3(q[0] * 60, 2, q[2] * 60) * .5 + .5) : 0) }), { mat: M.straw, col: (q) => mixc(C.straw, hex(0xb98a48), clamp(noise3(q[0] * 50, q[1] * 5, q[2] * 50) * .5 + .3)), ...b })
}

// ---- Things people wear.
const fluff = (s, a = .008, f = 60) => rough(s, q => a * noise3(q[0] * f, q[1] * f, q[2] * f))
export const wear = {
  scarf: (col, trim) => (m, k) => {
    const L = m.layer(.0105), y = k.neck + .015
    L.add(fluff(ring([0, y, .004], k.hr * .60, k.hr * .24, [0, 1, .12], 1, 1), .006, 34), { mat: M.knit, col, bone: 'chest', k: .02 })
    L.add(fluff(ring([.004, y + k.hr * .22, -.004], k.hr * .55, k.hr * .19, [.1, 1, -.1]), .006, 34), { mat: M.knit, col, bone: q => [['chest', .6], ['head', .4]], k: .02 })
    // The tail flies out behind on its own three bones.
    const a = [[-.06, y, k.w * .75], [-.075, y - .13, k.w * 1.14], [-.085, y - .27, k.w * 1.24], [-.09, y - .41, k.w * 1.24]]
    m.bone('tail1', a[0], 'chest').bone('tail2', a[1], 'tail1').bone('tail3', a[2], 'tail2')
    const T = m.layer(.0105)
    T.add(rope(a, [.050, .054, .058, .062], .34), { mat: M.knit, col: (q, g, uv, t) => trim && t > .62 && t < .86 && abs(sin(q[0] * 90) * cos(q[1] * 90)) > .45 ? trim : col, bone: (q) => { const t = clamp((a[0][1] - q[1]) / .41) * 3; return t < .5 ? [['chest', .5 - t], ['tail1', .5 + t]] : t < 1.5 ? [['tail1', 1.5 - t], ['tail2', t - .5]] : [['tail2', Math.max(0, 2.5 - t)], ['tail3', t - 1.5]] } })
    for (let i = 0; i < 7; i++) T.add(limb([-.09 - .054 + i * .018, y - .44, k.w * 1.24], [-.09 - .058 + i * .0195, y - .53, k.w * 1.26], .0085, .007), { mat: M.knit, col, bone: 'tail3', k: .008 })
  },
  braid: col => (m, k) => {
    const { H, hr: r } = k, L = m.layer(.0098)
    const strand = (q, uv) => .009 * sin(uv[0] * 120 + noise3(q[0] * 9, q[1] * 9, q[2] * 9) * 5) + .010 * noise3(q[0] * 16, q[1] * 16, q[2] * 16)
    const o = { mat: M.hair, col, bone: 'head', k: .02 }
    L.add(rough(ball([0, H + r * .20, r * .10], [r * 1.10, r * 1.05, r * 1.10]), strand), o)
    L.cut(ball([0, H - r * .22, -r * .92], [r * .90, r * .84, r * .86]), { k: .02 })
    // Loose locks, swept back as if she has never once stood still.
    const locks = [[-.5, .82, -.72, -1.12, .62, .05], [.0, 1.0, -.78, -.42, 1.16, .35], [.55, .80, -.70, 1.12, .66, .1], [.2, 1.08, -.5, .52, 1.2, .8], [-.3, 1.05, -.5, -.62, 1.16, .8], [-.95, .3, -.4, -1.32, -.25, .1], [.95, .3, -.4, 1.34, -.25, .1], [-.98, .1, .1, -1.38, .1, .7], [.98, .1, .1, 1.4, .15, .7], [.5, .9, .5, .7, .85, 1.4], [-.5, .9, .5, -.72, .8, 1.4]]
    for (const [x, y, z, X, Y, Z] of locks) { const a = [x * r, H + y * r, z * r], d = [X * r, H + Y * r, Z * r]; L.add(rope(bend(a, [mix(x, X, .4) * r, H + (mix(y, Y, .4) + .22) * r, mix(z, Z, .3) * r], [mix(x, X, .8) * r, H + (Y + .12) * r, mix(z, Z, .8) * r], d, 5), [.036, .034, .029, .022, .015, .008].map(v => v * r / .175)), { ...o, k: .022 }) }
    // Three braid bones down the back.
    const b0 = [r * .10, H - r * .15, r * 1.05], b = [0, 1, 2, 3].map(i => [b0[0] + .012 * i, b0[1] - i * .125, b0[2] + .035 + .012 * i])
    m.bone('braid1', b[0], 'head').bone('braid2', b[1], 'braid1').bone('braid3', b[2], 'braid2')
    const B = m.layer(.0098), along = q => { const t = clamp((b[0][1] - q[1]) / .375) * 3; return t < .5 ? [['head', .5 - t], ['braid1', .5 + t]] : t < 1.5 ? [['braid1', 1.5 - t], ['braid2', t - .5]] : [['braid2', Math.max(0, 2.5 - t)], ['braid3', t - 1.5]] }
    for (let i = 0; i < 9; i++) { const t = i / 8, s = i % 2 ? 1 : -1, y = b[0][1] - t * .33, x = b[0][0] + .036 * t, z = b[0][2] + .035 + t * .036, R = mix(.056, .040, t); B.add(rough(limb([x + s * R * .75, y + .030, z - .006], [x - s * R * .45, y - .034, z + .012], R * .82, R * .58), strand), { mat: M.hair, col, bone: along, k: .010 }) }
    const e = [b[3][0], b[3][1] + .02, b[3][2]]
    B.add(ring(e, .026, .012), { mat: M.knit, col: C.red, bone: 'braid3', k: .004 })
    B.add(rough(limb([e[0], e[1] - .02, e[2]], [e[0] + .01, e[1] - .12, e[2] + .02], .036, .012), strand), { mat: M.hair, col, bone: 'braid3', k: .012 })
  },
  bobble: (col, trim, pom) => (m, k) => {
    const { H, hr: r } = k, L = m.layer(.0098), tilt = .12 * r
    L.add(ball([0, H + r * .42, tilt], [r * 1.09, r * .92, r * 1.12]), { mat: M.knit, col: (q, g, uv) => { const row = Math.floor((q[1] - H) / .024), c = Math.floor(atan2(q[0], q[2]) * 9.5); return row % 4 === 0 ? trim : row % 4 === 2 && (c & 1) ? trim : col }, bone: 'head', k: .02 })
    L.cut(box([0, H - r * .52, 0], [r * 2, r * .84, r * 2], .004), { k: .006 })
    L.add(fluff(ring([0, H + r * .37, tilt * .6], r * .99, r * .155, [0, 1, .06], 1, 1.03), .004, 40), { mat: M.knit, col: trim, bone: 'head', k: .012 })
    m.bone('pom', [0, H + r * 1.32, tilt * 1.4], 'head')
    L.add(fluff(ball([0, H + r * 1.52, tilt * 1.6], r * .34), .016, 48), { mat: M.fur, col: pom, bone: 'pom', k: .010 })
  },
  trapper: (col, fur) => (m, k) => {
    const { H, hr: r } = k, L = m.layer(.0098)
    L.add(ball([0, H + r * .42, r * .06], [r * 1.10, r * .86, r * 1.12]), { mat: M.leather, col, bone: 'head', k: .02 })
    L.cut(box([0, H - r * .55, 0], [r * 2, r * .84, r * 2], .004), { k: .006 })
    L.add(fluff(box([0, H + r * .52, -r * 1.02], [r * .74, r * .28, r * .16], r * .14, 0, .12), .014, 42), { mat: M.fur, col: fur, bone: 'head', k: .02 })
    m.bone('pom', [0, H + r * .2, 0], 'head')
    two(s => L.add(fluff(box([s * r * 1.12, H - r * .12, r * .10], [r * .16, r * .58, r * .38], r * .14), .014, 42), { mat: M.fur, col: fur, bone: q => { const t = clamp((H + r * .2 - q[1]) / (r * .6)); return [['head', 1 - t * .7], ['pom', t * .7]] }, k: .02 }))
    L.add(fluff(box([0, H + r * .1, r * 1.10], [r * .85, r * .42, r * .14], r * .13), .014, 42), { mat: M.fur, col: fur, bone: 'head', k: .02 })
  },
  cap: (col, brim = 1) => (m, k) => {
    const { H, hr: r } = k, L = m.layer(.0098)
    L.add(ball([0, H + r * .62, r * .10], [r * 1.12, r * .50, r * 1.20]), { mat: M.tweed, col, bone: 'head', k: .03 })
    L.add(ball([0, H + r * .48, -r * .95], [r * .72, r * .09, r * .46 * brim]), { mat: M.tweed, col: col.map(v => v * .85), bone: 'head', k: .02 })
    L.cut(ball([0, H + r * .02, 0], [r * .99, r * .70, r * .99]), { k: .01 })
  },
  hairline: (col, o = {}) => (m, k) => { // a plain head of hair under a hat
    const { H, hr: r } = k, L = m.layer(.0105), curl = o.curl ?? .012
    L.add(rough(ball([0, H + r * (o.up ?? .12), r * .16], [r * (o.wide ?? 1.07), r * (o.tall ?? 1.02), r * 1.04]), q => curl * noise3(q[0] * 34, q[1] * 34, q[2] * 34) * 1.4), { mat: M.hair, col, bone: 'head', k: .02 })
    L.cut(ball([0, H - r * .28, -r * .86], [r * (o.open ?? .93), r * .92, r * .88]), { k: .02 })
  },
  bun: col => (m, k) => {
    const { H, hr: r } = k, L = m.layer(.0098), st = (q, uv) => .006 * sin(atan2(q[0], q[1] - H) * 26) + .005 * noise3(q[0] * 30, q[1] * 30, q[2] * 30)
    L.add(rough(ball([0, H + r * .16, r * .12], [r * 1.06, r * 1.0, r * 1.05]), st), { mat: M.hair, col, bone: 'head', k: .02 })
    L.cut(ball([0, H - r * .24, -r * .88], [r * .92, r * .90, r * .88]), { k: .02 })
    m.bone('pom', [0, H + r * 1.0, r * .35], 'head')
    L.add(rough(ball([0, H + r * 1.28, r * .42], [r * .46, r * .42, r * .46]), (q) => .007 * sin(atan2(q[0], q[2] - r * .42) * 7 + q[1] * 90)), { mat: M.hair, col, bone: 'pom', k: .012 })
    L.add(rope(bend([-r * .7, H + r * .8, -r * .3], [-r * .95, H + r * 1.1, -r * .3], [-r * 1.15, H + r * .9, r * .1], [-r * 1.3, H + r * 1.05, r * .3], 4), [.016, .013, .011, .008, .005]), { mat: M.hair, col, bone: 'head', k: .012 })
  },
  glasses: (m, k) => {
    const { H, hr: r } = k, L = m.layer(.0052, 'specs')
    two(s => { L.add(ring([s * r * .37, H + r * .08, -r * 1.05], r * .27, r * .030, [0, 0, 1]), { mat: M.iron, col: hex(0xb7a27a), bone: 'head', k: .004 }); L.add(limb([s * r * .64, H + r * .10, -r * 1.0], [s * r * 1.0, H + r * .08, -r * .1], .0045, .0045), { mat: M.iron, col: hex(0xb7a27a), bone: 'head', k: .004 }) })
    L.add(limb([-r * .11, H + r * .10, -r * 1.06], [r * .11, H + r * .10, -r * 1.06], .0045, .0045), { mat: M.iron, col: hex(0xb7a27a), bone: 'head', k: .004 })
  },
  beard: (col, long = .8, moust = true) => (m, k) => {
    const { H, hr: r } = k, L = m.layer(.0098), curl = q => .016 * noise3(q[0] * 26, q[1] * 15, q[2] * 26) + .008 * sin(q[0] * 130 + q[1] * 20)
    const jb = q => { const t = clamp((H - r * .4 - q[1]) / (r * .5)); return [['head', 1 - t], ['jaw', t]] }
    L.add(rough(ball([0, H - r * (.62 + long * .30), -r * .50], [r * .86, r * (.52 + long * .46), r * .56]), curl), { mat: M.hair, col, bone: jb, k: .05 })
    two(s => L.add(rough(limb([s * r * .86, H + r * .10, -r * .22], [s * r * .62, H - r * .55, -r * .45], r * .16, r * .30), curl), { mat: M.hair, col, bone: 'head', k: .05 }))
    L.cut(ball([0, H - r * .50, -r * 1.12], [r * .36, r * .25, r * .50]), { k: .02 })
    if (moust) wear.moustache(col, .8)(m, k)
  },
  moustache: (col, big = 1) => (m, k) => {
    const { H, hr: r } = k, L = m.layer(.0088)
    two(s => L.add(rope(bend([s * r * .03, H - r * .24, -r * 1.06], [s * r * .22, H - r * .26, -r * 1.12], [s * r * .42 * big, H - r * .44, -r * .98], [s * r * .66 * big, H - r * .30, -r * .82], 5), [.026, .036, .034, .027, .017, .006].map(v => v * r / .175)), { mat: M.hair, col, bone: 'head', k: .012 }))
  },
  shawl: (col, fringe) => (m, k) => {
    const L = m.layer(.0125), y = k.neck
    const drape = q => { const t = clamp((y - .05 - q[1]) / .2), s = clamp((abs(q[0]) - k.p.shoulder * .7) / .09); return [['chest', 1 - t * .5 * s], [q[0] < 0 ? 'armL' : 'armR', t * .5 * s]] }
    L.add(rough(skirt([0, 0, .01], y + .02, y - .27, k.hr * .62, k.w + .15, 11, .012, .015, .92), q => .003 * noise3(q[0] * 40, q[1] * 40, q[2] * 40)), { mat: M.knit, col, bone: drape })
    L.add(fluff(ring([0, y + .012, 0], k.hr * .60, k.hr * .23, [0, 1, .1]), .006, 34), { mat: M.knit, col, bone: 'chest', k: .03 })
    for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2, R = k.w + .150, x = sin(a) * R, z = cos(a) * R * .92 + .01; L.add(limb([x * .99, y - .255, z * .99], [x * 1.03, y - .335, z * 1.03], .0085, .006), { mat: M.knit, col: fringe, bone: drape, k: .006 }) }
  },
}
export { C as palette, two, fluff }
