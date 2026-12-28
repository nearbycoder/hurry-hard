// Reads every shader in the game and on the site for maths GLSL leaves undefined.
// Metal hides these; Vulkan and Direct3D can turn one into NaN.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('../docs/', import.meta.url).pathname
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(m?js|html)$/.test(f) ? [p] : [] })
const isGLSL = s => /gl_Position|gl_FragColor|\b(vec[234]|mat[234]) \w+ ?[=(;]|uniform /.test(s)

/** Every template or plain string that holds GLSL, comments removed. */
export const shaders = text => [...text.matchAll(/`((?:[^`\\]|\\.)*)`|'([^'\n]*)'/g)].map(m => (m[1] ?? m[2]).replace(/\/\/.*|\/\*[^]*?\*\//g, '')).filter(isGLSL)

/** The argument text of every call to `name`. */
const calls = (src, name) => [...src.matchAll(new RegExp(`(?<![\\w.])${name}\\s*\\(`, 'g'))].map(m => { let i = m.index + m[0].length, d = 1; const a = i; while (d && i < src.length) { const c = src[i++]; d += c === '(' ? 1 : c === ')' ? -1 : 0 } return src.slice(a, i - 1) })

/** What is wrong with a piece of GLSL; empty when nothing is. */
export function faults(src) {
  const out = []
  for (const f of ['pow', 'smoothstep', 'normalize', 'sqrt', 'log', 'log2']) for (const a of calls(src, f)) out.push(`${f}(${a})`)
  for (const f of ['asin', 'acos']) for (const a of calls(src, f)) if (!/^clamp\(.*, -1\., 1\.\)$/.test(a)) out.push(`${f}(${a})`)
  for (const a of calls(src, 'inversesqrt')) if (!/max\(|\+ 1e-/.test(a)) out.push(`inversesqrt(${a})`)
  for (const a of calls(src, 'atan')) out.push(`atan(${a})`)
  for (const m of src.matchAll(/\/ ?(dist|d|l|length\([^)]*\))(?![\w.(])/g)) out.push(`divided by ${m[1]}`)
  return out
}

test('the scan finds the mistakes it is for', () => {
  for (const bad of ['float a = exp(-pow((x - a) / b, 2.));', 'float a = pow(1. - nv, 5.);', 'vec3 n = normalize(v);', 'float s = smoothstep(1., .2, r);', 'float s = sqrt(x);', 'float s = acos(dot(a, b));', 'vec3 v = p / dist;'])
    assert.equal(faults(bad).length, 1, bad)
  for (const good of ['float a = sq((x - a) / b);', 'float a = power(1. - nv, 5.);', 'float s = asin(clamp(d.y, -1., 1.));', 'vec3 v = p / max(dist, 1e-4);']) assert.deepEqual(faults(good), [], good)
})

test('no shader calls undefined maths', () => {
  let read = 0; const bad = []
  // safe.js holds the guards themselves.
  for (const file of walk(root)) if (!file.endsWith('gfx/safe.js')) for (const s of shaders(readFileSync(file, 'utf8'))) { read++; for (const f of faults(s)) bad.push(`${file.slice(root.length)}: ${f}`) }
  assert.ok(read >= 20, `only ${read} shaders found`)
  assert.deepEqual(bad, [])
})

// GLSL ES reads sampler2D at low precision unless told otherwise, which stripes
// depth textures on some drivers. Every place that compiles a shader has to say.
export const coarse = (preamble, used) => used.filter(k => !new RegExp(`precision highp ${k};`).test(preamble))

test('every shader reads its textures at high precision', () => {
  const files = walk(root).map(f => [f.slice(root.length), readFileSync(f, 'utf8')]), all = files.flatMap(([, t]) => shaders(t)).join('\n')
  const kinds = [...new Set(all.match(/\b[iu]?sampler(2D|3D|Cube)(Array)?(Shadow)?\b/g))]
  assert.ok(kinds.includes('sampler2D') && kinds.includes('sampler2DShadow'), kinds.join())
  assert.deepEqual(coarse('precision highp float;', ['sampler2D']), ['sampler2D'])
  const makers = files.filter(([, t]) => /\.shaderSource\(/.test(t))
  assert.deepEqual(makers.map(m => m[0]).sort(), ['play/js/gfx/gl.js', 'site.js'])
  for (const [f, t] of makers) for (const m of t.matchAll(/`[^`]*precision \w+ float;[^`]*`/g)) assert.deepEqual(coarse(m[0], f === 'site.js' ? ['sampler2D'] : kinds), [], f)
  assert.ok(!/precision (lowp|mediump)|\b(lowp|mediump) /.test(all + makers.map(m => m[1]).join()), 'nothing asks for less')
})

// With multisampling on, a value handed over by the vertex shader can run a
// little past its ends on thin shapes, so `1. - it` can go below nothing.
export const overruns = src => [...src.matchAll(/(.{0,9})1\. - (?:(?:dot|length)\()?v[A-Z]\w*[^;]{0,20}/g)].filter(m => !/(max\(0\., |power\(|clamp\(|ramp\()$/.test(m[1])).map(m => m[0])

test('nothing fades by an unclamped shared value', () => {
  assert.equal(overruns('float a = 1. - vQ.x * vQ.x;').length, 1); assert.equal(overruns('a *= 1. - dot(vQ, vQ);').length, 1)
  assert.deepEqual(overruns('float a = max(0., 1. - dot(vQ, vQ));'), [])
  const bad = []
  for (const file of walk(root)) for (const s of shaders(readFileSync(file, 'utf8'))) for (const f of overruns(s)) bad.push(`${file.slice(root.length)}: ${f}`)
  assert.deepEqual(bad, [])
})
