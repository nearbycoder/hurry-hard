import { lerp, norm, clamp } from './math.js'
// Light and weather along the fjord. Colours are linear.
const moods = [
  { // The harbour: blue hour, the last pink behind the mountains.
    at: 0, sun: [-.66, .52, -.10], dusk: [.16, 0, -1], sunCol: [.52, .70, 1.10], zenith: [.008, .032, .125], middle: [.030, .100, .30], horizon: [.24, .20, .42], glow: [1.25, .40, .42],
    ambUp: [.115, .215, .47], ambDn: [.045, .10, .17], fog: [.42, .74, 1.10], thick: .00058, aurora: .80, violet: .8, turquoise: .45, snow: .42, night: .75,
    deep: [.004, .022, .040], shallow: [.045, .36, .40], exposure: 1.18,
  },
  { // The narrows: moonlight down a crack in the mountains.
    at: 1500, sun: [.78, .40, -.20], dusk: [-.2, 0, -1], sunCol: [.74, .96, 1.42], zenith: [.006, .018, .06], middle: [.018, .055, .15], horizon: [.10, .17, .33], glow: [.32, .30, .62],
    ambUp: [.10, .195, .41], ambDn: [.04, .09, .15], fog: [.9, 1, 1.15], thick: .00105, aurora: 1.15, violet: .55, turquoise: .4, snow: .75, night: 1,
    deep: [.003, .016, .034], shallow: [.035, .30, .38], exposure: 1.28,
  },
  { // The glacier: sunrise from the top of the world.
    at: 4000, sun: [.70, .36, -.42], dusk: [.42, 0, -.88], sunCol: [2.5, 1.45, .82], zenith: [.05, .13, .36], middle: [.24, .34, .58], horizon: [1.0, .60, .42], glow: [2.2, .95, .38],
    ambUp: [.32, .43, .66], ambDn: [.12, .27, .32], fog: [1, .98, .98], thick: .00050, aurora: .16, violet: .6, turquoise: 1, snow: .55, night: .08,
    deep: [.008, .075, .10], shallow: [.09, .62, .62], exposure: .92,
  },
  { // The far shore: full night, the whole sky alight.
    at: 8100, sun: [-.55, .60, -.20], dusk: [.1, 0, -1], sunCol: [.42, .95, .78], zenith: [.005, .014, .05], middle: [.012, .05, .115], horizon: [.06, .17, .26], glow: [.24, .20, .52],
    ambUp: [.11, .31, .42], ambDn: [.04, .13, .16], fog: [.9, 1.05, 1.05], thick: .00052, aurora: 1.75, violet: 1, turquoise: .5, snow: .3, night: 1,
    deep: [.003, .018, .034], shallow: [.035, .38, .40], exposure: 1.25,
  },
]
const spans = [[950, 1450], [3440, 3560], [7350, 8000]]
export function moodAt(y) {
  let i = 0, t = 0
  for (; i < 3; i++) { if (y < spans[i][1]) { t = clamp((y - spans[i][0]) / (spans[i][1] - spans[i][0])); break } }
  const a = moods[Math.min(i, 3)], b = moods[Math.min(i + 1, 3)], m = {}
  t = t * t * (3 - 2 * t)
  for (const k in a) m[k] = Array.isArray(a[k]) ? a[k].map((v, j) => lerp(v, b[k][j], t)) : lerp(a[k], b[k], t)
  m.sun = norm(m.sun); m.dusk = norm(m.dusk)
  return m
}
