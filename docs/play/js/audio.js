import { C } from './layout.js'
import { clamp, damp, smooth } from './gfx/math.js'

// All sound. The stone is the lead instrument: its rumble is made here, live,
// from how fast it runs and how wet the ice is under it. Around that sit
// recorded effects, music in layers that build with the throw, and voices.
const ACTS = ['harbour', 'narrows', 'glacier', 'shore']
const LAYERS = ['drums', 'bass', 'tune']
const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]   // chains climb a pentatonic scale

export class Audio {
  constructor(options, base) { this.o = options; this.base = base; this.buf = {}; this.loops = {}; this.song = null; this.ctx = null; this.want = {}; this.held = false; this.level = 0; this.stepAt = 0 }

  /** Browsers want a gesture first; every gesture asks, only the first builds. */
  wake() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !this.held) this.ctx.resume(); return }
    const X = window.AudioContext || window.webkitAudioContext
    if (!X) return
    const c = this.ctx = new X({ latencyHint: 'interactive' })
    const gain = (to, v = 1) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g }
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -7; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2; 
    // The first few milliseconds of a crash get past any limiter, so a soft ceiling follows it.
    const roof = c.createWaveShaper(); roof.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1, a = Math.abs(x); return a < .7 ? x : Math.sign(x) * (.7 + .28 * Math.tanh((a - .7) / .28)) }); roof.connect(c.destination)
    lim.connect(gain(roof, .78))
    this.master = gain(lim); this.room = gain(this.master); this.fx = gain(this.room); this.music = gain(this.master); this.duck = gain(this.music); this.voices = gain(this.master)
    // One shared room: a valley.
    const room = c.createConvolver(), len = c.sampleRate * 2.4, ir = c.createBuffer(2, len, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / c.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (.5 - t * .16); d[i] = lp * Math.exp(-t * 2.6) * (t < .02 ? 0 : 1) + (Math.abs(t - .31 - ch * .05) < .0007 ? .4 : 0) } }
    room.buffer = ir; this.wet = gain(room, 1); room.connect(gain(this.fx, .42))
    this.build(); this.levels(); this.fetch()
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !this.held) c.resume() })
    c.onstatechange = () => { if (c.state === 'interrupted') setTimeout(() => !this.held && c.resume(), 400) }
  }

  /** Voices of the ice: filtered noise and two resonances, tuned every frame. */
  build() {
    const c = this.ctx, n = c.sampleRate * 4, b = c.createBuffer(2, n, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let brown = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; brown = (brown + .025 * w) / 1.025; d[i] = brown * 2.6 + w * .16 } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k) } }
    // Grain: the tick of the running band over pebble.
    const g = c.createBuffer(1, n, c.sampleRate), gd = g.getChannelData(0)
    for (let i = 0; i < 1500; i++) { const at = Math.random() * (n - 900) | 0, a = Math.random() ** 3, f = .06 + Math.random() * .16; for (let k = 0; k < 500; k++) gd[at + k] += a * Math.sin(k * f) * Math.exp(-k / (30 + 60 * a)) }
    const src = (buf, out, rate = 1) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.connect(out); s.start(); return s }
    const filt = (type, f, q, to) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x }
    const out = () => { const x = c.createGain(); x.gain.value = 0; x.connect(this.fx); return x }
    const r = this.r = { low: out(), body: out(), ring: out(), hiss: out(), grain: out(), broom: out(), wind: out(), hum: out() }
    r.lowF = filt('lowpass', 120, .8, r.low); r.bodyF = filt('bandpass', 210, 2.2, r.body); r.ringF = filt('bandpass', 620, 9, r.ring); r.hissF = filt('highpass', 2600, .5, r.hiss); r.grainF = filt('bandpass', 900, 1.1, r.grain); r.broomF = filt('bandpass', 3000, .8, r.broom); r.windF = filt('bandpass', 420, .9, r.wind)
    for (const f of [r.lowF, r.bodyF, r.ringF, r.hissF, r.broomF, r.windF]) src(b, f, .9 + Math.random() * .2)
    r.grainS = src(g, r.grainF)
    // The old stone hums. A fifth, slightly out with itself.
    for (const [f, a] of [[73.4, .5], [110.2, .34], [146.6, .22], [220.9, .1], [293, .05]]) { const o = c.createOscillator(), q = c.createGain(); o.frequency.value = f; o.type = f < 120 ? 'triangle' : 'sine'; q.gain.value = a; o.connect(q); q.connect(r.hum); o.start(); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .2 + a; lg.gain.value = a * .4; l.connect(lg); lg.connect(q.gain); l.start() }
    r.hum.connect(this.wet)
  }

  async load(name) {
    if (this.buf[name]) return this.buf[name]
    return this.buf[name] = fetch(this.base + name + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(a => this.ctx.decodeAudioData(a)).then(b => this.buf[name] = b, () => { this.buf[name] = null; return null })
  }
  async fetch() {
    this.map = await fetch(this.base + 'index.json').then(r => r.json()).catch(() => null)
    if (!this.map) return
    await this.load('fx')
    this.ready = true
    this.act()
    for (const n of new Set(Object.values(this.map.voice).map(v => v[0]))) await this.load(n)
  }

  levels() {
    if (!this.ctx) return
    const t = this.ctx.currentTime, o = this.o, set = (g, v) => g.gain.setTargetAtTime(v, t, .04)
    set(this.master, o.mute ? 0 : 1); set(this.fx, o.fx ** 1.6 * 1.15); set(this.music, o.music ** 1.6 * .9); set(this.voices, o.voice ** 1.6 * 1.7)
  }
  pause(on) { this.held = on && document.hidden; if (!this.ctx) return; if (document.hidden) this.ctx.suspend(); else { this.ctx.resume(); this.master.gain.setTargetAtTime(this.o.mute ? 0 : on ? .22 : 1, this.ctx.currentTime, .08) } }

  // ---- one-shots ----
  /** Play one of a family of effects. */
  hit(name, vol = 1, rate = 1, wet = .25, pan = 0, delay = 0) {
    const f = this.map?.fx[name], b = this.buf.fx
    if (!f || !(b instanceof AudioBuffer)) return
    let i = Math.floor(Math.random() * f.length); if (f.length > 1 && i === this.last?.[name]) i = (i + 1) % f.length; (this.last ??= {})[name] = i
    return this.clip(b, f[i][0], f[i][1], vol, rate, wet, pan, this.fx, delay)
  }
  clip(buffer, from, secs, vol, rate, wet, pan, to, delay = 0) {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + delay
    s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g)
    let end = g
    if (pan && c.createStereoPanner) { end = c.createStereoPanner(); end.pan.value = clamp(pan, -1, 1); g.connect(end) }
    end.connect(to); if (wet) { const w = c.createGain(); w.gain.value = wet; end.connect(w); w.connect(this.wet) }
    s.start(t, from, secs); return s
  }
  tone(f, secs, vol, type = 'sine', wet = .3, delay = 0) {
    const c = this.ctx; if (!c) return
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + delay
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + secs)
    o.connect(g); g.connect(this.fx); const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.wet); o.start(t); o.stop(t + secs + .05)
  }

  /** Sounds the page asks for by name. */
  play(k, x) {
    if (!this.ctx) return
    switch (k) {
      case 'buy': this.hit('coins', .8); [0, 1, 2].forEach(i => this.tone(587.3 * 2 ** (NOTES[i * 2] / 12), .5, .07, 'triangle', .3, i * .07)); break
      case 'knit': this.hit('needles', 1); [0, 2, 4, 5].forEach((n, i) => this.tone(440 * 2 ** (NOTES[n] / 12), .9, .06, 'triangle', .5, i * .1)); break
      case 'build': this.hit('wood', 1, .7, .3); this.hit('knock', .5, .8, .3, 0, .16); [0, 2, 4].forEach((n, i) => this.tone(392 * 2 ** (NOTES[n] / 12), .7, .07, 'triangle', .4, .2 + i * .09)); break
      case 'knock2': this.hit('scuff', .6, .8, .4); this.tone(220, 1.4, .08, 'triangle', .7); this.tone(277.2, 1.6, .06, 'triangle', .7, .18); break
      case 'no': this.tone(150, .14, .12, 'triangle', 0); break
      case 'pick': case 'open': this.hit('wood', .5, 1.2, .05); break
      case 'close': case 'page': this.hit('wood', .35, .95, .05); break
      case 'tick': this.hit('wood', .16, 1.7, 0); break
      case 'wind': this.hit('scuff', .5, 1, .1); break
      case 'thaw': this.hit('avalanche', .7, .7, .4); for (let i = 0; i < 5; i++) this.hit('crack', .9, .5 + Math.random() * .5, .9, 0, .2 + i * .55); this.hit('water', 1, 1, .2, 0, .6); break
      case 'ratchet': this.hit('ratchet', .9, .95 + Math.random() * .1, .3); break
      case 'greatbell': this.hit('greatbell', 1, 1, .6); break
    }
  }

  /** Sounds the ice makes. */
  on(e, g) {
    if (!this.ctx) return
    const s = g.stones[0], pan = clamp((e.x - s.x) * .12, -.8, .8), far = 1 / (1 + Math.abs(e.y - s.y) * .02), up = NOTES[Math.min(NOTES.length - 1, Math.max(0, g.chain - 1))]
    switch (e.kind) {
      case C.EV_THROW: this.hit('scuff', .9, .9); break
      case C.EV_RELEASE: this.hit('scuff', .7, .7); if (g.clean) { this.tone(880, .7, .09, 'sine', .5); this.tone(1318.5, .9, .06, 'sine', .5, .06) } break
      case C.EV_HIT:
        if (e.which === C.BELL) this.hit('bell', .55 * far, 2 ** (up / 12), .5, pan)
        else {
          if (e.which === C.LANTERN || e.which === C.HIT_GOLD) this.hit('ice', .9 * far, .9 + Math.random() * .3, .3, pan)
          if (e.which === C.SNOWMAN || e.which === C.MOUND) this.hit('snow', 1 * far, .9 + Math.random() * .3, .15, pan)
          if (e.which === C.HUT || e.which === C.BARREL) this.hit('crash', 1 * far, .85 + Math.random() * .3, .25, pan)
          if (e.which === C.SEAL) { this.hit('seal', .9 * far, .9 + Math.random() * .3, .15, pan); this.hit('thump', .5, 1.2, .1, pan) }
          if (g.chain > 1) this.tone(293.7 * 2 ** (up / 12), .55, .05, 'triangle', .5)
          if (e.which === C.HIT_GOLD) for (let i = 0; i < 5; i++) this.tone(587.3 * 2 ** (NOTES[i + 2] / 12), .8, .06, 'sine', .6, i * .06)
        } break
      case C.EV_KNOCK: this.hit('knock', clamp(.25 + e.value * .1), clamp(1.15 - e.value * .02, .8, 1.15) * (.96 + Math.random() * .08), .55, pan); break
      case C.EV_BANK: this.hit('thump', clamp(e.value * .13, .1, .9), .9 + Math.random() * .2, .15, pan); break
      case C.EV_HOP: this.hit('crack', .5, 1.1, .7); break
      case C.EV_LAND: if (e.value > .1) { this.hit('thump', clamp(e.value * .8, .2, 1), .75, .3); if (e.value > .5) this.hit('crack', .5, .8, .8) } break
      case C.EV_TRIP: this.hit('knock', .5, .6, .3); break
      case C.EV_PUSH: case C.EV_RELAY: this.hit('scuff', 1, .85); break
      case C.EV_SPECIAL: if (e.which === C.FOLK_BAILIFF) { this.hit('goat', .8, .95 + Math.random() * .15, .3); this.hit('thump', .7, 1.3) } else this.hit('scuff', .9); break
      case C.EV_SURGE: for (let i = 0; i < 3; i++) this.tone(440 * 2 ** (NOTES[i * 2 + 1] / 12), .5, .05, 'triangle', .5, i * .05); break
      case C.EV_AVALANCHE: this.hit('avalanche', 1, .9, .3); break
      case C.EV_GREAT: this.hit('greatbell', .8, 1, .6); break
      case C.EV_GATE: if (e.which === 1) { this.hit('boom', 1, 1, .4); this.hit('knock', 1, .6, .5) } else if (e.which === 0) { this.hit('crash', 1, .6, .4); this.hit('thump', 1, .6) } else { this.hit('crack', 1, .7, .9); this.hit('water', .6) } break
      case C.EV_LIFT: this.hit('crane', 1, 1, .4); break
      case C.EV_SPLIT: this.hit('knock', .8, 1.3, .4); this.hit('ice', .5, 1.4); break
      case C.EV_BEAT: this.hit('drum', .5, .8, .15); break
      case C.EV_CALL: this.stomp = 1; break
      case C.EV_FAVOUR: this.hit('coins', .7); [0, 2, 4, 5, 7].forEach((n, i) => this.tone(523.3 * 2 ** (NOTES[n % 7] / 12) * (n > 6 ? 2 : 1), .8, .07, 'triangle', .5, i * .08)); break
      case C.EV_ROSETTE: case C.EV_LAMP: this.hit(e.kind === C.EV_LAMP ? 'ice' : 'coins', .7); [0, 2, 4, 7].forEach((n, i) => this.tone(440 * 2 ** (NOTES[n % 7] / 12) * (n > 6 ? 2 : 1), 1.1, .07, 'triangle', .6, i * .1)); break
      case C.EV_DARK: this.tone(196, .5, .05, 'triangle', .5); break
      case C.EV_END: if (e.which === 1) { this.hit('cheer', .7, 1.05, .4); this.hit('bell', .4, 1, .6) } else this.tone(174.6, .7, .05, 'triangle', .6); break
      case C.EV_SPOILT: this.hit('crack', .3, 1.5, .2); this.tone(196, .4, .06, 'triangle', .4); this.tone(165, .6, .06, 'triangle', .4, .14); break
      case C.EV_WORK: if (e.which === C.WORK_ARCH) for (let i = 0; i < 5; i++) this.hit('bell', .5, 2 ** (NOTES[i] / 12) * .8, .5, i * .4 - .8, i * .06); else if (e.which === C.WORK_SMOKE || e.which === C.WORK_WEIR) this.hit('water', .8, 1, .3); else if (e.which === C.WORK_ROPE || e.which === C.WORK_TABLE) { this.hit('cheer', .6, 1.05, .4); this.hit('scuff', 1, .8) } else if (e.which === C.WORK_FOLD) { this.hit('goat', .8, 1, .3); this.hit('goat', .6, 1.2, .3, .3, .2) } else this.hit('thump', .8, .8, .4); this.tone(330, .6, .05, 'triangle', .5); break
      case C.EV_BLUE: this.hit('scuff', .6, .7, .4); break
      case C.EV_ANSWER: if (e.which === 1) { this.hit('cheer', 1, 1, .5); for (let i = 0; i < 4; i++) this.hit('bell', .4, 2 ** (NOTES[i] / 12) * .9, .6, 0, .2 + i * .16) } else this.tone(147, .9, .06, 'triangle', .6); break
      case C.EV_CHAIN_END: if (e.value >= 5) this.tone(196, .5, .05, 'triangle', .5); break
      case C.EV_STOP: this.settle(e, g); break
      case C.EV_ENDED: this.hit('cheer', 1, 1, .5); this.hit('cheer', .8, .9, .6, 0, 1.2); for (let i = 0; i < 6; i++) this.hit('bell', .5, 2 ** (NOTES[i] / 12) * .75, .7, Math.random() - .5, .5 + i * .22); break
    }
  }
  settle(e, g) {
    if (g.trial ? g.ring : e.which && g.last > 60 || g.ring > 1 || g.edge) { this.hit('cheer', clamp(.35 + g.stats.crowd * .02), 1, .4); [0, 2, 4, 5].forEach((n, i) => this.tone(293.7 * 2 ** (NOTES[n] / 12), 1.1, .07, 'triangle', .6, i * .11)) }
    else if (g.last_purse < g.best_purse * .25 && g.stats.crowd > 3) this.hit('aww', .6, 1, .3)
    this.hit('coins', .6, 1, .1, 0, .35)
  }

  // ---- voices ----
  voice(id) {
    const v = this.map?.voice[id], b = v && this.buf[v[0]]
    if (!this.ctx || !(b instanceof AudioBuffer)) return 0
    this.hush()
    this.speaking = this.clip(b, v[1], v[2], 1, 1, .05, 0, this.voices)
    // Everything makes room for whoever is talking.
    this.duck.gain.setTargetAtTime(.34, this.ctx.currentTime, .12); this.room.gain.setTargetAtTime(.5, this.ctx.currentTime, .1)
    const mine = this.speaking; mine.onended = () => { if (!this.ctx || this.speaking && this.speaking !== mine) return; this.duck.gain.setTargetAtTime(1, this.ctx.currentTime, .5); this.room.gain.setTargetAtTime(1, this.ctx.currentTime, .35) }
    return v[2]
  }
  hush() { try { this.speaking?.stop() } catch {} this.speaking = null }
  /** Una shouts, and then so does everyone she knows. */
  shout(id, crowd) {
    if (!this.ctx || !this.map) return
    const put = (i, vol, rate, delay, pan, wet) => { const v = this.map.voice[i], b = v && this.buf[v[0]]; if (b instanceof AudioBuffer) this.clip(b, v[1], v[2], vol, rate, wet, pan, this.voices, delay) }
    put(id, 1, 1, 0, 0, .5)
    const n = Math.min(14, Math.floor(crowd / 2) + 1)
    for (let i = 0; i < n; i++) put(`shouts.all.${5 + i % 3}`, .5 / Math.sqrt(1 + n * .35), .82 + Math.random() * .5, .55 + Math.random() * .22, Math.random() * 1.6 - .8, .7)
  }

  // ---- music ----
  /** Choose the tune for where we are, or a named one. */
  act(name) { this.forced = name ?? null; this.pickSong() }
  async pickSong() {
    if (!this.ready) return
    const name = this.forced ?? this.want.song ?? 'harbour'
    if (this.song?.name === name || this.loading === name) return
    this.loading = name
    const m = this.map.music[name], parts = m.parts ?? LAYERS
    const bufs = await Promise.all(parts.map(p => this.load(`${name}-${p}`)))
    if (this.loading !== name) return
    this.loading = null
    if (bufs.some(b => !(b instanceof AudioBuffer))) return
    const c = this.ctx, t = c.currentTime + .08, old = this.song
    if (old) { for (const l of old.layers) { l.g.gain.setTargetAtTime(0, t, .7); l.s.stop(t + 4) } }
    this.song = { name, once: m.once, over: t + bufs[0].duration, layers: bufs.map((b, i) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = !m.once; if (!m.once) { s.loopStart = m.loop[0]; s.loopEnd = m.loop[1] } g.gain.value = m.once || m.intro ? 1 : 0; s.connect(g); g.connect(this.duck); s.start(t, m.once || m.intro ? 0 : m.loop[0]); return { s, g, part: parts[i], v: 0 } }) }
    // Keep only the tunes near by; decoded music is large.
    for (const k in this.buf) if (/-(drums|bass|tune|all)$/.test(k) && !k.startsWith(name)) delete this.buf[k]
  }
  quiet() { this.forced = 'none'; if (this.song) for (const l of this.song.layers) l.g.gain.setTargetAtTime(0, this.ctx.currentTime, .6); this.silent = true }

  /** Follow the throw. */
  frame(dt, sim, stage, ui) {
    if (!this.ctx) return
    const { g } = sim, s = g.stones[0], t = this.ctx.currentTime, r = this.r, on = g.phase === C.SLIDING && !ui.paused && g.lift < 0
    const v = on && s.mode === C.MOVING && s.z <= 0 ? Math.hypot(s.vx, s.vy) : 0, k = smooth(v, 0, 26), wet = s.wet, set = (p, x, q = .05) => p.setTargetAtTime(x, t, q)
    const mass = s.kind === C.STONE_CHEESE ? .4 : s.kind === C.STONE_ANVIL ? 1.5 : 1, rough = s.ice === C.ICE_FROST ? 1 : s.ice === C.ICE_SLUSH ? .7 : 0
    set(r.low.gain, (.05 + .75 * k) * mass * (v > .1)); set(r.lowF.frequency, 70 + v * 5.5)
    set(r.body.gain, (.10 + .55 * k) * (1 - .45 * wet) * mass * (v > .1)); set(r.bodyF.frequency, 130 + v * 9 + wet * 60)
    set(r.ring.gain, .30 * k * (1 - rough) * (s.ice === C.ICE_SINGING ? 3 : 1)); set(r.ringF.frequency, 380 + v * 16 + wet * 160)
    set(r.hiss.gain, (.05 + .30 * wet) * k); set(r.hissF.frequency, 2000 + 1800 * wet)
    set(r.grain.gain, (.16 + .5 * rough) * smooth(v, 0, 8) * (1 - .8 * wet)); set(r.grainS.playbackRate, clamp(.35 + v * .05, .3, 2.6)); set(r.grainF.frequency, 600 + v * 22)
    // Every stroke of the broom is heard, louder the harder it goes.
    const b = g.broom, bv = Math.hypot(b.vx, b.vy)
    set(r.broom.gain, on ? .5 * b.down * smooth(bv, .3, 6) : 0, .018); set(r.broomF.frequency, 2100 + bv * 190 + b.groove * 500, .02)
    set(r.wind.gain, .10 + .22 * smooth(v, 10, 60) + .10 * g.wind + (g.lift >= 0 ? .3 : 0), .3); set(r.windF.frequency, 300 + 260 * g.wind + v * 6, .3)
    const near = g.old_state ? 1 / (1 + Math.hypot(g.old.x - s.x, g.old.y - s.y) * .09) : 0
    set(r.hum.gain, .34 * near, .2)
    // Boots.
    const crew = Math.min(60, g.stats.crowd)
    this.stepAt -= dt
    if (on && v > 1 && this.stepAt <= 0) { this.stepAt = .20 - .05 * smooth(v, 5, 40); for (let i = 0; i < Math.min(4, 1 + crew / 12); i++) this.hit('boot', .08 + .07 * smooth(crew, 1, 40), .8 + Math.random() * .6, .05, Math.random() * 1.6 - .8, Math.random() * .12) }
    // Ice talks to itself when nobody is making a noise.
    if ((this.sing = (this.sing ?? 9) - dt) < 0) { this.sing = 9 + Math.random() * 16; if (g.phase === C.READY || s.ice === C.ICE_SINGING) this.hit('sing', .35, .8 + Math.random() * .5, .8, Math.random() * 1.6 - .8) }
    if (!this.ready) return
    // Tunes change with the act, but only between throws or well inside one.
    const y = s.y, act = y < 1180 ? 0 : y < C.GLACIER ? 1 : y < C.SHORE ? 2 : 3
    if (this.song?.once && t > this.song.over) this.forced = 'village'
    const shopping = this.forced === 'village' || ui.scene === 'card' || document.body.classList.contains('shopping')
    this.want.song = shopping ? 'village' : ACTS[act]
    const want = this.forced === 'village' ? 'village' : this.want.song
    if ((!this.forced || this.forced === 'village') && want !== this.song?.name && (this.settleFor = (this.settleFor ?? 0) + dt) > (shopping ? .4 : 1.2)) this.pickSong(); else if (want === this.song?.name) this.settleFor = 0
    if (!this.song || this.song.once || this.forced === 'none') return
    // The last tune plays on until both villages go quiet.
    if (this.song.name === 'finale') return void set(this.song.layers[0].g.gain, y > 10550 ? 0 : 1, 2.2)
    // The band builds with the distance and the chain, and leaves you alone at
    // the end with a stone, the wind and hope.
    const fast = g.launch ? v / g.launch : 0, run = clamp((y - g.start) / Math.max(90, (g.best || 90) * .7))
    const goal = !on ? (g.phase === C.READY || g.phase === C.DELIVERY ? .42 : .3) : clamp(.42 + run * .5 + Math.min(.4, g.chain * .035) + (g.calling > 0 ? .3 : 0)) * smooth(fast, .07, .3)
    this.level = damp(this.level, goal, goal < this.level ? 1.3 : .8, dt)
    const L = this.level, mix = shopping ? { drums: .5, bass: .8, tune: .9 } : { tune: smooth(L, .02, .4) * .85, bass: smooth(L, .28, .55) * .95, drums: smooth(L, .45, .8) }
    for (const l of this.song.layers) set(l.g.gain, mix[l.part] ?? 1, .25)
  }
}
