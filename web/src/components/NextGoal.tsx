import { useEffect, useState } from 'react'
import { Briefcase, GraduationCap, ChevronRight, Fence, Flower2, Pill, Utensils, BedDouble, ShowerHead, Users, PartyPopper, BookOpen, HandHelping, Sparkles, MapPin, Gamepad2, Gift, CalendarClock, UserPlus, type LucideIcon } from 'lucide-react'
import { api } from '../lib/api'
import type { ErrandStep, NeedKey, Sim } from '../lib/types'
import { keyOpenNow } from '../lib/features'
import { t } from '../lib/i18n'
import { useSante } from '../lib/sante'
import { ARRIVE_AT } from '../game/far'
import { famOf } from '../game/famille'
import { examsGateOn, workMissing } from '../game/examens'
import { PREMIERS_KEY } from '../lib/premiersPas'

// « Et maintenant, je fais quoi ? » never asked: under the profile, the next thing to do, one line, and a
// tap takes the Sim there. In order: a need that's run out (hungry, worn out, dirty…), the story's step,
// a demande of the quartier, a need running low, else a story to pick; nothing of that, an idea of what one can do
// (a soirée, friends, a game against a player…), one after the other, for who doesn't know what to do any more.
// Asked again as the journal moves.

export type Goal = {
  icon: LucideIcon
  label: string
  text: string
  color: string
  /** A need that's run out: said before anything else, even an idea for who's lost. */
  urgent?: boolean
  /** Where a tap takes one: a place (by its kind or id), an app of the phone, or the players here. */
  go: { kind: string; city?: string; /** A place to walk to by its id (a city's landmark). */ place?: string } | { app: string } | { players: true } | /** « premiers-pas-clairs »: the nearest lycée, the nearest workplace. */ { lycee: true } | { work: true }
}

/**
 * « premiers-pas-clairs »: what keeps a new player from earning: the BEPC to pass (« examens-avant-travail », no
 * small trade without it), else the day's shift not done yet, out of its hours or not (its « Y aller » takes the
 * Sim to its workplace, the trip ready when it's in another commune).
 */
export const workGoal = (sim: Sim): Goal | null => {
  if (!keyOpenNow(PREMIERS_KEY) || sim.activity) return null
  const label = t('À faire maintenant')
  if (examsGateOn() && !sim.life?.etudes?.reBepc && (!sim.career || workMissing(sim).includes('bepc')))
    return { icon: GraduationCap, label, text: t('Passe ton BEPC'), color: '#3b5bdb', go: { lycee: true } }
  if (sim.career && !workMissing(sim).length && !sim.today?.travail?.times) return { icon: Briefcase, label, text: t('Va au travail'), color: '#e8590c', go: { work: true } }
  if (!sim.career && !sim.today?.travail?.times) return { icon: Briefcase, label, text: t('Trouve un métier dans Boulot'), color: '#e8590c', go: { app: 'jobs' } }
  return null
}

// What a need asks for, and where (the kind of place the phone walks to).
const NEED_GOAL: Record<NeedKey, () => Omit<Goal, 'label'>> = {
  hunger: () => ({ icon: Utensils, text: t('Va manger un garba au maquis'), color: '#e8590c', go: { kind: 'maquis' } }),
  energy: () => ({ icon: BedDouble, text: t('Rentre dormir chez toi'), color: '#5f3dc4', go: { kind: 'home' } }),
  hygiene: () => ({ icon: ShowerHead, text: t('Rentre prendre une douche'), color: '#1c7ed6', go: { kind: 'home' } }),
  social: () => ({ icon: Users, text: t('Va voir du monde au maquis'), color: '#2f9e44', go: { kind: 'maquis' } }),
  fun: () => ({ icon: PartyPopper, text: t('Va t’amuser dans la rue d’ambiance'), color: '#d6336c', go: { kind: 'rue' } }),
}
const NEED_LABEL: Record<NeedKey, () => string> = {
  hunger: () => t('Tu as faim'),
  energy: () => t('Tu es épuisé·e'),
  hygiene: () => t('Tu sens un peu…'),
  social: () => t('Tu te sens seul·e'),
  fun: () => t('Tu t’ennuies'),
}

/**
 * What to discover in a city once its update is open (backend game/villes2.go): arrived by the coach or the
 * plane, nothing pressing, the chip points at one of its places, a different one each game day.
 */
const DISCOVER: Record<string, { key: string; places: [string, string, () => string][] }> = {
  // (Out of town ones, game/far.ts: « Y aller » takes the taxi there.)
  bouake: {
    key: 'bouake-vivant',
    places: [
      ['nzi-reserve', 'nature', () => t('Pars en safari à la Réserve de la N’Zi')],
      ['bouake-hotel-paons', 'hotel', () => t('Va voir les paons et les autruches du Jardin des Paons')],
      ['bouake-marche', 'market', () => t('Trouve un pagne kita au Grand marché')],
      ['nzi-lodge', 'hotel', () => t('Passe une nuit au Lodge des Rives de la N’Zi')],
      ['bouake-allocodrome', 'maquis', () => t('Mange l’alloco à l’allocodrome')],
    ],
  },
  'san-pedro': {
    key: 'sanpedro-vivant',
    places: [
      ['sp-port', 'office', () => t('Va voir le port du cacao et ses grues')],
      ['sp-peche', 'peche', () => t('Va voir rentrer les pirogues au port de pêche')],
      ['sp-monogaga', 'beach', () => t('Va te baigner à la plage de Monogaga')],
      ['sp-tai-excursions', 'excursion', () => t('Prépare ta journée en forêt de Taï')],
      ['sp-bardot', 'rue', () => t('Va faire l’ambiance au Bardot')],
      ['bereby-sirenes', 'beach', () => t('Va voir les tortues de la Baie des Sirènes')],
    ],
  },
  korhogo: {
    key: 'korhogo-vivant',
    places: [
      ['korhogo-waraniene', 'artisans', () => t('Va tisser avec les tisserands de Waraniéné')],
      ['korhogo-mont', 'nature', () => t('Monte sur le rocher du mont Korhogo')],
      ['korhogo-marche', 'market', () => t('Trouve une vraie toile de Korhogo au marché')],
      ['korhogo-fakaha', 'artisans', () => t('Va voir les peintres de Fakaha')],
      ['korhogo-koni', 'artisans', () => t('Va voir les forgerons de Koni')],
    ],
  },
  man: {
    key: 'man-vivant',
    places: [
      ['man-dent', 'nature', () => t('Grimpe la Dent de Man à l’aube')],
      ['man-cascade', 'nature', () => t('Va te baigner au pied de la cascade')],
      ['man-masques', 'culture', () => t('Va voir danser les échassiers et les masques')],
      ['man-tonkpi', 'nature', () => t('Monte au belvédère du mont Tonkpi')],
      ['man-lianes-excursions', 'excursion', () => t('Prépare ta traversée du pont de lianes')],
      ['man-gbepleu', 'sacre', () => t('Va voir les singes sacrés de Gbêpleu')],
    ],
  },
  daloa: {
    key: 'daloa-vivant',
    places: [
      ['daloa-plantation', 'plantation', () => t('Passe une journée de récolte avec les planteurs')],
      ['daloa-marche', 'market', () => t('Va surveiller les balances du cacao au marché')],
      ['daloa-lobo', 'riviere', () => t('Descends la Lobo en pirogue')],
      ['daloa-cour-bete', 'culture', () => t('Va voir les danses bétés')],
      ['daloa-cathedrale', 'worship', () => t('Visite la cathédrale du Christ-Roi')],
    ],
  },
}
const discoverGoal = (sim: Sim): Goal | null => {
  const d = DISCOVER[sim.city]
  // (Out of town, at the reserve: what's there is in its menu; the town's places are a taxi away.)
  if (!d || !keyOpenNow(d.key) || ARRIVE_AT[sim.commune]) return null
  const [place, kind, text] = d.places[Math.floor(sim.gameMinutes / 1440) % d.places.length]
  return { icon: MapPin, label: t('À découvrir ici'), text: text(), color: '#0ca678', go: { kind, place } }
}

/** What the ideas need to know of the Sim (Play: its age, its friends). */
export type IdeasFor = { adult: boolean; friends: number }

/**
 * Nothing to do that's asked, or the player lost (standing there a while, Play): what one can do in Babi, a different idea each game hour or each time (no screen to look for, a tap
 * and there): a soirée at home, friends to go out with, a game against a player, the players here, the week's
 * rendez-vous, friends brought to the game.
 */
export const ideaGoal = (sim: Sim, f: IdeasFor, n = Math.floor(sim.gameMinutes / 60)): Goal | null => {
  const label = t('Une idée')
  const ideas: Goal[] = [
    ...(f.adult && keyOpenNow('soiree') ? [{ icon: PartyPopper, label, text: t('Organise une soirée chez toi : les joueurs viennent danser'), color: '#ae3ec9', go: { kind: 'home' } }] : []),
    { icon: Users, label, text: f.friends ? t('Propose une sortie à tes amis') : t('Fais-toi des amis : salue les joueurs du quartier'), color: '#e64980', go: f.friends ? { app: 'friends' } : { players: true } },
    { icon: Gamepad2, label, text: t('Joue aux dames, au ludo ou au billard contre un joueur'), color: '#7048e8', go: { app: 'jeux' } },
    { icon: UserPlus, label, text: t('Va voir qui joue dans le quartier'), color: '#1c7ed6', go: { players: true } },
    ...(keyOpenNow('rendez-vous') ? [{ icon: CalendarClock, label, text: t('Regarde les rendez-vous de la semaine'), color: '#e8590c', go: { app: 'rendezvous' } }] : []),
    ...(keyOpenNow('parrainage') ? [{ icon: Gift, label, text: t('Invite tes amis à jouer : des cadeaux pour vous deux'), color: '#f08c00', go: { app: 'inviter' } }] : []),
  ]
  return ideas[n % ideas.length] ?? null
}

const lowest = (sim: Sim, under: number): NeedKey | null => {
  const keys = (['hunger', 'energy', 'hygiene', 'social', 'fun'] as NeedKey[]).filter((k) => sim.needs[k] < under).sort((a, b) => sim.needs[a] - sim.needs[b])
  return keys[0] ?? null
}
const needGoal = (k: NeedKey): Goal => ({ ...NEED_GOAL[k](), label: NEED_LABEL[k]() })
const stepGoal = (step: ErrandStep, label: string, icon: LucideIcon, color: string): Goal => ({ icon, label, text: step.text, color, go: { kind: step.kind, city: step.city } })

/** The next thing to do, from the Sim and its demandes (null: nothing to say). */
export function useNextGoal(sim: Sim | null, key: unknown, ideas?: IdeasFor): Goal | null {
  const [errands, setErrands] = useState<Awaited<ReturnType<typeof api.errands>> | null>(null)
  const id = sim?.id
  useEffect(() => {
    if (!id) return
    let live = true
    api
      .errands(id)
      .then((r) => live && setErrands(r))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [id, key])
  const health = useSante((st) => st.health)
  if (!sim) return null
  // Ill (the update « cycle-vie »): getting treated first. Light, the pharmacy; worse, the health centre.
  if (health?.kind) {
    const serious = health.stage >= 2
    return { icon: Pill, label: t('Tu es malade · {what}', { what: health.label ?? '' }), text: serious ? t('Va te faire consulter au centre de santé') : t('Va acheter des médicaments à la pharmacie'), color: '#c92a2a', go: { kind: serious ? 'health' : 'pharmacie' } }
  }
  // An elder gone (the update « cycle-vie »): the funeral to give them, before the family does it alone.
  const gone = health?.funerals && famOf(sim)?.memorials?.find((m) => !m.funeral && m.died)
  if (gone) return { icon: Flower2, label: t('Les funérailles de {name}', { name: gone.name }), text: t('Choisis comment l’honorer, avec la famille'), color: '#495057', go: { app: 'funerailles' } }
  const urgent = lowest(sim, 22)
  if (urgent) return { ...needGoal(urgent), urgent: true }
  const work = workGoal(sim)
  if (work) return work
  // A neighbour waiting for an answer (the update « voisins-vivants »).
  const asking = keyOpenNow('voisins-vivants') ? sim.life?.voisins?.houses.find((h) => h.ask) : undefined
  if (asking) return { icon: Fence, label: t('Les {name} te demandent', { name: asking.family }), text: t('Va voir ce que veulent tes voisins'), color: '#1971c2', go: { app: 'voisins' } }
  const story = errands?.story
  if (story && !story.waiting && story.steps[story.step]) {
    const step = story.steps[story.step]
    return stepGoal(step, step.epreuve ? t('L’épreuve de « {title} »', { title: story.title }) : t('Ton histoire · « {title} »', { title: story.title }), step.epreuve ? Sparkles : BookOpen, step.epreuve ? '#f08c00' : '#7048e8')
  }
  const errand = errands?.errands.find((e) => !e.done && e.steps[e.step])
  if (errand) return stepGoal(errand.steps[errand.step], t('{giver} te demande', { giver: errand.giver }), HandHelping, '#2b8a3e')
  const low = lowest(sim, 45)
  if (low) return needGoal(low)
  if (!story && errands?.choices?.length && !errands.startsTomorrow) return { icon: BookOpen, label: t('Une histoire t’attend'), text: t('Choisis ta prochaine histoire'), color: '#7048e8', go: { app: 'demandes' } }
  return discoverGoal(sim) ?? (ideas ? ideaGoal(sim, ideas) : null)
}

/** The chip: the goal in a line, and « Y aller ». */
export function NextGoal({ goal, onGo, className = '' }: { goal: Goal; onGo: (g: Goal) => void; className?: string }) {
  const Icon = goal.icon
  return (
    <button key={goal.text} onClick={() => onGo(goal)} className={`hud animate-pop pointer-events-auto flex max-w-[min(78vw,360px)] items-center gap-2 rounded-2xl py-1.5 pr-2 pl-1.5 text-left transition active:scale-95 ${className}`} aria-label={`${goal.label} : ${goal.text}`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ background: goal.color }}>
        <Icon size={19} strokeWidth={2.6} />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[11px] font-extrabold text-[var(--color-ink-soft)]">{goal.label}</span>
        <span className="block truncate text-[13.5px] font-extrabold">{goal.text}</span>
      </span>
      <span className="flex shrink-0 items-center rounded-full bg-[var(--color-ink)] py-1 pr-1.5 pl-2.5 text-[11px] font-extrabold text-white">
        {t('Y aller')}
        <ChevronRight size={14} strokeWidth={3} />
      </span>
    </button>
  )
}
