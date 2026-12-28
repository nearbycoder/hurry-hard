import { FRAME, NOISE, SKY } from './common.js'

// Ice spray, powder, breath, sparks: soft lit sprites. Falling snow is worked
// out entirely on the GPU in a box that travels with the camera.
const VS = /* glsl */`${FRAME}
layout(location=0) in vec4 iPos;   // position, size
layout(location=1) in vec4 iVel;   // stretch direction, kind
layout(location=2) in vec4 iCol;   // colour, opacity
out vec2 vQ; out vec4 vC; out vec3 vRel; flat out float vK;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec3 f = unit(uEye.xyz - iPos.xyz), r = unit(cross(vec3(0., 1., 0.), f)), u = cross(f, r);
  vec3 v = iVel.xyz; v -= f * dot(v, f); float l = length(v);
  if (l > .001) { vec3 d = v / max(l, 1e-4); r = cross(d, f); u = d * (1. + l); }
  vec3 p = iPos.xyz + (r * q.x + u * q.y) * iPos.w;
  vQ = q; vC = iCol; vRel = p; vK = iVel.w;
  gl_Position = uVP * vec4(p, 1.);
}
`
const FS = /* glsl */`${FRAME}${NOISE}${SKY}
in vec2 vQ; in vec4 vC; in vec3 vRel; flat in float vK; out vec4 o;
void main() {
  float r = dot(vQ, vQ); if (r > 1.) discard;
  float a = clamp(vC.a, 0., 1.), d = length(uEye.xyz - vRel);
  vec3 lit = uAmbUp.rgb * 1.1 + uSunCol.rgb * .42;
  vec3 col;
  if (vK < .5) {                                                                    // powder, in ragged clumps
    float n = texture(uNoise, vQ * .21 + vC.a * 5. + vRel.xy * .05).r; a *= ramp(1., .0, r) * ramp(.38, .8, n + (1. - r) * .22); col = vC.rgb * lit;
  }
  else if (vK < 1.5) {                                                              // breath and mist
    float n = texture(uNoise, vQ * .17 + vC.rg * 3. + uEye.w * .02).r;
    a *= ramp(1., .1, r) * ramp(.18, .75, n + (1. - r) * .35); col = lit * 1.1;
  } else if (vK < 2.5) { a *= ramp(1., .5, r); col = vC.rgb * lit * 2.2; }   // chips of ice
  else { a *= power(1. - r, 3.); col = vC.rgb * 5.; }                                 // sparks and glow
  a *= ramp(.25, 1.1, d);
  col = haze(col, vRel);
  o = vec4(col * a, vK > 2.5 ? 0. : a);
}
`
const SNOW_VS = /* glsl */`${FRAME}
out vec2 vQ; out float vA;
float h(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float i = float(gl_InstanceID); vec3 box = vec3(34., 15., 44.);
  vec3 p = vec3(h(i), h(i + .31), h(i + .73)) * box;
  float t = uEye.w;
  vec3 w = vec3(uOrigin.x, 0., -uOrigin.y);
  p += vec3(sin(t * .7 + i) * .4 + t * 1.6, -t * (.55 + .5 * h(i + .1)), t * .9 + cos(t * .6 + i * 2.) * .3);
  vec3 c = uEye.xyz + vec3(0., -1., -box.z * .38);
  p = mod(p - (c + w), box) - box * .5 + c;
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  float d = length(p - uEye.xyz);
  float s = .011 + .016 * h(i + .9);
  vec3 f = unit(uEye.xyz - p), r = unit(cross(vec3(0., 1., 0.), f)), u = cross(f, r);
  // Flakes smear towards the camera at speed.
  vec3 mv = vec3(0., 0., 1.) * uIce.w * .012; mv -= f * dot(mv, f); float l = length(mv);
  if (l > .01) { vec3 dd = mv / max(l, 1e-4); r = cross(dd, f); u = dd * (1. + l / s * .5); }
  vQ = q; vA = ramp(.8, 3., d) * ramp(24., 12., d);
  gl_Position = uVP * vec4(p + (r * q.x + u * q.y) * s, 1.);
}
`
const SNOW_FS = /* glsl */`${FRAME}
in vec2 vQ; in float vA; out vec4 o;
void main() { float a = max(0., 1. - dot(vQ, vQ)); a *= a * clamp(vA, 0., 1.) * .8; o = vec4((uAmbUp.rgb * 1.5 + uSunCol.rgb * .4) * a, a); }
`

const MAX = 3600
export class Motes {
  constructor(ctx, tier) {
    this.ctx = ctx; this.rate = tier.motes
    this.p = new Float32Array(MAX * 16) // x y z vx vy vz life span size grow r g b a kind&fall drag
    this.n = 0; this.next = 0
    this.out = new Float32Array(MAX * 12)
    const { gl } = ctx
    this.program = ctx.program(VS, FS); this.snow = ctx.program(SNOW_VS, SNOW_FS)
    this.mesh = ctx.mesh({ attributes: {}, instances: { 0: 4, 1: 4, 2: 4 }, mode: gl.TRIANGLE_STRIP }); this.mesh.count = 4
    this.flakes = Math.round(1500 * tier.motes)
    this.origin = { x: 0, y: 0, h: 0 }
  }
  /** World metres: x, height, along. */
  add(x, h, y, vx, vh, vy, { life = 1, size = .05, grow = 0, col = [.9, .95, 1], a = .8, kind = 0, drag = 1.5, fall = 1 } = {}) {
    const i = this.next; this.next = (this.next + 1) % MAX; this.n = Math.min(MAX, this.n + 1)
    this.p.set([x, h, y, vx, vh, vy, life, life, size, grow, col[0], col[1], col[2], a, kind * 100 + fall * 10, drag], i * 16)
  }
  update(dt, floor) {
    const p = this.p
    for (let i = 0; i < this.n; i++) {
      const k = i * 16; if (p[k + 6] <= 0) continue
      p[k + 6] -= dt
      const kind = Math.round(p[k + 14] / 100), fall = (p[k + 14] - kind * 100) / 10, d = Math.exp(-p[k + 15] * dt)
      p[k + 3] *= d; p[k + 4] = p[k + 4] * d - 9.8 * fall * dt; p[k + 5] *= d
      p[k] += p[k + 3] * dt; p[k + 1] += p[k + 4] * dt; p[k + 2] += p[k + 5] * dt
      if (p[k + 1] < floor && fall > 0) { p[k + 1] = floor; p[k + 4] *= -.25; p[k + 3] *= .6; p[k + 5] *= .6 }
      p[k + 8] += p[k + 9] * dt
    }
  }
  draw(engine, common, view, vel = this.vel ?? [0, 0, 0]) {
    const { ctx, p, out } = this, { gl } = ctx, o = engine.origin; let n = 0
    for (let i = 0; i < this.n; i++) {
      const k = i * 16; if (p[k + 6] <= 0) continue
      const u = p[k + 6] / p[k + 7], j = n++ * 12, kind = Math.round(p[k + 14] / 100), st = kind === 2 || kind === 3 ? .012 : kind === 0 ? .02 : 0
      out[j] = p[k] - o.x; out[j + 1] = p[k + 1] - o.h; out[j + 2] = -(p[k + 2] - o.y); out[j + 3] = p[k + 8]
      out[j + 4] = (p[k + 3] - vel[0]) * st / (p[k + 8] + .02); out[j + 5] = p[k + 4] * st / (p[k + 8] + .02); out[j + 6] = -(p[k + 5] - vel[2]) * st / (p[k + 8] + .02); out[j + 7] = kind
      out[j + 8] = p[k + 10]; out[j + 9] = p[k + 11]; out[j + 10] = p[k + 12]; out[j + 11] = p[k + 13] * Math.min(1, u * 2.2) * (kind === 0 && p[k + 9] ? Math.max(0, 1 - p[k + 9] * (p[k + 7] - p[k + 6]) / p[k + 8]) * 1.5 : 1) * (kind === 1 ? Math.min(1, (1 - u) * 6) : 1)
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE)
    this.mesh.instances(out, n)
    if (n) { this.program.use(common); ctx.draw(this.mesh) }
    if (this.flakes && engine.mood.snow > .02) { this.snow.use({}); gl.bindVertexArray(ctx.quad); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(this.flakes * Math.min(1, engine.mood.snow))) }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE)
  }
}
