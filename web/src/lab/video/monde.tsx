import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { MemoryRouter } from 'react-router-dom'
import * as THREE from 'three'
import type { City, Look, Sim, World } from '../../lib/types'
import { freezeWorldTime } from '../../lib/worldClock'
import { Landmark, LANDMARKS } from '../../world3d/open/landmarks'
import { Airport, TakeOff } from '../../world3d/open/airport'
import { GenericAirport } from '../../world3d/open/airportGeneric'
import { localName, type AirportTier, type SignLang } from '../../world3d/open/airportSite'
import { AirportInside } from '../../world3d/interior/AirportInside'
import { SkyDome } from '../../world3d/open/sky'
import { OfflineMap } from '../../components/map/OfflineMap'
import { CIV_BOUNDS, type Bounds, type PinData } from '../../components/map/pins'
import { VELORA } from '../../lib/paysEurope'
import { LUMIO } from '../../lib/paysAsie'
import { Human, FullDetail } from '../../avatar/Human'
import { DEFAULT_LOOK, WORLD_SKIN_TONES, WORLD_HAIRS, WORLD_HAIR_COLORS, HAIR_COLORS, EYE_SHAPES, NOSES, LIPS, BROW_SHAPES, randomLook } from '../../avatar/options'
import { PlainLight } from '../../avatar/Stage'
import { lookAt as countryLookAt, setCountryLook } from '../../world3d/countryStyle'
import { mixAt, setPeoplePlace } from '../../world3d/peoples'
import { useWorld } from '../../store/world'
import { useFeatures } from '../../lib/features'
import { useSession } from '../../store/session'
import { CreateSim } from '../../screens/CreateSim'
import { CamRig, DUR, everyFrame, q, sceneTime, shotSeconds } from './shot'

// « Le tour du monde » and « Les gens du monde » (films monde.json, gens.json): the game's own pieces, staged.
//   scene=lm&ids=a,b,c        landmarks one after the other (equal shares of the shot), each turned round slowly,
//                             its city named on a chip (&night=1); the town's blocks round it
//   scene=plateau             Abidjan's Plateau: the Pyramide, the Tour F and the cathedral along one boulevard (&night=1 dusk)
//   scene=decollage&t=a,b     Félix-Houphouët-Boigny's terminal, an Air Lagune airliner taking off (t: seconds of its roll)
//   scene=aeroports&ids=…     the airports of the world (GenericAirport), their names and signs in the language there
//   scene=hall&city=…         inside one (AirportInside), its board and signs in the language there
//   scene=carte               the world map (OfflineMap), Air Lagune's lines drawn out from Abidjan
//   scene=train&kind=velora|lumio   the high-speed trains running past a landmark
//   scene=teints | coiffures | visages   the Sims' new looks lined up (« persos-monde »)
//   scene=foule&cities=a,b,…  a crowd of each country, one after the other
//   scene=creer&step=n        the game's creator (CreateSim), its world and its updates stood in for by the lab

const night = q.get('night') === '1'
/** The sun going down (the way home): warm light, the sky's dusk. */
const dusk = q.get('dusk') === '1'
const LANDSCAPE = q.get('__landscape') === '1'
const PEOPLE_SCENES = ['teints', 'coiffures', 'visages', 'foule', 'creer']

/* ---------- Shared bits ---------- */

/** The shot's share of a segment: which of n, and how far into it (0..1). */
function segment(n: number) {
  const s = Math.min(0.9999, Math.max(0, shotSeconds() / DUR)) * n
  return { i: Math.floor(s), k: s - Math.floor(s) }
}

/** React state refreshed every image. */
function useTick<T>(f: () => T): T {
  const [v, setV] = useState(f)
  useEffect(() => everyFrame(() => setV(f())), []) // eslint-disable-line react-hooks/exhaustive-deps
  return v
}

/** The city's name, popping in at each cut. */
function CityChip({ name, sub, k }: { name: string; sub?: string; k: number }) {
  const pop = Math.min(1, k * 7)
  const s = 0.85 + 0.15 * (1 - (1 - pop) ** 3)
  return (
    <div className="pointer-events-none absolute inset-x-0 flex justify-center" style={{ top: LANDSCAPE ? '12%' : '17%' }}>
      <div className="rounded-2xl bg-white/95 px-5 py-2 text-center shadow-[0_10px_30px_-10px_rgba(0,0,0,.5)]" style={{ opacity: pop, transform: `scale(${s})` }}>
        <div className="text-[26px] leading-tight font-black text-[#14213d]">{name}</div>
        {sub && <div className="text-[13px] font-extrabold tracking-wide text-[#ff7a00] uppercase">{sub}</div>}
      </div>
    </div>
  )
}

/** A town's blocks round a landmark: rows of plain buildings beyond its own ground, in that town's colours. */
function TownBlocks({ r, colors, tall = 1, seed = 1, behind }: { r: number; colors: string[]; tall?: number; seed?: number; /** Only behind (−z): the camera's side clear. */ behind?: boolean }) {
  const mesh = useMemo(() => {
    let s = seed * 9301 + 49297
    const rnd = () => ((s = (s * 16807) % 2147483647), s / 2147483647)
    const g = new THREE.BoxGeometry(1, 1, 1)
    g.translate(0, 0.5, 0)
    const n = 150
    const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial(), n)
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2
      const d = r * 1.25 + 12 + rnd() * r * 2.4
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d
      // (The street in front, +z, kept clear for the camera.)
      // (and the camera's whole side cone, where it turns round)
      const front = behind ? z > -r * 0.2 : Math.abs(Math.atan2(x, z)) < 0.75
      o.position.set(x, 0, z)
      const w = 10 + rnd() * 14
      o.scale.set(front ? 0 : w, (8 + rnd() * rnd() * 46) * tall, front ? 0 : 10 + rnd() * 14)
      o.rotation.y = Math.round(a / (Math.PI / 2)) * (Math.PI / 2)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, c.set(colors[i % colors.length]))
    }
    return m
  }, [r, colors, tall, seed, behind])
  return <primitive object={mesh} />
}

/** Sky, sun, ground: the street's daylight (or its dusk). */
function Outdoors({ ground = '#cbb38c', far = 3000 }: { ground?: string; far?: number }) {
  return (
    <>
      <SkyDome night={night} dusk={dusk} />
      <fog attach="fog" args={[night ? '#1a2148' : dusk ? '#f0b48a' : '#cfe6f5', far * 0.35, far]} />
      <hemisphereLight args={[night ? '#3a4a8a' : dusk ? '#ffd0a0' : '#ffffff', '#b8a27c', night ? 0.45 : dusk ? 0.9 : 1.15]} />
      <directionalLight position={dusk ? [-200, 40, 120] : [60, 90, 50]} intensity={night ? 0.25 : dusk ? 1.6 : 1.8} color={night ? '#8fa0d0' : dusk ? '#ff9a5a' : '#fff2dc'} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
        <planeGeometry args={[far * 2, far * 2]} />
        <meshLambertMaterial color={ground} />
      </mesh>
    </>
  )
}

/* ---------- The landmarks ---------- */

type Spot = { name: string; sub: string; ground: string; town: string[]; /** Distance and height as shares of its radius, the look-at height, the start angle (0: from its street). */ d?: number; h?: number; ly?: number; a?: number; tall?: number }
const SAND = '#d8c39a'
const GRASS = '#8fb36a'
const STONE = '#b9b4a8'
const WARM = ['#e9d8b8', '#d7b98f', '#f0e4cc', '#c99f6e', '#e6cfa6']
const COOL = ['#c9ccd2', '#a9b0ba', '#dfe2e6', '#8c96a3', '#b7aa98']
const BRIGHT = ['#f4e3c1', '#ffffff', '#f1c7a1', '#a7d3c9', '#f6d58e']
export const SPOTS: Record<string, Spot> = {
  'plateau-pyramide': { name: 'Abidjan', sub: "Côte d'Ivoire · Plateau", ground: SAND, town: BRIGHT },
  'plateau-tour-f': { name: 'Abidjan', sub: "Côte d'Ivoire · Plateau", ground: SAND, town: BRIGHT },
  'plateau-cathedrale': { name: 'Abidjan', sub: "Côte d'Ivoire · Plateau", ground: SAND, town: BRIGHT },
  'ouaga-monument-heros': { name: 'Ouagadougou', sub: 'Burkina Faso', ground: '#d6a777', town: ['#d39a68', '#e0b184', '#c98b5a', '#ead2b0'], d: 0.6 },
  'nyc-empire-state': { name: 'New York', sub: 'États-Unis', ground: STONE, town: COOL, tall: 2.6 },
  'nyc-times-square': { name: 'New York', sub: 'États-Unis', ground: STONE, town: COOL, tall: 2.2 },
  'mtl-oratoire': { name: 'Montréal', sub: 'Canada', ground: GRASS, town: ['#a8553a', '#c9ccd2', '#8c6a4f', '#dcd3c4'] },
  'rio-cristo': { name: 'Rio de Janeiro', sub: 'Brésil', ground: '#5f9a4c', town: BRIGHT },
  'dakar-renaissance': { name: 'Dakar', sub: 'Sénégal', ground: SAND, town: BRIGHT },
  'gizeh-kheops': { name: 'Le Caire', sub: 'Égypte · Gizeh', ground: '#e2c48e', town: WARM, d: 1.6, h: 0.5 },
  'gizeh-sphinx': { name: 'Le Caire', sub: 'Égypte · Gizeh', ground: '#e2c48e', town: WARM },
  'paris-tour-eiffel': { name: 'Paris', sub: 'France', ground: GRASS, town: ['#efe6d2', '#e4d8bf', '#d9cdb3', '#f3ecdc'] },
  'ldn-big-ben': { name: 'Londres', sub: 'Royaume-Uni', ground: STONE, town: ['#c9b48a', '#a8553a', '#d8cba8', '#9a8f80'] },
  'rome-colisee': { name: 'Rome', sub: 'Italie', ground: '#c9b48a', town: ['#e3b27a', '#d79a62', '#efd2a6', '#c98a5a'] },
  'dxb-burj-khalifa': { name: 'Dubaï', sub: 'Émirats arabes unis', ground: '#e6d1a5', town: ['#dfe2e6', '#a9c4d8', '#f0e4cc', '#8fb3c9'], tall: 2.2 },
  'tokyo-croisement': { name: 'Tokyo', sub: 'Japon', ground: STONE, town: COOL, tall: 1.6 },
  'tokyo-sensoji': { name: 'Tokyo', sub: 'Japon', ground: STONE, town: COOL },
  'syd-opera': { name: 'Sydney', sub: 'Australie', ground: '#2f78b5', town: BRIGHT, d: 1.3, h: 0.8, a: 0.7 },
  'pekin-cite-interdite': { name: 'Pékin', sub: 'Chine', ground: STONE, town: ['#b03a2e', '#d9b25e', '#c9ccd2'] },
  'delhi-india-gate': { name: 'New Delhi', sub: 'Inde', ground: GRASS, town: WARM },
  'mumbai-gateway': { name: 'Mumbai', sub: 'Inde', ground: STONE, town: WARM },
  'bkk-wat-arun': { name: 'Bangkok', sub: 'Thaïlande', ground: STONE, town: BRIGHT },
  'athenes-acropole': { name: 'Athènes', sub: 'Grèce', ground: '#c9b48a', town: BRIGHT },
  'bcn-eixample-sagrada': { name: 'Barcelone', sub: 'Espagne', ground: STONE, town: WARM },
  'cdmx-angel': { name: 'Mexico', sub: 'Mexique', ground: STONE, town: BRIGHT },
  'toronto-tour-cn': { name: 'Toronto', sub: 'Canada', ground: STONE, town: COOL, tall: 2 },
}

/** One landmark turned round slowly over its share of the shot (k: 0..1), framed by its own size (its blocks' box). */
function LandmarkCam({ id, k, model }: { id: string; k: () => number; model: React.RefObject<THREE.Group | null> }) {
  const sp = SPOTS[id] ?? ({} as Spot)
  const r = LANDMARKS[id] ?? 50
  const fit = useRef<{ h: number; d: number } | null>(null)
  useFrame(({ camera }) => {
    const cam = camera as THREE.PerspectiveCamera
    // (Measured over its first images: a landmark's blocks can still be coming in; the camera keeps to the largest.
    // Not later: what moves round it, birds and lights, would push the camera back.)
    if (model.current && (!fit.current || k() < 0.15)) {
      const b = new THREE.Box3().setFromObject(model.current)
      const h = Math.max(8, b.max.y)
      const t = Math.tan((cam.fov * Math.PI) / 360)
      // Its height in the frame (two thirds of it), and its width in a share of the screen's.
      const d = Math.max((h * 0.62) / t, (r * 0.75) / (t * Math.max(cam.aspect, 0.56)))
      if (!fit.current || d > fit.current.d) fit.current = { h, d }
    }
    const f = fit.current ?? { h: r, d: r * 2 }
    // (Wider in landscape: the town round it fills the sides, the landmark can come closer.)
    const d = f.d * (sp.d ?? 1) * (LANDSCAPE ? 0.72 : 1)
    const a = (sp.a ?? 0) - 0.35 + k() * 0.7
    const y = f.h * (sp.h ?? 0.32)
    cam.position.set(Math.sin(a) * d, y, Math.cos(a) * d)
    cam.lookAt(0, sp.ly ?? f.h * 0.42, 0)
  })
  return null
}

function LmModel({ id, show, i, n }: { id: string; show: boolean; i: number; n: number }) {
  const model = useRef<THREE.Group>(null)
  return (
    <group visible={show}>
      <group ref={model}>
        <Landmark id={id} night={night} />
      </group>
      <TownBlocks r={LANDMARKS[id] ?? 50} colors={SPOTS[id]?.town ?? WARM} tall={SPOTS[id]?.tall} seed={i + 2} />
      {show && <LandmarkCam id={id} model={model} k={() => segment(n).k} />}
    </group>
  )
}

function LmShot() {
  const ids = (q.get('ids') ?? 'paris-tour-eiffel').split(',')
  const seg = useTick(() => segment(ids.length))
  const id = ids[seg.i]
  const sp = SPOTS[id]
  return (
    <div className="absolute inset-0 bg-[#a9d3f0]">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 50, near: 1, far: 9000, position: [0, 60, 160] }}>
        <Outdoors ground={sp?.ground} />
        {/* Every landmark of the shot mounted from the start (their models loaded before the clock runs), one shown. */}
        {ids.map((x, i) => (
          <LmModel key={x} id={x} show={i === seg.i} i={i} n={ids.length} />
        ))}
      </Canvas>
      {sp && q.get('chip') !== '0' && <CityChip name={sp.name} sub={sp.sub} k={seg.k} />}
    </div>
  )
}

/* ---------- Abidjan's Plateau ---------- */

const PLATEAU: [string, number, number, number][] = [
  // id, x, z, turn
  ['plateau-pyramide', -120, 10, 0],
  ['plateau-tour-f', 0, -30, 0],
  ['plateau-cathedrale', 150, 10, 0],
]

function PlateauShot() {
  return (
    <div className="absolute inset-0 bg-[#a9d3f0]">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 50, near: 1, far: 9000, position: [-200, 40, 160] }}>
        <Outdoors ground={SAND} />
        {PLATEAU.map(([id, x, z, r]) => (
          <group key={id} position={[x, 0, z]} rotation={[0, r, 0]}>
            <Landmark id={id} night={night} />
          </group>
        ))}
        {/* The boulevard in front, the towers behind */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 70]}>
          <planeGeometry args={[900, 14]} />
          <meshLambertMaterial color="#55585e" />
        </mesh>
        <group position={[0, 0, -40]}>
          <TownBlocks r={150} colors={['#f4f1ea', '#cfe3ee', '#e8e1d2', '#9fc3d9', '#ffffff']} tall={2.4} seed={7} behind />
        </group>
        <CamRig fallback={(cam) => (cam.position.set(-220, 50, 170), cam.lookAt(0, 30, 0))} />
      </Canvas>
      {q.get('chip') !== '0' && <CityChip name="Abidjan" sub="Le Plateau" k={useTick(() => shotSeconds())} />}
    </div>
  )
}

/* ---------- The take-off from Abidjan ---------- */

/** The runway behind the terminal (3 km, west to east), its markings. */
const RUNWAY: [number, number][] = [
  [-1500, -230],
  [1500, -230],
]

/** Where TakeOff (world3d/open/airport.tsx) has its plane at t seconds of its roll, down RUNWAY: x, height. */
function planeAt(t: number) {
  const L = RUNWAY[1][0] - RUNWAY[0][0]
  const [ROLL, acc] = [30, 2.6]
  const d = t < ROLL ? 0.5 * acc * t * t : 0.5 * acc * ROLL * ROLL + acc * ROLL * (t - ROLL)
  return { x: RUNWAY[0][0] + d, y: Math.max(0, d - L * 0.7) * 0.18 }
}

/** Alongside the plane on the far side of the runway, the terminal behind it; then it climbs away. */
function Chase() {
  useFrame(({ camera }) => {
    const p = planeAt(sceneTime())
    const lag = planeAt(sceneTime() - 1.2)
    camera.position.set(lag.x - 20, 5 + lag.y * 0.85, RUNWAY[0][1] - 48)
    camera.lookAt(p.x + 6, p.y + 3, RUNWAY[0][1] + 10)
  })
  return null
}

function DecollageShot() {
  useEffect(() => everyFrame(() => freezeWorldTime(sceneTime())), [])
  freezeWorldTime(sceneTime())
  return (
    <div className="absolute inset-0 bg-[#a9d3f0]">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 50, near: 1, far: 12000, position: [500, 20, -100] }}>
        <Outdoors ground="#7fa35a" far={6000} />
        <Airport night={night} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, -230]}>
          <planeGeometry args={[3100, 46]} />
          <meshLambertMaterial color="#3f4247" />
        </mesh>
        {[...Array(60)].map((_, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-1475 + i * 50, 0.06, -230]}>
            <planeGeometry args={[24, 1]} />
            <meshBasicMaterial color="#f2f2f2" />
          </mesh>
        ))}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -140]}>
          <planeGeometry args={[400, 120]} />
          <meshLambertMaterial color="#8d8a84" />
        </mesh>
        <TakeOff runways={[RUNWAY]} />
        {q.get('cam') ? <CamRig /> : <Chase />}
      </Canvas>
    </div>
  )
}

/* ---------- The airports of the world ---------- */

type Abroad = { city: string; sub: string; fr: string; lang: SignLang; tier: AirportTier; ground: string }
const AIRPORTS_SHOWN: Record<string, Abroad> = {
  'new-york': { city: 'New York', sub: 'Signes en anglais', fr: 'Aéroport international John-F.-Kennedy de New York', lang: 'en', tier: 'hub', ground: '#8fa07a' },
  'sao-paulo': { city: 'São Paulo', sub: 'Signes en portugais', fr: 'Aéroport international de São Paulo-Guarulhos', lang: 'pt', tier: 'hub', ground: '#7fa35a' },
  mexico: { city: 'Mexico', sub: 'Signes en espagnol', fr: 'Aéroport international Benito-Juárez de Mexico', lang: 'es', tier: 'major', ground: '#b9a77a' },
  londres: { city: 'Londres', sub: 'Signes en anglais', fr: 'Aéroport de Londres-Heathrow', lang: 'en', tier: 'hub', ground: '#7fa35a' },
  madrid: { city: 'Madrid', sub: 'Signes en espagnol', fr: 'Aéroport Adolfo-Suárez de Madrid-Barajas', lang: 'es', tier: 'hub', ground: '#c9b48a' },
  ouagadougou: { city: 'Ouagadougou', sub: 'Burkina Faso', fr: 'Aéroport international de Ouagadougou', lang: 'fr', tier: 'major', ground: '#d6a777' },
}

function AirportCam({ k, L }: { k: () => number; L: number }) {
  useFrame(({ camera }) => {
    const s = k()
    // Three quarters from the left: the name runs away along the front, its signs under it.
    camera.position.set(-L * 0.45 + s * L * 0.1, 9 + s * 3, L * (LANDSCAPE ? 0.3 : 0.36) + s * L * 0.06)
    camera.lookAt(L * 0.02, 9, 0)
  })
  return null
}

function AeroportsShot() {
  const ids = (q.get('ids') ?? 'new-york').split(',')
  const seg = useTick(() => segment(ids.length))
  const a = AIRPORTS_SHOWN[ids[seg.i]]
  return (
    <div className="absolute inset-0 bg-[#a9d3f0]">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 50, near: 1, far: 9000, position: [0, 20, 200] }}>
        <Outdoors ground={a ? '#8d8a84' : undefined} />
        {ids.map((x, i) => {
          const it = AIRPORTS_SHOWN[x]
          return (
            <group key={x} visible={i === seg.i}>
              <GenericAirport tier={it.tier} lang={it.lang} name={localName(it.fr, it.lang)} night={night} runway={[[-900, -260], [900, -260]]} />
              {i === seg.i && <AirportCam L={it.tier === 'hub' ? 200 : 150} k={() => segment(ids.length).k} />}
            </group>
          )
        })}
      </Canvas>
      {a && <CityChip name={a.city} sub={a.sub} k={seg.k} />}
    </div>
  )
}

/** Inside: the board and the signs in the language there (AirportInside, its own camera). */
const HALLS: Record<string, { name: string; lang: SignLang; lat: number; lng: number; to: string[] }> = {
  'new-york': { name: 'John F. Kennedy International Airport', lang: 'en', lat: 40.64, lng: -73.78, to: ['Abidjan', 'Montréal', 'Los Angeles', 'Chicago', 'Mexico', 'Toronto'] },
  'sao-paulo': { name: 'Aeroporto Internacional de São Paulo Guarulhos', lang: 'pt', lat: -23.43, lng: -46.47, to: ['Abidjan', 'Rio de Janeiro', 'Lisbonne', 'Buenos Aires', 'Lima', 'Bogota'] },
  madrid: { name: 'Aeropuerto Adolfo Suárez Madrid-Barajas', lang: 'es', lat: 40.49, lng: -3.57, to: ['Abidjan', 'Paris', 'Rome', 'Londres', 'Mexico', 'Dakar'] },
}

function HallShot() {
  const h = HALLS[q.get('city') ?? 'new-york'] ?? HALLS['new-york']
  freezeWorldTime(Number(q.get('wt') ?? 36000))
  const sim = useMemo(() => ({ id: 'video', firstName: 'Awa', gender: 'femme', look: randomLook('femme', () => 0.42, null), gameMinutes: 610 }) as unknown as Sim, [])
  return (
    <div className="absolute inset-0">
      <AirportInside sim={sim} name={h.name} flights={h.to.map((toName) => ({ toName })) as never} roam night={false} stage="adulte" lang={h.lang} at={{ lat: h.lat, lng: h.lng }} />
    </div>
  )
}

/* ---------- The world map and Air Lagune's lines ---------- */

const HOME = { lat: 5.26, lng: -3.93 }
const LINES: [string, number, number][] = [
  ['Ouagadougou', 12.37, -1.52],
  ['Dakar', 14.69, -17.44],
  ['Lagos', 6.52, 3.38],
  ['Le Caire', 30.04, 31.24],
  ['Johannesburg', -26.2, 28.05],
  ['Paris', 48.86, 2.35],
  ['Londres', 51.51, -0.13],
  ['Rome', 41.9, 12.5],
  ['Madrid', 40.42, -3.7],
  ['New York', 40.71, -74.0],
  ['Montréal', 45.5, -73.57],
  ['Mexico', 19.43, -99.13],
  ['Rio', -22.9, -43.2],
  ['São Paulo', -23.55, -46.63],
  ['Dubaï', 25.2, 55.27],
  ['Mumbai', 19.08, 72.88],
  ['Pékin', 39.9, 116.4],
  ['Tokyo', 35.68, 139.69],
  ['Sydney', -33.87, 151.21],
]
const WORLD: Bounds = LANDSCAPE ? [-105, -38, 155, 56] : [-62, -30, 62, 54]
const PAD = { top: 40, bottom: 40, left: 10, right: 10 }

/** OfflineMap's projection (components/map/OfflineMap.tsx): a degree is 1000 units from CIV_BOUNDS' corner, fit to the screen. */
function fitView(b: Bounds, w: number, h: number) {
  const K = 1000
  const W = (lng: number) => (lng - CIV_BOUNDS[0]) * K
  const H = (lat: number) => (CIV_BOUNDS[3] - lat) * K
  const iw = Math.max(w - PAD.left - PAD.right, 80)
  const ih = Math.max(h - PAD.top - PAD.bottom, 80)
  const [x0, y0, x1, y1] = [W(b[0]), H(b[3]), W(b[2]), H(b[1])]
  const s = Math.min(iw / (x1 - x0), ih / (y1 - y0))
  const tx = PAD.left + (iw - (x1 - x0) * s) / 2 - x0 * s
  const ty = PAD.top + (ih - (y1 - y0) * s) / 2 - y0 * s
  return (lng: number, lat: number): [number, number] => [W(lng) * s + tx, H(lat) * s + ty]
}

function CarteShot() {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  useEffect(() => setSize({ w: box.current!.clientWidth, h: box.current!.clientHeight }), [])
  const s = useTick(() => shotSeconds() / DUR)
  const pins = useMemo<PinData[]>(() => [{ id: 'abidjan', lat: HOME.lat, lng: HOME.lng, label: 'Abidjan', variant: 'city', home: true }, ...LINES.map(([label, lat, lng]) => ({ id: label, lat, lng, label, variant: 'city' as const }))], [])
  const at = size ? fitView(WORLD, size.w, size.h) : null
  // The camera (the bounds) stays put: the push comes from the film script.
  const camera = useMemo(() => ({ bounds: WORLD, key: 1 }), [])
  return (
    <div ref={box} className="absolute inset-0 overflow-hidden">
      <OfflineMap pins={pins} camera={camera} night={false} sim={null} padding={PAD} />
      {at && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full" style={{ zIndex: 5 }}>
          {LINES.map(([name, lat, lng], i) => {
            const [x0, y0] = at(HOME.lng, HOME.lat)
            const [x1, y1] = at(lng, lat)
            // Each line drawn out in turn, bent like a great circle seen on a flat map.
            const mx = (x0 + x1) / 2
            const my = (y0 + y1) / 2 - Math.hypot(x1 - x0, y1 - y0) * 0.22
            const start = (i / LINES.length) * 0.55
            const k = Math.min(1, Math.max(0, (s - start) / 0.25))
            const len = 1000
            const p = Math.max(0, Math.min(1, (s - start) / 0.35))
            const bx = (1 - p) ** 2 * x0 + 2 * (1 - p) * p * mx + p * p * x1
            const by = (1 - p) ** 2 * y0 + 2 * (1 - p) * p * my + p * p * y1
            return (
              <g key={name}>
                <path d={`M${x0} ${y0} Q${mx} ${my} ${x1} ${y1}`} fill="none" stroke="#ff7a00" strokeWidth={3} strokeLinecap="round" pathLength={len} strokeDasharray={len} strokeDashoffset={len * (1 - k)} opacity={0.95} />
                {p > 0 && p < 1 && (
                  <g transform={`translate(${bx} ${by})`}>
                    <circle r={5} fill="#fff" stroke="#ff7a00" strokeWidth={2} />
                  </g>
                )}
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}

/* ---------- The high-speed trains ---------- */

/** A high-speed trainset in blocks: a long nose at each end, its band of windows, its line's colours. */
function Trainset({ color, trim, cars = 7 }: { color: string; trim: string; cars?: number }) {
  const m = useMemo(() => ({ body: new THREE.MeshLambertMaterial({ color: '#f4f5f7' }), livery: new THREE.MeshLambertMaterial({ color }), trim: new THREE.MeshLambertMaterial({ color: trim }), glass: new THREE.MeshLambertMaterial({ color: '#1d2a3a', emissive: '#334a66', emissiveIntensity: 0.3 }), dark: new THREE.MeshLambertMaterial({ color: '#2b2d31' }) }), [color, trim])
  const CAR = 26
  return (
    <group>
      {[...Array(cars)].map((_, i) => {
        const x = -i * (CAR + 0.8)
        const head = i === 0
        const tail = i === cars - 1
        return (
          <group key={i} position={[x, 0, 0]}>
            <mesh position={[0, 2.5, 0]} material={m.body}>
              <boxGeometry args={[CAR, 3.4, 3.2]} />
            </mesh>
            <mesh position={[0, 1.35, 0]} material={m.livery}>
              <boxGeometry args={[CAR + 0.02, 1.1, 3.24]} />
            </mesh>
            <mesh position={[0, 3.0, 0]} material={m.glass}>
              <boxGeometry args={[CAR - 2, 0.8, 3.26]} />
            </mesh>
            <mesh position={[0, 2.35, 0]} material={m.trim}>
              <boxGeometry args={[CAR + 0.02, 0.25, 3.26]} />
            </mesh>
            <mesh position={[0, 4.35, 0]} material={m.livery}>
              <boxGeometry args={[CAR - 1, 0.3, 2.6]} />
            </mesh>
            <mesh position={[0, 0.45, 0]} material={m.dark}>
              <boxGeometry args={[CAR - 2, 0.9, 2.6]} />
            </mesh>
            {(head || tail) && (
              <group position={[head ? CAR / 2 : -CAR / 2, 0, 0]} scale={[head ? 1 : -1, 1, 1]}>
                {[0, 1, 2, 3, 4].map((j) => (
                  <mesh key={j} position={[1 + j * 1.6, 2.2 - j * 0.28, 0]} material={j < 2 ? m.glass : m.livery}>
                    <boxGeometry args={[1.6, 3.4 - j * 0.6, 3.2 - j * 0.35]} />
                  </mesh>
                ))}
                <mesh position={[8.6, 1.1, 0]} material={m.trim}>
                  <boxGeometry args={[0.8, 0.7, 1.6]} />
                </mesh>
              </group>
            )}
          </group>
        )
      })}
    </group>
  )
}

const TRAINS: Record<string, { name: string; sub: string; color: string; trim: string; lm: string; ground: string; town: string[] }> = {
  velora: { name: 'Velora', sub: 'Paris → Bruxelles · Europe', color: VELORA, trim: '#f2c14b', lm: 'paris-tour-eiffel', ground: GRASS, town: ['#efe6d2', '#e4d8bf', '#d9cdb3'] },
  lumio: { name: 'Lumio', sub: 'Tokyo → Kyoto · Japon', color: LUMIO, trim: '#ffffff', lm: 'tokyo-sensoji', ground: GRASS, town: COOL },
}

function TrainRun({ cars }: { cars: number }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    // From the left to well past the right: the head at sceneTime() metres.
    if (g.current) g.current.position.x = sceneTime()
  })
  return (
    <group ref={g} position={[0, 0.6, 0]}>
      <Trainset {...TRAINS[q.get('kind') ?? 'velora']} cars={cars} />
    </group>
  )
}

function TrainShot() {
  const t = TRAINS[q.get('kind') ?? 'velora'] ?? TRAINS.velora
  const k = useTick(() => shotSeconds())
  return (
    <div className="absolute inset-0 bg-[#a9d3f0]">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 50, near: 0.5, far: 9000, position: [30, 6, 40] }}>
        <Outdoors ground={t.ground} />
        {/* The line: ballast, sleepers, two rails */}
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[4000, 0.4, 6]} />
          <meshLambertMaterial color="#8d877c" />
        </mesh>
        {[-0.75, 0.75].map((z) => (
          <mesh key={z} position={[0, 0.5, z]}>
            <boxGeometry args={[4000, 0.2, 0.15]} />
            <meshLambertMaterial color="#c9ccd2" />
          </mesh>
        ))}
        {/* The catenary's masts */}
        {[...Array(40)].map((_, i) => (
          <mesh key={i} position={[-1000 + i * 50, 4, -4]}>
            <boxGeometry args={[0.35, 8, 0.35]} />
            <meshLambertMaterial color="#6b7078" />
          </mesh>
        ))}
        <mesh position={[0, 6.6, 0]}>
          <boxGeometry args={[4000, 0.06, 0.06]} />
          <meshBasicMaterial color="#3a3d42" />
        </mesh>
        <TrainRun cars={7} />
        <group position={[-190, 0, -400]}>
          <Landmark id={t.lm} night={night} />
          <TownBlocks r={LANDMARKS[t.lm] ?? 60} colors={t.town} seed={5} behind />
        </group>
        <CamRig fallback={(cam) => (cam.position.set(30, 5, 38), cam.lookAt(0, 5, -20))} />
      </Canvas>
      <CityChip name={t.name} sub={t.sub} k={k / 2} />
    </div>
  )
}

/* ---------- « Les gens du monde »: the looks lined up ---------- */

const BASE: Look = { ...DEFAULT_LOOK, outfit: 'casual', accessory: 'none', pattern: 'losanges' }
const OUTFIT_COLS = ['#2a6cf0', '#d6336c', '#00a862', '#f2b705', '#7b5cff', '#ff7a00', '#0f9d8a', '#7a1f3d']

/** A row of Sims, the camera sliding along it. */
function Lineup({ people, step = 0.95, across, y = 1.0 }: { people: { look: Look; gender: 'femme' | 'homme' }[]; step?: number; /** Metres seen across a phone's screen (more in landscape). */ across: number; /** The height looked at. */ y?: number }) {
  const w = (people.length - 1) * step
  const seen = across * (LANDSCAPE ? 2.4 : 1)
  function Slide() {
    useFrame(({ camera }) => {
      const o = camera as THREE.OrthographicCamera
      const z = (o.right - o.left) / seen
      if (Math.abs(o.zoom - z) > 1e-3) (o.zoom = z, o.updateProjectionMatrix())
      const s = Math.min(1, Math.max(0, shotSeconds() / DUR))
      const e = s * s * (3 - 2 * s)
      const span = Math.max(0, w - seen + step)
      camera.position.set(-span / 2 + e * span, y + 0.25, 10)
      camera.lookAt(-span / 2 + e * span, y, 0)
    })
    return null
  }
  return (
    <Canvas dpr={[1, 1.5]} orthographic camera={{ position: [0, 1.2, 10], zoom: 100 }} gl={{ antialias: true, alpha: true }}>
      <PlainLight />
      <FullDetail.Provider value>
        {people.map((p, i) => (
          <group key={i} position={[i * step - w / 2, 0, 0]} rotation={[0, 0.35, 0]}>
            <Human look={p.look} gender={p.gender} pose="idle" seed={i} />
          </group>
        ))}
      </FullDetail.Provider>
      <Slide />
    </Canvas>
  )
}

const ALL_SKINS = [...WORLD_SKIN_TONES].sort((a, b) => lum(b) - lum(a))
function lum(hex: string) {
  const c = new THREE.Color(hex)
  return c.r * 0.3 + c.g * 0.59 + c.b * 0.11
}

function Backdrop({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <div className="absolute inset-0" style={{ background: 'linear-gradient(#fff3e0, #ffd8a8)' }}>
      {children}
      {title && <CityChip name={title} k={1} />}
    </div>
  )
}

function TeintsShot() {
  // Every skin tone of the creator, the world's 22 among them, fair to deep.
  const people = useMemo(() => ALL_SKINS.map((skin, i) => ({ gender: (i % 2 ? 'homme' : 'femme') as 'femme' | 'homme', look: { ...BASE, skin, hair: i % 2 ? 'short' : 'braids', outfitColor: OUTFIT_COLS[i % OUTFIT_COLS.length] } as Look })), [])
  return (
    <Backdrop title={q.get('chip') === '0' ? undefined : `${WORLD_SKIN_TONES.length} nouveaux teints`}>
      <Lineup people={people} across={3.6} step={0.9} />
    </Backdrop>
  )
}

function CoiffuresShot() {
  // The world's hairdos (the hijab and the Sikh turban among them), in every hair colour.
  const colors = [...WORLD_HAIR_COLORS, ...HAIR_COLORS]
  const skins = ['#f3cfc0', '#c99a6b', '#6e4024', '#e8c49b', '#a8734a', '#f6d5b4', '#583119', '#d9b084']
  const people = useMemo(
    () =>
      WORLD_HAIRS.filter((h) => !q.get('only') || q.get('only')!.split(',').includes(h.id)).map((h, i) => {
        const gender: 'femme' | 'homme' = h.id === 'turban' || h.id === 'buzz' || h.id === 'man-bun' || h.id === 'raie-cote' ? 'homme' : 'femme'
        return { gender, look: { ...BASE, hair: h.id, hairColor: colors[(i * 3) % colors.length], skin: skins[i % skins.length], outfitColor: OUTFIT_COLS[i % OUTFIT_COLS.length], wrapColor: h.id === 'turban' ? '#1c3f94' : h.id === 'hijab' ? '#7a1f3d' : '', beard: h.id === 'turban' ? 'full' : 'none' } as Look }
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  )
  return (
    <Backdrop title={q.get('chip') === '0' ? undefined : 'Coiffures du monde'}>
      <Lineup people={people} across={q.get('only') ? 2.3 : 3.3} step={0.95} y={q.get('only') ? 1.3 : 1} />
    </Backdrop>
  )
}

function VisagesShot() {
  // The face's new features: eye shapes, noses, lips, brows, freckles, on many faces.
  const skins = ['#f8dcc8', '#e8c49b', '#8c5a3a', '#c48a5e', '#f3d7b6', '#4a2814', '#e0b88f', '#a0673f', '#fbe7da', '#7e5034']
  const people = useMemo(
    () =>
      [...Array(10)].map((_, i) => {
        const gender: 'femme' | 'homme' = i % 2 ? 'homme' : 'femme'
        const hair = ['lisse-long', 'buzz', 'boucles-afro', 'raie-cote', 'carre-frange', 'man-bun', 'tresse-lisse', 'ondule', 'chignon-top', 'boucle'][i]
        return { gender, look: { ...BASE, skin: skins[i], hair, hairColor: [...WORLD_HAIR_COLORS, ...HAIR_COLORS][(i * 5) % 22], eyeShape: EYE_SHAPES[i % EYE_SHAPES.length].id, nose: NOSES[(i + 1) % NOSES.length].id, lips: LIPS[(i + 2) % LIPS.length].id, brows: BROW_SHAPES[i % BROW_SHAPES.length].id, freckles: i === 0 || i === 8 ? 'legeres' : '', outfitColor: OUTFIT_COLS[i % OUTFIT_COLS.length] } as Look }
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  )
  return (
    <Backdrop title={q.get('chip') === '0' ? undefined : 'Des visages variés'}>
      <Lineup people={people} across={1.8} step={0.8} y={1.62} />
    </Backdrop>
  )
}

/* ---------- Crowds ---------- */

const CROWDS: Record<string, { name: string; sub: string; lat: number; lng: number; commune?: string; country: string; ground: string }> = {
  abidjan: { name: 'Abidjan', sub: "Côte d'Ivoire", lat: 5.32, lng: -4.02, country: 'ci', ground: '#d8c8ad' },
  tokyo: { name: 'Tokyo', sub: 'Japon', lat: 35.68, lng: 139.69, country: 'jp', ground: '#b9b4a8' },
  paris: { name: 'Paris', sub: 'Barbès', lat: 48.884, lng: 2.35, commune: 'paris-barbes', country: 'fr', ground: '#c9c3b6' },
  'new-york': { name: 'New York', sub: 'États-Unis', lat: 40.71, lng: -74.0, country: 'us', ground: '#b9b4a8' },
  mumbai: { name: 'Mumbai', sub: 'Inde', lat: 19.08, lng: 72.88, country: 'in', ground: '#d8c39a' },
  dubai: { name: 'Dubaï', sub: 'Émirats arabes unis', lat: 25.2, lng: 55.27, country: 'ae', ground: '#e6d1a5' },
  stockholm: { name: 'Stockholm', sub: 'Suède', lat: 59.33, lng: 18.07, country: 'se', ground: '#c9ccd2' },
  'sao-paulo': { name: 'São Paulo', sub: 'Brésil', lat: -23.55, lng: -46.63, country: 'br', ground: '#c9c3b6' },
  dakar: { name: 'Dakar', sub: 'Sénégal', lat: 14.69, lng: -17.44, country: 'sn', ground: '#d8c39a' },
}

const CROWD_TOWN: Record<string, string[]> = { tokyo: COOL, paris: ['#efe6d2', '#e4d8bf', '#d9cdb3', '#f3ecdc'], 'new-york': ['#a8553a', '#c9ccd2', '#8c6a4f', '#dcd3c4'], mumbai: WARM, dubai: ['#dfe2e6', '#a9c4d8', '#f0e4cc'], dakar: BRIGHT, abidjan: BRIGHT, stockholm: ['#e3b27a', '#c9ccd2', '#efd2a6'], 'sao-paulo': BRIGHT }

function crowdOf(id: string) {
  const c = CROWDS[id]
  setCountryLook(countryLookAt(c.lat, c.lng))
  setPeoplePlace(c.lat, c.lng, c.commune ?? '')
  const mix = mixAt(c.country, c.commune ?? '', c.lat, c.lng)
  let s = 7 + id.length * 31
  const rnd = () => ((s = (s * 16807) % 2147483647), s / 2147483647)
  return [...Array(40)].map((_, i) => {
    const gender: 'femme' | 'homme' = rnd() < 0.5 ? 'femme' : 'homme'
    let n = 100 + i * 7 + id.length
    const r2 = () => ((n = (n * 16807) % 2147483647), n / 2147483647)
    return { gender, look: randomLook(gender, r2, mix), x: (rnd() - 0.5) * 24, z: -4 + rnd() * 7, dir: rnd() < 0.5 ? 1 : -1, speed: 0.9 + rnd() * 0.6 }
  })
}

function CrowdWalk({ p, seed }: { p: { gender: 'femme' | 'homme'; look: Look; x: number; z: number; dir: number; speed: number }; seed: number }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!g.current) return
    const t = shotSeconds()
    g.current.position.set(((p.x + p.dir * p.speed * t + 12) % 24 + 24) % 24 - 12, 0, p.z)
    g.current.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2
  })
  return (
    <group ref={g}>
      <Human look={p.look} gender={p.gender} pose="walk" seed={seed} speed={p.speed} />
    </group>
  )
}

function FouleShot() {
  const ids = (q.get('cities') ?? 'tokyo').split(',')
  const seg = useTick(() => segment(ids.length))
  // Each country's crowd drawn as the street would draw it (its look set first: clothes, people).
  const crowds = useMemo(() => ids.map((id) => crowdOf(id)), []) // eslint-disable-line react-hooks/exhaustive-deps
  const c = CROWDS[ids[seg.i]]
  function Cam() {
    useFrame(({ camera }) => {
      const k = segment(ids.length).k
      camera.position.set(-2 + k * 4, 2.6, LANDSCAPE ? 8.5 : 9.5)
      camera.lookAt(-0.6 + k * 1.2, 1.1, 0)
    })
    return null
  }
  return (
    <div className="absolute inset-0 bg-[#9fd8f5]">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 45, position: [0, 4, 14] }}>
        <color attach="background" args={['#9fd8f5']} />
        <hemisphereLight args={['#ffffff', '#c9a46b', 1.15]} />
        <directionalLight position={[25, 40, 15]} intensity={1.6} color="#fff4e0" />
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[200, 200]} />
          <meshLambertMaterial color={c?.ground ?? '#d8c8ad'} />
        </mesh>
        <group position={[0, 0, -10]}>
          <TownBlocks r={6} colors={CROWD_TOWN[ids[seg.i]] ?? BRIGHT} tall={0.8} seed={3} behind />
        </group>
        {crowds.map((list, i) => (
          <group key={i} visible={i === seg.i}>
            {list.map((p, j) => (
              <CrowdWalk key={j} p={p} seed={j} />
            ))}
          </group>
        ))}
        <Cam />
      </Canvas>
      {c && <CityChip name={c.name} sub={c.sub} k={seg.k} />}
    </div>
  )
}

/* ---------- The creator ---------- */

// The game's creator screen as it is, the server stood in for: a small world (Abidjan and a few cities abroad),
// a signed-in player, every update open (the features asked of the server answered here).
// The people's scenes: every update open (« persos-monde »'s hairdos, faces and peoples drawn as the game draws them).
const realFetch = window.fetch.bind(window)
if (PEOPLE_SCENES.includes(q.get('scene') ?? ''))
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input)
    if (url.endsWith('/features')) return Promise.resolve(new Response(JSON.stringify({ closed: [], interactions: [], keys: [], new: [], game: true }), { headers: { 'content-type': 'application/json' } }))
    return realFetch(input, init)
  }
if (q.get('scene') === 'creer') {
  const commune = (id: string, name: string) => ({ id, name, places: [] })
  const city = (id: string, name: string, country: string, lat: number, lng: number, communes: [string, string][]) => ({ id, name, country, lat, lng, communes: communes.map(([a, b]) => commune(a, b)) }) as unknown as City
  useWorld.setState({
    world: {
      cities: [city('abidjan', 'Abidjan', 'ci', 5.345, -4.024, [['yopougon', 'Yopougon'], ['cocody', 'Cocody'], ['plateau', 'Plateau']]), city('tokyo', 'Tokyo', 'jp', 35.68, 139.69, [['tokyo-shibuya', 'Shibuya']]), city('paris', 'Paris', 'fr', 48.86, 2.35, [['paris-barbes', 'Barbès']]), city('new-york', 'New York', 'us', 40.71, -74.0, [['nyc-harlem', 'Harlem']])],
      traits: [
        { id: 'ambianceur', label: 'Ambianceur' },
        { id: 'gourmand', label: 'Gourmand' },
        { id: 'sportif', label: 'Sportif' },
      ],
      aspirations: [{ id: 'ambiance', label: "L'ambiance" }],
      housings: [],
      kinds: {},
    } as unknown as World,
  })
  useSession.setState({ user: { id: 'video', firstName: 'Awa', lastName: 'Koné', name: 'Awa Koné', username: 'awa' } as never, token: 'video' } as never)
  try {
    sessionStorage.removeItem('babi-creer')
  } catch {
    /* none */
  }
}

function CreerShot() {
  // The creator is a phone's screen: in landscape it stands in the middle, the Sims of the world on each side.
  const screen = (
    <MemoryRouter>
      <Suspense fallback={null}>
        <CreateSim />
      </Suspense>
    </MemoryRouter>
  )
  if (!LANDSCAPE) return <div className="absolute inset-0 overflow-hidden bg-white">{screen}</div>
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(135deg, #ffb35c, #ff7a00 55%, #d6336c)' }}>
      <div className="absolute top-[4%] bottom-[4%] left-1/2 w-[300px] -translate-x-1/2 overflow-hidden rounded-[28px] border-[6px] border-[#14213d] bg-white shadow-[0_30px_60px_-20px_rgba(0,0,0,.6)]">
        <div className="relative h-full w-full" style={{ transform: 'translateZ(0)' }}>
          {screen}
        </div>
      </div>
    </div>
  )
}

export const MONDE = ['lm', 'plateau', 'decollage', 'aeroports', 'hall', 'carte', 'train', 'teints', 'coiffures', 'visages', 'foule', 'creer']

/** The people's scenes once the (stood-in) updates are known: the looks are drawn as the open game draws them. */
function Opened({ children }: { children: React.ReactNode }) {
  return useFeatures().known ? <>{children}</> : null
}

export function MondeShot({ scene }: { scene: string }) {
  if (PEOPLE_SCENES.includes(scene)) return <Opened>{people(scene)}</Opened>
  if (scene === 'lm') return <LmShot />
  if (scene === 'plateau') return <PlateauShot />
  if (scene === 'decollage') return <DecollageShot />
  if (scene === 'aeroports') return <AeroportsShot />
  if (scene === 'hall') return <HallShot />
  if (scene === 'carte') return <CarteShot />
  if (scene === 'train') return <TrainShot />
  return null
}

function people(scene: string) {
  if (scene === 'teints') return <TeintsShot />
  if (scene === 'coiffures') return <CoiffuresShot />
  if (scene === 'visages') return <VisagesShot />
  if (scene === 'foule') return <FouleShot />
  return <CreerShot />
}

