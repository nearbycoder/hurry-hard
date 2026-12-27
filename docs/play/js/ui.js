import { why } from './save.js'

// Everything in front of the ice that is not the village: menu, settings,
// moving a save, credits and the brass measure.
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])

export class Sheets {
  constructor(el, options, act) { this.el = el; this.o = options; this.act = act; this.page = ''; this.was = null }
  get open() { return !!this.page }

  show(page, extra) {
    if (!this.page) this.was = document.activeElement
    this.page = page
    this.el.innerHTML = `<div>${this[page](extra)}</div>`
    this.el.hidden = false
    this.wire()
    this.el.querySelector('[data-first], button, input')?.focus({ preventScroll: true })
  }
  hide() { this.page = ''; this.el.hidden = true; this.el.innerHTML = ''; this.was?.isConnected && this.was.focus?.({ preventScroll: true }) }
  back() { if (this.page === 'menu' || this.page === 'lost' || this.page === 'welcome') { this.hide(); this.act.resume() } else this.show('menu') }

  menu() {
    return `<h2>Paused</h2><div class="btns"><button class="btn main" data-do="resume" data-first>Back to the ice</button></div>
    <div class="btns"><button class="btn" data-go="settings">Settings</button><button class="btn" data-go="controls">Controls</button><button class="btn" data-go="save">Move or reset save</button><button class="btn" data-go="about">Credits</button>${this.act.trial() ? `<button class="btn" data-do="leave">Leave this ${this.act.trial()}</button>` : ''}</div>
    <div class="btns"><a class="btn" href="https://buymeacoffee.com/nearbycoder" target="_blank" rel="noopener">Buy me a coffee</a><a class="btn" href="../">About the game</a></div>`
  }
  lost() { return `<h2>Gamepad gone</h2><p>The gamepad was unplugged or went to sleep. The stone will wait.</p><div class="btns"><button class="btn main" data-do="resume" data-first>Carry on</button></div>` }
  welcome(x) { return `<h2>Welcome back</h2><p>${esc(x.text)}</p><div class="btns"><button class="btn main" data-do="resume" data-first>To the ice</button></div>` }

  settings() {
    const o = this.o, range = (k, l) => `<label class="set"><span>${l}</span><input type="range" min="0" max="1" step=".05" value="${o[k]}" data-set="${k}"></label>`
    const check = (k, l, s = '') => `<label class="set"><span>${l}${s && `<small>${s}</small>`}</span><input type="checkbox" ${o[k] ? 'checked' : ''} data-set="${k}"></label>`
    const pick = (k, l, list, s = '') => `<label class="set"><span>${l}${s && `<small>${s}</small>`}</span><select data-set="${k}">${list.map(([v, t]) => `<option value="${v}" ${o[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`
    return `<h2>Settings</h2><h3>Sound</h3>${range('music', 'Music')}${range('fx', 'Effects')}${range('voice', 'Voices')}${check('mute', 'Mute everything')}${check('chatter', 'Commentary', 'Off leaves only the story.')}${check('captions', 'Captions')}
    <h3>Hands</h3>${check('easy', 'Comfort sweeping', 'Point where to sweep. Una makes the strokes and minds her breath. Pays the same.')}${check('steady', 'Steady hand', 'A quick tap always gives a clean release.')}${check('toggle', 'Press once to scrub, again to stop', 'Instead of holding.')}${check('slow', 'Slower ice', 'Everything runs at four fifths pace.')}${check('rumble', 'Vibration')}
    <h3>Picture</h3>${pick('quality', 'Quality', [['auto', 'Automatic'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], this.act.tier())}${pick('motion', 'Camera movement', [['full', 'Full'], ['less', 'Reduced']], 'Reduced turns off shake, blur and stretch.')}${check('flash', 'Flashes and glitter')}${check('contrast', 'Plain, high-contrast panels')}
    <div class="btns"><button class="btn main" data-do="up">Done</button></div>`
  }

  controls() {
    const t = { Mouse: [['Hold, let go', 'Throw. Drag sideways to aim.'], ['Move', 'Sweep where the broom goes.'], ['Hold still', 'Scrub on the spot.'], ['Right click', 'Hurry hard!']], Touch: [['Press, let go', 'Throw. Slide sideways to aim.'], ['Rub', 'Sweep under your finger.'], ['Hold still', 'Scrub on the spot.'], ['Second finger', 'Hurry hard! Or use the big button.']],
      Keyboard: [['A D, ← →', 'Aim, and move the broom'], ['Space', 'Hold to wind up, hold to scrub'], ['F, Shift', 'Hurry hard!'], ['R', 'Change the turn'], ['B', 'The village'], ['1 2 3 0', 'Buy a suggestion, or all of them'], ['V', 'Let the village sweep'], ['Q E', 'Change page'], ['Esc', 'Pause'], ['M', 'Mute']], Gamepad: [['Left stick', 'Aim, and move the broom'], ['Ⓐ or RT', 'Hold to wind up, hold to scrub'], ['Ⓧ or RB', 'Hurry hard!'], ['Ⓑ', 'Change the turn'], ['Ⓨ', 'The village'], ['LB', 'Let the village sweep'], ['LB RB', 'Change page'], ['Start', 'Pause']] }
    return `<h2>Controls</h2>${Object.entries(t).map(([k, l]) => `<h3>${k}</h3><dl class="keys">${l.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`).join('')}<div class="btns"><button class="btn main" data-do="up">Done</button></div>`
  }

  save() {
    return `<h2>Your save</h2><p>The game saves itself in this browser after every throw. Copy the text to move it somewhere else.</p>
    <textarea id="saveText" spellcheck="false" aria-label="Save text">${this.act.text()}</textarea><p class="note" role="status"></p>
    <div class="btns"><button class="btn" data-do="copy">Copy</button><button class="btn" data-do="file">Save to a file</button><button class="btn" data-do="paste">Load the text above</button></div>
    <h3>Start again</h3><p>This cannot be undone.</p><div class="btns"><button class="btn" data-do="wipe">Melt everything</button><button class="btn main" data-do="up">Done</button></div>`
  }

  about() { return `<h2>Credits</h2>${roll}<div class="btns"><a class="btn" href="https://github.com/nearbycoder/hurry-hard" target="_blank" rel="noopener">Source code</a><button class="btn main" data-do="up">Done</button></div>` }

  note(t) { const n = this.el.querySelector('.note'); if (n) n.textContent = t }
  wire() {
    this.el.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { this.act.sound('page'); this.show(b.dataset.go) } })
    this.el.querySelectorAll('[data-set]').forEach(i => { i.oninput = () => { this.o[i.dataset.set] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value; this.act.changed(i.dataset.set) } })
    this.el.querySelectorAll('[data-do]').forEach(b => { b.onclick = () => this.do(b.dataset.do, b) })
    this.el.onclick = e => { if (e.target === this.el) this.back() }
  }
  do(what, b) {
    const text = this.el.querySelector('#saveText')
    if (what === 'resume') { this.hide(); this.act.resume() }
    if (what === 'up') { this.act.sound('page'); this.show('menu') }
    if (what === 'leave') { this.hide(); this.act.leave() }
    if (what === 'copy') { text.select(); (navigator.clipboard?.writeText(text.value) ?? Promise.reject()).then(() => this.note('Copied.'), () => this.note(document.execCommand('copy') ? 'Copied.' : 'Select the text and copy it by hand.')) }
    if (what === 'file') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text.value], { type: 'text/plain' })); a.download = 'hurry-hard-save.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); this.note('Saved to your downloads.') }
    if (what === 'paste') { const bad = this.act.load(text.value); this.note(bad ? why[bad] : 'Loaded. Welcome back.') }
    if (what === 'wipe') { if (b.dataset.sure) { this.hide(); this.act.wipe() } else { b.dataset.sure = 1; b.textContent = 'Really melt it?' } }
  }
}

export const roll = `<h3>Hurry Hard</h3><p>Made by nearbycoder, for the Idle Hands series.</p>
<h3>On the ice</h3><p>Una Brack</p><p>Gran Effie, Pip, Dot, the Vicar, Bailiff the goat, Big Anders, the Postmistress, Olaf and his squeezebox</p>
<h3>At the microphone</h3><p>Morven, of Nether Skerry</p><p>Tam, of Over Skerry</p>
<h3>Rules and physics</h3><p>Written in Blood, compiled to WebAssembly</p>
<h3>Written, coded, modelled and animated</h3><p>with Claude, by Anthropic</p>
<h3>Concept art and icons</h3><p>generated with OpenAI image tools through Codex</p>
<h3>Music, effects and voices</h3><p>generated with OpenAI Sound through Codex. Every voice is synthetic. Nobody real is imitated.</p>
<h3>Lettering</h3><p>Londrina Solid by Marcelo Magalhães and Atkinson Hyperlegible Next by the Braille Institute, both under the Open Font License</p>`

/** The brass measure, drawn once and turned by whatever is in your hand. */
export function dial(svg) {
  let s = '<circle r="96" fill="#5b3a10"/><circle r="92" fill="#e0a93c"/><circle r="80" fill="#c98d24"/><circle r="78" fill="#f7ebcf"/>'
  for (let i = 0; i < 60; i++) s += `<path d="M0-76V${i % 5 ? -70 : -64}" stroke="#40280a" stroke-width="${i % 5 ? 1.2 : 2.6}" transform="rotate(${i * 6})"/>`
  s += '<text y="34" text-anchor="middle" font-family="Sign" font-size="15" fill="#40280a">SKERRY 1926</text><g class="arm"><path d="M-5 22L0-66 5 22z" fill="#b3261c" stroke="#40280a"/><circle r="11" fill="#e0a93c" stroke="#40280a" stroke-width="2"/></g><g class="crank"><circle r="86" fill="none" stroke="#fff5" stroke-width="3" stroke-dasharray="4 14"/><circle cy="-86" r="13" fill="#f3c25c" stroke="#5b3a10" stroke-width="3"/></g>'
  svg.innerHTML = s
  return { arm: svg.querySelector('.arm'), crank: svg.querySelector('.crank') }
}
