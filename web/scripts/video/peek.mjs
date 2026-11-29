#!/usr/bin/env node
// A look at a shot before filming it: a few stills at chosen moments, on the same virtual clock as the film.
//
//   node scripts/video/peek.mjs "/video.html?scene=launch&t=100,200" --dur 4 --at 0,2,4 --out /tmp/peek [--landscape]
//        [--base http://127.0.0.1:5173] [--speed 1] [--wait 6000] [--epoch 2026-03-20T21:00:00Z]
// Writes <out>/peek-<at>.png for each moment (seconds into the shot) and prints the page's errors.

import fs from 'node:fs'
import path from 'node:path'
import { installClock } from './clock.mjs'
import { launchBrowser } from './capture.mjs'

const argv = process.argv.slice(2)
const opt = (n, d) => {
  const i = argv.indexOf(`--${n}`)
  return i >= 0 ? argv[i + 1] : d
}
const target = argv.find((a) => a.startsWith('/') || a.startsWith('http'))
if (!target) {
  console.error('Usage : node scripts/video/peek.mjs "/video.html?scene=…" --dur 4 --at 0,2,4 --out dossier')
  process.exit(2)
}
const landscape = argv.includes('--landscape')
const dur = Number(opt('dur', 4))
const speed = Number(opt('speed', 1))
const fps = 30
const ats = opt('at', '0').split(',').map(Number).sort((a, b) => a - b)
const out = opt('out', '.')
fs.mkdirSync(out, { recursive: true })

const browser = await launchBrowser()
const page = await browser.newPage({ viewport: landscape ? { width: 640, height: 360 } : { width: 360, height: 640 }, deviceScaleFactor: 2, hasTouch: true })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const epoch = opt('epoch') ? Date.parse(opt('epoch')) : undefined
await page.addInitScript(installClock, { epoch })
await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 1.5 }))
const url = new URL(target, opt('base', 'http://127.0.0.1:5173'))
url.searchParams.set('__dur', String(dur * speed))
if (landscape) url.searchParams.set('__landscape', '1')
await page.goto(url.href, { waitUntil: 'load' })
await page.waitForTimeout(Number(opt('wait', 6000)))
await page.evaluate(() => window.__vclock.freeze())
const dt = (1000 / fps) * speed
for (let i = 0; i < Number(opt('warmup', 0.5)) * fps; i++) await page.evaluate((ms) => window.__vclock.step(ms), dt)
await page.evaluate(() => window.__vclock.mark())
let s = 0
for (const at of ats) {
  while (s < at - 1e-6) {
    await page.evaluate((ms) => window.__vclock.step(ms), dt)
    s += 1 / fps
  }
  await page.evaluate(() => window.__vclock.step(0))
  const file = path.join(out, `peek-${at}.png`)
  await page.screenshot({ path: file })
  console.log(file)
}
if (errors.length) console.log('erreurs :', [...new Set(errors)].slice(0, 5).join('\n'))
await browser.close()
