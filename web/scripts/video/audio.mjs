// The film's sound: an ambient bed made here from nothing (sines and noise, no sample, no music by anyone else),
// the sound effects the shots ask for (the rumble of a lift-off, a splash, a whoosh), then the voice clips laid at
// their shots' times, the bed ducked under the voice, the whole brought to the platforms' loudness (-14 LUFS).

import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { FFMPEG } from './capture.mjs'

const RATE = 44100

/** A WAV file (16-bit stereo) from two Float32Arrays. */
function writeWav(file, L, R) {
  const n = L.length
  const buf = Buffer.alloc(44 + n * 4)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + n * 4, 4)
  buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(2, 22)
  buf.writeUInt32LE(RATE, 24)
  buf.writeUInt32LE(RATE * 4, 28)
  buf.writeUInt16LE(4, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(n * 4, 40)
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32000), 44 + i * 4)
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32000), 46 + i * 4)
  }
  fs.writeFileSync(file, buf)
}

const midi = (m) => 440 * 2 ** ((m - 69) / 12)
/** A seeded random, so the bed is the same each time. */
function rng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1
}

/**
 * The bed: a slow chord progression (pads of a few soft harmonics, each chord swelling in), a soft pulse on the
 * beat, a light arpeggio twinkling above, a breath of filtered noise. `mood`: { bpm, chords: [[midi…]…], bars }.
 * sfx: [{ at, kind: 'rumble' | 'splash' | 'whoosh', d }].
 */
export function makeBed(file, seconds, { bpm = 96, chords, beatsPerChord = 8, pulse = 0.35, sfx = [] } = {}) {
  const n = Math.ceil(seconds * RATE)
  const L = new Float32Array(n)
  const R = new Float32Array(n)
  const prog = chords ?? [
    [57, 64, 69, 72], // A minor
    [53, 60, 65, 69], // F
    [48, 55, 64, 67], // C
    [55, 62, 67, 71], // G
  ]
  const beat = 60 / bpm
  const chordLen = beat * beatsPerChord
  const noise = rng(7)
  let lp = 0
  let lp2 = 0
  for (let i = 0; i < n; i++) {
    const t = i / RATE
    const ci = Math.floor(t / chordLen)
    const ct = t - ci * chordLen
    const chord = prog[ci % prog.length]
    const prev = prog[(ci + prog.length - 1) % prog.length]
    // The pad: the chord swelling in over 1.2 s while the one before fades.
    const inK = Math.min(1, ct / 1.2)
    let pad = 0
    for (const [notes, k] of [[chord, inK], [prev, ci > 0 ? 1 - inK : 0]]) {
      if (k <= 0) continue
      for (const m of notes) {
        const f = midi(m)
        const v = Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * 2 * f * t + 0.5) + 0.12 * Math.sin(2 * Math.PI * 3 * f * t + 1.1)
        pad += v * k * (0.6 + 0.4 * Math.sin(2 * Math.PI * 0.11 * t + m))
      }
    }
    pad *= 0.022
    // The bass: the chord's root an octave down, on the beat's swell.
    const bt = t % beat
    const bass = 0.06 * Math.sin(2 * Math.PI * midi(chord[0] - 12) * t) * (0.55 + 0.45 * Math.exp(-bt * 3))
    // The pulse: a soft low thump on each beat.
    const kick = pulse * 0.16 * Math.sin(2 * Math.PI * (48 + 60 * Math.exp(-bt * 30)) * bt) * Math.exp(-bt * 9)
    // The twinkle: the chord's notes two octaves up, one per half-beat, ringing.
    const ht = t % (beat / 2)
    const note = chord[Math.floor(t / (beat / 2)) % chord.length] + 12
    const bell = 0.018 * Math.sin(2 * Math.PI * midi(note) * t) * Math.exp(-ht * 5)
    // The breath: pink-ish noise, low-passed.
    lp += (noise() - lp) * 0.02
    lp2 += (lp - lp2) * 0.05
    const air = lp2 * 0.12
    // Fade in and out.
    const env = Math.min(1, t / 1.5, (seconds - t) / 2)
    const pan = Math.sin(2 * Math.PI * 0.07 * t) * 0.3
    const mid = (pad + bass + kick + air) * env
    L[i] = mid + bell * env * (1 - pan)
    R[i] = mid + bell * env * (1 + pan)
  }
  for (const s of sfx) addSfx(L, R, s)
  writeWav(file, L, R)
}

function addSfx(L, R, { at, kind, d, gain = 1 }) {
  const noise = rng(Math.round(at * 1000) + 3)
  const len = Math.round((d ?? (kind === 'rumble' ? 6 : kind === 'splash' ? 2.2 : 0.7)) * RATE)
  const start = Math.round(at * RATE)
  let b = 0
  let lp = 0
  for (let j = 0; j < len && start + j < L.length; j++) {
    const t = j / RATE
    const x = j / len
    let v = 0
    if (kind === 'rumble') {
      // Brown noise, deep, swelling in a quarter-second then dying away; a crackle on top.
      b = (b + noise() * 0.02) * 0.998
      const env = Math.min(1, t / 0.25) * (1 - x) ** 1.4
      v = (b * 3.2 + 0.08 * noise() * Math.exp(-t * 2)) * env * 0.9
    } else if (kind === 'splash') {
      lp += (noise() - lp) * (0.5 - 0.42 * x)
      v = lp * Math.exp(-t * 2.4) * 0.6
    } else {
      // whoosh: noise through a sweeping filter, up then down.
      const k = 0.02 + 0.25 * Math.sin(Math.PI * x)
      lp += (noise() - lp) * k
      v = lp * Math.sin(Math.PI * x) * 0.5
    }
    L[start + j] += v * gain
    R[start + j] += v * gain
  }
}

/**
 * The mix: the bed, the voice clips ([{ file, at }]) laid at their times, the bed ducked under them, the
 * loudness brought to -14 LUFS, cut to `seconds`. Writes an .m4a (AAC).
 */
export function mix(out, bed, clips, seconds, { bedGain = 0.55 } = {}) {
  const args = ['-y', '-loglevel', 'error', '-i', bed]
  for (const c of clips) args.push('-i', c.file)
  const parts = clips.map((c, i) => `[${i + 1}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(c.at * 1000)}:all=1[v${i}]`)
  const voices = clips.length ? `${clips.map((_, i) => `[v${i}]`).join('')}amix=inputs=${clips.length}:normalize=0,apad[vo];[vo]asplit=2[vk][vm]` : ''
  const bedChain = `[0:a]volume=${bedGain}[bd]`
  const duck = clips.length ? '[bd][vk]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[bdd];[bdd][vm]amix=inputs=2:normalize=0[mx]' : '[bd]anull[mx]'
  const filter = [...parts, voices, bedChain, duck, `[mx]atrim=0:${seconds},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=44100[out]`].filter(Boolean).join(';')
  execFileSync(FFMPEG, [...args, '-filter_complex', filter, '-map', '[out]', '-c:a', 'aac', '-b:a', '192k', out])
}
