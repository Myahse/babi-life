// Filming one shot: a page of the game (or of the videos' lab, video.html) opened in headless Chromium, its clock
// made virtual (clock.mjs), then stepped one image at a time; each image screenshotted (JPEG) and piped into
// ffmpeg, which scales it to the format and encodes the shot's segment (H.264, the film's frame rate).

import { spawn } from 'node:child_process'
import { installClock } from './clock.mjs'

export const FFMPEG = process.env.FFMPEG ?? '/usr/bin/ffmpeg'

/** Playwright: the project's if installed, else the machine's global one (PLAYWRIGHT=path/to/index.mjs). */
export async function chromium() {
  const tries = [process.env.PLAYWRIGHT, 'playwright', 'playwright-core', '/opt/node22/lib/node_modules/playwright/index.mjs'].filter(Boolean)
  for (const t of tries) {
    try {
      return (await import(t)).chromium
    } catch {}
  }
  throw new Error('Playwright introuvable : npm i -D playwright, ou PLAYWRIGHT=/chemin/vers/playwright/index.mjs')
}

export async function launchBrowser() {
  const c = await chromium()
  // Software WebGL (SwiftShader): slow, but the same picture on any machine.
  return c.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] })
}

/** What every shot's page gets on top: the caption, the film's badge, the push-in. Runs in the page. */
function overlay({ caption, badge, landscape, mark }) {
  const old = document.getElementById('__video-overlay')
  if (old) old.remove()
  const root = document.createElement('div')
  root.id = '__video-overlay'
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;font-family:"Baloo 2","Nunito",system-ui,sans-serif'
  if (badge) {
    const b = document.createElement('div')
    b.style.cssText = `position:absolute;${landscape ? 'top:5%;left:3.5%' : 'top:8.5%;left:6%'};display:flex;align-items:center;gap:7px;padding:4px 12px 4px 5px;border-radius:999px;background:rgba(15,18,48,.78);color:#fff;font-weight:800;font-size:${landscape ? 15 : 14}px;letter-spacing:.04em;box-shadow:0 2px 10px rgba(0,0,0,.35)`
    b.innerHTML = `${mark ? `<img src="${mark}" style="width:24px;height:24px;border-radius:7px">` : ''}<span>${badge}</span>`
    root.appendChild(b)
  }
  if (caption) {
    const c = document.createElement('div')
    c.id = '__video-caption'
    // Inside the platforms' safe zone: clear of the bottom bar, the right-hand buttons, the top.
    c.style.cssText = landscape
      ? 'position:absolute;left:12%;right:12%;bottom:9%;text-align:center'
      : 'position:absolute;left:7%;right:15%;bottom:23%;text-align:center'
    // *word* in the caption: in orange.
    const html = caption
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/\*([^*]+)\*/g, '<span style="color:#ffb347">$1</span>')
    c.innerHTML = `<span style="display:inline;padding:.12em .45em;line-height:1.48;border-radius:12px;background:rgba(15,18,48,.82);color:#fff;font-weight:800;font-size:${landscape ? 25 : 23}px;-webkit-box-decoration-break:clone;box-decoration-break:clone;text-shadow:0 1px 2px rgba(0,0,0,.4)">${html}</span>`
    root.appendChild(c)
  }
  document.body.appendChild(root)
}

/**
 * Films one shot into `out` (an .mp4 segment). shot: the film script's entry (README.md); fmt: { w, h, viewport,
 * dsf, gl, landscape }; ctx: { base, fps, badge, mark, session, log }. Returns the number of images.
 */
export async function captureShot(browser, shot, fmt, out, ctx) {
  const fps = ctx.fps
  const frames = Math.max(1, Math.round(shot.duration * fps))
  const speed = shot.speed ?? 1
  const dt = (1000 / fps) * speed
  const page = await browser.newPage({ viewport: { width: fmt.viewport[0], height: fmt.viewport[1] }, deviceScaleFactor: fmt.dsf, hasTouch: true, isMobile: !fmt.landscape })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const epoch = shot.epoch ? Date.parse(shot.epoch) : undefined
  await page.addInitScript(installClock, { epoch })
  // The 3D drawn at `gl` pixels per CSS pixel (React Three Fiber reads devicePixelRatio), the text at the full dsf.
  await page.addInitScript((gl) => Object.defineProperty(window, 'devicePixelRatio', { get: () => gl }), shot.gl ?? fmt.gl)
  if (ctx.session) await page.addInitScript(ctx.session.init, ctx.session.data)
  const url = new URL(shot.url, ctx.base)
  url.searchParams.set('__dur', String(shot.duration * speed))
  if (fmt.landscape) url.searchParams.set('__landscape', '1')
  await page.goto(url.href, { waitUntil: 'load', timeout: 120_000 })
  // Loading (code, the scene's blocks) on the real clock, then frozen.
  await page.waitForTimeout(shot.wait ?? 6000)
  for (const a of shot.before ?? []) await act(page, a)
  await page.evaluate(overlay, { caption: shot.caption === false ? '' : (shot.caption ?? shot.voice ?? ''), badge: shot.badge === false ? '' : ctx.badge, landscape: !!fmt.landscape, mark: ctx.mark })
  await page.evaluate(() => window.__vclock.freeze())
  // The warm-up: the scene's cameras and lerps settle before the first image.
  const warm = Math.round(((shot.warmup ?? 0.5) * 1000) / (1000 / fps))
  for (let i = 0; i < warm; i++) await page.evaluate((ms) => window.__vclock.step(ms), dt)
  await page.evaluate(() => window.__vclock.mark())

  const fade = []
  if (shot.fadeIn) fade.push(`fade=t=in:st=0:d=${shot.fadeIn}`)
  if (shot.fadeOut) fade.push(`fade=t=out:st=${Math.max(0, frames / fps - shot.fadeOut)}:d=${shot.fadeOut}`)
  const vf = [`scale=${fmt.w}:${fmt.h}:flags=lanczos`, 'setsar=1', ...fade, 'format=yuv420p'].join(',')
  const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-vf', vf, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', String(fps), '-frames:v', String(frames), out], { stdio: ['pipe', 'inherit', 'inherit'] })
  const done = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg ${c} (${out})`)))))
  const actions = [...(shot.actions ?? [])].sort((a, b) => a.at - b.at)
  const [z0, z1] = shot.push ?? [1, 1]
  const t0 = Date.now()
  for (let i = 0; i < frames; i++) {
    const s = i / fps
    while (actions.length && actions[0].at <= s) await act(page, actions.shift())
    const z = z0 + (z1 - z0) * (i / Math.max(1, frames - 1))
    await page.evaluate(
      ([ms, z, s, cap]) => {
        const r = document.getElementById('root') ?? document.body
        if (z !== 1) (r.style.transformOrigin = '50% 45%'), (r.style.transform = `scale(${z})`)
        const c = document.getElementById('__video-caption')
        if (c) c.style.opacity = String(Math.min(1, Math.max(0, (s - cap[0]) / 0.18)))
        window.__vclock.step(ms)
      },
      [i === 0 ? 0 : dt, z, s, [shot.captionAt ?? 0.1]],
    )
    const img = await page.screenshot({ type: 'jpeg', quality: 93 })
    if (!ff.stdin.write(img)) await new Promise((r) => ff.stdin.once('drain', r))
    if (i % 30 === 0) ctx.log?.(`${shot.id} ${fmt.name} : image ${i}/${frames} (${Math.round((Date.now() - t0) / 1000)} s)`)
  }
  ff.stdin.end()
  await done
  if (errors.length) ctx.log?.(`${shot.id}: erreurs de la page : ${errors.slice(0, 3).join(' | ')}`)
  await page.close()
  return frames
}

/** One action on the page: { click: 'texte' | 'css=…' }, { tap: [x, y] }, { eval: 'js' }, { wait: ms (real) }. */
async function act(page, a) {
  try {
    if (a.wait) await page.waitForTimeout(a.wait)
    if (a.tap) await page.mouse.click(a.tap[0], a.tap[1])
    if (a.click) await (a.click.startsWith('css=') ? page.locator(a.click.slice(4)) : page.getByText(a.click, { exact: false })).first().click({ timeout: 5000, force: true })
    if (a.eval) await page.evaluate(a.eval)
  } catch (e) {
    console.warn('action manquée', JSON.stringify(a), String(e).slice(0, 120))
  }
}
