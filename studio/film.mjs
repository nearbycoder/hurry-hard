// Films the real game one frame at a time. The page's own clock is stopped and
// every frame is stepped by hand, so the picture never drops one however long it
// takes to draw. Moves are real pointer and key events.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { serve } from '../tools/serve.mjs'

export async function open({ width = 1280, height = 720, fps = 30, scale = 1, touch = false, query = '?test' } = {}) {
  const { server, addr } = await serve()
  const browser = await chromium.launch({ args: ['--use-angle=' + (process.env.ANGLE ?? 'metal'), '--enable-unsafe-swiftshader', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: touch })
  const page = await ctx.newPage()
  page.on('pageerror', e => console.log('ERR', e.message)); if (process.env.TALK) page.on('console', m => console.log(m.text()))
  // The same dice every time, so a retake is a retake.
  await page.addInitScript(() => { let s = 1926; Math.random = () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296) })
  await page.goto(addr + 'play/' + query)
  await page.waitForFunction(() => window.hh)
  await page.waitForTimeout(900)
  await page.evaluate(() => {
    hh.ui.film = true
    const play = hh.audio.constructor.prototype, seen = window.heard = []
    window.filmTime = 0
    // Keep a list of every sound asked for, to lay the real effects under the picture.
    for (const k of ['hit', 'tone', 'voice', 'play']) { const was = play[k]; play[k] = function (...a) { seen.push([filmTime, k, ...a]); return was.apply(this, a) } }
    window.stepFilm = dt => { hh.tick(dt); filmTime += dt; for (const a of document.getAnimations()) { if (a.playState === 'finished') continue; a.pause(); const e = a.effect?.getComputedTiming(); const t = (a.currentTime ?? 0) + dt * 1000; if (e && Number.isFinite(e.endTime) && t >= e.endTime) a.finish(); else a.currentTime = t } }
  })
  const sub = Math.max(1, Math.round(60 / fps)), cdp = await ctx.newCDPSession(page)
  let pipe = null
  const film = {
    page, fps, heard: () => page.evaluate(() => window.heard),
    roll(path, { crf = 16 } = {}) { pipe = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', String(crf), '-preset', 'veryfast', path], { stdio: ['pipe', 'inherit', 'inherit'] }) },
    async cut() { if (!pipe) return; const p = pipe; pipe = null; p.stdin.end(); await new Promise(r => p.on('close', r)) },
    async frame(keep = true) {
      await page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) stepFilm(dt) }, [sub, 1 / fps / sub])
      if (!keep || !pipe) return
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true })
      if (!pipe.stdin.write(Buffer.from(data, 'base64'))) await new Promise(r => pipe.stdin.once('drain', r))
    },
    async close() { await film.cut(); await browser.close(); server.close() },
  }
  return film
}
