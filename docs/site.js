// The page is one long sheet of ice. Scrolling sends a stone down it; rubbing
// the ice in front of the stone wets it, and wet ice carries further and pulls
// the stone that way, just as it does in the game.
import { SAFE } from './play/js/gfx/safe.js'
const $ = s => document.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t))
const calm = matchMedia('(prefers-reduced-motion: reduce)'), run = $('#run'), ctx = run.getContext('2d')
let W = 1, H = 1, S = 1, dpr = 1, long = 1, lanes = [], things = []

// ---- pictures ------------------------------------------------------------------
const cells = { stone: [24, 220, 190, 6], una: [12, 280, 320, 6], unastand: [1, 280, 320, 1], unacheer: [10, 280, 320, 5], gran: [10, 200, 230, 10], pip: [10, 200, 230, 10], dot: [10, 200, 230, 10], vicar: [10, 200, 230, 10], anders: [10, 200, 230, 10], goat: [10, 200, 230, 10], seal: [1, 420, 300, 1], bell: [1, 300, 330, 1], lantern: [1, 180, 260, 1], snowman: [1, 220, 280, 1], old: [24, 220, 190, 6] }
const art = {}
const fetchArt = n => art[n] ??= Object.assign(new Image(), { src: `media/site/${n}.webp` })
for (const n of ['stone', 'una', 'unastand', 'bell', 'lantern', 'seal', 'snowman']) fetchArt(n)
/** Draw a frame of a sheet with a given point of it at x, y. */
function put(n, i, x, y, k, ax = .5, ay = .62, turn = 0, alpha = 1) {
  const im = fetchArt(n), [m, w, h, cols] = cells[n]
  if (!im.complete || !im.naturalWidth) return
  i = ((i | 0) % m + m) % m
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); if (turn) ctx.rotate(turn)
  ctx.drawImage(im, i % cols * w, (i / cols | 0) * h, w, h, -w * k * ax, -h * k * ay, w * k, h * k); ctx.restore()
}
const shade = (x, y, r, a = .34) => { ctx.fillStyle = `rgba(2,10,20,${a})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, 7); ctx.fill() }

// ---- the ice --------------------------------------------------------------------
const FW = 96, film = { w: FW, h: 64, a: new Uint8Array(FW * 64) } // how wet the page is, in a coarse grid
const ice = (() => {
  const gl = $('#ice').getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true })
  if (!gl) return null
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(pr, o) }, pr = gl.createProgram()
  sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }')
  sh(gl.FRAGMENT_SHADER, `precision highp float; precision highp sampler2D;
uniform vec2 uSize; uniform float uTop, uLong, uTime, uSky; uniform sampler2D uFilm;${SAFE}vec2 h2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i).x, h2(i + vec2(1, 0)).x, f.x), mix(h2(i + vec2(0, 1)).x, h2(i + 1.).x, f.x), f.y); }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * n2(p); p = p * 2.03 + 7.1; a *= .5; } return v; }
// How near the closest crack is: the edge between two cells.
float crack(vec2 p) {
  p += (vec2(n2(p * 5.), n2(p * 5. + 9.)) - .5) * .07;
  vec2 i = floor(p), f = fract(p), mg = vec2(0.), mr = vec2(0.); float md = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + h2(i + g) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
  md = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = mg + vec2(x, y), r = g + h2(i + g) - f; if (dot(mr - r, mr - r) > .0001) md = min(md, dot(.5 * (mr + r), unit(r - mr))); }
  return md;
}
void main() {
  vec2 s = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), q = vec2(s.x - uSize.x * .5, s.y + uTop); // page pixels
  float go = q.y / uLong; vec2 p = q / 330.;
  vec4 f = texture2D(uFilm, vec2(s.x / uSize.x, (s.y + uTop) / uLong)); float wet = ramp(.02, .5, f.r);
  vec3 deep = mix(mix(vec3(.004, .016, .036), vec3(.006, .060, .082), ramp(.15, .55, go)), vec3(.003, .014, .032), ramp(.72, .95, go));
  vec3 body = mix(vec3(.035, .20, .27), vec3(.06, .42, .46), ramp(.2, .5, go) * (1. - ramp(.7, .95, go)));
  vec3 c = mix(deep, body, .03 + .42 * power(fbm(p * .8 + 3.), 2.6));
  // Three sheets of cracks, each deeper and slower than the last.
  for (int i = 0; i < 3; i++) {
    float z = float(i), par = z * .13; vec2 w = vec2(q.x * (1. - par * .5), (q.y - (uTop + uSize.y * .5) * par) * 1.4) / (760. - z * 190.) + z * 17.3;
    float d = crack(w), thick = .4 + 1.2 * n2(w * 2.3), line = ramp((.0042 + z * .006) * thick, 0., d), glow = exp(-d * (30. - z * 6.)), here = ramp(.34, .62, n2(w * .9 + 4.));
    // A crack is a sheet standing in the ice, so its lower side is lit too.
    c += (body * 1.5 + .06) * (line * (.95 - z * .3) + glow * .16 * thick) * (1. - z * .25) * here;
  }
  // Bubbles that rose in the autumn and never got out.
  vec2 bw = vec2(q.x, q.y - (uTop + uSize.y * .5) * .08) / 58., bi = floor(bw), r = h2(bi + 3.);
  if (r.x > .86 && n2(bi * .13) > .52) { float d = length(fract(bw) - .5 - (h2(bi) - .5) * .5), R = .07 + .2 * r.y * r.y; c += vec3(.35, .62, .68) * (ramp(R, R - .035, d) * .16 + ramp(.045, 0., abs(d - R)) * .42); }
  // The sky in it. Frost scatters this; a swept path gives it back clean.
  float sway = fbm(vec2(p.x * 1.1 + uTime * .018, p.y * .16 - uTop * .0007 + uTime * .025)), band = power(clamp(1. - abs(sway - .5) * 5., 0., 1.), 2.), rays = .55 + .45 * n2(vec2(q.x * .035 + sway * 9., uTime * .22));
  vec3 aur = mix(vec3(.05, .95, .55), vec3(.42, .22, .95), ramp(.35, .75, fbm(p * .5 + 20.))) * band * rays;
  float frost = ramp(.36, .82, fbm(p * 2.1 + 40.)) * .8 + .16 * n2(q * .5) * n2(p * 6.); frost *= 1. - wet;
  c += aur * uSky * (.20 + .85 * wet) * (1. - frost * .6);
  c = mix(c, vec3(.44, .60, .70), frost * .17);
  float rim = clamp((texture2D(uFilm, vec2((s.x + 5.) / uSize.x, (s.y + uTop) / uLong)).r - f.r) * 3., -1., 1.);
  c += vec3(.5, .8, .85) * abs(rim) * .10 + wet * vec3(.015, .06, .07);
  c = c / (1. + c * .35); c = power(c, .4545) * 1.02 - .02;
  float a = ramp(uSize.y * .52, uSize.y * .80, s.y + uTop); // the shore is a photograph
  gl_FragColor = vec4(c * a, a);
}`)
  gl.linkProgram(pr); gl.useProgram(pr)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  const u = n => gl.getUniformLocation(pr, n), at = { size: u('uSize'), top: u('uTop'), long: u('uLong'), time: u('uTime'), sky: u('uSky') }
  return { scale: 1, draw(top, time) {
    const c = gl.canvas, w = Math.round(W * this.scale), h = Math.round(H * this.scale)
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
    gl.viewport(0, 0, w, h); gl.uniform2f(at.size, w, h); gl.uniform1f(at.top, top * this.scale); gl.uniform1f(at.long, long * this.scale); gl.uniform1f(at.time, time); gl.uniform1f(at.sky, 1)
    if (film.new) { film.new = false; gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, film.w, film.h, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, film.a) }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  } }
})()
const wetAt = (x, y) => { const i = clamp(x / W * film.w | 0, 0, film.w - 1), j = clamp(y / long * film.h | 0, 0, film.h - 1); return film.a[j * film.w + i] / 255 }
function wipe(x, y, r, much) {
  const cx = W / film.w, cy = long / film.h
  for (let j = Math.max(0, (y - r) / cy | 0); j <= Math.min(film.h - 1, (y + r) / cy); j++) for (let i = Math.max(0, (x - r) / cx | 0); i <= Math.min(film.w - 1, (x + r) / cx); i++) {
    const d = Math.hypot((i + .5) * cx - x, ((j + .5) * cy - y) * 1.5) / r; if (d < 1) { const k = j * film.w + i; film.a[k] = Math.min(255, film.a[k] + much * (1 - d * d) * 255) }
  }
  film.new = true
}

// ---- the lie of the page ---------------------------------------------------------
const house = $('#play'), rings = $('.rings')
let button = [0, 0], hog = 0, words = [], veil = 1
function lay() {
  W = document.documentElement.clientWidth; H = innerHeight; long = document.documentElement.scrollHeight; dpr = Math.min(devicePixelRatio || 1, 2)
  S = W < 900 ? .62 : clamp(W / 1500, .74, 1)
  run.width = W * dpr; run.height = run.clientHeight * dpr
  if (ice) ice.scale = Math.min(dpr, Math.sqrt(1.5e6 / (W * H)))
  const h = Math.min(2048, Math.ceil(long / 9)); if (h !== film.h) { film.h = h; film.a = new Uint8Array(film.w * h); film.new = true }
  const box = e => { const r = e.getBoundingClientRect(); return [r.top + scrollY, r.height] }
  lanes = []; const rung = new Map(things.map(t => [t.id, t])); things = []
  for (const s of document.querySelectorAll('main > section')) {
    const [t, h] = box(s), narrow = W < 900, x = narrow ? .5 : +s.dataset.lane; lanes.push([t + h * .5, x])
    for (const [i, d] of (s.dataset.things?.split(' ') ?? []).entries()) { const [kind, at, side] = d.split(':'), id = t.toFixed(0).length + kind + lanes.length + i, y = narrow ? t + (i % 2 ? h - 46 : 40) : t + h * at; things.push(Object.assign(rung.get(id) ?? { id, kind, t: 9, off: 0 }, { y, side: +side })) }
  }
  words = [...document.querySelectorAll('main > section:not(.hero):not(.house) :is(h2, p)')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.right, r.bottom + scrollY] })
  const r = box(rings); button = [W / 2, r[0] + r[1] / 2]; hog = button[1] - H * .86
}
const laneAt = y => { let i = 0; while (i < lanes.length - 2 && lanes[i + 1][0] < y) i++; const [a, x] = lanes[i], [b, z] = lanes[i + 1] ?? lanes[i]; return W * lerp(x, z, ease((y - a) / Math.max(1, b - a))) }

// ---- the stone --------------------------------------------------------------------
const stone = { x: 0, y: 0, vx: 0, vy: 0, roll: 0, free: false, done: false, aside: 0 }
const una = { x: 0, y: 0, phase: 0, out: 9 }, hand = { x: 0, y: 0, vx: 0, vy: 0, t: 9, on: false }
const spray = [], crowd = []; let old = null, cheer = 0, best = null, throws = 0
function letGo() {
  const x = W / 2 + (Math.random() - .5) * 60 * S
  Object.assign(stone, { x, y: hog, vx: (Math.random() < .5 ? -1 : 1) * (10 + Math.random() * 12) * S, free: true, done: false }); throws++
  // Unswept it dies in the rings, short of the button.
  stone.vy = Math.sqrt(2 * 78 * (button[1] - hog - (165 + Math.random() * 75) * S)); film.a.fill(0, (hog / long * film.h | 0) * film.w); film.new = true; $('#call').textContent = 'Here it comes. Sweep in front of it.'; house.classList.remove('won')
}
function settle() {
  stone.done = true; stone.vy = 0
  const d = Math.hypot(stone.x - button[0], (stone.y - button[1]) * 1.5) / (147 * .6 * S), hit = d < .75 // in stone's own metres
  if (hit) { cheer = 4; house.classList.add('won'); sound('fanfare'); fetchArt('unacheer') }
  best = Math.min(best ?? 99, d)
  $('#call').textContent = hit ? `On the button. ${throws === 1 ? 'First time, too. ' : ''}That’s your cue.` : d > 5 ? `${d.toFixed(1)} metres out. Morven says no more about it.` : `${d.toFixed(1)} metres from the button. ${stone.y < button[1] ? 'A bit more broom.' : 'A bit less broom.'}`
}

function step(dt) {
  const top = scrollY, near = button[1] - H * .62 < top + H * .5 && top > hog - H * .5
  if (!stone.free) {
    // Pushed along by the page.
    const want = top < 4 ? H * .84 : top + H * .5 - Math.max(0, (H * .5 - top) * .1), dy = (Math.max(H * .84, Math.min(want, hog)) - stone.y) * (1 - Math.exp(-5.5 * dt))
    stone.y += dy; stone.vy = dy / dt
    const l = wetAt(stone.x - 46 * S, stone.y + 50 * S), r = wetAt(stone.x + 46 * S, stone.y + 50 * S)
    stone.aside = clamp(stone.aside + (r - l) * Math.abs(dy) * .5, -110 * S, 110 * S) * Math.exp(-Math.abs(dy) * .0006)
    const x = laneAt(stone.y) + stone.aside; stone.x += (x - stone.x) * (1 - Math.exp(-7 * dt))
    if (top > button[1] - H * .72) letGo()
  } else if (!stone.done) {
    const ahead = [-34, 0, 34].map(k => Math.max(wetAt(stone.x + k * S, stone.y + 44 * S), wetAt(stone.x + k * S, stone.y + 12 * S)))
    const wet = Math.max(...ahead), v = stone.vy
    stone.vy -= (78 - 64 * Math.sqrt(wet)) * dt; stone.vx += ((ahead[2] - ahead[0]) * 60 * S + Math.sign(stone.vx) * 2.4 * (1 - wet)) * dt; stone.vx *= Math.exp(-.25 * dt)
    stone.x += stone.vx * dt; stone.y += (v + stone.vy) / 2 * dt
    if (stone.vy <= 1) settle()
  } else if (top < hog - H * .7) { stone.free = stone.done = false; stone.aside = 0 }
  stone.roll += clamp(stone.vy, -900, 900) * dt * .011
  // The broom: yours when you are near the stone, hers when you are not.
  hand.t += dt; const mine = hand.t < 1.1 && Math.hypot(hand.x - stone.x, hand.y - stone.y - 70 * S) < 330 * S
  const beat = una.phase * 6.283, goal = mine ? [hand.x, hand.y] : [stone.x + (64 + Math.sin(beat) * 9) * S, stone.y + 44 * S], k = 1 - Math.exp(-(mine ? 26 : 8) * dt)
  una.x += (goal[0] - una.x) * k; una.y += (goal[1] - una.y) * k; if (Math.hypot(goal[0] - una.x, goal[1] - una.y) > 900) { una.x = goal[0]; una.y = goal[1] }
  una.out = mine || Math.abs(stone.vy) > 14 ? 0 : una.out + dt; una.phase += dt * (una.out < .25 ? 1.9 : 0)
  if (mine && hand.t < .12) { const v = Math.hypot(hand.vx, hand.vy); wipe(una.x, una.y, 40 * S, clamp(v / 900, .08, .9) * dt * 9); if (Math.random() < v * dt * .05) for (let i = 0; i < 3; i++) spray.push({ x: una.x, y: una.y, vx: hand.vx * .12 + (Math.random() - .5) * 90, vy: hand.vy * .1 - 30 - Math.random() * 90, t: 0, r: 1 + Math.random() * 2.4 }) }
  if (Math.abs(stone.vy) > 60 && Math.random() < .7) spray.push({ x: stone.x + (Math.random() - .5) * 60 * S, y: stone.y + 14, vx: (Math.random() - .5) * 60, vy: -stone.vy * .1 - Math.random() * 40, t: 0, r: .8 + Math.random() * 1.6 })
  for (const q of spray) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 190 * dt } while (spray.length && spray[0].t > .7 || spray.length > 240) spray.shift()
  // Wet ice freezes over again.
  if ((step.n = (step.n ?? 0) + 1) % 12 === 0) { const a = film.a; for (let i = 0; i < a.length; i++) if (a[i]) a[i] = a[i] > 2 ? a[i] - 1 - (a[i] >> 7) : 0; film.new = true }
  // Things in the way.
  for (const t of things) {
    t.t += dt; t.x = laneAt(t.y) + t.side * (t.kind === 'bell' ? 0 : 74) * S + t.off
    if (t.t > 2 && !t.down && Math.abs(stone.y - t.y) < 26 + Math.abs(stone.vy) * dt && Math.abs(stone.vy) > 30 && Math.abs(stone.x - t.x) < 120 * S) bump(t)
    if (t.kind === 'seal') { const go = t.moved ? t.side * 120 * S : 0; t.off += (go - t.off) * (1 - Math.exp(-2.5 * dt)) }
  }
  // Under the ice while there is something to read on top of it.
  const read = words.some(([a, b, c, d]) => c > stone.x - 50 * S && a < stone.x + 95 * S && d > stone.y - 55 * S && b < stone.y + 75 * S); veil += ((read ? .22 : 1) - veil) * (1 - Math.exp(-9 * dt))
  cheer = Math.max(0, cheer - dt)
  for (const c of crowd) { c.y += c.v * dt; c.p += dt * 2; wipe(c.x, c.y, 34 * S, dt * 5) } if (crowd.length && crowd.every(c => c.y > scrollY + H + 300)) crowd.length = 0
  if (old) { old.y += 520 * dt; old.x = laneAt(old.y) + Math.sin(old.y * .002) * 60 - 150 * S; old.roll += dt * 3; if (old.y > scrollY + H + 200) old = null }
  $('.bar').classList.toggle('on', top > H * .5)
  // How far down the fjord you are.
  const far = clamp((stone.y - H * .84) / (button[1] - H * .84), 0, 1); $('#metres').textContent = Math.round(far * 11000).toLocaleString('en-GB')
}
const rung = new Set()
function bump(t) {
  t.t = 0
  if (t.kind === 'bell') { sound('bell', things.filter(q => q.kind === 'bell').indexOf(t)); rung.add(t); if (rung.size === things.filter(q => q.kind === 'bell').length) { rung.clear(); setTimeout(() => { sound('fanfare'); note('Morven: “All five. In order, too.”') }, 700) } }
  if (t.kind === 'lantern') { t.lit = true; sound('lantern') }
  if (t.kind === 'snowman') { t.down = true; sound('snow') }
  if (t.kind === 'seal' && !t.moved) { t.moved = true; sound('seal'); note(bump.seals = bump.seals ? 'So would the other seal.' : 'The seal would like it noted that it was asleep.') }
}

function draw() {
  const top = scrollY, vis = y => y > top - 260 && y < top + H + 260
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, run.height); ctx.translate(0, -top)
  const all = []
  for (const t of things) if (vis(t.y)) all.push([t.y, () => {
    const k = S * .62
    if (t.kind === 'bell') { const s = Math.sin(t.t * 9) * Math.exp(-t.t * 1.6) * .07; shade(t.x, t.y, 100 * S, .16); put('bell', 0, t.x, t.y, k * 1.25, .5, .86, s) }
    if (t.kind === 'lantern') { shade(t.x, t.y, 34 * S); if (t.lit) { const g = ctx.createRadialGradient(t.x, t.y - 26, 0, t.x, t.y - 26, 170 * S); g.addColorStop(0, '#ffcf6e88'); g.addColorStop(1, '#ffcf6e00'); ctx.fillStyle = g; ctx.fillRect(t.x - 200, t.y - 230, 400, 420) } put('lantern', 0, t.x, t.y, k * .95, .5, .74, 0, t.lit ? 1 : .8) }
    if (t.kind === 'seal') { shade(t.x, t.y + 6, 78 * S); put('seal', 0, t.x, t.y, k * .95, .5, .55, Math.sin(t.t * 7) * Math.exp(-t.t * 2) * .05) }
    if (t.kind === 'snowman') { shade(t.x, t.y, 48 * S); put('snowman', 0, t.x, t.y, k, .5, .8, t.down ? ease(t.t * 2.2) * 1.45 * t.side : 0) }
  }])
  if (vis(stone.y)) all.push([stone.y, () => { const k = S * .6; ctx.save(); ctx.globalAlpha = veil; shade(stone.x, stone.y + 10 * S, 54 * S, .5); ctx.save(); ctx.translate(stone.x, stone.y + 34 * S); ctx.scale(1, -.8); put('stone', stone.roll * 3.82, 0, -34 * S, k, .5, .6, 0, .16); ctx.restore(); put('stone', stone.roll * 3.82, stone.x, stone.y, k, .5, .6) ; ctx.restore() }])
  if (vis(una.y)) all.push([una.y - 40, () => {
    ctx.save(); ctx.globalAlpha = veil
    const k = S * .66
    if (cheer) put('unacheer', cheer * 11, una.x + 36, una.y, k, .5, .8)
    else if (una.out > .25) { shade(una.x + 36 * S, una.y, 34 * S, .3); put('unastand', 0, una.x + 40 * S, una.y, k, .5, .74) }
    else { shade(una.x + 34 * S, una.y - 34 * S, 38 * S, .3); put('una', una.phase * 12, una.x, una.y, k, .44, .73) }
    ctx.restore()
  }])
  for (const c of crowd) all.push([c.y - 30, () => put(c.who, c.p * 10, c.x, c.y, S * .72, .44, .73)])
  if (old) all.push([old.y, () => { shade(old.x, old.y + 10, 54 * S, .4); put('old', old.roll * 3.82, old.x, old.y, S * .6, .5, .6, 0, .9) }])
  all.sort((a, b) => a[0] - b[0]).forEach(a => a[1]())
  ctx.fillStyle = '#e8f8ff'; for (const q of spray) { ctx.globalAlpha = .8 * (1 - q.t / .7); ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7); ctx.fill() } ctx.globalAlpha = 1
}

// ---- sound: off until asked for, and borrowed from the game ----------------------
let ac = null, cuts = null, loud = false
const keys = { bell: 'bell', lantern: 'ice', snow: 'snow', seal: 'seal', fanfare: 'cheer' }
async function wake() {
  ac ??= new AudioContext(); ac.resume()
  cuts ??= Promise.all([fetch('play/assets/audio/index.json').then(r => r.json()), fetch('play/assets/audio/fx.mp3').then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b))])
}
async function sound(what, i = 0) {
  if (!loud) return
  const [ix, buf] = await cuts, name = keys[what]
  const list = ix.fx[name], [at, len] = list[i % list.length], s = ac.createBufferSource(), g = ac.createGain()
  s.buffer = buf; g.gain.value = .6; if (what === 'bell') s.playbackRate.value = [1, 1.122, 1.26, 1.498, 1.682][i % 5]; s.connect(g).connect(ac.destination); s.start(0, at, len)
}
$('#sound').onclick = e => { loud = !loud; e.target.textContent = loud ? 'Sound on' : 'Sound off'; e.target.setAttribute('aria-pressed', loud); if (loud) wake().then(() => sound('bell')) }

// ---- the wireless ------------------------------------------------------------------
const shows = [
  ['FEUD', ['M', 'If you’ve just joined us, Nether Skerry and Over Skerry haven’t spoken since 1926.'], ['T', 'Except us.'], ['M', 'We’re not speaking, Tam. We’re commentating.']],
  ['BAILIFF', ['T', 'Is that a goat?'], ['M', 'That’s Bailiff. He collects.']],
  ['NARROWS', ['T', 'My grandmother said you could hear our village from here.'], ['M', 'What did it sound like?'], ['T', 'Arguing.']],
  ['1926', ['T', 'It was the last stone of the last match. Too close to call. Somebody had to measure.'], ['M', 'And nobody ever did.'], ['T', 'Your lot wouldn’t.'], ['M', 'Your lot couldn’t find it.']],
]
let show = 0, busy = 0
$('#tune').onclick = async e => {
  const b = e.target, turn = ++busy, [id, ...lines] = shows[show]; show = (show + 1) % shows.length; $('.radio').classList.add('on'); b.textContent = 'Another'
  $('#airing')?.remove(); const a = Object.assign(new Audio(`media/radio-${id.toLowerCase()}.mp3`), { id: 'airing', hidden: true }); document.body.append(a)
  const cues = (await fetch('media/radio.json').then(r => r.json()))[id]
  const say = i => { $('#said').innerHTML = '<b></b>'; $('#said b').textContent = { M: 'Morven', T: 'Tam' }[lines[i][0]]; $('#said').append(' ' + lines[i][1]) }
  let at = -1; a.ontimeupdate = () => { if (turn !== busy) return; const i = cues.findLastIndex(t => a.currentTime >= t - .05); if (i !== at && i >= 0) say(at = i) }
  a.onended = () => { a.remove(); if (turn === busy) $('.radio').classList.remove('on') }
  a.play().catch(() => say(0))
}

// ---- hands -------------------------------------------------------------------------
addEventListener('pointermove', e => { const x = e.clientX, y = e.clientY + scrollY, n = performance.now(), dt = Math.max(.004, (n - (hand.at ?? n - 16)) / 1000); hand.at = n; hand.vx = lerp(hand.vx, (x - hand.x) / dt, .5); hand.vy = lerp(hand.vy, (y - hand.y) / dt, .5); hand.x = x; hand.y = y; hand.t = 0 }, { passive: true })
addEventListener('pointerdown', e => { hand.x = e.clientX; hand.y = e.clientY + scrollY; hand.at = performance.now(); for (const t of things) if (t.kind !== 'lantern' && Math.hypot(t.x - hand.x, t.y - 40 - hand.y) < 80 * S && !e.target.closest('a, button, video')) poke(t) }, { passive: true })
const grumbles = ['Mm. No, no. Carry on.', 'I’m sure it was an accident.', 'I shall be writing to somebody.', 'Very well. I’ll move.']
function poke(t) { if (t.kind !== 'seal') { t.down = false; return bump(t) } t.t = 0; sound('seal'); note(`Seal: “${grumbles[t.n ??= 0]}”`); if (++t.n >= grumbles.length) { t.n = 0; t.moved = !t.moved } }
$('#again').onclick = () => { scrollTo({ top: button[1] - H * .7, behavior: calm.matches ? 'auto' : 'smooth' }); letGo() }

// Say it, and they come.
let typed = ''; const hurry = () => {
  if (crowd.length) return; note('“HURRY HARD!”')
  ;['gran', 'pip', 'dot', 'vicar', 'anders', 'goat'].forEach((who, i) => { fetchArt(who); for (let k = 0; k < 2; k++) crowd.push({ who, x: W * (.12 + .76 * ((i * 2 + k * 5) % 12) / 11), y: scrollY - 120 - (i * 7 + k * 3) % 11 * 34, v: 430 + (i * 37 + k * 71) % 90, p: i * .17 + k * .4 }) })
}
addEventListener('keydown', e => { if (e.key.length === 1) { typed = (typed + e.key.toLowerCase()).slice(-5); if (typed === 'hurry') hurry() } })
let taps = 0; $('#name').onclick = () => { clearTimeout(hurry.t); hurry.t = setTimeout(() => taps = 0, 1200); if (++taps >= 3) { taps = 0; hurry() } }

// Bailiff will eat anything.
let bites = 0; $('#bailiff').onclick = e => {
  const p = $('#crumbs'), all = p.textContent, menu = ['No accounts, cookies or player tracking. This website counts visitors, page views and play', 'No accounts, cookies or player tracking. This website counts visitors', 'No accounts, cookies or player tracking.', 'No accounts, cookies', 'No', '', 'He’s eaten the notice. It said: no accounts, cookies or player tracking, only a count of visitors, page views and play clicks.']
  e.currentTarget.classList.add('on'); setTimeout(() => $('#bailiff').classList.remove('on'), 500); p.textContent = menu[Math.min(bites, menu.length - 1)]; bites = bites < menu.length - 1 ? bites + 1 : bites
}
const pad = document.body.appendChild(Object.assign(document.createElement('p'), { className: 'note', role: 'status' }))
function note(t) { pad.textContent = t; pad.classList.add('on'); clearTimeout(note.t); note.t = setTimeout(() => pad.classList.remove('on'), 3400) }

// If you stay long enough, something goes past.
let quiet = 0; setInterval(() => { if (document.hidden) return; if (++quiet === 75) { fetchArt('old'); old = { x: 0, y: scrollY - 200, roll: 0 }; setTimeout(() => note('Una: “Whose stone is that?”'), 900); console.log('Morven: Nobody threw that.') } }, 1000)
console.log('%cHurry hard!', 'font: 900 40px Londrina Solid, Impact; color: #d8382c', '\nTry typing it.')

// ---- films, transcript, and the clock ------------------------------------------------
const seen = new IntersectionObserver(es => { for (const { target: v, isIntersecting: on } of es) { if (on && !v.src) v.src = v.dataset.src; on && !calm.matches ? v.play().catch(() => {}) : v.pause() } }, { rootMargin: '120px' })
document.querySelectorAll('video[data-src]').forEach(v => { if (calm.matches) v.controls = true; seen.observe(v) })
$('details').addEventListener('toggle', async () => { const t = $('#transcript'); if (!t.childNodes.length) for (const l of (await (await fetch('media/trailer.txt')).text()).trim().split('\n\n')) t.append(Object.assign(document.createElement('p'), { textContent: l })) })
lay(); stone.y = H * .84; stone.x = laneAt(stone.y); una.x = stone.x + 64; una.y = stone.y + 44
addEventListener('resize', lay); addEventListener('load', lay); new ResizeObserver(lay).observe(document.querySelector('main')); document.fonts?.ready.then(lay)
let last = performance.now(), clock = 0
function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(.05, (now - last) / 1000); last = now; if (document.hidden || dt <= 0) return
  clock += calm.matches ? 0 : dt; step(dt); draw(); ice?.draw(scrollY, clock)
}
requestAnimationFrame(frame)
window.site = { stone, una, hand, get button() { return button }, things, get film() { return film }, hurry }
