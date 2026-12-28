// The top of the screen, at every size of window, with the longest things it
// ever has to say: the bar, the purse, the favour and the buttons keep apart.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { serve } from '../tools/serve.mjs'

const pw = await import('playwright').catch(() => null)
const angle = process.env.ANGLE ?? (process.platform === 'darwin' ? 'metal' : '')
const browser = pw && await pw.chromium.launch({ args: ['--mute-audio', '--ignore-gpu-blocklist', ...(angle ? [`--use-angle=${angle}`] : [])] }).catch(() => null)
const sizes = [[1920, 1080], [1440, 900], [1366, 768], [1341, 768], [1340, 768], [1280, 720], [1180, 820], [1101, 700], [1100, 700], [1024, 768], [960, 540], [900, 600], [800, 450], [768, 1024], [701, 900], [700, 900], [844, 390], [667, 375], [390, 844], [360, 740]]
const GAP = 4

test('nothing at the top of the screen touches anything else', { skip: !browser && 'needs npm i and npx playwright install chromium' }, async () => {
  const { server, addr } = await serve(), p = await browser.newPage(), bad = []
  try {
    await p.addInitScript(() => { try { localStorage.setItem('hurry-hard:settings', '{"quality":"low"}') } catch {} })
    await p.goto(addr + 'play/?test'); await p.waitForFunction('window.hh')
    await p.evaluate(t => { hh.saves.read(t); hh.sim.shop(); hh.sim.ready(); hh.stage.newWinter(); document.getElementById('title').hidden = true }, readFileSync(new URL('../studio/saves/carnage-crane.txt', import.meta.url), 'utf8'))
    await p.waitForTimeout(600)
    for (const [width, height] of sizes) {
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
          if (x < GAP && y < 0) bad.push(`${width}x${height} "${said}"${sliding ? ' sliding' : ''}: ${names[i]} and ${names[j]} ${Math.round(x)} px apart`) }
        }
        for (const [n, b] of Object.entries(r.at)) if (b.some(q => q[0] < 0 || q[2] > r.wide)) bad.push(`${width}x${height}: ${n} off the screen`)
        if (process.env.SHOW && said === 'Village sweeps') console.log(`${width}x${height}`, said, 'words on', r.words.join(' ') || 'none', Object.entries(r.at).map(([n, b]) => `${n} ${Math.round(Math.min(...b.map(q => q[0])))}-${Math.round(Math.max(...b.map(q => q[2])))}`).join('  '))
        for (const [name, title] of r.names) if (!name || !title) bad.push(`a button is missing its name or its tooltip: "${name}" "${title}"`)
      }
    }
  } finally { await browser.close(); server.close() }
  assert.deepEqual([...new Set(bad)], [])
})
