import { FRAME, NOISE, SKY, SHADOW, LIGHT } from './common.js'

// Every solid thing uses one shader. Vertices carry a colour, baked occlusion,
// a material id and stitch coordinates; the patterns are worked out per pixel.
export const M = { matte: 0, wood: 1, snow: 2, bronze: 3, iron: 4, granite: 5, lacquer: 6, knit: 7, nordic: 8, skin: 9, hair: 10, leather: 11, straw: 12, fur: 13, ice: 14, flame: 15, rock: 16, eye: 17, tweed: 18, cheese: 19, sail: 20, window: 21, fleece: 22, quilt: 23, seal: 24, tooth: 25, fall: 26, berg: 27 }

const VS = /* glsl */`${FRAME}
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec4 aCol;
layout(location=3) in uvec2 aMat;
layout(location=4) in vec2 aUV;
#ifdef SKIN
layout(location=5) in uvec4 aBone;
layout(location=6) in vec4 aWt;
uniform highp sampler2D uBones; // three texels per bone, one row per person
#endif
#ifdef INST
layout(location=8) in vec4 iA;
layout(location=9) in vec4 iB;
layout(location=10) in vec4 iC;
layout(location=11) in vec4 iD;
#else
uniform vec4 uAt; // offset, scale
uniform vec4 uOwn;
uniform vec3 uBase; // where a tile sits, so its patterns meet the next one
#endif
uniform vec4 uQuant;
uniform mat4 uLightVP;
out vec3 vRel; out vec3 vN; out vec4 vCol; out vec3 vP; out vec2 vUV; flat out uint vMat; flat out uint vVar; out vec4 vOwn;
void main() {
  vec3 p = aPos * uQuant.w + uQuant.xyz;
  vec3 n = aNrm;
  vP = p; vCol = aCol; vUV = aUV * 4.; vMat = aMat.x; vVar = aMat.y;
#ifdef SKIN
  int row = int(iD.x + .5);
  mat3x4 m = mat3x4(0.);
  for (int i = 0; i < 4; i++) {
    int b = int(aBone[i]) * 3; float w = aWt[i];
    if (w <= 0.) continue;
    m += w * mat3x4(texelFetch(uBones, ivec2(b, row), 0), texelFetch(uBones, ivec2(b + 1, row), 0), texelFetch(uBones, ivec2(b + 2, row), 0));
  }
  p = vec4(p, 1.) * m;
  n = vec4(n, 0.) * m;
#endif
#ifdef INST
  vRel = vec3(dot(iA, vec4(p, 1.)), dot(iB, vec4(p, 1.)), dot(iC, vec4(p, 1.)));
  vN = vec3(dot(iA.xyz, n), dot(iB.xyz, n), dot(iC.xyz, n));
  vOwn = iD;
#else
  vRel = p * uAt.w + uAt.xyz; vN = n; vOwn = uOwn; vP += uBase;
#endif
#ifdef DEPTH
  gl_Position = uShadowM * vec4(vRel, 1.);
  gl_Position.z = max(gl_Position.z, -1.);
#else
  gl_Position = uVP * vec4(vRel, 1.);
#endif
}
`

const FS_DEPTH = `void main() {}`

const FS = /* glsl */`${FRAME}${NOISE}${SKY}${SHADOW}${LIGHT}
in vec3 vRel; in vec3 vN; in vec4 vCol; in vec3 vP; in vec2 vUV; flat in uint vMat; flat in uint vVar; in vec4 vOwn; out vec4 o;
uniform vec3 uTurquoise;
// Bump from the noise texture on three planes, fading out with distance.
vec3 bump(vec3 n, vec3 p, float scale, float amp, int ch) {
  vec3 w = abs(n); w = pow(w, vec3(4.)); w /= w.x + w.y + w.z;
  float e = .006 / scale * 1.5;
  vec3 q = p * scale; float d = e * scale;
  vec3 g = vec3(0.);
  #define T(uv) textureLod(uNoise, uv, 0.)[ch]
  #define TG(uv) texture(uNoise, uv)[ch]
  float cx = TG(q.zy), cy = TG(q.xz), cz = TG(q.xy);
  g += w.x * vec3(0., TG(q.zy + vec2(0., d)) - cx, TG(q.zy + vec2(d, 0.)) - cx);
  g += w.y * vec3(TG(q.xz + vec2(d, 0.)) - cy, 0., TG(q.xz + vec2(0., d)) - cy);
  g += w.z * vec3(TG(q.xy + vec2(d, 0.)) - cz, TG(q.xy + vec2(0., d)) - cz, 0.);
  g -= n * dot(g, n);
  return normalize(n - g * amp / d * .05);
}
float tri(vec3 n, vec3 p, float scale, int ch) {
  vec3 w = abs(n); w = pow(w, vec3(4.)); w /= w.x + w.y + w.z;
  return w.x * texture(uNoise, p.zy * scale)[ch] + w.y * texture(uNoise, p.xz * scale)[ch] + w.z * texture(uNoise, p.xy * scale)[ch];
}
// Tilt a normal along the stitch directions.
vec3 along(vec3 n, vec2 g) {
  vec3 dx = dFdx(vRel), dy = dFdy(vRel); vec2 ux = dFdx(vUV), uy = dFdy(vUV);
  vec3 t = dx * uy.y - dy * ux.y, b = dy * ux.x - dx * uy.x;
  float k = inversesqrt(max(dot(t, t), dot(b, b)) + 1e-12);
  return normalize(n - (t * g.x + b * g.y) * k);
}
// Knitted Vs: returns height, and tilts in g. Fades out before it can shimmer.
float stitch(vec2 uv, float size, out vec2 g) {
  vec2 q = uv / size; float sx = fract(q.x) - .5;
  float y = q.y + abs(sx) * 1.1;
  float row = fract(y) - .5;
  float h = (1. - 4. * row * row) * (1. - 2.6 * sx * sx * 1.4);
  float fade = smoothstep(.55, .12, max(fwidth(q.x), fwidth(q.y)));
  g = vec2(sign(sx) * (abs(sx) - .26) * 2.4 + row * sign(sx), row * 2.6) * fade;
  return mix(.55, h, fade);
}
// Snowflakes and zigzags for jumpers, on a grid of stitches.
float motif(vec2 uv) {
  vec2 c = floor(uv / .021);
  float band = mod(c.y, 26.);
  vec2 q = vec2(mod(c.x, 14.) - 7., band - 13.);
  vec2 a = abs(q);
  float flake = step(abs(a.x - a.y), .5) * step(a.x, 5.) + step(a.x, .5) * step(a.y, 5.5) + step(a.y, .5) * step(a.x, 5.5) + step(abs(a.x + a.y - 5.), .5);
  float zig = step(abs(band - 1. - abs(mod(c.x, 8.) - 4.)), .8) + step(abs(band - 24.), .5) * step(mod(c.x, 2.), .5);
  return clamp(flake * step(a.y, 6.) + zig, 0., 1.);
}
void main() {
  vec3 n = normalize(vN);
#ifdef MIRROR
  if (dot(vec4(vRel, 1.), uClip) < 0.) discard;
#endif
  vec3 toEye = uEye.xyz - vRel; float dist = length(toEye); vec3 v = toEye / dist;
#if defined(INST) && !defined(MIRROR)
  // Whatever the camera would fly through dissolves first.
  if (dist < .9 && hash1(gl_FragCoord.xy) > smoothstep(.3, .9, dist)) discard;
#ifndef SKIN
  // Nothing may stand between the player and the stone, or the ice just ahead
  // of it: a gate post that would is cut away, softly, for as long as it does.
  vec3 aim = uStone.xyz + vec3(0., .3, -1.6) - uEye.xyz; float far = length(aim); aim /= far;
  float deep = dot(-toEye, aim), off = length(-toEye - aim * deep) / max(deep, .1) * far;
  if (deep > 0. && hash1(gl_FragCoord.xy + 7.) < smoothstep(2.7, 1.9, off) * smoothstep(far - 2.3, far - 2.9, deep)) discard;
#endif
#endif
  vec3 base = vCol.rgb * vCol.rgb;
  Surface s; s.color = base; s.n = n; s.rough = .8; s.metal = 0.; s.ao = vCol.a; s.through = vec3(0.); s.sheen = 0.; s.coat = 0.; s.glow = vec3(0.);
  float near = smoothstep(60., 8., dist);
#ifdef SKIN
  // Everyone in the crowd has their own wool: turn the hue of cloth, not skin.
  if (vOwn.y > .001 && (vMat == 7u || vMat == 8u || vMat == 18u || vMat == 0u)) {
    float an = vOwn.y * 6.2831; vec3 ax = vec3(.57735);
    base = max(base * cos(an) + cross(ax, base) * sin(an) + ax * dot(ax, base) * (1. - cos(an)), 0.);
    s.color = base;
  }
#endif
  float seed = vOwn.w;
  uint m = vMat;
  bool dusted = false;
  if (m == 1u) {
    float g = texture(uNoise, vec2(vUV.x * 3.2, vUV.y * .22) + seed).r, r = texture(uNoise, vec2(vUV.x * 9., vUV.y * .5)).g;
    s.color *= .55 + .9 * g; s.color *= 1. - .35 * smoothstep(.55, .9, r);
    s.n = along(n, vec2(g - .5, 0.) * 1.5 * near); s.rough = .78; dusted = true;
  } else if (m == 2u) {
    s.n = bump(n, vP, .55, .55 * near + .1, 0); s.n = mix(s.n, bump(s.n, vP, 2.7, .35, 0), near);
#ifndef INST
    // Banks: wind-carved ridges, blue hollows, and the tracks of the sleds that
    // bring the crew home. vCol.g is metres back from the ice.
    vec3 blown = vec3(vP.x + vP.z * .35, vP.y, vP.z * .26 - vP.x * .08);
    float big = texture(uNoise, vP.xz * .009).r, mid = texture(uNoise, blown.xz * .05).r, rip = texture(uNoise, blown.xz * .21).r;
    s.n = bump(s.n, blown, .055, .7 * smoothstep(420., 30., dist), 0); s.n = bump(s.n, blown, .23, .5 * smoothstep(120., 12., dist), 0);
    float hollow = smoothstep(.34, .66, big * .55 + mid * .45);
    s.color = mix(vec3(.42, .54, .73), vec3(.72, .80, .90), hollow) * (.86 + .26 * rip);
    float off = vCol.g * 25.5 + (texture(uNoise, vec2(.31, vP.z * .0045)).r - .5) * 5.;
    float d1 = min(abs(off - 6.6), abs(off - 7.5)), d2 = min(abs(off - 9.4), abs(off - 9.7)), wide = fwidth(off) + .03;
    float track = max(smoothstep(.13 + wide, .05, d1), .7 * smoothstep(.07 + wide, .02, d2)) * smoothstep(130., 40., dist);
    s.color *= 1. - .5 * track; s.ao *= (.55 + .45 * hollow) * (1. - .35 * track);
#endif
    s.through = vec3(.42, .58, .75); s.sheen = .5; s.rough = .72;
    float sp = step(.996, hash1(floor(vP.xz * 60. + vP.y * 37.) + floor(v.xz * 18.)));
    s.glow = sp * near * (uSunCol.rgb * 1.2 + uAmbUp.rgb);
  } else if (m == 3u || m == 4u) {
    float w = tri(n, vP, .9, 0);
    s.n = bump(n, vP, 1.3, .16 * near, 0); s.metal = 1.;
    s.rough = m == 3u ? mix(.22, .5, w) : mix(.42, .7, w);
    s.color *= mix(.7, 1.15, w); dusted = m == 4u;
  } else if (m == 5u) {
    // Ailsa Craig granite: feldspar, quartz and dark mica at three sizes.
    float a = tri(n, vP, .16, 3), b = tri(n, vP + 3., .27, 3), c = tri(n, vP + 7., .21, 3), d = tri(n, vP, .5, 0);
    vec3 g = mix(vec3(.10, .12, .165), vec3(.20, .235, .30), smoothstep(.35, .65, a));
    g = mix(g, vec3(.62, .66, .74), smoothstep(.66, .80, b));
    g = mix(g, vec3(.016, .02, .032), smoothstep(.64, .76, c));
    s.color = g * (.75 + .5 * d) * base * 1.9;
    // The striking band is dulled by knocks; the rest is polished.
    float strike = float(vVar) / 255.;
    s.rough = mix(.24, .62, strike); s.coat = mix(.55, .05, strike);
    s.n = bump(n, vP, 2.2, mix(.03, .25, strike), 0);
  } else if (m == 6u) {
    s.rough = .26; s.coat = .9; s.n = bump(n, vP, .8, .04, 0); dusted = true;
  } else if (m == 7u || m == 8u || m == 22u || m == 23u) {
    vec2 g; float h = stitch(vUV, m == 7u ? .020 : .021, g);
    if (m == 8u) s.color = mix(base, vec3(.035, .055, .12), motif(vUV));
    if (m == 22u) { h = tri(n, vP, 3.1, 2); s.n = bump(n, vP, 3.1, .8 * near, 2); }
    else if (m == 23u) {
      vec2 q = vec2(vUV.x + vUV.y, vUV.x - vUV.y) / .11; vec2 f = abs(fract(q) - .5);
      float seam = smoothstep(.5, .36, max(f.x, f.y)); h = .35 + .65 * seam;
      s.n = along(n, vec2(0.)); s.n = bump(n, vP, 1.2, .3 * near, 0);
    } else s.n = along(n, g * .42);
    s.color *= .5 + .62 * h; s.color *= .86 + .28 * tri(n, vP, .8, 0);
    s.rough = .95; s.sheen = 1.; s.through = base * .35;
  } else if (m == 9u) {
    float blot = tri(n, vP, 1.6, 0);
    s.color *= .92 + .16 * blot; s.rough = .48; s.sheen = .22;
    s.through = vec3(.75, .28, .18); s.n = bump(n, vP, 5., .05 * near, 0);
  } else if (m == 10u) {
    float st = texture(uNoise, vec2(vUV.x * 6., vUV.y * .35)).r, st2 = texture(uNoise, vec2(vUV.x * 17., vUV.y * .6) + .4).r;
    s.color *= .45 + .75 * st + .35 * st2; s.n = along(n, vec2(st - .5, 0.) * 3. * near);
    s.rough = .42; s.sheen = .55; s.through = base * .8;
  } else if (m == 11u) {
    float w = tri(n, vP, 1.7, 0); s.color *= .6 + .75 * w; s.n = bump(n, vP, 2.4, .35 * near, 0); s.rough = mix(.45, .75, w); s.sheen = .15; dusted = true;
  } else if (m == 12u) {
    float st = texture(uNoise, vec2(vUV.x * 7., vUV.y * .12)).r, st2 = texture(uNoise, vec2(vUV.x * 21., vUV.y * .2)).r;
    s.color *= .4 + .8 * st + .5 * st2; s.n = along(n, vec2(st - .5, 0.) * 5. * near); s.rough = .7; s.through = base * .5; s.sheen = .3;
  } else if (m == 13u) {
    float c1 = tri(n, vP, 1.5, 2), st = tri(n, vP * vec3(1., .35, 1.), 5., 0);
    s.color *= .58 + .35 * c1 + .4 * st; s.n = bump(n, vP * vec3(1., .5, 1.), 2.4, .9 * near, 0); s.rough = .9; s.sheen = 1.; s.through = base * .5;
  } else if (m == 14u) {
    // A block of clear ice: bright rim, bubbles, light from whatever it holds.
    float w = tri(n, vP, .9, 0), cr = tri(n, vP, .35, 1); s.n = bump(n, vP, .9, .35, 0);
    s.color = mix(uTurquoise * .35, vec3(.75, .92, 1.), .25 + .5 * smoothstep(.55, .95, cr)); s.rough = .12; s.coat = 1.; s.through = vec3(.3, .7, .8); s.sheen = .8;
    s.glow = vec3(1., .52, .16) * vOwn.y * (.22 + .9 * pow(max(dot(s.n, v), 0.), 2.)) * (.7 + .6 * w);
  } else if (m == 15u) {
    float f = .8 + .2 * sin(uEye.w * 11. + seed * 40.) * sin(uEye.w * 7.3 + seed * 9.);
    s.glow = base * (.12 + 14. * vOwn.y * f); s.color = base * .3;
  } else if (m == 16u) {
    // Mountain and bank: rock where steep, snow where it can lie.
    float big = tri(n, vP, .013, 0), mid = tri(n, vP, .06, 1), fine = tri(n, vP, .33, 0);
    vec3 rn = bump(bump(n, vP, .035, 1.0, 1), vP, .21, .8 * smoothstep(400., 40., dist), 1);
    float lie = rn.y * .62 + n.y * .5 + (big - .5) * .55 + (fine - .5) * .22;
    float sn = smoothstep(.66, .78, lie + vCol.r * .74 - .37);
    vec3 rock = mix(vec3(.045, .055, .075), vec3(.15, .165, .19), mid * .7 + fine * .3);
    rock *= .75 + .5 * tri(n, vP * vec3(1., 5., 1.), .02, 0);
    s.color = mix(rock, vec3(.66, .76, .90), sn);
    s.n = normalize(mix(rn, bump(n, vP, .12, .5, 0), sn)); s.rough = mix(.82, .7, sn); s.through = vec3(.35, .5, .68) * sn; s.sheen = .35 * sn;
    s.ao *= mix(.55 + .45 * mid, 1., sn);
    // Glacier walls: turquoise ice shows wherever the snow has slid off.
    if (vVar > 0u) {
      float gl0 = float(vVar) / 255. * (1. - sn);
      float strata = tri(n, vP * vec3(.4, 3., .4), .05, 0), veins = tri(n, vP, .045, 1);
      vec3 ic = mix(uTurquoise * .30, uTurquoise * 1.25, strata) + vec3(.5, .8, .85) * smoothstep(.72, .98, veins) * .6;
      s.color = mix(s.color, ic, gl0); s.rough = mix(s.rough, .18, gl0); s.coat = .7 * gl0; s.through = mix(s.through, vec3(.35, .9, .95), gl0);
      s.glow += uTurquoise * gl0 * (.10 + .55 * smoothstep(.72, .98, veins)) * luma(uAmbUp.rgb + uSunCol.rgb * .3);
    }
  } else if (m == 27u) {
    // The face of the glacier: old blue ice in great vertical slabs, with snow on
    // every ledge and light sunk deep in the clefts.
    float slab = texture(uNoise, vec2(vP.x * .021, vP.y * .0034)).r, grain = texture(uNoise, vec2(vP.x * .083, vP.y * .011)).r, bed = texture(uNoise, vec2(vP.x * .0021 + .3, vP.y * .019)).r;
    vec3 bn = bump(n, vec3(vP.x, vP.y * .22, vP.z), .045, .75, 0);
    float sn = smoothstep(.50, .74, bn.y + (grain - .5) * .35 + (bed - .5) * .5);
    vec3 ic = mix(uTurquoise * .20, uTurquoise * .95, smoothstep(.3, .72, slab * .6 + bed * .45)); ic = mix(ic, vec3(.46, .68, .80), smoothstep(.52, .78, grain * .7 + slab * .4) * .75);
    s.color = mix(ic, vec3(.68, .78, .90), sn) * mix(.45, 1., vCol.a); s.n = bn; s.rough = mix(.34, .75, sn); s.coat = .35 * (1. - sn); s.through = vec3(.3, .8, .9) * (1. - sn) * .8; s.sheen = .3 * sn;
    s.glow = uTurquoise * (1. - sn) * (.05 + .20 * smoothstep(.75, .35, vCol.a)) * luma(uAmbUp.rgb + uSunCol.rgb * .3);
  } else if (m == 26u) {
    // The frozen fall: curtains of old blue ice, white where they catch the wind.
    float fl = texture(uNoise, vec2(vP.x * .105, vP.y * .0052)).r, fi = texture(uNoise, vec2(vP.x * .41, vP.y * .017)).g, w = tri(n, vP, .06, 0);
    float c = smoothstep(.34, .74, fl * .66 + fi * .42);
    s.color = mix(uTurquoise * .55, vec3(.72, .90, .98), c * (.55 + .5 * w)) * vCol.a;
    s.n = normalize(n + vec3(dFdx(fl), 0., 0.) * 0. + vec3((texture(uNoise, vec2(vP.x * .105 + .006, vP.y * .0052)).r - fl) * -9., 0., 0.));
    s.rough = mix(.16, .5, c); s.coat = .8 * (1. - c); s.through = vec3(.3, .75, .85); s.sheen = .4;
    s.glow = uTurquoise * (.10 + .22 * (1. - c)) * luma(uAmbUp.rgb + uSunCol.rgb * .3) * 1.6;
  } else if (m == 17u) {
    s.rough = .08; s.coat = 1.;
  } else if (m == 18u) {
    vec2 q = vUV * 95.; float fade = smoothstep(.9, .2, max(fwidth(q.x), fwidth(q.y)));
    float w = mix(.5, .5 + .5 * sin(q.x * 3.14 + step(.5, fract(q.y * .125)) * 3.14 + q.y * 1.57), fade);
    s.color *= .72 + .3 * w + .35 * (tri(n, vP, 1.1, 0) - .4); s.n = bump(n, vP, 1.6, .28 * near, 0); s.rough = .92; s.sheen = .7; s.through = base * .25;
  } else if (m == 19u) {
    s.n = bump(n, vP, .7, .12, 0); s.rough = .42; s.through = vec3(.9, .6, .2); s.color *= .8 + .4 * tri(n, vP, .7, 0); s.coat = .2;
  } else if (m == 20u) {
    vec2 q = vUV * 60.; s.color *= .8 + .2 * sin(q.x * 6.28) * sin(q.y * 6.28); s.through = vec3(.7, .6, .45); s.rough = .9; s.sheen = .3;
  } else if (m == 21u) {
    float f = .88 + .12 * sin(uEye.w * 5. + seed * 50.); s.glow = vec3(1., .56, .2) * (2.6 * f) * (.35 + .65 * vCol.r); s.color = vec3(.02);
  } else if (m == 24u) {
    float sp = smoothstep(.45, .7, tri(n, vP, 1.3, 2)) ; s.color *= mix(.55, 1.15, sp); s.color *= .9 + .2 * tri(n, vP, .4, 0);
    s.rough = .34; s.coat = .25; s.sheen = .35; s.through = vec3(.25, .22, .2); s.n = bump(n, vP * vec3(1., .5, 1.), 3., .12 * near, 0);
  } else if (m == 25u) { s.rough = .3; s.coat = .4; s.through = vec3(.3); }
  // Snow settles on whatever faces the sky.
  if (dusted) {
    float d = smoothstep(.55, .85, n.y + (tri(n, vP, 1.2, 0) - .5) * .8) * vOwn.z;
    s.color = mix(s.color, vec3(.82, .89, .96), d); s.rough = mix(s.rough, .75, d); s.metal *= 1. - d; s.coat *= 1. - d; s.sheen = mix(s.sheen, .5, d);
  }
  float sh = shadow(vRel + n * .02, dot(n, uSun.xyz));
  vec3 col = light(s, v, sh);
#ifdef SKIN
  // A soft fill from the camera side keeps faces and coats readable at dusk.
  float fill = max(dot(s.n, normalize(v + vec3(0., .35, 0.))), 0.);
  col += s.color * (uAmbUp.rgb * .9 + uSunCol.rgb * .22) * fill * fill * s.ao;
#endif
  o = vec4(haze(col, vRel), 1.);
}
`

export class Solids {
  constructor(ctx, tier) {
    this.ctx = ctx
    this.set = {}
    const taps = `#define SHADOW_TAPS ${tier.shadowTaps}`
    for (const [kind, def] of [['plain', ''], ['inst', '#define INST'], ['skin', '#define INST\n#define SKIN']]) {
      this.set[kind] = {
        main: ctx.program(VS, FS, `${def}\n${taps}`),
        mirror: ctx.program(VS, FS, `${def}\n#define MIRROR\n#define SHADOW_TAPS 1`),
        depth: ctx.program(VS, FS_DEPTH, `${def}\n#define DEPTH`),
      }
    }
  }
}
