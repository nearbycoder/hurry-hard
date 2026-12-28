// Maths that GLSL leaves undefined, defined. Metal forgives a negative base in
// pow() or a smoothstep() that runs backwards; Vulkan and Direct3D need not, and
// one NaN is enough to lose a face. No shader calls the bare functions:
// tests/shaders.test.mjs reads them all to make sure.
export const SAFE = /* glsl */`
float ramp(float a, float b, float x) { float w = b - a; x = clamp((x - a) / (abs(w) < 1e-7 ? 1e-7 : w), 0., 1.); return x * x * (3. - 2. * x); }
float sq(float x) { return x * x; }
float power(float x, float y) { return x > 0. ? pow(x, y) : 0.; }
vec3 power(vec3 v, float y) { return vec3(power(v.x, y), power(v.y, y), power(v.z, y)); }
float root(float x) { return x > 0. ? sqrt(x) : 0.; }
vec2 unit(vec2 v) { return v * inversesqrt(max(dot(v, v), 1e-20)); }
vec3 unit(vec3 v) { return v * inversesqrt(max(dot(v, v), 1e-20)); }
float bearing(vec3 d) { return abs(d.x) + abs(d.z) < 1e-6 ? 0. : atan(d.x, -d.z); }
`
