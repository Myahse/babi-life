// The economy apps of the in-game phone: Boulot and Logement (money is in Waye).
import { cityOf, ESPACE_CAREERS } from '../lib/espace'
import { FERME_CAREERS, FERME_KEY } from '../lib/ferme'
import { building, doneAt } from '../game/chantier'
import { BadgeCheck, CalendarClock, Hammer, LandPlot, Clock3, Footprints, House, Map as MapIcon, MapPin, TrendingUp, TriangleAlert } from 'lucide-react'
import { api, type LotWhere } from '../lib/api'
import { CommunePicker, LotOffers } from '../components/Lots'
import { Immo } from '../components/Immo'
import { LotMap, lotMapReady } from '../components/LotMap'
import { useLotPlace } from '../store/lotPlace'
import { keyOpen, useFeatures } from '../lib/features'
import type { ActionResult, Commune, Plot, Sim, World } from '../lib/types'
import { iconFor, kindColors } from '../components/icons'
import { Chip, Coin, IconTile, Row } from '../components/ui'
import { DEPOSIT_WEEKS, OWN_HOUSE, actionLength, amount, duration, hours, housingOf, neededToPromote, untilSaturday } from '../game/rules'
import { useState } from 'react'
import { aCommune } from '../lib/french'
import { t as tr, tx } from '../lib/i18n'
import { ExamsNeeded } from '../components/ExamsNeeded'
import { LYCEES, examsGateOn, examsLabel, workMissing } from '../game/examens'
import { PREMIERS_KEY } from '../lib/premiersPas'

export type Act = (label: string, icon: string, kind: string, call: () => Promise<ActionResult>) => Promise<boolean>

type AppProps = { world: World; sim: Sim; commune: Commune; act: Act }

/* ---------- Boulot ---------- */

/** The careers whose rung asks for a diploma (update « parcours-etudes », backend game.DiplomaGates). */
const DIPLOMA_NEEDED: Record<string, () => string> = {
  droit: () => tr('avocat·e : Master de droit'),
  sante: () => tr('médecin : doctorat en médecine'),
  pharmacie: () => tr('pharmacien·ne : doctorat en pharmacie'),
  enseignement: () => tr('professeur·e : une Licence'),
  // L'espace (backend game/espaceCarriere.go): the selection first, then the diplomas past the first rung.
  astronaute: () => tr('sélection au centre de Sassandra, puis un Master ou un diplôme d’ingénieur'),
  'ingenieur-lancement': () => tr('ingénieur·e : diplôme d’ingénieur'),
  'controle-mission': () => tr('contrôleur·se : une Licence'),
  'pas-de-tir': () => tr('technicien·ne confirmé·e : un BTS'),
  // L'agriculture (backend game/ferme.go).
  agronome: () => tr('agronome : une Licence en sciences'),
  veterinaire: () => tr('vétérinaire : un Master en sciences ou en médecine'),
}

export function JobsApp({ world, sim, commune, act, onWalk, onMap, onAutoWork, onEtudes, onGoPlace, onLycee }: AppProps & { onWalk: (id: string) => void; onMap: () => void; /** The switch: to work by oneself as the hours come. */ onAutoWork: (on: boolean) => Promise<void>; /** The phone's « Études » app (its lycées, out of this commune). */ onEtudes?: () => void; /** « premiers-pas-clairs »: « Y aller » to a place of the city (the trip ready in another commune). */ onGoPlace?: (id: string) => void; /** « premiers-pas-clairs »: to the nearest lycée. */ onLycee?: () => void }) {
  const city = cityOf(world, sim.city)!
  const career = world.careers.find((c) => c.id === sim.career)
  // L'armée behind its update (backend game/armee.go).
  const armee = keyOpen(useFeatures(), 'armee')
  // Astrélia's jobs behind « espace » (backend game/espaceCarriere.go).
  const espace = keyOpen(useFeatures(), 'espace')
  // The careers of the land behind « agriculture » (backend game/ferme.go).
  const ferme = keyOpen(useFeatures(), FERME_KEY)
  const gigs = city.communes.flatMap((cm) =>
    cm.places.flatMap((p) => world.kinds[p.kind].interactions.filter((it) => it.cost < 0).map((it) => ({ place: p, commune: cm, it }))),
  )

  const gigsDone = !!sim.today?.boulot?.max && sim.today.boulot.got >= sim.today.boulot.max
  const etudes = keyOpen(useFeatures(), 'parcours-etudes')
  // « examens-avant-travail » (game/examens.ts): the exams each career asks for, and the way to the lycée.
  const exams = examsGateOn()
  const lyceeHere = commune.places.find((p) => LYCEES.has(p.id))
  const premiers = keyOpen(useFeatures(), PREMIERS_KEY)
  const toLycee = () => (premiers && onLycee ? onLycee() : lyceeHere ? onWalk(lyceeHere.id) : onEtudes ? onEtudes() : onMap())
  // « premiers-pas-clairs »: a place in another commune, « Y aller » (the trip ready), not the map to search.
  const goTo = (id: string, here: boolean) => (here ? onWalk(id) : premiers && onGoPlace ? onGoPlace(id) : onMap())
  return (
    <div className="space-y-4">
      <DayCard sim={sim} />
      {/* « premiers-pas-clairs »: no career without the BEPC, said first (« Étape 1 »), with the way to the lycée. */}
      {premiers && !career && workMissing(sim, 'maquis').length > 0 && <ExamsNeeded sim={sim} career="maquis" onLycee={toLycee} />}
      {career ? (
        <CareerCard world={world} sim={sim} commune={commune} act={act} onWalk={onWalk} onMap={onMap} onAutoWork={onAutoWork} toLycee={toLycee} goTo={premiers ? goTo : undefined} />
      ) : (
        <div className="rounded-[22px] bg-[#fff4e8] p-4">
          <div className="font-display text-lg font-extrabold">{tr('Tu cherches du travail')}</div>
          <p className="text-sm font-semibold text-[var(--color-ink-soft)]">{tr("Choisis un métier. Tu commences en bas de l'échelle, mais chaque service bien fait te rapproche d'une promotion.")}</p>
        </div>
      )}

      <section>
        <h4 className="label mb-2">{career ? tr('Changer de métier') : tr('Métiers')}</h4>
        <ul className="motion-stagger space-y-2">
          {world.careers
            .filter((c) => c.id !== sim.career && (c.id !== 'armee' || armee) && (!ESPACE_CAREERS.includes(c.id) || espace) && (!FERME_CAREERS.includes(c.id) || ferme))
            .map((c) => (
              <Row
                key={c.id}
                icon={iconFor(c.icon)}
                colors={kindColors(c.kind)}
                title={c.label}
                sub={(exams ? `${tr('examens : {0}', { 0: examsLabel(c.id) })} · ` : '') + tr("{title} · {0} · jusqu'à {title2}", { title: c.levels[0].title, 0: hours(c), title2: c.levels.at(-1)!.title }) + (etudes && DIPLOMA_NEEDED[c.id] ? ` · ${DIPLOMA_NEEDED[c.id]()}` : '')}
                onClick={() => act(`Postuler en ${c.label.toLowerCase()}`, c.icon, c.kind, () => api.career(sim.id, c.id))}
              >
                <Chip tone="good">{tx('+{0} Djai', { 0: amount(c.levels[0].pay) })}</Chip>
              </Row>
            ))}
        </ul>
      </section>

      {gigs.length > 0 && (
        <section>
          <h4 className="label mb-2">{tr('Petits boulots')}</h4>
          {gigsDone && <p className="mb-2 text-sm font-bold text-[var(--color-ink-soft)]">{tr("Plus de petit boulot aujourd'hui : reviens demain.")}</p>}
          <ul className="motion-stagger space-y-2">
            {gigs.map(({ place, commune: cm, it }) => (
              <Row key={place.id + it.id} icon={iconFor(it.icon)} colors={kindColors(place.kind)} title={it.label} sub={`${place.name} · ${cm.name}`} onClick={() => goTo(place.id, cm.id === commune.id)}>
                <Chip tone="good">{tx('+{0} Djai', { 0: amount(-it.cost) })}</Chip>
                {premiers && <YAller />}
              </Row>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/**
 * The day so far, against its limits (backend game/money.go): the shift paid
 * once a day, the petits boulots, all that's earned by playing. Djai stays
 * scarce: the counters say where the day stands, from midnight to midnight.
 */
function DayCard({ sim }: { sim: Sim }) {
  const t = sim.today
  if (!t) return null
  const shift = t.travail
  const gigs = t.boulot
  const total = t.total
  return (
    <div className="rounded-[22px] bg-[var(--color-canvas)] p-4">
      <div className="label mb-2">{tr('Ta journée')}</div>
      <div className="flex flex-wrap gap-1.5">
        {sim.career && <Chip tone={shift?.times ? 'neutral' : 'good'}>{shift?.times ? tr('Service du jour fait') : tr('Service du jour à faire')}</Chip>}
        {gigs?.max ? (
          <Chip tone={gigs.got >= gigs.max ? 'neutral' : 'good'}>
            {tx('Petits boulots : {0} / {1} Djai', { 0: amount(gigs.got), 1: amount(gigs.max) })}
          </Chip>
        ) : null}
        {total?.max ? (
          <Chip tone="neutral">
            <Coin size={13} /> {tx('Gagné en jouant : {0} / {1} Djai', { 0: amount(total.got), 1: amount(total.max) })}
          </Chip>
        ) : null}
      </div>
      <p className="mt-2 text-xs font-semibold text-[var(--color-ink-soft)]">{tx("Un service payé par jour, des petits boulots jusqu'à leur plafond, et au plus {0} Djai gagnés en jouant par jour. Tout repart à zéro à minuit.", { 0: amount(total?.max ?? 20000) })}</p>
    </div>
  )
}

/** « Y aller » on a row (« premiers-pas-clairs »): the row's tap takes the Sim there. */
function YAller() {
  return (
    <span className="ml-1 flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-ink)] px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap text-white" data-y-aller>
      <MapPin size={12} /> {tr('Y aller')}
    </span>
  )
}

function CareerCard({ world, sim, commune, act, onWalk, onMap, onAutoWork, toLycee, goTo }: AppProps & { onWalk: (id: string) => void; onMap: () => void; onAutoWork: (on: boolean) => Promise<void>; toLycee: () => void; /** « premiers-pas-clairs »: « Y aller » to a workplace. */ goTo?: (id: string, here: boolean) => void }) {
  const [saving, setSaving] = useState(false)
  const c = world.careers.find((x) => x.id === sim.career)!
  const level = c.levels[sim.careerLevel]
  const next = c.levels[sim.careerLevel + 1]
  const need = neededToPromote(sim.careerLevel)
  const city = cityOf(world, sim.city)!
  const all = city.communes.flatMap((cm) => cm.places.filter((p) => p.kind === c.kind || c.also?.includes(p.kind)).map((p) => ({ p, cm })))
  // (« premiers-pas-clairs »: the nearest first.)
  const at = city.communes.find((x) => x.id === sim.commune) ?? commune
  const far = (x: (typeof all)[number]) => (x.cm.id === commune.id ? -1 : 0) + Math.hypot((x.p.lat || x.cm.lat) - at.lat, (x.p.lng || x.cm.lng) - at.lng)
  const workplaces = goTo ? [...all].sort((a, b) => far(a) - far(b)) : all
  const colors = kindColors(c.kind)

  return (
    <div className="space-y-3">
      <div className="rounded-[22px] p-4 text-white" style={{ background: `linear-gradient(150deg, ${colors[0]}, ${colors[1]})` }}>
        <div className="flex items-center gap-3">
          <IconTile icon={iconFor(c.icon)} colors={['#ffffff55', '#ffffff22']} size={52} />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="label !text-white/85">
              {tx('{label} · niveau {0}/{length}', { label: c.label, 0: sim.careerLevel + 1, length: c.levels.length })}
            </div>
            <div className="truncate font-display text-[22px] font-extrabold">{level.title}</div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Chip tone="dark">
            <Coin size={13} /> {tx('{0} Djai / service', { 0: amount(level.pay) })}
          </Chip>
          <Chip tone="dark">
            <Clock3 size={12} /> {hours(c)} · {duration(actionLength(c.minutes))}
          </Chip>
        </div>
        {next ? (
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="flex items-center gap-1">
                <TrendingUp size={13} /> {tx('Prochain : {title}', { title: next.title })}
              </span>
              <span className="tnum">
                {Math.min(sim.performance, need)}/{need}
              </span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-black/20">
              <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${(Math.min(sim.performance, need) / need) * 100}%` }} />
            </div>
            <p className="mt-1.5 text-[11px] font-bold text-white/85">{tr('Va au travail de bonne humeur : un perso content travaille mieux.')}</p>
          </div>
        ) : (
          <div className="mt-3 flex items-center gap-1.5 text-sm font-extrabold">
            <BadgeCheck size={16} /> {tr('Sommet de la carrière !')}
          </div>
        )}
      </div>

      {/* « examens-avant-travail »: the post waits for its exams (nothing once they're retaken). */}
      <ExamsNeeded sim={sim} career={c.id} onLycee={toLycee} />

      {/* Going to work by itself: as the shift's hours come, at a workplace of the commune it's in (backend sims/jobs.go). */}
      <button
        role="switch"
        aria-checked={!!sim.autoWork}
        disabled={saving}
        onClick={async () => {
          setSaving(true)
          await onAutoWork(!sim.autoWork)
          setSaving(false)
        }}
        className="flex w-full items-center gap-3 rounded-[20px] bg-[#fff4e8] p-3 text-left"
      >
        <CalendarClock size={22} className="shrink-0 text-[var(--color-orange)]" />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block font-display text-[15px] font-extrabold">{tr('Travail automatique')}</span>
          <span className="block text-xs font-bold text-[var(--color-ink-soft)]">{tx("Va au travail tout·e seul·e dès {0}, s'il y a un lieu de travail dans la commune.", { 0: hours(c).split('–')[0] })}</span>
        </span>
        <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${sim.autoWork ? 'bg-[var(--color-emerald)]' : 'bg-black/20'}`}>
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${sim.autoWork ? 'left-6' : 'left-1'}`} />
        </span>
      </button>

      <h4 className="label">{tr('Où travailler')}</h4>
      <ul className="motion-stagger space-y-2">
        {workplaces.map(({ p, cm }) => {
          const here = cm.id === commune.id
          return (
            <Row key={p.id} icon={iconFor(world.kinds[p.kind].icon)} colors={colors} title={p.name} sub={here ? tr('{name} · tu es ici', { name: cm.name }) : cm.name} onClick={() => (goTo ? goTo(p.id, here) : here ? onWalk(p.id) : onMap())}>
              {goTo ? <YAller /> : here ? <Footprints size={18} className="text-[var(--color-ink-soft)]" /> : <MapIcon size={18} className="text-[var(--color-ink-soft)]" />}
            </Row>
          )
        })}
        {workplaces.length === 0 && <p className="text-sm font-bold text-[var(--color-ink-soft)]">{tr('Pas de lieu de travail dans cette ville. Prends le car !')}</p>}
      </ul>
      <button className="btn btn-soft w-full" onClick={() => act('Démissionner', 'door-open', c.kind, () => api.career(sim.id, ''))}>
        {tr('Démissionner')}
      </button>
    </div>
  )
}

/* ---------- Logement ---------- */

export function HomeApp({ world, sim, commune, act, onBuild, onWalk, onMap }: AppProps & { onBuild?: (lot: number) => void; onWalk?: (id: string) => void; onMap?: () => void }) {
  const home = housingOf(world, sim)
  const homeCity = world.cities.find((c) => c.id === sim.homeCity)!
  const homeCommune = homeCity.communes.find((c) => c.id === sim.homeCommune)!
  // Where to rent: any commune of any town (where the Sim is at first).
  const [to, setTo] = useState<LotWhere>({ city: sim.city, commune: sim.commune })
  const toName = world.cities.find((c) => c.id === to.city)?.communes.find((c) => c.id === to.commune)?.name ?? commune.name
  const livesThere = to.city === sim.homeCity && to.commune === sim.homeCommune
  const due = untilSaturday(sim.gameMinutes)
  const immo = keyOpen(useFeatures(), 'immobilier')

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[var(--color-orange)] p-4 text-white">
        <div className="flex items-center gap-3">
          <IconTile icon={iconFor(home.icon)} colors={['#ffffff55', '#ffffff22']} size={52} />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="label !text-white/85">
              {tx('Chez toi · {name}, {name2}', { name: homeCommune.name, name2: homeCity.name })}
            </div>
            <div className="truncate font-display text-[22px] font-extrabold">{home.label}</div>
          </div>
        </div>
        <p className="mt-2 text-sm leading-snug font-bold text-white/90">{home.hint}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {home.id === OWN_HOUSE ? (
            <Chip tone="dark">{tr('Propriétaire · pas de loyer')}</Chip>
          ) : (
            <>
              <Chip tone="dark">
                <Coin size={13} /> {tx('{0} Djai / semaine', { 0: amount(home.rent) })}
              </Chip>
              <Chip tone="dark">
                <CalendarClock size={12} /> {tx('Loyer samedi · dans {0}', { 0: duration(due) })}
              </Chip>
            </>
          )}
          <Chip tone="dark">{tx('Confort {0} %', { 0: Math.round(home.comfort * 100) })}</Chip>
        </div>
      </div>

      <MyLot world={world} sim={sim} act={act} onBuild={onBuild} onWalk={onWalk} onMap={onMap} />

      {immo && <Immo sim={sim} act={act} />}

      {sim.rentArrears > 0 && (
        <div className="flex items-center gap-3 rounded-[20px] bg-[#ffe8ec] p-3">
          <TriangleAlert className="shrink-0 text-[#d81b3f]" />
          <div className="min-w-0 flex-1 text-sm leading-snug font-bold text-[#a3122f]">
            {tx("Tu dois {0} Djai au propriétaire. Encore un samedi sans payer et c'est l'expulsion.", { 0: amount(sim.rentArrears) })}
          </div>
          <button className="btn shrink-0 !px-3 !py-2 !text-sm" disabled={sim.money < sim.rentArrears} onClick={() => act('Payer le propriétaire', 'house', 'home', () => api.repay(sim.id, 'rent', sim.rentArrears))}>
            {tr('Payer')}
          </button>
        </div>
      )}

      <section>
        <h4 className="label mb-1">{tr('Déménager')}</h4>
        <CommunePicker label={tr('Où ?')} sim={sim} where={to} onChange={setTo} mark={(c, cm) => (c === sim.homeCity && cm === sim.homeCommune ? tr('chez toi') : '')} />
        <p className="mb-2 text-xs font-semibold text-[var(--color-ink-soft)]">{tx("Caution de {DEPOSIT_WEEKS} semaines de loyer à l'entrée. Ton nouveau chez-toi sera {0}.", { DEPOSIT_WEEKS, 0: aCommune(toName) })}</p>
        <ul className="motion-stagger space-y-2">
          {world.housings.map((h) => {
            const current = h.id === sim.housing && livesThere
            const deposit = h.rent * DEPOSIT_WEEKS
            const blocked = current || sim.rentArrears > 0 || sim.money < deposit
            return (
              <li key={h.id} className={`flex items-center gap-3 rounded-[20px] bg-[var(--color-canvas)] p-2.5 ${blocked && !current ? 'opacity-60' : ''}`}>
                <IconTile icon={iconFor(h.icon)} colors={kindColors('home')} size={46} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-[16px] leading-tight font-extrabold">{h.label}</span>
                  <span className="block text-xs font-semibold text-[var(--color-ink-soft)]">
                    {tx('{0} Djai/sem · confort {1} %', { 0: amount(h.rent), 1: Math.round(h.comfort * 100) })}
                  </span>
                </span>
                {current ? (
                  <Chip tone="good">
                    <House size={12} /> {tr('Chez toi')}
                  </Chip>
                ) : (
                  <button className="btn shrink-0 !px-3 !py-2 !text-sm" disabled={blocked} onClick={() => act(`Emménager : ${h.label}`, h.icon, 'home', () => api.move(sim.id, h.id, to))}>
                    <Coin size={16} /> {amount(deposit)}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

/** Tes terrains: buy lots (from 18; anywhere, as many as one likes in a commune), build on each, move into one, sell the others (sims/plot.go). */
function MyLot({ world, sim, act, onBuild, onWalk, onMap }: { world: World; sim: Sim; act: Act; onBuild?: (lot: number) => void; onWalk?: (id: string) => void; onMap?: () => void }) {
  const [lots, setLots] = useState<Plot[] | undefined>(undefined)
  const [more, setMore] = useState(false)
  const [version, setVersion] = useState(0)
  const [selling, setSelling] = useState<number | null>(null)
  const done = async (p: Promise<boolean>) => (await p) && setVersion((v) => v + 1)
  const buy = (size: string, label: string, where: LotWhere, upgrade?: number, spot?: { lat: number; lng: number }) => act(label, 'land-plot', 'home', () => api.buyLot(sim.id, size, where, upgrade, spot))
  // An empty lot set somewhere else on the map (an update: lot-carte).
  const [moving, setMoving] = useState<Plot | null>(null)
  const lotMap = keyOpen(useFeatures(), 'lot-carte')
  // The commune seen in 3D: an empty lot is moved right there, in the world (else on the map).
  const shown = useLotPlace((s) => s.shown)
  const move = (p: Plot) => {
    const lot = p.lot!
    if (shown !== lot.commune || sim.city !== lot.city || sim.commune !== lot.commune) return lotMapReady() ? setMoving(p) : undefined
    useLotPlace.getState().start({
      w: lot.w,
      d: lot.d,
      label: tr('Mettre mon terrain ici'),
      moving: p.key,
      onPick: async (spot) => {
        const ok = await act(tr('Déplacer le terrain'), 'land-plot', 'home', () => api.moveLot(sim.id, p.id, spot.lat, spot.lng))
        if (ok) setVersion((v) => v + 1)
        return ok
      },
    })
  }
  const has = !!lots?.length
  return (
    <section className="rounded-[20px] bg-[#eef8f1] p-3">
      <h4 className="label mb-2 flex items-center gap-1.5">
        <LandPlot size={14} /> {lots && lots.length > 1 ? tr('Tes terrains ({length})', { length: lots.length }) : tr('Ton terrain')}
      </h4>
      {lots?.map((p) => {
        const lot = p.lot!
        // Where it is: in this commune (walk there), or elsewhere (go there first).
        const city = world.cities.find((c) => c.id === lot.city)
        const where = city?.communes.find((c) => c.id === lot.commune)?.name ?? lot.commune
        const here = sim.city === lot.city && sim.commune === lot.commune
        const built = p.blocks.length > 0 || p.furniture.length > 0
        return (
          <div key={p.id} className="mb-2 rounded-2xl bg-white/70 p-2.5">
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-display text-[16px] font-extrabold">
                  {tx('{area} m² {0} {1}', { area: lot.area, 0: aCommune(where), 1: city && city.id !== 'abidjan' ? `, ${city.name}` : '' })}
                </span>
                <span className="block text-xs font-semibold text-[var(--color-ink-soft)]">
                  {tx('{w} × {d} m · {0}', { w: lot.w, d: lot.d, 0: building(p) ? tr('les maçons construisent : fini à {0}', { 0: doneAt(p) }) : p.home ? tr('tu y habites : pas de loyer') : p.livable ? tr('maison prête : tu peux emménager') : built ? tr('chantier en cours') : tr('terrain nu') })}
                </span>
              </span>
              {p.home && (
                <Chip tone="good">
                  <House size={12} /> {tr('Chez toi')}
                </Chip>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {here && !p.home && onWalk ? (
                <button className="rounded-full bg-[#1f9a4a] px-3 py-1.5 text-xs font-extrabold text-white" onClick={() => onWalk(`plot:${p.key}`)}>
                  <MapIcon size={13} className="mr-1 inline" /> {tr('Y aller')}
                </button>
              ) : !here && onMap ? (
                <button className="rounded-full bg-[#1f9a4a] px-3 py-1.5 text-xs font-extrabold text-white" onClick={onMap}>
                  <MapIcon size={13} className="mr-1 inline" /> {tr('Y aller')}
                </button>
              ) : null}
              {onBuild && (
                <button className="rounded-full bg-[var(--color-orange)] px-3 py-1.5 text-xs font-extrabold text-white" onClick={() => onBuild(p.id)}>
                  <Hammer size={13} className="mr-1 inline" /> {p.home ? tr('Modifier') : built ? tr('Continuer') : tr('Construire')}
                </button>
              )}
              {p.livable && !p.home && !building(p) && (
                <button className="rounded-full bg-[var(--color-ink)] px-3 py-1.5 text-xs font-extrabold text-white" onClick={() => void done(act('Emménager', 'house', 'home', () => api.moveIn(sim.id, p.id)))}>
                  {tr('Emménager')}
                </button>
              )}
              {lotMap && !built && !building(p) && (
                <button className="rounded-full bg-[var(--color-canvas)] px-3 py-1.5 text-xs font-extrabold" onClick={() => move(p)}>
                  <MapPin size={13} className="mr-1 inline" /> {tr('Déplacer')}
                </button>
              )}
              {!p.home &&
                (selling === p.id ? (
                  <button className="rounded-full bg-[#d81b3f] px-3 py-1.5 text-xs font-extrabold text-white" onClick={() => (setSelling(null), void done(act('Vendre le terrain', 'land-plot', 'home', () => api.sellLot(sim.id, p.id))))}>
                    {tr('Vendre pour de bon ?')}
                  </button>
                ) : (
                  <button className="rounded-full bg-[var(--color-canvas)] px-3 py-1.5 text-xs font-extrabold" onClick={() => setSelling(p.id)}>
                    {tr('Vendre')}
                  </button>
                ))}
            </div>
          </div>
        )
      })}
      {has && (
        <button className="mb-1 text-xs font-extrabold text-[var(--color-orange)]" onClick={() => setMore((m) => !m)}>
          {more ? tr('Masquer') : tr('Acheter un autre terrain, ou agrandir ?')}
        </button>
      )}
      <div className={has && !more ? 'hidden' : ''}>
        <LotOffers sim={sim} buy={buy} onLoaded={setLots} version={version} />
        {moving?.lot && (
          <LotMap
            sim={sim}
            city={moving.lot.city}
            commune={moving.lot.commune}
            w={moving.lot.w}
            d={moving.lot.d}
            moving={moving.id}
            onClose={() => setMoving(null)}
            onPick={async (spot) => {
              if (!spot) return false
              const ok = await act('Déplacer le terrain', 'land-plot', 'home', () => api.moveLot(sim.id, moving.id, spot.lat, spot.lng))
              if (ok) setVersion((v) => v + 1)
              return ok
            }}
          />
        )}
      </div>
    </section>
  )
}
