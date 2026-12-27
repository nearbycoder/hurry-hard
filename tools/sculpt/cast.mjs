import { M } from '../../docs/play/js/gfx/solid.js'
import { person, wear, palette as P, fluff, two, broom } from './people.mjs'
import { Model, ball, bend, box, clamp, hex, limb, mix, mixc, noise3, ring, rope, rough, skirt, turn } from './sdf.mjs'

const { sin, atan2, PI } = Math
const all = (...fs) => (m, k) => fs.forEach(f => f(m, k))
const grey = hex(0xc9c8c6), copper = hex(0xb8481c)

export const people = {
  una: () => person('una', {
    leg: .60, torso: .42, head: .182, skin: hex(0xf3bda0), freckles: true, eye: hex(0x3f93c4), brow: hex(0x7c2f12), fierce: .12, lids: .25, nose: .028, mouth: 'grin',
    coat: hex(0x3d5878), tails: .13, belt: true, buttons: true, trouser: hex(0xa39a8b), skirt: { col: hex(0x71394a), wide: .245, folds: 10 },
    dress: all(wear.scarf(hex(0xb52a35), P.fleece), wear.braid(copper)),
  }),
  gran: () => person('gran', {
    leg: .42, torso: .36, arm: .38, girth: .165, belly: .05, head: .170, headUp: .16, skin: hex(0xefb79d), eye: hex(0x5a86a8), brow: hex(0xc4c2bf), fierce: .9, nose: .036, mouth: 'shout', lids: .40,
    coat: hex(0x5d4668), cuffs: hex(0x8f8490), mitten: hex(0x7c7480), trouser: hex(0x54495a), trouserMat: M.knit, skirt: { col: hex(0x5a3a63), hem: .10, wide: .30, folds: 12, trim: hex(0x8f6aa0) },
    dress: all(wear.shawl(hex(0x7a49a5), hex(0xa98fc0)), wear.bun(grey), wear.glasses),
  }),
  pip: () => person('pip', {
    leg: .36, torso: .29, arm: .29, shoulder: .125, hip: .075, girth: .120, limb: .86, head: .168, headUp: .165, foot: .86, skin: hex(0xf6c0a2), freckles: true, eye: hex(0x4e9a57), brow: hex(0xb8772a), fierce: .8, nose: .024, lids: .26,
    coat: hex(0x4f6f3c), tails: .07, belt: true, trouser: hex(0x6f6455), mitten: hex(0x6b6250), broom: .84,
    dress: all(wear.scarf(hex(0xa62c36)), wear.hairline(hex(0xd99a3c), { curl: .02 }), wear.trapper(hex(0x7d6a50), hex(0xe4d8c4))),
  }),
  dot: () => person('dot', {
    leg: .33, torso: .28, arm: .28, shoulder: .120, hip: .072, girth: .122, limb: .84, head: .168, headUp: .165, foot: .84, skin: hex(0xe9aa86), eye: hex(0x7a4d28), brow: hex(0x5e2f16), fierce: .55, nose: .023, lids: .24, mouth: 'laugh',
    coat: hex(0xe0a526), coatMat: M.matte, tails: .09, hem: false, cuffs: hex(0xd29a22), buttons: true, trouser: hex(0x5e4b42), mitten: hex(0x8d3c33), broom: .84,
    dress: all(wear.scarf(hex(0xb03238)), wear.hairline(hex(0x8a3f1c), { curl: .03, wide: 1.2, up: -.05 }), wear.bobble(hex(0xb5323c), hex(0xefe4d0), hex(0xc88343))),
  }),
  vicar: () => person('vicar', {
    leg: .82, torso: .55, arm: .56, shoulder: .150, girth: .128, head: .160, headUp: .24, limb: .86, skin: hex(0xefb9a2), eye: hex(0x53708a), brow: hex(0x4a3a30), fierce: .15, nose: .038, mouth: 'laugh', lids: .32,
    coat: hex(0x23242a), cuffs: hex(0x2b2c33), mitten: hex(0x3d3a3c), trouser: hex(0x2b2b30), trouserMat: M.tweed, skirt: { col: hex(0x212228), hem: .17, wide: .25, folds: 8 }, buttons: true,
    dress: all((m, k) => { const L = m.layer(.0085); L.add(ring([0, k.neck + .005, 0], .070, .019), { mat: M.matte, col: P.white, bone: 'chest' }) }, stole, nightcap),
  }),
  anders: () => person('anders', {
    leg: .74, torso: .60, arm: .62, shoulder: .250, hip: .125, girth: .235, belly: .07, limb: 1.42, head: .205, headUp: .225, foot: 1.32, skin: hex(0xe9a184), eye: hex(0x4d7a94), brow: hex(0x6b5a4a), browy: 1.5, fierce: 1, nose: .052, mouth: 'shout', lids: .42,
    coat: hex(0xe6dcc8), coatMat: M.nordic, sleeveMat: M.nordic, tails: .06, cuffs: hex(0xd8ccb4), mitten: hex(0x5a4034), trouser: hex(0x3d3b3f), trouserMat: M.tweed, broom: 1.22,
    dress: all(gilet(hex(0x6e3a2c)), wear.beard(hex(0x776556), 1.0), wear.hairline(hex(0x776556), { up: .02 }), wear.bobble(hex(0xa83440), hex(0xefe6d6), hex(0xb98a56))),
  }),
  post: () => person('post', {
    leg: .56, torso: .43, arm: .43, girth: .160, belly: .02, head: .176, skin: hex(0xecae92), eye: hex(0x64727c), brow: hex(0x8a4522), fierce: 1, nose: .030, mouth: 'set', lids: .54,
    coat: hex(0x2f3a52), tails: .15, hem: hex(0x3a4660), cuffs: hex(0x414d68), buttons: true, belt: true, trouser: hex(0x3c3d45), skirt: { col: hex(0x74333a), wide: .22, folds: 8 }, mitten: hex(0x3a3436),
    dress: all(wear.scarf(hex(0xa3303a)), wear.hairline(hex(0xa5522a), { curl: .045, wide: 1.2, up: .02 }), postcap, satchel),
  }),
  olaf: () => person('olaf', {
    leg: .54, torso: .48, arm: .46, shoulder: .195, hip: .11, girth: .205, belly: .11, limb: 1.12, head: .182, skin: hex(0xe8a486), eye: hex(0x5a4a34), brow: hex(0x4f3424), browy: 1.3, fierce: .1, nose: .046, mouth: 'laugh', lids: .52,
    coat: hex(0x7a7062), tails: .05, hem: false, cuffs: hex(0x93897a), belt: true, trouser: hex(0x4a453f), trouserMat: M.tweed, mitten: hex(0x4b3c34),
    dress: all(wear.scarf(hex(0x9d3b34)), wear.hairline(hex(0x5e4030), {}), wear.moustache(hex(0x59382a), 1.35), wear.cap(hex(0x6d6250)), gilet(hex(0x4c4a3f))),
  }),
  morven: () => person('morven', {
    leg: .46, torso: .40, arm: .40, girth: .185, belly: .08, head: .176, headUp: .17, skin: hex(0xf0b49c), eye: hex(0x57808c), brow: hex(0xbdb9b2), fierce: .2, nose: .034, mouth: 'laugh', lids: .46,
    coat: hex(0xb98a2c), coatMat: M.knit, tails: .10, hem: hex(0xe6d3a8), cuffs: hex(0xc99a3c), mitten: hex(0x6c5f58), trouser: hex(0x5a4a44), skirt: { col: hex(0x7a3440), hem: .16, wide: .275, folds: 11 },
    dress: all(wear.hairline(grey, { curl: .055, wide: 1.22, up: .20, tall: 1.15 })),
  }),
  tam: () => person('tam', {
    leg: .58, torso: .46, arm: .46, shoulder: .180, girth: .170, belly: .04, head: .178, skin: hex(0xe8aa8e), eye: hex(0x4b6b86), brow: hex(0xcfcac2), browy: 1.4, fierce: .3, nose: .044, mouth: 'laugh', lids: .5,
    coat: hex(0x2c3850), tails: .16, hem: hex(0x34405a), cuffs: hex(0x3a4662), buttons: true, trouser: hex(0x44413c), trouserMat: M.tweed, mitten: hex(0x54463c),
    dress: all(wear.scarf(hex(0xb8a880)), wear.hairline(grey, {}), wear.beard(hex(0xd6d3cd), .55), wear.cap(hex(0x5c5344))),
  }),
  // The rest of both villages. Their woollens are re-dyed per person.
  wife: () => person('wife', {
    leg: .53, torso: .42, arm: .42, girth: .168, belly: .03, head: .175, skin: hex(0xeeb294), eye: hex(0x4a7f86), brow: hex(0x5b3a26), fierce: .5, nose: .030, mouth: 'shout', lids: .34,
    coat: hex(0x9a4a4a), coatMat: M.knit, tails: .10, belt: true, trouser: hex(0x5e564e), skirt: { col: hex(0x4b5566), wide: .26, folds: 10, hem: .22 }, mitten: hex(0x7d5a44),
    dress: all(wear.scarf(hex(0xc7a247)), headscarf(hex(0xb5674a))),
  }),
  lad: () => person('lad', {
    leg: .66, torso: .47, arm: .48, shoulder: .180, girth: .150, head: .176, skin: hex(0xeaa98b), eye: hex(0x4b6f3c), brow: hex(0x3c2a1e), fierce: .7, nose: .038, mouth: 'shout', lids: .36,
    coat: hex(0x5a7a86), coatMat: M.nordic, sleeveMat: M.nordic, tails: .07, hem: false, cuffs: hex(0x7c98a2), trouser: hex(0x4c443c), trouserMat: M.tweed,
    dress: all(wear.scarf(hex(0x8d3a3a)), wear.hairline(hex(0x3f2a1c), {}), wear.bobble(hex(0x3f5f7c), hex(0xe9e0cc), hex(0xd9cbb0))),
  }),
  elder: () => person('elder', {
    leg: .56, torso: .44, arm: .46, shoulder: .178, girth: .165, belly: .05, head: .178, skin: hex(0xe3a287), eye: hex(0x5b6b78), brow: hex(0xc9c3b8), browy: 1.4, fierce: .6, nose: .048, mouth: 'shout', lids: .46,
    coat: hex(0x6d5a44), tails: .15, hem: false, cuffs: hex(0x80705a), buttons: true, trouser: hex(0x3f3d3b), trouserMat: M.tweed,
    dress: all(wear.scarf(hex(0x4e7a5c)), wear.hairline(hex(0xb9b4ab), {}), wear.beard(hex(0xc9c5bd), .9), wear.cap(hex(0x7a6a4c))),
  }),
}

function stole(m, k) {
  const y = k.neck - .01, L = m.layer(.0105), col = hex(0xc9bfae), trim = hex(0x6a6d86)
  L.add(fluff(ring([0, y, 0], k.hr * .60, .034, [0, 1, .15]), .006, 34), { mat: M.knit, col, bone: 'chest', k: .02 })
  const paint = (q, g, uv, t) => t > .7 && (t * 24 | 0) % 2 ? trim : col
  L.add(rope([[-.06, y - .02, -.10], [-.065, y - .2, -.145], [-.07, y - .46, -.155]], [.044, .046, .050], .34), { mat: M.knit, col: paint, bone: 'chest' })
  m.bone('tail1', [.03, y, .12], 'chest').bone('tail2', [.035, y - .16, .15], 'tail1').bone('tail3', [.04, y - .32, .16], 'tail2')
  L.add(rope([[.03, y, .115], [.035, y - .16, .152], [.04, y - .32, .165], [.045, y - .5, .165]], [.044, .046, .05, .054], .34), { mat: M.knit, col: paint, bone: q => { const t = clamp((y - q[1]) / .48) * 3; return t < 1 ? [['chest', 1 - t], ['tail1', t]] : t < 2 ? [['tail1', 2 - t], ['tail2', t - 1]] : [['tail2', 3 - t], ['tail3', t - 2]] } })
}
function nightcap(m, k) {
  wear.hairline(hex(0x8c8478), { up: .04 })(m, k)
  const { H, hr: r } = k, a = hex(0xe9e4d6), b = hex(0xaab0c0), L = m.layer(.0092)
  const paint = (q, g, uv, t) => ((t ?? 0) * 14 | 0) % 2 ? b : a
  L.add(ball([0, H + r * .52, r * .1], [r * 1.02, r * .8, r * 1.05]), { mat: M.knit, col: (q) => ((q[1] - H) / .026 | 0) % 2 ? b : a, bone: 'head', k: .03 })
  L.cut(box([0, H - r * .45, 0], [r * 2, r * .82, r * 2], .004), { k: .006 })
  L.add(ring([0, H + r * .40, r * .06], r * .93, r * .13, [0, 1, .05]), { mat: M.knit, col: a, bone: 'head', k: .01 })
  m.bone('pom', [0, H + r * 1.2, r * .3], 'head')
  const pts = bend([0, H + r * 1.0, r * .2], [0, H + r * 1.9, r * .6], [-.02, H + r * 1.7, r * 1.7], [-.03, H + r * .7, r * 2.0], 7)
  L.add(rope(pts, [.10, .09, .078, .064, .050, .038, .028, .018]), { mat: M.knit, col: paint, bone: (q) => { const t = clamp((q[2] - r * .3) / (r * .8)); return [['head', 1 - t], ['pom', t]] }, k: .04 })
  L.add(fluff(ball(pts.at(-1), .034), .010, 60), { mat: M.fur, col: a, bone: 'pom', k: .006 })
}
function gilet(col) {
  return (m, k) => {
    const L = m.layer(.0125), top = k.neck - .07, low = k.hipY + .02, w = k.w, b = k.p.belly
    L.add(rough(limb([0, low + .05, .012], [0, top - .02, .012], w * 1.09 + b * .55, w * 1.03), q => .006 * noise3(q[0] * 30, q[1] * 30, q[2] * 30)), { mat: M.leather, col, bone: q => { const t = clamp((q[1] - k.hipY) / (k.chest - k.hipY)); return [['spine', 1 - t], ['chest', t]] }, k: .02 })
    L.cut(limb([0, low - .1, -w * 1.6 - b], [0, top + .25, -w * 1.25], w * .75, w * .62), { k: .02 })
    two(s => L.cut(ball(k.sh(s).map((v, i) => i === 0 ? v * 1.12 : v), .115 * k.p.limb), { k: .015 }))
    L.cut(box([0, low - .16, 0], [1, .12, 1], .002), { k: .01 })
    L.cut(ball([0, k.neck + .03, 0], k.hr * .8), { k: .02 })
  }
}
function postcap(m, k) {
  const { H, hr: r } = k, L = m.layer(.0092), navy = hex(0x27324a)
  L.add(turn([0, H + r * .56, r * .04], [[r * 1.02, 0], [r * 1.06, r * .22], [r * 1.24, r * .44], [r * 1.18, r * .56], [r * .3, r * .62]], .008), { mat: M.tweed, col: navy, bone: 'head', k: .02 })
  L.add(ball([0, H + r * .52, -r * .95], [r * .72, r * .06, r * .42]), { mat: M.lacquer, col: hex(0x15171d), bone: 'head', k: .008 })
  L.add(ring([0, H + r * .60, r * .04], r * 1.03, .010), { mat: M.lacquer, col: hex(0xa3303a), bone: 'head', k: .004 })
  L.add(ball([0, H + r * .80, -r * 1.10], [.026, .024, .012]), { mat: M.bronze, col: P.buckle, bone: 'head', k: .003 })
}
function satchel(m, k) {
  const L = m.layer(.0105), y = k.hipY - .01, x = k.w + .075, col = hex(0x7a4a2c)
  L.add(box([x, y, .02], [.045, .095, .125], .022), { mat: M.leather, col, bone: 'hips', k: .01 })
  L.add(box([x + .034, y + .035, .02], [.020, .068, .130], .014), { mat: M.leather, col: col.map(v => v * .85), bone: 'hips', k: .006 })
  L.add(ball([x + .060, y - .02, .02], [.010, .018, .018]), { mat: M.bronze, col: P.buckle, bone: 'hips', k: .003 })
  L.add(rope(bend([x, y + .08, .09], [k.w * .9, k.chest + .05, k.w * 1.25], [-.02, k.neck - .02, k.w * 1.1], [-k.p.shoulder * .72, k.neck - .015, .0], 8), Array(9).fill(.014), .5), { mat: M.leather, col, bone: q => { const t = clamp((q[1] - y - .08) / .2); return [['hips', 1 - t], ['chest', t]] }, k: .004 })
}
function headscarf(col) {
  return (m, k) => {
    const { H, hr: r } = k, L = m.layer(.0098)
    wear.hairline(hex(0x4d3020), { up: .10, wide: 1.0 })(m, k)
    L.add(rough(ball([0, H + r * .16, r * .14], [r * 1.12, r * 1.08, r * 1.12]), q => .006 * sin(q[1] * 60 + q[0] * 30)), { mat: M.tweed, col: (q) => sin(q[0] * 120) * sin(q[1] * 120) > .55 ? mixc(col, P.white, .7) : col, bone: 'head', k: .02 })
    L.cut(ball([0, H - r * .16, -r * .92], [r * .94, r * .96, r * .92]), { k: .02 })
    L.add(ball([0, H - r * .98, -r * .52], [.034, .026, .026]), { mat: M.tweed, col, bone: 'head', k: .02 })
    m.bone('pom', [0, H - r * .3, r * 1.05], 'head')
    L.add(limb([0, H - r * .3, r * 1.0], [0, H - r * 1.2, r * 1.35], .075, .018, .45), { mat: M.tweed, col, bone: 'pom', k: .03 })
  }
}

/** Bailiff. Four legs, two horns, one opinion. */
export function goat() {
  const m = new Model('goat'), wool = hex(0xf0ebde), hornC = hex(0x8b7355), hoof = hex(0x3a322c)
  m.bone('hips', [0, .60, .24]).bone('spine', [0, .62, 0], 'hips').bone('chest', [0, .63, -.22], 'spine').bone('head', [0, .86, -.40], 'chest')
  const legs = { armL: [-.095, .50, -.23], armR: [.095, .50, -.23], thighL: [-.10, .50, .25], thighR: [.10, .50, .25] }
  const low = { armL: 'foreL', armR: 'foreR', thighL: 'shinL', thighR: 'shinR' }
  for (const [n, p] of Object.entries(legs)) m.bone(n, p, n.startsWith('arm') ? 'chest' : 'hips').bone(low[n], [p[0], .27, p[2] + (n.startsWith('arm') ? 0 : .02)], n)
  m.bone('jaw', [0, .84, -.52], 'head').bone('earL', [-.08, .97, -.40], 'head').bone('earR', [.08, .97, -.40], 'head').bone('tail1', [0, .72, .40], 'hips')
  const shag = (a = .02) => q => a * noise3(q[0] * 24, q[1] * 9, q[2] * 24) + a * .6 * noise3(q[0] * 50, q[1] * 18, q[2] * 50)
  const along = q => { const t = clamp((.24 - q[2]) / .46); return t < .5 ? [['hips', 1 - t * 2], ['spine', t * 2]] : [['spine', 2 - t * 2], ['chest', t * 2 - 1]] }
  const B = m.layer(.0125), f = { mat: M.fur, col: wool, k: .06 }
  B.add(rough(limb([0, .61, .20], [0, .60, -.20], .175, .180), shag()), { ...f, bone: along })
  B.add(rough(ball([0, .52, .0], [.165, .15, .26]), shag(.03)), { ...f, bone: along })
  B.add(rough(limb([0, .66, -.24], [0, .88, -.38], .125, .092), shag()), { ...f, bone: q => { const t = clamp((q[1] - .66) / .2); return [['chest', 1 - t], ['head', t]] } })
  B.add(rough(limb([0, .70, .36], [0, .80, .46], .045, .055), shag(.026)), { ...f, bone: 'tail1', k: .03 })
  for (const [n, p] of Object.entries(legs)) {
    const lw = low[n], b = q => { const t = clamp((q[1] - .24) / .08); return [[n, t], [lw, 1 - t]] }, k = [p[0], .27, p[2] + (n.startsWith('arm') ? 0 : .02)]
    B.add(rough(limb([p[0], .52, p[2]], k, .088, .048), shag(.014)), { ...f, bone: b, k: .05 })
    B.add(limb(k, [p[0], .075, p[2]], .042, .032), { ...f, bone: b, k: .02 })
    B.add(limb([p[0], .055, p[2] - .004], [p[0], .022, p[2] - .012], .036, .044), { mat: M.leather, col: hoof, bone: lw, k: .006 })
  }
  const H = m.layer(.0085), h = { mat: M.fur, col: wool, bone: 'head', k: .03 }
  H.add(ball([0, .94, -.44], [.098, .102, .115]), h).add(limb([0, .92, -.50], [0, .855, -.655], .078, .056), h)
  H.add(ball([0, .862, -.69], [.050, .042, .036]), { ...h, col: hex(0xd9a99a), mat: M.skin })
  H.add(limb([0, .845, -.52], [0, .805, -.645], .046, .036), { ...h, bone: 'jaw' })
  H.add(rough(limb([0, .79, -.63], [0, .66, -.62], .036, .010), shag(.02)), { ...h, bone: 'jaw', k: .02 })
  two(s => {
    H.cut(ball([s * .080, .955, -.525], [.030, .026, .03]), { k: .01 })
    H.add(rope([[s * .08, .98, -.41], [s * .17, .965, -.40], [s * .245, .925, -.40]], [.024, .034, .014], .45), { ...h, bone: s < 0 ? 'earL' : 'earR', k: .015 })
    H.add(ball([s * .020, .868, -.722], [.008, .010, .008]), { mat: M.matte, col: hex(0x3a1c1a), bone: 'head', k: .002 })
    const horn = bend([s * .045, 1.02, -.42], [s * .10, 1.25, -.40], [s * .22, 1.24, -.18], [s * .20, 1.02, -.10], 9)
    H.add(rough(rope(horn, [.040, .038, .036, .033, .030, .026, .022, .018, .013, .008]), (q, uv) => .0035 * sin(uv[1] * 210)), { mat: M.wood, col: hornC, bone: 'head', k: .010 })
    const E = m.layer(.0062, 'eyes'), c = [s * .072, .955, -.520]
    E.add(ball(c, .029), { mat: M.eye, bone: 'head', col: (q) => { const d = q.map((v, i) => (v - c[i]) / .029); const f = -d[2] * .75 + d[0] * s * .65; return f > .45 && Math.abs(d[1]) < .22 ? P.black : f > .35 ? hex(0xd9a53a) : hex(0xf3ead6) } })
    const K = m.layer(.0070, 'lids'); K.add(limb([s * .035, .985, -.560], [s * .100, 1.000, -.505], .015, .020), { mat: M.fur, col: hex(0xcfc6b2), bone: 'head' })
  })
  const T = m.layer(.0068, 'teeth'); T.add(box([0, .838, -.690], [.026, .012, .008], .004), { mat: M.tooth, col: P.tooth, bone: 'head' })
  const S = m.layer(.0105); S.add(fluff(ring([0, .76, -.315], .118, .042, [0, .8, -.6]), .006, 34), { mat: M.knit, col: hex(0xb12d36), bone: q => [['chest', .5], ['head', .5]] })
  S.add(rope([[.06, .72, -.40], [.075, .60, -.41], [.08, .50, -.40]], [.042, .046, .048], .36), { mat: M.knit, col: hex(0xb12d36), bone: 'chest', k: .02 })
  broom(m, P.red, .86)
  m.anchors = { hipY: .6, leg: .5, height: 1.2, neck: .86 }
  return m
}
