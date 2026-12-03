import { useState } from 'react'
import type { Look } from '../../lib/types'
import { GestesDefi, type GesteKind } from './Gestes'
import { JeuDefi, JEUX, jeuOf } from './jeux'
import { DoucheJeu } from './Douche'
import { ToilettesJeu } from './Toilettes'
import { ESPACE_JEUX, EspaceJeu } from '../espace/jeux'
import { isExamId } from './jeux/exams'
import { usePremiersOpen } from '../../lib/premiersPas'

// An action played (the update « gestes-maison »): first getting it ready, a few steps of arrows (the
// perso doing them in the house), then the action itself, its own game (jeux/). The score: the
// getting ready counts a little, the game most.

export function ActionDefi({ kind, act, career, look, gender, onEnd }: { kind: GesteKind | 'geste'; act?: { id: string; icon: string; label: string }; /** At work: the career (its own game). */ career?: string; look?: Look; gender?: 'femme' | 'homme'; /** The score, and what the game says besides (an exam's copy). */ onEnd: (score: number, detail?: string) => void }) {
  // « premiers-pas-clairs »: an exam (the BEPC, the bac, a partiel, a written concours) straight to its questions.
  const straight = usePremiersOpen() && isExamId(act?.id)
  const [ready, setReady] = useState<number | null>(null)
  const jeu = kind === 'geste' ? (act ? jeuOf(act, career) : null) : JEUX[`home:${kind}`]
  // Nothing to play after (none written): the arrows are the action.
  if (!jeu) return <GestesDefi kind={kind} act={act} look={look} gender={gender} onEnd={onEnd} />
  if (straight && jeu) {
    if (act && ESPACE_JEUX[act.id]) return <EspaceJeu id={act.id} onEnd={onEnd} />
    return <JeuDefi act={act ?? { id: kind, icon: '', label: '' }} jeu={jeu} me={look ? { look, gender: gender ?? 'homme' } : undefined} onEnd={onEnd} />
  }
  if (ready === null) return <GestesDefi kind={kind} act={act} look={look} gender={gender} prep={kind === 'geste' ? 2 : 3} onEnd={setReady} />
  const end = (s: number, detail?: string) => onEnd(Math.round(ready * 0.3 + s * 0.7), detail)
  // The shower: the perso itself, soaped and rinsed by the player (Douche.tsx).
  if (kind === 'douche') return <DoucheJeu look={look} gender={gender} onEnd={end} />
  // The toilet: seated, pushing, the flush, the hands washed (Toilettes.tsx).
  if (act?.id === 'toilettes') return <ToilettesJeu look={look} gender={gender} onEnd={end} />
  // L'espace's training (components/espace/jeux): the centrifuge, the pool, the parabola, the sea, the written.
  if (act && ESPACE_JEUX[act.id]) return <EspaceJeu id={act.id} onEnd={end} />
  return <JeuDefi act={act ?? { id: kind, icon: '', label: '' }} jeu={jeu} me={look ? { look, gender: gender ?? 'homme' } : undefined} onEnd={end} />
}
