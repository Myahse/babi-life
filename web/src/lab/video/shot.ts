import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

// A shot's time, for the videos' lab (video.html). Filmed by web/scripts/video, the page runs on its virtual clock
// (window.__vclock, scripts/video/clock.mjs): shot() is the seconds since the shot's first image. Opened by hand
// in a browser, the real time since the page loaded stands in, so a shot can be looked at before it's filmed.
//
// The URL says how the shot moves:
//   __dur=5          the shot's length in seconds (the film script adds it)
//   t=-8,3           the scene's own time, from → to over the shot (e.g. seconds from the ignition)
//   ease=inout       how t goes: linear (default), in, out, inout
//   cam=x,y,z,lx,ly,lz;x,y,z,lx,ly,lz;…   camera keyframes (position, look-at), spread evenly over the shot,
//                    for the scenes whose camera is the lab's (the game's own scenes keep their camera)

type VClock = { shot(): number; onFrame(fn: (now: number) => void): void }
const vclock = () => (window as unknown as { __vclock?: VClock }).__vclock

export const q = new URLSearchParams(location.search)
export const DUR = Math.max(0.1, Number(q.get('__dur') ?? q.get('dur') ?? 5))
const loaded = performance.now()

/** Seconds since the shot's first image. */
export const shotSeconds = () => {
  const v = vclock()
  return v ? v.shot() : (performance.now() - loaded) / 1000
}

const EASE: Record<string, (x: number) => number> = {
  linear: (x) => x,
  in: (x) => x * x,
  out: (x) => 1 - (1 - x) * (1 - x),
  inout: (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2),
}
const ease = EASE[q.get('ease') ?? 'linear'] ?? EASE.linear
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

/** How far into the shot (0..1). */
export const shotShare = () => clamp01(shotSeconds() / DUR)

const [tFrom, tTo] = (q.get('t') ?? '0,0').split(',').map(Number)
/** The scene's own time now (the URL's t, eased over the shot). */
export const sceneTime = () => tFrom + (tTo - tFrom) * ease(shotShare())

/** fn before every image: on the virtual clock's frames when filmed, on the real ones by hand. */
export function everyFrame(fn: () => void) {
  const v = vclock()
  if (v) return v.onFrame(() => fn())
  const loop = () => {
    fn()
    requestAnimationFrame(loop)
  }
  loop()
}

type Key = { p: THREE.Vector3; l: THREE.Vector3 }
const keys: Key[] = (q.get('cam') ?? '')
  .split(';')
  .map((k) => k.split(',').map(Number))
  .filter((n) => n.length === 6 && n.every(Number.isFinite))
  .map((n) => ({ p: new THREE.Vector3(n[0], n[1], n[2]), l: new THREE.Vector3(n[3], n[4], n[5]) }))
export const hasCam = keys.length > 0

/** The URL's camera keyframes, smoothly from one to the next (each leg eased in and out). */
export function CamRig({ fallback }: { fallback?: (cam: THREE.Camera, s: number) => void }) {
  useFrame(({ camera }) => {
    if (!keys.length) return fallback?.(camera, sceneTime())
    const x = shotShare() * (keys.length - 1)
    const i = Math.min(keys.length - 2, Math.floor(x))
    const a = keys[Math.max(0, i)]
    const b = keys[Math.min(keys.length - 1, i + 1)]
    const k = keys.length === 1 ? 0 : x - Math.max(0, i)
    const s = k * k * (3 - 2 * k)
    camera.position.lerpVectors(a.p, b.p, s)
    camera.lookAt(new THREE.Vector3().lerpVectors(a.l, b.l, s))
  })
  return null
}
