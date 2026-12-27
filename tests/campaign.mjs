// Plays the whole campaign on the real rules, throw by throw, with the pilot on
// the broom, and reports how long it takes and what each player ends up with.
//   node tests/campaign.mjs [strategy…] [--log]
import { readFileSync } from 'node:fs'
import { Sim, C } from '../docs/play/js/sim.js'
import { upgrades, stitches, trials } from '../docs/play/js/layout.js'

const wasm = readFileSync(new URL('../docs/play/game.wasm', import.meta.url))
const id = Object.fromEntries(upgrades.map(u => [u.key, u.id]))
export const players = {
  glide: { works: [2, 1, 1, 1, 2], favours: [7, 4, 1, 2, 5, 0, 3, 6, 8, 9, 10, 11, 12, 13], creed: C.GLIDE, skill: .75, stone: [C.STONE_AILSA, C.STONE_SAIL, C.STONE_KETTLE], head: [C.HEAD_SILK, C.HEAD_HEATHER], like: ['LONG_SLIDE', 'POLISH', 'MARKET', 'BRISTLES'], forks: 'MITTENS SHOULDER RUNNERS WARM_HEART HARD_EDGE LONG_HANDLE GROOVE SALT KETTLE_WATER WHISTLE LOUD_BELLS LONG_BREATHS PAINTED_HOUSE WORN_LINE BEDSHEET SILENCE GRAN_DUET TWIN_TRAIN ON_YOUR_WORD BORED_GOAT BROAD_BACK REGISTERED WALTZ AVALANCHE HUMAN_WALL' },
  carnage: { works: [2, 2, 2, 2, 2], favours: [3, 0, 6, 8, 2, 1, 4, 5, 7, 9, 10, 11, 12, 13], creed: C.CARNAGE, skill: .75, stone: [C.STONE_ANVIL, C.STONE_SPLITTER], head: [C.HEAD_FLAIL, C.HEAD_BARN], like: ['TALLY', 'LONG_SLIDE', 'MARKET', 'LOUD_BELLS'], forks: 'RUN_UP GOAT_SLEDGE SPRINGS SECOND_WIND ECHO MORE_STRAW PORRIDGE FIRM_WRIST SCRAPER FLASKS SEAL_FISH TALLY LEAVE_IT LAMPLIGHTER RAMPS AVALANCHE GRAN_DUET TWIN_DARES TWO_HYMNS HUNGRY_GOAT OVERARM ROUNDS POLKA MIRROR_ICE MANY_HANDS' },
  village: { works: [1, 2, 1, 2, 1], favours: [0, 2, 6, 4, 3, 1, 5, 7, 8, 9, 10, 11, 12, 13], creed: C.VILLAGE, skill: .75, stone: [C.STONE_DRUM, C.STONE_CHEESE], head: [C.HEAD_BANNER, C.HEAD_BARN], like: ['PRACTICE', 'SUNDAY_BEST', 'MARKET', 'LONG_SLIDE'], forks: 'MITTENS GOAT_SLEDGE RUNNERS SECOND_WIND HARD_EDGE MORE_STRAW GROOVE FIRM_WRIST SCRAPER FLASKS LOUD_BELLS TALLY LEAVE_IT WORN_LINE RAMPS MANY_HANDS GRAN_DUET TWIN_DARES ON_YOUR_WORD HUNGRY_GOAT OVERARM ROUNDS POLKA SILENCE BOUNTY' },
  thrifty: { works: [1, 1, 2, 1, 1], favours: [1, 7, 5, 4, 2, 0, 3, 6, 8, 9, 10, 11, 12, 13], creed: C.GLIDE, skill: .6, stone: [C.STONE_SAIL, C.STONE_KETTLE, C.STONE_AILSA], head: [C.HEAD_HOG], like: [], cheap: true, forks: 'RUN_UP SHOULDER SPRINGS WARM_HEART HARD_EDGE LONG_HANDLE PORRIDGE SALT SCRAPER WHISTLE SEAL_FISH TALLY PAINTED_HOUSE LAMPLIGHTER BEDSHEET MIRROR_ICE GRAN_REST TWIN_DARES TWO_HYMNS HUNGRY_GOAT OVERARM ROUNDS POLKA BOUNTY MANY_HANDS' },
  clumsy: { works: [2, 2, 1, 2, 1], favours: [2, 3, 8, 0, 6, 1, 4, 5, 7, 9, 10, 11, 12, 13], creed: C.VILLAGE, skill: .15, stone: [C.STONE_CHEESE], head: [C.HEAD_BARN], like: [], cheap: true, slow: 1.6, forks: 'RUN_UP GOAT_SLEDGE RUNNERS WARM_HEART ECHO MORE_STRAW PORRIDGE FIRM_WRIST SCRAPER FLASKS SEAL_FISH LONG_BREATHS LEAVE_IT WORN_LINE BEDSHEET HUMAN_WALL GRAN_REST TWIN_TRAIN TWO_HYMNS BORED_GOAT BROAD_BACK REGISTERED WALTZ MIRROR_ICE BOUNTY' },
}
const favourNames = ['choir', 'eggs', 'soup', 'wood', 'goat', 'post', 'lamps', 'nap', 'seals', 'laundry', 'breakfast', 'cradle', 'letters', 'encore']
const mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export async function campaign(name, { log = false, limit = 5 * 3600, seed = 1926, watch, peek } = {}) {
  const p = players[name], forks = p.forks.split(' '), sim = await Sim.load(wasm)
  sim.start(seed)
  const g = sim.g, marks = {}, note = (k, v) => { if (!(k in marks)) { marks[k] = Math.round(v ?? T); if (log) console.log(`   ${mm(T)} ${k}`) } }
  // `fresh` is when a rule or a way to act turned up for the first time; `read` is
  // what a person meeting each thing for the first time would spend on reading it.
  let T = 0, read = 0, winterAt = 0, lengths = []
  const fresh = {}, met = (k, secs = 6) => { if (!(k in fresh)) { fresh[k] = T; read += secs } }
  g.pad.skill = p.skill; g.pad.auto = 1
  const bought = new Set()
  const spend = () => {
    let n = 0
    for (;;) {
      const s = sim.shop()
      const open = upgrades.filter(u => (s.shop[u.id].state === 2 || s.shop[u.id].state === 3) && (!sim.deal(0, u.id)[6] || forks.includes(u.key))).map(u => ({ u, cost: s.shop[u.id].cost, ok: s.shop[u.id].state === 3 }))
      if (!open.length) break
      const score = o => o.cost * (p.like.includes(o.u.key) ? .55 : 1) * (s.shop[o.u.id].most > 1 ? 1.25 : .8)
      open.sort((a, b) => score(a) - score(b))
      const pick = open[0]
      if (!pick.ok || !sim.ask('buy', pick.u.id)) break
      if (!bought.has(pick.u.key)) { const d = sim.deal(0, pick.u.id); read += d[6] ? 9 : 4; if (d[0] === 3 && d[5] === 1 || d[6] && d[0] !== 3) met(pick.u.name, 0) }
      bought.add(pick.u.key); n++
      note('first purchase'); if (pick.u.key === 'GRAN') note('Gran joins')
      if (n > 60) break
    }
    return n
  }
  const gear = () => {
    const s = sim.shop()
    for (const x of p.stone) if (s.stones[x]) { if (g.stone !== x) { sim.ask('pick', 1, x); met(`stone ${x}`) } break }
    for (const x of p.head) if (s.heads[x]) { if (g.head !== x) { sim.ask('pick', 2, x); met(`broom ${x}`) } break }
    if (g.winter > 0 && g.creed !== p.creed) { sim.ask('creed', p.creed); note('creed'); met('a creed', 25) }
    // Start from the furthest camp, except now and then to see an old one.
    const camp = s.road && s.lamps < C.LAMPS && (g.answers === C.MATCHES || g.throws % 2) ? s.lamp_camp : s.camps - 1
    if (s.road) met('the road of lamps', 12)
    if (g.camp !== camp) sim.ask('pick', 0, camp)
  }
  const knitAll = () => { for (let k = 0; k < 30; k++) { const s = sim.shop(); const o = stitches.filter(x => s.chart[x.id].state === 3).sort((a, b) => s.chart[a.id].cost - s.chart[b.id].cost)[0]; if (!o || !sim.ask('knit', o.id)) break; read += 7 } }
  // A match against Over Skerry, stone about. Losing one only costs the time.
  const match = () => {
    if (!sim.ask('match')) return
    met(`match ${g.matched}`, 10)
    tried++
    while (g.matched) {
      if (g.phase === C.SETTLED) { T += 1.5; sim.ready(); continue }
      if (g.phase === C.WATCH) { for (; g.phase === C.WATCH; T += .1) sim.step(12, 1); continue }
      sim.wasm.game_size_up(sim.pG, sim.pC)
      T += 4 * (p.slow ?? 1); sim.throw()
      for (; g.phase !== C.SETTLED; T += .1) sim.step(12, 1)
    }
    note(`match ${g.answers} won`)
  }
  // Trick-shot night: throw at one until it gives, or try another after five.
  const rosette = () => {
    const open = [...sim.s.trials].map((v, i) => v && !g.medals[i] ? i : -1).filter(i => i >= 0)
    if (!open.length) return false
    const t = open[(shots.turn ?? 0) % open.length]
    sim.ask('trial', t, 0); met(trials[t].name)
    for (let k = 0; k < 5 && !g.medals[t]; k++) {
      g.pad.weight = .9 + Math.sin(g.throws * 7.7) * .12 * (1 - p.skill); g.pad.aim = Math.sin(g.throws * 3.1) * .3 * (1 - p.skill)
      sim.wasm.game_size_up(sim.pG, sim.pC)
      T += 2.6 * (p.slow ?? 1); sim.throw(); shots.n = (shots.n ?? 0) + 1
      for (let t = 0; g.phase !== C.SETTLED && t < 300; t += .1, T += .1) sim.step(12, 1)
      T += 1.5; sim.ready()
    }
    if (g.medals[t]) { note(`rosette ${trials[t].name}`) } else shots.turn = (shots.turn ?? 0) + 1
    sim.ask('trial', 99, 0); sim.shop(); T += 4
    return true
  }
  const shots = {}
  let tried = 0, fails = 0, turn = 0, asked = {}
  while (T < limit) {
    gear()
    let s = sim.shop()
    if (g.winter > 0 && s.rosettes < s.rosettes_due && rosette()) continue
    if (s.can_match) { match(); continue }
    // Favours: the one this player is best at, and another if it won't come.
    if (s.asking && s.thanked < 3 && !(s.road && g.answers === C.MATCHES)) {
      const left = [0, 1, 2].filter(i => !(g.thanks >> s.asks[i] & 1)).sort((a, b) => p.favours.indexOf(s.asks[a]) - p.favours.indexOf(s.asks[b]))
      p.works.forEach((k, i) => { if (s.works[i] === 2 && sim.build(i, k)) { note(`built ${i + 1}`); met(`built ${i + 1}`, 8) } })
      if (g.favour && ++fails > 2) { turn++; fails = 0; g.favour = 0 }
      if (!g.favour) { fails = 0; sim.favour(left[turn % left.length]); if (g.favour) met(`favour ${favourNames[g.favour - 1]}`) }
    }
    if (s.can_finish) { note('finale open'); met('the last throw'); sim.ask('finale') }
    g.pad.weight = .9 + (Math.sin(g.throws * 7.7) * .5) * .25 * (1 - p.skill); g.pad.aim = Math.sin(g.throws * 3.1) * .3 * (1 - p.skill)
    sim.wasm.game_size_up(sim.pG, sim.pC)
    T += 2.2 * (p.slow ?? 1)
    sim.throw()
    let t = 0
    while (g.phase !== C.SETTLED && g.phase !== C.MEASURE && t < 400) { sim.step(6, 1); t += .05 }
    T += t; lengths.push(t)
    if (g.phase === C.MEASURE) { for (let i = 0; i < 20; i++) sim.measure(1); note('ending'); marks.finale = Math.round(t); break }
    if (peek && g.favour && (g.favour === C.FAV_POST + 1 || g.favour === C.FAV_LETTERS + 1)) peek(g)
    if (s.road && s.lamps >= 4) met('the old stone for company')
    if (g.road === C.ROAD_LIT) note('road lit')
    note('first stop'); { const k = favourNames[g.favour ? g.favour - 1 : [...sim.events()].filter(e => e.kind === C.EV_FAVOUR).at(-1)?.which]; if ((g.favour || g.favour_off === 2) && k) { const a = asked[k] ??= [0, 0]; a[0]++; a[1] += g.favour_off === 2; if (g.favour_off === 2) note(`favour ${k}`) } }
    for (const [k, y] of [['300 m', 300], ['600 m', 600], ['boom 1000', 1000.5], ['narrows 2000', 2000], ['crane 3500', 3520], ['shelf 5500', 5540], ['shore 7500', 7560], ['9300', 9300]]) if (g.far >= y) { note(k); met(k, 5) }
    if (g.told[C.TOLD_OLD]) note('1926 stone')
    if (log === 2) console.log(`     #${g.throws} ${g.start}→${(g.start + g.last).toFixed(0)} ${t.toFixed(0)}s v${g.launch.toFixed(0)} purse ${g.last_purse.toFixed(0)} chain ${g.longest}`)
    const n = spend(); T += Math.min(12, 1.5 + n * 2.2) * (p.slow ?? 1)
    s = sim.shop()
    sim.ready()
    watch?.(sim, T)
    // Go home when the winter has given most of what it has.
    const minutes = (T - winterAt) / 60
    if (s.can_thaw && !s.can_finish && (g.winter < 7 && s.edge >= sim.edge() && (s.thanked > 1 || g.winter === 0) && g.winter_far >= s.edge - 5 && s.rosettes >= Math.min(s.rosettes_due, g.winter * 1.3) || minutes > 24)) {
      const got = s.due, rules = [...s.rules].filter(r => r < 90)
      sim.ask('thaw', rules[(g.winter + 1) % rules.length]); met(`winter rule ${g.rule}`, 6); read += 10; knitAll(); winterAt = T; T += 25
      note(`winter ${g.winter} (+${got} st, far ${g.far.toFixed(0)})`)
    }
  }
  lengths.sort((a, b) => a - b)
  const when = [0, ...Object.values(fresh).sort((a, b) => a - b), T], gaps = when.slice(1).map((v, i) => [v - when[i], when[i]]).sort((a, b) => b[0] - a[0])
  return { name, fresh, gap: gaps[0], read, works: [...g.works], stone: g.stone, head: g.head, shots: shots.n ?? 0, matches: tried, favours: `${g.favours}/${Object.values(asked).reduce((n, a) => n + a[0], 0)}`, asked, time: T, ended: g.ended === 1, marks, throws: g.throws, winters: g.winter, knits: [...g.knits].filter(Boolean).length, bought, owned: [...g.ranks].filter(Boolean).length, earned: g.earned, chain: g.best_chain, best: g.best, median: lengths[lengths.length >> 1], longest: lengths.at(-1), creed: g.creed, build: upgrades.filter(u => g.ranks[u.id]).map(u => u.key), sim }
}

if (process.argv.includes('--json')) {
  const { sim, bought, ...r } = await campaign(process.argv[2], { seed: +(process.env.SEED ?? 1926) })
  console.log(JSON.stringify(r))
} else if (process.argv[1]?.endsWith('campaign.mjs')) {
  const args = process.argv.slice(2), log = args.includes('--log') ? true : args.includes('--all') ? 2 : false
  const names = args.filter(a => !a.startsWith('--'))
  const built = {}
  for (const n of names.length ? names : Object.keys(players)) {
    const w = performance.now(), r = await campaign(n, { log, seed: +(process.env.SEED ?? 1926) })
    console.log(`${n.padEnd(8)} ${r.ended ? 'ends' : 'NOT DONE'} ${mm(r.time)} reading ${mm(r.read)} longest gap between new rules ${mm(r.gap[0])} at ${mm(r.gap[1])} throws ${r.throws} winters ${r.winters} matches ${r.matches} trick shots ${r.shots} favours ${r.favours} knits ${r.knits} upgrades seen ${r.bought.size} throw med ${r.median.toFixed(0)}s max ${r.longest.toFixed(0)}s chain ${r.chain} best ${r.best.toFixed(0)} (${((performance.now() - w) / 1000).toFixed(0)}s)`)
    built[n] = r.build
    if (!log) console.log('   ' + Object.entries(r.asked).map(([k, [n, ok]]) => `${k} ${ok}/${n}`).join(' · '))
    if (!log) console.log('   ' + Object.entries(r.marks).map(([k, v]) => `${k} ${mm(v)}`).join(' · '))
  }
  console.log('build ' + JSON.stringify(built))
}
