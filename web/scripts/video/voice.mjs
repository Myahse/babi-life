// The voice-over: each shot's line said by ElevenLabs (text to speech), kept in a cache so a film is re-made
// without asking again. The key is read from the environment (ELEVEN_LAB_KEY) and sent only as the xi-api-key
// header to api.elevenlabs.io: never printed, never written anywhere.

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const API = 'https://api.elevenlabs.io/v1'
const key = () => {
  const k = process.env.ELEVEN_LAB_KEY
  if (!k) throw new Error('ELEVEN_LAB_KEY absent : la voix ne peut pas être faite (ou --no-voice)')
  return k
}

/** Node's fetch through the machine's HTTPS proxy when there is one (Node 22.21+ reads it with this flag). */
async function api(p, init = {}) {
  const res = await fetch(API + p, { ...init, headers: { ...(init.headers ?? {}), 'xi-api-key': key() } })
  if (!res.ok) throw new Error(`ElevenLabs ${p.split('?')[0]} : ${res.status} ${(await res.text()).slice(0, 200)}`)
  return res
}

/** The account's voices (id, name, labels): `node make.mjs --voices` lists the French ones. */
export async function listVoices() {
  const j = await (await api('/voices')).json()
  return j.voices.map((v) => ({ id: v.voice_id, name: v.name, labels: v.labels ?? {} }))
}

/** Seconds of an audio file (ffprobe next to ffmpeg). */
export function duration(file) {
  const probe = (process.env.FFMPEG ?? '/usr/bin/ffmpeg').replace(/ffmpeg$/, 'ffprobe')
  return Number(execFileSync(probe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim())
}

/**
 * The line said (an mp3 in cacheDir), with the lines before and after for a natural flow from shot to shot.
 * voice: { id, model, settings, speed }.
 */
export async function say(text, voice, cacheDir, { prev, next } = {}) {
  fs.mkdirSync(cacheDir, { recursive: true })
  const body = { text, model_id: voice.model ?? 'eleven_multilingual_v2', voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true, ...(voice.settings ?? {}) }, ...(prev ? { previous_text: prev } : {}), ...(next ? { next_text: next } : {}) }
  const hash = crypto.createHash('sha1').update(JSON.stringify([voice.id, body])).digest('hex').slice(0, 16)
  const file = path.join(cacheDir, `${hash}.mp3`)
  if (fs.existsSync(file) && fs.statSync(file).size > 1000) return file
  const res = await api(`/text-to-speech/${voice.id}?output_format=mp3_44100_128`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'audio/mpeg' }, body: JSON.stringify(body) })
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()))
  return file
}
