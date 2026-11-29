import { useEffect, useMemo, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { City, Commune, Look, Sim } from '../../lib/types'
import { freezeWorldTime } from '../../lib/worldClock'
import { Pad } from '../../world3d/espace/spatioport'
import { FlightCard, useSkyDome } from '../../world3d/espace/flightBits'
import { LaunchView, altKm, mmss } from '../../world3d/espace/LaunchView'
import { SpaceScene } from '../../world3d/espace/SpaceWorld'
import type { LightCity } from '../../world3d/espace/Terre'
import { AmarrageScene, amarrageStart } from '../../components/espace/commandes/Amarrage'
import { AFRIQUE_ANCHORS } from '../../lib/paysAfriqueVilles'
import { EUROPE_CITIES } from '../../lib/europeData'
import { ASIE_CITIES } from '../../lib/asieData'
import { MO_CITIES } from '../../lib/moyenOrientData'
import { OC_CITIES } from '../../lib/oceanieData'
import { CamRig, everyFrame, hasCam, q, sceneTime } from './shot'

// The space scenes for the films (update « espace » and its three up there): the game's own components, staged.
//   scene=pad      the Calao on its pad at Sassandra, at dawn (&night=1), on the launch's clock (t: seconds from
//                  the ignition), the lab's camera (cam=…), the game's flight card on top (&hud=1)
//   scene=launch   the game's launch (LaunchView): t in seconds from the ignition (the pad until T+12, then the climb)
//   scene=retour   the way back to Sassandra (t: seconds into the 8-minute leg: parachutes at 200 and 260, sea at 468)
//   scene=descent  the landing on the Moon or Mars (&to=lune|mars; t: seconds into the 4-minute leg)
//   scene=dock     the Pirogue docking at the Station Akwaba (the game « amarrage »), flown by an autopilot (&z= its
//                  start, metres from the port; the game's chase camera, or the lab's with cam=…)
//   scene=space    up there (SpaceScene): &city=station-akwaba|lune|mars &commune=… &kind=… &doing=… &storm=1

const D = 1_528_661 // a launch from Sassandra (lib/espace.ts LAUNCH_GOLDEN), in game minutes

const LOOK = { skin: '#6e4024', hair: 'braids', hairColor: '#141010', outfit: 'casual', outfitColor: '#ff7a00', body: 'moyen', height: 1, eyes: '#2b1a10', beard: 'none', accessory: 'none', pattern: 'cercles', marks: 'none', wear: 'neuf' } as unknown as Look

/** The Earth's night lights: every city of the game's data files, and Côte d'Ivoire's. */
const LIGHTS: LightCity[] = [
  ...[['abidjan', 5.345, -4.024], ['yamoussoukro', 6.827, -5.289], ['bouake', 7.69, -5.03], ['san-pedro', 4.75, -6.64], ['korhogo', 9.46, -5.63], ['daloa', 6.88, -6.45], ['man', 7.41, -7.55], ['new-york', 40.71, -74.0], ['los-angeles', 34.05, -118.24], ['chicago', 41.88, -87.63], ['montreal', 45.5, -73.57], ['toronto', 43.65, -79.38], ['mexico', 19.43, -99.13], ['sao-paulo', -23.55, -46.63], ['rio', -22.9, -43.2], ['buenos-aires', -34.6, -58.38], ['bogota', 4.71, -74.07], ['lima', -12.05, -77.04]].map(([id, lat, lng]) => ({ id: id as string, name: id as string, lat: lat as number, lng: lng as number })),
  ...[...AFRIQUE_ANCHORS, ...EUROPE_CITIES, ...ASIE_CITIES, ...MO_CITIES, ...OC_CITIES].map(([id, , lat, lng]) => ({ id, name: id, lat, lng })),
]

/** The scene's time as React state, refreshed every image (for the HUDs drawn over the 3D). */
function useSceneTime() {
  const [s, setS] = useState(sceneTime)
  useEffect(() => everyFrame(() => setS(sceneTime())), [])
  return s
}

/* ---------- The pad at dawn ---------- */

function DawnPad({ night }: { night: boolean }) {
  const dome = useSkyDome()
  useEffect(() => {
    const u = (dome.material as THREE.ShaderMaterial).uniforms
    if (night) (u.top.value.set('#03081a'), u.mid.value.set('#0e1d40'), u.glow.value.set('#24375e'))
    else (u.top.value.set('#33508f'), u.mid.value.set('#f0a070'), u.glow.value.set('#ffd9a0'))
  }, [dome, night])
  useFrame(({ camera }) => dome.position.copy(camera.position))
  const clock = () => {
    const s = sceneTime()
    return { since: s / 60, until: -s / 60 }
  }
  return (
    <>
      <primitive object={dome} />
      <fog attach="fog" args={[night ? '#0e1d40' : '#e8a47c', 380, 1800]} />
      <hemisphereLight args={[night ? '#4a5a8a' : '#ffe0c0', night ? '#1a1a22' : '#5a4636', night ? 0.5 : 1.0]} />
      {/* The sun just up over the sea, low and warm: long shadows, the rocket's flank lit gold. */}
      <directionalLight position={[-260, 70, 420]} intensity={night ? 0.2 : 1.9} color={night ? '#8090c0' : '#ffb27a'} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[3000, 3000]} />
        <meshLambertMaterial color="#557f3a" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 900]}>
        <planeGeometry args={[3000, 1400]} />
        <meshLambertMaterial color="#2c62a0" />
      </mesh>
      <Pad id="sassandra-pas-de-tir" night={night} clock={clock} />
      <CamRig
        fallback={(cam) => {
          cam.position.set(110, 36, 120)
          cam.lookAt(0, 26, 0)
        }}
      />
    </>
  )
}

/** The game's flight card over the pad: the countdown big, « Décollage ! », then the climb's numbers. */
function PadHud() {
  const s = useSceneTime()
  const big = s < 0 && s > -10 ? `${Math.ceil(-s)}` : s >= 0 && s < 3 ? 'Décollage !' : undefined
  const line = s < -10 ? `Préparation : écoutille fermée, vérifications. Décollage dans ${mmss(s)}` : s < 0 ? `Compte à rebours : ${Math.ceil(-s)}…` : 'Allumage ! La Calao-1 quitte le pas de tir de Spatioport Astrélia de Sassandra'
  const data = s >= 0 ? [{ label: 'Temps', value: `T+${mmss(s)}` }, { label: 'Altitude', value: `${altKm(s).toFixed(1).replace('.', ',')} km` }, { label: 'Vitesse', value: `${Math.round(Math.max(0, s) ** 1.62 * 1.2)} km/h` }] : undefined
  return <FlightCard title="Lancement Calao-1 Sassandra → Station Akwaba" share={Math.min(1, Math.max(0, (s + 300) / 780))} line={line} big={big} data={data} />
}

function PadShot() {
  const night = q.get('night') === '1'
  return (
    <div className="absolute inset-0 bg-black">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 50, near: 0.5, far: 9000, position: [110, 36, 120] }}>
        <DawnPad night={night} />
      </Canvas>
      {q.get('hud') === '1' && <PadHud />}
    </div>
  )
}

/* ---------- The game's launch, way back and landings (LaunchView), on the shot's clock ---------- */

function tripSim(kind: string, minute: number): Sim {
  const to = q.get('to') ?? 'lune'
  const launch = kind === 'launch'
  const from = launch ? 'sassandra' : kind === 'descent' ? to : 'station-akwaba'
  const city = launch ? 'station-akwaba' : kind === 'descent' ? to : 'sassandra'
  const label = launch ? 'Lancement Calao-1 Sassandra → Station Akwaba' : kind === 'descent' ? (to === 'mars' ? 'Descente vers la Colonie Harmattan' : 'Descente vers la Base Clair-de-Terre') : 'Retour sur Terre : Station Akwaba → Sassandra'
  return {
    id: 'video',
    firstName: 'Awa',
    gender: 'femme',
    look: LOOK,
    gameMinutes: minute,
    life: { espace: { voyage: { dest: launch ? 'station' : to === 'mars' ? 'mars' : 'station' } } },
    activity: { kind: 'travel', start: launch ? D - 15 : D, end: kind === 'descent' ? D + 4 : D + 8, interaction: { id: 'travel', label, icon: 'rocket', minutes: 8 }, trip: { fromCity: from, fromCommune: '', city, commune: '', mode: 'fusee', fare: 0, label: '', departs: D } },
  } as unknown as Sim
}

function TripShot({ kind }: { kind: string }) {
  const minute = () => D + sceneTime() / 60
  // The trip's clock is the shared one (useTripClock) while the Sim's minute is within two of it: kept close.
  const [gm, setGm] = useState(() => Math.round(minute() * 4) / 4)
  useEffect(
    () =>
      everyFrame(() => {
        freezeWorldTime(minute() * 60)
        const m = minute()
        setGm((g) => (Math.abs(m - g) > 0.75 ? Math.round(m * 4) / 4 : g))
      }),
    [],
  )
  const sim = useMemo(() => tripSim(kind, gm), [kind, gm])
  return (
    <div className="absolute inset-0">
      <LaunchView sim={sim} night={q.get('night') === '1'} />
    </div>
  )
}
freezeWorldTime((D + Number((q.get('t') ?? '0').split(',')[0]) / 60) * 60)

/* ---------- The docking ---------- */

function Autopilot({ live }: { live: ReturnType<typeof amarrageStart> }) {
  useFrame(() => {
    if (live.over) return
    // Closing slower and slower (0.34 m/s at the contact), the offset and the roll brought to nothing.
    live.v.set(-live.p.x * 0.22, -live.p.y * 0.22, -(0.3 + live.p.z * 0.12))
    live.rollV = -live.roll * 0.3
  })
  return null
}

function DockShot() {
  const live = useMemo(() => {
    const l = amarrageStart()
    l.p.set(2.4, 1.5, Number(q.get('z') ?? 30))
    l.v.set(0, 0, -1)
    l.roll = 0.4
    l.rollV = 0
    return l
  }, [])
  return (
    <div className="absolute inset-0 bg-black">
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, 6, live.p.z + 17], fov: 55 }}>
        <AmarrageScene live={live} onEnd={() => undefined} />
        <Autopilot live={live} />
        {hasCam && <CamRig />}
      </Canvas>
    </div>
  )
}

/* ---------- Up there ---------- */

function SpaceShot() {
  const city = { id: q.get('city') ?? 'station-akwaba', name: '', communes: [] } as unknown as City
  const commune = { id: q.get('commune') ?? 'akwaba-noeud', name: '', places: [] } as unknown as Commune
  const sim = { id: 'video', firstName: 'Awa', gender: 'femme', look: LOOK, city: city.id, commune: commune.id, gameMinutes: D, life: { espace: {} } } as unknown as Sim
  return (
    <div className="absolute inset-0 bg-black">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 55, near: 0.1, far: 1000, position: [2.5, 2, 6] }}>
        <SpaceScene city={city} commune={commune} sim={sim} kind={q.get('kind') ?? undefined} doing={q.get('doing') ?? undefined} lights={LIGHTS} storm={q.get('storm') === '1'} />
      </Canvas>
    </div>
  )
}

export function EspaceShot({ scene }: { scene: string }) {
  if (scene === 'pad') return <PadShot />
  if (scene === 'dock') return <DockShot />
  if (scene === 'space') return <SpaceShot />
  return <TripShot kind={scene} />
}
