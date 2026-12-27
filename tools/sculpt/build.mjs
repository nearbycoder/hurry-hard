// Carves every model and packs them into docs/play/assets/models.bin.gz.
// Usage: node tools/sculpt/build.mjs [name ...]   (names rebuild only those)
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { gzipSync } from 'node:zlib'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { carve, seams } from './sdf.mjs'
import { simplify } from './simplify.mjs'
import { people, goat } from './cast.mjs'
import { props } from './props.mjs'

const makers = { ...people, goat, ...props }
const CACHE = '.work/models/'

function pack(name) {
  const model = makers[name](), living = !!people[name] || name === 'goat'
  const rigged = model.bones.length > 0
  // Tolerances in metres. People also get a coarse version for crowds and shadows.
  const size = Math.max(...model.layers.map(l => l.cell)), full = carve(model)
  return (living ? [.0017, .0095, .03] : [size * .10]).map((tol, far) => {
    const m = seams(simplify(full, tol, { colour: [.5, .12, .03][far] })), n = m.pos.length / 3
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
    m.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v) })
    const mid = lo.map((v, i) => (v + hi[i]) / 2), span = Math.max(...hi.map((v, i) => v - lo[i])) / 2
    const parts = [
      Int16Array.from(m.pos, (v, i) => (v - mid[i % 3]) / span * 32767), Int16Array.from(m.uv, v => v / 4 * 32767),
      Int8Array.from(m.nrm, v => v * 127), Uint8Array.from(m.col), Uint8Array.from(m.mat),
    ]
    if (rigged) parts.push(Uint8Array.from(m.bone), Uint8Array.from(m.wt))
    parts.push(n > 65535 ? Uint32Array.from(m.idx) : Uint16Array.from(m.idx))
    const head = { name: name + ['', ':far', ':tiny'][far], n, tris: m.idx.length / 3, quant: [...mid, span], rigged, wide: n > 65535, bones: model.bones.map(b => ({ ...b, parent: b.parent === null ? -1 : model.index(b.parent) })), anchors: model.anchors }
    return { head, data: Buffer.concat(parts.map(p => { const b = Buffer.from(p.buffer); return Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)]) })) }
  })
}

if (!isMainThread) {
  parentPort.on('message', name => { const out = pack(name); mkdirSync(CACHE, { recursive: true }); writeFileSync(CACHE + name + '.json', JSON.stringify(out.map(o => o.head))); writeFileSync(CACHE + name + '.bin', Buffer.concat(out.map(o => o.data))); parentPort.postMessage(out.map(o => o.head.name + ' ' + o.head.tris).join(', ')) })
} else {
  const names = Object.keys(makers), asked = process.argv.slice(2)
  const todo = asked.length ? asked.concat(names.filter(n => !existsSync(CACHE + n + '.json') && !asked.includes(n))) : [...names]
  todo.sort((a, b) => !!people[b] - !!people[a])
  const report = []
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism() - 1, todo.length) }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url)), next = () => { const n = todo.shift(); n ? w.postMessage(n) : (w.terminate(), done()) }
    w.on('message', m => { report.push(m); next() }); w.on('error', fail); next()
  })))
  const heads = [], blobs = []; let at = 0
  for (const n of names) {
    const list = JSON.parse(readFileSync(CACHE + n + '.json')), bin = readFileSync(CACHE + n + '.bin'); let off = 0
    for (const h of list) { const pad = c => Math.ceil(c / 4) * 4; h.at = at + off; off += pad(h.n * 6) + pad(h.n * 4) + pad(h.n * 3) + pad(h.n * 4) + pad(h.n * 2) + (h.rigged ? pad(h.n * 4) * 2 : 0) + pad(h.tris * 3 * (h.wide ? 4 : 2)); heads.push(h) }
    if (off !== bin.length) throw Error(n + ' size mismatch ' + off + ' ' + bin.length)
    blobs.push(bin); at += off
  }
  const head = Buffer.from(JSON.stringify(heads)), lead = Buffer.alloc(4 + Math.ceil(head.length / 4) * 4, 32)
  lead.writeUInt32LE(lead.length - 4, 0); head.copy(lead, 4)
  mkdirSync('docs/play/assets', { recursive: true })
  const packed = gzipSync(Buffer.concat([lead, ...blobs]), { level: 9 })
  writeFileSync('docs/play/assets/models.bin.gz', packed)
  console.log(report.join('\n')); console.log(`${heads.length} models, ${(at / 1e6).toFixed(1)} MB raw, ${(packed.length / 1e6).toFixed(2)} MB packed`)
}
