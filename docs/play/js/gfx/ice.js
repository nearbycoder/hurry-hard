import { FRAME, NOISE, SKY, SHADOW, LIGHT } from './common.js'

const VS = /* glsl */`${FRAME}
layout(location=0) in vec3 aPos;   // relative position
layout(location=1) in vec3 aLane;  // metres from the lane centre, metres along, half width
out vec3 vRel; out vec3 vLane;
void main() { vRel = aPos; vLane = aLane; gl_Position = uVP * vec4(aPos, 1.); }
`

const FS = /* glsl */`${FRAME}${NOISE}${SKY}${SHADOW}${LIGHT}
in vec3 vRel; in vec3 vLane; out vec4 o;
uniform sampler2D uMirror, uInside, uFilm;
uniform vec2 uSpan;      // rows held by the film window, in metres along
uniform vec3 uDeep, uShallow;
uniform vec4 uHouse;      // painted rings: across, along, radius, strength
uniform vec4 uCracks[6];  // across, along, half length, slant
uniform float uOpen;      // where the ice gives out

vec4 filmAt(vec2 lane) {
  vec2 uv = vec2((lane.x / .3 + 48.) / 96., lane.y / 256.);
  float in1 = step(abs(lane.x), 14.2) * smoothstep(uSpan.x, uSpan.x + 3., lane.y) * smoothstep(uSpan.y, uSpan.y - 12., lane.y);
  return texture(uFilm, uv) * in1;
}
// How much light a crack or bubble throws back, looked up along the bent ray.
vec3 inside(vec2 w, vec2 slip, float clear, float wide) {
  vec3 sum = vec3(0.);
  float dim = 1.;
  vec2 dx = dFdx(w) / 16., dy = dFdy(w) / 16.;
  for (int i = 0; i < ICE_LAYERS; i++) {
    float z = (float(i) + .25) / float(ICE_LAYERS);
    float depth = z * z * 2.6 + .02;
    vec2 p = w + slip * depth;
    vec4 t = textureGrad(uInside, p / 16., dx * (1. + z * 2.), dy * (1. + z * 2.));
    vec4 t2 = textureGrad(uInside, p / 47. + .37, dx * .34, dy * .34);
    float sheet = t.r * .55 + t2.r * .9 * (1. - z * .5);
    float hair = t.g * exp(-depth * 5.) * .5;
    float pearl = t.b * smoothstep(.0, .12, depth) * exp(-depth * 1.1) * wide;
    vec3 c = mix(vec3(.62, .95, 1.), uShallow * 1.5, clamp(depth * 1.1, 0., 1.));
    sum += dim * (c * (sheet * .62 + pearl * .8) + vec3(.7, .95, 1.) * hair);
    dim *= .74 * clear;
  }
  return sum * (5. / float(ICE_LAYERS));
}
void main() {
  vec3 toEye = uEye.xyz - vRel;
  float dist = length(toEye);
  vec3 v = toEye / dist;
  vec3 up = normalize(vec3(0., 1., uIce.y));
  vec2 w = vec2(vRel.x + uOrigin.x, -vRel.z + uOrigin.y);
  float near = exp(-dist * .018);
  float play = smoothstep(1.5, -1.5, abs(vLane.x) - vLane.z);

  vec4 film = filmAt(vLane.xy);
  // Edges of the kinds of ice wander, so a patch never shows its grid.
  vec4 n1 = texture(uNoise, w / 7.3), n2 = texture(uNoise, w / 1.37), n3 = texture(uNoise, w / 64.);
  vec2 ragged = vLane.xy + (vec2(n1.r, n2.r) - .5) * 2.1;
  ivec2 cell = ivec2(clamp(int(ragged.x / .3 + 48.), 0, 95), int(mod(floor(ragged.y / .5), 512.)));
  float inWin = step(uSpan.x, vLane.y) * step(vLane.y, uSpan.y - 2.) * step(abs(vLane.x), 14.2);
  float kind = floor(texelFetch(uFilm, cell, 0).b * 255. / 60. + .5) * inWin;
  float black = step(abs(kind - 1.), .1), frosty = step(abs(kind - 2.), .1), slush = step(abs(kind - 3.), .1), sing = step(abs(kind - 4.), .1);

  float wet = film.r, shine = max(film.g, wet);
  // Rime: thin, patchy, thicker towards the snowbanks, scrubbed away by brooms.
  float drift = smoothstep(.36, .72, n3.r * .6 + n1.r * .4);
  float rime = mix(.02, .40, drift) + .30 * smoothstep(.0, -3.5, vLane.z - abs(vLane.x)) * play;
  rime *= .55 + .8 * n2.r;
  rime = mix(rime, .05, black * .95);
  rime = mix(rime, .95, frosty * .85);
  rime = mix(rime, .55, slush);
  rime *= 1. - .3 * sing;
  float swept = smoothstep(.04, .5, shine);
  rime *= 1. - .93 * swept * (1. - .5 * slush);
  // Fine scratches left by a hundred years of stones, running with the lane.
  float scratch = texture(uNoise, vec2(vLane.x * .9, vLane.y * .021)).g * texture(uNoise, vec2(vLane.x * 3.1 + .3, vLane.y * .05)).r;
  scratch = smoothstep(.36, .62, scratch) * play * near;

  // Pebble and ripple normals. Water levels them out.
  vec2 e = vec2(.012, 0.);
  float hC = texture(uNoise, w / 1.1).r, hX = texture(uNoise, (w + e.xy) / 1.1).r, hZ = texture(uNoise, (w + e.yx) / 1.1).r;
  float g0 = texture(uNoise, w / 5.).r, gX = texture(uNoise, (w + vec2(.06, 0.)) / 5.).r, gZ = texture(uNoise, (w + vec2(0., .06)) / 5.).r;
  float rough01 = clamp(rime * 1.25 + scratch * .25, 0., 1.);
  vec2 bump = vec2(hX - hC, hZ - hC) * (1.2 * rough01 + .10) * near * (1. + slush * 3.5) + vec2(gX - g0, gZ - g0) * (.35 + slush * 2.5) * exp(-dist * .006);
  bump *= 1. - .75 * wet;
  if (slush > .5) bump += (texture(uNoise, w / .6 + uEye.w * .01).rg - .5) * .3 * near;
  vec3 n = normalize(up + vec3(-bump.x, 0., bump.y));
  float rough = mix(.05, .52, rough01) * (1. - .5 * wet);

  float nv = max(dot(up, v), .02);
  float fres = .028 + .972 * pow(1. - max(dot(n, v), 0.), 5.);

  // Bend into the ice and look for light at real depth.
  vec3 bent = refract(-v, n, 1. / 1.31);
  vec2 slip = vec2(bent.x, -bent.z) / max(-bent.y, .22);
  float clear = 1. - .55 * rough01;
  float wide = .35 + .65 * smoothstep(.4, .7, n3.b + n3.r * .5);
  vec3 lit = inside(w, slip, clear, wide) * mix(1., .5, black);
  float sh = shadow(vRel, .5);
  vec3 lamp = uAmbUp.rgb * 1.25 + uSunCol.rgb * (.25 + .5 * max(uSun.y, 0.)) * mix(.45, 1., sh);
  float body = texture(uInside, (w + slip * .9) / 39.).a;
  vec3 deep = mix(uDeep, uShallow, smoothstep(.35, .9, body) * uMood.y);
  deep = mix(deep, uDeep * .35, black);
  vec3 under = deep * lamp + lit * lamp * mix(.30, .62, uMood.y);
  // Water lets more light down: the swept ribbon glows turquoise from within.
  under += uShallow * lamp * (swept * .22 + wet * .34);

  // Mirror. Rough ice drags reflections down the screen and blurs them.
  vec2 suv = gl_FragCoord.xy * uRes.zw;
  vec2 wob = vec2(n.x - up.x, n.z - up.z) * vec2(.35, .5) / (1. + dist * .02);
  float lod = rough * 7.5;
  float drag = rough * .085;
  vec3 mir = vec3(0.); float tw = 0.;
  for (int i = 0; i < MIRROR_TAPS; i++) {
    float t = (float(i) + n2.a - .5) / float(MIRROR_TAPS) - .35;
    float k = exp(-t * t * 5.);
    vec2 q = suv + wob + vec2(0., t * drag);
    mir += min(textureLod(uMirror, vec2(q.x, clamp(q.y, .002, .998)), lod).rgb, vec3(12.)) * k; tw += k;
  }
  mir /= tw;
  vec3 col = under * (1. - fres) + mir * fres * mix(1., .55, rough01);
  // Even head-on, black ice under a bright sky reads as a dark mirror.
  col += mir * .20 * (1. - rough01) * (1. - .4 * nv);

  // Rime as a scattering layer of snow crystals.
  Surface s;
  s.color = mix(vec3(.34, .50, .70), vec3(.62, .78, .93), n2.r);
  s.n = n; s.rough = .62; s.metal = 0.; s.ao = 1.; s.through = vec3(.35, .5, .6); s.sheen = .25; s.coat = 0.; s.glow = vec3(0.);
  vec3 frost = light(s, v, sh);
  float cover = clamp(rime * 1.05 - .04, 0., .92);
  cover *= mix(.72, 1., smoothstep(.2, .6, n2.r));
  cover = max(cover, scratch * .13);
  col = mix(col, frost, cover * mix(.55, .8, 1. - nv));

  // Sun glitter on water and crystals.
  vec3 h = normalize(uSun.xyz + v);
  float a = max(rough * rough, .0025);
  col += uSunCol.rgb * sh * ggx(max(dot(n, h), 0.), a) * .22 * smithV(max(dot(n, v), .05), max(uSun.y, .05), a) * max(uSun.y, .05);
  vec2 sq = w * 46.; vec2 sf = fract(sq) - .5; float sr = hash1(floor(sq) + floor(v.xz * 24.));
  float spark = step(.9955, sr) * smoothstep(.32, .05, length(sf - (hash2(floor(sq)) - .5) * .5)) * exp(-dist * .14);
  col += spark * rime * (uSunCol.rgb * sh * 2.5 + uAmbUp.rgb * 2.);

  // The wet edge: a bright meniscus round everything that has been swept.
  vec2 px = vec2(.3, .5);
  float gx = filmAt(vLane.xy + vec2(px.x, 0.)).r - filmAt(vLane.xy - vec2(px.x, 0.)).r;
  float gy = filmAt(vLane.xy + vec2(0., px.y)).r - filmAt(vLane.xy - vec2(0., px.y)).r;
  float edge = clamp(length(vec2(gx, gy * .35)) * 1.5, 0., 1.);
  float line = shine + (n2.r - .5) * .16;
  line = smoothstep(.12, .22, line) * smoothstep(.40, .27, line) * exp(-dist * .012);
  col += vec3(.10, .92, .84) * (line * .42 + edge * edge * .16) * (.55 + .9 * n2.r) * (.35 + luma(lamp));

  if (sing > .5) {
    // Singing ice carries slow rings, like a struck glass.
    float ring = sin(length(vLane.xy * vec2(1., .35) - vec2(0., floor(vLane.y / 40.) * 14.)) * 3. - uEye.w * 5.);
    col += vec3(.35, .65, 1.) * smoothstep(.75, 1., ring) * .22 * play;
  }
  col = mix(col, vec3(.16, .24, .29) * lamp + mir * .25, slush * .45 * (1. - wet * .6));

  // Cracks: a jagged trench with lit turquoise walls and black water in it.
  for (int i = 0; i < 6; i++) {
    vec4 k = uCracks[i]; if (k.z <= 0.) continue;
    vec2 q = w - k.xy; if (abs(q.y) > 9. || abs(q.x) > k.z + 1.) continue;
    float jag = (texture(uNoise, vec2(w.x * .11, k.y * .37)).r - .5) * 2.6 + (texture(uNoise, vec2(w.x * .63, k.y * .11)).g - .5) * .7;
    float d = q.y - q.x * k.w - jag * smoothstep(k.z, k.z * .6, abs(q.x));
    float half_ = .42 * smoothstep(k.z, k.z * .55, abs(q.x)) * (.7 + .6 * n1.r);
    float in_ = smoothstep(half_, half_ - .06, abs(d));
    vec3 wall = mix(uDeep * .4, uShallow * 2.6 + .05, smoothstep(-half_ * .2, half_, d)) * lamp * (1.2 + .8 * n2.g);
    col = mix(col, wall, in_);
    float lip = smoothstep(half_ + .16, half_, abs(d)) * (1. - in_) * step(.02, half_);
    col = mix(col, frost * 1.15, lip * .85);
  }
  // The house, painted under the surface in the village's own colours.
  if (uHouse.w > .01) {
    float r = length(w - uHouse.xy) / uHouse.z + (n2.r - .5) * .015;
    if (r < 1.02) {
      vec3 paint = r < .16 ? vec3(.86, .88, .9) : r < .40 ? vec3(.62, .035, .05) : r < .70 ? vec3(.80, .84, .88) : vec3(.03, .15, .42);
      float a = smoothstep(1., .985, r) * (.62 + .25 * n1.r) * uHouse.w;
      a *= 1. - .35 * smoothstep(.02, .0, min(min(abs(r - .16), abs(r - .40)), abs(r - .70)));
      col = mix(col, paint * lamp * 1.25 + mir * fres * .6, a);
    }
  }
  // Open water: this year the ice only holds so far.
  float open = smoothstep(-.4, .4, vLane.y - uOpen + (n1.r - .5) * 5. + (n2.r - .5) * 1.4);
  if (open > .01) {
    vec2 wv = vec2(texture(uNoise, w / 5.3 + uEye.w * vec2(.012, .02)).r - texture(uNoise, w / 5.3 + .03 + uEye.w * vec2(.012, .02)).r, texture(uNoise, w / 3.1 - uEye.w * vec2(.017, .01)).r - .5);
    vec3 m2 = textureLod(uMirror, clamp(suv + wv * vec2(.10, .05), .002, .998), 1.5).rgb;
    float f2 = .04 + .96 * pow(1. - nv, 4.);
    vec3 sea = mix(uDeep * .55 * lamp, m2, clamp(f2 + .12, 0., 1.));
    float floe = smoothstep(.60, .66, texture(uNoise, w / 23. + .3).r + .25 * exp(-(vLane.y - uOpen) * .06));
    sea = mix(sea, frost, floe);
    col = mix(col, sea, open);
    col += vec3(.5, .8, .85) * lamp * smoothstep(.5, .0, abs(open - .5)) * .35;
  }

  // Contact shade under the stone, and spindrift snaking over the surface.
  float c = length((vRel.xz - uStone.xz)) / max(uStone.w, .01);
  col *= mix(1., smoothstep(.6, 1.7, c), .7 * exp(-max(uStone.y - uIce.x, 0.) * 2.));
  vec2 sn = vec2(vLane.x * .05 + uEye.w * .22, vLane.y * .017 + uEye.w * .30);
  float snake = texture(uNoise, sn + texture(uNoise, sn * .6 + .2).rg * .14).g;
  snake = smoothstep(.62, .98, snake) * uMood.z * (1. - swept * .5);
  col = mix(col, uAmbUp.rgb * 1.15 + uSunCol.rgb * .2 * sh, snake * .5);
  o = vec4(haze(col, vRel), 1.);
}
`

// Lateral columns: dense over the lane, then out to the feet of the mountains.
const COLUMNS = [-900, -260, -90, -36, -16, -8, 0, 8, 16, 36, 90, 260, 900]
const ROWS = 190

export class IceSheet {
  constructor(ctx, tier) {
    this.ctx = ctx
    this.program = ctx.program(VS, FS, `#define ICE_LAYERS ${tier.iceLayers}\n#define MIRROR_TAPS ${tier.mirrorTaps}\n#define SHADOW_TAPS ${tier.shadowTaps}`)
    this.film = ctx.texture({ w: 96, h: 512, wrapY: 'repeat' })
    const { gl } = ctx
    this.vao = gl.createVertexArray()
    this.buffer = gl.createBuffer()
    this.data = new Float32Array(ROWS * COLUMNS.length * 6)
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12)
    const idx = []
    const n = COLUMNS.length
    for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < n - 1; c++) {
      const a = r * n + c
      idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW)
    gl.bindVertexArray(null)
    this.mesh = { vao: this.vao, count: idx.length, index: gl.UNSIGNED_SHORT, mode: gl.TRIANGLES, n: 1 }
  }

  /** Lay the sheet around `at` metres along the fjord. laneAt(y) gives the lane. */
  lay(at, origin, laneAt) {
    const d = this.data, n = COLUMNS.length
    let k = 0
    for (let r = 0; r < ROWS; r++) {
      const u = r / (ROWS - 1)
      let y = at - 70 + 220 * u + 3000 * u ** 4
      // The sheet stops at the wall of ice, on whichever side of it you are.
      y = at < 3500 ? Math.min(y, 3499) : Math.max(y, 3508)
      const l = laneAt(y)
      for (let c = 0; c < n; c++) {
        d[k++] = l.x + COLUMNS[c] - origin.x; d[k++] = l.h - origin.h; d[k++] = -(y - origin.y)
        d[k++] = COLUMNS[c]; d[k++] = y; d[k++] = l.w
      }
    }
    const { gl } = this.ctx
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, d)
  }

  draw(uniforms) {
    this.program.use({ uFilm: this.film, ...uniforms })
    this.ctx.draw(this.mesh)
  }
}
