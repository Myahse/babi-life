#!/usr/bin/env node
// Makes a promo film from its script (films/<name>.json): the voice-over, each shot filmed frame by frame from the
// game (capture.mjs), the segments put end to end, the sound mixed (audio.mjs), the MP4s and a contact sheet.
// How to write a script and every option: README.md next to this file.
//
//   node scripts/video/make.mjs scripts/video/films/espace.json --out /tmp/claude-0/land/videos
//        [--formats vertical,landscape] [--only id1,id2] [--jobs 2] [--no-voice] [--adopt] [--base http://127.0.0.1:5173]
//   node scripts/video/make.mjs --voices          the account's French voices

import { spawn, spawnSync, execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { captureShot, launchBrowser, FFMPEG } from './capture.mjs'
import { say, duration, listVoices } from './voice.mjs'
import { makeBed, mix } from './audio.mjs'

// Node's fetch reaches the internet through the machine's HTTPS proxy only with this flag: run again with it.
if (process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) {
  const r = spawnSync(process.execPath, ['--no-warnings', ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } })
  process.exit(r.status ?? 1)
}

const HERE = path.dirname(fileURLToPath(import.meta.url))
const WEB = path.resolve(HERE, '../..')

const FORMATS = {
  // TikTok, Reels, Shorts: a phone's screen (360 × 640 CSS pixels) at 3×; the 3D at 1.5× (then scaled up).
  vertical: { name: 'vertical', w: 1080, h: 1920, viewport: [360, 640], dsf: 3, gl: 1.5, suffix: '1080x1920' },
  // YouTube, the site: a landscape screen 960 × 540 at 2× (room for the game's cards over the 3D); the 3D at 1×.
  landscape: { name: 'landscape', w: 1920, h: 1080, viewport: [960, 540], dsf: 2, gl: 1, landscape: true, suffix: '1920x1080' },
}

const argv = process.argv.slice(2)
const flag = (n) => argv.includes(`--${n}`)
const opt = (n, d) => {
  const i = argv.indexOf(`--${n}`)
  return i >= 0 ? argv[i + 1] : d
}
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)

if (flag('voices')) {
  for (const v of await listVoices()) if (v.labels.language === 'fr' || /fr/i.test(v.labels.accent ?? '')) console.log(v.id, v.name, JSON.stringify(v.labels))
  process.exit(0)
}

const scriptFile = argv.find((a) => a.endsWith('.json'))
if (!scriptFile) {
  console.error('Usage : node scripts/video/make.mjs scripts/video/films/<film>.json [--out dossier] [--formats vertical,landscape] [--only id,…] [--jobs 2] [--no-voice]')
  process.exit(2)
}
const film = JSON.parse(fs.readFileSync(scriptFile, 'utf8'))
const name = film.name ?? path.basename(scriptFile, '.json')
const outDir = path.resolve(opt('out', path.join(HERE, 'out')))
const work = path.join(outDir, '.work', name)
fs.mkdirSync(work, { recursive: true })
const fps = film.fps ?? 30
const formats = opt('formats', (film.formats ?? ['vertical']).join(',')).split(',').map((f) => FORMATS[f] ?? (console.error('format inconnu', f), process.exit(2)))
const only = opt('only', '')?.split(',').filter(Boolean)
const jobs = Number(opt('jobs', 2))
const withVoice = !flag('no-voice') && film.voice !== false

/* ---------- 1. The voice, and each shot's length ---------- */

const shots = film.shots.map((s, i) => ({ ...s, id: s.id ?? `plan${i + 1}` }))
// *word* in a line: in orange in the caption, said plainly.
const plain = (x) => (x ?? '').replace(/\*/g, '')
const lines = shots.map((s) => plain(s.voice))
for (const [i, s] of shots.entries()) {
  s.voiceAt = s.voiceAt ?? 0.15
  if (withVoice && s.voice) {
    s.clip = await say(plain(s.voice), film.voice, path.join(outDir, '.cache', 'voix'), { prev: lines.slice(0, i).filter(Boolean).slice(-2).join(' '), next: lines.slice(i + 1).find(Boolean) })
    s.voiceLength = duration(s.clip)
  }
  // Long enough for its line, and a breath after it.
  s.duration = Math.max(s.duration ?? 0, s.voiceLength ? s.voiceAt + s.voiceLength + (s.tail ?? film.tail ?? 0.35) : 0, 0.5)
}
let t = 0
for (const s of shots) (s.start = t), (t += Math.round(s.duration * fps) / fps)
const total = t
fs.writeFileSync(path.join(work, 'plan.json'), JSON.stringify(shots.map(({ id, start, duration, voice, voiceLength }) => ({ id, start: +start.toFixed(3), duration: +duration.toFixed(3), voiceLength, voice })), null, 1))
log(`${name} : ${shots.length} plans, ${total.toFixed(1)} s`)

/* ---------- 2. The game's dev server (or --base) ---------- */

let base = opt('base', film.base)
let vite
if (!base && !flag('adopt')) {
  const port = 5790 + Math.floor(Math.random() * 150)
  vite = spawn('npx', ['vite', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: WEB, stdio: 'ignore', env: { ...process.env, ...(film.game?.api ? { VITE_API_URL: film.game.api } : {}) } })
  process.on('exit', () => vite.kill())
  base = `http://127.0.0.1:${port}`
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`${base}/video.html`)).ok) break
    } catch {}
    await new Promise((r) => setTimeout(r, 500))
  }
}

/* ---------- 3. A player, for the shots filmed in the game itself (film.game) ---------- */

const session = film.game && !flag('adopt') ? await gameSession(film.game) : null

async function gameSession(g) {
  const post = async (p, body, tok, headers = {}) => {
    const r = await fetch(g.api + p, { method: 'POST', headers: { 'content-type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}), ...headers }, body: JSON.stringify(body ?? {}) })
    const txt = await r.text()
    if (!r.ok) throw new Error(`${p} : ${r.status} ${txt.slice(0, 200)}`)
    return txt ? JSON.parse(txt) : {}
  }
  // The closed updates the film shows, opened on the local server (its ADMIN_KEY).
  for (const f of g.features ?? []) await post(`/admin/features/${f}`, { open: true }, null, { 'x-admin-key': g.adminKey ?? process.env.ADMIN_KEY ?? 'cle-test' })
  const s = await post('/auth/dev', { name: `video${Date.now() % 100000}` })
  const sim = await post('/sims', g.sim ?? { firstName: 'Awa', lastName: 'Koné', gender: 'femme', look: { skin: '#8d5524', hair: 'tresses', hairColor: '#1a1a1a', outfit: 'casual', outfitColor: '#ff7a00' }, traits: ['travailleur'], aspiration: 'boss', homeCity: 'abidjan', homeCommune: 'cocody' }, s.token)
  return {
    token: s.token,
    sim: sim.id,
    post: (p, body) => post(p.replace('{sim}', sim.id), body, s.token),
    data: { token: s.token, user: s.user, seen: g.features ?? [] },
    // Runs in the page: logged in, the tutorials done, the updates already announced.
    init: (d) => {
      localStorage.setItem('ivoire-life-session', JSON.stringify({ state: { token: d.token, user: d.user }, version: 0 }))
      for (const k of ['babi.tuto', 'babi.firstSteps', 'babi.tuto.adulte', 'babi.pushAsked']) localStorage.setItem(k, 'done')
      localStorage.setItem('babi.featuresSeen', JSON.stringify(d.seen))
    },
  }
}

/* ---------- 4. Filming: each shot in each format (a shot unchanged since last time is kept) ---------- */

const mark = (() => {
  const svg = path.join(WEB, 'public/pin-icon.svg')
  return fs.existsSync(svg) ? `data:image/svg+xml;base64,${fs.readFileSync(svg).toString('base64')}` : undefined
})()

const segment = (fmt, s, i) => path.join(work, fmt.name, `${String(i + 1).padStart(2, '0')}-${s.id}.mp4`)
// What a segment's images depend on: the shot as filmed (the caption drawn from its line, its length to the
// millisecond) and the filming code, not the voice saying it (the clip, its length, when it starts, the effects):
// a new voice whose lines still fit their shots films nothing again.
const engine = crypto.createHash('sha1').update(['capture.mjs', 'clock.mjs'].map((f) => fs.readFileSync(path.join(HERE, f), 'utf8')).join('\n')).digest('hex')
const filmed = ({ clip, voiceLength, voiceAt, start, sfx, tail, voice, ...shot }) => ({ ...shot, caption: shot.caption === false ? false : (shot.caption ?? voice ?? ''), duration: +shot.duration.toFixed(3) })
const frameCount = (file) => Number(execFileSync(FFMPEG.replace(/ffmpeg$/, 'ffprobe'), ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file]).toString().trim())
const todo = []
let adopted = 0
for (const fmt of formats) {
  fs.mkdirSync(path.join(work, fmt.name), { recursive: true })
  shots.forEach((s, i) => {
    const shot = { ...s, ...(fmt.landscape ? (s.landscape ?? {}) : {}) }
    const file = segment(fmt, s, i)
    const sum = crypto.createHash('sha1').update(JSON.stringify([filmed(shot), fps, fmt, film.badge, engine])).digest('hex')
    // --adopt: the segments already there taken as filmed from this script (when they have its number of images).
    if (flag('adopt')) return fs.existsSync(file) && frameCount(file) === Math.max(1, Math.round(shot.duration * fps)) && (fs.writeFileSync(`${file}.sum`, sum), adopted++)
    const fresh = fs.existsSync(file) && fs.existsSync(`${file}.sum`) && fs.readFileSync(`${file}.sum`, 'utf8') === sum
    if (only?.length ? only.includes(s.id) : !fresh || flag('all')) todo.push({ shot, fmt, file, sum })
  })
}
if (flag('adopt')) {
  log(`${adopted} plan(s) adopté(s) sur ${shots.length * formats.length}`)
  vite?.kill()
  process.exit(0)
}
log(`${todo.length} plan(s) à filmer`)
const browser = todo.length ? await launchBrowser() : null
let next = 0
await Promise.all(
  Array.from({ length: Math.min(jobs, todo.length) }, async () => {
    while (next < todo.length) {
      const job = todo[next++]
      if (session) for (const step of job.shot.setup ?? []) await session.post(step.post, step.body)
      const t0 = Date.now()
      await captureShot(browser, job.shot, job.fmt, job.file, { base, fps, badge: film.badge, mark, session, log })
      fs.writeFileSync(`${job.file}.sum`, job.sum)
      log(`✓ ${job.shot.id} (${job.fmt.name}) en ${Math.round((Date.now() - t0) / 1000)} s`)
    }
  }),
)
await browser?.close()

/* ---------- 5. The sound ---------- */

const sfx = shots.flatMap((s) => (s.sfx ?? []).map((x) => ({ ...x, at: s.start + (x.share != null ? x.share * s.duration : (x.at ?? 0)) })))
const bed = path.join(work, 'fond.wav')
makeBed(bed, total, { ...(film.music ?? {}), sfx })
const sound = path.join(work, 'son.m4a')
mix(sound, bed, shots.filter((s) => s.clip).map((s) => ({ file: s.clip, at: s.start + s.voiceAt })), total, film.music ?? {})

/* ---------- 6. The films ---------- */

fs.mkdirSync(outDir, { recursive: true })
const made = []
for (const fmt of formats) {
  const list = path.join(work, `${fmt.name}.txt`)
  fs.writeFileSync(list, shots.map((s, i) => `file '${segment(fmt, s, i)}'`).join('\n'))
  const out = path.join(outDir, `${name}-${fmt.suffix}.mp4`)
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-i', sound, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'copy', '-movflags', '+faststart', '-t', String(total), out])
  made.push(out)
  log(`→ ${out}`)
}

/* ---------- 7. The contact sheet: each shot's middle image, side by side ---------- */

const sheetFrom = made[0]
const thumbs = path.join(work, 'planche')
fs.rmSync(thumbs, { recursive: true, force: true })
fs.mkdirSync(thumbs)
shots.forEach((s, i) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-ss', String(s.start + s.duration * 0.6), '-i', sheetFrom, '-frames:v', '1', '-vf', `scale=${formats[0].landscape ? 480 : 270}:-1`, path.join(thumbs, `${String(i + 1).padStart(3, '0')}.png`)]))
const cols = formats[0].landscape ? 4 : Math.min(8, shots.length)
const sheet = path.join(outDir, `${name}-planche.png`)
execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(thumbs, '%03d.png'), '-vf', `tile=${cols}x${Math.ceil(shots.length / cols)}:padding=6:margin=6:color=0x0f1230`, '-frames:v', '1', sheet])
log(`→ ${sheet}`)
vite?.kill()
process.exit(0)
