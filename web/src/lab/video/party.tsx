import { useEffect, useRef } from 'react'
import { shotSeconds } from './shot'

// A party overlay for any video shot (&party=1): falling confetti, rising balloons, sparkles. Stepped by the
// shot's clock (shotSeconds), so it films the same on the virtual clock. Pure DOM, drawn above the scene.

const COLORS = ['#ff7a00', '#ffd27a', '#ff4f8b', '#3ad1ff', '#7bff8a', '#b78bff', '#ffffff']
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return x - Math.floor(x)
}
const CONFETTI = Array.from({ length: 70 }, (_, i) => ({
  x: rnd(i, 1) * 100, d: rnd(i, 2) * 6, v: 14 + rnd(i, 3) * 16, w: 6 + rnd(i, 4) * 8, h: 4 + rnd(i, 5) * 10,
  c: COLORS[i % COLORS.length], spin: 200 + rnd(i, 6) * 500, sway: 2 + rnd(i, 7) * 5,
}))
// Balloons keep to the edges, so the title and the captions stay readable.
const BALLOON_COLORS = ['#ff4f8b', '#3ad1ff', '#ffd27a', '#7bff8a', '#b78bff', '#ff7a00']
const BALLOONS = Array.from({ length: 6 }, (_, i) => ({
  x: i % 2 ? 84 + rnd(i, 11) * 8 : 1 + rnd(i, 11) * 8, d: i * 2.3, v: 10 + rnd(i, 13) * 5, s: 34 + rnd(i, 14) * 18,
  c: BALLOON_COLORS[i],
}))

export function Party() {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let id = 0
    const tick = () => {
      const t = shotSeconds()
      const el = box.current
      if (el) {
        const kids = el.children
        CONFETTI.forEach((p, i) => {
          const y = (((t + p.d) * p.v) % 125) - 15
          const x = p.x + Math.sin((t + p.d) * p.sway * 0.4) * 3
          ;(kids[i] as HTMLElement).style.transform = `translate(${x}vw, ${y}vh) rotate(${(t + p.d) * p.spin}deg)`
        })
        BALLOONS.forEach((b, j) => {
          const y = 115 - (((t + b.d) * b.v) % 140)
          const x = b.x + Math.sin((t + b.d) * 1.3) * 2
          ;(kids[CONFETTI.length + j] as HTMLElement).style.transform = `translate(${x}vw, ${y}vh)`
        })
      }
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <div ref={box} className="pointer-events-none absolute inset-0 z-50 overflow-hidden">
      {CONFETTI.map((p, i) => (
        <div key={i} className="absolute top-0 left-0" style={{ width: p.w, height: p.h, background: p.c, borderRadius: 2, boxShadow: '0 1px 2px rgba(0,0,0,.25)' }} />
      ))}
      {BALLOONS.map((b, j) => (
        <div key={'b' + j} className="absolute top-0 left-0" style={{ width: b.s, height: b.s * 1.2 }}>
          <div style={{ width: '100%', height: '100%', background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,.75), ${b.c} 38%, ${b.c})`, borderRadius: '50% 50% 48% 48%', boxShadow: '0 6px 14px rgba(0,0,0,.25)' }} />
          <div style={{ position: 'absolute', left: '50%', top: '100%', width: 2, height: b.s * 1.4, background: 'rgba(255,255,255,.7)' }} />
        </div>
      ))}
    </div>
  )
}
