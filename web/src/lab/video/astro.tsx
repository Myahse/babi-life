import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { _roots } from '@react-three/fiber'
import * as THREE from 'three'
import type { Look, Sim } from '../../lib/types'
import { api, type Paper } from '../../lib/api'
import { CentreEntrainement } from '../../world3d/espace/CentreEntrainement'
import { ConcoursEcrit } from '../../components/espace/jeux/ConcoursEcrit'
import { Centrifugeuse } from '../../components/espace/jeux/Centrifugeuse'
import { Piscine } from '../../components/espace/jeux/Piscine'
import { Parabolique } from '../../components/espace/jeux/Parabolique'
import { Survie } from '../../components/espace/jeux/Survie'
import { PapiersApp } from '../../components/Papiers'
import { Amarrage } from '../../components/espace/commandes/Amarrage'
import { Alunissage } from '../../components/espace/commandes/Alunissage'
import { MargouillatJeu } from '../../components/espace/commandes/Margouillat'
import { SerreJeu } from '../../components/espace/commandes/Serre'
import { Reparation } from '../../components/espace/commandes/Reparation'
import { SalleControle } from '../../components/espace/commandes/SalleControle'
import type { GameProps } from '../../components/espace/commandes/types'
import { everyFrame, q, shotSeconds, shotShare } from './shot'

// The films « Devenir astronaute » and « Six jeux aux commandes » (update « espace » and its careers): the training
// centre of Sassandra, its drills, the brevet in the Papiers app, and the six games at the controls, each PLAYED by
// a little pilot that reads the game's own state and presses the game's own buttons (their React handlers, a touch
// dot drawn on the button), so the real game runs, wins and shows its success screen.
//   scene=centre   the Centre d'entraînement Astrélia (&at=<an action id>: the Sim there; cam=… keyframes)
//   scene=jeu      a training drill over the centre: &g=ecrit|centrifugeuse|piscine|parabolique|survie
//   scene=brevet   the phone's « Papiers » app: the list, then the Brevet d'astronaute opened
//   scene=cmd      one of the six games: &g=amarrage|alunissage|margouillat|serre|reparation|controle
// The game is mounted again as the film's clock stops (so it starts with the shot's warm-up), Math.random seeded.

const LOOK = { skin: '#6e4024', hair: 'braids', hairColor: '#141010', outfit: 'casual', outfitColor: '#ff7a00', body: 'moyen', height: 1, eyes: '#2b1a10', beard: 'none', accessory: 'none', pattern: 'cercles', marks: 'none', wear: 'neuf' } as unknown as Look
const SIM = { id: 'video', firstName: 'Awa', lastName: 'Koné', gender: 'femme', look: LOOK } as unknown as Sim

/* ---------- The shot's clock: frozen (filmed) or by hand ---------- */

type VClock = { frozen: boolean }
const vclock = () => (window as unknown as { __vclock?: VClock }).__vclock
const frozen = () => !vclock() || !!vclock()?.frozen

/** Math.random made repeatable (the vertical and the landscape cuts play the same game). */
function seed(n: number) {
  let a = n >>> 0
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** True once the film's clock is frozen: the game (re)mounted then starts with the shot. */
function useLive(n: number) {
  const [live, setLive] = useState(false)
  useEffect(
    () =>
      everyFrame(() => {
        if (!frozen()) return
        setLive((was) => {
          if (!was) seed(n)
          return true
        })
      }),
    [n],
  )
  return live
}

/* ---------- Reading the game, pressing its buttons ---------- */

type Fiber = { child: Fiber | null; sibling: Fiber | null; memoizedState: unknown; memoizedProps: unknown; tag: number }
type Hook = { memoizedState: unknown; next: Hook | null }

function* fibers(): Generator<Fiber> {
  const el = document.getElementById('root') as unknown as Record<string, unknown> | null
  const key = el && Object.keys(el).find((k) => k.startsWith('__reactContainer$'))
  const host = key ? (el![key] as { stateNode?: { current?: Fiber } }) : null
  const top = host?.stateNode?.current
  if (!top) return
  const stack: Fiber[] = [top]
  while (stack.length) {
    const f = stack.pop()!
    yield f
    if (f.sibling) stack.push(f.sibling)
    if (f.child) stack.push(f.child)
  }
}

/** The game's live state: the first useRef / useMemo value of a function component that `ok` recognises. */
function findState<T>(ok: (o: Record<string, unknown>) => boolean): T | null {
  for (const f of fibers()) {
    if (f.tag !== 0 && f.tag !== 11 && f.tag !== 15) continue
    for (let h = f.memoizedState as Hook | null; h && typeof h === 'object' && 'next' in h; h = h.next) {
      const s = h.memoizedState as unknown
      const cands = [s, Array.isArray(s) ? s[0] : null, s && typeof s === 'object' && 'current' in s ? (s as { current: unknown }).current : null]
      for (const c of cands) if (c && typeof c === 'object' && !Array.isArray(c) && ok(c as Record<string, unknown>)) return c as T
    }
  }
  return null
}

/** A component's props, by what they hold. */
function findProps<T>(ok: (p: Record<string, unknown>) => boolean): T | null {
  for (const f of fibers()) {
    const p = f.memoizedProps
    if (p && typeof p === 'object' && ok(p as Record<string, unknown>)) return p as T
  }
  return null
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim()
/** A button by its name (aria-label) or its words (exact, or the start with `start`). */
function btn(name: string, start = false): HTMLButtonElement | null {
  for (const b of document.querySelectorAll('button')) {
    const t = norm(b.textContent ?? '')
    if (b.getAttribute('aria-label') === name || t === name || (start && t.startsWith(name))) return b
  }
  return null
}

/** The touch drawn on a button: a white dot held there, or a quick pulse for a tap. */
const dots = new Map<Element, HTMLDivElement>()
function touch(el: Element) {
  const r = el.getBoundingClientRect()
  const d = document.createElement('div')
  d.style.cssText = `position:fixed;left:${r.left + r.width / 2 - 17}px;top:${r.top + r.height / 2 - 17}px;width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.55);box-shadow:0 0 0 3px rgba(255,255,255,.8),0 0 14px rgba(255,180,80,.7);pointer-events:none;z-index:2147483000`
  document.body.appendChild(d)
  return d
}
function dot(el: Element, on: boolean, pulse = false) {
  if (pulse) {
    const d = touch(el)
    let n = 0
    let gone = false
    everyFrame(() => void (!gone && ++n >= 5 && ((gone = true), d.remove())))
    return
  }
  const d = dots.get(el)
  if (on && !d) dots.set(el, touch(el))
  else if (!on && d) (d.remove(), dots.delete(el))
}

type Handlers = { onPointerDown?: (e: unknown) => void; onPointerUp?: (e: unknown) => void }
const propsOf = (el: Element) => {
  const k = Object.keys(el).find((x) => x.startsWith('__reactProps$'))
  return (k ? (el as unknown as Record<string, Handlers>)[k] : {}) as Handlers
}
const held = new Map<string, Element>()
/** A button held down or let go (the game's own handler, as a finger would). */
function hold(name: string, down: boolean, start = false) {
  const el = btn(name, start)
  const was = held.get(name)
  if (!el || was !== el) {
    if (was) dot(was, false)
    held.delete(name)
  }
  if (!el || !!held.get(name) === down) return
  if (down) held.set(name, el)
  else held.delete(name)
  const e = { preventDefault() {}, target: { setPointerCapture() {} }, pointerId: 1 }
  const p = propsOf(el)
  if (down) p.onPointerDown?.(e)
  else p.onPointerUp?.(e)
  dot(el, down)
}
/** A button tapped. */
function tap(name: string, start = false) {
  const el = btn(name, start)
  if (!el || el.disabled) return false
  el.click()
  dot(el, true, true)
  return true
}

/** The pilot: fn every image while the game is live (its shot seconds, its game state's lookup). */
function usePilot(live: boolean, fn: () => void) {
  const f = useRef(fn)
  f.current = fn
  useEffect(() => {
    if (!live) return
    let on = true
    everyFrame(() => on && f.current())
    return () => void (on = false)
  }, [live])
}

/** A script of taps: each step waits for its button, then a pause of `gap` images before the next. */
function useSteps(live: boolean, steps: (() => boolean)[], gap: (i: number) => number) {
  const st = useRef({ i: 0, wait: 0 })
  usePilot(live, () => {
    const s = st.current
    if (s.wait > 0) return void s.wait--
    if (s.i >= steps.length) return
    if (steps[s.i]()) {
      s.i++
      s.wait = gap(s.i)
    }
  })
}

/* ---------- The centre (its camera from the URL's keyframes) ---------- */

const keys = (q.get('cam') ?? '')
  .split(';')
  .map((k) => k.split(',').map(Number))
  .filter((n) => n.length === 6 && n.every(Number.isFinite))

/** The centre's own camera (its OrbitControls) set aside: the URL's keyframes drive it, eased leg by leg. */
function useCentreCam(box: React.RefObject<HTMLDivElement | null>) {
  useEffect(
    () =>
      everyFrame(() => {
        if (!keys.length) return
        const canvas = box.current?.querySelector('canvas')
        const st = canvas ? _roots.get(canvas)?.store.getState() : undefined
        if (!st) return
        const c = st.controls as unknown as { enabled: boolean } | null
        if (c) c.enabled = false
        const x = shotShare() * (keys.length - 1)
        const i = Math.min(keys.length - 2, Math.floor(x))
        const a = keys[Math.max(0, i)]
        const b = keys[Math.min(keys.length - 1, i + 1)]
        const k = keys.length === 1 ? 0 : x - Math.max(0, i)
        const s = k * k * (3 - 2 * k)
        const m = (j: number) => a[j] + (b[j] - a[j]) * s
        st.camera.position.set(m(0), m(1), m(2))
        st.camera.lookAt(new THREE.Vector3(m(3), m(4), m(5)))
      }),
    [box],
  )
}

function Centre({ at, children }: { at?: string; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useCentreCam(box)
  return (
    <div ref={box} className="absolute inset-0 bg-[#cfe8ff]">
      <CentreEntrainement sim={SIM} interactionId={at} />
      {children}
    </div>
  )
}

/* ---------- The training's drills ---------- */

const DRILLS: Record<string, { id: string; C: ComponentType<{ id: string; onEnd: (s: number) => void }> }> = {
  ecrit: { id: 'astrelia-concours-ecrit', C: ConcoursEcrit },
  centrifugeuse: { id: 'module-centrifugeuse', C: Centrifugeuse },
  piscine: { id: 'module-piscine', C: Piscine },
  parabolique: { id: 'module-parabolique', C: Parabolique },
  survie: { id: 'module-survie', C: Survie },
}

type Q = [string, string[], number]

function DrillPilot({ g, live }: { g: string; live: boolean }) {
  // (the quiz: the question shown and since when; the sea survival: the next step's index in `since`)
  const quiz = useRef({ q: '', since: 0 })
  usePilot(live, () => {
    const s = shotSeconds()
    if (g === 'ecrit') {
      // The question on the card; its right answer (the bank's) tapped after a second's thought.
      const p = findProps<{ asked: { q: Q }[] }>((x) => Array.isArray(x.asked) && 'jeu' in x)
      const shown = norm(document.querySelector('.card .font-display.text-\\[16px\\]')?.textContent ?? '')
      if (!p || !shown) return
      if (shown !== quiz.current.q) quiz.current = { q: shown, since: s }
      else if (s - quiz.current.since > 0.9 && quiz.current.since >= 0) {
        const a = p.asked.find((x) => norm(x.q[0]) === shown)
        if (a) {
          const want = a.q[1][a.q[2]]
          const el = [...document.querySelectorAll('button.tile')].find((b) => norm(b.textContent ?? '') === norm(want)) as HTMLButtonElement | undefined
          if (el && el.getAttribute('aria-disabled') !== 'true') (el.click(), dot(el, true, true))
          quiz.current.since = -1
        }
      }
    } else if (g === 'centrifugeuse') {
      const l = findState<{ g: number; band: number; holding: boolean }>((o) => 'band' in o && 'g' in o && 'holding' in o)
      if (l) hold('Accélérer (maintenir)', l.g < l.band - 0.15)
    } else if (g === 'piscine') {
      const l = findState<{ y: number; v: number; caught: boolean[] }>((o) => 'caught' in o && 'judged' in o)
      if (l) hold('Palmer vers le bas (maintenir)', l.y + l.v * 0.35 > 1.6)
    } else if (g === 'parabolique') {
      const l = findState<{ x: number; y: number; vx: number; vy: number; phase: string; drops: { x: number; y: number; got: boolean }[] }>((o) => 'drops' in o && 'phase' in o)
      if (!l) return
      const d = l.phase === 'float' ? l.drops.filter((x) => !x.got).sort((a, b) => Math.hypot(a.x - l.x, a.y - l.y) - Math.hypot(b.x - l.x, b.y - l.y))[0] : undefined
      const px = l.x + l.vx * 0.6
      const py = l.y + 0.2 + l.vy * 0.6
      hold('←', !!d && d.x < px - 0.15)
      hold('→', !!d && d.x > px + 0.15)
      hold('↑', !!d && d.y > py)
    } else if (g === 'survie') {
      const order = ['Enfiler le gilet', 'Ouvrir l’écoutille', 'Gonfler le radeau', 'Verser le colorant', 'Faire signe au bateau']
      const k = quiz.current.since
      if (k < order.length && s >= 0.45 + k * 0.5 && tap(order[k])) quiz.current.since = k + 1
    }
  })
  return null
}

function Drill({ g }: { g: string }) {
  const live = useLive(7)
  const d = DRILLS[g] ?? DRILLS.centrifugeuse
  return (
    <Centre at={d.id}>
      <d.C key={live ? 'live' : 'pre'} id={d.id} onEnd={() => undefined} />
      <DrillPilot g={g} live={live} />
    </Centre>
  )
}

/* ---------- The brevet, in the Papiers app ---------- */

const ON = 1_528_400 // the brevet's day, in game minutes (the launch's week)
const paper = (id: number, kind: Paper['kind'], number: string, data: Record<string, unknown>): Paper => ({ id, kind, ref: `p${id}`, number, data: { firstName: 'Awa', lastName: 'Koné', gender: 'femme', look: LOOK, born: ON - 24 * 60 * 200, years: 27, ...data }, legalised: false, ended: false, issuedAt: '2026-12-01T09:00:00Z' })
const PAPERS: Paper[] = [
  paper(3, 'brevet-astronaute', 'AST-2026-0042', { agency: 'Astrélia', place: 'Centre d’entraînement de Sassandra', modules: 3, since: ON - 24 * 60 * 21, on: ON, mention: 'Très bien' }),
  paper(2, 'permis-conduire', 'PC-118 207', { classes: 'B', commune: 'Cocody' }),
  paper(1, 'carte-identite', 'CI-0 482 913', { commune: 'Cocody' }),
]

function Brevet() {
  useState(() => void (api.papers = () => Promise.resolve({ papers: PAPERS })))
  const live = useLive(3)
  useSteps(live, [() => shotSeconds() > 1.1 && !!document.querySelector('[data-paper-row="brevet-astronaute"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))], () => 0)
  const landscape = q.get('__landscape') === '1'
  return (
    <Centre at="entrainement-cantine">
      <div className="absolute inset-0 bg-[#0f1230]/55" />
      <div className={`absolute inset-x-0 mx-auto flex flex-col overflow-hidden rounded-[28px] bg-[var(--color-cream,#fff8ec)] shadow-2xl ${landscape ? 'top-[6%] bottom-[6%] w-[400px]' : 'top-[8%] bottom-[25%] w-[92%]'}`}>
        <div className="flex items-center gap-2 bg-gradient-to-r from-[#1c3d6e] to-[#0b1a33] px-4 py-3 text-white">
          <span className="font-display text-[18px] font-extrabold">Papiers</span>
          <span className="ml-auto text-[11px] font-bold opacity-80">Awa Koné</span>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">
          <PapiersApp key={live ? 'live' : 'pre'} sim={SIM} minor={false} />
        </div>
      </div>
    </Centre>
  )
}

/* ---------- The six games at the controls ---------- */

const GAMES: Record<string, { C: ComponentType<GameProps>; id: string; said: string }> = {
  amarrage: { C: Amarrage, id: 'station-amarrage', said: 'Amarrage réussi : le carnet de vol est signé.' },
  alunissage: { C: Alunissage, id: 'lune-alunissage', said: 'Alunissage parfait : la base Clair-de-Terre applaudit.' },
  margouillat: { C: MargouillatJeu, id: 'lune-margouillat-balise', said: 'Balise retrouvée : les photos partent vers la Terre.' },
  serre: { C: SerreJeu, id: 'mars-serre-jours', said: 'Belle récolte : la colonie Harmattan mange frais.' },
  reparation: { C: Reparation, id: 'station-reparation', said: 'Panneau réparé : la station recharge à fond.' },
  controle: { C: SalleControle, id: 'controle-lancement', said: 'Orbite atteinte : toute la salle se lève.' },
}

type Amar = { p: THREE.Vector3; v: THREE.Vector3; roll: number; rollV: number; keys: Record<string, boolean>; over: boolean }
type Alu = { x: number; y: number; vx: number; vy: number; over: boolean }
type Marg = { x: number; z: number; head: number; over: boolean }
const ROUTE: [number, number][] = [[1.5, 14], [3.5, 34], [5, 45], [8.5, 55], [8, 66], [9.5, 78], [12, 90], [13.5, 100], [14, 104]]

const bang = (name: string, v: number, want: number, dead: number, sign = 1) => {
  return [name, sign * (want - v) > dead] as const
}

function CmdPilot({ g, live }: { g: string; live: boolean }) {
  const mem = useRef({ poll: '', pollAt: 0 })
  // The greenhouse: each sol, the water and the lamps shared out, crop by crop (the storm's sol: the lamps do it all).
  const serre: (() => boolean)[] = []
  const sols = [{ lamps: ['Piment', 'Gombo', 'Tomate'] }, { lamps: ['Piment', 'Gombo', 'Tomate'] }, { lamps: ['Salade', 'Haricot', 'Manioc', 'Piment', 'Gombo'] }, { lamps: ['Piment', 'Gombo', 'Tomate'], more: ['Manioc', 'Gombo'] }, { lamps: ['Piment', 'Gombo', 'Tomate'] }]
  sols.forEach((d, k) => {
    for (const crop of ['Manioc', 'Piment', 'Gombo', 'Salade', 'Tomate', 'Haricot']) {
      serre.push(() => tap(crop))
      serre.push(() => tap('Plus d’eau'))
      if ((d as { more?: string[] }).more?.includes(crop)) serre.push(() => tap('Plus d’eau'))
      if (d.lamps.includes(crop)) serre.push(() => tap('Plus de lampe'))
    }
    serre.push(() => tap(k === sols.length - 1 ? 'Récolter' : 'Sol suivant'))
  })
  // The spacewalk: hand-hold by hand-hold, the tether hooked at each ring, the bolts in a cross, out, in, back.
  const P = () => tap('Prise suivante')
  const C = () => tap('Accrocher la longe', true)
  const bolt = () => tap('Boulon', true)
  const pull = () => (btn('Tirer le module (maintenir)') ? (hold('Tirer le module (maintenir)', true), false) : (held.delete('Tirer le module (maintenir)'), true))
  const push = () => {
    const l = findState<{ slideV: number }>((o) => 'slideV' in o)
    if (!btn('Pousser doucement (maintenir)') || !l) return (held.delete('Pousser doucement (maintenir)'), !!btn('Boulon', true))
    hold('Pousser doucement (maintenir)', l.slideV < 0.03)
    return false
  }
  const rep = [P, P, C, P, P, C, P, P, bolt, bolt, bolt, bolt, pull, push, bolt, bolt, bolt, bolt, P, P, P, P, P, P]
  useSteps(live && g === 'serre', serre, (i) => (i < 17 ? 2 : 0))
  useSteps(live && g === 'reparation', rep, () => 3)
  usePilot(live, () => {
    if (g === 'amarrage') {
      const l = findState<Amar>((o) => 'rollV' in o && 'keys' in o)
      if (!l || l.over) return ['Gauche', 'Droite', 'Haut', 'Bas', 'Avancer', 'Freiner', 'Tourner à gauche', 'Tourner à droite'].forEach((n) => hold(n, false))
      const wx = THREE.MathUtils.clamp(-l.p.x * 0.25, -0.4, 0.4)
      const wy = THREE.MathUtils.clamp(-l.p.y * 0.25, -0.4, 0.4)
      const wr = -l.roll * 0.6
      const close = -l.v.z
      const wz = THREE.MathUtils.clamp(0.22 + (l.p.z - 0.3) * 0.075, 0.22, 2.4)
      for (const [n, on] of [bang('Droite', l.v.x, wx, 0.09), bang('Gauche', l.v.x, wx, 0.09, -1), bang('Haut', l.v.y, wy, 0.09), bang('Bas', l.v.y, wy, 0.09, -1), bang('Tourner à gauche', l.rollV, wr, 0.04), bang('Tourner à droite', l.rollV, wr, 0.04, -1), bang('Avancer', close, wz, 0.08), bang('Freiner', close, wz, 0.08, -1)]) hold(n, on)
    } else if (g === 'alunissage') {
      const l = findState<Alu>((o) => 'vy' in o && 'auto' in o)
      if (!l || l.over) return ['Gauche', 'Droite', 'Poussée (maintenir)'].forEach((n) => hold(n, false))
      const over = Math.abs(l.x) < 6
      const wx = THREE.MathUtils.clamp(-l.x * 0.16, -6.5, 6.5)
      const alt = Math.max(0, l.y)
      const wy = over ? -THREE.MathUtils.clamp(1.1 + alt * 0.14, 1.1, 7) : alt > 26 ? -THREE.MathUtils.clamp((alt - 26) * 0.18 + 0.6, 0.6, 6.5) : 0.4
      hold('Droite', l.vx < wx - 0.15)
      hold('Gauche', l.vx > wx + 0.15)
      hold('Poussée (maintenir)', l.vy < wy)
    } else if (g === 'margouillat') {
      const l = findState<Marg>((o) => 'head' in o && 'batt' in o)
      if (!l || l.over) return ['Gauche', 'Droite', 'Accélérer'].forEach((n) => hold(n, false))
      // A way between the boulders and round the craters' floors, waypoint by waypoint.
      const way = ROUTE.find(([x, z]) => z > l.z + 3 && Math.hypot(x - l.x, z - l.z) > 4) ?? ROUTE[ROUTE.length - 1]
      const want = Math.atan2(way[0] - l.x, way[1] - l.z)
      hold('Accélérer', Math.abs((l as unknown as { v: number }).v) < 6)
      hold('Gauche', want - l.head > 0.04)
      hold('Droite', want - l.head < -0.04)
    } else if (g === 'controle') {
      // (on the game's clock, not the shot's: the countdown's shot plays the polls in its warm-up)
      const s = performance.now() / 1000
      if (tap('Prendre la console')) return
      const go = btn('GO')
      const hint = norm(document.querySelector('p.text-\\[11\\.5px\\]')?.textContent ?? '')
      if (go && !go.disabled) {
        const poll = hint.split('—')[1] ?? hint
        if (poll !== mem.current.poll) mem.current = { poll, pollAt: s }
        else if (s - mem.current.pollAt > 0.4) {
          const bad = /41 km\/h|88 %|1,4°|2 sur 3|« ouverte »|pas de signal/.test(poll)
          tap(bad ? 'NO GO' : 'GO')
          mem.current.pollAt = 1e9
        }
      }
      const left = [...document.querySelectorAll('span.tabular-nums')].map((e) => norm(e.textContent ?? '')).find((t) => /^\d+\.\d s$/.test(t))
      if (btn('TOP !') && left && parseFloat(left) <= 0.25) tap('TOP !')
    }
  })
  return null
}

function Cmd({ g }: { g: string }) {
  const live = useLive(11)
  const G = GAMES[g] ?? GAMES.amarrage
  return (
    <div className="absolute inset-0 bg-black">
      <G.C key={live ? 'live' : 'pre'} id={G.id} look={LOOK} send={() => Promise.resolve(G.said)} onClose={() => undefined} />
      <CmdPilot g={g} live={live} />
    </div>
  )
}

export const ASTRO = ['centre', 'jeu', 'brevet', 'cmd']

export function AstroShot({ scene }: { scene: string }) {
  if (scene === 'jeu') return <Drill g={q.get('g') ?? 'centrifugeuse'} />
  if (scene === 'brevet') return <Brevet />
  if (scene === 'cmd') return <Cmd g={q.get('g') ?? 'amarrage'} />
  return <Centre at={q.get('at') ?? undefined} />
}
