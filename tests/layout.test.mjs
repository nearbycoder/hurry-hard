// The screen at every size of window, with the longest things it ever has to
// say. At the top the bar, the purse, the favour and the buttons keep apart; at
// the bottom, while the stone slides, the hint, the captions and HURRY HARD! do.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { serve } from '../tools/serve.mjs'

const pw = await import('playwright').catch(() => null)
const angle = process.env.ANGLE ?? (process.platform === 'darwin' ? 'metal' : '')
const browser = pw && await pw.chromium.launch({ args: ['--mute-audio', '--ignore-gpu-blocklist', ...(angle ? [`--use-angle=${angle}`] : [])] }).catch(() => null)
const sizes = [[1920, 1080], [1440, 900], [1366, 768], [1341, 768], [1340, 768], [1280, 720], [1180, 820], [1101, 700], [1100, 700], [1024, 768], [960, 540], [900, 600], [800, 450], [768, 1024], [701, 900], [700, 900], [844, 390], [667, 375], [390, 844], [360, 740]]
// Text comes out a little wider on some machines than on others, so the whole
// thing is measured twice: as it is, and with every line of text stretched.
const GAP = 8, STRETCH = '#hud, #hud * { letter-spacing: .022em !important }'

test('nothing on the screen touches anything else', { skip: !browser && 'needs npm i and npx playwright install chromium' }, async () => {
  const { server, addr } = await serve(), p = await browser.newPage(), bad = []
  try {
    await p.addInitScript(() => { try { localStorage.setItem('hurry-hard:settings', '{"quality":"low"}') } catch {} })
    await p.goto(addr + 'play/?test'); await p.waitForFunction('window.hh')
    await p.evaluate(t => { hh.saves.read(t); hh.sim.shop(); hh.sim.ready(); hh.stage.newWinter(); document.getElementById('title').hidden = true }, readFileSync(new URL('../studio/saves/carnage-crane.txt', import.meta.url), 'utf8'))
    await p.waitForTimeout(600)
    for (const wide of [false, true]) for (const [width, height] of sizes) {
      if (wide && !await p.evaluate(() => document.getElementById('wide'))) await p.evaluate(css => { const e = document.createElement('style'); e.id = 'wide'; e.textContent = css; document.head.append(e) }, STRETCH)
      await p.setViewportSize({ width, height })
      for (const said of ['You sweep', 'Village sweeps', 'Village plays']) for (const sliding of [false, true]) {
        const r = await p.evaluate(([said, sliding]) => {
          // The page keeps writing the real numbers in; these go in and are measured in one go.
          const $ = s => document.querySelector(s), put = (s, t) => { const e = $(s); e.textContent = t; e._t = undefined }
          for (const b of ['#bAuto', '#bShop', '#bMenu', '.road .best', '.road .best span']) $(b).hidden = false
          put('#bAuto span', said); put('#ready', '28'); put('#herring', '888.88M'); put('#live', sliding ? '+888.88M' : ''); put('.road .edge span', '10,998 m'); put('#metres b', '10,998'); $('.road .best').style.left = '2%'
          $('#task').hidden = !sliding; put('#task b', 'Letters by Lamplight'); put('#task span', 'Now stop: 1,234 m to the box')
          document.body.classList.toggle('sliding', sliding)
          const box = s => { const all = [$(s), ...$(s).querySelectorAll('*')].map(e => e.getBoundingClientRect()).filter(q => q.width > 1 && q.height > 1); return all.map(q => [q.left, q.top, q.right, q.bottom]) }
          const at = { bar: box('#road'), buttons: box('.tools'), purse: box('#purse'), ...(sliding ? { metres: box('#metres'), favour: box('#task') } : {}) }
          return { at, words: ['#bAuto', '#bShop', '#bMenu'].filter(b => $(b + ' span').getBoundingClientRect().width > 1), wide: innerWidth, names: ['#bAuto', '#bShop', '#bMenu'].map(b => [$(b + ' span').textContent, $(b).title]) }
        }, [said, sliding])
        const names = Object.keys(r.at)
        for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
          // Piece by piece: a label may hang below the bar beside the big number.
          for (const a of r.at[names[i]]) for (const b of r.at[names[j]]) { const x = Math.max(a[0], b[0]) - Math.min(a[2], b[2]), y = Math.max(a[1], b[1]) - Math.min(a[3], b[3])
          if (x < GAP && y < 2) bad.push(`${width}x${height}${wide ? ' stretched' : ''} "${said}"${sliding ? ' sliding' : ''}: ${names[i]} and ${names[j]} ${Math.round(x)} px apart, ${Math.round(y)} down`) }
        }
        for (const [n, b] of Object.entries(r.at)) if (b.some(q => q[0] < 0 || q[2] > r.wide)) bad.push(`${width}x${height}: ${n} off the screen`)
        if (process.env.SHOW && said === 'Village sweeps') console.log(`${width}x${height}`, said, 'words on', r.words.join(' ') || 'none', Object.entries(r.at).map(([n, b]) => `${n} ${Math.round(Math.min(...b.map(q => q[0])))}-${Math.round(Math.max(...b.map(q => q[2])))}`).join('  '))
        for (const [name, title] of r.names) if (!name || !title) bad.push(`a button is missing its name or its tooltip: "${name}" "${title}"`)
      }
      // Every long hint in the words for each way of playing, with and without the longest caption.
      for (const line of await p.evaluate(async gap => {
        const { prompt } = await import(new URL('js/input.js', location.href)), $ = s => document.querySelector(s), out = [], big = s => s[0].toUpperCase() + s.slice(1)
        document.body.classList.add('sliding'); $('#bShout').hidden = false; $('#bShout').style.cssText = 'animation: none; transform: rotate(-6deg) scale(1.05)' // as large as it pulses
        for (const [mode, w] of Object.entries(prompt)) for (const said of [mode === 'touch' ? 'Tap HURRY HARD! and the stone all but flies' : `${big(w.shout)} to shout “Hurry hard!” and the stone all but flies`, `${w.sweep}, in front of the stone`, `Sweep to carry it further. ${w.lift} to let it stop.`, 'Tired hands? Comfort sweeping is in the menu, and pays the same.']) for (const caption of ['', 'Everybody sweeps their own way in the end. Pick one. You can always change your mind.']) {
          $('#hint').textContent = said; $('#caps').innerHTML = '<b class="G">Gran</b>'; $('#caps').append(caption); $('#caps').classList.toggle('on', !!caption)
          const at = Object.entries({ hint: $('#hint'), button: $('#bShout'), ...(caption ? { caption: $('#caps') } : {}) }).map(([n, e]) => [n, e.getBoundingClientRect()])
          for (const [n, q] of at) if (q.width < 1 || q.left < 0 || q.right > innerWidth) out.push(`${mode} "${said}": ${n} off the screen or not there`)
          for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) { const [m, a] = at[i], [n, b] = at[j], x = Math.max(a.left, b.left) - Math.min(a.right, b.right), y = Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom); if (x < gap && y < 2) out.push(`${mode} "${said}": ${m} and ${n} ${Math.round(x)} px apart, ${Math.round(y)} down`) }
        }
        $('#hint').textContent = ''; $('#caps').classList.remove('on'); $('#bShout').hidden = true; $('#bShout').style.cssText = ''
        return out
      }, GAP)) bad.push(`${width}x${height}${wide ? ' stretched' : ''} ${line}`)
    }
  } finally { await browser.close(); server.close() }
  assert.deepEqual([...new Set(bad)], [])
})
