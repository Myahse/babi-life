import { api } from '../lib/api'
import { premiersOpen, screenSeen } from '../lib/premiersPas'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Check, ChevronRight, X } from 'lucide-react'
import { Portrait } from '../avatar/portrait'
import { randomLook } from '../avatar/options'
import { rng } from '../world3d/themes'
import { whereabouts } from '../world3d/whereabouts'
import { haptic } from '../lib/native'
import { t as tr } from '../lib/i18n'

// Le tuto: the first time in the game, Koffi, a big brother of the quarter,
// shows the beginner round, a step at a time: the needs, walking, « Où aller ? »,
// going into a place, the activities and their défis, the phone, the map, the
// people. Each step points at what it's about (a ring round it on the screen);
// some are done by doing them (a few steps walked, « Où aller ? » opened…),
// the others with « Suivant ». It can be skipped, and seen again from the
// Encyclo (openTutorial). It takes over from the first two tips (FirstSteps).

const KEY = 'babi.tuto'
const FIRST = 'babi.firstSteps'
const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string) => {
  try {
    localStorage.setItem(k, 'done')
  } catch {
    /* private window */
  }
}
/** A beginner: never seen the tuto (nor the first tips, for players from before it). */
export const beginner = () => read(KEY) !== 'done' && read(FIRST) !== 'done'

let asked = false
const listeners = new Set<() => void>()
/** From the Encyclo: the tuto again. */
export const openTutorial = () => ((asked = true), listeners.forEach((f) => f()))
const closeTutorial = () => ((asked = false), listeners.forEach((f) => f()))
export const useTutorialAsked = () => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => asked)

/** What the game is showing, for the steps done by doing them. */
export type TutoState = { whereTo: boolean; placeId: string | null; overlay: string | null; /** A place's « Que faire ? » open. */ menu?: boolean }

type Step = { id: string; title: string; text: (desk: boolean) => string; /** The same on the calmer screen (update « ecran-simple »: the bar of five), when it differs. */ simple?: { text: () => string; task?: string }; /** What it points at (data-tour). */ target?: string; /** What to do, for it to move on. */ task?: string; done?: (s: TutoState & { moved: number; turned: number }) => boolean }

// Two chapters: growing up at the family's home (from birth), then adult life (at 18, or straight
// away for a Sim made grown up). Each one once; the Encyclo shows the one of the Sim's age again.
const CHILDHOOD: Step[] = [
  { id: 'bienvenue', title: tr('Akwaba à Babi !'), text: () => tr("Moi c'est Koffi, le grand frère du quartier. Je vais te montrer comment ça marche, pas à pas. Ici c'est Abidjan, et ta vie commence au berceau !") },
  { id: 'besoins', title: tr('Tes besoins'), target: 'besoins', simple: { text: () => tr("Tes besoins sont dans « Moi », en bas à droite : manger, l'énergie, la propreté, les amis et le moral. Ils baissent avec le temps. Quand l'un passe au rouge, un point rouge s'allume sur « Moi » et ton but, en haut, te dit quoi faire.") }, text: () => tr("Ces cinq ronds, c'est toi : manger, l'énergie, la propreté, les amis et le moral. Ils baissent avec le temps (vite, chez un bébé !). Un rond au rouge ? Occupe-toi de lui tout de suite.") },
  {
    id: 'marcher',
    title: tr('Bouger'),
    target: 'vue',
    text: (desk) => (desk ? tr('Les flèches (ou ZQSD) pour avancer, la souris pour tourner la vue. Tu peux aussi cliquer sur le sol : ton perso y va.') : tr('Touche le sol : ton perso y va. Glisse ton doigt sur l’écran pour tourner la vue ; ce bouton la change (de haut, de près, à l’épaule).')),
    task: tr('Fais quelques pas.'),
    done: (s) => s.moved > 3,
  },
  {
    id: 'camera',
    title: tr('Tourner la vue'),
    target: 'vue',
    text: (desk) =>
      desk
        ? tr('Clic gauche et glisse : la vue se déplace (ou tourne autour de toi, de près). Clic droit et glisse : elle pivote. La molette : zoomer, dézoomer.')
        : tr('☝️ Un doigt qui glisse : la vue se déplace (de près, elle tourne autour de toi). ✌️ Deux doigts : écarte-les pour zoomer, pince pour reculer, tourne-les comme une clé pour faire pivoter la vue. Ce bouton change de vue : de haut, de près, à l’épaule.'),
    task: tr('Fais pivoter la vue.'),
    done: (s) => s.turned > 0.6,
  },
  { id: 'maison', title: tr('Chez toi'), target: 'que-faire', text: () => tr("Tu vis chez papa et maman. Entre dans la maison : les icônes au-dessus des meubles, c'est ce qu'on fait ici. Le biberon, la bouillie, le bain avec maman, le hochet, dormir…"), task: tr('Entre chez toi et touche « Que faire ? ».'), done: (s) => !!s.menu },
  { id: 'bebe', title: tr('Un bébé, ça se gère !'), text: () => tr("Après manger, bébé fait caca, pipi, il pleure ou il vomit : maman (ou la nounou) arrive et nettoie. Fais un câlin à maman quand ton moral baisse, et dors quand l'énergie est basse.") },
  { id: 'parents', title: tr('Papa et maman'), text: () => tr("Ils sont là toute la journée : maman à la cuisine aux repas, papa au salon le soir. Touche-les pour leur parler : un câlin, ta journée, un conseil… et plus tard l'argent de poche !") },
  { id: 'rue', title: tr('La sortie en poussette'), text: () => tr('« Voir la rue » : tu sors dans ta poussette, maman pousse et toi tu choisis où aller. Un bébé reste dans sa commune : le reste de Babi, tu le découvres en grandissant.') },
  { id: 'phone', title: tr('Le téléphone'), target: 'phone', text: () => tr("Même petit, tu as le téléphone de la maison : les Jeux, l'Encyclo (tout sur Babi), Messages et Amis pour causer avec les autres joueurs, la Boutique, et tes Idées à nous envoyer."), task: tr('Ouvre le téléphone.'), done: (s) => s.overlay === 'phone' },
  { id: 'amis', title: tr('Les autres joueurs'), text: () => tr("Les autres bébés, enfants et grands que tu croises sont de vrais joueurs : touche-les pour faire connaissance et devenir amis. Entre amis, on s'écrit et on joue ensemble.") },
  { id: 'grandir', title: tr('Tu grandis en jouant'), text: () => tr("Bébé pendant 2 h de jeu, puis enfant et ado (l'école en semaine le matin). Appli fermée, ton âge t'attend : c'est en jouant que tu grandis. À 18 ans tu quittes la maison avec l'argent de départ de ta famille : le boulot, ton logement, ta vie.") },
  { id: 'fin', title: tr("C'est toi le boss !"), text: () => tr("Voilà, tu sais tout pour commencer. Je reviens te voir à tes 18 ans pour la suite. Pour revoir ce tuto : l'Encyclo, dans le téléphone. On se voit au grin !") },
]
const ADULTHOOD: Step[] = [
  {
    id: 'bienvenue',
    title: tr('Te voilà grand·e !'),
    // Koffi says « encore » only to those who had his childhood chapter (born adult with « naitre-adulte », it's the first time).
    text: () =>
      read(KEY) === 'done'
        ? tr("C'est encore Koffi. Maintenant c'est ta vie d'adulte à Abidjan : tu travailles, tu sors, tu te fais des amis, à ton rythme. Le temps passe quand tu joues : appli fermée, ton perso t'attend.")
        : tr("Moi c'est Koffi, le grand frère du quartier. Ici c'est ta vie d'adulte à Abidjan : tu travailles, tu sors, tu te fais des amis, à ton rythme. Le temps passe quand tu joues : appli fermée, ton perso t'attend."),
  },
  { id: 'besoins', title: tr('Tes besoins'), target: 'besoins', simple: { text: () => tr("Tes besoins sont dans « Moi », en bas à droite : manger, l'énergie, la propreté, les amis et le moral. Ils baissent avec le temps. Quand l'un passe au rouge, un point rouge s'allume sur « Moi » et ton but, en haut, te dit quoi faire.") }, text: () => tr("Ces cinq ronds : manger, l'énergie, la propreté, les amis et le moral. Ils baissent avec le temps. Quand un rond passe au rouge, occupe-toi de lui !") },
  {
    id: 'marcher',
    title: tr('Marcher'),
    target: 'vue',
    text: (desk) => (desk ? tr('Marche avec les flèches (ou ZQSD), Maj pour courir. Ou clique sur le sol : ton perso y va. Glisse avec la souris pour tourner la vue.') : tr("Touche le sol : ton perso y va. Ce bouton change la vue ; en vue épaule, un rond apparaît pour marcher. Glisse l'écran pour tourner la vue.")),
    task: tr('Fais quelques pas.'),
    done: (s) => s.moved > 4,
  },
  {
    id: 'camera',
    title: tr('Tourner la vue'),
    target: 'vue',
    text: (desk) =>
      desk
        ? tr('Clic gauche et glisse : la vue se déplace (ou tourne autour de toi, de près). Clic droit et glisse : elle pivote. La molette : zoomer, dézoomer.')
        : tr('☝️ Un doigt qui glisse : la vue se déplace (de près, elle tourne autour de toi). ✌️ Deux doigts : écarte-les pour zoomer, pince pour reculer, tourne-les comme une clé pour faire pivoter la vue. Ce bouton change de vue : de haut, de près, à l’épaule.'),
    task: tr('Fais pivoter la vue.'),
    done: (s) => s.turned > 0.6,
  },
  { id: 'ou-aller', title: tr('Où aller ?'), target: 'ou-aller', simple: { text: () => tr("Touche « Ici » : la petite carte du quartier et tous ses lieux, le maquis, le marché, l'église ou la mosquée, ton futur boulot… Juste au-dessus, les joueurs qui sont là et le grin de ta commune."), task: tr('Touche « Ici ».') }, text: () => tr("Tous les lieux du quartier sont là : le maquis, le marché, l'église ou la mosquée, ton futur boulot…"), task: tr('Touche « Où aller ? ».'), done: (s) => s.whereTo },
  { id: 'lieu', title: tr('Un lieu'), text: () => tr("Choisis un lieu : ton perso y marche (si c'est loin, une moto-taxi te propose de t'emmener). Arrivé, touche son panneau : tu vois tout ce qu'on peut y faire."), task: tr('Ouvre un lieu.'), done: (s) => !!s.placeId },
  { id: 'activite', title: tr('Les activités'), text: () => tr('Chaque activité prend du temps et remplit tes besoins, ou te paie au boulot. Pendant certaines, un bouton doré « Défi » te propose un petit jeu : faire le thé, le slalom en ski nautique, la liste de courses…') },
  { id: 'phone', title: tr('Ton téléphone'), target: 'phone', text: () => tr('Boulot pour trouver un travail, Logement pour ta maison, et le Store pour les applis : taxis, livraison, Bolide pour ton vélo, ta moto ou ta voiture, les jeux…'), task: tr('Ouvre ton téléphone.'), done: (s) => s.overlay === 'phone' },
  { id: 'carte', title: tr('La carte'), target: 'carte', text: () => tr("La carte d'Abidjan et du pays : touche une autre commune pour y aller, en woro-woro, en taxi ou avec ton propre véhicule. Le chauffeur vient te chercher."), task: tr('Ouvre la carte.'), done: (s) => s.overlay === 'map' },
  { id: 'gens', title: tr('Les gens'), text: () => tr("Touche quelqu'un dans la rue pour lui parler. Au grin, on joue aux dames et au 8 américain ; tes amis du jeu t'écrivent sur Gbairai.") },
  { id: 'fin', title: tr("C'est toi le boss !"), text: () => tr("Tu sais l'essentiel, le reste tu le découvres en vivant. Pour revoir ce tuto : l'Encyclo, dans ton téléphone. On se voit au grin !") },
]
/** The chapter for the Sim's age. */
export type Chapter = 'enfance' | 'adulte'
const CHAPTERS: Record<Chapter, Step[]> = { enfance: CHILDHOOD, adulte: ADULTHOOD }
/** The adult chapter, seen (the childhood one is KEY, the first tuto). */
const ADULT_KEY = 'babi.tuto.adulte'
/** Grown up, the adult chapter not seen yet (after a childhood played here). */
export const adultChapterDue = () => read(KEY) === 'done' && read(ADULT_KEY) !== 'done'

export const KOFFI = { ...randomLook('homme', rng('koffi-guide')), outfit: 'jersey', outfitColor: '#ff7a00', accessory: 'cap' }
const mouse = () => typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches

// The step reached, kept on this device per Sim and chapter: a reload goes on from it (there's no tuto state on the server, only its funnel).
const stepKey = (simId: string | undefined, chapter: Chapter) => (simId ? `babi.tuto.step.${simId}.${chapter}` : null)
const savedStep = (key: string | null, n: number) => {
  if (!key) return 0
  const v = Number(read(key))
  return Number.isInteger(v) && v > 0 && v < n ? v : 0
}
const keep = (key: string | null, k: number | null) => {
  if (!key) return
  try {
    if (k === null) localStorage.removeItem(key)
    else localStorage.setItem(key, String(k))
  } catch {
    /* private window */
  }
}

/** « premiers-pas-clairs »: the guide's name, another one when the player's own Sim is called Koffi too. */
const fold = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
export const guideName = (firstName?: string) => (premiersOpen() && firstName && fold(firstName) === 'koffi' ? 'Yao' : 'Koffi')
/** The steps that point at the bottom bar or the phone: what's open over them is closed first (« premiers-pas-clairs »). */
const BOTTOM = new Set(['phone', 'carte', 'besoins', 'ou-aller'])

export function Tutorial({ state, onEnd, chapter = 'adulte', simple = false, simId, firstName, onClear }: { state: TutoState; onEnd: () => void; /** The Sim it's for: the step reached is kept for it. */ simId?: string; /** The player's Sim's first name (the guide never has the same, « premiers-pas-clairs »). */ firstName?: string; /** Closes a place's sheet over the bottom bar (« premiers-pas-clairs »). */ onClear?: () => void; /** Growing up at home, or an adult's life. */ chapter?: Chapter; /** The calmer screen (update « ecran-simple »): its words where they differ. */ simple?: boolean }) {
  const STEPS = CHAPTERS[chapter]
  const premiers = premiersOpen()
  const guide = guideName(firstName)
  // (Koffi's own words, with the guide's name.)
  const named = (x: string) => (guide === 'Koffi' ? x : x.replace(/Koffi/g, guide))
  const saveKey = stepKey(simId, chapter)
  const [k, setK] = useState(() => savedStep(saveKey, STEPS.length))
  useEffect(() => keep(saveKey, k), [saveKey, k])
  const [bravo, setBravo] = useState(false)
  const desk = useMemo(mouse, [])
  const step = STEPS[k]
  // How far the Sim walked since the step began.
  const from = useRef<[number, number]>([...whereabouts.sim])
  const [moved, setMoved] = useState(0)
  // How far the view turned since the step began (radians, whichever way).
  const heading = useRef(whereabouts.heading)
  const [turned, setTurned] = useState(0)
  useEffect(() => {
    from.current = [...whereabouts.sim]
    heading.current = whereabouts.heading
    setMoved(0)
    setTurned(0)
    if (!step.done) return
    const t = setInterval(() => {
      setMoved(Math.hypot(whereabouts.sim[0] - from.current[0], whereabouts.sim[1] - from.current[1]))
      setTurned(Math.abs(Math.atan2(Math.sin(whereabouts.heading - heading.current), Math.cos(whereabouts.heading - heading.current))))
    }, 300)
    return () => clearInterval(t)
  }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  // Where the thing it's about is on the screen.
  const [ring, setRing] = useState<DOMRect | null>(null)
  // The walking pad (shoulder view, bottom left): the card low on the screen must not hide it (« Fais quelques pas »).
  const [pad, setPad] = useState<DOMRect | null>(null)
  useEffect(() => {
    // « premiers-pas-clairs »: the target as seen (the map's icon in the phone, when the phone is open), never one hidden.
    const seen = (sel: string) => [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).find((r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight)
    const find = () => {
      if (premiers && step.target) {
        setRing((step.target === 'carte' ? seen('[data-tour="carte-phone"]') : undefined) ?? seen(`[data-tour="${step.target}"]`) ?? null)
      } else setRing(step.target ? (document.querySelector(`[data-tour="${step.target}"]`)?.getBoundingClientRect() ?? null) : null)
      const p = document.querySelector('[data-tour="pad"]')?.getBoundingClientRect()
      setPad((was) => (p && p.height > 0 ? (was && was.top === p.top && was.right === p.right ? was : p) : null))
    }
    find()
    const t = setInterval(find, 400)
    return () => clearInterval(t)
  }, [step.target, premiers])
  // « premiers-pas-clairs »: a step pointing at the bottom bar or the phone, a place's sheet over it closed first.
  useEffect(() => {
    if (premiers && step.target && BOTTOM.has(step.target)) onClear?.()
  }, [step.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // The tutorial's funnel (backend auth/funnel.go): started; finished (the last step done) or skipped.
  useEffect(() => {
    void api.funnel('tuto_start')
  }, [])
  // The admin's « Nouveaux joueurs » (lib/premiersPas.ts): the step on screen, where a new player may leave.
  useEffect(() => screenSeen(`tuto:${step.id}`), [step.id])
  const end = (finished = false) => {
    void api.funnel(finished ? 'tuto_done' : 'tuto_skip')
    write(KEY)
    write(FIRST)
    if (chapter === 'adulte') write(ADULT_KEY)
    keep(saveKey, null)
    closeTutorial()
    onEnd()
  }
  const next = () => (k + 1 < STEPS.length ? setK(k + 1) : end(true))
  // Done by doing it: « Bravo », and on.
  const did = !!step.done?.({ ...state, moved, turned })
  useEffect(() => {
    if (!did || bravo) return
    haptic('success')
    setBravo(true)
    const t = setTimeout(() => (setBravo(false), next()), 1100)
    return () => clearTimeout(t)
  }, [did]) // eslint-disable-line react-hooks/exhaustive-deps
  // The card away from what it points at: up top when that's low on the screen.
  const top = !!ring && ring.top + ring.height / 2 > window.innerHeight / 2
  // Low on the screen and over the pad (the card is centred, 400 px at most): lifted just above it.
  const cardLeft = (window.innerWidth - Math.min(400, window.innerWidth - 20)) / 2
  const lift = !top && pad && pad.right > cardLeft ? { bottom: window.innerHeight - pad.top + 8 } : undefined
  // « premiers-pas-clairs »: walking and turning the view, the perso is in the middle of the screen, just above the
  // card at the bottom: the card goes up, under the button it points at.
  const high = premiers && step.target === 'vue' && !!ring
  const place = high ? { top: ring.bottom + 14, bottom: 'auto' } : lift
  return (
    <>
      {ring && (
        <span className="pointer-events-none fixed z-[70] rounded-[24px] border-4 border-[#ffc233]" style={{ left: ring.left - 6, top: ring.top - 6, width: ring.width + 12, height: ring.height + 12, boxShadow: '0 0 0 9999px rgba(15,18,48,0.28)', animation: 'tuto-ring 1.4s ease-in-out infinite' }} />
      )}
      <div data-hud className={`pointer-events-auto fixed left-1/2 z-[71] w-[min(400px,calc(100vw-20px))] -translate-x-1/2 ${top && !high ? 'top-[max(0.75rem,var(--sat,env(safe-area-inset-top)))]' : high ? '' : 'bottom-[calc(6.25rem+var(--sab,env(safe-area-inset-bottom))+var(--hud-lift,0px))]'}`} style={place} data-tuto-card>
        <div key={step.id} className="card animate-pop p-3">
          <div className="flex items-start gap-3">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-gradient-to-b from-[#ffd36e] to-[#ff8a3d] ring-2 ring-white">
              <Portrait look={KOFFI} gender="homme" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="label">{named(tr('Koffi · {0}/', { 0: k + 1 }))}{STEPS.length}</span>
                <button className="ml-auto grid h-7 w-7 place-items-center rounded-full bg-[var(--color-canvas)]" onClick={() => end()} aria-label={tr('Passer le tuto')} title={tr('Passer le tuto')}>
                  <X size={15} />
                </button>
              </div>
              <div className="font-display text-[17px] leading-tight font-extrabold">{step.title}</div>
              <p className="mt-1 text-[13.5px] leading-snug font-bold text-[var(--color-ink)]">{named(simple && step.simple ? step.simple.text() : step.text(desk))}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <div className="flex flex-1 gap-1">
              {STEPS.map((s, i) => (
                <span key={s.id} className={`h-1.5 flex-1 rounded-full ${i < k ? 'bg-[var(--color-emerald)]' : i === k ? 'bg-[var(--color-orange)]' : 'bg-[var(--color-canvas)]'}`} />
              ))}
            </div>
          </div>
          {step.task ? (
            <div className={`mt-2.5 flex items-center gap-2 rounded-2xl px-3 py-2 text-[13.5px] font-extrabold ${bravo ? 'bg-[#d3f9d8] text-[#2b8a3e]' : 'bg-[#fff3c4] text-[#8a5a00]'}`}>
              {bravo ? <Check size={17} strokeWidth={3} /> : <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[#ff7a00]" />}
              <span className="flex-1">{bravo ? tr('Bravo !') : tr('À toi : {task}', { task: (simple && step.simple?.task) || step.task })}</span>
              {!bravo && (
                <button className="text-[12px] font-extrabold text-[var(--color-ink-soft)] underline" onClick={next}>
                  {tr('Plus tard')}
                </button>
              )}
            </div>
          ) : (
            <button className="btn mt-2.5 w-full !py-2.5 !text-sm" onClick={next}>
              {k + 1 < STEPS.length ? (
                <>
                  {tr('Suivant')} <ChevronRight size={16} />
                </>
              ) : (
                tr("C'est parti !")
              )}
            </button>
          )}
        </div>
      </div>
    </>
  )
}
