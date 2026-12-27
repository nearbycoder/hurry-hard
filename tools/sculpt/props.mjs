import { M } from '../../docs/play/js/gfx/solid.js'
import { Model, ball, bend, box, clamp, grow, hex, limb, mix, mixc, noise3, ring, rope, rough, turn } from './sdf.mjs'

const { sin, cos, PI, atan2, hypot } = Math
const timber = hex(0x8a5f3c), dark = hex(0x5b3d28), brass = hex(0xe0a64a), iron = hex(0x6b6f76), snow = [1, 1, 1], red = hex(0xb4262c)
const two = f => { f(-1); f(1) }
const make = (name, f) => () => { const m = new Model(name); f(m); return m }
const cap = (s, k = .05) => s

// The stone: 1.1 m across, because on Skerry they always said the old ones were bigger.
const R = .55
function granite(L, tint = [1, 1, 1]) {
  L.add(turn([0, 0, 0], [[R * .60, .018], [R * .82, .045], [R * .955, .125], [R, .235], [R, .345], [R * .955, .455], [R * .82, .535], [R * .60, .575]], .012), { mat: M.granite, col: tint, var: q => q[1] > .215 && q[1] < .365 ? 255 : 0, k: .002 })
}
function handle(L, col = red, up = 0) {
  L.add(turn([0, .575 + up, 0], [[.265, 0], [.262, .018], [.235, .036], [.10, .050]], .008), { mat: M.lacquer, col, k: .02 })
  const c = bend([0, .60 + up, .13], [0, .80 + up, .17], [0, .82 + up, .10], [0, .80 + up, -.16], 9)
  L.add(rope(c, [.076, .066, .060, .058, .057, .057, .057, .057, .056, .054]), { mat: M.lacquer, col, k: .07 })
}
export const props = {
  stone: make('stone', m => { const L = m.layer(.0165); granite(L); handle(m.layer(.0105)) }),
  oldstone: make('oldstone', m => { granite(m.layer(.026)); handle(m.layer(.018), hex(0xc9a23a)) }),
  kettle: make('kettle', m => {
    const L = m.layer(.0165)
    L.add(turn([0, 0, 0], [[R * .66, .015], [R * .95, .08], [R * 1.0, .22], [R * .92, .38], [R * .66, .50], [R * .40, .54]], .012), { mat: M.iron, col: hex(0x4a4b50), k: .02 })
    L.add(turn([0, .54, 0], [[.25, 0], [.24, .03], [.10, .06]], .008), { mat: M.iron, col: hex(0x5a5b60) }); L.add(ball([0, .63, 0], .045), { mat: M.bronze, col: brass, k: .02 })
    L.add(rope(bend([0, .34, -R * .9], [0, .40, -R * 1.35], [0, .52, -R * 1.2], [0, .62, -R * 1.45], 6), [.075, .066, .058, .052, .046, .042, .04]), { mat: M.iron, col: hex(0x4a4b50), k: .05 })
    L.add(rope(bend([0, .50, R * .72], [0, .92, R * .75], [0, .95, -R * .45], [0, .56, -R * .52], 9), Array(10).fill(.026)), { mat: M.bronze, col: brass, k: .02 })
  }),
  cheese: make('cheese', m => {
    const L = m.layer(.0145), c = hex(0xf0b53c), rind = hex(0xc8472e)
    L.add(turn([0, 0, 0], [[R * .86, .012], [R * .99, .06], [R * 1.0, .30], [R * .99, .46], [R * .86, .52]], .02), { mat: M.cheese, col: (q) => hypot(q[0], q[2]) > R * .93 && q[1] > .05 ? rind : c, k: .002 })
    for (const [a, r, s] of [[.4, .28, .07], [1.7, .36, .05], [2.9, .20, .06], [4.0, .38, .08], [5.2, .26, .045], [5.9, .42, .05]]) L.cut(ball([sin(a) * r, .54, cos(a) * r], s), { k: .01 })
    // A wedge is missing. Nobody is saying who.
    L.cut(box([R * .75, .5, 0], [R * .55, .34, .11], .01, .5), { k: .006, mat: M.cheese, col: hex(0xf6c95e), var: 0 })
    handle(m.layer(.0105), hex(0x3d6f55), -.045)
  }),
  drum: make('drum', m => {
    const L = m.layer(.0165); L.add(turn([0, 0, 0], [[R * .92, .02], [R, .06], [R, .50], [R * .92, .54]], .012), { mat: M.tweed, col: (q) => Math.abs(((atan2(q[0], q[2]) / PI * 6 + 60) % 1) - Math.abs((q[1] - .28) / .44)) < .08 ? hex(0xf0e6cc) : hex(0x2f5a74), k: .004 })
    for (const y of [.055, .505]) L.add(ring([0, y, 0], R * .985, .030), { mat: M.lacquer, col: red, k: .006 })
    L.add(turn([0, .535, 0], [[R * .9, 0], [R * .88, .012]], .004), { mat: M.matte, col: hex(0xe9dcc0), k: .004 }); handle(m.layer(.0105), red, -.03)
  }),
  anvil: make('anvil', m => { const L = m.layer(.0165); granite(L, [.42, .42, .5]); for (const y of [.13, .45]) L.add(ring([0, y, 0], R * .955, .040), { mat: M.iron, col: hex(0x57595f), k: .006 }); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; for (const y of [.13, .45]) L.add(ball([sin(a) * R * 1.02, y, cos(a) * R * 1.02], .026), { mat: M.iron, col: hex(0x8a8d94), k: .004 }) } handle(m.layer(.0105), hex(0x3a3c42)) }),
  ailsa: make('ailsa', m => { granite(m.layer(.0165), [.80, 1.05, 1.30]); m.layer(.0125).add(ring([0, .29, 0], R * 1.004, .017), { mat: M.bronze, col: hex(0xe9edf4), k: .004 }); handle(m.layer(.0105), hex(0x2f7f9c)) }),
  // The 1926 stone: a leather-wrapped iron loop, a hundred years of rime.
  ghost: make('ghost', m => {
    const L = m.layer(.0165)
    L.add(rough(turn([0, 0, 0], [[R * .60, .018], [R * .84, .045], [R * .97, .125], [R * 1.02, .235], [R * 1.02, .345], [R * .96, .455], [R * .82, .535], [R * .55, .57]], .012), q => .012 * noise3(q[0] * 9, q[1] * 9, q[2] * 9)), { mat: M.granite, col: [.95, 1.15, 1.25], var: 40, k: .002 })
    const H = m.layer(.0105)
    H.add(rope(bend([0, .56, .19], [0, .92, .22], [0, .92, -.22], [0, .56, -.19], 9), Array(10).fill(.036)), { mat: M.iron, col: hex(0x8d97a0), k: .02 })
    H.add(rope(bend([0, .79, .11], [0, .845, .05], [0, .845, -.05], [0, .79, -.11], 5), Array(6).fill(.054)), { mat: M.leather, col: hex(0x7a6a58), k: .008 })
    for (let i = 0; i < 9; i++) { const a = i * .698 + .2, x = sin(a) * R * .95, z = cos(a) * R * .95; L.add(limb([x, .20, z], [x * 1.05, .08 - (i % 3) * .02, z * 1.05], .034, .010), { mat: M.ice, col: snow, k: .02 }) }
  }),
  mast: make('mast', m => { const L = m.layer(.0125); L.add(limb([0, .60, .02], [0, 1.95, .02], .034, .024), { mat: M.wood, col: timber }); L.add(limb([-.52, 1.70, .02], [.52, 1.70, .02], .022, .022), { mat: M.wood, col: timber, k: .008 }); L.add(ball([0, 1.98, .02], .045), { mat: M.wood, col: dark, k: .01 }); for (const y of [.74, .79, .84]) L.add(ring([0, y, .02], .050, .015), { mat: M.straw, col: hex(0xcaa46a), k: .004 }) }),

  bellframe: make('bellframe', m => {
    const L = m.layer(.026)
    two(s => { L.add(rough(limb([s * 1.42, -.05, 0], [s * 1.26, 2.36, 0], .125, .105), (q, uv) => .010 * noise3(q[0] * 9, q[1] * 2, q[2] * 9)), { mat: M.wood, col: timber, k: .02 }); L.add(limb([s * 1.32, 1.62, 0], [s * .78, 2.26, 0], .062, .058), { mat: M.wood, col: dark, k: .02 }); L.add(ball([s * 1.42, 0, .02], [.34, .15, .30]), { mat: M.snow, col: snow, k: .06 }) })
    L.add(rough(limb([-1.66, 2.42, 0], [1.66, 2.42, 0], .135, .135), q => .010 * noise3(q[0] * 2, q[1] * 9, q[2] * 9)), { mat: M.wood, col: timber, k: .02 })
    L.add(rough(limb([-1.60, 2.55, 0], [1.60, 2.55, 0], .105, .105, .9), q => .035 * noise3(q[0] * 3.1, 1, q[2] * 3)), { mat: M.snow, col: snow, k: .05 })
    for (let i = 0; i < 13; i++) { const x = -1.45 + i * .24; if (Math.abs(x) < .22) continue; L.add(limb([x, 2.31, -.09], [x, 2.31 - .08 - .14 * Math.abs(noise3(i * 3.1, 1, 1)), -.09], .028, .005), { mat: M.ice, col: snow, k: .02 }) }
    L.add(ring([0, 2.24, 0], .055, .018, [1, 0, 0]), { mat: M.iron, col: iron, k: .01 })
  }),
  bell: make('bell', m => { // hangs from its own origin
    const L = m.layer(.0145)
    const prof = [[.335, -.62], [.345, -.60], [.300, -.54], [.255, -.44], [.225, -.30], [.205, -.20], [.150, -.115], [.05, -.085]]
    L.add(turn([0, 0, 0], prof, .012), { mat: M.bronze, col: brass, k: .01 })
    L.cut(turn([0, 0, 0], [[.300, -.70], [.265, -.55], [.200, -.40], [.170, -.22], [.02, -.18]], .002), { k: .006, mat: M.bronze, col: hex(0x6a4a1e), var: 0 })
    L.add(ring([0, -.48, 0], .278, .012), { mat: M.bronze, col: brass, k: .006 }).add(ring([0, -.245, 0], .220, .010), { mat: M.bronze, col: brass, k: .006 }).add(ring([0, -.055, 0], .050, .020, [1, 0, 0]), { mat: M.bronze, col: brass, k: .01 })
    L.add(limb([0, -.25, 0], [0, -.60, 0], .018, .022), { mat: M.iron, col: iron, k: .004 }).add(ball([0, -.64, 0], .062), { mat: M.iron, col: iron, k: .01 })
  }),
  lantern: make('lantern', m => {
    const L = m.layer(.0145), k = hex(0x3c3f45)
    L.add(turn([0, .30, 0], [[.20, 0], [.215, .03], [.20, .08], [.15, .10]], .006), { mat: M.iron, col: k }).add(turn([0, .82, 0], [[.17, 0], [.20, .02], [.14, .10], [.07, .17], [.05, .20]], .006), { mat: M.iron, col: k })
    for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; L.add(rope(bend([sin(a) * .165, .38, cos(a) * .165], [sin(a) * .205, .50, cos(a) * .205], [sin(a) * .205, .70, cos(a) * .205], [sin(a) * .155, .84, cos(a) * .155], 5), Array(6).fill(.013)), { mat: M.iron, col: k, k: .004 }) }
    L.add(ring([0, 1.07, 0], .075, .014, [1, 0, 0]), { mat: M.iron, col: k, k: .004 })
    m.layer(.0145, 'flame').add(rough(ball([0, .58, 0], [.10, .165, .10]), q => .01 * noise3(q[0] * 20, q[1] * 9, q[2] * 20)), { mat: M.flame, col: hex(0xffa63a) })
  }),
  iceblock: make('iceblock', m => { m.layer(.034).add(rough(box([0, .72, 0], [.46, .74, .42], .12, .3), q => .035 * noise3(q[0] * 4, q[1] * 4, q[2] * 4) + .03 * Math.max(0, noise3(q[0] * 2, q[1] * 2 + 5, q[2] * 2))), { mat: M.ice, col: snow }); m.layer(.034, 'cap').add(rough(ball([0, 1.44, 0], [.44, .13, .40]), q => .03 * noise3(q[0] * 5, 1, q[2] * 5)), { mat: M.snow, col: snow }).add(ball([.05, .02, 0], [.72, .16, .66]), { mat: M.snow, col: snow }) }),
  pine: make('pine', m => { // small, bent and loaded with snow
    const L = m.layer(.055), W = m.layer(.05), leaf = hex(0x1f3f3a)
    L.add(limb([0, -.2, 0], [.06, 1.1, 0], .13, .09), { mat: M.wood, col: dark })
    for (let i = 0; i < 6; i++) {
      const y = .75 + i * .62, r = 1.18 - i * .175, lean = i * .02, s = i * 1.7
      const fold = q => .16 * sin(atan2(q[2], q[0]) * 7 + s) * clamp(hypot(q[0], q[2]) * 1.4) + .06 * noise3(q[0] * 5, q[1] * 5, q[2] * 5 + i)
      L.add(rough(limb([lean, y, 0], [lean + .02, y + .86, 0], r * .62, .05), fold), { mat: M.fur, col: leaf, k: .03 })
      W.add(rough(limb([lean, y + .16, 0], [lean + .02, y + .86, 0], r * .53, .05), q => fold(q) + .05 * noise3(q[0] * 2.4, q[1] * 2, q[2] * 2.4 + i * 3)), { mat: M.snow, col: snow, k: .03 })
    }
  }),
  pole: make('pole', m => { // so the sleds can find the edge of the ice in a blow
    const L = m.layer(.02); L.add(limb([0, -.1, 0], [.05, 1.75, 0], .045, .036), { mat: M.wood, col: timber }); L.add(limb([.036, 1.28, 0], [.042, 1.48, 0], .047, .046), { mat: M.matte, col: red }); L.add(ball([.05, 1.78, 0], [.07, .05, .07]), { mat: M.snow, col: snow, k: .02 }); L.add(ball([0, 0, 0], [.22, .12, .22]), { mat: M.snow, col: snow, k: .04 })
    m.layer(.012).add(box([.17, 1.40, 0], [.13, .07, .008], .006, 0, .1), { mat: M.matte, col: red })
  }),
  hut: make('hut', m => {
    const L = m.layer(.036), w = hex(0xa8322c)
    const plank = q => -.010 * Math.max(0, 1 - Math.abs((((q[0] + q[2]) * 6.2 + 60) % 1) - .5) * 16)
    L.add(rough(box([0, 1.12, 0], [1.05, .95, 1.15], .03), plank), { mat: M.wood, col: w, k: .01 })
    two(s => { L.add(box([s * .58, 2.36, 0], [.80, .070, 1.38], .03), { mat: M.wood, col: dark }); })
    m.layers.pop(); const N = m.layer(.034)
    N.add(rough(box([0, 1.12, 0], [1.05, .95, 1.15], .03), plank), { mat: M.wood, col: w, k: .01 })
    const roof = (s, y, t, over) => { const a = [s * (1.05 + over), 1.92 + y - over * .75, 0], b = [0, 2.80 + y, 0]; return { d: q => { const ex = b[0] - a[0], ey = b[1] - a[1], l = hypot(ex, ey), u = ((q[0] - a[0]) * ex + (q[1] - a[1]) * ey) / l, v = (-(q[0] - a[0]) * ey + (q[1] - a[1]) * ex) / l * -s; return Math.max(Math.abs(u - l / 2) - l / 2, Math.abs(v) - t, Math.abs(q[2]) - 1.36) }, uv: q => [q[2], q[0]], box: [[-1.6, 1.4, -1.45], [1.6, 3.4, 1.45]] } }
    two(s => { N.add(roof(s, .02, .05, .24), { mat: M.wood, col: dark, k: .01 }); m.layer(.036, 'snow').add(rough(grow(roof(s, .15, .05, .20), .05), q => .05 * noise3(q[0] * 3, 2, q[2] * 3)), { mat: M.snow, col: snow, k: .06 }) })
    N.add({ d: q => Math.max(Math.abs(q[2]) - 1.12, q[1] - 2.80 + Math.abs(q[0]) * .82, 1.9 - q[1]), uv: q => [q[0], q[1]], box: [[-1.1, 1.9, -1.15], [1.1, 2.85, 1.15]] }, { mat: M.wood, col: w, k: .01 })
    N.add(box([0, .98, 1.17], [.36, .78, .05], .015), { mat: M.wood, col: hex(0x3f5a48), k: .004 }).add(ball([.26, .95, 1.24], .035), { mat: M.bronze, col: brass, k: .002 })
    two(s => { N.add(box([s * 1.06, 1.30, .1], [.05, .30, .30], .012), { mat: M.wood, col: hex(0xe8dfca), k: .003 }); const W = m.layer(.036, 'glass' + s); W.add(box([s * 1.095, 1.30, .1], [.035, .24, .24], .006), { mat: M.window, col: [1, 1, 1] }) })
    N.add(box([.55, 2.95, -.45], [.13, .42, .13], .02), { mat: M.granite, col: [.7, .7, .75], k: .01 })
    m.layer(.05, 'skirt').add(rough(box([0, .06, 0], [1.42, .13, 1.52], .12), q => .06 * noise3(q[0] * 3, 1, q[2] * 3)), { mat: M.snow, col: snow })
  }),
  angler: make('angler', m => { // pops out of the roof hatch to complain
    const L = m.layer(.017), s = hex(0xeaa88c)
    L.add(limb([0, 0, 0], [0, .42, 0], .26, .20), { mat: M.tweed, col: hex(0x4c6b4e), k: .03 }).add(ball([0, .78, 0], [.21, .22, .21]), { mat: M.skin, col: s, k: .03 }).add(ball([0, .74, .21], .055), { mat: M.skin, col: hex(0xd97a62), k: .02 })
    L.add(rough(ball([0, .62, .10], [.18, .17, .15]), q => .015 * noise3(q[0] * 24, q[1] * 14, q[2] * 24)), { mat: M.hair, col: hex(0xb7aca0), k: .03 })
    L.add(turn([0, .88, 0], [[.33, 0], [.32, .03], [.21, .06], [.19, .20], [.12, .24]], .01), { mat: M.lacquer, col: hex(0xe0b02c), k: .01 })
    two(q => { L.add(limb([q * .22, .36, .02], [q * .46, .66, .06], .075, .062), { mat: M.tweed, col: hex(0x4c6b4e), k: .03 }); L.add(ball([q * .50, .75, .06], .075), { mat: M.knit, col: hex(0xa8443a), k: .02 }); const E = m.layer(.012, 'e' + q); E.add(ball([q * .075, .82, .175], .046), { mat: M.eye, col: p => hypot(p[0] - q * .07, p[1] - .82) < .018 && p[2] > .17 ? [.05, .05, .06] : [.97, .96, .93] }) })
  }),
  seal: make('seal', m => { // asleep, facing +z; bones let it lift its head
    m.bone('body', [0, .3, 0]).bone('head', [0, .42, .62], 'body').bone('tail', [0, .22, -.95], 'body').bone('flipL', [-.36, .22, .35], 'body').bone('flipR', [.36, .22, .35], 'body')
    const L = m.layer(.026), g = q => mixc(hex(0x9aa3ad), hex(0xd8dbdc), clamp(.55 - (q[1] - .2) * 1.4 + .2 * noise3(q[0] * 5, q[1] * 5, q[2] * 5)))
    const al = q => { const t = clamp((q[2] - .45) / .3), u = clamp((-.70 - q[2]) / .3); return [['body', 1 - t - u], ['head', t], ['tail', u]] }
    const o = { mat: M.seal, col: g, bone: al, k: .12 }
    L.add(ball([0, .36, .10], [.50, .38, .78]), o).add(limb([0, .30, -.35], [0, .18, -1.02], .33, .11), o).add(ball([0, .42, .82], [.29, .27, .33]), o).add(ball([0, .35, 1.06], [.17, .135, .14]), { ...o, k: .06 })
    two(s => { L.add(rope([[s * .02, .17, -.98], [s * .16, .15, -1.18], [s * .27, .15, -1.33]], [.075, .095, .03], .45), { ...o, bone: 'tail', k: .04 }); L.add(rope([[s * .40, .22, .36], [s * .60, .10, .24], [s * .74, .06, .08]], [.10, .115, .035], .42), { ...o, bone: s < 0 ? 'flipL' : 'flipR', k: .06 }) })
    const F = m.layer(.0125, 'face'), k = [.06, .06, .07]
    F.add(ball([0, .395, 1.185], [.055, .038, .035]), { mat: M.leather, col: k, bone: 'head' })
    two(s => { // closed eyes: a contented curve each
      F.add(rope(bend([s * .075, .475, 1.075], [s * .10, .44, 1.105], [s * .15, .44, 1.075], [s * .175, .485, 1.02], 5), Array(6).fill(.013)), { mat: M.leather, col: k, bone: 'head', k: .003 })
      for (let i = 0; i < 3; i++) F.add(limb([s * .07, .345 - i * .018, 1.17], [s * .30, .35 - i * .045, 1.14], .0065, .0045), { mat: M.matte, col: [.93, .93, .9], bone: 'head', k: .001 })
    })
  }),
  mound: make('mound', m => { const L = m.layer(.075); L.add(rough(ball([0, -.1, 0], [2.0, 1.05, 1.9]), q => .22 * noise3(q[0] * 1.3, q[1] * 1.3, q[2] * 1.3)), { mat: M.rock, col: [.42, 1, 1] }).add(rough(ball([.1, .28, .0], [1.78, .92, 1.7]), q => .16 * noise3(q[0] * 1.1 + 4, q[1] * 1.1, q[2] * 1.1)), { mat: M.snow, col: snow, k: .16 }).add(ball([0, -.12, 0], [2.35, .28, 2.25]), { mat: M.snow, col: snow, k: .3 }) }),
  barrel: make('barrel', m => {
    const L = m.layer(.0185), a = q => ((atan2(q[0], q[2]) / PI * 8 + 80) % 1)
    L.add(rough(turn([0, 0, 0], [[.33, .02], [.40, .22], [.425, .45], [.40, .68], [.33, .88]], .01), q => -.008 * Math.max(0, 1 - Math.abs(a(q) - .5) * 14)), { mat: M.wood, col: hex(0xa97443), k: .004 })
    for (const [y, r] of [[.10, .365], [.27, .415], [.63, .415], [.80, .365]]) L.add(ring([0, y, 0], r + .004, .019), { mat: M.iron, col: hex(0x74777d), k: .003 })
    const F = m.layer(.0125, 'fish'), f = hex(0xb9c7cf); for (const [x, z, t] of [[-.12, .05, .3], [.10, .10, -.4], [.02, -.13, .8], [.17, -.09, .1]]) { F.add(ball([x, .99, z], [.055, .17, .035]), { mat: M.seal, col: f, k: .01 }); F.add(limb([x, 1.12, z], [x + t * .15, 1.23, z], .015, .055, .4), { mat: M.seal, col: f, k: .02 }) }
  }),
  stave: make('stave', m => { m.layer(.016).add(box([0, 0, 0], [.065, .30, .018], .008), { mat: M.wood, col: hex(0xa97443) }) }),
  fish: make('fish', m => { const L = m.layer(.0105), f = hex(0xb7cad6); L.add(ball([0, 0, 0], [.040, .075, .20]), { mat: M.seal, col: q => q[1] > .02 ? hex(0x5e7f9c) : f, k: .02 }).add(limb([0, 0, .17], [0, .09, .30], .02, .03, .4), { mat: M.seal, col: f, k: .02 }).add(limb([0, 0, .17], [0, -.09, .30], .02, .03, .4), { mat: M.seal, col: f, k: .02 }).add(ball([.030, .018, -.14], .013), { mat: M.eye, col: [.05, .05, .06], k: .001 }).add(ball([-.030, .018, -.14], .013), { mat: M.eye, col: [.05, .05, .06], k: .001 }) }),
  snowman: make('snowman', m => {
    m.bone('low', [0, 0, 0]).bone('mid', [0, .62, 0], 'low').bone('top', [0, 1.08, 0], 'mid')
    const L = m.layer(.028), b = (y, r) => rough(ball([0, y, 0], r), q => .022 * noise3(q[0] * 7, q[1] * 7, q[2] * 7)), s = { mat: M.snow, col: snow, k: .03 }
    L.add(b(.34, .40), { ...s, bone: 'low' }).add(b(.86, .30), { ...s, bone: 'mid' }).add(b(1.28, .215), { ...s, bone: 'top' }).add(ball([0, .02, 0], [.55, .1, .55]), { ...s, bone: 'low', k: .1 })
    const D = m.layer(.0125, 'bits'), coal = [.05, .05, .06]
    D.add(limb([0, 1.27, .19], [.02, 1.25, .44], .032, .006), { mat: M.matte, col: hex(0xe07a28), bone: 'top' })
    two(q => { D.add(ball([q * .075, 1.36, .185], .024), { mat: M.matte, col: coal, bone: 'top' }); D.add(rope([[q * .26, .94, 0], [q * .52, 1.10, .04], [q * .66, 1.24, .02]], [.018, .014, .008]), { mat: M.wood, col: dark, bone: 'mid' }); D.add(limb([q * .52, 1.10, .04], [q * .64, 1.08, .10], .010, .006), { mat: M.wood, col: dark, bone: 'mid' }) })
    for (const y of [.80, .92, 1.03]) D.add(ball([0, y, .285 - Math.abs(y - .86) * .35], .023), { mat: M.matte, col: coal, bone: 'mid' })
    const S = m.layer(.016, 'scarf'); S.add(ring([0, 1.105, 0], .185, .046), { mat: M.knit, col: hex(0xb6343c), bone: 'top' }).add(limb([.12, 1.08, .16], [.17, .80, .27], .052, .056, .4), { mat: M.knit, col: hex(0xb6343c), bone: 'mid', k: .02 })
    S.add(turn([0, 1.44, 0], [[.20, 0], [.20, .015], [.135, .02], [.125, .13], [.10, .15]], .008), { mat: M.tweed, col: hex(0x5a4b3a), bone: 'top' })
  }),
  ramp: make('ramp', m => { const L = m.layer(.055); L.add({ d: q => { const t = clamp((1.7 - q[2]) / 3.4), h = .02 + .62 * t ** 1.7; return Math.max(Math.abs(q[0]) - 1.7 + .12 * noise3(q[2] * 2, 1, 1), q[1] - h - .03 * noise3(q[0] * 3, 1, q[2] * 3), -.2 - q[1], Math.abs(q[2]) - 1.7) * .85 }, uv: q => [q[0], q[2]], box: [[-1.9, -.2, -1.75], [1.9, .8, 1.75]] }, { mat: M.snow, col: snow }); two(s => { const F = m.layer(.02, 'flag' + s); F.add(limb([s * 1.78, 0, -1.5], [s * 1.78, 1.55, -1.5], .024, .020), { mat: M.wood, col: timber }).add(box([s * 1.78 + .24, 1.36, -1.5], [.22, .15, .012], .006), { mat: M.tweed, col: red, k: .004 }) }) }),
  // Over Skerry's stones: the same granite, a blue handle and a white band.
  bluestone: make('bluestone', m => { granite(m.layer(.0165), [.92, 1, 1.12]); m.layer(.0125).add(ring([0, .29, 0], R * 1.004, .022), { mat: M.lacquer, col: hex(0xf2ead6), k: .004 }); handle(m.layer(.0105), hex(0x2a63c4)) }),
  // What the village builds with goodwill. Each stands on a bank, facing the ice at +x.
  smokehouse: make('smokehouse', m => {
    const L = m.layer(.055), plank = q => -.012 * Math.max(0, 1 - Math.abs((((q[0] + q[2]) * 4.2 + 60) % 1) - .5) * 14)
    L.add(rough(box([0, 1.5, 0], [1.2, 1.5, 1.5], .04), plank), { mat: M.wood, col: hex(0x2f2a28), k: .02 })
    L.add({ d: q => Math.max(Math.abs(q[2]) - 1.5, (q[1] - 5.1 + Math.abs(q[0]) * 1.7) * .5, 2.9 - q[1]), uv: q => [q[0], q[1]], box: [[-1.3, 2.9, -1.5], [1.3, 5.2, 1.5]] }, { mat: M.wood, col: hex(0x2f2a28), k: .02 })
    m.layer(.06, 'roof').add({ d: q => Math.max(Math.abs(q[2]) - 1.75, Math.abs(q[1] - 5.35 + Math.abs(q[0]) * 1.7) * .5 - .10 - .04 * noise3(q[0] * 2, 1, q[2] * 2), Math.abs(q[0]) - 1.6), uv: q => [q[2], q[0]], box: [[-1.7, 2.3, -1.9], [1.7, 5.7, 1.9]] }, { mat: M.snow, col: snow })
    L.add(box([0, 5.3, 0], [.42, .5, .42], .03), { mat: M.wood, col: dark, k: .02 }).add(box([0, 5.95, 0], [.62, .07, .62], .02), { mat: M.wood, col: dark, k: .01 })
    L.add(box([1.22, 1.15, 0], [.06, 1.05, .55], .02), { mat: M.wood, col: hex(0x7d2c22), k: .01 })
    m.layer(.045, 'glow').add(box([1.27, 1.15, 0], [.05, .75, .28], .02), { mat: M.window, col: [1, 1, 1] })
    // Racks of herring down the front.
    const F = m.layer(.028, 'fish'); two(s => { F.add(limb([1.75, 2.5, s * .7], [1.75, 2.5, s * 2.1], .035, .035), { mat: M.wood, col: timber }); two(e => F.add(limb([1.75, 0, s * 1.4 + e * .68], [1.75, 2.55, s * 1.4 + e * .68], .045, .04), { mat: M.wood, col: timber, k: .01 })); for (let i = 0; i < 6; i++) F.add(ball([1.75, 2.18, s * (.85 + i * .22)], [.045, .24, .075]), { mat: M.seal, col: hex(0xd59a4a), k: .01 }) })
  }),
  capstan: make('capstan', m => {
    const L = m.layer(.034)
    L.add(turn([0, 0, 0], [[.75, 0], [.72, .12], [.46, .2], [.40, .7], [.46, 1.15], [.62, 1.25], [.58, 1.42], [.2, 1.5]], .02), { mat: M.wood, col: timber, k: .01 })
    for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; L.add(limb([sin(a) * .4, 1.33, cos(a) * .4], [sin(a) * 2.1, 1.33, cos(a) * 2.1], .055, .045), { mat: M.wood, col: hex(0xb98a56), k: .02 }) }
    for (let i = 0; i < 6; i++) L.add(ring([0, .38 + i * .10, 0], .45, .052), { mat: M.straw, col: hex(0xd9b67a), k: .008 })
    L.add(ball([0, 0, 0], [1.3, .16, 1.3]), { mat: M.snow, col: snow, k: .1 })
  }),
  sluice: make('sluice', m => {
    const L = m.layer(.05); two(s => L.add(limb([0, -.2, s * 1.5], [0, 3.4, s * 1.4], .19, .16), { mat: M.wood, col: timber, k: .02 }))
    L.add(limb([0, 3.2, -1.8], [0, 3.2, 1.8], .15, .15), { mat: M.wood, col: timber, k: .02 }).add(box([0, 1.9, 0], [.09, .85, 1.35], .02), { mat: M.wood, col: hex(0x3f6a7c), k: .01 }).add(limb([0, 2.6, 0], [0, 4.1, 0], .06, .06), { mat: M.iron, col: iron, k: .01 }).add(ring([0, 3.7, .0], .42, .05, [1, 0, 0]), { mat: M.lacquer, col: red, k: .01 })
    for (let i = 0; i < 4; i++) { const a = i / 4 * PI; L.add(limb([0, 3.7 - cos(a) * .42, -sin(a) * .42], [0, 3.7 + cos(a) * .42, sin(a) * .42], .024, .024), { mat: M.lacquer, col: red, k: .004 }) }
    // The water did what water does here.
    const W = m.layer(.055, 'ice'); for (let i = 0; i < 9; i++) { const z = -1.2 + i * .3; W.add(rope(bend([.1, 1.05, z], [.6, 1.0, z], [.9, .6, z], [1.5 + .3 * noise3(i, 1, 1), .02, z * 1.15], 6), [.13, .15, .16, .17, .18, .2, .22]), { mat: M.ice, col: snow, k: .12 }) }
    L.add(rough(ball([0, 0, 0], [.9, .3, 2.3]), q => .08 * noise3(q[0] * 2, 1, q[2] * 2)), { mat: M.snow, col: snow, k: .1 })
  }),
  fort: make('fort', m => {
    const L = m.layer(.075), wall = { mat: M.snow, col: q => { const v = .90 + .1 * (((Math.floor(q[1] * 2.2) + Math.floor((q[2] + (Math.floor(q[1] * 2.2) & 1) * .45) * 1.1)) & 1) ? 1 : 0); return [v, v, 1] }, k: .04 }
    const block = q => -.05 * Math.max(0, 1 - Math.abs(((q[1] * 2.2 + 60) % 1) - .5) * 9 + 0) - .05 * Math.max(0, 1 - Math.abs((((q[2] + (Math.floor(q[1] * 2.2 + .5) & 1) * .45) * 1.1 + 60) % 1) - .5) * 9)
    L.add(rough(box([.8, .85, 0], [.38, .95, 3.0], .1), block), wall)
    for (let i = -3; i <= 3; i++) L.add(rough(box([.8, 1.95, i * .92], [.38, .24, .27], .08), block), wall)
    two(s => { L.add(rough(limb([.3, -.1, s * 3.1], [.3, 2.5, s * 3.1], .85, .74), q => -.05 * Math.max(0, 1 - Math.abs(((q[1] * 2.2 + 60) % 1) - .5) * 9)), wall); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; L.add(box([.3 + sin(a) * .62, 3.2, s * 3.1 + cos(a) * .62], [.17, .22, .17], .06), wall) } })
    // Ammunition.
    for (let i = 0; i < 10; i++) L.add(ball([-.35 + (i % 3) * .3, .16 + (i > 5) * .26, -.9 + (i % 5) * .3], .17), { mat: M.snow, col: snow, k: .02 })
    const F = m.layer(.024, 'flag'); F.add(limb([.3, 2.4, 3.1], [.3, 5.0, 3.1], .04, .03), { mat: M.wood, col: timber }).add(box([.3, 4.5, 3.55], [.014, .32, .44], .006), { mat: M.tweed, col: q => Math.abs(q[2] - 3.55) < .09 || Math.abs(q[1] - 4.5) < .08 ? [.95, .93, .88] : red, k: .004 })
  }),
  mill: make('mill', m => {
    const L = m.layer(.085); L.add(rough({ d: q => { const r = 2.1 - q[1] * .13, a = atan2(q[2], q[0]), k = cos(PI / 8) / cos(((a + 8 * PI) % (PI / 4)) - PI / 8); return Math.max((hypot(q[0], q[2]) - r * k) * .93, q[1] - 7.6, -.3 - q[1]) }, uv: q => [atan2(q[2], q[0]) * 2, q[1]], box: [[-2.4, -.3, -2.4], [2.4, 7.7, 2.4]] }, q => -.03 * Math.max(0, 1 - Math.abs(((q[1] * 2.4 + 60) % 1) - .5) * 10)), { mat: M.wood, col: hex(0xe6dcc4), k: .02 })
    L.add(ball([0, 7.5, 0], [1.45, 1.35, 1.45]), { mat: M.wood, col: hex(0x9a3328), k: .05 }).add(limb([.6, 7.9, 0], [1.95, 7.9, 0], .20, .16), { mat: M.iron, col: iron, k: .02 })
    L.add(rough(ball([-.1, 8.1, 0], [1.3, .95, 1.35]), q => .06 * noise3(q[0] * 2, q[1] * 2, q[2] * 2)), { mat: M.snow, col: snow, k: .02 }).add(box([1.98, 1.1, 0], [.16, 1.05, .5], .03), { mat: M.wood, col: hex(0x3f5a48), k: .01 })
    m.layer(.06, 'glass').add(box([1.62, 4.2, 0], [.10, .42, .34], .02), { mat: M.window, col: snow }); L.add(rough(ball([0, 0, 0], [3.0, .4, 3.0]), q => .1 * noise3(q[0] * 1.4, 1, q[2] * 1.4)), { mat: M.snow, col: snow, k: .15 })
  }),
  sails: make('sails', m => { // turns about its own origin, in the plane of the ice's length
    const L = m.layer(.05), W = m.layer(.045, 'cloth'); L.add(ball([0, 0, 0], .32), { mat: M.iron, col: iron })
    for (let i = 0; i < 4; i++) { const a = i / 4 * 2 * PI + .3, u = [0, cos(a), sin(a)], v = [0, -sin(a), cos(a)], at = (r, w, x = 0) => [x, u[1] * r + v[1] * w, u[2] * r + v[2] * w]
      L.add(limb(at(.2, 0), at(5.4, 0), .11, .06), { mat: M.wood, col: timber, k: .02 }); for (let j = 0; j < 7; j++) L.add(limb(at(1.2 + j * .68, 0), at(1.2 + j * .68, 1.15), .032, .032), { mat: M.wood, col: timber, k: .004 }); L.add(limb(at(1.2, 1.15), at(5.3, 1.15), .035, .035), { mat: M.wood, col: timber, k: .004 })
      for (let j = 0; j < 12; j++) W.add(limb(at(1.25 + j * .36, .12, .05), at(1.25 + j * .36, 1.06, .05), .2, .2, .14), { mat: M.sail, col: hex(0xf0e4c8), k: .06 }) }
  }),
  fold: make('fold', m => {
    const L = m.layer(.034), rail = (a, b, y) => L.add(limb([a[0], y, a[1]], [b[0], y + .05, b[1]], .06, .05), { mat: M.wood, col: timber, k: .01 }), c = [[1.2, -2.8], [1.2, -.7], [1.2, .7], [1.2, 2.8], [-2.2, 2.8], [-2.2, -2.8]]
    c.forEach((p, i) => { L.add(limb([p[0], -.2, p[1]], [p[0], 1.45, p[1]], .10, .085), { mat: M.wood, col: dark, k: .01 }).add(ball([p[0], 1.48, p[1]], [.15, .09, .15]), { mat: M.snow, col: snow, k: .03 }); const q = c[(i + 1) % 6]; if (i !== 1) for (const y of [.45, .85, 1.22]) rail(p, q, y) })
    // Hay, and the gate, open.
    L.add(rough(ball([-1.0, .3, 1.2], [.9, .75, .85]), q => .06 * noise3(q[0] * 9, q[1] * 9, q[2] * 9)), { mat: M.straw, col: hex(0xd9b45c), k: .05 }); for (const y of [.45, .85, 1.2]) rail([1.2, .7], [2.4, 1.5], y); L.add(limb([1.3, .4, .78], [2.35, 1.2, 1.45], .05, .05), { mat: M.wood, col: timber, k: .01 })
  }),
  table: make('table', m => {
    const L = m.layer(.034); L.add(rough(box([0, .98, 0], [.62, .05, 3.6], .02), q => .004 * noise3(q[0] * 9, 1, q[2])), { mat: M.tweed, col: q => ((Math.floor(q[0] * 4 + 40) + Math.floor(q[2] * 4 + 40)) & 1) ? [.95, .93, .88] : red })
    for (const z of [-3, 0, 3]) two(s => L.add(limb([s * .5, 0, z], [s * .4, .96, z], .06, .05), { mat: M.wood, col: timber, k: .01 })); two(s => { L.add(box([s * 1.15, .5, 0], [.20, .04, 3.5], .015), { mat: M.wood, col: timber }); for (const z of [-2.8, 0, 2.8]) L.add(limb([s * 1.15, 0, z], [s * 1.15, .5, z], .06, .06), { mat: M.wood, col: dark, k: .01 }) })
    const F = m.layer(.022, 'food'); for (let i = 0; i < 9; i++) { const z = -3.2 + i * .8, x = (i % 2 - .5) * .35; if (i % 3 === 0) F.add(turn([x, 1.03, z], [[.16, 0], [.21, .10], [.20, .24], [.12, .27]], .01), { mat: M.iron, col: hex(0x4a4b50) }); else if (i % 3 === 1) F.add(ball([x, 1.12, z], [.17, .10, .27]), { mat: M.straw, col: hex(0xc68a45) }); else { F.add(turn([x, 1.03, z], [[.21, 0], [.23, .02], [.06, .025]], .006), { mat: M.lacquer, col: [.95, .94, .9] }).add(ball([x, 1.09, z], [.05, .05, .17]), { mat: M.seal, col: hex(0xb9c7cf), k: .004 }) } }
    const C = m.layer(.02, 'flame'); for (const z of [-2.4, 0, 2.4]) { F.add(limb([0, 1.03, z], [0, 1.30, z], .03, .028), { mat: M.matte, col: [.96, .94, .86] }); C.add(ball([0, 1.40, z], [.035, .075, .035]), { mat: M.flame, col: hex(0xffa63a) }) }
  }),
  light: make('light', m => {
    const L = m.layer(.10); L.add(turn([0, -.2, 0], [[2.1, 0], [1.75, 3], [1.5, 6], [1.32, 9.2], [1.7, 9.5], [1.7, 9.75], [.8, 9.8]], .05), { mat: M.lacquer, col: q => (Math.floor(q[1] / 1.9) & 1) ? red : [.95, .93, .88] })
    for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; L.add(limb([sin(a) * 1.05, 9.6, cos(a) * 1.05], [sin(a) * 1.05, 11.4, cos(a) * 1.05], .07, .07), { mat: M.iron, col: iron, k: .01 }) }
    L.add(turn([0, 11.3, 0], [[1.35, 0], [1.3, .15], [.7, .8], [.12, 1.2], [.08, 1.7]], .03), { mat: M.lacquer, col: red, k: .02 }).add(box([1.9, 1.1, 0], [.12, 1.05, .5], .03), { mat: M.wood, col: dark, k: .01 })
    m.layer(.06, 'flame').add(ball([0, 10.5, 0], [.55, .7, .55]), { mat: M.flame, col: hex(0xffc25a) }); L.add(rough(ball([0, -.1, 0], [3.0, .7, 3.0]), q => .12 * noise3(q[0] * 1.4, 1, q[2] * 1.4)), { mat: M.snow, col: snow, k: .2 })
  }),
  bunting: make('bunting', m => { // half a rope of flags, hung from a pole at the origin
    const L = m.layer(.034), F = m.layer(.022, 'flags'), sag = u => 5.2 - 2.0 * (1 - (1 - u) ** 2)
    L.add(limb([0, -.2, 0], [0, 5.3, 0], .11, .08), { mat: M.wood, col: timber }).add(ball([0, 5.36, 0], .14), { mat: M.bronze, col: brass, k: .02 }).add(ball([0, 0, 0], [.6, .2, .6]), { mat: M.snow, col: snow, k: .08 })
    const n = 14, p = Array.from({ length: n + 1 }, (_, i) => [i, sag(i / n), 0]); L.add(rope(p, Array(n + 1).fill(.036)), { mat: M.straw, col: hex(0xcaa46a), k: .004 })
    for (let i = 0; i < n * 1.6; i++) { const x = .6 + i * .6, y = sag(x / n), c = [red, hex(0xf0e6cc), hex(0x2a63c4), hex(0xe0a93c)][i % 4]; F.add(limb([x, y - .08, 0], [x + .03, y - .52, .02], .19, .02, .14), { mat: M.tweed, col: c }) }
  }),
  // Villages, boats, gates.
  house: make('house', m => {
    const L = m.layer(.075), wall = [1, 1, 1], d = 3.2
    L.add(rough(box([0, 1.9, 0], [2.3, 1.9, d], .05), q => -.02 * Math.max(0, 1 - Math.abs(((q[1] * 3.4 + 60) % 1) - .5) * 12)), { mat: M.wood, col: hex(0xb8563f), k: .02 })
    L.add({ d: q => Math.max(Math.abs(q[2]) - d, (q[1] - 5.7 + Math.abs(q[0]) * .92) * .735, 3.6 - q[1]), uv: q => [q[0], q[1]], box: [[-2.4, 3.6, -d], [2.4, 5.8, d]] }, { mat: M.wood, col: hex(0xb8563f), k: .02 })
    m.layer(.085, 'roof').add({ d: q => Math.max(Math.abs(q[2]) - d - .4, Math.abs(q[1] - 6.0 + Math.abs(q[0]) * .92) * .735 - .20 - .05 * noise3(q[0], 1, q[2]), Math.abs(q[0]) - 2.95), uv: q => [q[2], q[0]], box: [[-3, 3, -d - .5], [3, 6.5, d + .5]] }, { mat: M.snow, col: wall })
    L.add(box([1.1, 6.2, -1], [.34, 1.0, .34], .03), { mat: M.granite, col: [.6, .6, .65], k: .02 })
    const W = m.layer(.075, 'glass'), t = [1, 1, 1]
    two(s => { for (const z of [-1.8, 0, 1.8]) W.add(box([s * 2.32, 2.1, z], [.07, .52, .42], .01), { mat: M.window, col: t }); for (const x of [-1.1, 1.1]) W.add(box([x, 2.1, s * (d + .02)], [.42, .52, .07], .01), { mat: M.window, col: t }); W.add(box([0, 4.25, s * (d + .02)], [.36, .42, .07], .01), { mat: M.window, col: t }) })
    m.layer(.12, 'snow').add(rough(box([0, .05, 0], [2.9, .35, d + .6], .3), q => .12 * noise3(q[0] * 1.2, 1, q[2] * 1.2)), { mat: M.snow, col: wall })
  }),
  kirk: make('kirk', m => {
    const L = m.layer(.10), c = [.85, .85, .9]
    L.add(box([0, 2.6, 2.5], [2.6, 2.6, 5], .06), { mat: M.granite, col: c, k: .02 }).add(box([0, 5.4, -3.4], [1.7, 5.4, 1.7], .06), { mat: M.granite, col: c, k: .02 })
    L.add({ d: q => Math.max(q[1] - 17.5 + Math.max(Math.abs(q[0]), Math.abs(q[2] + 3.4)) * 3.6, 10.6 - q[1]) * .27, uv: q => [q[0], q[1]], box: [[-2, 10.6, -5.4], [2, 17.6, -1.4]] }, { mat: M.snow, col: snow })
    m.layer(.10, 'roof').add({ d: q => Math.max(Math.abs(q[2] - 2.5) - 5.3, Math.abs(q[1] - 8.4 + Math.abs(q[0]) * 1.2) * .64 - .2, Math.abs(q[0]) - 3.0), uv: q => [q[2], q[0]], box: [[-3, 4.5, -3], [3, 8.8, 8]] }, { mat: M.snow, col: snow })
    L.add({ d: q => Math.max(Math.abs(q[2] - 2.5) - 5, (q[1] - 8.2 + Math.abs(q[0]) * 1.2) * .64, 5 - q[1]), uv: q => [q[0], q[1]], box: [[-2.6, 5, -2.5], [2.6, 8.3, 7.5]] }, { mat: M.granite, col: c, k: .02 })
    const W = m.layer(.10, 'glass'); two(s => { for (const z of [0, 2.5, 5]) W.add(limb([s * 2.62, 2.2, z], [s * 2.62, 3.6, z], .42, .42, 1), { mat: M.window, col: snow }); W.add(limb([s * 1.72, 7.6, -3.4], [s * 1.72, 8.8, -3.4], .4, .4), { mat: M.window, col: snow }) }); W.add(limb([0, 7.6, -1.68], [0, 8.8, -1.68], .4, .4), { mat: M.window, col: snow }).add(limb([0, 7.6, -5.12], [0, 8.8, -5.12], .4, .4), { mat: M.window, col: snow })
  }),
  boat: make('boat', m => {
    const L = m.layer(.055), hull = hex(0x2f5d7c)
    const half = z => .98 * Math.max(0, 1 - Math.abs(z / 3.1) ** 2.6), keel = z => .35 * (z / 3.1) ** 2, rim = z => 1.0 + .42 * (z / 3.1) ** 2
    const shell = (off) => q => { const h = half(q[2]) - off, t = clamp((q[1] - keel(q[2])) / (rim(q[2]) - keel(q[2])), .001, 1); return Math.max((Math.abs(q[0]) - h * t ** .55) * .75, q[1] - rim(q[2]), keel(q[2]) - q[1] + off) }
    L.add({ d: q => Math.max(shell(0)(q), -Math.max(shell(.09)(q), -9)) * .9, uv: q => [q[1], q[2]], box: [[-1.1, 0, -3.2], [1.1, 1.5, 3.2]] }, { mat: M.lacquer, col: q => q[1] > rim(q[2]) - .14 ? hex(0xe9e0cb) : hull })
    for (const z of [-1.2, .4, 1.7]) L.add(box([0, .82, z], [half(z) * .9, .035, .16], .01), { mat: M.wood, col: timber, k: .004 })
    L.add(rough(ball([0, .5, 0], [.8, .35, 2.3]), q => .06 * noise3(q[0] * 3, 1, q[2] * 3)), { mat: M.snow, col: snow, k: .03 })
  }),
  log: make('log', m => { const L = m.layer(.055); L.add(rough(limb([-2.0, 0, 0], [2.0, 0, 0], .36, .34), q => .03 * noise3(q[0] * 1.5, q[1] * 6, q[2] * 6)), { mat: M.wood, col: hex(0x7a5436) }).add(rough(limb([-1.8, .27, 0], [1.8, .27, 0], .22, .22), q => .05 * noise3(q[0] * 3, 1, q[2] * 4)), { mat: M.snow, col: snow, k: .05 }); for (const x of [-1.6, 1.6]) L.add(ring([x, 0, 0], .37, .045, [1, 0, 0]), { mat: M.iron, col: iron, k: .01 }) }),
  tower: make('tower', m => { // legs of the herring crane, and of the gates
    const L = m.layer(.07); two(a => two(b => L.add(limb([a * 1.9, -.2, b * 1.9], [a * .9, 9, b * .9], .20, .16), { mat: M.wood, col: timber, k: .02 })))
    for (const y of [1.5, 4.2, 6.8]) { const r = mix(1.9, .9, y / 9), r2 = mix(1.9, .9, (y + 2) / 9); two(s => { L.add(limb([-r, y, s * r], [r, y, s * r], .10, .10), { mat: M.wood, col: dark, k: .01 }).add(limb([s * r, y, -r], [s * r, y, r], .10, .10), { mat: M.wood, col: dark, k: .01 }).add(limb([-r, y, s * r], [r2, y + 2, s * r2], .07, .07), { mat: M.wood, col: dark, k: .01 }) }) }
    L.add(box([0, 9.1, 0], [1.35, .14, 1.35], .04), { mat: M.wood, col: timber, k: .01 }).add(rough(ball([0, 9.28, 0], [1.3, .16, 1.3]), q => .05 * noise3(q[0] * 3, 1, q[2] * 3)), { mat: M.snow, col: snow })
  }),
  jib: make('jib', m => { const L = m.layer(.06); L.add(limb([0, 0, 2.6], [0, 1.2, -9.5], .20, .13), { mat: M.wood, col: timber }).add(limb([0, 0, 0], [0, 2.6, 0], .17, .13), { mat: M.wood, col: timber, k: .02 }).add(limb([0, 2.6, 0], [0, 1.2, -9.3], .035, .035), { mat: M.iron, col: iron, k: .01 }).add(limb([0, 2.6, 0], [0, .1, 2.5], .035, .035), { mat: M.iron, col: iron, k: .01 }).add(box([0, .05, 2.5], [.7, .55, .7], .05), { mat: M.granite, col: [.6, .6, .65], k: .02 }) }),
  sled: make('sled', m => { const L = m.layer(.02); two(s => L.add(rope(bend([s * .36, .04, .9], [s * .36, .04, .2], [s * .36, .03, -.6], [s * .36, .46, -1.0], 8), Array(9).fill(.028)), { mat: M.wood, col: dark })); for (let i = -3; i <= 3; i++) L.add(box([0, .24, i * .22], [.42, .018, .09], .006), { mat: M.wood, col: timber, k: .004 }); two(s => two(q => L.add(limb([s * .36, .05, q * .45], [s * .36, .24, q * .45], .024, .024), { mat: M.wood, col: dark, k: .01 }))) }),
  mic: make('mic', m => { const L = m.layer(.0098), c = hex(0xb9bec6); L.add(turn([0, 0, 0], [[.17, .0], [.17, .02], [.05, .05], [.022, .08], [.020, 1.10]], .004), { mat: M.iron, col: c }).add(rough(limb([0, 1.18, 0], [0, 1.33, 0], .075, .082, .8), q => -.006 * Math.max(0, sin(q[1] * 190))), { mat: M.bronze, col: hex(0xd6dbe2), k: .01 }) }),
}
