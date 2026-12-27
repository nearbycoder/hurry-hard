// Reads the @repr(C) records and public constants out of the Blood sources and
// writes docs/play/js/layout.js, so the page never hard-codes an offset or a
// rule. The computed sizes are checked against the compiled module.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const files = readdirSync('src').filter(f => f.endsWith('.blood') && !f.endsWith('_tests.blood')).sort()
const source = files.map(f => readFileSync('src/' + f, 'utf8')).join('\n')

const constants = {}
for (const [, name, value] of source.matchAll(/^pub const (\w+): (?:u64|f64) = (-?[\d._]+)$/gm)) {
  constants[name] = Number(value.replaceAll('_', ''))
}
const types = { u8: [1, 1], f32: [4, 4], u32: [4, 4], u64: [8, 8], f64: [8, 8] }
const records = {}
const bodies = new Map([...source.matchAll(/@repr\(C\)[^\n]*\npub struct (\w+) \{([^]*?)\n\}/g)].map(m => [m[1], m[2]]))
function layout(name) {
  let at = 0, widest = 1
  const fields = []
  for (const raw of bodies.get(name).split('\n')) {
    const line = raw.split('//')[0].trim()
    if (!line) continue
    const m = line.match(/^(\w+): (?:\[(\w+); (\w+)\]|(\w+))(?: = .*)?$/)
    assert(m, `unreadable field in ${name}: ${line}`)
    const type = m[2] ?? m[4]
    if (!types[type]) { assert(bodies.has(type), `unknown type in ${name}: ${line}`); layout(type) }
    const count = m[3] ? (/^\d/.test(m[3]) ? Number(m[3]) : constants[m[3]]) : 0
    assert(!Number.isNaN(count), `unknown length in ${name}: ${line}`)
    const [size, align] = types[type]
    at = Math.ceil(at / align) * align
    fields.push([m[1], type, at, count])
    at += size * (count || 1)
    widest = Math.max(widest, align)
  }
  const size = Math.ceil(at / widest) * widest
  types[name] = [size, widest]
  records[name] = { size, fields }
}
for (const name of bodies.keys()) if (!records[name]) layout(name)

const module = await WebAssembly.compile(readFileSync(process.argv[2]))
assert.deepEqual(WebAssembly.Module.imports(module), [], 'the simulation must not import anything')
const { exports: wasm } = await WebAssembly.instantiate(module)
wasm.__wasm_call_ctors?.()
for (const [which, name] of ['Game', 'Ice', 'Course', 'Shop'].entries()) {
  assert.equal(wasm.game_size(which) >>> 0, records[name].size, `${name} layout mismatch`)
}

// Catalogue rows are doc comments above their id: `/// Name | what it does`.
const rows = kind => [...source.matchAll(new RegExp(`^/// (.+?) \\| (.+)\\npub const ${kind}_(\\w+): u64 = (\\d+)$`, 'gm'))]
  .map(([, name, text, key, id]) => ({ id: Number(id), key, name, text })).sort((a, b) => a.id - b.id)
const out = ['// Generated from the Blood sources by tools/bindings.mjs. Do not edit.']
out.push('export const C = ' + JSON.stringify(constants))
out.push('export const records = ' + JSON.stringify(records))
for (const [name, kind] of [['upgrades', 'UP'], ['stitches', 'KNIT'], ['stones', 'STONE'], ['heads', 'HEAD'], ['folk', 'FOLK'], ['rules', 'RULE'], ['formations', 'FORM'], ['trials', 'TRIAL'], ['favours', 'FAV'], ['works', 'WORK']]) {
  // A favour's row has a third part: what the village says thank you with.
  const list = rows(kind).map(r => { const [text, thanks] = r.text.split(' | '); return thanks ? { ...r, text, thanks } : r })
  list.forEach((row, i) => assert.equal(row.id, i, `${kind} ids must be dense at ${row.key}`))
  assert.equal(new Set(list.map(r => r.name)).size, list.length, `${kind} names must be distinct`)
  out.push(`export const ${name} = ` + JSON.stringify(list, null, 1))
}
writeFileSync('docs/play/js/layout.js', out.join('\n') + '\n')
console.log(Object.entries(records).map(([n, r]) => `${n} ${r.size}B`).join(', '))
