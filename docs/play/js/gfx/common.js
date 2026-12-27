// GLSL shared by every material: the frame block, noise, sky lookup, light.
// Positions are relative to a moving origin so that eleven kilometres of fjord
// never runs out of float precision. y is up and the fjord runs towards -z.

export const FRAME = /* glsl */`
layout(std140) uniform Frame {
  mat4 uVP; mat4 uInvVP; mat4 uShadowM;
  vec4 uEye;      // eye, seconds
  vec4 uOrigin;   // origin across and along, ice height there, aspect
  vec4 uSun;      // direction towards the key light, softness
  vec4 uSunCol;   // colour, 1 when shadows are on
  vec4 uAmbUp;    // light from the sky, aurora share
  vec4 uAmbDn;    // light bounced from the ice
  vec4 uFog;      // tint, density
  vec4 uRes;      // size and 1/size of the current target
  vec4 uClip;     // plane that hides what is under the ice in the mirror pass
  vec4 uMood;     // aurora, turquoise, snowfall, night
  vec4 uStone;    // the thrown stone and its radius
  vec4 uIce;      // plane height at the origin, slope, film row offset, stone speed
};
#define PI 3.14159265
`

export const NOISE = /* glsl */`
uniform sampler2D uNoise; // r fbm, g ridged, b cells, a white
float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float luma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
`

export const SKY = /* glsl */`
uniform sampler2D uSky;
// The sky map covers the upper half sphere, with more rows near the horizon.
vec2 skyUV(vec3 d) { return vec2(atan(d.x, -d.z) / (2. * PI) + .5, sqrt(clamp(abs(d.y), 0., 1.)) * .985 + .0075); }
vec3 skyLod(vec3 d, float lod) { return textureLod(uSky, skyUV(d), lod).rgb; }
vec3 airlight(vec3 v) {
  vec3 d = normalize(vec3(v.x, .035, v.z));
  return skyLod(d, 4.) * uFog.rgb;
}
vec3 haze(vec3 col, vec3 rel) {
  vec3 v = rel - uEye.xyz;
  float d = length(v);
  // Thin air all the way up, plus a low bank of ice mist that thins with height.
  float h0 = max(uEye.y - uIce.x, 0.), h1 = max(rel.y - uIce.x, 0.);
  float low = exp(-min(h0, h1) * .06 ) * .75 + .25;
  float f = 1. - exp(-pow(d * uFog.w, 1.25) * low);
  return mix(col, airlight(v), clamp(f, 0., 1.));
}
`

export const SHADOW = /* glsl */`
uniform sampler2DShadow uShadow;
float shadow(vec3 rel, float ndl) {
  if (uSunCol.w < .5) return 1.;
  vec4 s = uShadowM * vec4(rel, 1.);
  vec3 q = s.xyz * .5 + .5;
  if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. || q.z > 1.) return 1.;
  float bias = mix(.0022, .0006, clamp(ndl, 0., 1.));
  float a = hash1(gl_FragCoord.xy) * 6.283;
  mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
  float sum = 0.;
  float w = uSun.w;
  for (int i = 0; i < SHADOW_TAPS; i++) {
    float k = (float(i) + .5) / float(SHADOW_TAPS), t = float(i) * 2.39996;
    vec2 o = r * vec2(cos(t), sin(t)) * sqrt(k) * w;
    sum += texture(uShadow, vec3(q.xy + o, q.z - bias));
  }
  sum /= float(SHADOW_TAPS);
  vec2 e = abs(q.xy * 2. - 1.);
  return mix(sum, 1., smoothstep(.85, 1., max(e.x, e.y)));
}
`

export const LIGHT = /* glsl */`
struct Surface {
  vec3 color; vec3 n; float rough; float metal; float ao;
  vec3 through;  // light that bleeds through thin or soft material
  float sheen;   // fuzz of wool, fur and snow at grazing angles
  float coat;    // clear lacquer or wet film
  vec3 glow;
};
float ggx(float nh, float a) { float d = nh * nh * (a * a - 1.) + 1.; return a * a / (PI * d * d + 1e-6); }
float smithV(float nv, float nl, float a) { return .5 / mix(2. * nl * nv, nl + nv, a); }
vec3 light(Surface s, vec3 v, float shade) {
  vec3 n = s.n, l = uSun.xyz, h = normalize(l + v);
  float nl = dot(n, l), nv = max(dot(n, v), .03), nh = max(dot(n, h), 0.), vh = max(dot(v, h), 0.);
  float a = max(s.rough * s.rough, .003);
  vec3 f0 = mix(vec3(.04), s.color, s.metal);
  vec3 diff = s.color * (1. - s.metal);
  float d1 = max(nl, 0.);
  // Soft materials wrap light round the terminator, tinted by what is inside.
  vec3 wrap = s.through * (smoothstep(-.7, .9, nl) - d1 * .7) ;
  float pw = pow(1. - vh, 5.);
  vec3 spec = (f0 + (1. - f0) * pw) * ggx(nh, a) * smithV(nv, max(nl, .001), a) * d1;
  vec3 col = uSunCol.rgb * shade * (diff * d1 / PI * 3.14 + diff * wrap + spec);
  // Sky above, ice below, and the horizon as a wide soft rim.
  float up = n.y * .5 + .5;
  vec3 amb = mix(uAmbDn.rgb, uAmbUp.rgb, up * up * (3. - 2. * up));
  col += diff * amb * s.ao + diff * s.through * uAmbUp.rgb * .35 * s.ao;
  float fr = pow(1. - nv, 4.);
  vec3 r = reflect(-v, n);
  vec3 env = skyLod(r, 1.5 + s.rough * 6.);
  env = mix(env, uAmbDn.rgb * .55, smoothstep(.1, -.25, r.y));
  vec3 fe = f0 + (max(vec3(1. - s.rough), f0) - f0) * fr;
  col += env * fe * s.ao * mix(1., .35, s.rough);
  if (s.coat > 0.) {
    float cf = .04 + .96 * pow(1. - nv, 5.);
    col = mix(col, skyLod(r, 0.5) * step(-.05, r.y) + uAmbDn.rgb * .4 * step(r.y, -.05), cf * s.coat);
    col += uSunCol.rgb * shade * s.coat * ggx(nh, .02) * .05 * d1;
  }
  vec3 rim = skyLod(normalize(vec3(n.x, .12, n.z - .4)), 5.);
  col += rim * s.sheen * pow(1. - nv, 2.5) * (diff * 1.6 + .06) * s.ao;
  return col + s.glow;
}
`
