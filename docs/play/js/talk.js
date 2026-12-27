import { C, upgrades, favours, works } from './layout.js'
import { story, scene, asks, match, built, extra, talk, shouts, line, names } from './words.js'

// Who says what, and when to keep quiet. Story lines queue and always get
// heard; commentary only speaks into silence, and never repeats itself until
// it has used everything it has.
const told = Object.fromEntries(Object.entries(C).filter(([k]) => k.startsWith('TOLD_')).map(([k, v]) => [v, k.slice(5)]))
const HITS = { [C.BELL]: ['bell', .05], [C.SEAL]: ['seal', .6], [C.HUT]: ['hut', .5], [C.SNOWMAN]: ['snowman', .16], [C.BARREL]: ['barrel', .22], [C.LANTERN]: ['lantern', .14], [C.HIT_STONE]: ['stone', .4], [C.HIT_BANK]: ['bank', .3], [C.HIT_GOLD]: ['gold', 1], [C.CRACK]: ['crack', .3], [C.RAMP]: ['ramp', .4] }

export class Talk {
  constructor(sim, audio, options, caps) {
    Object.assign(this, { sim, audio, o: options, caps })
    this.queue = []; this.now = null; this.gap = 0; this.left = {}; this.last = {}; this.still = 0; this.dying = 0
  }

  /** An exchange everybody should hear. */
  tell(book, key, done) {
    const list = { story, scene, asks, match, built, extra }[book][key]
    if (!list) return done?.()
    list.forEach((s, i) => this.queue.push({ ...line(s), id: `${book}.${key}.${i}`, done: i === list.length - 1 ? done : null }))
    if (this.now?.chat) this.cut()
  }

  /** A remark, if there is room for one. */
  chat(pool, chance = 1, urgent = false) {
    if (!this.o.chatter || Math.random() > chance || this.queue.length) return false
    if (this.now && !(urgent && this.now.chat && !this.now.urgent)) return false
    if (!urgent && this.gap > 0) return false
    const all = talk[pool]
    let bag = this.left[pool]
    if (!bag?.length) { bag = this.left[pool] = all.map((_, i) => i); if (bag.length > 1) bag = this.left[pool] = bag.filter(i => i !== this.last[pool]) }
    // Two-handed jokes are written in order, so answers follow their questions.
    const k = pool === 'begin' || pool === 'still' ? 0 : Math.floor(Math.random() * bag.length), i = bag.splice(k, 1)[0]
    this.last[pool] = i
    if (this.now) this.cut()
    this.say({ ...line(all[i]), id: `talk.${pool}.${i}`, chat: true, urgent })
    return true
  }

  /** One line at random from a list of single remarks. */
  pick(book, key, chance = 1) {
    if (Math.random() > chance || this.queue.length || !this.o.chatter) return
    const list = { match, built, extra }[book][key]; if (!list) return
    const i = Math.floor(Math.random() * list.length)
    if (this.now?.chat) this.cut()
    if (!this.now) this.say({ ...line(list[i]), id: `${book}.${key}.${i}`, chat: true, urgent: true })
  }

  say(l) {
    this.now = l
    const secs = this.audio.voice(l.id, l.who) || Math.max(1.4, .8 + l.text.length * .062)
    this.until = secs + (l.chat ? .1 : .28)
    if (this.o.captions) { this.caps.innerHTML = `<b class="${l.who}">${names[l.who]}</b>`; this.caps.append(l.text); this.caps.classList.add('on') }
  }
  cut() { this.audio.hush(); this.now = null; this.caps.classList.remove('on') }
  clear() { this.queue.length = 0; this.cut() }

  shout() {
    const g = this.sim.g, who = shouts.filter((s, i) => i < 4)
    const i = Math.floor(Math.random() * who.length)
    if (this.now?.chat) this.cut()
    this.audio.shout(`shouts.all.${i}`, g.stats.crowd)
    if (!this.now && this.o.captions) { this.caps.innerHTML = '<b class="U">Una</b>'; this.caps.append(line(shouts[i]).text); this.caps.classList.add('on'); this.capHold = 1.3 }
  }

  frame(dt) {
    const g = this.sim.g
    this.gap -= dt
    if (this.capHold > 0 && (this.capHold -= dt) <= 0 && !this.now) this.caps.classList.remove('on')
    if (this.now) {
      this.until -= dt
      if (this.until <= 0) { const d = this.now.done, chat = this.now.chat; this.now = null; this.caps.classList.remove('on'); this.gap = chat ? 3.2 + Math.random() * 4 : 2.5; d?.() }
    } else if (this.queue.length) this.say(this.queue.shift())
    if (g.phase === C.SLIDING && g.since > 4) {
      const v = g.stones[0].vy
      if (v < Math.max(3, g.launch * .22) && !this.dying && g.lift < 0 && !g.finale) { this.dying = 1; if (!g.matched) this.chat('dying', .8, true) }
      if (v > g.launch * .5) this.dying = 0
    } else this.dying = 0
    this.still = g.phase === C.READY ? this.still + dt : 0
    if (this.still > 22) { this.still = 0; this.chat('still') }
  }

  on(e) {
    const g = this.sim.g, first = k => !this.o.seen.includes(k) && (this.o.seen = [...this.o.seen, k])
    switch (e.kind) {
      case C.EV_STORY: this.tell('story', told[e.which]); break
      case C.EV_THROW: if (g.throws > 1) this.chat('begin', .3); break
      case C.EV_RELEASE: if (g.finale) break; if (g.clean) this.chat('clean', .55); else if (g.pad.weight < .62) this.chat('soft', .6); else if (g.pad.weight > .97) this.chat('wild', .5); if (g.stats.stones > 1 && first('two')) this.chat('two', 1, true); break
      case C.EV_HIT: {
        if (g.stones[0].kind === C.STONE_CHEESE && e.which === C.SEAL && this.chat('cheese', .4)) break
        if (g.chain === 20 || g.chain === 35) { this.chat('chain20', 1, true); break }
        if (g.chain === 10) { this.chat('chain10', 1, true); break }
        if (g.chain === 5) { this.chat('chain5', .8, true); break }
        const h = HITS[e.which]; if (h) this.chat(h[0], h[1]); break
      }
      case C.EV_TRIP: this.chat('trip', .8, true); break
      case C.EV_CALL: this.shout(); if (g.stats.crowd > 5) this.chat('call', .2); break
      case C.EV_PUSH: this.chat('push', .5, true); break
      case C.EV_SPECIAL: if (e.which === C.FOLK_VICAR) this.chat('vicar', 1, true); else if (e.which === C.FOLK_BAILIFF) this.chat('goat', .28); break
      case C.EV_RELAY: this.chat('relay', .8, true); break
      case C.EV_SWAN: this.chat('swan', .7, true); break
      case C.EV_SPLIT: if (g.stones[0].kind === C.STONE_SPLITTER) this.chat('split', .4); break
      case C.EV_AVALANCHE: this.chat('avalanche', 1, true); break
      case C.EV_GREAT: this.chat('great', .2); break
      case C.EV_OLD: if (first('sighting')) this.tell('scene', 'sighting'); else this.chat('old', .8, true); break
      case C.EV_BESIDE: this.tell('scene', 'beside'); break
      case C.EV_GATE: if (e.which === 0 && first('boomshut')) this.tell('scene', 'boomshut'); if (e.which === 2 && first('edge')) this.tell('scene', 'edge'); break
      case C.EV_WORK: this.pick('built', works[e.which].key, .35); break
      case C.EV_FAVOUR: this.pick('extra', 'thanks', .9); break
      case C.EV_ROSETTE: this.pick('extra', 'rosette', .9); break
      case C.EV_LAMP: this.pick('extra', 'lamp', .7); break
      case C.EV_DARK: this.pick('extra', 'dark', .5); break
      case C.EV_END: if (!g.won) this.pick('match', e.which ? 'end' + e.which : 'blank', .9); break
      case C.EV_SPOILT: this.pick('extra', 'spoilt', .6); break
      case C.EV_YOURS: this.pick('match', 'yours', .6); break
      case C.EV_ANSWER: if (e.which === 1) this.tell('match', 'won' + g.answers); else this.pick('match', 'lost'); break
      case C.EV_STOP:
        if (g.trial || g.finale || g.matched) break
        if (g.ring >= 4) this.chat('button', 1, true)
        else if (e.which && g.throws > 2 && g.last > 60) this.chat('record', .85, true)
        else if (g.ring >= 1) this.chat('ring', .6, true)
        else if (g.house_r > 0 && Math.abs(g.stones[0].y - g.house_y) < g.house_r * 2.4) this.chat('nearly', .7, true)
        else if (g.last_purse < g.best_purse * .25) this.chat('poor', .6, true)
        else this.chat(g.stats.crowd > 25 && Math.random() < .3 ? 'crowd' : 'good', .5, true)
        break
    }
  }
}
export { upgrades }
