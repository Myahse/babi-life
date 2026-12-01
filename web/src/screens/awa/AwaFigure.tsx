import { useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { DetailHuman } from '../../avatar/DetailHuman'
import { FullDetail, type Pose } from '../../avatar/Human'
import { StudioLight } from '../../avatar/studioLight'
import { clearExpression, setExpression, setSpeaking } from '../../avatar/expressions'
import { DEFAULT_LOOK } from '../../avatar/options'
import type { Look } from '../../lib/types'

// Awa in person: a Babi Life Sim in the detailed blocks (the game's own DetailHuman, its face and its poses), a
// young Abidjanaise in her braids and a kente skirt (the « Samedi, c'est paiya ! » Awa, lab/paiyaLooks.ts), on the
// creator's podium and under its studio lights. She shows what the conversation is doing:
// - off / listening: standing, her little gestures of her own;
// - hearing (someone speaks into the mic): she leans in and nods, a smile, as loud as the room is;
// - thinking: the eyes up, the head on one side, one brow raised;
// - speaking: the talking pose (her hands go with the words), the mouth driven by the voice's volume, the body
//   bouncing with it.

export type Mood = 'off' | 'connecting' | 'listening' | 'hearing' | 'thinking' | 'speaking'
/** The levels now (0–1), written by the page every frame: the room's mic and Awa's voice. */
export type Levels = { input: number; output: number }

const FACE = 'awa-presentatrice'
export const AWA_LOOK: Look = {
  ...DEFAULT_LOOK,
  skin: '#8a5532',
  hair: 'braids',
  hairColor: '#24160e',
  outfit: 'jupe',
  outfitColor: '#12a37a',
  pattern: 'kente',
  accessory: 'earrings,beads,watch',
  accessoryColor: '#f2c94c',
  shoeColor: '#f2c94c',
}

function Rigged({ mood, levels }: { mood: Mood; levels: React.RefObject<Levels> }) {
  const body = useRef<THREE.Group>(null)
  const smooth = useRef({ input: 0, output: 0, lean: 0, tilt: 0 })
  useEffect(() => () => clearExpression(FACE), [])
  useFrame(({ clock }, dt) => {
    const g = body.current
    if (!g) return
    const t = clock.elapsedTime
    const s = smooth.current
    const lv = levels.current ?? { input: 0, output: 0 }
    const k = 1 - Math.exp(-dt * 12)
    s.input += (Math.min(1, lv.input * 2.2) - s.input) * k
    s.output += (Math.min(1, lv.output * 2.2) - s.output) * k
    const hearing = mood === 'hearing'
    const thinking = mood === 'thinking'
    const speaking = mood === 'speaking'
    // Leaning towards the room while it speaks; the head on one side while she thinks.
    const leanTo = hearing ? 0.07 + s.input * 0.05 : speaking ? 0.02 : 0
    const tiltTo = thinking ? 0.07 : 0
    const kk = 1 - Math.exp(-dt * 4)
    s.lean += (leanTo - s.lean) * kk
    s.tilt += (tiltTo - s.tilt) * kk
    const nod = hearing ? Math.max(0, Math.sin(t * 4.2)) * (0.025 + s.input * 0.04) : 0
    const bounce = speaking ? s.output * 0.035 * (0.6 + 0.4 * Math.sin(t * 9)) : 0
    g.rotation.x = s.lean + nod
    g.rotation.z = s.tilt + (speaking ? Math.sin(t * 2.1) * 0.012 * (1 + s.output) : 0)
    g.rotation.y = speaking ? Math.sin(t * 0.7) * 0.08 : hearing ? 0.05 : 0
    g.position.y = bounce
    // The face: the mouth moves only while the voice is heard; a smile while she listens; thinking's look.
    if (speaking && lv.output > 0.04) setSpeaking(FACE, 140)
    if (thinking) setExpression(FACE, 'thinking', 300)
    else if (hearing) setExpression(FACE, 'smile', 300)
    else if (speaking) setExpression(FACE, 'smile', 300)
  })
  const pose: Pose = mood === 'speaking' ? 'talk' : 'idle'
  return (
    <group ref={body}>
      <DetailHuman full look={AWA_LOOK} gender="femme" pose={pose} seed={7} faceId={FACE} />
    </group>
  )
}

export function AwaFigure({ mood, levels, className = '' }: { mood: Mood; levels: React.RefObject<Levels>; className?: string }) {
  return (
    <Canvas className={className} resize={{ offsetSize: true }} shadows="soft" dpr={[1, 2]} camera={{ position: [0, 1.0, 5.0], fov: 30 }} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: false }} onCreated={({ camera }) => camera.lookAt(0, 0.62, 0)}>
      <StudioLight />
      <mesh position={[0, -0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.75, 0.82, 0.08, 64]} />
        <meshToonMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0, -0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.66, 0.74, 64]} />
        <meshBasicMaterial color="#ff9a2e" />
      </mesh>
      <ContactShadows position={[0, 0.001, 0]} opacity={0.35} scale={2.4} blur={2.5} far={1.5} />
      <FullDetail.Provider value>
        <Rigged mood={mood} levels={levels} />
      </FullDetail.Provider>
    </Canvas>
  )
}
