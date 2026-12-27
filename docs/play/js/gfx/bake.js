import { FULL } from './sky.js'
// Tiling textures drawn once on the GPU at start-up: general noise, and the
// inside of the ice (cracks, hairlines, bubbles, cloud).

const TILE = /* glsl */`
in vec2 vUV; out vec4 o;
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p, float t) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define W(a) mod(a, t)
  return mix(mix(h1(W(i)), h1(W(i + vec2(1, 0))), f.x), mix(h1(W(i + vec2(0, 1))), h1(W(i + vec2(1, 1))), f.x), f.y);
}
float gn(vec2 p, float t) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define GR(a) dot(normalize(h2(mod(i + a, t)) - .5), f - a)
  return mix(mix(GR(vec2(0)), GR(vec2(1, 0)), u.x), mix(GR(vec2(0, 1)), GR(vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p, float t, int n) { float s = 0., a = .5; for (int i = 0; i < n; i++) { s += a * gn(p, t); p *= 2.; t *= 2.; a *= .5; } return s; }
// Distance to the nearest Voronoi edge, tiling every t cells.
vec3 edges(vec2 p, float t) {
  vec2 n = floor(p), f = fract(p), mg = vec2(0.), mr = vec2(0.); float md = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(i, j), r = g + h2(mod(n + g, t)) - f; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  float id = h1(mod(n + mg, t)); md = 8.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = mg + vec2(i, j), r = g + h2(mod(n + g, t)) - f;
    if (dot(mr - r, mr - r) > .00001) md = min(md, dot(.5 * (mr + r), normalize(r - mr)));
  }
  return vec3(md, id, 0.);
}
`

const NOISE_TEX = TILE + /* glsl */`
void main() {
  float a = fbm(vUV * 6., 6., 7);
  float r = 1. - abs(fbm(vUV * 5. + 3.1, 5., 6)) * 3.2;
  vec3 e = edges(vUV * 24., 24.);
  o = vec4(clamp(a * 1.05 + .5, 0., 1.), clamp(r, 0., 1.), clamp(e.x * 2.2, 0., 1.), h1(floor(vUV * 512.) + 11.));
}
`

const ICE_TEX = TILE + /* glsl */`
void main() {
  // 16 m tile. Great cracks wander; hairlines branch inside the plates.
  vec2 warp = vec2(fbm(vUV * 8., 8., 5), fbm(vUV * 8. + 4.7, 8., 5));
  vec2 fine = vec2(fbm(vUV * 40., 40., 3), fbm(vUV * 40. + 9.2, 40., 3));
  vec3 e = edges(vUV * 3. + warp * .55 + fine * .05, 3.);
  float w = .35 + .65 * vn(vUV * 9., 9.);
  float major = exp(-e.x * 150. / w) + .30 * exp(-e.x * 26.) * vn(vUV * 21., 21.);
  vec3 e2 = edges(vUV * 11. + warp * 1.4 + fine * .16, 11.);
  float keep = smoothstep(.42, .7, vn(vUV * 7. + 2., 7.));
  float hair = exp(-e2.x * 95.) * keep + .5 * exp(-edges(vUV * 27. + warp * 3., 27.).x * 60.) * keep * keep;
  // Bubbles: flat pearls in clusters, brighter at the rim.
  float b = 0.;
  for (int k = 0; k < 3; k++) {
    float n = k == 0 ? 22. : k == 1 ? 46. : 90.;
    vec2 q = vUV * n, id = floor(q), f = fract(q) - .5;
    vec2 r = h2(mod(id, n) + float(k) * 31.);
    float on = smoothstep(.55, .72, vn(vUV * 6. + float(k) * 2., 6.)) * step(.35, r.x);
    float rad = .12 + .3 * r.y * r.y, d = length(f - (r - .5) * .3) / rad;
    b = max(b, on * (smoothstep(1., .8, d) * .35 + exp(-pow((d - .84) * 9., 2.)) * .8 + .9 * smoothstep(.3, .0, length(f - (r - .5) * .3 - vec2(-.3, .35) * rad) / rad)));
  }
  float cloud = clamp(fbm(vUV * 5. + warp, 5., 6) * 1.2 + .5, 0., 1.);
  o = vec4(clamp(major, 0., 1.), clamp(hair, 0., 1.), clamp(b, 0., 1.), cloud);
}
`

export function bake(ctx, size = 1024) {
  const out = {}
  for (const [name, fs, n] of [['noise', NOISE_TEX, 512], ['ice', ICE_TEX, size]]) {
    const t = ctx.target({ w: n, h: n, color: ['rgba8'], mips: true })
    const { gl } = ctx, tex = t.tex[0]
    gl.bindTexture(gl.TEXTURE_2D, tex.t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
    if (ctx.aniso) gl.texParameterf(gl.TEXTURE_2D, ctx.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8)
    ctx.screen(ctx.program(FULL, fs), t, {})
    tex.mip()
    out[name] = tex
  }
  return out
}
