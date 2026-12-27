// A typed window onto the Blood simulation. Records are read and written in
// place in WebAssembly memory; nothing here knows a rule of the game.
import { records, C } from './layout.js'

const scalar = {
  u8: ['getUint8', 'setUint8'], u32: ['getUint32', 'setUint32'],
  f32: ['getFloat32', 'setFloat32'], f64: ['getFloat64', 'setFloat64'],
}
const typed = { u8: Uint8Array, u32: Uint32Array, f32: Float32Array, f64: Float64Array }

// Builds a class of accessors per record. u64 fields are small counters and
// flags, so they are exposed as numbers.
const classes = {}
function classOf(name) {
  if (classes[name]) return classes[name]
  const proto = {}
  const Rec = class { constructor(sim, at) { this.sim = sim; this.at = at } }
  classes[name] = Rec
  for (const [key, type, off, count] of records[name].fields) {
    const get = type === 'u64'
      ? (sim, p) => { const v = sim.view; return v.getUint32(p, true) + v.getUint32(p + 4, true) * 4294967296 }
      : scalar[type] ? (sim, p) => sim.view[scalar[type][0]](p, true) : null
    const set = type === 'u64'
      ? (sim, p, x) => sim.view.setBigUint64(p, BigInt(Math.max(0, Math.round(x))), true)
      : scalar[type] ? (sim, p, x) => sim.view[scalar[type][1]](p, x, true) : null
    if (!count && get) {
      Object.defineProperty(proto, key, { get() { return get(this.sim, this.at + off) }, set(x) { set(this.sim, this.at + off, x) }, enumerable: true })
    } else if (!count) {
      const slot = Symbol(key)
      Object.defineProperty(proto, key, { get() { return this[slot] ??= new (classOf(type))(this.sim, this.at + off) }, enumerable: true })
    } else if (typed[type] && type !== 'f64') {
      Object.defineProperty(proto, key, { get() { return new typed[type](this.sim.memory.buffer, this.at + off, count) }, enumerable: true })
    } else {
      const slot = Symbol(key)
      const size = records[type]?.size ?? 8
      Object.defineProperty(proto, key, {
        get() {
          return this[slot] ??= records[type]
            ? Array.from({ length: count }, (_, i) => new (classOf(type))(this.sim, this.at + off + i * size))
            : new Proxy({ length: count }, {
                get: (_, i) => i === 'length' ? count : i === Symbol.iterator
                  ? function* () { for (let k = 0; k < count; k++) yield get(this.sim, this.at + off + k * size) }.bind(this)
                  : get(this.sim, this.at + off + i * size),
                set: (_, i, x) => { set(this.sim, this.at + off + i * size, x); return true },
              })
        }, enumerable: true,
      })
    }
  }
  Object.defineProperties(Rec.prototype, Object.getOwnPropertyDescriptors(proto))
  return Rec
}

export class Sim {
  static async load(source) {
    const { instance } = source instanceof Response || source instanceof Promise
      ? await WebAssembly.instantiateStreaming(source, {}).catch(async () => WebAssembly.instantiate(await (await fetch(new URL('../game.wasm', import.meta.url))).arrayBuffer(), {}))
      : await WebAssembly.instantiate(source, {})
    return new Sim(instance.exports)
  }

  constructor(wasm) {
    this.wasm = wasm
    this.memory = wasm.memory
    wasm.__wasm_call_ctors?.()
    this.pG = this.alloc(records.Game.size)
    this.pI = this.alloc(records.Ice.size)
    this.pC = this.alloc(records.Course.size)
    this.pS = this.alloc(records.Shop.size)
    this.pLane = this.alloc(4096 * 16)
    this.pBuf = this.alloc(C.SAVE_LENGTH * 8)
    this.seen = 0
    this.g = new (classOf('Game'))(this, this.pG)
    this.ice = new (classOf('Ice'))(this, this.pI)
    this.course = new (classOf('Course'))(this, this.pC)
    this.s = new (classOf('Shop'))(this, this.pS)
  }

  alloc(bytes) {
    const p = this.wasm.blood_alloc(bytes, 16) >>> 0
    if (!p) throw new Error('out of memory')
    new Uint8Array(this.memory.buffer, p, bytes).fill(0)
    return p
  }

  get view() {
    if (this._view?.buffer !== this.memory.buffer) this._view = new DataView(this.memory.buffer)
    return this._view
  }

  start(seed) { new Uint8Array(this.memory.buffer, this.pG, records.Game.size).fill(0); this.wasm.game_new(this.pG, this.pI, this.pC, seed); this.seen = this.g.serial }
  throw() { this.wasm.game_throw(this.pG) }
  ready() { return this.wasm.game_ready(this.pG, this.pI, this.pC) === 1 }
  step(n, quiet = 0) { this.wasm.game_step(this.pG, this.pI, this.pC, n, quiet) }
  /** Any of the rules that take the whole world: buy, knit, creed, thaw, pick, trial, finale, home, unravel. */
  ask(name, ...args) { return this.wasm['game_' + name](this.pG, this.pI, this.pC, ...args) }
  /** How far the ice holds: for us, right now, or in the n-th winter if every match is won. */
  edge(winter) { return winter === undefined ? this.s.edge || this.wasm.game_edge(this.g.winter) : this.wasm.game_edge(winter) }
  shout() { return this.wasm.game_call(this.pG) === 1 }
  /** Take on one of the three favours on the board, or put it down with 9. */
  favour(i) { return this.wasm.game_favour(this.pG, this.pI, this.pC, i) === 1 }
  /** Build at place 0 to 4, idea 1 or 2. */
  build(place, idea) { return this.wasm.game_build(this.pG, place, idea) === 1 }
  /** Where the stone would stop if the broom were lifted now. */
  rest() { this.wasm.game_rest(this.pG, this.pC, this.pBuf, 2); return new Float64Array(this.memory.buffer, this.pBuf, 2) }
  /** Where the i-th lamp of the last winter stands. */
  lamp(i) { this.wasm.game_lamp(this.pC, i, this.pBuf, 2); return Array.from(new Float64Array(this.memory.buffer, this.pBuf, 2)) }
  measure(turn) { this.wasm.game_measure(this.pG, turn) }
  away(seconds) { return this.wasm.game_away(this.pG, seconds) }
  shop() { this.wasm.game_shop(this.pG, this.pS); return this.s }
  preview(kind, id) { this.wasm.game_preview(this.pG, kind, id); return this.g.next }
  deal(kind, id) { this.wasm.game_deal(kind, id, this.pBuf, 8); return Array.from(new Float64Array(this.memory.buffer, this.pBuf, 8)) }
  aim(n = 40) { const k = this.wasm.game_aim(this.pG, this.pC, this.pBuf, n * 2); return new Float32Array(this.memory.buffer, this.pBuf, k * 2) }

  /** The whole game as bytes, and back again. Loading answers 0 or a reason. */
  save() { const n = this.wasm.game_save(this.pG, this.pC, this.pBuf, C.SAVE_LENGTH); return new Uint8Array(this.memory.buffer, this.pBuf, n * 8).slice() }
  load(bytes) {
    if (bytes.length !== C.SAVE_LENGTH * 8) return 1
    new Uint8Array(this.memory.buffer, this.pBuf, bytes.length).set(bytes)
    const bad = this.wasm.game_load(this.pG, this.pI, this.pC, this.pBuf, C.SAVE_LENGTH)
    this.seen = this.g.serial
    return bad
  }

  /** Lane samples as [x, slope, half width, height] per row. */
  lane(start, step, n) {
    this.wasm.game_lane(this.pC, start, step, this.pLane, n * 4)
    return new Float32Array(this.memory.buffer, this.pLane, n * 4)
  }

  /** Events since the last call, oldest first. */
  events() {
    const out = [], end = this.g.serial
    for (let i = Math.max(this.seen, end - 128); i < end; i++) {
      const { kind, x, y, value, which } = this.g.signals[i % 128]
      out.push({ kind, x, y, value, which })
    }
    this.seen = end
    return out
  }
}
export { C }
