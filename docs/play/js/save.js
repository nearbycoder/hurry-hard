// Saves live in this browser and nowhere else. Blood checks every one before
// letting it in; this file only carries the bytes.
const KEY = 'hurry-hard:save', BAK = 'hurry-hard:backup', SET = 'hurry-hard:settings', TAG = 'HURRYHARD1'

const b64 = { to: a => { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s) }, from: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)) }
const store = { get: k => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, v); return true } catch { return false } }, del: k => { try { localStorage.removeItem(k) } catch {} } }

/** Four bytes that change if anything in the text does. */
const mark = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) }

// Most of a save is zeros, so runs of them are folded.
function pack(bytes) {
  const out = []
  for (let i = 0; i < bytes.length;) {
    if (bytes[i]) { out.push(bytes[i++]); continue }
    let n = 0
    while (i < bytes.length && !bytes[i] && n < 255) { n++; i++ }
    out.push(0, n)
  }
  return b64.to(Uint8Array.from(out))
}
function unpack(text, size) {
  const a = b64.from(text), out = new Uint8Array(size)
  let k = 0
  for (let i = 0; i < a.length; i++) { if (a[i]) { if (k >= size) return null; out[k++] = a[i] } else { k += a[++i] ?? 0 } }
  return k === size ? out : null
}

export const why = ['', 'That does not look like a Hurry Hard save.', 'That save is from a different version of the game.', 'That save is damaged. Nothing was changed.', 'That save has numbers in it that cannot be right. Nothing was changed.']

export class Saves {
  constructor(sim, size) { this.sim = sim; this.size = size; this.ok = true }

  text() { const body = `${Math.round(Date.now() / 1000)}.${pack(this.sim.save())}`; return `${TAG}.${mark(body)}.${body}` }

  /** Try a save. Answers { bad, away } where bad indexes `why`. */
  read(text) {
    const m = /^\s*HURRYHARD1\.([a-z0-9]{1,7})\.(\d{9,11})\.([A-Za-z0-9+/=]+)\s*$/.exec(text ?? '')
    if (!m) return { bad: 1 }
    if (mark(`${m[2]}.${m[3]}`) !== m[1]) return { bad: 3 }
    let bytes = null
    try { bytes = unpack(m[3], this.size * 8) } catch {}
    if (!bytes) return { bad: 3 }
    return { bad: this.sim.load(bytes), away: Math.max(0, Date.now() / 1000 - Number(m[2])) }
  }

  open() {
    const main = store.get(KEY)
    if (!main) return { fresh: true }
    const r = this.read(main)
    if (!r.bad) { store.set(BAK, main); return r }
    // The last good one is kept aside for exactly this.
    const b = this.read(store.get(BAK))
    return b.bad ? { fresh: true, lost: r.bad } : { ...b, mended: r.bad }
  }

  keep() { this.ok = store.set(KEY, this.text()); return this.ok }
  forget() { store.del(KEY); store.del(BAK) }
}

export const defaults = { music: .7, fx: .85, voice: .9, mute: false, captions: true, chatter: true, quality: 'auto', motion: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'less' : 'full', flash: true, steady: false, easy: false, toggle: false, slow: false, rumble: true, contrast: false, seen: [], autoTier: '' }
export function settings() {
  let s = {}
  try { s = JSON.parse(store.get(SET) ?? '{}') } catch {}
  const out = { ...defaults, seen: [] }
  for (const k in defaults) if (typeof s[k] === typeof defaults[k] && Array.isArray(s[k]) === Array.isArray(defaults[k])) out[k] = s[k]
  return new Proxy(out, { set(o, k, v) { o[k] = v; store.set(SET, JSON.stringify(o)); return true } })
}
