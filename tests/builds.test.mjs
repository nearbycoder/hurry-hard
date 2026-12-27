// Five players, five villages. Runs a whole campaign for each and checks that
// they finish, how long it takes, how long the longest wait for something new
// is, and that no two of them end up with the same village.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'

const run = promisify(execFile), script = fileURLToPath(new URL('campaign.mjs', import.meta.url))
const names = ['glide', 'carnage', 'village', 'thrifty', 'clumsy']
const seeds = [1926, 42]
const jobs = names.flatMap(n => seeds.map(s => [n, s])), done = new Map()
await Promise.all([0, 1, 2, 3].map(async () => {
  for (let j; (j = jobs.shift());) done.set(j.join(), JSON.parse((await run('node', [script, j[0], '--json'], { env: { ...process.env, SEED: j[1] }, maxBuffer: 1 << 26 })).stdout))
}))
const at = (n, s) => done.get(`${n},${s}`), mins = s => +(s / 60).toFixed(1)
/** Everything a player settled on: what they bought, built, throw and sweep with. */
const all = r => [...r.build, ...r.works.map((w, i) => w && `work ${i} ${w}`).filter(Boolean), `stone ${r.stone}`, `head ${r.head}`]
const share = (a, b) => { const n = a.filter(x => b.includes(x)).length; return n / (a.length + b.length - n) }

test('every player reaches the end', () => {
  for (const [k, r] of done) assert.ok(r.ended, k)
})
test('a campaign is an evening, not a week', t => {
  for (const [k, r] of done) { t.diagnostic(`${k}: ${mins(r.time)} min playing, ${mins(r.time + r.read)} with reading`); assert.ok(r.time > 70 * 60 && r.time < 240 * 60, k) }
})
test('something new keeps turning up', t => {
  for (const [k, r] of done) { t.diagnostic(`${k}: longest gap ${mins(r.gap[0])} min, from ${mins(r.gap[1])}`); assert.ok(r.gap[0] < 20 * 60, `${k} waits ${mins(r.gap[0])} min`) }
})
test('no two villages are the same', t => {
  for (const s of seeds) {
    for (const a of names) for (const b of names) if (a < b) {
      const bought = share(at(a, s).build, at(b, s).build), whole = share(all(at(a, s)), all(at(b, s)))
      t.diagnostic(`${s} ${a} and ${b}: ${Math.round(bought * 100)}% of upgrades, ${Math.round(whole * 100)}% of everything`)
      assert.ok(bought < .6 && whole < .6, `${a} and ${b} share too much`)
    }
    const everyone = names.map(n => at(n, s).build).reduce((a, b) => a.filter(x => b.includes(x)))
    t.diagnostic(`${s} in every build: ${everyone.length} of ${at('glide', s).build.length}: ${everyone.join(' ')}`)
    assert.ok(everyone.length <= 15)
  }
})
