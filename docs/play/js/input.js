import { clamp } from './gfx/math.js'

// Four ways to hold a broom. Each device writes the same few intentions:
//   aim (-1..1), hold (winding up in the hack), broom {x, y, down, rhythm},
// and calls the same actions: press, release, shout, back, shop, menu, nav.
const STEER = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1] }
const FIRE = new Set(['Space', 'Enter'])

export class Input {
  constructor(surface, act, options) {
    this.act = act                 // callbacks from main.js
    this.options = options         // live settings
    this.surface = surface
    this.mode = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'
    this.keys = new Set()
    this.at = [innerWidth / 2, innerHeight * .6]
    this.finger = null
    this.aim = 0
    this.broom = { x: 0, y: 2.2, down: 1, rhythm: 0 }
    this.idle = 99                 // seconds since the player last moved the broom
    this.pads = new Set()
    this.pad = { was: [], repeat: 0 }
    this.latched = false
    this.still = 0
    this.listen()
  }

  use(mode) { if (this.mode !== mode) { this.mode = mode; document.documentElement.dataset.input = mode; this.act.mode?.(mode) } }

  listen() {
    const el = this.surface, on = (t, e, f, o) => t.addEventListener(e, f, o)
    document.documentElement.dataset.input = this.mode
    on(el, 'pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button) return
      this.act.wake()
      this.use(e.pointerType === 'mouse' ? 'mouse' : 'touch')
      if (this.finger !== null && this.finger !== e.pointerId) { if (this.act.phase() === 'slide') this.act.shout(); return }
      this.finger = e.pointerId
      try { el.setPointerCapture(e.pointerId) } catch {}
      this.at = [e.clientX, e.clientY]; this.from = [e.clientX, e.clientY]; this.aimFrom = this.aim
      this.stillFor = 0; this.idle = 0
      this.act.press()
    })
    on(el, 'pointermove', e => {
      if (e.pointerType === 'mouse') { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0) { this.use('mouse'); this.idle = 0 } } else if (e.pointerId !== this.finger) return
      const moved = Math.hypot(e.clientX - this.at[0], e.clientY - this.at[1])
      if (moved > 2) this.stillFor = 0
      this.at = [e.clientX, e.clientY]
      if (this.finger === e.pointerId && this.from) this.drag = (e.clientX - this.from[0]) / Math.min(420, innerWidth * .4)
    })
    const up = e => { if (e.pointerId !== this.finger) return; this.finger = null; this.drag = 0; this.act.release() }
    on(el, 'pointerup', up); on(el, 'pointercancel', e => { if (e.pointerId === this.finger) { this.finger = null; this.act.cancel() } })
    on(el, 'contextmenu', e => { e.preventDefault(); if (this.act.phase() === 'slide') this.act.shout() })
    // Suggestions sit where thumbs rest. A tap on one buys it; a hold there
    // still winds up a throw, as a hold anywhere does.
    for (const box of document.querySelectorAll('#quick, #kit')) {
      on(box, 'pointerdown', e => {
        if (e.pointerType === 'mouse' || this.finger !== null) return
        this.use('touch'); this.swallow = false
        const at = [e.clientX, e.clientY], id = e.pointerId
        const t = setTimeout(() => {
          if (this.finger !== null || this.act.phase() !== 'ready') return
          this.swallow = true; this.finger = id; this.at = at; this.from = at; this.aimFrom = this.aim; this.idle = 0
          try { el.setPointerCapture(id) } catch {}
          this.act.press()
        }, 190)
        const stop = x => { if (x.pointerId === id) { clearTimeout(t); off() } }, off = () => { window.removeEventListener('pointerup', stop, true); window.removeEventListener('pointercancel', stop, true) }
        window.addEventListener('pointerup', stop, true); window.addEventListener('pointercancel', stop, true)
      })
      on(box, 'click', e => { if (this.swallow) { this.swallow = false; e.stopPropagation(); e.preventDefault() } }, true)
    }
    on(window, 'keydown', e => this.key(e))
    on(window, 'keyup', e => {
      this.keys.delete(e.code)
      if (FIRE.has(e.code) && this.firing) { this.firing = false; this.act.release() }
    })
    on(window, 'blur', () => { this.keys.clear(); if (this.firing || this.finger !== null) { this.firing = false; this.finger = null; this.act.cancel() } })
    on(window, 'gamepadconnected', e => this.pads.add(e.gamepad.index))
    on(window, 'gamepaddisconnected', e => { this.pads.delete(e.gamepad.index); if (this.mode === 'pad') { this.act.cancel(); this.act.lost() } })
  }

  key(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox'
    if (typing && e.code !== 'Escape') return
    this.act.wake()
    const panel = this.act.panel(), dir = STEER[e.code]
    if (panel) {
      if (dir && !typing) {
        const slider = document.activeElement?.type === 'range' && dir[0]
        if (!slider) { e.preventDefault(); this.use('keys'); this.act.nav(dir[0], -dir[1]) } else this.use('keys')
      }
      if (panel === 'measure' && FIRE.has(e.code)) { e.preventDefault(); this.act.press() }
      if (e.code === 'Escape' || e.code === 'Backspace') { e.preventDefault(); this.use('keys'); this.act.back() }
      if (e.code === 'KeyQ' || e.code === 'KeyE') { this.use('keys'); this.act.tab(e.code === 'KeyQ' ? -1 : 1) }
      if ((e.code === 'KeyB' || e.code === 'KeyP') && !e.repeat) this.act.back()
      if (e.code === 'Tab' || FIRE.has(e.code)) this.use('keys')
      this.keys.add(e.code)
      return
    }
    // A focused button on the page keeps its own keys.
    if (FIRE.has(e.code) && document.activeElement?.closest?.('button, a') && document.activeElement.offsetParent && this.mode === 'keys' && this.tabbed) { this.tabbed = false; return }
    if (e.code === 'Tab') { this.tabbed = true; this.use('keys'); return }
    if (dir || FIRE.has(e.code)) { e.preventDefault(); this.use('keys'); this.tabbed = false; document.activeElement?.blur?.() }
    this.keys.add(e.code)
    if (e.repeat) return
    if (dir) this.idle = 0
    if (FIRE.has(e.code)) {
      this.idle = 0
      if (this.act.phase() === 'slide' && this.options.toggle) this.latched = !this.latched
      this.firing = true; this.act.press()
    }
    if (e.code === 'KeyF' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { this.use('keys'); this.act.shout() }
    if (e.code === 'KeyB') { this.use('keys'); this.act.shop() }
    if (e.code === 'KeyV') this.act.auto()
    if (e.code === 'KeyR') this.act.turn()
    if (e.code === 'KeyM') this.act.mute()
    if (e.code === 'Escape' || e.code === 'KeyP') { this.use('keys'); this.act.menu() }
    if (/^Digit[1-6]$/.test(e.code)) this.act.quick(Number(e.code.at(-1)) - 1)
    if (e.code === 'Digit0') this.act.quick(-1)
  }

  /** Read sticks and settle the intentions for this frame. */
  update(dt, stage) {
    this.idle += dt
    const phase = this.act.phase(), b = this.broom
    this.readPad(dt, phase)
    if (this.mode === 'keys') {
      let x = 0, y = 0
      for (const k of this.keys) if (STEER[k]) { x += STEER[k][0]; y += STEER[k][1] }
      x = clamp(x, -1, 1); y = clamp(y, -1, 1)
      if (phase === 'ready') this.aim = clamp(this.aim + x * dt * .9, -1, 1)
      if (phase === 'slide') {
        const go = (v, to, r) => v + clamp(to - v, -r * dt, r * dt)
        b.x = go(b.x, x * 1.5, x ? 7 : 4); b.y = go(b.y, 2.1 + y * 1.1, 5)
        b.down = 1; b.rhythm = this.keys.has('Space') || this.keys.has('Enter') || this.latched ? 1 : this.options.easy ? 2 : 0
        if (x || y || b.rhythm === 1) this.idle = 0
      }
    } else if (this.mode === 'mouse' || this.mode === 'touch') {
      const held = this.finger !== null
      if (phase === 'ready') {
        if (held) this.aim = clamp(this.aimFrom + (this.drag ?? 0), -1, 1)
      } else if (phase === 'slide' && (held || this.mode === 'mouse')) {
        this.stillFor = (this.stillFor ?? 0) + dt
        // A finger hides what is under it, so the broom works just above.
        const p = stage.pick(this.at[0], this.at[1] - (this.mode === 'touch' ? 58 : 0))
        if (p) { b.x = clamp(p[0], -4, 4); b.y = clamp(p[1], .85, 4.4) }
        b.down = 1
        b.rhythm = this.options.easy ? 2 : held && this.stillFor > .16 ? 1 : 0
        if (held) this.idle = 0
      } else if (phase === 'slide') { b.rhythm = this.options.easy ? 2 : 0; b.down = 1 }
    }
    if (phase !== 'slide') { this.latched = false; this.still = 0 } else {
      // When a stone has to stop somewhere, hands that let go lift the broom.
      this.still = this.finger !== null || b.rhythm === 1 || this.idle < dt * 1.5 ? 0 : this.still + dt
      if (this.still > .3 && this.act.stopping()) { b.down = 0; b.rhythm = 0 }
    }
  }

  readPad(dt, phase) {
    const pad = [...(navigator.getGamepads?.() ?? [])].find(p => p && p.connected && p.mapping === 'standard') ?? [...(navigator.getGamepads?.() ?? [])].find(p => p?.connected)
    if (!pad) return
    const was = this.pad.was, now = pad.buttons.map(b => b.pressed || b.value > .5)
    const hit = i => now[i] && !was[i], gone = i => !now[i] && was[i]
    const lx = pad.axes[0] ?? 0, ly = pad.axes[1] ?? 0, mag = Math.hypot(lx, ly), live = mag > .22
    const x = live ? lx : (now[15] ? 1 : 0) - (now[14] ? 1 : 0), y = live ? ly : (now[13] ? 1 : 0) - (now[12] ? 1 : 0)
    if (now.some(Boolean) || live) { this.act.wake(); this.use('pad') }
    this.pad.was = now
    if (this.mode !== 'pad') return
    this.stick = [x, y]
    const panel = this.act.panel()
    if (panel) {
      this.pad.repeat -= dt
      if (Math.abs(x) > .5 || Math.abs(y) > .5) {
        if (this.pad.repeat <= 0) {
          const slider = document.activeElement?.type === 'range' && Math.abs(x) > Math.abs(y)
          if (slider) { const s = document.activeElement; s.stepUp(Math.sign(x)); s.dispatchEvent(new Event('input', { bubbles: true })) } else if (panel !== 'measure') this.act.nav(Math.abs(x) > Math.abs(y) ? Math.sign(x) : 0, Math.abs(y) >= Math.abs(x) ? Math.sign(y) : 0)
          this.pad.repeat = this.pad.held ? .13 : .34; this.pad.held = true
        }
      } else { this.pad.repeat = 0; this.pad.held = false }
      if (hit(0)) panel === 'measure' ? this.act.press() : this.act.choose()
      if (hit(1) || hit(3) && panel === 'shop') this.act.back()
      if (hit(4)) this.act.tab(-1)
      if (hit(5)) this.act.tab(1)
      if (hit(9)) this.act.back(true)
      return
    }
    if (hit(0) || hit(7)) { this.idle = 0; if (phase === 'slide' && this.options.toggle) this.latched = !this.latched; this.act.press(); this.padFire = true }
    if ((gone(0) || gone(7)) && !now[0] && !now[7] && this.padFire) { this.padFire = false; this.act.release() }
    if (hit(2) || hit(5)) this.act.shout()
    if (hit(3)) this.act.shop()
    if (hit(4)) this.act.auto()
    if (hit(1)) this.act.turn()
    if (hit(9)) this.act.menu()
    if (phase === 'ready') this.aim = clamp(this.aim + x * dt * .9, -1, 1)
    if (phase === 'slide') {
      const b = this.broom, k = 1 - Math.exp(-16 * dt)
      b.x += (x * 1.7 - b.x) * k; b.y += (2.2 - y * 1.3 - b.y) * k; b.down = 1
      b.rhythm = now[0] || now[7] || this.latched ? 1 : this.options.easy ? 2 : 0
      if (live || b.rhythm === 1) this.idle = 0
    }
  }

  buzz(strong, weak, ms) {
    if (!this.options.rumble) return
    if (this.mode === 'pad') for (const p of navigator.getGamepads?.() ?? []) p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch?.(() => {})
    else if (this.mode === 'touch' && strong > .4) navigator.vibrate?.(Math.min(40, ms / 3))
  }
}

/** What to press, in the words of whatever is being held. */
export const prompt = {
  mouse: { hold: 'Hold the mouse button', aim: 'drag to aim', sweep: 'Move the broom over the ice', hard: 'Hold the button to scrub', lift: 'Keep the mouse still', shout: 'right click', shop: 'B', next: 'Click', back: 'Esc' },
  touch: { hold: 'Press and hold anywhere', aim: 'slide to aim', sweep: 'Rub the ice with your finger', hard: 'Hold still to scrub', lift: 'Take your finger off', shout: 'second finger', shop: '', next: 'Tap', back: '' },
  keys: { hold: 'Hold Space', aim: 'A and D to aim', sweep: 'A and D move the broom', hard: 'Hold Space to scrub', lift: 'Let go of the keys', shout: 'F', shop: 'B', next: 'Space', back: 'Esc' },
  pad: { hold: 'Hold Ⓐ', aim: 'left stick to aim', sweep: 'Left stick moves the broom', hard: 'Hold Ⓐ to scrub', lift: 'Let go', shout: 'Ⓧ', shop: 'Ⓨ', next: 'Ⓐ', back: 'Ⓑ' },
}
