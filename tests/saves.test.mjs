// Saves: whole campaigns through save and load, saves made at bad moments,
// damaged and impossible ones, the page's own packing, and pay for time away.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Sim, C } from '../docs/play/js/sim.js'
import { wasm, village, throws } from './lab.mjs'

const box = new Map()
globalThis.localStorage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: k => box.delete(k) }
globalThis.matchMedia = () => ({ matches: false })
const { Saves, settings, why } = await import('../docs/play/js/save.js')
const { campaign } = await import('./campaign.mjs')
const sim = await Sim.load(wasm), other = await Sim.load(wasm)
const nums = b => new Float64Array(b.slice().buffer), bytes = f => new Uint8Array(f.buffer)
test('a campaign survives being saved and loaded after every throw', async () => {
  let n = 0
  await campaign('village', { seed: 11, limit: 5 * 3600, watch(s) {
    const a = s.save(); if (n++ % 3) return
    assert.equal(other.load(a), 0, `throw ${n}`)
    const b = nums(other.save()), was = nums(a)
    const off = [...was].flatMap((v, i) => i !== 2 && Math.abs(v - b[i]) > 1e-9 ? [`${i}: ${v} → ${b[i]}`] : [])
    assert.deepEqual(off, [], `throw ${n}`)
  } })
  assert.ok(n > 60)
})

test('the same village throws the same stone after loading', () => {
  village(sim, { far: 5000, winter: 4, ranks: { GRAN: 1, TWINS: 1, LONG_SLIDE: 8 } })
  const save = sim.save(), go = s => { s.start(1); assert.equal(s.load(save), 0); s.g.clock = 0; return throws(s, 2).far }
  assert.equal(go(sim), go(other))
})

test('saving in the middle of a throw, a trick shot or a match keeps the village', () => {
  const kept = [7, 11, 16, 19, 34, 37]
  const g = village(sim, { far: 6200, winter: 5, answers: 2, herring: 12345, ranks: { GRAN: 1, LONG_SLIDE: 6 } })
  throws(sim, 3); const before = nums(sim.save())
  const same = when => { const s = sim.save(); assert.equal(other.load(s), 0, when); const f = nums(s); for (const i of kept) assert.equal(f[i], before[i], `${when}: slot ${i}`); for (let i = 232; i < 368; i++) assert.equal(f[i], before[i], `${when}: old stones`); assert.equal(other.g.phase, C.READY); assert.equal(other.g.matched + other.g.trial, 0) }
  sim.ask('trial', 0, 0); same('trick shot chosen'); assert.ok(sim.g.trial)
  sim.throw(); sim.step(400, 1); same('trick shot under way')
  sim.ask('trial', 99, 0)
  while (![C.READY, C.SETTLED].includes(sim.g.phase)) sim.step(60, 1)
  if (sim.g.trial) sim.ask('trial', 99, 0)
  g.thanks = 3; g.medals[0] = 1; g.medals[1] = 1; g.medals[2] = 1; g.medals[3] = 1; g.medals[4] = 1; for (const i of kept) before[i] = nums(sim.save())[i]
  assert.equal(sim.ask('match'), 1, 'the match starts'); same('match started')
  sim.throw(); sim.step(300, 1); same('match under way')
})

test('a damaged save is refused and changes nothing', () => {
  village(sim, { far: 5000, winter: 4, ranks: { GRAN: 1 }, herring: 777 })
  const good = sim.save(); village(other, { far: 900, winter: 1, herring: 42 }); const mine = other.save()
  let seed = 5; const rnd = n => (seed = seed * 16807 % 2147483647) % n
  for (let i = 0; i < 4000; i++) { const b = good.slice(), at = rnd(b.length); b[at] ^= 1 + rnd(255); if (b.every((v, k) => v === good[k])) continue; const w = at >> 3; if (Math.abs(nums(b)[w] - nums(good)[w]) < .2) continue; assert.notEqual(other.load(b), 0, `byte ${at}`) }
  for (const n of [0, 8, 100, good.length - 8]) assert.notEqual(other.load(good.slice(0, n)), 0, `${n} bytes`)
  assert.deepEqual(other.save(), mine)
})

test('impossible numbers are refused even with a good check sum', () => {
  village(sim, { far: 5000, winter: 4, ranks: { GRAN: 1 } }); const good = sim.save()
  // The same sum the simulation works out.
  const sum = f => { let a = 7; for (let i = 3; i < f.length; i++) { const v = Math.floor(f[i] * 8); a = (a * 31 + (v - Math.floor(v / 65521) * 65521)) % 65521 } return a }
  assert.equal(sum(nums(good)), nums(good)[2])
  for (const [i, v] of [[3, -1], [7, 1e9], [17, 99], [16, 1.5], [18, 9], [23, 50], [40, 1000], [40, .5], [120, 2], [152, 7], [216, 9], [1836, 1000]]) {
    const f = nums(good); f[i] = v; f[2] = sum(f)
    assert.equal(other.load(bytes(f)), 4, `slot ${i} = ${v}`)
  }
})

test('the page packs, unpacks, mends and refuses', () => {
  village(sim, { far: 5000, winter: 4, ranks: { GRAN: 1 }, herring: 5150 })
  const saves = new Saves(sim, C.SAVE_LENGTH), text = saves.text()
  assert.match(text, /^HURRYHARD1\.\w+\.\d+\.[\w+/=]+$/); assert.ok(text.length < 9000, `${text.length} characters`)
  sim.start(3); assert.equal(saves.read(`  ${text}\n`).bad, 0); assert.equal(sim.g.herring, 5150)
  for (const t of ['', 'hello', null, undefined, '{}', text.slice(0, 60), text.replace('HURRY', 'HARRY'), text.slice(0, -40), text + 'AAAA', '<script>alert(1)</script>']) { const r = saves.read(t); assert.ok(r.bad > 0 && why[r.bad], String(t).slice(0, 30)); assert.equal(sim.g.herring, 5150) }
  for (let i = 11; i < text.length; i += 7) { const c = text[i] === 'A' ? 'B' : 'A'; assert.ok(saves.read(text.slice(0, i) + c + text.slice(i + 1)).bad > 0, `letter ${i}`) }
  assert.equal(saves.keep(), true); assert.equal(saves.open().bad, 0)
  box.set('hurry-hard:save', text.slice(0, -50)); sim.start(3)
  const r = saves.open(); assert.ok(r.mended > 0); assert.equal(sim.g.herring, 5150)
  box.set('hurry-hard:save', 'x'); box.set('hurry-hard:backup', 'y'); assert.ok(saves.open().fresh)
  saves.forget(); assert.deepEqual(saves.open(), { fresh: true })
  box.set('hurry-hard:settings', '{"music":"loud","voice":0.2,"seen":4,"nonsense":1}')
  const s = settings(); assert.equal(s.music, .7); assert.equal(s.voice, .2); assert.deepEqual(s.seen, []); assert.equal(s.nonsense, undefined)
  box.set('hurry-hard:settings', 'not json'); assert.equal(settings().music, .7)
})

test('storage that is full or forbidden does not stop the game', () => {
  const was = globalThis.localStorage
  globalThis.localStorage = { getItem() { throw new Error('no') }, setItem() { throw new Error('no') }, removeItem() { throw new Error('no') } }
  const saves = new Saves(sim, C.SAVE_LENGTH); assert.deepEqual(saves.open(), { fresh: true }); assert.equal(saves.keep(), false); assert.equal(saves.ok, false)
  globalThis.localStorage = was
})

test('time away pays, up to a point', () => {
  const away = (s, o = {}) => { const g = village(sim, { far: 5000, winter: 4, ranks: { GRAN: 1, TWINS: 1 }, ...o }); g.rate = 100; g.best_purse = o.best ?? 1e9; const h = g.herring, got = sim.wasm.game_away(sim.pG, s); assert.ok(Math.abs(g.herring - h - got) < 1e-6); return got }
  assert.equal(away(0), 0); assert.equal(away(-50), 0); assert.equal(away(NaN), 0)
  assert.ok(away(3600) > 0); assert.ok(away(7200) > away(3600))
  assert.equal(away(8 * 3600), away(80 * 3600), 'eight hours is the most')
  assert.ok(away(24 * 3600, { knits: { LONG_NIGHTS: 1 } }) > away(24 * 3600) * 2.9)
  assert.equal(away(8 * 3600, { best: 10 }), 200, 'never more than twenty good throws')
  assert.ok(away(3600, { knits: { NIGHT_SHIFT: 1 } }) > away(3600) * 1.9)
})
