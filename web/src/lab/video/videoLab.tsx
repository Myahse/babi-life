import { createRoot } from 'react-dom/client'
import '../../index.css'
import { q } from './shot'
import { EspaceShot } from './espace'
import { Card } from './cards'
import { FermeShot } from './ferme'
import { ASTRO, AstroShot } from './astro'
import { MONDE, MondeShot } from './monde'
import { Party } from './party'

// The videos' lab (video.html?scene=…): one shot of a promo film per page, the game's own scenes staged on the
// shot's clock (shot.ts). The films' scripts are web/scripts/video/films/*.json; the README there says how to film.
// A new film's scenes: a new file here like espace.tsx, its scenes added below.

const scene = q.get('scene') ?? 'pad'
const SPACE = ['pad', 'launch', 'retour', 'descent', 'dock', 'space']

function Lab() {
  return (
    <>
      <Scene />
      {q.get('party') === '1' && <Party />}
    </>
  )
}

function Scene() {
  if (scene === 'card') return <Card />
  if (SPACE.includes(scene)) return <EspaceShot scene={scene} />
  if (scene.startsWith('ferme-')) return <FermeShot scene={scene} />
  if (ASTRO.includes(scene)) return <AstroShot scene={scene} />
  if (MONDE.includes(scene)) return <MondeShot scene={scene} />
  return <div className="grid h-full place-items-center text-white">Scène inconnue : {scene}</div>
}

createRoot(document.getElementById('root')!).render(<Lab />)
