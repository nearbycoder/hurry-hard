// axe on the landing page and on every panel of the game, at phone and laptop
// size, and what a first visit downloads.   node tests/access.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { serve } from '../tools/serve.mjs'
const { server, addr } = await serve(), axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8'), save = readFileSync('studio/saves/village-late.txt', 'utf8')
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] }); let bad = 0
const look = async (p, name) => { await p.evaluate(axe); const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })); for (const v of r.violations) { bad++; console.log(name, v.id, v.impact, v.nodes.length, v.nodes.slice(0, 2).map(n => n.html.slice(0, 130) + ' | ' + (n.any[0]?.message ?? '').slice(0, 140)).join('\n   ')) } if (!r.violations.length) console.log(name, 'clean')
  const small = await p.evaluate(() => [...document.querySelectorAll('button, a.btn, input, select, [role=button]')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => [e, (e.closest('label') ?? e).getBoundingClientRect()]).filter(([, r]) => r.width && (r.width < 43.5 || r.height < 43.5)).map(([e, r]) => `${e.id || e.className || e.textContent.slice(0, 20)} ${r.width.toFixed(0)}x${r.height.toFixed(0)}`)); if (small.length) console.log(name, 'under 44:', [...new Set(small)].join(', '))
  const tiny = await p.evaluate(() => { const out = new Set, w = document.createTreeWalker(document.body, 4); while (w.nextNode()) { const e = w.currentNode.parentElement; if (w.currentNode.data.trim() && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 12 && !/SCRIPT|STYLE/.test(e.tagName)) out.add(`${e.className || e.tagName} ${getComputedStyle(e).fontSize}`) } return [...out] }); if (tiny.length) console.log(name, 'text under 12:', tiny.join(', ')) }
for (const [w, h, touch] of [[1366, 768, false], [390, 844, true], [844, 390, true]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), size = `${w}x${h}`
  const s = await c.newPage(); let got = 0; s.on('response', async r => { try { got += +(r.headers()['content-length'] ?? 0) } catch {} }); await s.goto(addr); await s.waitForTimeout(1500); console.log(size, 'site first load', (got / 1e6).toFixed(2), 'MB'); await look(s, `${size} site`); await s.close()
  const p = await c.newPage(), seen = []; p.on('response', r => seen.push([+(r.headers()['content-length'] ?? 0), r.url().split('/').pop()])); await p.goto(addr + 'play/?test'); await p.waitForFunction('window.hh'); await p.waitForTimeout(1500); console.log(size, 'game first load', (seen.reduce((n, x) => n + x[0], 0) / 1e6).toFixed(2), 'MB'); await look(p, `${size} title`)
  await p.evaluate(t => { hh.saves.read(t); hh.sim.shop(); hh.sim.ready(); hh.stage.newWinter(); document.getElementById('title').hidden = true }, save); await p.waitForTimeout(500); await look(p, `${size} ready`)
  await p.evaluate(() => hh.act.shop()); await p.waitForTimeout(500)
  for (const t of await p.evaluate(() => [...document.querySelectorAll('.tabs [data-tab]')].map(e => e.dataset.tab))) { await p.evaluate(t => hh.shop.show(t), t); await p.waitForTimeout(120); await look(p, `${size} shop ${t}`) }
  await p.evaluate(() => { hh.act.back(true); hh.act.menu() }); await p.waitForTimeout(400); await look(p, `${size} menu`)
  for (const t of await p.evaluate(() => [...document.querySelectorAll('#sheet [data-go], #sheet [data-show]')].map(e => e.dataset.go ?? e.dataset.show))) { await p.evaluate(t => { hh.act.menu(); document.querySelector(`#sheet [data-go="${t}"], #sheet [data-show="${t}"]`)?.click() }, t); await p.waitForTimeout(250); await look(p, `${size} sheet ${t}`) }
  await c.close()
}
console.log('violations', bad); await b.close(); server.close(); process.exit(bad ? 1 : 0)
