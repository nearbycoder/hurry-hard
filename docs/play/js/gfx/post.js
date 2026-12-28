import { FRAME, NOISE } from './common.js'
import { FULL } from './sky.js'

const AO = /* glsl */`${FRAME}${NOISE}
in vec2 vUV; out vec4 o; uniform sampler2D uDepth;
// This pass is half the size of the picture, so its pixels fall on the corner of
// four depths. Snap to one of them, and rebuild from that same point.
vec2 snap(vec2 uv) { vec2 s = vec2(textureSize(uDepth, 0)); return (floor(uv * s + .25) + .5) / s; }
vec3 at(vec2 uv) { uv = snap(uv); float z = textureLod(uDepth, uv, 0.).r; vec4 p = uInvVP * vec4(uv * 2. - 1., z * 2. - 1., 1.); return p.xyz / p.w - uEye.xyz; }
void main() {
  vec2 c = snap(vUV); vec3 p = at(c); float d = length(p);
  if (d > 160.) { o = vec4(1.); return; }
  vec2 e = 1. / vec2(textureSize(uDepth, 0));
  vec3 l = p - at(c - vec2(e.x, 0.)), r = at(c + vec2(e.x, 0.)) - p, b = p - at(c - vec2(0., e.y)), t = at(c + vec2(0., e.y)) - p;
  vec3 n = unit(cross(dot(l, l) < dot(r, r) ? l : r, dot(b, b) < dot(t, t) ? b : t));
  float R = .55 + d * .02, sum = 0., a0 = hash1(gl_FragCoord.xy) * 6.283;
  float px = R / max(d, .05) * 1.1;
  for (int i = 0; i < AO_TAPS; i++) {
    float k = (float(i) + .5) / float(AO_TAPS), a = a0 + float(i) * 2.39996;
    vec2 uv = c + vec2(cos(a) * uRes.y / uRes.x, sin(a)) * px * k; if (uv != clamp(uv, 0., 1.)) continue; // nothing is known past the edge
    vec3 q = at(uv) - p; float l2 = dot(q, q);
    sum += max(dot(q, n) - .03 - .012 * d, 0.) / (l2 + .02) * ramp(R * R * 1.6, 0., l2);
  }
  float ao = max(0., 1. - sum * 1.25 * R / float(AO_TAPS) * 1.6);
  o = vec4(mix(ao, 1., ramp(60., 160., d)));
}
`
const AO_BLUR = /* glsl */`
in vec2 vUV; out vec4 o; uniform sampler2D uTex;
void main() { vec2 e = 1. / vec2(textureSize(uTex, 0)); float s = 0.; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) s += texture(uTex, vUV + (vec2(x, y) + .5) * e).r; o = vec4(s / 16.); }
`
const DOWN = /* glsl */`
in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform float uFirst;
vec3 s(vec2 d) { vec3 c = min(texture(uTex, vUV + d / vec2(textureSize(uTex, 0))).rgb, vec3(60.)); return c; }
void main() {
  vec3 a = s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1));
  vec3 b = s(vec2(-2, 0)) + s(vec2(2, 0)) + s(vec2(0, -2)) + s(vec2(0, 2));
  vec3 c = s(vec2(0)) * .2 + a * .15 + b * .05;
  if (uFirst > 0.) { float l = max(c.r, max(c.g, c.b)); c *= ramp(uFirst * .6, uFirst * 1.8, l); }
  o = vec4(c, 1.);
}
`
const UP = /* glsl */`
in vec2 vUV; out vec4 o; uniform sampler2D uTex, uUnder; uniform float uMix;
void main() {
  vec2 e = 1. / vec2(textureSize(uTex, 0)); vec3 c = texture(uTex, vUV).rgb * 4.;
  c += (texture(uTex, vUV + vec2(e.x, 0.)).rgb + texture(uTex, vUV - vec2(e.x, 0.)).rgb + texture(uTex, vUV + vec2(0., e.y)).rgb + texture(uTex, vUV - vec2(0., e.y)).rgb) * 2.;
  c += texture(uTex, vUV + e).rgb + texture(uTex, vUV - e).rgb + texture(uTex, vUV + vec2(e.x, -e.y)).rgb + texture(uTex, vUV + vec2(-e.x, e.y)).rgb;
  o = vec4(c / 16. * uMix + texture(uUnder, vUV).rgb, 1.);
}
`
const FINAL = /* glsl */`${FRAME}${NOISE}
in vec2 vUV; out vec4 o;
uniform sampler2D uColor, uBloom, uAO; uniform vec4 uGrade; // exposure, bloom, vignette, saturation
uniform vec4 uLens; // speed blur, fringe, fade, grain
vec3 aces(vec3 x) {
  const mat3 a = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777);
  const mat3 b = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
  x = a * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(b * x, 0., 1.);
}
void main() {
  vec2 c = vUV - .5; float r2 = dot(c, c);
  vec3 col;
#ifdef LENS
  // Radial smear at speed, strongest at the edges of the frame.
  vec2 dir = (vUV - vec2(.5, .56)) * uLens.x * ramp(.03, .4, r2);
  if (uLens.x > .001) {
    float j = hash1(gl_FragCoord.xy); col = vec3(0.);
    for (int i = 0; i < 8; i++) col += texture(uColor, vUV - dir * (float(i) + j) / 8.).rgb;
    col /= 8.;
  } else col = texture(uColor, vUV).rgb;
  vec2 f = c * r2 * uLens.y;
  col.r = mix(col.r, texture(uColor, vUV - f).r, .8); col.b = mix(col.b, texture(uColor, vUV + f).b, .8);
#else
  col = texture(uColor, vUV).rgb;
#endif
#ifdef USE_AO
  col *= mix(vec3(.10, .16, .24), vec3(1.), texture(uAO, vUV).r);
#endif
  col += texture(uBloom, vUV).rgb * uGrade.y;
  col *= uGrade.x;
  col *= 1. - uGrade.z * ramp(.12, .62, r2);
  col = aces(col);
  float l = luma(col);
  col = mix(vec3(l), col, uGrade.w);
  // Cool shadows, warm lamps.
  col += vec3(-.012, .004, .028) * (1. - ramp(0., .45, l));
  col = power(col, 1. / 2.2);
  col += (hash1(gl_FragCoord.xy + fract(uEye.w) * 91.) - .5) * uLens.w;
  o = vec4(col * uLens.z, luma(col));
}
`
const FXAA = /* glsl */`
in vec2 vUV; out vec4 o; uniform sampler2D uTex;
void main() {
  vec2 e = 1. / vec2(textureSize(uTex, 0));
  float nw = texture(uTex, vUV + vec2(-1, -1) * e).a, ne = texture(uTex, vUV + vec2(1, -1) * e).a, sw = texture(uTex, vUV + vec2(-1, 1) * e).a, se = texture(uTex, vUV + vec2(1, 1) * e).a;
  vec4 m = texture(uTex, vUV); float lo = min(m.a, min(min(nw, ne), min(sw, se))), hi = max(m.a, max(max(nw, ne), max(sw, se)));
  if (hi - lo < max(.04, hi * .1)) { o = vec4(m.rgb, 1.); return; }
  vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
  d = clamp(d / (min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * .03125, .0078)), -8., 8.) * e;
  vec3 a = .5 * (texture(uTex, vUV + d * (1. / 3. - .5)).rgb + texture(uTex, vUV + d * (2. / 3. - .5)).rgb);
  vec4 b4 = .25 * (texture(uTex, vUV - d * .5) + texture(uTex, vUV + d * .5)); vec3 b = a * .5 + b4.rgb; float l = b4.a * 2. * .5 + .5 * m.a;
  o = vec4(l < lo || l > hi ? a : b, 1.);
}
`

export class Post {
  constructor(ctx, tier) {
    this.ctx = ctx; this.tier = tier
    this.ao = tier.ao ? ctx.program(FULL, AO, `#define AO_TAPS ${tier.ao}`) : null
    this.blur = ctx.program(FULL, AO_BLUR)
    this.down = ctx.program(FULL, DOWN); this.up = ctx.program(FULL, UP)
    this.final = ctx.program(FULL, FINAL, (tier.ao ? '#define USE_AO\n' : '') + (tier.lens ? '#define LENS\n' : ''))
    this.fxaa = ctx.program(FULL, FXAA)
  }
  size(w, h) {
    const { ctx } = this
    this.chain?.forEach(t => t.free()); this.sum?.forEach(t => t.free()); this.aoA?.free(); this.aoB?.free(); this.ldr?.free()
    this.chain = []; this.sum = []
    let a = w >> 1, b = h >> 1
    for (let i = 0; i < 6 && Math.min(a, b) > 6; i++) { this.chain.push(ctx.target({ w: a, h: b, color: ['r11f'] })); this.sum.push(ctx.target({ w: a, h: b, color: ['r11f'] })); a >>= 1; b >>= 1 }
    if (this.ao) { this.aoA = ctx.target({ w: w >> 1, h: h >> 1, color: ['rgba8'] }); this.aoB = ctx.target({ w: w >> 1, h: h >> 1, color: ['rgba8'] }) }
    this.ldr = this.tier.fxaa ? ctx.target({ w, h, color: ['rgba8'] }) : null
  }
  run(scene, noise, grade, lens) {
    const { ctx, chain, sum } = this
    if (this.ao) { ctx.screen(this.ao, this.aoA, { uDepth: scene.depth }); ctx.screen(this.blur, this.aoB, { uTex: this.aoA.tex[0] }) }
    let src = scene.tex[0]
    chain.forEach((t, i) => { ctx.screen(this.down, t, { uTex: src, uFirst: i ? 0 : .9 }); src = t.tex[0] })
    for (let i = chain.length - 2; i >= 0; i--) {
      ctx.screen(this.up, sum[i], { uTex: i === chain.length - 2 ? chain[i + 1].tex[0] : sum[i + 1].tex[0], uUnder: chain[i].tex[0], uMix: .85 })
    }
    ctx.screen(this.final, this.ldr ?? null, { uColor: scene.tex[0], uBloom: sum[0].tex[0], uAO: this.aoB?.tex[0], uGrade: grade, uLens: lens, uNoise: noise })
    if (this.ldr) ctx.screen(this.fxaa, null, { uTex: this.ldr.tex[0] })
  }
}
