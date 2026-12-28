import { Sim, C } from './sim.js'
import { stones, heads, rules, trials, upgrades, favours, works } from './layout.js'
import { Engine } from './gfx/engine.js'
import { Stage } from './stage.js'
import { Input, prompt } from './input.js'
import { Saves, settings, why } from './save.js'
import { Shop, camps, num } from './shop.js'
import { Sheets, dial, roll } from './ui.js'
import { Audio } from './audio.js'
import { Talk } from './talk.js'
import { clamp, damp } from './gfx/math.js'

const $ = id => document.getElementById(id), body = document.body.classList
const boot = $('boot'), say = (t, bad) => { boot.firstElementChild.className = bad ? 'bad' : ''; boot.firstElementChild.firstChild.data = t }
const bar = p => boot.querySelector('span')?.style.setProperty('--p', p)

const options = settings()
let sim, engine, stage, audio, input, saves, shop, sheets, talk, needle

// What the page itself is doing, on top of the phase the rules are in.
const ui = { wind: -1, wound: 0, auto: 0, paused: false, scene: '', rate: 1, stop: 0, told: 0, offerAt: 0, restAt: 0, tier: 'high', slow: 0, frames: 0, pops: [], measure: 0 }
const phase = () => ({ [C.READY]: 'ready', [C.DELIVERY]: 'go', [C.SLIDING]: 'slide', [C.SETTLED]: 'rest', [C.MEASURE]: 'measure', [C.ENDED]: 'end', [C.WATCH]: 'watch' })[sim.g.phase]
const panel = () => sheets.open ? 'sheet' : shop.open ? 'shop' : !$('measure').hidden ? 'measure' : ui.scene === 'credits' ? 'credits' : ''

// ---- things the player can do -------------------------------------------------
const act = {
  phase: () => ui.scene ? 'scene' : phase(),
  panel,
  /** Is this a throw that has to stop on something? */
  stopping: () => { const { g } = sim; return !!g.matched || g.trial === C.TRIAL_BUTTON + 1 || g.trial === C.TRIAL_DRAW + 1 || !g.trial && [C.FAV_POST, C.FAV_LETTERS].includes(g.favour - 1) },
  wake: () => audio.wake(),
  press() {
    if (ui.scene === 'credits') return
    if (panel() === 'measure') return turnMeasure(.7)
    if (shop.open) return closeShop()
    if (panel() || ui.scene) return
    const { g } = sim
    if (g.phase === C.SETTLED && g.since > .45) return next()
    if (g.phase === C.READY) { ui.wind = 0; g.pad.turn ||= 0; audio.play('wind') }
  },
  release() {
    if (ui.wind < 0) return
    const held = ui.wind; ui.wind = -1
    if (sim.g.phase !== C.READY || panel()) return
    if (held < .14 && !options.steady) { hint(`${prompt[input.mode].hold}, then let go`, 2.5); return }
    if (held < .24 && options.steady) sim.g.pad.weight = .9
    throwIt()
  },
  cancel() { ui.wind = -1 },
  shout() { if (!panel() && sim.shout()) input.buzz(.5, .8, 220) },
  back(all) { if (sheets.open) all ? sheets.hide() : sheets.back(); else if (shop.open) closeShop(); else if (ui.scene === 'credits') endCredits(); else if (panel() === 'measure') act.menu() },
  menu() { if (ui.scene === 'credits') return endCredits(); ui.wind = -1; sheets.show('menu'); ui.paused = true; audio.pause(true) },
  resume() { ui.paused = false; audio.pause(false) },
  lost() { if (!sheets.open) { sheets.show('lost'); ui.paused = true; audio.pause(true) } },
  shop() { if (shop.open) closeShop(); else openShop() },
  auto() { if (!canAuto()) return; ui.auto = (ui.auto + 1) % 3; input.idle = 99; audio.play('pick'); chips() },
  turn() { const { g } = sim; if (g.phase === C.READY && g.stats.handle > 0) { g.pad.turn = g.pad.turn === 1 ? -1 : g.pad.turn + 1; audio.play('tick'); chips() } },
  mute() { options.mute = !options.mute; audio.levels(); hint(options.mute ? 'Muted' : 'Sound on', 1.2) },
  quick(i) { if (panel()) return; if (i < 0) $('quick').querySelector('.all')?.click(); else $('quick').querySelectorAll('button:not(.all)')[i]?.click() },
  nav(x, y) { if (panel() === 'measure') return turnMeasure((x || -y) * .5); focusMove(x, y) },
  choose() { const a = document.activeElement; if (a?.matches?.('input[type=checkbox]')) a.click(); else if (a?.matches?.('select')) { a.selectedIndex = (a.selectedIndex + 1) % a.options.length; a.dispatchEvent(new Event('input', { bubbles: true })) } else if (a?.closest?.('button, a')) a.click(); else focusMove(0, 1) },
  tab(d) { if (shop.open) shop.step(d) },
  mode() { chips(); lastHint = null },
}

function throwIt() {
  const { g } = sim
  g.pad.aim = input.aim
  sim.throw()
  input.idle = 0
  audio.wake()
  $('quick').replaceChildren(); $('kit').replaceChildren(); document.body.style.setProperty('--quick', '0px')
  $('title').classList.add('gone')
}

function next() {
  const was = sim.g.matched
  if (!sim.ready()) return
  if (was && !sim.g.matched) stage.newWinter()
  stage.cut(); stage.cheer = 0; stage.sad = 0
  input.aim = 0; input.broom.x = 0; input.broom.y = 2.2
  $('result').classList.remove('on')
  ui.offerAt = 0
  if (sim.g.trial || sim.g.matched) return chips()
  chips(); offers()
}

const canAuto = () => sim.g.ranks[C.UP_GRAN] > 0 && !sim.g.finale && !sim.g.matched
function openShop(tab, u) {
  if (sheets.open || ui.scene || sim.g.trial || sim.g.finale || sim.g.matched || !['ready', 'rest'].includes(phase())) return
  if (sim.g.phase === C.SETTLED) next()
  ui.wind = -1
  const s = sim.shop(); if (!shop.pages(s).length) return
  u ? shop.at(u) : shop.show(tab); body.add('shopping'); audio.play('open'); talk.chat('shop', .12)
}
function closeShop() { shop.hide(); body.remove('shopping'); audio.play('close'); offers(); chips(); saves.keep() }

/** Move focus to whatever is nearest in that direction. */
function focusMove(dx, dy) {
  const root = sheets.open ? $('sheet') : shop.open ? $('shop') : ui.scene === 'credits' ? $('credits') : $('hud')
  const all = [...root.querySelectorAll('button, a[href], input, select, textarea')].filter(e => !e.disabled && e.offsetParent)
  const a = document.activeElement
  if (!all.includes(a)) return all[0]?.focus()
  const r = a.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
  // Sideways stays in the row of tabs, or in the list. Up and down cross over,
  // and always arrive at the tab whose page is showing.
  const part = e => e.closest('.tabs, .list, #quick, #sheet') ?? root, home = part(a), tabs = root.querySelector('.tabs')
  const seek = pool => {
    let best = null, least = 1e9
    for (const e of pool) {
      if (e === a) continue
      const q = e.getBoundingClientRect()
      const ex = dx ? (dx > 0 ? q.left - r.right : r.left - q.right) : 0, ey = dy ? (dy > 0 ? q.top - r.bottom : r.top - q.bottom) : 0
      const along = (q.left + q.width / 2 - x) * dx + (q.top + q.height / 2 - y) * dy
      if (along < 4 || (dx ? ex : ey) < -Math.min(dx ? r.width : r.height, dx ? q.width : q.height) * .6) continue
      const off = dx ? Math.max(0, q.top - r.bottom, r.top - q.bottom) + Math.abs(q.top + q.height / 2 - y) * .3 : Math.max(0, q.left - r.right, r.left - q.right) + Math.abs(q.left - r.left) * .05
      const d = Math.max(0, dx ? ex : ey) + off * 2.2
      if (d < least) { least = d; best = e }
    }
    return best
  }
  let best = home !== tabs || dx ? seek(all.filter(e => part(e) === home)) : null
  if (!best && dy) best = seek(all.filter(e => part(e) !== home))
  if (!best && dy) { const i = all.indexOf(a) + dy; best = all[i] }
  if (best && tabs && home !== tabs && part(best) === tabs) best = tabs.querySelector('[aria-selected=true]') ?? best
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); audio.play('tick') }
}

// ---- the HUD ------------------------------------------------------------------
let lastHint = null, hintHold = 0
function hint(t, hold = 0) { if (t === lastHint) return; lastHint = t; hintHold = hold; $('hint').textContent = t }

function guide(dt) {
  if ((hintHold -= dt) > 0) return
  const { g } = sim, p = prompt[input.mode], f = phase()
  if (panel() || ui.scene) return hint('')
  if (g.matched && f === 'watch') return hint(g.sent > 1 || g.end > 1 ? '' : 'Their stone first. A point for every stone nearer than their best.')
  if (g.matched && f === 'ready' && ui.wind < 0) return hint(`${p.hold}. A gentle throw: the lights show where it stops unswept.`)
  if (act.stopping() && f === 'slide') return hint(g.since < 6 ? `Sweep to carry it further. ${p.lift} to let it stop.` : '')
  if (f === 'ready') return hint(ui.wind >= 0 ? 'Let go on the green' : g.throws < 4 ? `${p.hold}. Let go on the green.` : g.throws < 7 ? `${p.hold}, ${p.aim}` : '')
  if (f === 'rest' && g.since > .7) return hint(g.throws < 12 || g.trial ? `${p.next} to throw again` : '')
  if (f === 'slide' && g.throws < 8 && !ui.auto) {
    const s = g.stones[0]
    if (g.throws === 1) return hint(g.since < 5 ? `${p.sweep}, in front of the stone` : g.since < 9 ? 'Wet ice is fast ice. Keep it wet.' : 'Sweep to one side and the stone goes that way')
    if (g.throws === 2 && g.since < 7) return hint(p.hard)
    if (g.throws === 3 && g.since < 7) return hint('Steer it into the bells. A run of hits pays more each time.')
    if (g.throws === 5 && g.since < 7 && !options.easy) return hint('Tired hands? Comfort sweeping is in the menu, and pays the same.')
    if (g.broom.puff < .12) return hint('Out of breath. Ease off for a moment.')
    if (s.ice === C.ICE_FROST || s.ice === C.ICE_SLUSH) return hint('Rough ice. Steer off it, or scrub hard.')
  }
  if (f === 'slide' && g.breath >= 1 && g.crew[0].here && !options.seen.includes('called')) return hint(input.mode === 'touch' ? 'Tap HURRY HARD! and the stone all but flies' : `${p.shout[0].toUpperCase() + p.shout.slice(1)} to shout “Hurry hard!” and the stone all but flies`)
  hint('')
}

/** Small switches for whatever there is more than one of. */
function chips() {
  const { g } = sim, box = $('kit'), s = sim.shop(), list = []
  $('bAuto').hidden = !canAuto()
  $('bAuto').lastElementChild.textContent = ['You sweep', 'Village sweeps', 'Village plays'][ui.auto]
  $('bAuto').ariaPressed = ui.auto > 0; $('bAuto').ariaLabel = `Who sweeps: ${['you', 'the village', 'the village throws and sweeps'][ui.auto]}`
  $('bShop').hidden = !shop.pages(s).length || g.throws < 1 || g.trial > 0 || g.finale > 0 || g.matched > 0
  if (g.phase !== C.READY || g.trial || g.finale || g.matched) return box.replaceChildren()
  const add = (key, label, value, f) => list.push([key, label, value, f])
  if (g.stats.handle > 0) add('turn', 'Turn', ['↺ left', 'none', '↻ right'][g.pad.turn + 1], act.turn)
  if (s.asking && (g.favour || s.thanked < 3)) add('favour', 'Favour', g.favour ? favours[g.favour - 1].name : 'choose one', () => openShop('asks'))
  if (s.camps > 1) add('camp', 'From', camps[g.camp][0], () => { sim.ask('pick', 0, (g.camp + 1) % s.camps); stage.cut(); offers() })
  const cycle = (what, all, flags, now) => { const open = all.filter(x => flags[x.id]); if (open.length > 1) add(what ? 'w' + what : '', what === 1 ? 'Stone' : 'Broom', all[now].name, () => sim.ask('pick', what, open[(open.findIndex(x => x.id === now) + 1) % open.length].id)) }
  cycle(1, stones, s.stones, g.stone); cycle(2, heads, s.heads, g.head)
  const focused = document.activeElement?.dataset?.chip
  box.replaceChildren(...list.map(([key, label, value, f]) => { const b = document.createElement('button'); b.dataset.chip = key; b.innerHTML = `<small>${label}</small>${value}`; b.onclick = () => { f(); audio.play('pick'); chips() }; return b }))
  if (focused) box.querySelector(`[data-chip=${focused}]`)?.focus({ preventScroll: true })
}

function offers() {
  const box = $('quick'), { g } = sim
  ui.offerAt = 1
  if (g.trial || g.finale || g.matched || g.throws < 1 || shop.open) return box.replaceChildren()
  const n = innerHeight < 480 ? 3 : 3, list = shop.offers(n + 1), can = list.filter(o => o.state === 3)
  const show = can.length ? can.slice(0, n) : list.slice(0, 1)
  const kids = show.map(o => {
    const b = document.createElement('button'); if (o.state !== 3) b.className = 'not'
    b.innerHTML = o.or ? `<i class="ico" style="--i:${o.u.id}"></i><i class="ico" style="--i:${o.or.id}"></i><span><b>${o.u.name} or ${o.or.name}</b><small>${num(o.cost)} herring</small></span>` : `<i class="ico" style="--i:${o.u.id}"></i><span><b>${o.u.name}</b><small>${num(o.cost)} herring</small></span>`; b.classList.toggle('two', !!o.or); b.style.setProperty('--p', Math.min(1, g.herring / o.cost))
    b.title = o.u.text
    b.onclick = () => { if (o.or) return openShop('', o.u); if (o.state !== 3) return openShop(); if (shop.buy(o.u, b)) { const i = [...box.children].indexOf(b), had = document.activeElement === b; offers(); if (had) box.children[Math.min(i, box.children.length - 1)]?.focus({ preventScroll: true }) } }
    return b
  })
  if (can.filter(o => !o.or).length > 1) { const b = document.createElement('button'); b.className = 'all'; b.textContent = 'Buy all'; b.onclick = () => { shop.spendAll(); audio.play('buy', 1); offers() }; kids.push(b) }
  // Neighbours before shopping.
  const call = (cls, name, small, f) => { const b = document.createElement('button'); b.className = cls; b.innerHTML = `<i class="blue" aria-hidden="true"></i><span><b>${name}</b><small>${small}</small></span>`; b.onclick = f; kids.unshift(b); if (kids.length > n + 1) kids.splice(kids.findLastIndex(k => k.className !== 'all'), 1) }
  if ([...sim.s.works].includes(2)) call('goodwill', 'Build something', `${sim.s.goodwill} goodwill to spend`, () => openShop('asks'))
  if (sim.s.asking && !g.favour && sim.s.thanked < C.FAVOURS_WANTED && !sim.s.can_match) call('goodwill', 'Somebody’s asking', 'Three favours, pick one', () => openShop('asks'))
  if (sim.s.road && sim.s.lamps < C.LAMPS) call('goodwill lamp', 'Light the road', `${sim.s.lamps} of ${C.LAMPS} lamps lit${g.camp === sim.s.lamp_camp ? '' : `. Next from ${camps[sim.s.lamp_camp][0].toLowerCase()}`}`, () => { if (g.camp !== sim.s.lamp_camp && sim.ask('pick', 0, sim.s.lamp_camp)) { stage.cut(); chips(); offers(); audio.play('pick') } else hint('Pass close enough to touch it. The ring of sparks shows how close.', 5) })
  else if (g.winter > 0 && !g.ended && sim.s.rosettes < sim.s.rosettes_due && sim.s.thanked >= C.FAVOURS_WANTED) call('goodwill rosette', 'Win a rosette', `${sim.s.rosettes} of ${sim.s.rosettes_due}. Trick shots`, () => openShop('trials'))
  if (sim.s.can_match) call('challenge', 'A blue stone', 'Over Skerry want a game', startMatch)
  box.replaceChildren(...kids)
  document.body.style.setProperty('--quick', (kids.length ? box.offsetHeight + 10 : 0) + 'px')
  $('ready').textContent = upgrades.filter(u => { const o = sim.s.shop[u.id]; return o.state === 3 && o.most === 1 && !(shop.rival(u.id)?.id < u.id) }).length || ''
  $('bLast').hidden = !(sim.s.can_finish && g.phase === C.READY && !g.ended)
}

const ENDS = [0, 1, 2, 2, 3]
function results() {
  const { g } = sim, r = $('result'), tags = []
  const tag = (t, c = '') => tags.push(`<span class="tag ${c}" style="animation-delay:${.15 + tags.length * .12}s">${t}</span>`)
  if (g.matched) {
    r.innerHTML = `<h2>${g.last.toFixed(1)}<span> m away</span></h2>${g.closed ? '' : g.lying === 1 ? '<span class="tag g">Yours lies nearest</span>' : ''}`
    if (g.closed) r.innerHTML = `<h2>${g.ours}<span> to </span>${g.theirs}</h2><span class="tag ${g.lying === 1 ? 'g' : ''}">${g.won === 1 ? 'You win' : g.won === 2 ? 'They win' : g.lying ? `${['', 'You score', 'They score'][g.lying]} ${g.points}` : 'Nobody scores'}</span>${g.won ? '' : g.end >= ENDS[g.matched] ? '<p>Level. One more end.</p>' : g.lying ? `<p>${g.lying === 1 ? 'You throw first next, they get the last stone.' : 'They throw first next. You get the last stone.'}</p>` : ''}`
  } else if (g.trial) {
    const t = trials[g.trial - 1], kind = sim.deal(2, t.id)[0], v = g.last
    r.innerHTML = `<h2>${kind === 2 ? v.toFixed(1) : Math.floor(v).toLocaleString('en-GB')}<span> ${['links', 'm', 'm away', 'm clean', 'things'][kind]}</span></h2>${g.ring ? `<span class="tag ${g.ring === 1 ? 'b' : g.ring === 3 ? 'g' : ''}">${['', 'Bronze', 'Silver', 'Gold'][g.ring]}</span>` : ''}<p>${t.name}</p>`
  } else {
    const at = g.start + g.last
    if (at >= g.far && g.throws > 1) tag('Furthest yet'); else if (g.last >= g.best && g.throws > 1) tag('Longest throw')
    if (g.edge) tag('Edge of the ice', 'g')
    if (g.ring) tag(['', 'In the house', 'In the house', 'In the red', 'On the button'][g.ring], 'g')
    if (g.favour_off === 2) tag('Favour done', 'g')
    if (g.supper) tag('Fish supper, triple pay', 'b')
    if (g.clean) tag('Clean release', 'b')
    r.innerHTML = `<h2>${Math.floor(at).toLocaleString('en-GB')}<span> m</span></h2>${tags.join('')}<p>${g.start ? `${Math.floor(g.last).toLocaleString('en-GB')} m throw · ` : ''}<b>+${num(g.last_purse)}</b> herring${g.longest > 2 ? ` · longest chain ${g.longest}` : ''}</p>`
  }
  r.classList.add('on')
}

const text = (id, t) => { const e = typeof id === 'string' ? $(id) : id; if (e._t !== t) { e._t = t; e.textContent = t } }
const chain = { b: $('chain').querySelector('b'), n: $('chain').querySelector('span'), i: $('chain').querySelector('i') }
const road = Object.fromEntries(['run', 'stone', 'best', 'house', 'edge'].map(k => [k, $('road').querySelector('.' + k)]))
let shown = 0

function hud(dt) {
  const { g } = sim, f = phase(), s = g.stones[0], slide = f === 'slide' || f === 'go'
  body.toggle('sliding', f === 'slide' && !panel()); body.toggle('resting', f === 'rest'); body.toggle('quiet', !!ui.scene || f === 'measure' || f === 'end')
  shown = Math.abs(g.herring - shown) < 1 ? g.herring : damp(shown, g.herring, 9, dt)
  text('herring', num(shown)); text('live', slide && g.purse >= 1 ? `+${num(g.purse)}` : '')
  const edge = g.finale || g.trial ? C.OVER_SKERRY : sim.edge(), at = y => clamp(y / edge) * 100 + '%'
  road.run.style.width = road.stone.style.left = at(s.y); road.best.style.left = at(g.winter_far); road.best.hidden = g.winter_far < 5 || g.finale > 0
  const lamps = sim.s.road && !g.finale && !g.trial ? C.LAMPS : 0
  if (road.lamps !== lamps * 1000 + g.road) { road.lamps = lamps * 1000 + g.road; $('road').querySelectorAll('.lamp').forEach(x => x.remove()); for (let i = 0; i < lamps; i++) { const x = document.createElement('i'); x.className = `lamp${g.road >> i & 1 ? ' lit' : ''}`; x.style.left = at(sim.lamp(i)[1]); $('road').append(x) } }
  road.house.hidden = !g.house_r; road.house.style.left = at(g.house_y); road.edge.style.left = '100%'
  // Never print one label over another.
  const u = g.winter_far / edge, h = g.house_y / edge
  road.best.firstElementChild.hidden = u > .86; road.house.firstElementChild.hidden = h > .86 || Math.abs(h - u) < .13 && !road.best.hidden
  tasks(g, slide, s)
  text(road.edge.firstElementChild, g.finale ? 'home' : `${Math.round(edge).toLocaleString('en-GB')} m`)
  $('metres').style.opacity = slide ? 1 : 0
  if (slide) text($('metres').firstElementChild, Math.max(0, Math.floor(s.y - (g.trial ? g.start : 0))).toLocaleString('en-GB'))
  $('chain').classList.toggle('on', slide && g.chain > 1)
  if (g.chain > 1) { text(chain.b, String(g.chain)); text(chain.n, g.chain >= 20 ? 'ridiculous' : g.chain >= 10 ? 'glorious' : g.chain >= 5 ? 'lovely' : 'in a row'); chain.i.style.setProperty('--left', clamp(g.chain_time / g.stats.window)) }
  // Shouting.
  const crew = g.crew[0].here || g.crew[1].here || g.crew[3].here || g.crew[4].here
  $('bShout').hidden = !(slide && crew); $('bShout').classList.toggle('ready', g.breath >= 1); $('bShout').firstElementChild.style.setProperty('--b', g.calling > 0 ? g.calling / g.stats.call : g.breath)
  text($('bShout').lastElementChild, { mouse: 'F', keys: 'F', pad: 'Ⓧ', touch: '' }[input.mode])
  // The gauge in the hack.
  const w = $('gauge'); w.classList.toggle('on', ui.wind >= 0)
  if (ui.wind >= 0) { w.style.setProperty('--w', g.pad.weight); const m = w.firstElementChild.style, k = g.stats.mark; m.left = (.9 - k) * 100 + '%'; m.width = k * 200 + '%'; w.classList.toggle('clean', Math.abs(g.pad.weight - .9) <= k) }
  // Breath, drawn where you are already looking.
  const ring = $('ring'), b = g.broom, live = f === 'slide' && g.lift < 0 && g.stats.puff < 9e4 && (b.puff < .97 || input.mode === 'mouse')
  ring.classList.toggle('on', live)
  if (live) { const p = stage.project(s.x + b.x, 0, s.y + b.y); if (p) ring.style.transform = `translate(${p[0]}px,${p[1]}px)`; ring.lastElementChild.style.strokeDashoffset = 100 - b.puff * 100; ring.classList.toggle('low', b.puff < .2); ring.classList.toggle('hot', g.stats.groove > 0 && b.groove > .8) }
  for (const p of ui.pops) {
    p.t += dt
    const q = stage.project(p.x, 1.5 + p.t * 1.5, p.y)
    if (p.t > .95 || !q) { p.el.remove(); p.dead = true } else { p.el.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-50%) scale(${1 + .5 * Math.max(0, .16 - p.t) / .16})`; p.el.style.opacity = Math.min(1, (.95 - p.t) * 4) }
  }
  ui.pops = ui.pops.filter(p => !p.dead)
}
/** What is being carried, and how a match stands. */
function tasks(g, slide, s) {
  const box = $('task'), on = g.favour > 0 && !g.trial && !g.finale && !g.matched && !shop.open && slide || g.favour_off === 2 && slide
  box.hidden = !on
  if (on && g.favour) {
    const f = g.favour - 1, soup = [C.FAV_SOUP, C.FAV_BREAKFAST].includes(f), left = 6 + 1.9 * g.favour_goal / Math.max(6, g.launch / (.45 + .55 * g.pad.weight)) - g.since
    text(box.children[0], favours[f].name)
    text(box.children[1], g.favour_off === 1 ? 'Spoilt. Next throw.' : f === C.FAV_POST ? `${Math.max(0, Math.round(g.house_y - s.y))} m to the box` : f === C.FAV_LETTERS && g.favour_got >= g.favour_goal ? `Now stop: ${Math.max(0, Math.round(g.house_y - s.y))} m to the box` : `${f === C.FAV_LAUNDRY ? g.favour_got.toFixed(1) : Math.max(0, Math.floor(g.favour_got))} of ${shop.amount(f, g.favour_goal)}${soup ? ` · ${Math.max(0, left).toFixed(0)} s` : ''}${g.pardons ? ` · ${g.pardons} slip${g.pardons > 1 ? 's' : ''} forgiven` : ''}`)
    box.style.setProperty('--p', f === C.FAV_POST ? clamp((s.y - g.start) / g.favour_far) : clamp(g.favour_got / g.favour_goal)); box.classList.toggle('off', g.favour_off === 1); box.classList.remove('yes')
  } else if (on) { text(box.children[1], 'Done!'); box.classList.add('yes'); box.style.setProperty('--p', 1) }
  const c = $('score'); c.hidden = !g.matched; body.toggle('matched', g.matched > 0); body.toggle('trying', g.trial > 0)
  if (g.matched) {
    const each = [0, 2, 2, 3, 3][g.matched], pips = (n, k) => `<i class="${k}" aria-label="${n} of ${each}">${'●'.repeat(Math.min(n, each))}<u>${'●'.repeat(Math.max(0, each - n))}</u></i>`
    const t = `<div><b>Over Skerry</b><em>${g.theirs}</em>${pips(g.sent, 'them')}</div><div><b>Nether Skerry</b><em>${g.ours}</em>${pips(g.mine, 'us')}</div><p>${ENDS[g.matched] > 1 ? `${g.end > ENDS[g.matched] ? 'Extra end' : `End ${g.end} of ${ENDS[g.matched]}`} · ` : ''}${g.lying === 1 ? `Yours lies nearest, ${g.near.toFixed(1)} m` : g.lying === 2 ? `Theirs lies nearest, ${g.near.toFixed(1)} m` : 'Nobody in the house'}</p>`
    if (c._t !== t) { c._t = t; c.innerHTML = t }
  }
  if (g.matched && (ui.plan = (ui.plan ?? 0) - 1) < 0) {
    ui.plan = 5
    // The house from above, the way a skip thinks of it. Up the picture is up the ice.
    const at = (x, y) => `cx="${(x - g.house_x).toFixed(2)}" cy="${(g.house_y - y).toFixed(2)}"`, there = []
    for (let i = 0; i < 36; i++) { const q = g.stones[i]; if (q.mode && (i > 1 || g.phase === C.SLIDING) && Math.abs(q.y - g.house_y) < 19) there.push(`<circle ${at(q.x, q.y)} r=".72" fill="${q.kind === C.BLUE ? '#5b93f0' : '#e0463a'}" stroke="#0c1c33" stroke-width=".25"/>${q.kind === C.BLUE ? `<circle ${at(q.x, q.y)} r=".22" fill="#fff"/>` : ''}`) }
    const r = stage.restAt, y = r ? clamp(g.house_y - r[1], -9, 15) : 0, x = r ? clamp(r[0] - g.house_x, -8, 8) : 0
    $('plan').innerHTML = `<circle r="6" fill="#1f62c9"/><circle r="4.2" fill="#e9f3f6"/><circle r="2.4" fill="#c23b47"/><circle r=".96" fill="#e9f3f6"/><path d="M0-9V16M-8 0H8" stroke="#0c1c3366" stroke-width=".12"/>${there.join('')}${r ? `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})"><circle r="1.05" fill="none" stroke="#ffd34d" stroke-width=".32"/><path d="M-1.7 0h1.1M.6 0h1.1M0-1.7v1.1M0 .6v1.1" stroke="#ffd34d" stroke-width=".32"/></g>` : ''}`
  }
  $('plan').style.display = g.matched ? '' : 'none'
  const post = g.favour && [C.FAV_POST, C.FAV_LETTERS].includes(g.favour - 1) && !g.trial && !g.finale
  stage.restAt = (g.matched || post) && g.phase === C.SLIDING && !ui.scene ? [...sim.rest()] : null; if (!stage.restAt) stage.rx = stage.ry = undefined
}
function pop(x, y, t, big) {
  if (ui.pops.length > 9) { const p = ui.pops.shift(); p.el.remove() }
  const el = document.createElement('span'); el.className = big ? 'pop big' : 'pop'; el.textContent = t; $('pops').append(el); ui.pops.push({ el, x, y, t: 0 })
}

// ---- what just happened -------------------------------------------------------
function heard(e) {
  const { g } = sim
  stage.react(e); audio.on(e, g); talk.on(e)
  switch (e.kind) {
    case C.EV_THROW: $('result').classList.remove('on'); $('kit').replaceChildren(); $('quick').replaceChildren(); break
    case C.EV_HIT:
      pop(e.x, e.y, `+${num(e.value)}`, e.which === C.HIT_GOLD || g.chain % 5 === 0)
      if (g.chain > 1) { const c = $('chain'); c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit') }
      if ([C.HUT, C.HIT_STONE, C.SEAL, C.BARREL].includes(e.which)) input.buzz(.6, .3, 110); else input.buzz(.1, .5, 60)
      break
    case C.EV_KNOCK: if (e.value > 4) freeze(.05); input.buzz(clamp(e.value / 12), .4, 140); break
    case C.EV_GATE: if (e.which === 1) { freeze(.09); ui.slow = 1.1; input.buzz(1, 1, 500) } if (e.which === 2) input.buzz(.7, .5, 300); break
    case C.EV_CALL: if (!options.seen.includes('called')) options.seen = [...options.seen, 'called']; break
    case C.EV_STOP: results(); body.add('resting'); stage.cam.spin = 0; $('purse').classList.remove('got'); void $('purse').offsetWidth; $('purse').classList.add('got'); saves.keep(); ui.restAt = 0; offers(); break
    case C.EV_FAVOUR: pop(e.x, e.y + 3, favours[e.which].name + '!', true); freeze(.06); input.buzz(.6, .6, 260); break
    case C.EV_END: results(); body.add('resting'); ui.restAt = 0; break
    case C.EV_ROSETTE: saves.keep(); input.buzz(.6, .6, 260); break
    case C.EV_LAMP: pop(e.x, e.y + 3, `Lamp ${e.value} of ${C.LAMPS}`, true); freeze(.06); input.buzz(.6, .6, 260); break
    case C.EV_SPOILT: input.buzz(.3, .1, 120); break
    case C.EV_WORK: pop(e.x, e.y + 5, works[e.which].name, true); input.buzz(.5, .5, 160); break
    case C.EV_YOURS: input.aim = 0; stage.cut(); chips(); break
    case C.EV_BLUE: stage.cut(); $('result').classList.remove('on'); body.remove('resting'); break
    case C.EV_ANSWER: answered(e.which === 1); break
    case C.EV_MEASURE: measureScene(); break
    case C.EV_ENDED: $('measure').hidden = true; talk.tell('scene', 'level', () => setTimeout(credits, 1200)); saves.keep(); break
  }
}
const freeze = t => { if (options.motion === 'full') ui.stop = t }

// ---- spring, trials and the end -----------------------------------------------
const wait = s => new Promise(r => setTimeout(r, s * 1000))
async function fade(to, secs, white = true) { const f = $('fade'); f.style.background = white ? '#e8f4fa' : '#071120'; f.style.transition = `opacity ${secs}s`; f.style.opacity = to; await wait(secs) }

async function thaw(rule) {
  if (ui.scene) return
  ui.scene = 'thaw'; closeShop()
  const s = sim.s, due = s.due
  audio.play('thaw'); talk.clear(); talk.chat('spring', .8, true)
  stage.thaw = .001
  await wait(3.1); await fade(1, .7)
  if (sim.ask('thaw', rule)) { input.aim = 0; stage.newWinter(); stage.cut(); audio.act() }
  stage.thaw = 0; $('result').classList.remove('on')
  sim.shop(); saves.keep()
  ui.scene = 'card'
  const c = document.createElement('div'); c.className = 'card'; c.innerHTML = `<h2>${rules[sim.g.rule].name}</h2><p>Winter ${sim.g.winter + 1}. ${rules[sim.g.rule].text}</p><p><b>${due} stitches</b> for the gansey. The ice holds for ${Math.round(sim.edge()).toLocaleString('en-GB')} m.</p>`; document.body.append(c)
  await wait(.4); fade(0, 1.1); await wait(2.6)
  c.classList.add('gone'); setTimeout(() => c.remove(), 700)
  ui.scene = ''; chips(); offers()
  openShop('gansey')
}

function startMatch() {
  if (ui.scene || sheets.open) return
  if (shop.open) closeShop()
  if (sim.g.phase === C.SETTLED) next()
  if (!sim.ask('match')) return audio.play('no')
  $('result').classList.remove('on'); ui.wind = -1; input.aim = 0; ui.auto = 0
  stage.newWinter(); stage.cut(); chips(); offers(); audio.play('knock2')
  const k = 'come' + sim.g.matched; if (!options.seen.includes(k)) { options.seen = [...options.seen, k]; talk.clear(); talk.tell('match', k) }
}
/** Home again, with the news. */
function answered(won) {
  const { g } = sim; sim.shop(); saves.keep(); stage.newWinter(); stage.cut()
  if (won) card('Answered', `${num(g.prize)} herring, and a rope off the ice. ${g.answers < C.MATCHES ? `It can hold as far as ${Math.round(sim.edge([1, 2, 4, 6, 7][g.answers])).toLocaleString('en-GB')} m now, once it freezes.` : 'Nothing stands between the two villages any more.'}`, 4200)
  else hint('They will play again whenever you like.', 5)
}
function card(title, body, ms) { const c = document.createElement('div'); c.className = 'card'; c.innerHTML = `<h2>${title}</h2><p>${body}</p>`; document.body.append(c); setTimeout(() => { c.classList.add('gone'); setTimeout(() => c.remove(), 700) }, ms) }

function trial(id) {
  closeShop()
  const d = new Date(), day = d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()
  if (!sim.ask('trial', id, day)) return audio.play('no')
  stage.newWinter(); stage.cut(); input.aim = 0; $('result').classList.remove('on'); chips(); offers()
  hint(trials[id].text, 5)
}
function leave() { ui.wind = -1; if (sim.g.trial) sim.ask('trial', 99, 0); else sim.ask('home'); stage.newWinter(); stage.cut(); chips(); offers(); $('result').classList.remove('on') }

async function lastThrow() {
  if (ui.scene) return
  ui.scene = 'finale'; $('bLast').hidden = true; $('quick').replaceChildren(); $('kit').replaceChildren()
  audio.play('greatbell'); await fade(1, 1.1, false)
  sim.ask('finale'); stage.cut(); input.aim = 0; ui.auto = 0; audio.act('finale'); ui.said = 0
  await wait(.6); ui.scene = ''; chips(); await fade(0, 1.4, false)
}
function finaleLines() {
  const { g } = sim, y = g.stones[0].y, beats = [[1500, 'far1'], [4300, 'far2'], [9300, 'far3'], [10700, 'hush']]
  if (g.phase === C.SLIDING && beats[ui.said] && y > beats[ui.said][0]) talk.tell('scene', beats[ui.said++][1])
}
function measureScene() {
  audio.quiet()
  talk.clear(); talk.tell('scene', 'measure', () => { $('measure').hidden = false; $('measure').querySelector('p').textContent = { mouse: 'Drag the brass round', touch: 'Drag the brass round', keys: 'Turn it with ← and →', pad: 'Turn it with the left stick' }[input.mode]; $('measure').querySelector('button').focus({ preventScroll: true }) })
}
function turnMeasure(by) {
  if (sim.g.phase !== C.MEASURE) return
  ui.measure += by; sim.measure(Math.min(.8, Math.abs(by)))
  const m = sim.g.measure
  needle.crank.setAttribute('transform', `rotate(${ui.measure * 57.3})`); needle.arm.setAttribute('transform', `rotate(${Math.sin(ui.measure * 2.1) * 46 * (1 - m) ** 1.3})`)
  if (Math.floor(ui.measure * 5) !== ui.click) { ui.click = Math.floor(ui.measure * 5); audio.play('ratchet') }
}

function credits() {
  const { g } = sim, el = $('credits')
  ui.scene = 'credits'; audio.act('end')
  el.innerHTML = `<div><h1>Hurry Hard</h1>${roll}<h3>Your hundred years</h3><p>${g.throws.toLocaleString('en-GB')} throws</p><p>${num(g.earned)} herring</p><p>${g.hits.toLocaleString('en-GB')} things rung, lit, bumped or flattened</p><p>Longest chain ${g.best_chain}</p><p>${g.winter + 1} winters</p><h3>Same time next winter</h3><p>The fjord is still there. So are the trials.</p></div><button class="btn">Carry on</button>`
  el.hidden = false; el.querySelector('button').onclick = endCredits; el.querySelector('button').focus({ preventScroll: true }); ui.rolled = 0
  setTimeout(() => ui.scene === 'credits' && talk.tell('scene', 'credits'), 9000)
}
function endCredits() {
  if (ui.scene !== 'credits') return
  ui.scene = 'home'
  fade(1, .8, false).then(() => { $('credits').hidden = true; sim.ask('home'); stage.newWinter(); stage.cut(); stage.cheer = 0; talk.clear(); audio.act(); sim.shop(); saves.keep(); ui.scene = ''; chips(); offers(); hint('The trials are open in the village', 6); fade(0, 1, false) })
}

function gone(seconds) {
  const got = sim.away(seconds)
  if (got < 1) return
  const h = Math.floor(seconds / 3600), m = Math.round(seconds % 3600 / 60)
  return `The village kept throwing for ${h ? `${h} hour${h > 1 ? 's' : ''}` : ''}${h && m ? ' and ' : ''}${m || !h ? `${m} minute${m === 1 ? '' : 's'}` : ''} while you were away, and put ${num(got)} herring by for you.`
}

// ---- keeping time ---------------------------------------------------------------
let last = 0, owed = 0, spare = 0
function frame(now) {
  requestAnimationFrame(frame)
  if (!ui.film) tick(Math.min(.05, Math.max(0, (now - last) / 1000)), now - last)
  last = now
}
function tick(dt, real = dt * 1000) {
  const { g } = sim
  input.update(dt, stage)
  const f = phase()
  if (f === 'ready' && ui.wind >= 0) {
    // Up past the mark, back down, and up again until you let go.
    ui.wind += dt
    const k = (ui.wind / 1.15) % 2, w = .3 + .7 * (k < 1 ? k : 2 - k); g.pad.weight = w
  }
  if (f === 'ready') {
    g.pad.aim = input.aim
    const a = ui.scene || g.finale ? null : sim.aim(g.matched ? 60 : 34)
    stage.aimLine = a?.length ? a.slice() : null; stage.aimHot = ui.wind >= 0 && Math.abs(g.pad.weight - .9) <= g.stats.mark
  } else stage.aimLine = null
  const idle = input.idle > 1.1
  g.pad.auto = ui.auto && idle && canAuto() && !panel() && !ui.scene ? (f === 'ready' ? (ui.auto === 2 && ui.wind < 0 ? 2 : 0) : 1) : 0
  if (g.pad.auto === 2) g.pad.skill = .6
  if (f === 'slide' && !g.pad.auto) { const b = input.broom; g.pad.x = b.x; g.pad.y = b.y; g.pad.down = b.down; g.pad.rhythm = b.rhythm }
  if (f === 'rest') { ui.restAt += dt; if (ui.auto === 2 && ui.restAt > 2.6 && idle && !panel()) next() }
  // Steps are a fixed length. Whatever is left over is drawn as motion.
  ui.stop -= dt; ui.slow = Math.max(0, ui.slow - dt)
  const rate = ui.stop > 0 ? 0 : (options.slow ? .8 : 1) * (ui.slow > 0 && options.motion === 'full' ? .35 : 1)
  const paused = ui.paused || ui.scene === 'thaw' || document.hidden
  if (!paused) { owed += dt * 120 * rate; const n = Math.floor(owed); owed -= n; if (n) sim.step(n) }
  if (g.finale) finaleLines()
  if (panel() === 'measure' && input.mode === 'pad' && input.stick) { const [x, y] = input.stick; if (Math.hypot(x, y) > .5) { const a = Math.atan2(x, -y), d = Math.atan2(Math.sin(a - (ui.stickAt ?? a)), Math.cos(a - (ui.stickAt ?? a))); if (Math.abs(d) > .05) { turnMeasure(d); ui.stickAt = a } else ui.stickAt ??= a } else ui.stickAt = null }
  for (const e of sim.events()) heard(e)
  if (stage.thaw > 0) stage.thaw += dt
  stage.open = damp(stage.open, shop.open ? 1 : 0, 9, dt)
  const lead = paused ? 0 : owed / 120
  draw(dt * (paused && ui.scene !== 'thaw' ? 0 : rate || .15), lead)
  hud(dt); guide(dt); talk.frame(ui.paused ? 0 : dt); audio.frame(dt, sim, stage, ui)
  if (shop.open && (ui.told += dt) > .3) { ui.told = 0; sim.shop(); shop.refresh() }
  if (ui.scene === 'credits') { ui.rolled += dt * (input.finger !== null || input.keys.has('Space') ? 5 : 1); const d = $('credits').firstElementChild; d.style.transform = `translateY(${-ui.rolled * 46}px)`; if (ui.rolled * 46 > d.offsetHeight + innerHeight * .75) endCredits() }
  pace(real)
}

/** Draw moving stones a little ahead of the last whole step, then put them back. */
function draw(dt, lead) {
  const { g } = sim, q = [g.stones[0], g.stones[1], g.old], was = q.map(s => [s.x, s.y])
  if (g.phase === C.SLIDING && lead > 0 && g.lift < 0) for (const s of q) if (s.mode === C.MOVING) { s.x += s.vx * lead; s.y += s.vy * lead }
  stage.draw(dt)
  q.forEach((s, i) => { [s.x, s.y] = was[i] })
}

/** Step the picture down when frames run long, unless told not to. */
function pace(ms) {
  if (options.quality !== 'auto' || document.hidden || ms > 250 || ms <= 0) return
  ui.long = damp(ui.long ?? 14, ms, 1, .016)
  if (++ui.frames > 200 && ui.long > 21 && ui.tier !== 'low') { ui.tier = ui.tier === 'high' ? 'medium' : 'low'; engine.setTier(ui.tier); ui.frames = 0; ui.long = 14; options.autoTier = ui.tier }
}

function changed(k) {
  audio.levels()
  if (k === 'quality') { ui.tier = options.quality === 'auto' ? options.autoTier || guess() : options.quality; engine.setTier(ui.tier) }
  if (k === 'motion' || k === 'flash') { stage.shake = options.motion === 'full' ? 1 : 0; engine.motes.rate = engine.tier.motes * (options.flash ? 1 : .35); engine.grade.bloom = options.flash ? .11 : .06 }
  if (k === 'contrast') document.documentElement.classList.toggle('contrast', options.contrast)
}
const guess = () => matchMedia('(pointer: coarse)').matches ? 'medium' : 'high'

// ---- begin -----------------------------------------------------------------------
async function begin() {
  if (!document.createElement('canvas').getContext('webgl2')) return say('This game needs WebGL 2, and this browser has it switched off or missing. A current Chrome, Firefox, Safari or Edge will do.', true)
  bar(.08)
  sim = await Sim.load(fetch('game.wasm')); bar(.3)
  saves = new Saves(sim, C.SAVE_LENGTH)
  sim.start(1926)
  const had = saves.open()
  ui.tier = options.quality === 'auto' ? options.autoTier || guess() : options.quality
  audio = new Audio(options, 'assets/audio/')
  engine = await new Engine($('view'), ui.tier).load('assets/'); bar(.8)
  stage = new Stage(engine, sim)
  talk = new Talk(sim, audio, options, $('caps'))
  sheets = new Sheets($('sheet'), options, { resume: act.resume, trial: () => sim.g.trial ? 'trick shot' : sim.g.finale ? 'throw' : sim.g.matched ? 'match' : '', leave, sound: k => audio.play(k), changed, tier: () => `Now ${ui.tier}.`, text: () => saves.text(),
    load: t => { const r = saves.read(t); if (!r.bad) { sim.ready(); stage.newWinter(); stage.cut(); saves.keep(); chips(); offers(); audio.play('knit') } return r.bad },
    wipe: () => { saves.forget(); options.seen = []; sim.start(1926); stage.newWinter(); stage.cut(); act.resume(); chips(); offers(); $('title').hidden = false; $('title').classList.remove('gone'); $('result').classList.remove('on') } })
  shop = new Shop($('shop'), sim, { match: startMatch, last: () => { closeShop(); lastThrow() }, asked: f => { saves.keep(); talk.tell('asks', f.key) }, seen: k => options.seen.includes(k), see: k => { if (!options.seen.includes(k)) options.seen = [...options.seen, k] }, close: closeShop, sound: k => audio.play(k), thaw, trial, knitted: () => saves.keep(), creed: () => { if (!options.seen.includes('creed')) { options.seen = [...options.seen, 'creed']; talk.tell('scene', 'creed') } }, bought: (u, quiet, swap) => { if (!quiet) audio.play(swap ? 'pick' : 'buy'); saves.keep() } })
  input = new Input($('view'), act, options)
  needle = dial($('measure').querySelector('svg'))
  const m = $('measure').querySelector('button')
  m.onpointerdown = e => { m.setPointerCapture(e.pointerId); m._a = null }
  m.onpointermove = e => { if (!e.buttons) return; const r = m.getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); if (m._a !== null) turnMeasure(Math.atan2(Math.sin(a - m._a), Math.cos(a - m._a))); m._a = a }
  $('bMenu').onclick = () => act.menu(); $('bShop').onclick = () => act.shop(); $('bAuto').onclick = () => act.auto(); $('bLast').onclick = lastThrow
  $('bShout').onpointerdown = e => { e.preventDefault(); act.shout() }; $('bShout').onclick = e => { if (!e.detail) act.shout() }
  for (const k of ['quality', 'motion', 'contrast']) changed(k)
  $('title').hidden = sim.g.throws > 0
  chips(); if (sim.g.throws) offers()
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { ui.left = Date.now(); saves.keep(); audio.pause(true); if (phase() === 'slide' && !sheets.open) act.menu() } else {
      if (!ui.paused) audio.pause(false)
      const s = (Date.now() - (ui.left ?? Date.now())) / 1000
      if (s > 120) { const t = gone(s); if (t && !sheets.open) { sheets.show('welcome', { text: t }); ui.paused = true } }
    }
  })
  addEventListener('pagehide', () => saves.keep())
  $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); saves.keep(); boot.classList.remove('gone'); say('The graphics card let go. Reload the page to carry on; nothing is lost.', true) })
  setInterval(() => { if (phase() !== 'slide' && !ui.scene) saves.keep() }, 20000)
  tick(1 / 60); bar(1)
  boot.classList.add('gone'); setTimeout(() => boot.remove(), 700)
  last = performance.now(); requestAnimationFrame(frame)
  const back = !had.fresh && had.away > 120 ? gone(had.away) : ''
  if (had.lost) hint(`${why[had.lost]} Starting fresh.`, 8)
  if (back) { sheets.show('welcome', { text: (had.mended ? 'The last save was damaged, so this is the one before it. ' : '') + back }); ui.paused = true } else if (!had.fresh && had.away > 120) talk.chat('home')
  if (new URLSearchParams(location.search).has('test')) Object.assign(window, { hh: { sim, stage, engine, ui, act, input, shop, talk, audio, options, saves, tick, C, thaw, trial, lastThrow } })
}
begin().catch(e => { console.error(e); say(`The fjord would not freeze: ${e.message}. Reload to try again.`, true) })
