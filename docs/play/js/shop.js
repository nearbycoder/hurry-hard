import { C, upgrades, stitches, stones, heads, formations, rules, trials, favours, works } from './layout.js'

// The village: one list, one thing explained at a time. What anything costs,
// whether it can be had and what it would change all come from Blood.
const $ = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e }
export const num = n => n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(n < 1e5 ? 1 : 0) + 'k' : Math.floor(n).toLocaleString('en-GB')
const pct = x => `${Math.round(x * 100)}%`, fix = (n, d = 1) => (+n).toFixed(d)

// How each number is spoken of: label, wording, and 1 if less is better.
const facts = {
  speed: ['Pace out of the hack', v => `${fix(v)} m/s`], clean: ['Clean release', v => `+${pct(v - 1)} pace`], mark: ['Clean mark', v => `${pct(v * 2)} of the gauge`], preview: ['Aiming line', v => `${fix(v, 0)} m`],
  handle: ['Turning stone keeps', v => `+${pct(v)} pace`], pushes: ['Pushes a throw', v => fix(v, 0)], push: ['Each push', v => `${pct(v)} of launch pace`], stones: ['Stones a throw', v => fix(v, 0)],
  friction: ['Friction', v => fix(v, 2), 1], steer: ['Answer to the broom', v => `×${fix(v, 2)}`], curl: ['Natural curl', v => fix(v, 2), 1], carry: ['Carry on water', v => pct(v)], rough: ['Drag of frost and slush', v => pct(v), 1], warm: ['Melts its own film', v => pct(v)],
  mass: ['Weight', v => `×${fix(v, 1)}`], sail: ['Sail', v => pct(v)], melt: ['Melt', v => `${fix(v)} a second`], half: ['Broom width', v => `${fix(v * 2, 2)} m`], reach: ['Broom reach', v => `${fix(v)} m`], ahead: ['Film laid ahead', v => `×${fix(v)}`],
  puff: ['Breath', v => v > 9e4 ? 'endless' : `${fix(v)} s`], rest: ['Breath returns', v => `${pct(v)} a second`], refreeze: ['Film lasts', v => `${fix(1 / v, 0)} s`, 1], groove: ['In the groove', v => `+${pct(v)} melt`], purse: ['Every purse', v => `×${fix(v, 2)}`],
  window: ['Chain waits', v => `${fix(v)} s`], chain: ['Each link adds', v => `+${pct(v)}`], bells: ['A bell pays', v => `×${fix(v)}`], seals: ['A seal pays', v => `×${fix(v, 0)}`], old: ['An old stone pays', v => `×${fix(v, 0)}`], bank: ['Snowbanks return', v => `${pct(v)} of the pace`],
  lively: ['Struck stones keep', v => pct(v)], shove: ['A seal’s shove', v => `${fix(v)} m/s`], ring: ['Each bell gives', v => `+${pct(v)} pace`], surge: ['Every fifth link', v => `+${pct(v)} pace`], momentum: ['Every hit gives', v => `+${fix(v * 100)}% pace`], toll: ['Pace lost to light things', v => pct(v), 1],
  crew: ['Crew strength', v => `×${fix(v, 2)}`], crowd: ['People on the ice', v => fix(v, 0)], call: ['A shout lasts', v => `${fix(v, 0)} s`], ready: ['Shout again after', v => `${fix(1 / v, 0)} s`], shout: ['A shout gives', v => `+${pct(v)} pace`], errands: ['Crew reach', v => `${fix(v, 0)} m`],
  worn: ['On the worn line', v => `${pct(v)} less friction`], quiet: ['Untouched, each second', v => `${pct(v)} less friction`], sense: ['On the perfect line', v => `${pct(v)} less friction`], glass: ['Swept ice stays', v => `${pct(v)} slick`], burst: ['Bursts reach', v => `${fix(v)} m`], great: ['A great bell pays', v => `+${pct(v)} of the purse`], relight: ['A lit lantern pays', v => pct(v)], idle: ['Village earnings', v => `×${fix(v / .012, 0)}`],
  air: ['Air time pays', v => `×${fix(v, 0)}`], chips: ['A spare stone every', v => `${fix(v, 0)} links`], slide: ['Avalanche at', v => `${fix(v, 0)} links`], lift: ['', v => v],
}
export function changes(now, next) {
  const out = []
  for (const k in facts) {
    const a = now[k], b = next[k]
    if (a === undefined || Math.abs(a - b) < 1e-9) continue
    const [label, say, less] = facts[k], big = a ? (less ? a / Math.max(b, 1e-9) : b / a) - 1 : 0
    out.push({ label, from: a === 0 && k !== 'toll' ? 'none' : say(a), to: b === 0 && k !== 'toll' ? 'none' : say(b), good: less ? b < a : b > a, big: a > 0 && k !== 'refreeze' && b < 9e4 ? big : 0 })
  }
  return out.sort((x, y) => Math.abs(y.big) - Math.abs(x.big)).slice(0, 4)
}

const tabs = [['throw', 'Throw', 0], ['stone', 'Stone', 1], ['broom', 'Broom', 2], ['crew', 'Crew', 3], ['fjord', 'Fjord', 4], ['asks', 'Favours'], ['creed', 'Creed'], ['gansey', 'Gansey'], ['spring', 'Spring'], ['trials', 'Trick shots']]
const creeds = [null, ['Glide', 'One perfect line. Touch as little as you can and let the ice do the work.'], ['Carnage', 'Hit everything. Long chains, flying barrels, and snowbanks that throw you back.'], ['Village', 'Everybody sweeps. The bigger the crowd, the further the stone.']]
const GLYPH = { SLIP: '⟋', ARCH: '∩', ROPE: '∿', SMOKE: '♨', WEIR: '≋', FORT: '♜', MILL: '✣', FOLD: '♈', TABLE: '╤', LIGHT: '☀' }
export const camps = [['The harbour', 0], ['The boom', 1000], ['The narrows', 2000], ['The crane', 3520], ['The shelf', 5540], ['The far shore', 7560], ['The last mile', 9300]]
const medal = ['no medal', 'bronze', 'silver', 'gold']

/** A small knitted motif, different for every stitch and always symmetrical. */
function motif(id) {
  let h = (id + 3) * 2654435761 >>> 0
  const n = 7, r = []
  for (let y = 0; y < n; y++) for (let x = 0; x < 4; x++) {
    h = Math.imul(h ^ h >>> 13, 1274126177) >>> 0
    const d = Math.abs(y - 3) + Math.abs(x - 3)
    if ((h >>> 9) % 100 < (d < 2 ? 88 : d < 4 ? 52 : 14)) { r.push([x, y]); if (x < 3) r.push([6 - x, y]) }
  }
  return `<svg viewBox="0 0 7 7" aria-hidden="true">${r.map(([x, y]) => `<path d="M${x} ${y}l.5.32.5-.32v.62l-.5.34-.5-.34z"/>`).join('')}</svg>`
}

export class Shop {
  constructor(el, sim, act) {
    this.el = el; this.sim = sim; this.act = act
    this.tab = 'throw'; this.rows = new Map(); this.pick = {}; this.open = false; this.seen = new Set()
    el.innerHTML = `<header><h2>The village</h2><span class="purse"></span><button class="close" aria-label="Close"><span aria-hidden="true">×</span></button></header><div class="tabs" role="tablist"></div><div class="list" id="list"></div><footer class="about"></footer>`
    this.tabsEl = el.querySelector('.tabs'); this.list = el.querySelector('.list'); this.about = el.querySelector('.about'); this.purse = el.querySelector('header .purse')
    el.querySelector('.close').onclick = () => act.close()
  }

  /** Which pages exist yet. */
  pages(s = this.sim.s) {
    const g = this.sim.g
    return tabs.filter(([id, , t]) => {
      if (id === 'creed') return s.can_creed
      if (id === 'gansey') return g.winter > 0
      if (id === 'asks') return s.asking
      if (id === 'spring') return g.winter > 0 || s.can_thaw
      if (id === 'trials') return g.ended || g.winter > 0 && [...s.trials].includes(1)
      return upgrades.some(u => this.tabOf(u.id) === t && s.shop[u.id].state)
    })
  }
  tabOf(id) { return (this._tab ??= upgrades.map(u => this.sim.deal(0, u.id)[0]))[id] }
  /** The other half of an either/or, or undefined. */
  rival(id) { const r = this.needs(id)[6]; return r ? upgrades[r - 1] : undefined }
  needs(id) { return (this._need ??= upgrades.map(u => this.sim.deal(0, u.id)))[id] }

  show(tab) {
    this.sim.shop()
    this.open = true; this.el.hidden = false
    const p = this.pages()
    if (tab) this.tab = tab
    if (!p.some(x => x[0] === this.tab)) this.tab = p[0]?.[0] ?? 'throw'
    this.build()
    this.focusFirst()
  }
  hide() { this.open = false; this.el.hidden = true }
  focusFirst() { (this.list.querySelector('[aria-current=true]') ?? this.list.querySelector('button:not([disabled])') ?? this.tabsEl.querySelector('[aria-selected=true]'))?.focus({ preventScroll: true }) }
  step(d) { const p = this.pages(), i = p.findIndex(x => x[0] === this.tab); this.tab = p[(i + d + p.length) % p.length][0]; this.act.sound('page'); this.build(); this.focusFirst() }

  build() {
    const s = this.sim.s, p = this.pages()
    this.tabsEl.replaceChildren(...p.map(([id, name]) => {
      const b = $('button', '', `${id === 'creed' && this.sim.g.creed ? creeds[this.sim.g.creed][0] : name}<i></i>`); b.role = 'tab'; b.ariaSelected = id === this.tab; b.dataset.tab = id
      b.onclick = () => { this.tab = id; this.act.sound('page'); this.build(); b.focus?.(); this.tabsEl.querySelector(`[data-tab=${id}]`)?.focus({ preventScroll: true }) }
      return b
    }))
    this.tabsEl.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    this.list.scrollTop = 0; this.list.className = `list ${this.tab}`; this.rows = new Map()
    const make = { asks: () => this.asks(), gansey: () => this.gansey(), spring: () => this.spring(), trials: () => this.trials(), creed: () => this.creed() }[this.tab] ?? (() => this.wares(tabs.find(x => x[0] === this.tab)[2]))
    this.list.replaceChildren(); make()
    this.refresh()
    // Say something about this page, not whatever the last one was about.
    if (this.tab === 'creed' && !this.sim.g.creed) this.explain('A creed', 'Three ways to look at a stone. Each opens eight upgrades, a stone and a broom of its own, and you can change your mind for nothing.', null)
    else if (this.rows.size && this.tab !== 'gansey') { const b = this.best(), id = b && this.rows.has(b.id) ? b.id : [...this.rows.keys()].find(i => s.shop[i].state === 3) ?? [...this.rows.keys()][0]; this.select(upgrades[id]) }
    // Looked at is no longer new, from the next page on.
    for (const id of this.rows.keys()) if (upgrades[id] && s.shop[id].state > 1) this.act.see('u' + id)
  }

  /** A choice you can only have one of: stones, brooms, places to start. */
  choose(title, items, now, pick, kind) {
    const box = $('div', 'pick'); box.append($('h3', '', title))
    const row = $('div', 'opts')
    for (const it of items) {
      const b = $('button', 'opt', `<b>${it.name}</b>`); b.ariaPressed = it.id === now; b.dataset.key = kind + it.id
      b.onfocus = b.onpointerenter = () => this.explain(it.name, it.text, kind === 'stone' ? [2, it.id] : kind === 'head' ? [3, it.id] : null)
      b.onclick = () => { if (pick(it.id)) { this.act.sound('pick'); const k = b.dataset.key; this.build(); this.list.querySelector(`[data-key=${k}]`)?.focus({ preventScroll: true }) } else this.act.sound('no') }
      row.append(b)
    }
    box.append(row); this.list.append(box)
  }

  wares(t) {
    const { sim } = this, { g, s } = sim, open = (list, flags) => list.filter(x => flags[x.id])
    if (t === 1 && open(stones, s.stones).length > 1) this.choose('Throw with', open(stones, s.stones), g.stone, i => sim.ask('pick', 1, i), 'stone')
    if (t === 2 && open(heads, s.heads).length > 1) this.choose('Sweep with', open(heads, s.heads), g.head, i => sim.ask('pick', 2, i), 'head')
    if (t === 3 && g.ranks[C.UP_DRILL_BOOK]) this.choose('Formation', formations, g.form, i => sim.ask('pick', 3, i), 'form')
    if (t === 4 && s.camps > 1) this.choose('Throw from', camps.slice(0, s.camps).map(([name, y], id) => ({ id, name, text: y ? `A hack cut into the bank ${y.toLocaleString('en-GB')} metres out. Higher, so the stone leaves faster.` : 'Where every winter starts. Good bells.' })), g.camp, i => sim.ask('pick', 0, i), 'camp')
    this.goods(t)
  }

  goods(t) {
    const s = this.sim.s, order = { 3: 0, 2: 1, 1: 2, 4: 3, 5: 3 }, state = u => s.shop[u.id].state
    const list = upgrades.filter(u => this.tabOf(u.id) === t && state(u)).sort((a, b) => order[state(a)] - order[state(b)] || s.shop[a.id].cost - s.shop[b.id].cost)
    let done = false
    const shown = new Set()
    for (const u of list) {
      if (shown.has(u.id)) continue
      if (state(u) > 3 && !done) { done = true; this.list.append($('h3', '', 'Yours')) }
      const r = this.rival(u.id)
      if (!r) { this.list.append(this.row(u)); continue }
      // One or the other: a single row in two halves, always in the same order.
      const pair = $('div', 'pair'); pair.role = 'group'; pair.ariaLabel = 'One or the other'
      const [a, b] = u.id < r.id ? [u, r] : [r, u]
      pair.append(this.row(a, 'half'), $('i', 'or', 'or'), this.row(b, 'half'))
      shown.add(a.id).add(b.id); this.list.append(pair)
    }
  }

  row(u, kind = 'row') {
    const b = $('button', kind, `<i class="ico" style="--i:${u.id}"></i><span class="what"><b>${u.name}</b><small></small></span><span class="price"></span>`)
    b.dataset.key = 'up' + u.id; b.dataset.kind = kind
    b.onfocus = b.onpointerenter = () => this.select(u)
    b.onclick = () => this.buy(u, b)
    this.rows.set(u.id, b)
    return b
  }
  /** Open at one thing, wherever it lives. */
  at(u) { const t = this.tabOf(u.id); this.show(t > 4 ? 'creed' : tabs.find(x => x[2] === t)[0]); const b = this.rows.get(u.id); b?.focus({ preventScroll: true }); b?.scrollIntoView({ block: 'nearest' }); this.select(u) }
  select(u) { this.picked = u.id; for (const [i, b] of this.rows) b.setAttribute('aria-current', i === u.id); const d = this.needs(u.id), o = this.sim.s.shop[u.id]; this.explain(u.name, u.text, o.state === 4 ? null : [0, u.id], o.state === 1 ? this.lock(u.id) : '') ; if (d) this.act.look?.(u) }
  lock(id) {
    const g = this.sim.g, d = this.needs(id), out = []
    if (g.far < d[2]) out.push(`Reach ${d[2].toLocaleString('en-GB')} m`)
    if (g.winter < d[3]) out.push(`winter ${d[3] + 1}`)
    const r = d[4] && this.rival(d[4] - 1)
    if (d[4] && !g.ranks[d[4] - 1] && !(r && g.ranks[r.id])) out.push(`${upgrades[d[4] - 1].name}${r ? ` or ${r.name}` : ''} first`)
    return out.join(', ')
  }

  buy(u, b) {
    const swap = this.sim.s.shop[u.id].state === 5
    if (!this.sim.ask('buy', u.id)) { this.act.sound('no'); b?.classList.remove('no'); void b?.offsetWidth; b?.classList.add('no'); return false }
    this.sim.shop(); this.act.bought(u, false, swap); if (this.open) { this.refresh(); this.select(u) }
    b?.classList.remove('yes'); void b?.offsetWidth; b?.classList.add('yes')
    return true
  }

  explain(name, text, preview, lock = '') {
    let rows = ''
    if (preview) {
      const next = this.sim.preview(...preview), list = changes(this.sim.g.stats, next)
      rows = list.map(c => `<li class="${c.good ? 'up' : 'down'}"><span>${c.label}</span><b>${c.from} <i aria-label="becomes">→</i> ${c.to}</b>${c.big && Math.abs(c.big) >= .005 ? `<em>${c.good ? '▲' : '▼'} ${Math.round(Math.abs(c.big) * 100)}%</em>` : '<em></em>'}</li>`).join('')
    }
    const t = tabs.find(x => x[0] === this.tab)?.[2], next = t !== undefined ? this.sim.s.next_reach[t] : 0
    this.about.innerHTML = `<h3>${name}</h3><p>${text}</p>${rows ? `<ul>${rows}</ul>` : ''}${lock ? `<p class="goal">Needs ${lock.replace(/^Reach (.*)$/, '$1')}.</p>` : next ? `<p class="goal">More here at ${next.toLocaleString('en-GB')} m.</p>` : ''}`
  }

  creed() {
    const { g } = this.sim, now = g.creed
    const box = $('div', 'creeds')
    for (let i = 1; i < 4; i++) {
      const b = $('button', `creed c${i}`, `<b>${creeds[i][0]}</b><small>${creeds[i][1]}</small>`); b.ariaPressed = now === i; b.dataset.key = 'creed' + i
      b.onclick = () => { if (g.phase !== C.READY) return this.act.sound('no'); if (now === i) return; if (this.sim.ask('creed', i)) { this.act.sound('knit'); this.sim.shop(); this.act.creed?.(); this.build(); this.list.querySelector(`[data-key=creed${i}]`)?.focus({ preventScroll: true }) } }
      b.onfocus = b.onpointerenter = () => this.explain(creeds[i][0], now === i ? 'This is how your village sweeps. Its upgrades are below.' : `Opens eight upgrades, a stone and a broom that only this creed has. ${now ? 'Changing is free: everything you spent on the other creed comes back.' : 'You can change your mind whenever you like, for nothing.'}`)
      box.append(b)
    }
    this.list.append(box)
    if (now) this.goods(4 + now)
  }

  /** What people are asking, what they have built, and what Over Skerry wants. */
  asks() {
    const { sim } = this, { g, s } = sim, put = (...x) => this.list.append(...x), again = k => { this.build(); this.list.querySelector(`[data-key=${k}]`)?.focus({ preventScroll: true }) }
    if (s.can_finish && !g.ended) { const b = $('button', 'match', '<i class="red" aria-hidden="true"></i><span><b>The last throw</b><small>From the harbour to Over Skerry. Everybody is here.</small></span>'); b.dataset.key = 'last'; b.onclick = () => this.act.last(); b.onfocus = b.onpointerenter = () => this.explain('The last throw', 'Every lamp is lit and every match is answered. There is nothing left to do but let go of it.', null); put(b) }
    if (s.can_match) { const b = $('button', 'match', `<i class="blue" aria-hidden="true"></i><span><b>Play Over Skerry</b><small>${['', 'One end, two stones each.', 'Two ends, two stones each.', 'Two ends, three stones each, and guards up already.', 'Three ends, three stones each, on their ice.'][g.answers + 1]}</small></span>`); b.dataset.key = 'match'; b.onclick = () => this.act.match(); b.onfocus = b.onpointerenter = () => this.explain('Over Skerry want a game', 'Same plain stone for both sides, and nobody to help you. Every stone nearer the button than their best scores a point. Whoever scores throws first in the next end, so the other side gets the last stone. Lose, and they will play again for nothing.', null); put(b) }
    else if (g.answers < C.MATCHES && g.winter > 0) put($('p', 'lead small', `<b>Over Skerry</b> will ask for a game once you have done ${C.FAVOURS_WANTED} favours this winter${s.rosettes < s.rosettes_due ? `, won ${s.rosettes_due} ${s.rosettes_due === 1 ? 'rosette' : 'rosettes'}` : ''}${g.far < s.match_far ? ` and been ${s.match_far.toLocaleString('en-GB')} m out` : ''}. Win it and the ice opens further.`))
    put($('h3', '', `This winter ${s.thanked ? `<small>${s.thanked} done</small>` : ''}`))
    for (let i = 0; i < 3; i++) {
      const f = favours[s.asks[i]], done = g.thanks >> f.id & 1, on = g.favour === f.id + 1, b = $('button', `ask${done ? ' done' : ''}`, `<b>${f.name}</b><small>${done ? 'Done. Thank you.' : on ? 'You said yes. Press to put it down.' : f.text}</small><em>${done ? '✓' : this.amount(f.id, s.ask_goal[i])}</em>`)
      b.ariaPressed = on; b.dataset.key = 'ask' + i; b.disabled = !!done && false
      b.onfocus = b.onpointerenter = () => { this.explain(f.name, f.text, null); this.about.insertAdjacentHTML('beforeend', `<p class="thanks"><b>In return, this winter:</b> ${f.thanks}</p><p class="goal">Also one goodwill, one stitch and some herring.${g.missed[i] > 1 && !done ? ' They have settled for a bit less.' : ''}</p>`) }
      b.onclick = () => { if (done || !sim.favour(on ? 9 : i)) return this.act.sound('no'); this.act.sound(on ? 'page' : 'pick'); sim.shop(); if (!on) this.act.asked(f); again('ask' + i) }
      put(b)
    }
    if (g.winter > 0) {
      put($('h3', '', `Built with goodwill <small>${s.goodwill} to spend</small>`))
      for (let i = 0; i < C.WORKS; i++) {
        if (!s.works[i]) { put($('p', 'lead small', `Another place comes in winter ${[2, 3, 4, 6, 7][i]}.`)); break }
        const pair = $('div', 'pair'); pair.role = 'group'; pair.ariaLabel = 'One or the other'
        for (let k = 1; k < 3; k++) {
          const w = works[i * 2 + k - 1], mine = g.works[i] === k, st = s.works[i], b = $('button', `half work${mine ? ' s4' : st === 3 ? ' s5' : st === 2 ? ' s3' : ' s2'}`, `<i class="glyph" aria-hidden="true">${GLYPH[w.key]}</i><span class="what"><b>${w.name}</b><small>${mine ? 'Built' : st === 3 ? 'Swap, free' : ''}</small></span><span class="price">${[2, 2, 3, 3, 4][i]} goodwill</span>`)
          b.dataset.key = 'work' + w.id
          b.onfocus = b.onpointerenter = () => { this.explain(w.name, w.text, null); this.about.insertAdjacentHTML('beforeend', `<p class="goal">${[150, 350, 600, 880, 1200][i]} m down every throw, wherever you start.</p>`) }
          b.onclick = () => { if (mine || !sim.build(i, k)) return this.act.sound('no'); this.act.sound('build'); sim.shop(); this.act.knitted(); again('work' + w.id) }
          pair.append(b); if (k === 1) pair.append($('i', 'or', 'or'))
        }
        put(pair)
      }
    }
    this.explain('Favours', 'A stone goes further in a minute than anyone can walk in an hour, so people have started asking. Take one on, then throw. Each has a rule of its own.', null)
  }
  amount(f, n) { return f === C.FAV_LAUNDRY ? `${n.toFixed(1)} s` : [C.FAV_CHOIR, C.FAV_ENCORE].includes(f) ? `${n} bells` : f === C.FAV_LAMPS || f === C.FAV_LETTERS ? `${n} lamps` : f === C.FAV_SEALS ? `${n} seals` : f === C.FAV_WOOD ? `${n} things` : f === C.FAV_POST ? '1 letter' : `${Math.round(n)} m` }

  gansey() {
    const { sim } = this, { s } = sim
    const wrap = $('div', 'chart'), at = id => { const d = sim.deal(1, id); return [d[1], d[0]] }
    const pos = ([c, r]) => [7 + c * 14.33, 6 + r * 12.6]
    let yarn = ''
    for (const k of stitches) { const d = sim.deal(1, k.id), [x, y] = pos([d[1], d[0]]); for (const p of [d[2], d[3], d[4]]) if (p) { const [a, b] = pos(at(p - 1)), on = s.chart[p - 1].state === 4; yarn += `<path class="${on ? 'on' : ''}" d="M${a} ${b}Q${a} ${(b + y) / 2} ${(a + x) / 2} ${(b + y) / 2}T${x} ${y}"/>` } }
    wrap.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="body" d="M27 1Q50 7 73 1L99 16 97 44 86 45V99H14V45L3 44 1 16Z"/>${yarn}</svg>`
    for (const k of stitches) {
      const [x, y] = pos(at(k.id)), b = $('button', 'knit', motif(k.id)); b.style.left = x + '%'; b.style.top = y + '%'; b.dataset.key = 'knit' + k.id; b.ariaLabel = k.name
      b.onfocus = b.onpointerenter = () => { this.knitPick = k.id; const o = s.chart[k.id]; this.explain(k.name, k.text, o.state === 4 ? null : [1, k.id], ''); this.about.insertAdjacentHTML('beforeend', `<p class="goal">${o.state === 4 ? 'Knitted in.' : `${o.cost} ${o.cost === 1 ? 'stitch' : 'stitches'}${o.state === 1 ? '. Knit a piece it hangs from first.' : ''}`}</p>`) }
      b.onclick = () => { if (sim.ask('knit', k.id)) { this.act.sound('knit'); sim.shop(); this.act.knitted(k); this.build(); this.list.querySelector(`[data-key=knit${k.id}]`)?.focus({ preventScroll: true }) } else { this.act.sound('no'); b.focus() } }
      wrap.append(b); this.rows.set('k' + k.id, b)
    }
    this.list.append($('p', 'have'), wrap)
    const un = $('button', 'plain', 'Unravel it all and get every stitch back'); un.onclick = () => { sim.ask('unravel'); sim.shop(); this.act.sound('page'); this.build() }
    this.list.append(un)
    this.explain('The gansey', 'Gran knits what the village learns. Every stitch also keeps somebody warm: 12% more in every purse, for good.', null)
  }

  spring() {
    const { sim } = this, { g, s } = sim
    this.list.append($('p', 'lead', s.can_thaw ? `Let the ice go and Gran gets <b>${s.due} ${s.due === 1 ? 'stitch' : 'stitches'}</b> for the gansey. What the village has learned stays. What it has practised, and the herring, does not.` : 'Stay out a little longer. Six throws and 350 metres make a winter worth remembering.'))
    this.list.append($('p', 'lead small', `This winter is <b>${rules[g.rule].name}</b>. The ice holds for ${Math.round(sim.edge()).toLocaleString('en-GB')} m${g.winter < 7 ? `. Next winter it could hold for ${Math.round(sim.edge(g.winter + 1)).toLocaleString('en-GB')} m` : ''}.`))
    if (sim.edge(g.winter + 1) > sim.edge() && g.answers < C.MATCHES && g.winter + 1 > [1, 2, 4, 6][g.answers]) this.list.append($('p', 'lead small', '<b>But Over Skerry still have a rope across.</b> Answer their stone first, or it will stop where it stops now.'))
    if (s.can_thaw) {
      this.list.append($('h3', '', 'Then freeze it again as'))
      for (const r of s.rules) if (r < 90) {
        const b = $('button', 'winter', `<b>${rules[r].name}</b><small>${rules[r].text}</small>`); b.dataset.key = 'rule' + r
        b.onclick = () => this.act.thaw(r)
        b.onfocus = b.onpointerenter = () => this.explain(rules[r].name, `${rules[r].text}${r ? ' Any winter but a plain one is worth a fifth more stitches.' : ''}`, null)
        this.list.append(b)
      }
    }
    this.explain('Spring', 'The ice goes out every year. It comes back in a new shape, and it holds further each time.', null)
  }

  trials() {
    const { sim } = this, { g } = sim
    const unit = [v => `${v} links`, v => `${Math.round(v).toLocaleString('en-GB')} m`, v => `${v.toFixed(1)} m away`, v => `${Math.round(v)} m`, v => `${v} things`]
    if (!g.ended) this.list.append($('p', 'lead small', `<b>${this.sim.s.rosettes} ${this.sim.s.rosettes === 1 ? 'rosette' : 'rosettes'} on the wall.</b> ${g.answers < C.MATCHES ? `Over Skerry want to see ${this.sim.s.rosettes_due} before the next match.` : `The last throw needs ${this.sim.s.rosettes_due}.`} Any colour counts. The first pays a stitch and some goodwill, and silver and gold each pay another stitch.`))
    else {
      // What is left once the story is told.
      const up = trials.filter(t => g.medals[t.id]).length, gold = trials.filter(t => g.medals[t.id] === 3).length, knit = stitches.filter(k => this.sim.s.chart[k.id].state === 4).length, all = trials.length + stitches.length, full = up + knit === all
      this.list.append($('p', 'lead small', full ? `<b>That’s everything.</b> The wall is full and the gansey is finished. ${gold} of ${trials.length} rosettes are gold, if you want something to do.` : `<b>${Math.floor((up + knit) / all * 100)}% done.</b> ${up} of ${trials.length} rosettes on the wall, any colour, and ${knit} of ${stitches.length} pieces knitted.`))
    }
    let shut = 0
    for (const t of trials) {
      if (!this.sim.s.trials[t.id]) { shut++; continue }
      const d = sim.deal(2, t.id), m = g.medals[t.id], b = $('button', 'row trial', `<i class="medal m${m}" aria-hidden="true"></i><span class="what"><b>${t.name}</b><small>${m ? medal[m][0].toUpperCase() + medal[m].slice(1) : t.text}</small></span>`); b.dataset.key = 'trial' + t.id
      b.onclick = () => this.act.trial(t.id)
      b.onfocus = b.onpointerenter = () => this.explain(t.name, t.text, null, '') || this.about.insertAdjacentHTML('beforeend', `<p class="goal">Bronze ${unit[d[0]](d[1])}, silver ${unit[d[0]](d[2])}, gold ${unit[d[0]](d[3])}</p>`)
      this.list.append(b)
    }
    if (shut && !g.ended) this.list.append($('p', 'lead small', `${shut} more go up as you get further.`))
    this.explain('Trick shots', 'Same stone, same ice, same broom for everybody. Medals are about hands and nothing else.', null)
  }

  refresh() {
    if (!this.open) return
    const { g, s } = this.sim
    this.purse.textContent = this.tab === 'asks' ? `${s.goodwill} goodwill` : this.tab === 'gansey' || this.tab === 'spring' ? `${g.stitches} ${g.stitches === 1 ? 'stitch' : 'stitches'}` : `${num(g.herring)} herring`
    const big = this.best()
    for (const b of this.tabsEl.children) {
      const t = tabs.find(x => x[0] === b.dataset.tab), id = t[0]
      const mine = u => this.tabOf(u.id) === (id === 'creed' ? 4 + g.creed : t[2])
      const why = id === 'asks' ? !!s.can_match || !!s.can_finish && !g.ended || [...s.works].includes(2) || !g.favour && s.thanked < C.FAVOURS_WANTED : id === 'gansey' ? stitches.some(k => s.chart[k.id].state === 3) : id === 'trials' ? !g.ended && s.rosettes < s.rosettes_due : id === 'spring' ? !!s.can_thaw && g.winter_far >= this.sim.edge() - 5 : id === 'creed' && !g.creed || (upgrades.some(u => mine(u) && this.isNew(u)) || !!big && mine(big))
      b.classList.toggle('has', why); b.setAttribute('aria-label', b.textContent + (why ? ', something for you here' : ''))
    }
    if (this.tab === 'asks' || this.tab === 'trials') return
    if (this.tab === 'gansey') {
      this.list.querySelector('.have').innerHTML = `<b>${g.stitches}</b> stitches to knit${s.due ? `, and <b>${s.due}</b> more when the ice goes` : ''}`
      for (const k of stitches) { const o = s.chart[k.id]; this.rows.get('k' + k.id).className = `knit s${o.state}` }
      return
    }
    for (const [id, b] of this.rows) {
      const o = s.shop[id]
      b.className = `${b.dataset.kind} s${o.state}${b.classList.contains('yes') ? ' yes' : ''}${b.classList.contains('no') ? ' no' : ''}`
      b.querySelector('small').innerHTML = o.most > 1 ? `<i class="pips" style="--n:${o.most};--k:${o.owned}"></i> ${o.owned} of ${o.most}` : o.state === 1 ? this.lock(id) : o.state === 4 ? 'Yours' : o.state === 5 ? 'Swap, free' : ''
      const p = b.querySelector('.price'); p.textContent = o.state === 4 ? '✓' : o.state === 1 || o.state === 5 ? '' : num(o.cost)
      p.style.setProperty('--p', Math.min(1, g.herring / o.cost))
      b.setAttribute('aria-description', o.state === 3 ? 'herring, ready to buy' : o.state === 2 ? 'herring, not yet affordable' : '')
    }
  }

  /** For sale, and never looked at. */
  isNew(u) { const o = this.sim.s.shop[u.id]; return (o.state === 2 || o.state === 3) && !o.owned && !this.act.seen('u' + u.id) }
  /** The dearest thing you can have right now that is bought once and changes how you play. */
  best() { let b = null; for (const u of upgrades) { const o = this.sim.s.shop[u.id]; if (o.state === 3 && o.most === 1 && (!b || o.cost > this.sim.s.shop[b.id].cost)) b = u } return b }
  /** The few things most worth a look between throws. */
  offers(n = 3) {
    const s = this.sim.shop(), open = upgrades.filter(u => s.shop[u.id].state === 3 || s.shop[u.id].state === 2)
    open.sort((a, b) => s.shop[a.id].cost * (s.shop[a.id].most > 1 ? 1.4 : 1) - s.shop[b.id].cost * (s.shop[b.id].most > 1 ? 1.4 : 1))
    // A choice of two is one suggestion, not two.
    return open.filter(u => !(this.rival(u.id)?.id < u.id)).slice(0, n).map(u => ({ u, or: this.rival(u.id), ...pickOffer(s.shop[u.id]) }))
  }
  spendAll() {
    let n = 0
    for (; n < 80; n++) { const o = this.offers(99).find(o => !o.or && o.state === 3); if (!o || !this.sim.ask('buy', o.u.id)) break; this.act.bought(o.u, true) }
    return n
  }
}
const pickOffer = o => ({ cost: o.cost, state: o.state, owned: o.owned, most: o.most })
