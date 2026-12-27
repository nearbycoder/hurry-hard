import { FRAME, NOISE } from './common.js'

export const FULL = /* glsl */`
out vec2 vUV;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUV = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }
`

// Air, low sun, and aurora curtains marched through a slab of high sky.
const AIR = /* glsl */`${FRAME}${NOISE}
in vec2 vUV; out vec4 o;
uniform vec3 uZenith, uMiddle, uHorizon, uGlowCol;
uniform vec3 uDusk;
uniform vec4 uCurtain; // strength, drift, violet, spread
float curve(float y, float k) {
  float t = uCurtain.y;
  return sin(y * .42 + k * 2.1 + t * .05) * 1.5 + sin(y * 1.13 - t * .083 + k * 4.) * .55 + sin(y * 2.9 + t * .16 + k) * .13;
}
vec3 aurora(vec3 d) {
  if (d.y < .02) return vec3(0.);
  vec3 sum = vec3(0.);
  float jit = hash1(gl_FragCoord.xy) ;
  for (int i = 0; i < AURORA_STEPS; i++) {
    float u = (float(i) + jit) / float(AURORA_STEPS);
    float h = 1. + 1.15 * u * u + .1 * u;
    vec2 p = vec2(d.x, -d.z) / (d.y + .10) * h * 1.05;
    // Narrow and bright at the foot, fading and turning violet as it climbs.
    float foot = smoothstep(0., .05, u) * exp(-u * 3.4);
    vec3 tint = mix(vec3(.10, 1., .42), mix(vec3(.12, .75, .8), vec3(.62, .22, 1.), uCurtain.z), smoothstep(.12, .8, u));
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      // One ribbon runs overhead; two more hang across the end of the fjord.
      vec2 c = k == 0 ? p : vec2(p.y * .8 - 1.9 - fk * .55 + p.x * (fk - 1.5) * .5, p.x * .8 + fk);
      float off = c.x - curve(c.y, fk) * (k == 0 ? 1. : .42) + (k == 0 ? 1.6 : 0.);
      float w = .035 + .03 * u + .010 * abs(c.y);
      float band = exp(-off * off / (w * w));
      float along = c.y * .9 + off * .4 + fk * 7.;
      float rays = texture(uNoise, vec2(along * .22 + uCurtain.y * .0035, fk * .37 + uCurtain.y * .002)).r;
      rays = smoothstep(.28, .75, rays) * 1.4 + .22;
      float fine = texture(uNoise, vec2(along * 1.7, fk * .21 + uCurtain.y * .006)).r;
      float far = k == 0 ? exp(-abs(c.y - 3.) * .16) : exp(-c.y * c.y * .05);
      sum += tint * band * foot * rays * (.15 + 1.7 * fine * fine) * far * (k == 1 ? 1.5 : .9);
    }
  }
  return sum * 19. / float(AURORA_STEPS) * uCurtain.x * smoothstep(.02, .16, d.y);
}
void main() {
  float az = (vUV.x - .5) * 2. * PI;
  float s = clamp((vUV.y - .0075) / .985, 0., 1.);
  float y = s * s, c = sqrt(max(0., 1. - y * y));
  vec3 d = vec3(sin(az) * c, y, -cos(az) * c);
  float e = y;
  vec3 col = mix(uHorizon, uMiddle, smoothstep(0., .2, e));
  col = mix(col, uZenith, smoothstep(.12, .75, e));
  vec3 flatSun = normalize(vec3(uDusk.x, .02, uDusk.z));
  float g = max(dot(normalize(vec3(d.x, d.y * 1.6, d.z)), flatSun), 0.);
  col += uGlowCol * (pow(g, 5.) * .55 + pow(g, 40.) * .8) * exp(-e * 5.5);
  // Long streaks of cloud, lit from below by whatever is under the horizon.
  vec2 q = vec2(vUV.x, e * 7.); float dr = uEye.w * .0006;
  float cl = texture(uNoise, q * vec2(3., .55) + dr).r * .65 + texture(uNoise, q * vec2(8., 1.9) + .3 + dr).r * .35;
  cl = smoothstep(.50, .74, cl) * smoothstep(.015, .07, e) * smoothstep(.42, .14, e);
  col = mix(col, uGlowCol * (.35 + 1.1 * pow(g, 3.)) + uMiddle * .5, cl * .55);
  col += aurora(d);
  o = vec4(max(col, 0.), 1.);
}
`

const BACKDROP = /* glsl */`${FRAME}${NOISE}
in vec2 vUV; out vec4 o;
uniform sampler2D uSky;
void main() {
  vec4 a = uInvVP * vec4(vUV * 2. - 1., 1., 1.);
  vec3 d = normalize(a.xyz / a.w - uEye.xyz);
  vec2 uv = vec2(atan(d.x, -d.z) / (2. * PI) + .5, sqrt(clamp(abs(d.y), 0., 1.)) * .985 + .0075);
  vec3 col = textureLod(uSky, uv, d.y < 0. ? 3. : 0.).rgb;
  // Stars sit in the final image, not in the soft sky map.
  if (d.y > 0. && uMood.w > .01) {
    vec2 g = vec2(atan(d.x, -d.z) * 90., asin(d.y) * 100.);
    vec2 id = floor(g), f = fract(g) - .5;
    vec2 r = hash2(id);
    float big = pow(hash1(id + 7.), 14.);
    float tw = .7 + .3 * sin(uEye.w * (1. + r.x * 3.) + r.y * 40.);
    float s = smoothstep(.09 + big * .1, 0., length(f - (r - .5) * .7)) * step(.74, hash1(id + 3.));
    col += vec3(.75, .87, 1.) * s * (.35 + 3.5 * big) * tw * uMood.w * smoothstep(.02, .22, d.y) * exp(-luma(col) * 6.);
  }
  o = vec4(col, 1.);
}
`

export class Sky {
  constructor(ctx, tier) {
    this.ctx = ctx
    this.size(tier)
    this.air = ctx.program(FULL, AIR, `#define AURORA_STEPS ${tier.aurora}`)
    this.backdrop = ctx.program(FULL.replace('0., 1.)', '1., 1.)'), BACKDROP)
    this.age = 99
  }
  size(tier) {
    this.map?.free()
    this.every = tier.skyEvery
    this.map = this.ctx.target({ w: tier.sky, h: tier.sky / 4, mips: true, wrapX: 'repeat' })
    this.age = 99
  }
  update(mood, time, noise) {
    if (++this.age < this.every) return
    this.age = 0
    this.ctx.screen(this.air, this.map, {
      uNoise: noise, uZenith: mood.zenith, uMiddle: mood.middle, uHorizon: mood.horizon, uGlowCol: mood.glow, uDusk: mood.dusk,
      uCurtain: [mood.aurora, time, mood.violet, 1.5],
    })
    this.map.tex[0].mip()
  }
  /** Fill only what nothing else covered. */
  drawBehind(noise) { this.draw(noise, true) }
  draw(noise, behind = false) {
    const { ctx } = this, { gl } = ctx
    gl.depthMask(false)
    if (!behind) gl.disable(gl.DEPTH_TEST)
    this.backdrop.use({ uNoise: noise, uSky: this.map.tex[0] })
    gl.bindVertexArray(ctx.quad)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
  }
}
