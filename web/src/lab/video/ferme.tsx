import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Look, Sim } from '../../lib/types'
import { api } from '../../lib/api'
import { setFermeNow, type Champ, type Ferme, type FermeAct, type FermeView, type Stage } from '../../lib/ferme'
import { Human } from '../../avatar/Human'
import { fermeTool, type FermeTool } from '../../avatar/ferme'
import { FermeLandmark } from '../../world3d/ferme/FermeLandmark'
import { Herd } from '../../world3d/ferme/betes'
import { FermeAupres, FermeOutil } from '../../world3d/ferme/outils'
import { FIELD, fermePose } from '../../world3d/ferme/travail'
import { useSkyDome } from '../../world3d/espace/flightBits'
import { FermeApp } from '../../components/ferme/FermeApp'
import { SemisJeu } from '../../components/ferme/jeux'
import { JeuMeProvider } from '../../components/defi/jeux/me'
import { CamRig, everyFrame, q, shotSeconds, shotShare } from './shot'
import VUE from './fermeVue.json'

// The farm's scenes for the films (update « agriculture »): the game's own components, staged on the shot's clock.
//   scene=ferme-champ  a village plot (FermeLandmark: &id=ferme-gonate|ferme-karakoro), the Sim's own field first:
//                      &stage=friche|defriche|laboure|pousse|mur &crop=… &g=a,b its growth over the shot (the
//                      time-lapse: days, ripe past the crop's), &act=… the work done (sims/fermeTravail: the rows
//                      done so far at their next stage, &rows=a,b the share done over the shot), the Sim at it in
//                      the act's pose with its tool (travail.ts fermePose, outils.tsx), &at=x,z,ry where it stands
//                      (else along the rows done; &path=x,z;x,z… walked over the shot, &pose=walk &hold=baton,
//                      &lead=boeufs:4 the herd led behind), &kind= the beasts worked,
//                      &pens=poules,chevres:2 (kind:n, n in the pen), &drying=feves-sechees, &sky=aube|jour|pluie (the rain falling), cam=…
//   scene=ferme-appli  the phone's « Ferme » app (FermeApp) on a farm as the server sends it (fermeVue.json, dumped
//                      from backend sims.fermeView), &scroll=a,b its scroll over the shot (px; &to=Le grenier: to
//                      that block), a sale tapped in it answered here (the grenier, the day's cap)
//   scene=ferme-semis  the app's game « le semis en ligne » (jeux.tsx), played by an autopilot

const LOOK = { skin: '#6e4024', hair: 'braids', hairColor: '#141010', outfit: 'pagne', outfitColor: '#ff7a00', body: 'moyen', height: 1, eyes: '#2b1a10', beard: 'none', accessory: 'none', pattern: 'cercles', marks: 'none', wear: 'neuf' } as unknown as Look
const SIM = { id: 'video', firstName: 'Awa', gender: 'femme', look: LOOK, city: 'daloa', commune: 'daloa-centre', life: {} } as unknown as Sim

const nums = (k: string, d: number[]) => (q.get(k) ?? '').split(',').filter(Boolean).map(Number).concat(d.slice((q.get(k) ?? '').split(',').filter(Boolean).length))
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const smooth = (k: number) => k * k * (3 - 2 * k)

/* ---------- The plot ---------- */

const DAYS: Record<string, number> = { cacao: 8, igname: 6, banane: 6, mais: 4, mil: 4, karite: 6, manioc: 7 }
const ID = q.get('id') ?? 'ferme-gonate'
const OFFRE = ID.slice(6)
const ACT = (q.get('act') ?? '') as FermeAct | ''
const CROP = q.get('crop') ?? undefined
const SKY = q.get('sky') ?? 'jour'
const NORTH = ID === 'ferme-karakoro'

/** The Sim's field now (the URL's stage, its growth over the shot). */
function champNow(share: number): Champ {
  const stage = (q.get('stage') ?? 'friche') as Stage
  const [g0, g1] = nums('g', [0, 0])
  if (stage !== 'pousse') return { stage, crop: stage === 'mur' ? CROP : undefined, growth: CROP ? DAYS[CROP] : 0, watered: SKY === 'pluie' ? 0 : -1 }
  const g = lerp(g0, g1, smooth(share))
  const days = DAYS[CROP ?? ''] ?? 5
  return g >= days ? { stage: 'mur', crop: CROP, growth: days } : { stage: 'pousse', crop: CROP, growth: g, watered: SKY === 'pluie' ? 0 : -1 }
}

/** The farm as the street draws it (lib/ferme setFermeNow): the Sim's plot here, the work at the share done. */
function fermeAt(share: number) {
  const pens = (q.get('pens') ?? (NORTH ? 'boeufs,moutons' : 'poules,chevres')).split(',').map((k) => {
    // (kind:n, a pen of n.)
    const [kind, n] = k.split(':')
    return { kind, adults: n ? Number(n) : kind === 'poules' ? 8 : 5, young: n ? 0 : 2, condition: 90 }
  })
  const drying = q.get('drying')
  const ferme: Ferme = { day: 0, next: 1, plots: [{ id: 'p1', offre: OFFRE, owned: true, paid: 0, champ: champNow(share), pens }], grenier: {}, sechage: drying ? [{ product: drying, qty: 30, ready: 2 }] : [] }
  const [r0, r1] = nums('rows', [0, 1])
  const minute = ACT ? Math.round(lerp(r0, r1, share) * 1000) / 10 : 0
  const work = ACT ? { act: ACT, plot: 'p1', offre: OFFRE, crop: CROP, kind: q.get('kind') ?? undefined, product: drying ?? undefined, start: 0, end: 100 } : null
  return { ferme, work, minute }
}

const PATH = (q.get('path') ?? '').split(';').filter(Boolean).map((p) => p.split(',').map(Number))

/** Along the URL's path, `m` metres from its start: x, z, the way it faces. */
function along(m: number): [number, number, number] {
  let left = Math.max(0, m)
  for (let i = 0; i < PATH.length - 1; i++) {
    const [a, b] = [PATH[i], PATH[i + 1]]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (left <= len || i === PATH.length - 2) {
      const k = Math.min(1, left / len)
      return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[0] - a[0], b[1] - a[1])]
    }
    left -= len
  }
  return [PATH[0][0], PATH[0][1], 0]
}
const PATH_LEN = PATH.slice(1).reduce((n, b, i) => n + Math.hypot(b[0] - PATH[i][0], b[1] - PATH[i][1]), 0)

/** Where the Sim is now: the URL's spot, its path, or along the rows done (from the path's side). */
function simAt(share: number): [number, number, number] {
  const at = nums('at', [])
  if (at.length >= 2) return [at[0], at[1], at[2] ?? 0]
  if (PATH.length > 1) return along(share * PATH_LEN)
  const [r0, r1] = nums('rows', [0, 1])
  const done = lerp(r0, r1, share)
  // (A little ahead of the rows done, facing the street: its face and its tool seen.)
  return [FIELD.x + FIELD.w / 2 - FIELD.w * done - 0.4, FIELD.z + FIELD.d / 2 - 1.6 + Math.sin(share * 9) * 0.3, Number(q.get('ry') ?? 0.4)]
}

/**
 * The herd led behind the Sim along its path (&lead=boeufs:4): each beast the game's own (betes.tsx Herd, one in
 * a pen of nothing: it stands at its spot, turned 1.6 rad), a couple of metres apart, following the way.
 */
function LedHerd() {
  const [kind, n] = (q.get('lead') ?? '').split(':')
  const refs = useRef<(THREE.Group | null)[]>([])
  const count = Number(n || 4)
  useEffect(
    () =>
      everyFrame(() => {
        const m = shotShare() * PATH_LEN
        refs.current.forEach((g, i) => {
          if (!g) return
          const [x, z, ry] = along(m - 1.8 - i * 1.5)
          const side = (i % 2 ? 1 : -1) * 0.7
          g.position.set(x + Math.cos(ry) * side, 0, z - Math.sin(ry) * side)
          g.rotation.set(0, ry - 1.6, 0)
        })
      }),
    [],
  )
  if (!kind || PATH.length < 2) return null
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <group key={i} ref={(r) => void (refs.current[i] = r)}>
          <group position={[-0.3, 0, 0]}>
            <Herd kind={kind} n={1} w={0} d={0} seed={0} />
          </group>
        </group>
      ))}
    </>
  )
}

function Rain() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const drops = useMemo(() => Array.from({ length: 900 }, (_, i) => [((i * 37.31) % 100) / 100 - 0.5, ((i * 53.7) % 100) / 100, ((i * 71.9) % 100) / 100 - 0.5] as const), [])
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame(() => {
    const m = ref.current
    if (!m) return
    const t = shotSeconds()
    drops.forEach(([x, y, z], i) => {
      o.position.set(x * 44, (((y * 14 - t * 11) % 14) + 14) % 14, z * 36 - 4)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, drops.length]}>
      <boxGeometry args={[0.03, 0.6, 0.03]} />
      <meshBasicMaterial color="#cfe6ff" transparent opacity={0.55} />
    </instancedMesh>
  )
}

const SKIES: Record<string, { top: string; mid: string; glow: string; fog: string; hemi: [string, string, number]; sun: [string, number] }> = {
  aube: { top: '#3d5a96', mid: '#f3a774', glow: '#ffd9a0', fog: '#e9b08a', hemi: ['#ffe6cc', '#6a5440', 1.25], sun: ['#ffbe8a', 2.1] },
  jour: { top: '#4a8ee0', mid: '#a9d4f5', glow: '#fff4d6', fog: '#cfe3f0', hemi: ['#fff7e6', '#6b5a40', 1.15], sun: ['#fff1d8', 1.4] },
  nord: { top: '#5b93d6', mid: '#d9d2b0', glow: '#fff0c8', fog: '#e4d8b4', hemi: ['#fff3d6', '#7a6440', 1.15], sun: ['#ffe9c0', 1.5] },
  pluie: { top: '#4f5d6b', mid: '#8e9daa', glow: '#b8c4cf', fog: '#9aa8b4', hemi: ['#c9d6e3', '#4a4a40', 0.95], sun: ['#dde6ee', 0.45] },
}

function Plot() {
  const sky = SKIES[SKY === 'jour' && NORTH ? 'nord' : SKY] ?? SKIES.jour
  const dome = useSkyDome()
  useEffect(() => {
    const u = (dome.material as THREE.ShaderMaterial).uniforms
    u.top.value.set(sky.top), u.mid.value.set(sky.mid), u.glow.value.set(sky.glow)
  }, [dome, sky])
  const sim = useRef<THREE.Group>(null)
  useEffect(
    () =>
      everyFrame(() => {
        const s = shotShare()
        setFermeNow(fermeAt(s))
        const [x, z, ry] = simAt(s)
        sim.current?.position.set(x, 0, z)
        sim.current?.rotation.set(0, ry, 0)
      }),
    [],
  )
  useFrame(({ camera }) => dome.position.copy(camera.position))
  const id = ACT ? `ferme-${ACT}` : undefined
  const pose = q.get('pose') ?? fermePose(id) ?? 'idle'
  const tool = (q.get('hold') as FermeTool | null) ?? fermeTool(pose as never)
  // The trees far round the plot (the forest at Gonaté; the karité parkland in the north).
  const trees = useMemo(() => Array.from({ length: 46 }, (_, i) => ({ a: (i / 46) * Math.PI * 2 + (i % 3) * 0.05, r: 34 + ((i * 17) % 23), h: 4 + ((i * 7) % 5), w: 3 + ((i * 11) % 4) })), [])
  return (
    <>
      <primitive object={dome} />
      <fog attach="fog" args={[sky.fog, 30, 150]} />
      <hemisphereLight args={sky.hemi} />
      <directionalLight position={SKY === 'aube' ? [-40, 14, 30] : [18, 30, 22]} intensity={sky.sun[1]} color={sky.sun[0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.09, 0]}>
        <planeGeometry args={[600, 600]} />
        <meshLambertMaterial color={NORTH ? '#a89650' : '#5f8f36'} />
      </mesh>
      {trees.map((t, i) =>
        NORTH && i % 2 ? null : (
          <group key={i} position={[Math.cos(t.a) * t.r, 0, Math.sin(t.a) * t.r - 6]}>
            <mesh position={[0, t.h / 2, 0]}>
              <boxGeometry args={[0.6, t.h, 0.6]} />
              <meshLambertMaterial color="#6e5640" />
            </mesh>
            <mesh position={[0, t.h + 1, 0]}>
              <boxGeometry args={[t.w, NORTH ? 1.6 : 2.6, t.w]} />
              <meshLambertMaterial color={NORTH ? '#6a8a3a' : i % 2 ? '#2f6a30' : '#3c7a36'} />
            </mesh>
          </group>
        ),
      )}
      <FermeLandmark id={ID} night={false} />
      <group ref={sim}>
        <Human look={LOOK} gender="femme" pose={pose as never} speed={1.1} seed={3} full hold={tool ? <FermeOutil what={tool} /> : undefined} />
        {id && <FermeAupres id={id} />}
      </group>
      <LedHerd />
      {SKY === 'pluie' && <Rain />}
      <CamRig
        fallback={(cam) => {
          cam.position.set(4, 7, 12)
          cam.lookAt(FIELD.x, 0.5, FIELD.z)
        }}
      />
    </>
  )
}

function ChampShot() {
  return (
    <div className="absolute inset-0 bg-black">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 48, near: 0.2, far: 9000, position: [4, 7, 12] }}>
        <Plot />
      </Canvas>
    </div>
  )
}

/* ---------- The phone's « Ferme » app ---------- */

let view = structuredClone(VUE) as unknown as FermeView
// The server, answered here: the farm as dumped, and a sale taken off the grenier (the day's cap counted).
;(api as { ferme: unknown }).ferme = async (_id: string, a: FermeAct, body: { product?: string; to?: string } = {}) => {
  if (a === 'vendre' && body.product) {
    const n = view.ferme.grenier?.[body.product] ?? 0
    const p = [...view.cultures, ...view.produits].find((x) => x.id === body.product)
    const price = (body.to === 'coop' ? p?.coop : p?.price) ?? 0
    const sold = Math.min(n, Math.floor(view.left / Math.max(1, price)))
    view = { ...view, left: view.left - sold * price, ferme: { ...view.ferme, grenier: { ...view.ferme.grenier, [body.product]: n - sold } } }
  }
  return { data: view }
}

function AppliShot() {
  const box = useRef<HTMLDivElement>(null)
  const landscape = q.get('__landscape') === '1'
  const [sold, setSold] = useState<string | null>(null)
  useEffect(
    () =>
      everyFrame(() => {
        const b = box.current
        if (!b) return
        // From a (px) to b (px), or to the block titled &to=… (« Le grenier »).
        const [a, z] = nums('scroll', [0, 0])
        const to = q.get('to')
        const el = to ? [...b.querySelectorAll('div')].find((d) => d.textContent?.trim().toLowerCase() === to.toLowerCase()) : undefined
        const end = el ? el.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop - 12 : z
        b.scrollTop = lerp(a, end, smooth(Math.min(1, shotShare() * 1.6)))
      }),
    [],
  )
  // The game's act, as the phone does it: the call, then a word of what came of it.
  const act = async (label: string, _i: string, _k: string, call: () => Promise<{ data?: FermeView }>) => {
    const before = view.left
    await call()
    setSold(`${label} : +${(before - view.left).toLocaleString('fr-FR')} F`)
    return true
  }
  return (
    <div className="absolute inset-0 grid place-items-center" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #ffd8a8 0%, #8fbf5a 45%, #2f6a30 100%)' }}>
      <div className={`flex flex-col overflow-hidden bg-[var(--color-canvas,#fff)] shadow-2xl ${landscape ? 'relative h-[92%] w-[400px] rounded-[30px]' : 'absolute inset-x-0 top-[64px] bottom-0 rounded-t-[28px]'}`}>
        <div className="flex items-center gap-2 px-4 pt-4 pb-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#2f9e44] text-xl">🌱</span>
          <span className="font-display text-[20px] font-extrabold">Ferme</span>
        </div>
        <div ref={box} className="min-h-0 flex-1 overflow-hidden px-3 pb-[60vh]">
          <FermeApp sim={SIM} act={act as never} />
        </div>
        {sold && <div className="absolute inset-x-4 top-16 rounded-2xl bg-[#2b8a3e] px-4 py-3 text-center text-[15px] font-extrabold text-white shadow-xl">✅ {sold}</div>}
      </div>
    </div>
  )
}

/* ---------- The game « le semis en ligne », played by an autopilot ---------- */

function SemisShot() {
  // (The game started with the shot's clock, once frozen: not during the page's load, on the real one.)
  const vc = () => (window as unknown as { __vclock?: { frozen: boolean } }).__vclock
  const [on, setOn] = useState(() => !vc())
  useEffect(() => everyFrame(() => vc()?.frozen && setOn(true)), [])
  useEffect(() => {
    let row = 0
    let last = -99
    const pressed = new Set<string>()
    return everyFrame(() => {
      const g = (globalThis as { __semis?: { st: { x: number; over: boolean } } }).__semis
      if (!g || g.st.over) return
      if (g.st.x < last - 1) row++
      last = g.st.x
      // Over a poquet (ten, 6.4 / 9 apart from -3.2), not yet sown on this row: drop the seed (a sure hand).
      const i = Math.round((g.st.x + 3.2) / (6.4 / 9))
      if (i < 0 || i > 9 || Math.abs(-3.2 + i * (6.4 / 9) - g.st.x) > 0.06 || pressed.has(`${row}:${i}`)) return
      pressed.add(`${row}:${i}`)
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }))
    })
  }, [])
  return (
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,#2b4a2a,#0f1a10)]">
      <JeuMeProvider me={{ look: LOOK, gender: 'femme' }}>
        {on && <SemisJeu crop="mais" onEnd={() => undefined} />}
      </JeuMeProvider>
    </div>
  )
}

export function FermeShot({ scene }: { scene: string }) {
  if (scene === 'ferme-appli') return <AppliShot />
  if (scene === 'ferme-semis') return <SemisShot />
  return <ChampShot />
}
