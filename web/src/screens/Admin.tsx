import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, BellRing, CreditCard, Dices, Download, ExternalLink, Flag, Gauge, Globe, ImagePlus, LayoutDashboard, Lightbulb, ListChecks, LogOut, Mail, Megaphone, MessageCircle, Package, RefreshCw, ScrollText, Search, Send, ShieldCheck, Smartphone, Trash2, UserPlus, Users, UserX, Video } from 'lucide-react'
import { PLACES, Preview, STATUS, type Place, type Status } from './Pub'

// /admin: everything Babi Life's team manages, behind one key (ADMIN_KEY on
// the API). A plain dashboard, not the game's look:
// - Tableau de bord: the numbers, the last things that happened;
// - Joueurs: every account and its Sim, searchable;
// - Nouveaux joueurs: where new players drop off, step by step, by sign-up day (backend admin/nouveaux.go);
// - Chargement: how long the game takes to load on the players' phones, who leaves meanwhile (backend admin/chargement.go);
// - Journal: sign-ups, logins, new Sims, the wish list, reports, ads, and
//   what the team did (backend/internal/admin);
// - Annonces: a message from Babi Life in every Sim's phone;
// - WhatsApp: a message to the wish list's numbers, through WhatsApp's API
//   with an approved template, or by hand with click-to-chat links;
// - E-mails: the models of the game's e-mails (backend/internal/mail/news.go), seen as they'll
//   arrive, their words changed, a picture or a video added, a test, then to an audience (Brevo; admin/email.go);
// - Notifications: a notification on the players' phones (title, text, picture, the page it opens),
//   a test to one's own account, then to an audience, a few a day at most (admin/notify.go);
// - Liste d'attente, Pub (backend/internal/ads), Signalements (moderation);
// - Idées: what the players suggest from the phone (backend/internal/ideas), answered here;
// - Mises à jour: the features that ship closed, opened one by one (now or at a set time) (backend/internal/features);
// - Paiements: every purchase, begun or paid, who made it and how it stands, the totals, and one asked again of GeniusPay or Google Play (backend shop/admin.go);
// - Casino: the money games' « taux de retour », a level for all and one per game (backend/internal/odds), told in each game's rules;
// - Suppressions: the account deletions asked on /suppression-compte by someone who can't sign in (backend admin/deletions.go).
// The key stays in the tab only (sessionStorage); the page is never indexed.

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8080/api/v1'
const STORE = 'babi.adminKey'

type Tab = 'tableau' | 'joueurs' | 'nouveaux' | 'chargement' | 'journal' | 'annonces' | 'whatsapp' | 'emails' | 'notifs' | 'liste' | 'pub' | 'signalements' | 'idees' | 'majs' | 'paiements' | 'casino' | 'suppressions' | 'testeurs'
const TABS: { id: Tab; label: string; icon: typeof Flag }[] = [
  { id: 'tableau', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'joueurs', label: 'Joueurs', icon: Users },
  { id: 'nouveaux', label: 'Nouveaux joueurs', icon: UserPlus },
  { id: 'chargement', label: 'Chargement', icon: Gauge },
  { id: 'journal', label: 'Journal', icon: ScrollText },
  { id: 'annonces', label: 'Annonces', icon: Bell },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { id: 'emails', label: 'E-mails', icon: Mail },
  { id: 'notifs', label: 'Notifications', icon: BellRing },
  { id: 'liste', label: "Liste d'attente", icon: ListChecks },
  { id: 'pub', label: 'Pub', icon: Megaphone },
  { id: 'signalements', label: 'Signalements', icon: Flag },
  { id: 'idees', label: 'Idées', icon: Lightbulb },
  { id: 'majs', label: 'Mises à jour', icon: Package },
  { id: 'paiements', label: 'Paiements', icon: CreditCard },
  { id: 'casino', label: 'Casino', icon: Dices },
  { id: 'suppressions', label: 'Suppressions', icon: UserX },
  { id: 'testeurs', label: "Testeurs de l'appli", icon: Smartphone },
]

async function call<T>(path: string, key: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { ...init, headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), 'X-Admin-Key': key, ...init.headers } })
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error ?? 'Pas de réseau : réessaie dans un instant.')
  return data as T
}

const read = () => {
  try {
    return sessionStorage.getItem(STORE) ?? ''
  } catch {
    return ''
  }
}
const when = (d: string) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const nf = (n: number) => n.toLocaleString('fr-FR')

/* ---------- The frame ---------- */

export function Admin() {
  const { search } = useLocation()
  const navigate = useNavigate()
  const tab = (new URLSearchParams(search).get('tab') as Tab) || 'tableau'
  const [key, setKey] = useState(read)
  const [typed, setTyped] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const m = document.createElement('meta')
    m.name = 'robots'
    m.content = 'noindex, nofollow'
    document.head.appendChild(m)
    document.title = 'Admin · Babi Life'
    return () => m.remove()
  }, [])

  const open = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      await call('/admin/stats', typed)
      try {
        sessionStorage.setItem(STORE, typed)
      } catch {
        /* private mode: asked again next time */
      }
      setKey(typed)
    } catch (err) {
      setError(err instanceof Error && !/clé/i.test(err.message) ? err.message : 'Clé refusée.')
    }
  }
  const leave = () => {
    try {
      sessionStorage.removeItem(STORE)
    } catch {
      /* nothing kept */
    }
    setKey('')
    setTyped('')
  }

  if (!key)
    return (
      <div className="grid min-h-full place-items-center bg-[#f4f5f7] p-4 font-sans text-[#111827]">
        <form className="w-full max-w-sm rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm" onSubmit={open}>
          <div className="flex items-center gap-2 text-[#ea580c]">
            <ShieldCheck size={22} />
            <span className="text-sm font-semibold tracking-wide uppercase">Babi Life</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold">Espace admin</h1>
          <p className="mt-1 text-sm text-[#6b7280]">Entre la clé admin (ADMIN_KEY sur Render).</p>
          <input className="mt-4 w-full rounded-lg border border-[#d1d5db] px-3 py-2.5 text-base outline-none focus:border-[#ea580c] focus:ring-2 focus:ring-[#ea580c]/20" type="password" autoComplete="current-password" placeholder="Clé admin" value={typed} onChange={(e) => setTyped(e.target.value)} />
          {error && <p className="mt-2 text-sm text-[#dc2626]">{error}</p>}
          <button className="mt-4 w-full rounded-lg bg-[#111827] py-2.5 text-sm font-semibold text-white hover:bg-[#1f2937]">Ouvrir</button>
        </form>
      </div>
    )

  return (
    <div className="flex min-h-full bg-[#f4f5f7] font-sans text-[#111827] max-md:flex-col">
      <aside className="shrink-0 bg-[#111827] text-[#d1d5db] md:sticky md:top-0 md:h-screen md:w-60">
        <div className="flex items-center justify-between px-5 py-4">
          <span className="text-[15px] font-bold text-white">
            Babi Life <span className="text-[#fb923c]">Admin</span>
          </span>
          <button className="flex items-center gap-1 text-xs text-[#9ca3af] hover:text-white md:hidden" onClick={leave}>
            <LogOut size={14} /> Fermer
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => navigate(`/admin?tab=${t.id}`)}
              className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium ${tab === t.id ? 'bg-white/10 text-white' : 'hover:bg-white/5 hover:text-white'}`}
            >
              <t.icon size={16} /> {t.label}
            </button>
          ))}
        </nav>
        <button className="mx-3 mt-4 hidden items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#9ca3af] hover:text-white md:flex" onClick={leave}>
          <LogOut size={16} /> Fermer la session
        </button>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <h1 className="mb-6 text-2xl font-bold">{TABS.find((t) => t.id === tab)?.label}</h1>
        {tab === 'joueurs' ? (
          <Players k={key} />
        ) : tab === 'nouveaux' ? (
          <NewPlayers k={key} />
        ) : tab === 'chargement' ? (
          <Loading k={key} />
        ) : tab === 'journal' ? (
          <Log k={key} />
        ) : tab === 'annonces' ? (
          <Announcements k={key} />
        ) : tab === 'whatsapp' ? (
          <WhatsApp k={key} />
        ) : tab === 'emails' ? (
          <Emails k={key} />
        ) : tab === 'notifs' ? (
          <Notifs k={key} />
        ) : tab === 'liste' ? (
          <Waitlist k={key} />
        ) : tab === 'pub' ? (
          <Pub k={key} />
        ) : tab === 'signalements' ? (
          <Reports k={key} />
        ) : tab === 'idees' ? (
          <Ideas k={key} />
        ) : tab === 'majs' ? (
          <Updates k={key} />
        ) : tab === 'suppressions' ? (
          <Deletions k={key} />
        ) : tab === 'paiements' ? (
          <Payments k={key} />
        ) : tab === 'casino' ? (
          <Casino k={key} />
        ) : tab === 'testeurs' ? (
          <Testers k={key} />
        ) : (
          <Dashboard k={key} go={(t, more) => navigate(`/admin?tab=${t}${more ? `&${more}` : ''}`)} />
        )}
      </main>
    </div>
  )
}

/* ---------- Pieces ---------- */

function Card({ title, children, right, className = '' }: { title?: string; children: React.ReactNode; right?: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-sm ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  )
}
const Btn = ({ tone = 'dark', className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'dark' | 'light' | 'red' | 'orange' }) => (
  <button
    {...p}
    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold disabled:opacity-40 ${
      { dark: 'bg-[#111827] text-white hover:bg-[#1f2937]', light: 'border border-[#d1d5db] bg-white hover:bg-[#f9fafb]', red: 'bg-[#dc2626] text-white hover:bg-[#b91c1c]', orange: 'bg-[#ea580c] text-white hover:bg-[#c2410c]' }[tone]
    } ${className}`}
  />
)
const Field = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`w-full rounded-lg border border-[#d1d5db] px-3 py-2 text-sm outline-none focus:border-[#ea580c] focus:ring-2 focus:ring-[#ea580c]/20 ${p.className ?? ''}`} />
const Err = ({ e }: { e: string | null }) => (e ? <p className="mb-3 rounded-lg bg-[#fef2f2] px-3 py-2 text-sm text-[#b91c1c]">{e}</p> : null)
const Ok = ({ t }: { t: string | null }) => (t ? <p className="mb-3 rounded-lg bg-[#f0fdf4] px-3 py-2 text-sm text-[#15803d]">{t}</p> : null)

/* ---------- Tableau de bord ---------- */

type Stats = { users: number; sims: number; online: number; today: number; waitlist: number; phones: number; reports: number; campaigns: number; messages: number; tikiPosts: number; ideas: number; deletions?: number }
type Entry = { kind: string; text: string; at: string }

function Dashboard({ k, go }: { k: string; go: (t: Tab, more?: string) => void }) {
  const [s, setS] = useState<Stats | null>(null)
  const [log, setLog] = useState<Entry[]>([])
  const [e, setE] = useState<string | null>(null)
  useEffect(() => {
    call<Stats>('/admin/stats', k).then(setS, (x: Error) => setE(x.message))
    call<Entry[]>('/admin/log', k).then((l) => setLog(l.slice(0, 12)), () => undefined)
  }, [k])
  // (A tile's link: its tab, and what to pick there: « En ligne » opens the players connected now.)
  const tiles: [string, number | undefined, string, Tab?, string?][] = [
    ['Comptes', s?.users, `${nf(s?.today ?? 0)} connectés en 24 h`, 'joueurs'],
    ['En ligne', s?.online, `${nf(s?.sims ?? 0)} persos en tout`, 'joueurs', 'segment=enligne'],
    ["Liste d'attente", s?.waitlist, `${nf(s?.phones ?? 0)} numéros WhatsApp`, 'liste'],
    ['Signalements', s?.reports, 'à traiter', 'signalements'],
    ['Pubs en attente', s?.campaigns, 'à vérifier', 'pub'],
    ['Idées des joueurs', s?.ideas, 'pas encore lues', 'idees'],
    ['Suppressions demandées', s?.deletions, 'à traiter', 'suppressions'],
    ['Messages Gbairai', s?.messages, 'en 24 h'],
    ['Vidéos Tikitoko', s?.tikiPosts, 'en 24 h'],
  ]
  return (
    <>
      <Err e={e} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([label, n, sub, t, more]) => (
          <button key={label} disabled={!t} onClick={() => t && go(t, more)} className="rounded-xl border border-[#e5e7eb] bg-white p-4 text-left shadow-sm enabled:hover:border-[#fdba74]">
            <div className="text-xs font-medium text-[#6b7280]">{label}</div>
            <div className={`mt-1 text-3xl font-bold ${label === 'Signalements' && n ? 'text-[#dc2626]' : ''}`}>{n === undefined ? '…' : nf(n)}</div>
            <div className="mt-0.5 text-xs text-[#9ca3af]">{sub}</div>
          </button>
        ))}
      </div>
      <RendezVousCard k={k} />
      <Card title="Dernières activités" className="mt-6" right={<Btn tone="light" onClick={() => go('journal')}>Tout le journal</Btn>}>
        <LogList entries={log} />
      </Card>
    </>
  )
}

type RendezRow = { id: string; label: string; emoji: string; bonus: string; off: boolean; next: { key: string; from: string; until: string; commune?: string; going: number; joined: number }[] }

/** The week's rendez-vous (backend game/rendezvous.go): each one's next times, who said « J'y serai » or came, and its switch. */
function RendezVousCard({ k }: { k: string }) {
  const [data, setData] = useState<{ open: boolean; items: RendezRow[] } | null>(null)
  const [e, setE] = useState<string | null>(null)
  const load = () => call<{ open: boolean; items: RendezRow[] }>('/admin/rendezvous', k).then(setData, (x: Error) => setE(x.message))
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k])
  const flip = async (r: RendezRow) => {
    setE(null)
    try {
      await call(`/admin/rendezvous/${r.id}`, k, { method: 'POST', body: JSON.stringify({ off: !r.off }) })
      await load()
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  // Abidjan's clock is UTC: the times as the players read them, wherever the team is.
  const at = (iso: string) => new Date(iso).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
  return (
    <Card title="Rendez-vous de la semaine" className="mt-6">
      <p className="mb-3 text-sm text-[#6b7280]">
        Les rendez-vous à heure fixe (heure d'Abidjan) de l'appli « Rendez-vous » : annoncés dans Babi Infos 1 h avant et au début, un rappel à ceux qui ont dit « J'y serai ». Coupé, un rendez-vous n'a plus de carte, d'annonce ni de bonus.
        {data && !data.open && <span className="font-semibold text-[#b45309]"> La mise à jour « rendez-vous » est fermée : rien n'est montré aux joueurs.</span>}
      </p>
      <Err e={e} />
      <ul className="divide-y divide-[#f3f4f6]">
        {(data?.items ?? []).map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 py-2.5">
            <span className="text-xl">{r.emoji}</span>
            <div className="min-w-0 flex-1">
              <div className={`text-sm font-semibold ${r.off ? 'text-[#9ca3af] line-through' : ''}`}>{r.label}</div>
              <div className="text-xs text-[#6b7280]">{r.bonus}</div>
              <div className="mt-0.5 text-xs text-[#9ca3af]">
                {r.next.length === 0 ? 'Pas cette semaine' : r.next.map((o) => `${at(o.from)}${o.commune ? ` (${o.commune})` : ''} · ${o.going} « j'y serai », ${o.joined} venus`).join(' — ')}
              </div>
            </div>
            <Btn tone={r.off ? 'orange' : 'light'} onClick={() => void flip(r)}>
              {r.off ? 'Remettre' : 'Couper'}
            </Btn>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/* ---------- Joueurs ---------- */

/** Djai for every Sim at once (a gift, a fix after a bug), with a word in each Sim's journal. */
function GiveMoney({ k, onDone }: { k: string; onDone: () => void }) {
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [sure, setSure] = useState(false)
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const n = Math.floor(Number(amount.replace(/\s/g, '')))
  const valid = Number.isFinite(n) && n >= 1 && n <= 10_000_000
  const give = async () => {
    setE(null)
    try {
      const r = await call<{ reached: number }>('/admin/money', k, { method: 'POST', body: JSON.stringify({ amount: n, note }) })
      setOk(`${nf(n)} Djai donnés à ${nf(r.reached)} persos.`)
      setAmount('')
      setNote('')
      setSure(false)
      onDone()
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  return (
    <Card title="Donner des Djai à tout le monde" className="mb-6">
      <p className="mb-3 text-sm text-[#6b7280]">Chaque perso reçoit le montant tout de suite, avec un message « Babi Life t'offre … » dans son téléphone. C'est noté dans le journal.</p>
      <Err e={e} />
      <Ok t={ok} />
      <div className="flex flex-wrap items-center gap-2">
        <Field className="!w-40" inputMode="numeric" placeholder="Montant (Djai)" value={amount} onChange={(x) => (setAmount(x.target.value), setSure(false), setOk(null))} />
        <Field className="!w-auto min-w-0 flex-1" placeholder="Un mot (facultatif) : Bonne fête de Tabaski !" maxLength={200} value={note} onChange={(x) => (setNote(x.target.value), setSure(false))} />
        {sure ? (
          <span className="flex items-center gap-2">
            <span className="text-sm text-[#374151]">{nf(n)} Djai à chaque perso ?</span>
            <Btn tone="light" onClick={() => setSure(false)}>
              Annuler
            </Btn>
            <Btn tone="orange" onClick={() => void give()}>
              Oui, donner
            </Btn>
          </span>
        ) : (
          <Btn tone="orange" disabled={!valid} onClick={() => setSure(true)}>
            Donner à tous
          </Btn>
        )}
      </div>
    </Card>
  )
}

/** The team's news in Gbairai's « Babi Infos »: the read-only group, next to Babi Direct's game news. */
function PostInfo({ k }: { k: string }) {
  const [body, setBody] = useState('')
  const [emoji, setEmoji] = useState('📢')
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const send = async () => {
    setE(null)
    try {
      await call<{ id: number }>('/admin/infos', k, { method: 'POST', body: JSON.stringify({ body, emoji }) })
      setOk('Publié dans Babi Infos.')
      setBody('')
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  return (
    <Card title="Publier dans Babi Infos" className="mb-6">
      <p className="mb-3 text-sm text-[#6b7280]">
        Le groupe « Babi Infos » de Gbairai est en lecture seule : les nouvelles du jeu (Babi Direct) et les vôtres. Les joueurs lisent et réagissent avec un emoji ; personne d'autre n'y écrit. « Tout Babi » reste la discussion de tous les joueurs.
      </p>
      <Err e={e} />
      <Ok t={ok} />
      <div className="flex gap-2">
        <input value={emoji} onChange={(x) => setEmoji(x.target.value)} maxLength={4} className="w-14 rounded-lg border border-[#d1d5db] px-2 py-1.5 text-center text-lg" aria-label="Emoji" />
        <textarea value={body} onChange={(x) => (setBody(x.target.value), setOk(null))} maxLength={500} rows={3} placeholder="Ex. : Ce samedi, grande soirée à la Rue Princesse !" className="flex-1 rounded-lg border border-[#d1d5db] px-3 py-2 text-sm text-[#111827]" />
      </div>
      <div className="mt-2 flex items-center justify-between">
        <span className="text-xs text-[#6b7280]">{body.length}/500</span>
        <Btn tone="orange" disabled={!body.trim()} onClick={() => void send()}>
          Publier
        </Btn>
      </div>
    </Card>
  )
}

/** The persos grown up at once to an age (never younger), on their next turn, their birthdays said: everyone,
 * or only a group (the babies, the children, the teens). */
function GrowAll({ k }: { k: string }) {
  type To = 'enfant' | 'ado' | 'adulte'
  type From = '' | 'bebe' | 'enfant' | 'ado'
  const [from, setFrom] = useState<From>('')
  const [sure, setSure] = useState<To | null>(null)
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const LABEL = { enfant: 'Enfant (3 ans)', ado: 'Ado (12 ans)', adulte: 'Adulte (18 ans)' }
  const WHO: Record<From, string> = { '': 'Tout le monde', bebe: 'Les bébés', enfant: 'Les enfants', ado: 'Les ados' }
  // Only older than the group: a baby can become a child, a teen or an adult; a teen only an adult.
  const ORDER = ['bebe', 'enfant', 'ado', 'adulte']
  const targets = (['enfant', 'ado', 'adulte'] as const).filter((st) => !from || ORDER.indexOf(st) > ORDER.indexOf(from))
  const grow = async (stage: To) => {
    setE(null)
    try {
      const r = await call<{ sims: number }>('/admin/grow', k, { method: 'POST', body: JSON.stringify({ stage, from }) })
      setOk(`${nf(r.sims)} persos${from ? ` (${WHO[from].toLowerCase()})` : ''} passent à ${LABEL[stage].toLowerCase()} à leur prochain passage${from ? '' : ' (ceux déjà plus âgés ne changent pas)'}.`)
      setSure(null)
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  return (
    <Card title="Faire grandir les joueurs" className="mb-6">
      <p className="mb-3 text-sm text-[#6b7280]">
        Les persos choisis passent d'un coup à cet âge, à leur prochain passage dans le jeu : leurs anniversaires sont dits, le premier téléphone à 12 ans, et à 18 ans le départ de la maison avec l'argent de la famille. Personne ne rajeunit.
      </p>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-[#374151]">Qui ?</span>
        {(['', 'bebe', 'enfant', 'ado'] as const).map((f) => (
          <Btn key={f || 'tous'} tone={from === f ? 'orange' : 'light'} onClick={() => (setFrom(f), setSure(null), setOk(null))}>
            {WHO[f]}
          </Btn>
        ))}
      </div>
      <Err e={e} />
      <Ok t={ok} />
      {sure ? (
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-[#374151]">
            {WHO[from]} {from ? 'passent' : 'passe'} à {LABEL[sure].toLowerCase()} ?
          </span>
          <Btn tone="light" onClick={() => setSure(null)}>
            Annuler
          </Btn>
          <Btn tone="orange" onClick={() => void grow(sure)}>
            Oui, faire grandir
          </Btn>
        </span>
      ) : (
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-[#374151]">Deviennent :</span>
          {targets.map((st) => (
            <Btn key={st} tone="light" onClick={() => (setSure(st), setOk(null))}>
              {LABEL[st]}
            </Btn>
          ))}
        </span>
      )}
    </Card>
  )
}

/** Before launch: every tester's perso back to just after it was created, the accounts made ordinary players. */
function ResetTesters({ k, onDone }: { k: string; onDone: () => void }) {
  const [sure, setSure] = useState(false)
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  // Only the toolbox taken away: every tester an ordinary player at once, the persos kept.
  const [sureRevoke, setSureRevoke] = useState(false)
  const revoke = async () => {
    setE(null)
    try {
      const r = await call<{ revoked: number }>('/admin/testers/revoke', k, { method: 'POST' })
      setOk(`${nf(r.revoked)} comptes ne sont plus testeurs. Leurs persos restent comme ils sont.`)
      setSureRevoke(false)
      onDone()
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  const reset = async () => {
    setE(null)
    try {
      const r = await call<{ reset: number }>('/admin/testers/reset', k, { method: 'POST' })
      setOk(`${nf(r.reset)} persos remis à zéro. Les comptes testeurs sont redevenus des joueurs normaux.`)
      setSure(false)
      onDone()
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  return (
    <Card title="Remettre les testeurs à zéro" className="mb-6">
      <p className="mb-3 text-sm text-[#6b7280]">
        Les persos des comptes qui ont entré le code testeur (et ceux sur qui la boîte à outils a servi) redeviennent comme juste après leur création : même nom, même look, même famille, même lieu de naissance, mais bébés, sans argent, sans terrain, sans paris, sans publications ni amis, le journal vidé. Les comptes perdent la boîte à outils. Ça ne s'annule pas.
      </p>
      <Err e={e} />
      <Ok t={ok} />
      {sure ? (
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-[#374151]">Tout effacer pour les testeurs ?</span>
          <Btn tone="light" onClick={() => setSure(false)}>
            Annuler
          </Btn>
          <Btn tone="orange" onClick={() => void reset()}>
            Oui, remettre à zéro
          </Btn>
        </span>
      ) : (
        <Btn tone="orange" onClick={() => (setSure(true), setOk(null))}>
          Remettre les testeurs à zéro
        </Btn>
      )}
      <div className="mt-4 border-t border-[#f3f4f6] pt-4">
        <p className="mb-3 text-sm text-[#6b7280]">Ou seulement retirer le statut testeur à tout le monde d'un coup (la boîte à outils et l'accès avant l'ouverture), sans toucher aux persos. Le compte officiel Babi Life le garde.</p>
        {sureRevoke ? (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-[#374151]">Retirer tous les testeurs ?</span>
            <Btn tone="light" onClick={() => setSureRevoke(false)}>
              Annuler
            </Btn>
            <Btn tone="orange" onClick={() => void revoke()}>
              Oui, retirer
            </Btn>
          </span>
        ) : (
          <Btn tone="light" onClick={() => (setSureRevoke(true), setOk(null))}>
            Retirer tous les testeurs
          </Btn>
        )}
      </div>
    </Card>
  )
}

/** The ages a player can be grown to, from the admin (one player: Players' « Âge… »). */
const GROW_LABEL: Record<string, string> = { enfant: 'Enfant (3 ans)', ado: 'Ado (12 ans)', adulte: 'Adulte (18 ans)' }

/** A play time, short: « 3 h 20 », « 12 min », « — ». */
const played = (s: number) => (s < 60 ? '—' : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`)

type Chat = { sim: string; simName: string; with: string; withName: string; withUser: string; messages: number; last: string; lastAt: string; reported: boolean }
type Line = { id: number; from: string; name: string; body: string; at: string; read: boolean; report?: string }

type Tally = { id: string; label: string; times: number; minutes: number; money: number; first: string; last: string }
type PlayerSim = { id: string; name: string; gender: string; age: number; stage: string; city: string; commune: string; money: number; career: string; level: number; created: string; lastSeen: string; online: boolean; born: string; doing: string; lately: { kind: string; text: string; at: string }[]; since: Tally[]; totals: Tally; kinds: Record<string, number> }

/** A game duration, short (game minutes): « 2 h 30 », « 3 j 4 h ». */
const gameTime = (m: number) => (m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${Math.floor(m / 1440)} j ${Math.floor((m % 1440) / 60)} h`)

/** A player's persos: their age now, what they did lately, and all they've done since the start. */
function PlayerActivity({ k, player, onClose }: { k: string; player: Player; onClose: () => void }) {
  const [sims, setSims] = useState<PlayerSim[] | null>(null)
  const [e, setE] = useState<string | null>(null)
  const [tab, setTab] = useState<'recent' | 'since'>('recent')
  useEffect(() => {
    call<PlayerSim[]>(`/admin/users/${player.id}/players`, k).then(setSims, (x: Error) => setE(x.message))
  }, [k, player.id])
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl" onClick={(ev) => ev.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[#e5e7eb] px-5 py-3">
          <div>
            <div className="font-semibold">Activité · {player.name}</div>
            <div className="text-xs text-[#6b7280]">L'âge de ses persos aujourd'hui, ce qu'ils ont fait dernièrement, et tout ce qu'ils ont fait depuis le début.</div>
          </div>
          <button className="rounded-full px-3 py-1 text-sm text-[#6b7280] hover:bg-[#f3f4f6]" onClick={onClose}>
            Fermer
          </button>
        </div>
        <div className="flex gap-2 border-b border-[#e5e7eb] px-5 py-2">
          {(
            [
              ['recent', 'Dernièrement'],
              ['since', 'Depuis le début'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} className={`rounded-full px-3 py-1 text-sm font-semibold ${tab === id ? 'bg-[#111827] text-white' : 'bg-[#f3f4f6] text-[#374151]'}`} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <Err e={e} />
          {!sims && !e && <div className="text-sm text-[#6b7280]">Chargement…</div>}
          {sims?.length === 0 && <div className="text-sm text-[#6b7280]">Pas encore de perso.</div>}
          {sims?.map((p) => (
            <div key={p.id} className="mb-6 last:mb-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="flex items-center gap-2 text-base font-semibold">
                  <span className={`h-2 w-2 rounded-full ${p.online ? 'bg-[#22c55e]' : 'bg-[#d1d5db]'}`} />
                  {p.name}
                </span>
                <span className="rounded-full bg-[#fff7ed] px-2 py-0.5 text-xs font-semibold text-[#c2410c]">
                  {p.age} ans · {p.stage}
                </span>
                <span className="text-xs text-[#6b7280]">
                  {p.commune || p.city} · {nf(p.money)} F{p.career ? ` · ${p.career} (échelon ${p.level + 1})` : ''} · créé {when(p.created)} · vu {when(p.lastSeen)}
                </span>
              </div>
              {p.doing && <div className="mt-1 text-xs font-semibold text-[#15803d]">En ce moment : {p.doing}</div>}
              {p.born && <div className="mt-1 text-xs text-[#6b7280]">{p.born}</div>}
              {tab === 'recent' ? (
                <ul className="mt-2 divide-y divide-[#f3f4f6] text-sm">
                  {p.lately.length === 0 && <li className="py-1.5 text-[#9ca3af]">Rien pour le moment.</li>}
                  {p.lately.map((l, i) => (
                    <li key={i} className="flex gap-3 py-1.5">
                      <span className="w-28 shrink-0 text-xs text-[#9ca3af]">{when(l.at)}</span>
                      <span className="w-20 shrink-0 text-xs text-[#6b7280]">{l.kind}</span>
                      <span className="min-w-0 text-[#374151]">{l.text}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-lg bg-[#f3f4f6] px-2 py-1">
                      <b>{nf(p.totals.times)}</b> activités · <b>{p.since.length}</b> différentes
                    </span>
                    <span className="rounded-lg bg-[#f3f4f6] px-2 py-1">
                      <b>{gameTime(p.totals.minutes)}</b> de jeu passées à les faire
                    </span>
                    <span className="rounded-lg bg-[#f3f4f6] px-2 py-1">
                      Argent : <b className={p.totals.money < 0 ? 'text-[#b91c1c]' : 'text-[#15803d]'}>{nf(p.totals.money)} F</b>
                    </span>
                    {Object.entries(p.kinds).map(([kind, n]) => (
                      <span key={kind} className="rounded-lg bg-[#f9fafb] px-2 py-1 text-[#6b7280]">
                        {kind} : {n}
                      </span>
                    ))}
                  </div>
                  <table className="mt-3 w-full text-left text-sm">
                    <thead className="text-xs text-[#6b7280] uppercase">
                      <tr>
                        <th className="py-1 pr-2 font-medium">Activité</th>
                        <th className="py-1 pr-2 text-right font-medium">Fois</th>
                        <th className="py-1 pr-2 text-right font-medium">Temps (jeu)</th>
                        <th className="py-1 pr-2 text-right font-medium">Argent</th>
                        <th className="py-1 font-medium">Première · dernière</th>
                      </tr>
                    </thead>
                    <tbody>
                      {p.since.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-1.5 text-[#9ca3af]">
                            Rien de compté encore.
                          </td>
                        </tr>
                      )}
                      {p.since.map((t) => (
                        <tr key={t.label} className="border-t border-[#f3f4f6]">
                          <td className="py-1.5 pr-2">{t.label}</td>
                          <td className="py-1.5 pr-2 text-right tabular-nums">{nf(t.times)}</td>
                          <td className="py-1.5 pr-2 text-right tabular-nums">{t.minutes ? gameTime(t.minutes) : '—'}</td>
                          <td className={`py-1.5 pr-2 text-right tabular-nums ${t.money < 0 ? 'text-[#b91c1c]' : ''}`}>{t.money ? `${nf(t.money)} F` : '—'}</td>
                          <td className="py-1.5 text-xs text-[#6b7280]">
                            {when(t.first)} · {when(t.last)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-2 text-[11px] text-[#9ca3af]">Compté depuis cette mise à jour ; avant elle, d'après ce que le journal du perso gardait encore.</p>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** A player's Gbairai, for moderation: their conversations, then one of them (each look is in the team's log). */
function GbairaiReader({ k, player, onClose }: { k: string; player: Player; onClose: () => void }) {
  const [list, setList] = useState<Chat[] | null>(null)
  const [open, setOpen] = useState<Chat | null>(null)
  const [lines, setLines] = useState<Line[] | null>(null)
  const [e, setE] = useState<string | null>(null)
  useEffect(() => {
    call<{ chats: Chat[] }>(`/admin/users/${player.id}/gbairai`, k).then((r) => setList(r.chats), (x: Error) => setE(x.message))
  }, [k, player.id])
  useEffect(() => {
    if (!open) return
    setLines(null)
    call<{ messages: Line[] }>(`/admin/gbairai/${open.sim}/${open.with}`, k).then((r) => setLines(r.messages), (x: Error) => setE(x.message))
  }, [k, open])
  const older = () => {
    if (!open || !lines?.length) return
    call<{ messages: Line[] }>(`/admin/gbairai/${open.sim}/${open.with}?before=${lines[0].id}`, k).then((r) => setLines([...r.messages, ...lines]), (x: Error) => setE(x.message))
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl" onClick={(ev) => ev.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[#e5e7eb] px-5 py-3">
          <div>
            <div className="font-semibold">Gbairai · {player.name}</div>
            <div className="text-xs text-[#6b7280]">Pour la modération et la sécurité des joueurs. Chaque lecture est notée dans le journal.</div>
          </div>
          <button className="rounded-full px-3 py-1 text-sm text-[#6b7280] hover:bg-[#f3f4f6]" onClick={onClose}>
            Fermer
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <Err e={e} />
          {open ? (
            <>
              <button className="mb-3 text-sm font-semibold text-[#ea580c] hover:underline" onClick={() => (setOpen(null), setLines(null))}>
                ← Toutes ses discussions
              </button>
              <div className="mb-3 text-sm font-semibold">
                {open.simName} et {open.withName} {open.withUser && <span className="font-normal text-[#6b7280]">({open.withUser})</span>}
              </div>
              {lines && lines.length >= 100 && (
                <button className="mb-3 text-xs font-semibold text-[#6b7280] hover:underline" onClick={older}>
                  Messages plus anciens
                </button>
              )}
              {!lines && <p className="text-sm text-[#6b7280]">Chargement…</p>}
              <div className="flex flex-col gap-2">
                {lines?.map((l) => (
                  <div key={l.id} className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${l.from === open.sim ? 'self-end bg-[#ffedd5]' : 'self-start bg-[#f3f4f6]'}`}>
                    <div className="text-[11px] font-semibold text-[#6b7280]">
                      {l.name} · {when(l.at)} {l.read ? '· lu' : ''}
                    </div>
                    <div className="whitespace-pre-wrap">{l.body}</div>
                    {l.report && <div className="mt-1 text-[11px] font-semibold text-[#dc2626]">Signalé : {l.report}</div>}
                  </div>
                ))}
              </div>
            </>
          ) : !list ? (
            <p className="text-sm text-[#6b7280]">Chargement…</p>
          ) : list.length === 0 ? (
            <p className="text-sm text-[#6b7280]">Aucune discussion.</p>
          ) : (
            <div className="flex flex-col divide-y divide-[#f3f4f6]">
              {list.map((c) => (
                <button key={c.sim + c.with} className="flex items-start gap-3 py-2.5 text-left hover:bg-[#fafafa]" onClick={() => setOpen(c)}>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">
                      {c.simName} ↔ {c.withName} {c.withUser && <span className="font-normal text-[#6b7280]">({c.withUser})</span>}
                      {c.reported && <span className="ml-2 rounded bg-[#fee2e2] px-1.5 py-0.5 text-[10px] font-semibold text-[#dc2626]">signalé</span>}
                    </div>
                    <div className="truncate text-xs text-[#6b7280]">{c.last}</div>
                  </div>
                  <div className="shrink-0 text-right text-xs text-[#6b7280]">
                    {c.messages} msg
                    <br />
                    {when(c.lastAt)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

type Player = { id: string; name: string; username: string; email: string; google: boolean; password: boolean; createdAt: string; lastLogin: string; sims: number; sim: string; commune: string; money: number; online: boolean; tester: boolean; official?: boolean; playSeconds?: number; days?: number; /** The last day it came (YYYY-MM-DD). */ lastDay?: string; age?: number; stage?: string; /** The first perso's family (update « heritage »): the generation played, its renom. */ generation?: number; renom?: number }

type Segment = '' | 'enligne' | 'jamais' | 'revenus' | 'actifs' | 'perdus'
type Retention = { cohorts: { day: string; signups: number; d1: number; d7: number; ever: number }[]; online?: number; never: number; returned: number; active: number; lapsed: number; dau: number; wau: number; mau: number; funnel?: { signups: number; souvenirsStart?: number; souvenirsDone?: number; tutoStart: number; tutoDone: number; tutoSkip: number; firstActivity: number; secondSession: number; d1Base: number; d1: number; d7Base: number; d7: number } }
const SEGMENTS: [Segment, string, string][] = [
  ['', 'Tous', 'tous les comptes'],
  ['enligne', 'En ligne', 'dans le jeu en ce moment (joué dans les 5 dernières minutes)'],
  ['jamais', 'Jamais revenus', 'venus seulement le jour de leur inscription'],
  ['revenus', 'Revenus', 'revenus au moins un autre jour'],
  ['actifs', 'Actifs', 'venus dans les 7 derniers jours'],
  ['perdus', 'Perdus', 'revenus au moins une fois, mais plus vus depuis 7 jours'],
]
const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)} %` : '—')

/** The new players' path (backend auth/funnel.go): of the accounts made in the last 30 days, how many passed each step, as bars; the biggest drop shown. */
function FunnelSteps({ f }: { f: NonNullable<Retention['funnel']> }) {
  const steps: [string, number, number, string][] = [
    ['Inscrits', f.signups, f.signups, 'comptes créés ces 30 derniers jours'],
    // The « Souvenirs d'enfance » (update « naitre-adulte »), once some have seen them.
    ...(f.souvenirsStart
      ? ([
          ['Souvenirs vus', f.souvenirsStart, f.signups, "ont vu la première question des souvenirs d'enfance"],
          ['Souvenirs finis', f.souvenirsDone ?? 0, f.signups, 'ont répondu aux quatre et sont arrivés à 18 ans'],
        ] as [string, number, number, string][])
      : []),
    ['Tuto commencé', f.tutoStart, f.signups, 'ont vu la première étape du tuto'],
    ['Tuto fini', f.tutoDone, f.signups, `allés jusqu'au bout (${nf(f.tutoSkip)} l'ont passé)`],
    ['1re activité', f.firstActivity, f.signups, 'une activité finie après le tuto (fini ou passé)'],
    ['2e session', f.secondSession, f.signups, 'revenus jouer après une pause d’au moins 30 min'],
    ['Revenus à J1', f.d1, f.d1Base, `le lendemain de l'inscription (sur ${nf(f.d1Base)} comptes d'au moins un jour)`],
    ['Revenus à J7', f.d7, f.d7Base, `le 7e jour (sur ${nf(f.d7Base)} comptes d'au moins une semaine)`],
  ]
  // The biggest fall from one step to the next (the first five, out of the same accounts).
  let worst = -1
  let fall = 0
  for (let i = 1; i < steps.length - 2; i++) {
    const d = steps[i - 1][1] - steps[i][1]
    if (d > fall) ((fall = d), (worst = i))
  }
  return (
    <div className="mb-4 rounded-xl border border-[#e5e7eb] p-3">
      <div className="mb-2 text-sm font-semibold">Le parcours des nouveaux · 30 derniers jours</div>
      <div className="space-y-1.5">
        {steps.map(([label, n, of, hint], i) => (
          <div key={label} title={hint} className="flex items-center gap-2 text-sm">
            <span className={`w-28 shrink-0 ${i === worst ? 'font-bold text-[#c2410c]' : 'text-[#374151]'}`}>{label}</span>
            <span className="relative h-5 flex-1 overflow-hidden rounded bg-[#f3f4f6]">
              <i className={`absolute inset-y-0 left-0 ${i >= steps.length - 2 ? 'bg-[#16a34a]' : i === worst ? 'bg-[#ea580c]' : 'bg-[#2563eb]'}`} style={{ width: `${of ? (n / of) * 100 : 0}%` }} />
            </span>
            <span className="w-24 shrink-0 text-right tabular-nums">
              {nf(n)} <span className="text-[#9ca3af]">· {pct(n, of)}</span>
            </span>
          </div>
        ))}
      </div>
      {worst > 0 && fall > 0 && <p className="mt-2 text-xs text-[#c2410c]">La plus grosse perte : entre « {steps[worst - 1][0]} » et « {steps[worst][0]} » ({nf(fall)} joueurs).</p>}
      <p className="mt-1 text-xs text-[#9ca3af]">Compté à partir de la mise à jour qui l'a ajouté : les comptes plus anciens n'ont pas les étapes du tuto.</p>
    </div>
  )
}

/* ---------- Nouveaux joueurs ---------- */

type NewRow = { day?: string; signups: number; sim: number; street: number; moved: number; message: number; bepc?: number; hired?: number; paid?: number; d1Base: number; d1: number; d7Base: number; d7: number }
type NewData = {
  days: number
  total: NewRow
  cohorts: NewRow[]
  platforms: Record<string, number>
  sources: Record<string, number>
  gone: { count: number; avgSeconds: number; medianSeconds: number; lastStep: Record<string, number>; screens: { screen: string; n: number }[]; withScreens: number }
}
// The steps, in order (backend admin/nouveaux.go says what each is counted from).
const NEW_STEPS: { id: 'signups' | 'sim' | 'street' | 'moved' | 'message' | 'bepc' | 'hired' | 'paid' | 'd1' | 'd7'; last: string; label: string; hint: string }[] = [
  { id: 'signups', last: 'compte', label: 'Compte créé', hint: 'inscrits sur la période' },
  { id: 'sim', last: 'perso', label: 'Perso créé', hint: 'ont fini de créer leur Sim' },
  { id: 'street', last: 'rue', label: 'Entré dans la rue', hint: 'la rue en 3D s’est affichée (ou le tuto, qui ne s’affiche que là)' },
  { id: 'moved', last: 'bouge', label: 'A bougé / agi', hint: 'le perso a marché, ou fait une première action' },
  { id: 'message', last: 'message', label: '1er message', hint: 'a écrit dans un chat : Gbairai, le Grin, papa ou maman' },
  // The way to the first pay (backend sims/premiersPas.go: bepc_ok, embauche, premier_salaire), noted by the server.
  { id: 'bepc', last: '', label: 'BEPC en poche', hint: 'BEPC réussi au lycée, ou celui des souvenirs compté pour travailler' },
  { id: 'hired', last: '', label: '1re embauche', hint: 'a pris un métier dans l’appli Boulot' },
  { id: 'paid', last: '', label: '1er salaire', hint: 'un premier service payé' },
  { id: 'd1', last: '', label: 'Revenu le lendemain', hint: 'J1, sur les comptes d’au moins un jour' },
  { id: 'd7', last: '', label: 'Revenu à J7', hint: 'le 7e jour, sur les comptes d’au moins une semaine' },
]
// Where the days after begin (the steps before them are the first day's; the first five, one after the other).
const D1_AT = NEW_STEPS.findIndex((s) => s.id === 'd1')
const stepOf = (r: NewRow, id: (typeof NEW_STEPS)[number]['id']) => r[id] ?? 0
const base = (r: NewRow, id: (typeof NEW_STEPS)[number]['id']) => (id === 'd1' ? r.d1Base : id === 'd7' ? r.d7Base : r.signups)
const duration = (s: number) => (s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`)
// The game's screen names (web lib/premiersPas.ts), said in words.
const SCREEN_WORDS: Record<string, string> = { rue: 'La rue', chargement: 'Chargement de la rue', menu: 'Menu d’un lieu', map: 'Carte', camera: 'Appareil photo', flashe: 'Flashe', film: 'Un film', histoire: 'Choix de la 1re histoire', tel: 'Téléphone', tuto: 'Tuto', defi: 'Défi', creation: 'Création du perso' }
const screenWords = (s: string) => {
  const [head, rest] = s.split(/:(.*)/)
  return `${SCREEN_WORDS[head] ?? head}${rest ? ` · ${rest}` : ''}`
}

/** Where new players drop off: the steps from the account to the seventh day, by sign-up day, filtered by source and platform; the ones who never came back, how long they played and where they stopped. */
function NewPlayers({ k }: { k: string }) {
  const [days, setDays] = useState(14)
  const [source, setSource] = useState('')
  const [platform, setPlatform] = useState('')
  const [d, setD] = useState<NewData | null>(null)
  const [e, setE] = useState<string | null>(null)
  useEffect(() => {
    setE(null)
    call<NewData>(`/admin/nouveaux?days=${days}&source=${source}&platform=${platform}`, k).then(setD, (x: Error) => setE(x.message))
  }, [k, days, source, platform])
  const t = d?.total
  // The biggest loss between two steps of the first day (the same accounts).
  let worst = -1
  if (t)
    for (let i = 1; i < 5; i++) {
      const fall = stepOf(t, NEW_STEPS[i - 1].id) - stepOf(t, NEW_STEPS[i].id)
      if (fall > 0 && (worst < 0 || fall > stepOf(t, NEW_STEPS[worst - 1].id) - stepOf(t, NEW_STEPS[worst].id))) worst = i
    }
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-semibold ${on ? 'bg-[#ea580c] text-white' : 'bg-[#f3f4f6] text-[#374151] hover:bg-[#e5e7eb]'}`
  const n = (r: Record<string, number> | undefined, id: string) => (r ? ` · ${nf(id ? (r[id] ?? 0) : Object.values(r).reduce((a, b) => a + b, 0))}` : '')
  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-20 text-xs font-medium text-[#6b7280] uppercase">Période</span>
          {[14, 30].map((x) => (
            <button key={x} className={chip(days === x)} onClick={() => setDays(x)}>
              {x} derniers jours
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="w-20 text-xs font-medium text-[#6b7280] uppercase">Venus par</span>
          {[
            ['', 'Tous'],
            ['direct', 'Directement'],
            ['parrainage', 'Parrainage'],
          ].map(([id, label]) => (
            <button key={id} className={chip(source === id)} onClick={() => setSource(id)}>
              {label}
              <span className="opacity-75">{n(d?.sources, id)}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="w-20 text-xs font-medium text-[#6b7280] uppercase">Sur</span>
          {[
            ['', 'Tous'],
            ['web', 'Site web'],
            ['app', 'Appli Android'],
            ['inconnu', 'Inconnu'],
          ].map(([id, label]) => (
            <button key={id} className={chip(platform === id)} onClick={() => setPlatform(id)} title={id === 'inconnu' ? 'pas de session enregistrée pour ce compte' : id === 'app' ? 'première connexion depuis l’appli (sa WebView)' : undefined}>
              {label}
              <span className="opacity-75">{n(d?.platforms, id)}</span>
            </button>
          ))}
        </div>
      </Card>
      <Err e={e} />
      <Card title={`Le parcours · ${days} derniers jours`}>
        {!t ? (
          <p className="text-sm text-[#6b7280]">Chargement…</p>
        ) : (
          <div className="space-y-1">
            {NEW_STEPS.map((s, i) => {
              const v = stepOf(t, s.id)
              const of = base(t, s.id)
              const prev = i > 0 && i < 5 ? stepOf(t, NEW_STEPS[i - 1].id) : 0
              const lost = i > 0 && i < 5 ? prev - v : 0
              return (
                <div key={s.id}>
                  {i > 0 && i < 5 && (
                    <div className={`pl-[9.5rem] text-xs max-sm:pl-0 ${i === worst ? 'font-semibold text-[#c2410c]' : 'text-[#9ca3af]'}`}>
                      ↓ {lost > 0 ? `${nf(lost)} perdus` : 'aucune perte'} · {pct(v, prev)} passent{i === worst ? ' · la plus grosse perte' : ''}
                    </div>
                  )}
                  {i === 5 && <div className="mt-3 mb-1 border-t border-[#f3f4f6] pt-3 text-xs text-[#6b7280]">Vers le premier salaire (noté par le serveur depuis la mise à jour « premiers-pas-clairs », qu’elle soit ouverte ou non)</div>}
                  {i === D1_AT && <div className="mt-3 mb-1 border-t border-[#f3f4f6] pt-3 text-xs text-[#6b7280]">Les jours d’après (sur les comptes assez anciens pour les avoir eus)</div>}
                  <div title={s.hint} className="flex items-center gap-2 text-sm max-sm:flex-wrap">
                    <span className={`w-36 shrink-0 ${i === worst ? 'font-bold text-[#c2410c]' : 'text-[#374151]'}`}>{s.label}</span>
                    <span className="relative h-6 min-w-24 flex-1 overflow-hidden rounded bg-[#f3f4f6]">
                      <i className={`absolute inset-y-0 left-0 ${i >= D1_AT ? 'bg-[#16a34a]' : i === worst ? 'bg-[#ea580c]' : 'bg-[#2563eb]'}`} style={{ width: `${of ? (v / of) * 100 : 0}%` }} />
                    </span>
                    <span className="w-32 shrink-0 text-right tabular-nums">
                      {nf(v)} <span className="text-[#9ca3af]">· {pct(v, of)}</span>
                      {i >= D1_AT && <span className="block text-[11px] text-[#9ca3af]">sur {nf(of)}</span>}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        <p className="mt-3 text-xs text-[#9ca3af]">« Entré dans la rue », « A bougé » et le dernier écran sont notés par le jeu depuis cette mise à jour ; avant, ils viennent du tuto vu et des actions faites. Une étape plus loin compte les précédentes (on ne bouge pas sans être dans la rue).</p>
      </Card>
      {d && (
        <Card title="Jamais revenus">
          {d.gone.count === 0 ? (
            <p className="text-sm text-[#6b7280]">Aucun : tous les comptes d’au moins un jour sont revenus.</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3 max-sm:grid-cols-1">
                <div className="rounded-xl border border-[#e5e7eb] p-3">
                  <div className="text-xs text-[#6b7280]">Comptes partis après le 1er jour</div>
                  <div className="text-2xl font-bold">{nf(d.gone.count)}</div>
                </div>
                <div className="rounded-xl border border-[#e5e7eb] p-3" title="leur temps de jeu, le jeu à l’écran">
                  <div className="text-xs text-[#6b7280]">Temps moyen avant d’abandonner</div>
                  <div className="text-2xl font-bold">{duration(d.gone.avgSeconds)}</div>
                </div>
                <div className="rounded-xl border border-[#e5e7eb] p-3" title="la moitié a joué moins que ça">
                  <div className="text-xs text-[#6b7280]">Temps médian</div>
                  <div className="text-2xl font-bold">{duration(d.gone.medianSeconds)}</div>
                </div>
              </div>
              <div className="mt-5 grid gap-6 md:grid-cols-2">
                <div>
                  <div className="mb-2 text-sm font-semibold">Dernière étape atteinte</div>
                  <div className="space-y-1.5">
                    {NEW_STEPS.slice(0, 5).map((s) => {
                      const v = d.gone.lastStep[s.last] ?? 0
                      return (
                        <div key={s.id} className="flex items-center gap-2 text-sm">
                          <span className="w-32 shrink-0 text-[#374151]">{s.label}</span>
                          <span className="relative h-4 flex-1 overflow-hidden rounded bg-[#f3f4f6]">
                            <i className="absolute inset-y-0 left-0 bg-[#9ca3af]" style={{ width: `${(v / d.gone.count) * 100}%` }} />
                          </span>
                          <span className="w-20 shrink-0 text-right tabular-nums">
                            {nf(v)} <span className="text-[#9ca3af]">· {pct(v, d.gone.count)}</span>
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-sm font-semibold">Dernier écran vu</div>
                  {d.gone.screens.length === 0 ? (
                    <p className="text-sm text-[#6b7280]">Pas encore noté (les comptes créés depuis cette mise à jour).</p>
                  ) : (
                    <table className="w-full text-sm">
                      <tbody>
                        {d.gone.screens.map((s) => (
                          <tr key={s.screen} className="border-b border-[#f3f4f6] last:border-0">
                            <td className="py-1.5 pr-3" title={s.screen}>
                              {screenWords(s.screen)}
                            </td>
                            <td className="py-1.5 text-right tabular-nums">
                              {nf(s.n)} <span className="text-[#9ca3af]">· {pct(s.n, d.gone.withScreens)}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {d.gone.withScreens > 0 && <p className="mt-1 text-xs text-[#9ca3af]">Sur {nf(d.gone.withScreens)} comptes dont l’écran est noté.</p>}
                </div>
              </div>
            </>
          )}
        </Card>
      )}
      {d && (
        <Card title="Jour par jour">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-[#e5e7eb] text-xs text-[#6b7280] uppercase">
                <tr>
                  <th className="py-2 pr-3 font-medium">Inscrits le</th>
                  {NEW_STEPS.map((s) => (
                    <th key={s.id} className="py-2 pr-3 text-right font-medium" title={s.hint}>
                      {s.id === 'signups' ? 'Comptes' : s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.cohorts.map((c) => (
                  <tr key={c.day} className="border-b border-[#f3f4f6] last:border-0">
                    <td className="py-2 pr-3 whitespace-nowrap">{new Date(c.day!).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                    {NEW_STEPS.map((s) => (
                      <td key={s.id} className="py-2 pr-3 text-right tabular-nums" title={s.id === 'signups' ? undefined : `${nf(stepOf(c, s.id))} sur ${nf(base(c, s.id))}`}>
                        {s.id === 'signups' ? nf(c.signups) : base(c, s.id) ? pct(stepOf(c, s.id), base(c, s.id)) : <span className="text-[#d1d5db]">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {d.cohorts.length === 0 && <p className="py-4 text-center text-sm text-[#6b7280]">Pas d’inscription sur la période.</p>}
          </div>
        </Card>
      )}
    </div>
  )
}

/* ---------- Chargement ---------- */

type LoadMetric = { n: number; p50: number; p90: number }
type LoadGroup = { key: string; starts: number; startQuits: number; trips: number; tripQuits: number; metrics: Record<string, LoadMetric> }
type LoadData = {
  days: number
  all: LoadGroup
  classes: LoadGroup[]
  nets: LoadGroup[]
  light: LoadGroup[]
  byDay: LoadGroup[]
  communes: { commune: string; n: number; quits: number; p50: number; p90: number }[]
  cache: { chunkHit: number; chunkMiss: number; memHit: number; tileHit: number; tileMiss: number; tileKB: number; netKB: number }
  quitScreens: { screen: string; n: number }[]
  lastOnLoading: number
}
// The measures, in the order of a loading (backend admin/chargement.go loadMetrics, web lib/mesures.ts).
const LOAD_METRICS: { id: string; label: string; hint: string; fps?: boolean }[] = [
  { id: 'hud', label: 'Écran de jeu affiché', hint: 'du début du chargement de la page aux boutons du jeu : la 1re action possible' },
  { id: 'chunk', label: '1er morceau de rue', hint: 'le premier morceau de la rue 3D dessiné' },
  { id: 'ready', label: 'Rue prête', hint: 'la plupart des morceaux autour du perso dessinés : la carte « Ta rue se construit » disparaît' },
  { id: 'tap', label: '1er toucher', hint: 'le premier toucher ou la première touche du joueur après l’écran de jeu' },
  { id: 'tripReady', label: 'Trajet : rue prête', hint: 'après un trajet vers une autre commune, de l’arrivée à la rue prête' },
  { id: 'tripTotal', label: 'Trajet : depuis le départ', hint: 'du départ du trajet à la rue prête à l’arrivée (le trajet lui-même compris)' },
  { id: 'fps', label: 'Images / seconde', hint: 'dans la rue, les premières secondes une fois prête (médiane de chaque seconde)', fps: true },
]
const CLASS_WORDS: Record<string, string> = { faible: 'Petit téléphone (≤ 4 cœurs ou ≤ 4 Go)', normal: 'Normal', fort: 'Ordinateur puissant' }
const secs = (ms: number) => (ms ? `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: ms < 10000 ? 1 : 0 })} s` : '—')

/** Médiane and 90e percentile, as two bars on one track (the slow tenth lighter, behind). */
function LoadBar({ m, max }: { m?: LoadMetric; max: number }) {
  if (!m || !max) return <span className="h-3 min-w-16 flex-1" />
  return (
    <span className="relative h-3 min-w-16 flex-1 overflow-hidden rounded bg-[#f3f4f6]">
      <i className="absolute inset-y-0 left-0 bg-[#fdba74]" style={{ width: `${Math.min(100, (m.p90 / max) * 100)}%` }} />
      <i className="absolute inset-y-0 left-0 bg-[#ea580c]" style={{ width: `${Math.min(100, (m.p50 / max) * 100)}%` }} />
    </span>
  )
}

/** One grouping (device, connection, « téléphone léger », day): each group's loadings, those who left, and the main measures. */
function LoadTable({ title, rows, words, first }: { title: string; rows: LoadGroup[]; words?: (k: string) => string; first: string }) {
  const cols = ['hud', 'ready', 'tripTotal', 'fps']
  const max = Math.max(1, ...rows.map((r) => r.metrics.ready?.p90 ?? 0))
  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-[#6b7280]">Pas encore de mesure sur la période.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-[#e5e7eb] text-xs text-[#6b7280] uppercase">
              <tr>
                <th className="py-2 pr-3 font-medium">{first}</th>
                <th className="py-2 pr-3 text-right font-medium">Démarrages</th>
                <th className="py-2 pr-3 text-right font-medium" title="partis (page cachée ou fermée) avant la rue prête">Partis</th>
                <th className="py-2 pr-3 text-right font-medium">Trajets</th>
                {cols.map((c) => (
                  <th key={c} className="py-2 pr-3 text-right font-medium" title={`${LOAD_METRICS.find((m) => m.id === c)?.hint} · médiane / 90e percentile`}>
                    {LOAD_METRICS.find((m) => m.id === c)?.label}
                  </th>
                ))}
                <th className="w-40 py-2 font-medium">Rue prête</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-b border-[#f3f4f6] last:border-0">
                  <td className="py-2 pr-3 whitespace-nowrap">{words ? words(r.key) : r.key}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{nf(r.starts)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums" title={`${nf(r.startQuits)} au démarrage, ${nf(r.tripQuits)} en trajet`}>
                    {pct(r.startQuits + r.tripQuits, r.starts + r.trips)}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{nf(r.trips)}</td>
                  {cols.map((c) => {
                    const m = r.metrics[c]
                    return (
                      <td key={c} className="py-2 pr-3 text-right whitespace-nowrap tabular-nums" title={m ? `${nf(m.n)} mesures` : undefined}>
                        {!m ? <span className="text-[#d1d5db]">—</span> : c === 'fps' ? m.p50 : secs(m.p50)}
                        {m && c !== 'fps' && <span className="text-[#9ca3af]"> / {secs(m.p90)}</span>}
                      </td>
                    )
                  })}
                  <td className="py-2">
                    <span className="flex">
                      <LoadBar m={r.metrics.ready} max={max} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

/** How long the game takes to load on the players' phones (the update « mesures-chargement »): each measure's median and slow tenth, by device, connection and day, who left while it loaded, the caches, the slowest communes. */
function Loading({ k }: { k: string }) {
  const [days, setDays] = useState(7)
  const [d, setD] = useState<LoadData | null>(null)
  const [e, setE] = useState<string | null>(null)
  useEffect(() => {
    setE(null)
    call<LoadData>(`/admin/chargement?days=${days}`, k).then(setD, (x: Error) => setE(x.message))
  }, [k, days])
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-semibold ${on ? 'bg-[#ea580c] text-white' : 'bg-[#f3f4f6] text-[#374151] hover:bg-[#e5e7eb]'}`
  const a = d?.all
  const max = a ? Math.max(1, ...LOAD_METRICS.filter((m) => !m.fps).map((m) => a.metrics[m.id]?.p90 ?? 0)) : 1
  const c = d?.cache
  const quits = d ? d.quitScreens.reduce((s, x) => s + x.n, 0) : 0
  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-20 text-xs font-medium text-[#6b7280] uppercase">Période</span>
          {[1, 7, 30].map((x) => (
            <button key={x} className={chip(days === x)} onClick={() => setDays(x)}>
              {x === 1 ? 'Dernières 24 h' : `${x} derniers jours`}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-[#9ca3af]">Mesuré par le jeu sur le téléphone de chaque joueur, une ligne par chargement (l’ouverture du jeu, ou la rue d’une autre commune après un trajet). Rien n’arrive tant que la mise à jour « Mesures de chargement » est fermée. Gardé 30 jours.</p>
      </Card>
      <Err e={e} />
      {!a ? (
        !e && <p className="text-sm text-[#6b7280]">Chargement…</p>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-3 max-md:grid-cols-2">
            {[
              ['Démarrages', nf(a.starts), 'ouvertures du jeu mesurées'],
              ['Rue prête (médiane)', secs(a.metrics.ready?.p50 ?? 0), 'de l’ouverture à la rue prête'],
              ['Partis pendant le chargement', pct(a.startQuits, a.starts), `${nf(a.startQuits)} démarrages : page cachée ou fermée avant la rue prête`],
              ['Trajets · partis', `${nf(a.trips)} · ${pct(a.tripQuits, a.trips)}`, 'rues d’une autre commune après un trajet, et la part quittée avant d’être prête'],
            ].map(([label, v, hint]) => (
              <div key={label} className="rounded-xl border border-[#e5e7eb] bg-white p-3" title={hint}>
                <div className="text-xs text-[#6b7280]">{label}</div>
                <div className="text-2xl font-bold">{v}</div>
              </div>
            ))}
          </div>
          <Card title={`Les temps · ${days === 1 ? '24 h' : `${days} jours`}`}>
            <div className="space-y-1.5">
              {LOAD_METRICS.map((m) => {
                const v = a.metrics[m.id]
                return (
                  <div key={m.id} title={m.hint} className="flex items-center gap-2 text-sm max-sm:flex-wrap">
                    <span className="w-44 shrink-0 text-[#374151]">{m.label}</span>
                    {m.fps ? (
                      <span className="relative h-3 min-w-16 flex-1 overflow-hidden rounded bg-[#f3f4f6]">{v && <i className={`absolute inset-y-0 left-0 ${v.p50 < 25 ? 'bg-[#dc2626]' : 'bg-[#16a34a]'}`} style={{ width: `${Math.min(100, (v.p50 / 60) * 100)}%` }} />}</span>
                    ) : (
                      <LoadBar m={v} max={max} />
                    )}
                    <span className="w-44 shrink-0 text-right tabular-nums">
                      {!v ? (
                        <span className="text-[#d1d5db]">—</span>
                      ) : m.fps ? (
                        <>
                          {v.p50} <span className="text-[#9ca3af]">· médiane</span>
                        </>
                      ) : (
                        <>
                          {secs(v.p50)} <span className="text-[#9ca3af]">· 90 % : {secs(v.p90)}</span>
                        </>
                      )}
                      {v && <span className="block text-[11px] text-[#9ca3af]">{nf(v.n)} mesures</span>}
                    </span>
                  </div>
                )
              })}
            </div>
            <p className="mt-3 text-xs text-[#9ca3af]">Barre foncée : la médiane (la moitié des joueurs attend moins). Barre claire : le 90e percentile (le dixième le plus lent attend plus). Pour les images par seconde, rouge sous 25.</p>
          </Card>
          <LoadTable title="Par type d’appareil" first="Appareil" rows={d.classes} words={(x) => CLASS_WORDS[x] ?? x} />
          <LoadTable title="Par connexion" first="Connexion" rows={d.nets} words={(x) => (x === 'inconnu' ? 'Inconnue (iPhone, Firefox…)' : x.toUpperCase())} />
          <LoadTable title="Téléphone léger" first="Rue" rows={d.light} words={(x) => (x === 'léger' ? 'Rue allégée' : 'Rue normale')} />
          <div className="grid gap-6 md:grid-cols-2">
            <Card title="Les communes les plus lentes à l’arrivée">
              {d.communes.length === 0 ? (
                <p className="text-sm text-[#6b7280]">Pas encore de trajet mesuré.</p>
              ) : (
                <div className="space-y-1.5">
                  {d.communes.map((x) => (
                    <div key={x.commune} className="flex items-center gap-2 text-sm" title={`${nf(x.n)} trajets, ${nf(x.quits)} partis avant la rue prête · médiane / 90e percentile depuis le départ`}>
                      <span className="w-28 shrink-0 truncate text-[#374151] capitalize">{x.commune}</span>
                      <LoadBar m={{ n: x.n, p50: x.p50, p90: x.p90 }} max={Math.max(...d.communes.map((y) => y.p90))} />
                      <span className="w-32 shrink-0 text-right tabular-nums">
                        {secs(x.p50)} <span className="text-[#9ca3af]">· {nf(x.n)}</span>
                        {x.quits > 0 && <span className="text-[#c2410c]"> · {nf(x.quits)} partis</span>}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <Card title="Cache du téléphone">
              {c && (
                <table className="w-full text-sm">
                  <tbody>
                    {[
                      ['Morceaux de rue gardés', pct(c.chunkHit, c.chunkHit + c.chunkMiss), `${nf(c.chunkHit)} trouvés sur le téléphone, ${nf(c.chunkMiss)} construits`],
                      ['Morceaux encore en mémoire', nf(c.memHit), 'redessinés sans rien demander (retour dans une rue déjà vue)'],
                      ['Tuiles de carte gardées', pct(c.tileHit, c.tileHit + c.tileMiss), `${nf(c.tileHit)} gardées, ${nf(c.tileMiss)} téléchargées`],
                      ['Tuiles téléchargées au démarrage', c.tileKB ? `${nf(c.tileKB)} Ko` : '—', 'médiane par démarrage'],
                      ['Fichiers du jeu au démarrage', c.netKB ? `${nf(c.netKB)} Ko` : '—', 'médiane par démarrage ; 0 quand tout vient du cache du navigateur'],
                    ].map(([label, v, hint]) => (
                      <tr key={label} className="border-b border-[#f3f4f6] last:border-0" title={hint}>
                        <td className="py-1.5 pr-3">{label}</td>
                        <td className="py-1.5 text-right tabular-nums">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          </div>
          <Card title="Partis pendant le chargement : sur quel écran">
            {d.quitScreens.length === 0 ? (
              <p className="text-sm text-[#6b7280]">Personne n’est parti pendant un chargement sur la période.</p>
            ) : (
              <table className="w-full text-sm">
                <tbody>
                  {d.quitScreens.map((s) => (
                    <tr key={s.screen} className="border-b border-[#f3f4f6] last:border-0">
                      <td className="py-1.5 pr-3" title={s.screen}>
                        {s.screen === 'inconnu' ? 'Avant l’écran de jeu' : screenWords(s.screen)}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">
                        {nf(s.n)} <span className="text-[#9ca3af]">· {pct(s.n, quits)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="mt-2 text-xs text-[#9ca3af]">Nouveaux comptes de la période dont le dernier écran vu est le chargement de la rue (« Nouveaux joueurs ») : {nf(d.lastOnLoading)}.</p>
          </Card>
          <LoadTable title="Jour par jour" first="Jour" rows={d.byDay} words={(x) => new Date(x).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} />
        </>
      )}
    </div>
  )
}

/** Who comes back: the active players by day, week and month, the groups, and each day's sign-ups and how many came back. */
function Comebacks({ k, segment, setSegment, version }: { k: string; segment: Segment; setSegment: (s: Segment) => void; version: number }) {
  const [r, setR] = useState<Retention | null>(null)
  const [e, setE] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    call<Retention>('/admin/retention', k).then(setR, (x: Error) => setE(x.message))
  }, [k, version])
  const count: Record<Segment, number | undefined> = { '': undefined, enligne: r?.online, jamais: r?.never, revenus: r?.returned, actifs: r?.active, perdus: r?.lapsed }
  return (
    <Card title="Retour des joueurs" right={<Btn tone="light" onClick={() => setOpen(!open)}>{open ? 'Masquer les jours' : 'Jour par jour'}</Btn>}>
      <Err e={e} />
      <div className="mb-4 grid grid-cols-3 gap-3">
        {([['Aujourd’hui', r?.dau], ['7 derniers jours', r?.wau], ['30 derniers jours', r?.mau]] as const).map(([label, n]) => (
          <div key={label} className="rounded-xl border border-[#e5e7eb] p-3">
            <div className="text-xs text-[#6b7280]">Joueurs venus · {label}</div>
            <div className="text-2xl font-bold">{n === undefined ? '…' : nf(n)}</div>
          </div>
        ))}
      </div>
      {r?.funnel && <FunnelSteps f={r.funnel} />}
      <p className="mb-2 text-xs text-[#6b7280]">Choisis un groupe pour voir ses comptes dans la liste ci-dessous (et leur offrir des Djai d'un coup).</p>
      <div className="flex flex-wrap gap-2">
        {SEGMENTS.map(([id, label, hint]) => (
          <button key={id} title={hint} onClick={() => setSegment(id)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${segment === id ? 'bg-[#ea580c] text-white' : 'bg-[#f3f4f6] text-[#374151] hover:bg-[#e5e7eb]'}`}>
            {label} {count[id] !== undefined && <span className="opacity-75">· {nf(count[id]!)}</span>}
          </button>
        ))}
      </div>
      {open && r && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-[#e5e7eb] text-xs text-[#6b7280] uppercase">
              <tr>
                <th className="py-2 pr-3 font-medium">Inscrits le</th>
                <th className="py-2 pr-3 text-right font-medium">Comptes</th>
                <th className="py-2 pr-3 text-right font-medium" title="Revenus le lendemain">Le lendemain</th>
                <th className="py-2 pr-3 text-right font-medium" title="Revenus dans les 7 jours">Dans les 7 jours</th>
                <th className="py-2 text-right font-medium" title="Revenus un autre jour, quel qu'il soit">Revenus un jour</th>
              </tr>
            </thead>
            <tbody>
              {r.cohorts.map((c) => (
                <tr key={c.day} className="border-b border-[#f3f4f6] last:border-0">
                  <td className="py-2 pr-3">{new Date(c.day).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{nf(c.signups)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{pct(c.d1, c.signups)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{pct(c.d7, c.signups)}</td>
                  <td className="py-2 text-right tabular-nums">{pct(c.ever, c.signups)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {r.cohorts.length === 0 && <p className="py-4 text-center text-sm text-[#6b7280]">Pas d'inscription ces 30 derniers jours.</p>}
        </div>
      )}
    </Card>
  )
}

/** Djai for one player or for a whole group, a word in their journal. */
function Gift({ k, to, onDone, onClose }: { k: string; to: { userId?: string; segment?: Segment; label: string }; onDone: (text: string) => void; onClose: () => void }) {
  const [amount, setAmount] = useState('5000')
  const [note, setNote] = useState('')
  const [e, setE] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const send = async () => {
    const n = Math.floor(Number(amount))
    if (!n || n < 1) return setE('Un montant, en Djai.')
    if (!confirm(`Offrir ${nf(n)} Djai à ${to.label} ?`)) return
    setBusy(true)
    setE(null)
    try {
      const r = await call<{ reached: number }>('/admin/money', k, { method: 'POST', body: JSON.stringify({ amount: n, note, userId: to.userId ?? '', segment: to.segment ?? '' }) })
      onDone(`${nf(n)} Djai offerts à ${to.label} (${nf(r.reached)} persos).`)
      onClose()
    } catch (x) {
      setE((x as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" onClick={(ev) => ev.stopPropagation()}>
        <div className="mb-3 text-base font-bold">Offrir des Djai à {to.label}</div>
        <Err e={e} />
        <label className="mb-1 block text-xs font-medium text-[#6b7280]">Montant (Djai)</label>
        <Field inputMode="numeric" value={amount} onChange={(ev) => setAmount(ev.target.value.replace(/[^0-9]/g, ''))} />
        <label className="mt-3 mb-1 block text-xs font-medium text-[#6b7280]">Un mot dans leur journal (facultatif)</label>
        <Field maxLength={200} placeholder="Ça fait plaisir de te revoir !" value={note} onChange={(ev) => setNote(ev.target.value)} />
        <div className="mt-4 flex justify-end gap-2">
          <Btn tone="light" onClick={onClose}>
            Annuler
          </Btn>
          <Btn disabled={busy} onClick={send}>
            Offrir
          </Btn>
        </div>
      </div>
    </div>
  )
}

function Players({ k }: { k: string }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  // (?segment= from the dashboard's tiles: « En ligne » opens the players connected now.)
  const [segment, setSegment] = useState<Segment>(() => {
    const s = new URLSearchParams(window.location.search).get('segment') ?? ''
    return SEGMENTS.some(([id]) => id === s) ? (s as Segment) : ''
  })
  // The filter (backend admin/filter.go): came back on a day, on how many days, absent since; sorted by the most days.
  const [day, setDay] = useState('')
  const [minDays, setMinDays] = useState('')
  const [maxDays, setMaxDays] = useState('')
  const [absent, setAbsent] = useState('')
  // …and on hours played, the first perso's money, its age and stage of life, its family, its commune, online now.
  const [more, setMore] = useState<Record<string, string>>({})
  const setOne = (key: string, v: string) => (setMore((m) => ({ ...m, [key]: v })), setPage(0))
  // The order: the latest sign-ups, the ones who come back on the most days, played the most hours, the richest.
  const [sort, setSort] = useState<'' | 'jours' | 'heures' | 'argent' | 'renom'>('')
  const filterQuery = new URLSearchParams(Object.entries({ segment, day, min: minDays, max: maxDays, absent, ...more }).filter(([, v]) => v !== '')).toString()
  const navigate = useNavigate()
  // Djai being offered: to one player, or to the group chosen above.
  const [gift, setGift] = useState<{ userId?: string; segment?: Segment; label: string } | null>(null)
  const [data, setData] = useState<{ users: Player[]; total: number } | null>(null)
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  // Bumped after Djai are given, for the new amounts.
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => call<{ users: Player[]; total: number }>(`/admin/users?q=${encodeURIComponent(q)}&page=${page}&${filterQuery}${sort ? `&sort=${sort}` : ''}`, k).then(setData, (x: Error) => (setE(x.message), setData(null))), 250)
    return () => clearTimeout(t)
  }, [k, q, page, version, filterQuery, sort])
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / 50))
  // The player whose Gbairai is open (GbairaiReader).
  const [chats, setChats] = useState<Player | null>(null)
  // The player whose activity is open (PlayerActivity).
  const [acts, setActs] = useState<Player | null>(null)
  return (
    <>
      {chats && <GbairaiReader k={k} player={chats} onClose={() => setChats(null)} />}
      {acts && <PlayerActivity k={k} player={acts} onClose={() => setActs(null)} />}
      {gift && <Gift k={k} to={gift} onClose={() => setGift(null)} onDone={(t) => (setOk(t), setVersion((v) => v + 1))} />}
      <Comebacks k={k} segment={segment} setSegment={(x) => (setSegment(x), setPage(0))} version={version} />
      <GiveMoney k={k} onDone={() => setVersion((v) => v + 1)} />
      <GrowAll k={k} />
      <PostInfo k={k} />
      <ResetTesters k={k} onDone={() => setVersion((v) => v + 1)} />
      <Card>
        <Err e={e} />
        <Ok t={ok} />
        <p className="mb-3 text-xs text-[#6b7280]">
          Quelqu'un ne sait plus avec quoi il s'est connecté ? Cherche son nom, son pseudo, son e-mail ou le nom de son perso, puis « Envoyer ses identifiants » : il reçoit son adresse, son pseudo, s'il entre avec Google ou un mot de passe, et un lien pour choisir un mot de passe.
        </p>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-1">
            <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-[#9ca3af]" />
            <Field className="!pl-9" placeholder="Chercher un nom, un pseudo, un e-mail, un perso…" value={q} onChange={(e) => (setQ(e.target.value), setPage(0))} />
          </div>
          <span className="text-sm text-[#6b7280]">{nf(data?.total ?? 0)} comptes{segment && ` · ${SEGMENTS.find(([id]) => id === segment)![1].toLowerCase()}`}</span>
          {segment && (
            <Btn onClick={() => setGift({ segment, label: `tout le groupe « ${SEGMENTS.find(([id]) => id === segment)![1]} »` })}>Offrir des Djai à ce groupe</Btn>
          )}
        </div>
        {/* The filter: came back on a day, how many days, absent since; then an e-mail to them */}
        <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl bg-[#f9fafb] p-3">
          <label className="text-xs text-[#6b7280]">
            Revenus le
            <input type="date" value={day} onChange={(x) => (setDay(x.target.value), setPage(0))} className="mt-1 block rounded-lg border border-[#d1d5db] px-2 py-1.5 text-sm text-[#111827]" />
          </label>
          <label className="text-xs text-[#6b7280]" title="Le nombre de jours différents où le joueur est venu, au moins">
            Jours de jeu, au moins
            <input type="number" min={0} value={minDays} onChange={(x) => (setMinDays(x.target.value), setPage(0))} className="mt-1 block w-24 rounded-lg border border-[#d1d5db] px-2 py-1.5 text-sm text-[#111827]" />
          </label>
          <label className="text-xs text-[#6b7280]">
            au plus
            <input type="number" min={0} value={maxDays} onChange={(x) => (setMaxDays(x.target.value), setPage(0))} className="mt-1 block w-24 rounded-lg border border-[#d1d5db] px-2 py-1.5 text-sm text-[#111827]" />
          </label>
          <label className="text-xs text-[#6b7280]" title="Plus venus depuis au moins ce nombre de jours">
            Absents depuis (jours)
            <input type="number" min={0} value={absent} onChange={(x) => (setAbsent(x.target.value), setPage(0))} className="mt-1 block w-24 rounded-lg border border-[#d1d5db] px-2 py-1.5 text-sm text-[#111827]" />
          </label>
          {(
            [
              ['hmin', 'Heures de jeu, au moins'],
              ['hmax', 'au plus'],
              ['mmin', 'Djai, au moins'],
              ['mmax', 'au plus'],
              ['amin', 'Âge (ans), au moins'],
              ['amax', 'au plus'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="text-xs text-[#6b7280]" title={key.startsWith('h') ? 'Le temps passé dans le jeu, en heures, en tout' : key.startsWith('m') ? 'L’argent du premier perso' : 'L’âge du premier perso'}>
              {label}
              <input type="number" min={0} value={more[key] ?? ''} onChange={(x) => setOne(key, x.target.value)} className="mt-1 block w-24 rounded-lg border border-[#d1d5db] px-2 py-1.5 text-sm text-[#111827]" />
            </label>
          ))}
          <label className="text-xs text-[#6b7280]">
            Âge de la vie
            <select value={more.stage ?? ''} onChange={(x) => setOne('stage', x.target.value)} className="mt-1 block rounded-lg border border-[#d1d5db] px-2 py-1.5 text-sm text-[#111827]">
              <option value="">Tous</option>
              <option value="bebe">Bébé</option>
              <option value="enfant">Enfant</option>
              <option value="ado">Ado</option>
              <option value="adulte">Adulte</option>
            </select>
          </label>
          <label className="text-xs text-[#6b7280]">
            Famille
            <select value={more.family ?? ''} onChange={(x) => setOne('family', x.target.value)} className="mt-1 block rounded-lg border border-[#d1d5db] px-2 py-1.5 text-sm text-[#111827]">
              <option value="">Toutes</option>
              {[['gnambro', 'Gnambro'], ['coule', 'Coulé'], ['poignon', 'Poignon'], ['lagnon', 'Lagnon'], ['late', 'Laté'], ['debout', 'Debout']].map(([id, l]) => (
                <option key={id} value={id}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[#6b7280]" title="L’identifiant de la commune : yopougon, cocody, plateau, port-bouet…">
            Commune
            <input value={more.commune ?? ''} placeholder="yopougon" onChange={(x) => setOne('commune', x.target.value.trim().toLowerCase())} className="mt-1 block w-28 rounded-lg border border-[#d1d5db] px-2 py-1.5 text-sm text-[#111827]" />
          </label>
          <label className="flex items-center gap-2 pb-2 text-sm">
            <input type="checkbox" checked={more.online === '1'} onChange={(x) => setOne('online', x.target.checked ? '1' : '')} /> En ligne maintenant
          </label>
          <label className="text-xs text-[#6b7280]">
            Trier
            <select value={sort} onChange={(x) => (setSort(x.target.value as typeof sort), setPage(0))} className="mt-1 block rounded-lg border border-[#d1d5db] px-2 py-1.5 text-sm text-[#111827]">
              <option value="">Les derniers inscrits</option>
              <option value="jours">Ceux qui reviennent le plus</option>
              <option value="heures">Le plus d’heures de jeu</option>
              <option value="argent">Les plus riches</option>
              <option value="renom">Les grandes familles (renommée)</option>
            </select>
          </label>
          {(day || minDays || maxDays || absent || sort || Object.values(more).some(Boolean)) && (
            <Btn tone="light" onClick={() => (setDay(''), setMinDays(''), setMaxDays(''), setAbsent(''), setMore({}), setSort(''), setPage(0))}>
              Effacer
            </Btn>
          )}
          <Btn disabled={!filterQuery} onClick={() => navigate(`/admin?tab=emails&audience=${encodeURIComponent('filtre:' + filterQuery)}`)}>
            <Send size={14} /> Envoyer un e-mail à ce groupe
          </Btn>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-[#e5e7eb] text-xs text-[#6b7280] uppercase">
              <tr>
                <th className="py-2 pr-3 font-medium">Joueur</th>
                <th className="py-2 pr-3 font-medium">E-mail</th>
                <th className="py-2 pr-3 font-medium">Perso</th>
                <th className="py-2 pr-3 text-right font-medium">Argent</th>
                <th className="py-2 pr-3 font-medium">Inscrit</th>
                <th className="py-2 font-medium">Dernière connexion</th>
                <th className="py-2 pl-3 font-medium">Temps de jeu</th>
                <th className="py-2 pl-3 font-medium" title="Le nombre de jours différents où le joueur est venu">Jours</th>
                <th className="py-2 pl-3 font-medium" title="L'héritage : la génération jouée du premier perso, et la renommée de sa famille">Génération</th>
                <th className="py-2 pl-3 font-medium">Testeur</th>
              </tr>
            </thead>
            <tbody>
              {data?.users.map((u) => (
                <tr key={u.id} className="border-b border-[#f3f4f6] last:border-0">
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2 font-medium">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${u.online ? 'bg-[#22c55e]' : 'bg-[#d1d5db]'}`} title={u.online ? 'En ligne' : 'Hors ligne'} />
                      {u.name}
                    </div>
                    {u.username && <div className="pl-4 text-xs text-[#6b7280]">@{u.username}</div>}
                  </td>
                  <td className="py-2.5 pr-3 text-[#374151]">
                    {u.email} {u.google && <span className="ml-1 rounded bg-[#eef2ff] px-1.5 py-0.5 text-[10px] font-semibold text-[#4338ca]">Google</span>}
                    {u.password && <span className="ml-1 rounded bg-[#f0fdf4] px-1.5 py-0.5 text-[10px] font-semibold text-[#15803d]">mot de passe</span>}
                    {u.email.includes('@') && (
                      <button
                        className="ml-2 text-xs font-semibold text-[#ea580c] hover:underline"
                        title="Lui envoyer par e-mail comment il se connecte, avec un lien pour choisir un mot de passe"
                        onClick={() => (setE(null), setOk(null), call<{ text: string }>(`/admin/users/${u.id}/identifiants`, k, { method: 'POST', body: '{}' }).then((r) => setOk(r.text), (x: Error) => setE(x.message)))}
                      >
                        Envoyer ses identifiants
                      </button>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    {u.sim ? (
                      <>
                        {u.sim} · {u.commune}
                        {u.stage && (
                          <span className="ml-1.5 rounded-full bg-[#fff7ed] px-1.5 py-0.5 text-[10px] font-semibold text-[#c2410c]">
                            {u.age} ans · {u.stage}
                          </span>
                        )}
                        <button className="ml-1.5 text-xs font-semibold text-[#ea580c] hover:underline" title="Son âge, ce qu'il a fait dernièrement et depuis le début" onClick={() => setActs(u)}>
                          Activité
                        </button>
                      </>
                    ) : (
                      <span className="text-[#9ca3af]">pas de perso</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{u.sim ? `${nf(u.money)} F` : '—'}</td>
                  <td className="py-2.5 pr-3 text-[#6b7280]">{when(u.createdAt)}</td>
                  <td className="py-2.5 text-[#6b7280]">{when(u.lastLogin)}</td>
                  <td className="py-2.5 pl-3 text-[#374151] tabular-nums">{played(u.playSeconds ?? 0)}</td>
                  <td className="py-2.5 pl-3 text-[#374151] tabular-nums" title={u.lastDay ? `Dernier jour : ${u.lastDay.split('-').reverse().join('/')}` : undefined}>
                    {nf(u.days ?? 0)}
                    {u.lastDay && <span className="block text-[11px] text-[#9ca3af]">{u.lastDay.split('-').reverse().slice(0, 2).join('/')}</span>}
                  </td>
                  <td className="py-2.5 pl-3 text-[#374151] tabular-nums" data-admin-generation>
                    {u.sim && u.generation ? (
                      <>
                        {u.generation === 1 ? '1re' : `${u.generation}e`}
                        {!!u.renom && <span className="block text-[11px] text-[#c2410c]">renommée {nf(u.renom)}</span>}
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                <td className="py-2.5 pl-3">
                  <button
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${u.tester ? 'bg-[#ffedd5] text-[#c2410c]' : 'bg-[#f3f4f6] text-[#6b7280] hover:bg-[#e5e7eb]'}`}
                    title={u.tester ? 'Retirer le compte testeur' : 'En faire un compte testeur (outils dans le jeu)'}
                    onClick={() => call(`/admin/users/${u.id}/tester`, k, { method: 'POST', body: JSON.stringify({ tester: !u.tester }) }).then(() => setVersion((v) => v + 1), (x: Error) => setE(x.message))}
                  >
                    {u.tester ? 'Testeur' : 'Non'}
                  </button>
                  <button
                    className={`ml-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${u.official ? 'bg-[#dcfce7] text-[#15803d]' : 'bg-[#f3f4f6] text-[#6b7280] hover:bg-[#e5e7eb]'}`}
                    title={u.official ? 'Retirer le compte officiel' : 'En faire le compte officiel Babi Life (boîte à outils pour de bon, badge « Officiel ✓ », jamais remis à zéro)'}
                    onClick={() => call(`/admin/users/${u.id}/official`, k, { method: 'POST', body: JSON.stringify({ official: !u.official }) }).then(() => setVersion((v) => v + 1), (x: Error) => setE(x.message))}
                  >
                    {u.official ? 'Officiel ✓' : 'Officiel ?'}
                  </button>
                  {u.sim && (
                    <select
                      className="ml-1.5 rounded-full bg-[#f3f4f6] px-2 py-1 text-xs font-semibold text-[#374151] hover:bg-[#e5e7eb]"
                      value=""
                      title="Faire grandir ce joueur seulement (jamais plus jeune)"
                      onChange={(ev) => {
                        const stage = ev.target.value
                        if (!stage || !confirm(`${u.name} passe à ${GROW_LABEL[stage].toLowerCase()} ?`)) return
                        setE(null)
                        call<{ sims: number }>(`/admin/users/${u.id}/grow`, k, { method: 'POST', body: JSON.stringify({ stage }) }).then(
                          () => setOk(`${u.name} passe à ${GROW_LABEL[stage].toLowerCase()} à son prochain passage dans le jeu.`),
                          (x: Error) => setE(x.message),
                        )
                      }}
                    >
                      <option value="">Âge…</option>
                      {Object.entries(GROW_LABEL).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                  )}
                  {u.sim && (
                    <button className="ml-1.5 rounded-full bg-[#fff7ed] px-2.5 py-1 text-xs font-semibold text-[#c2410c] hover:bg-[#ffedd5]" title="Lui offrir des Djai (avec un mot dans son journal)" onClick={() => setGift({ userId: u.id, label: u.name })}>
                      Offrir
                    </button>
                  )}
                  {u.sim && (
                    <button className="ml-1.5 rounded-full bg-[#f3f4f6] px-2.5 py-1 text-xs font-semibold text-[#6b7280] hover:bg-[#e5e7eb]" title="Lire ses discussions Gbairai (modération : chaque lecture est notée dans le journal)" onClick={() => setChats(u)}>
                      Gbairai
                    </button>
                  )}
                </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data?.users.length === 0 && <p className="py-6 text-center text-sm text-[#6b7280]">Aucun compte.</p>}
        </div>
        {pages > 1 && (
          <div className="mt-4 flex items-center justify-end gap-2 text-sm">
            <Btn tone="light" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Précédent
            </Btn>
            <span className="text-[#6b7280]">
              {page + 1} / {pages}
            </span>
            <Btn tone="light" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
              Suivant
            </Btn>
          </div>
        )}
      </Card>
    </>
  )
}

/* ---------- Journal ---------- */

const KINDS: Record<string, [string, string]> = {
  inscription: ['Inscription', '#2563eb'],
  connexion: ['Connexion', '#64748b'],
  perso: ['Perso', '#7c3aed'],
  liste: ["Liste d'attente", '#0d9488'],
  signalement: ['Signalement', '#dc2626'],
  pub: ['Pub', '#ea580c'],
  admin: ['Équipe', '#111827'],
}

function LogList({ entries }: { entries: Entry[] }) {
  if (!entries.length) return <p className="text-sm text-[#6b7280]">Rien pour le moment.</p>
  return (
    <ul className="divide-y divide-[#f3f4f6]">
      {entries.map((x, i) => (
        <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2 text-sm">
          <span className="w-28 shrink-0 text-xs text-[#9ca3af] tabular-nums">{when(x.at)}</span>
          <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold text-white" style={{ background: KINDS[x.kind]?.[1] ?? '#6b7280' }}>
            {KINDS[x.kind]?.[0] ?? x.kind}
          </span>
          <span className="min-w-0 max-sm:basis-full">{x.text}</span>
        </li>
      ))}
    </ul>
  )
}

function Log({ k }: { k: string }) {
  const [kind, setKind] = useState('')
  const [list, setList] = useState<Entry[] | null>(null)
  const [e, setE] = useState<string | null>(null)
  const load = () => call<Entry[]>(`/admin/log?kind=${kind}`, k).then(setList, (x: Error) => setE(x.message))
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, kind])
  return (
    <Card
      right={
        <Btn tone="light" onClick={() => void load()}>
          <RefreshCw size={14} /> Actualiser
        </Btn>
      }
    >
      <Err e={e} />
      <div className="mb-4 flex flex-wrap gap-1.5">
        {[['', 'Tout'], ...Object.entries(KINDS).map(([id, [l]]) => [id, l])].map(([id, l]) => (
          <button key={id} onClick={() => setKind(id)} className={`rounded-full px-3 py-1 text-xs font-semibold ${kind === id ? 'bg-[#111827] text-white' : 'bg-[#f3f4f6] text-[#374151] hover:bg-[#e5e7eb]'}`}>
            {l}
          </button>
        ))}
      </div>
      {list ? <LogList entries={list} /> : <p className="text-sm text-[#6b7280]">Chargement…</p>}
    </Card>
  )
}

/* ---------- Annonces ---------- */

function Announcements({ k }: { k: string }) {
  const [text, setText] = useState('')
  const [list, setList] = useState<{ id: number; text: string; reached: number; at: string }[]>([])
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [sure, setSure] = useState(false)
  const load = () => call<typeof list>('/admin/announcements', k).then(setList, (x: Error) => setE(x.message))
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k])
  const send = async () => {
    setE(null)
    try {
      const r = await call<{ reached: number }>('/admin/announcements', k, { method: 'POST', body: JSON.stringify({ text }) })
      setOk(`Annonce envoyée à ${nf(r.reached)} persos.`)
      setText('')
      setSure(false)
      void load()
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card title="Nouvelle annonce">
        <p className="mb-3 text-sm text-[#6b7280]">Elle arrive dans le téléphone de chaque perso (appli Messages), signée « Babi Life », et s'affiche à la prochaine ouverture du jeu.</p>
        <Err e={e} />
        <Ok t={ok} />
        <textarea
          value={text}
          onChange={(x) => (setText(x.target.value.slice(0, 400)), setSure(false), setOk(null))}
          rows={5}
          placeholder="Ex. : Ce samedi, grand match au stade Félix-Houphouët-Boigny à 16 h ! Babi Sporting contre Yop City FC."
          className="w-full rounded-lg border border-[#d1d5db] p-3 text-sm outline-none focus:border-[#ea580c] focus:ring-2 focus:ring-[#ea580c]/20"
        />
        <div className="mt-2 flex items-center justify-between text-xs text-[#9ca3af]">
          <span>{text.length}/400</span>
          {sure ? (
            <span className="flex items-center gap-2">
              <span className="text-sm text-[#374151]">Envoyer à tout le monde ?</span>
              <Btn tone="light" onClick={() => setSure(false)}>
                Annuler
              </Btn>
              <Btn tone="orange" onClick={() => void send()}>
                <Send size={14} /> Oui, envoyer
              </Btn>
            </span>
          ) : (
            <Btn tone="orange" disabled={!text.trim()} onClick={() => setSure(true)}>
              <Send size={14} /> Envoyer à tous
            </Btn>
          )}
        </div>
      </Card>
      <Card title="Déjà envoyées">
        {list.length === 0 && <p className="text-sm text-[#6b7280]">Aucune annonce.</p>}
        <ul className="space-y-3">
          {list.map((a) => (
            <li key={a.id} className="text-sm">
              <p>{a.text}</p>
              <p className="mt-0.5 text-xs text-[#9ca3af]">
                {when(a.at)} · {nf(a.reached)} persos
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

/* ---------- Paiements ---------- */

type AdminPurchase = { id: string; at: string; updated: string; kind: string; item: string; label?: string; price: number; djai: number; status: string; credited?: string; sandbox: boolean; via: 'geniuspay' | 'play'; reference?: string; user?: string; name?: string; username?: string; email?: string; sim?: string }
type PurchaseTotals = { begun: number; paid: number; waiting: number; check: number; failed: number; revenue: number; today: number; week: number; byStatus: Record<string, number> }
type PurchasesState = { purchases: AdminPurchase[]; totals: PurchaseTotals; geniuspay: boolean; sandbox: boolean; play: boolean }

/** Where a purchase stands, in words: begun (the page opened, not paid), paid and given, failed… */
const PAY_STATUS: Record<string, [string, string]> = {
  created: ['Commencé', 'bg-[#fef9c3] text-[#854d0e]'],
  pending: ['Commencé, pas encore payé', 'bg-[#fef9c3] text-[#854d0e]'],
  processing: ['En cours chez l’opérateur', 'bg-[#fef9c3] text-[#854d0e]'],
  completed: ['Payé et donné', 'bg-[#dcfce7] text-[#166534]'],
  mismatch: ['À vérifier (somme ou paiement de test)', 'bg-[#fee2e2] text-[#991b1b]'],
  failed: ['Échoué', 'bg-[#fee2e2] text-[#991b1b]'],
  error: ['Page de paiement pas créée', 'bg-[#fee2e2] text-[#991b1b]'],
  expired: ['Abandonné (expiré)', 'bg-[#f3f4f6] text-[#4b5563]'],
  cancelled: ['Annulé', 'bg-[#f3f4f6] text-[#4b5563]'],
  refunded: ['Remboursé', 'bg-[#f3f4f6] text-[#4b5563]'],
  test: ['Achat de test (rien donné)', 'bg-[#f3f4f6] text-[#4b5563]'],
  'account-deleted': ['Compte supprimé', 'bg-[#f3f4f6] text-[#4b5563]'],
}
const FILTERS: [string, string][] = [
  ['all', 'Tous'],
  ['paid', 'Payés'],
  ['waiting', 'Commencés, pas payés'],
  ['check', 'À vérifier'],
  ['expired', 'Abandonnés'],
  ['failed', 'Échoués'],
]

function Payments({ k }: { k: string }) {
  const [st, setSt] = useState<PurchasesState | null>(null)
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [days, setDays] = useState('')
  const [busy, setBusy] = useState('')
  const load = () => {
    const p = new URLSearchParams({ status: filter })
    if (q.trim()) p.set('q', q.trim())
    if (days) p.set('days', days)
    call<PurchasesState>(`/admin/purchases?${p}`, k).then(setSt, (x: Error) => setE(x.message))
  }
  useEffect(load, [k, filter, days]) // eslint-disable-line react-hooks/exhaustive-deps
  const check = async (p: AdminPurchase) => {
    setBusy(p.id)
    setE(null)
    setOk(null)
    try {
      const r = await call<{ purchase: AdminPurchase; said: string }>(`/admin/purchases/${p.id}/check`, k, { method: 'POST' })
      setSt((s) => (s ? { ...s, purchases: s.purchases.map((x) => (x.id === p.id ? r.purchase : x)) } : s))
      setOk(`${p.name || p.email || 'Achat'} · ${nf(p.price)} F — ${r.said}${r.purchase.credited ? ' → donné au joueur.' : ' → rien donné.'}`)
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    } finally {
      setBusy('')
    }
  }
  if (!st) return <Err e={e} />
  const t = st.totals
  const tiles: [string, string, string][] = [
    ['Commencés', nf(t.begun), 'tous les achats où le joueur a appuyé sur « Acheter »'],
    ['Payés et donnés', nf(t.paid), t.begun ? `${Math.round((t.paid / t.begun) * 100)} % des achats commencés` : ''],
    ['Commencés, pas payés', nf(t.waiting), 'page de paiement ouverte, en attente de GeniusPay (abandonnés après 25 h)'],
    ['À vérifier', nf(t.check), 'payé autre chose que le prix, ou paiement de test : rien donné'],
    ['Encaissé', `${nf(t.revenue)} F`, `aujourd’hui ${nf(t.today)} F · 7 jours ${nf(t.week)} F`],
  ]
  return (
    <div className="space-y-4">
      <p className="text-sm text-[#6b7280]">
        Chaque achat de la boutique : quand le joueur appuie sur « Acheter », l’achat est <b>commencé</b> et la page de paiement s’ouvre chez GeniusPay (ou Google Play dans l’appli Android). Il n’est <b>donné</b> qu’une fois que GeniusPay dit qu’il est payé, à la bonne somme. Le serveur redemande
        les achats en attente toutes les 10 minutes ; au bout de 25 h sans paiement, ils sont <b>abandonnés</b>. « Vérifier » redemande tout de suite à GeniusPay et affiche ce qu’il répond. {st.sandbox && <b className="text-[#b91c1c]">GeniusPay est en mode test : rien n’est vraiment payé.</b>}
        {!st.geniuspay && <b className="text-[#b91c1c]"> GeniusPay n’est pas configuré sur le serveur.</b>}
      </p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {tiles.map(([label, value, sub]) => (
          <div key={label} className="rounded-xl border border-[#e5e7eb] bg-white p-3">
            <div className="text-xs font-semibold text-[#6b7280]">{label}</div>
            <div className="text-2xl font-bold">{value}</div>
            <div className="text-xs text-[#9ca3af]">{sub}</div>
          </div>
        ))}
      </div>
      <Err e={e} />
      <Ok t={ok} />
      <Card
        title="Les achats"
        right={
          <Btn tone="light" onClick={load}>
            <RefreshCw size={14} /> Actualiser
          </Btn>
        }
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {FILTERS.map(([id, label]) => (
            <button key={id} onClick={() => setFilter(id)} className={`rounded-full px-3 py-1 text-sm font-semibold ${filter === id ? 'bg-[#111827] text-white' : 'bg-[#f3f4f6] text-[#374151]'}`}>
              {label}
              {id === 'waiting' ? ` (${nf(t.waiting)})` : id === 'paid' ? ` (${nf(t.paid)})` : id === 'check' ? ` (${nf(t.check)})` : ''}
            </button>
          ))}
          <select value={days} onChange={(x) => setDays(x.target.value)} className="rounded-lg border border-[#d1d5db] px-2 py-1 text-sm">
            <option value="">Depuis le début</option>
            <option value="1">24 heures</option>
            <option value="7">7 jours</option>
            <option value="30">30 jours</option>
          </select>
          <form
            className="flex items-center gap-2"
            onSubmit={(x) => {
              x.preventDefault()
              load()
            }}
          >
            <Field placeholder="Nom, e-mail, référence…" value={q} onChange={(x) => setQ(x.target.value)} className="!w-56 !py-1" />
            <Btn tone="light" type="submit">
              <Search size={14} />
            </Btn>
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-[#6b7280]">
                <th className="py-2">Commencé le</th>
                <th>Joueur</th>
                <th>Achat</th>
                <th>Prix</th>
                <th>Où il en est</th>
                <th>Moyen · référence</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {st.purchases.map((p) => {
                const [label, tone] = PAY_STATUS[p.status] ?? [p.status, 'bg-[#f3f4f6] text-[#4b5563]']
                const open = !p.credited && ['created', 'pending', 'processing', 'mismatch'].includes(p.status)
                return (
                  <tr key={p.id} className="border-t border-[#f3f4f6] align-top">
                    <td className="py-2 whitespace-nowrap">{when(p.at)}</td>
                    <td>
                      <div className="font-semibold">{p.name || '—'}</div>
                      <div className="text-xs text-[#6b7280]">
                        {p.email}
                        {p.sim && ` · perso ${p.sim}`}
                      </div>
                    </td>
                    <td>
                      {p.label || p.item}
                      {p.djai > 0 && <div className="text-xs text-[#6b7280]">{nf(p.djai)} Djai</div>}
                    </td>
                    <td className="font-semibold whitespace-nowrap">{nf(p.price)} F</td>
                    <td>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>{label}</span>
                      {p.credited && <div className="mt-1 text-xs text-[#6b7280]">donné le {when(p.credited)}</div>}
                      {p.sandbox && <div className="mt-1 text-xs text-[#b91c1c]">test</div>}
                    </td>
                    <td className="text-xs">
                      <div className="font-semibold">{p.via === 'play' ? 'Google Play' : 'GeniusPay'}</div>
                      <div className="font-mono text-[#6b7280]">{p.reference || '—'}</div>
                    </td>
                    <td className="text-right">
                      {(open || p.status === 'expired') && (p.reference || p.via === 'play') && (
                        <Btn tone="light" disabled={busy === p.id} onClick={() => void check(p)}>
                          {busy === p.id ? '…' : 'Vérifier'}
                        </Btn>
                      )}
                    </td>
                  </tr>
                )
              })}
              {!st.purchases.length && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[#6b7280]">
                    Aucun achat ici.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {st.purchases.length >= 300 && <p className="mt-2 text-xs text-[#6b7280]">Les 300 derniers : cherche un nom ou une référence pour les plus anciens.</p>}
      </Card>
    </div>
  )
}

/* ---------- Mises à jour ---------- */

type Update = { id: string; label: string; about: string; /** for the team only */ note?: string; open: boolean; opensAt: string | null; openedAt: string | null; live: boolean }

/** An ISO time as the date-time field wants it (local), and back. */
const toField = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/**
 * « Testeurs de l'appli »: the Google group of the Android app's testers and the Play Store's test page, which the
 * game's card « Deviens testeur » opens (update « testeurs-android », web components/TestersCard.tsx).
 */
function Testers({ k }: { k: string }) {
  const [vals, setVals] = useState<Record<string, string>>({})
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  useEffect(() => {
    call<Record<string, string>>('/admin/links', k).then(setVals, (x: Error) => setE(x.message))
  }, [k])
  const save = async (id: string, label: string) => {
    setE(null)
    setOk(null)
    try {
      const r = await call<{ url: string }>(`/admin/links/${id}`, k, { method: 'POST', body: JSON.stringify({ url: vals[id] ?? '' }) })
      setVals((v) => ({ ...v, [id]: r.url }))
      setOk(r.url ? `${label} : enregistré.` : `${label} : retiré.`)
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  const fields: { id: string; label: string; hint: string; example: string }[] = [
    { id: 'testeurs-groupe', label: 'Le groupe Google des testeurs', hint: "Le groupe ajouté comme liste de testeurs dans la Play Console (Test fermé › Testeurs). Celui qui le rejoint devient testeur.", example: 'https://groups.google.com/g/babi-life-testeurs' },
    { id: 'testeurs-play', label: 'La page « devenir testeur » du Play Store', hint: 'Le lien d’inscription du test fermé, dans la Play Console (Test fermé › Testeurs › « Comment les testeurs rejoignent le test »).', example: 'https://play.google.com/apps/testing/com.lifeinbabi.babi_life' },
  ]
  return (
    <div className="space-y-3">
      <p className="text-sm text-[#6b7280]">
        Pour sortir sur le Play Store, Google demande des testeurs pendant 14 jours. Colle ici les deux liens : quand ils sont là et que la mise à jour « Deviens testeur de l'appli Android » est ouverte, une carte les propose aux joueurs (sur un téléphone Android ou un ordinateur, pas dans l'appli ni sur iPhone) : rejoindre le groupe, puis accepter le test et installer. Un joueur peut dire « Plus tard » (elle revient trois jours après) ou « C'est fait ». Un champ vide : plus de carte.
      </p>
      <Err e={e} />
      <Ok t={ok} />
      {fields.map((f) => (
        <Card key={f.id} title={f.label}>
          <p className="mb-2 text-xs text-[#6b7280]">{f.hint}</p>
          <div className="flex flex-wrap items-center gap-2">
            <input value={vals[f.id] ?? ''} onChange={(x) => setVals((v) => ({ ...v, [f.id]: x.target.value }))} placeholder={f.example} className="min-w-0 flex-1 rounded-lg border border-[#d1d5db] p-2 text-sm outline-none focus:border-[#ea580c]" />
            <Btn onClick={() => void save(f.id, f.label)}>Enregistrer</Btn>
            {vals[f.id] && (
              <a href={vals[f.id]} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-[#ea580c]">
                <ExternalLink size={14} /> Ouvrir
              </a>
            )}
          </div>
        </Card>
      ))}
    </div>
  )
}

function Updates({ k }: { k: string }) {
  const [list, setList] = useState<Update[]>([])
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [sure, setSure] = useState<string | null>(null)
  const [dates, setDates] = useState<Record<string, string>>({})
  // « Prévenir les joueurs » on opening one now: off by default (it can open silently), its words prefilled.
  const [notice, setNotice] = useState<{ send: boolean; title: string; body: string }>({ send: false, title: '', body: '' })
  const load = () => call<{ features: Update[] }>('/admin/features', k).then((r) => setList(r.features), (x: Error) => setE(x.message))
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k])
  const set = async (u: Update, open: boolean, opensAt: string | null, said: string) => {
    setE(null)
    setOk(null)
    try {
      const notify = open && notice.send ? notice : undefined
      const r = await call<{ features: Update[]; notice?: string }>(`/admin/features/${u.id}`, k, { method: 'POST', body: JSON.stringify({ open, opensAt: opensAt ? new Date(opensAt).toISOString() : '', notify }) })
      setList(r.features)
      setOk(`${u.label} : ${said}${r.notice ? `. ${r.notice}` : ''}`)
      setSure(null)
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  const live = list.filter((u) => u.live).length
  // Everything at once (the launch, or a test): each one opened, the list read back at the end.
  const openAll = async () => {
    setE(null)
    try {
      // (Not the game's opening itself: that one has its own day and hour.)
      for (const u of list.filter((x) => !x.live && x.id !== 'ouverture')) await call(`/admin/features/${u.id}`, k, { method: 'POST', body: JSON.stringify({ open: true, opensAt: '' }) })
      await load()
      setOk('Tout est ouvert.')
      setSure(null)
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  return (
    <div className="space-y-4">
      {live < list.length && (
        <div className="flex items-center gap-2">
          {sure === '*' ? (
            <>
              <span className="text-sm text-[#374151]">Ouvrir les {list.length - live} mises à jour fermées à tous les joueurs ?</span>
              <Btn tone="light" onClick={() => setSure(null)}>
                Annuler
              </Btn>
              <Btn tone="orange" onClick={() => void openAll()}>
                Oui, tout ouvrir
              </Btn>
            </>
          ) : (
            <Btn tone="light" onClick={() => setSure('*')}>
              Tout ouvrir
            </Btn>
          )}
        </div>
      )}
      <p className="text-sm text-[#6b7280]">
        Chaque nouveauté arrive fermée : les joueurs ne la voient pas (ni bouton, ni activité, ni appli) et le serveur la refuse. Ouvre-les une par une, maintenant ou à une date, pour que le jeu ait des mises à jour au fil des semaines. À l'ouverture, chaque joueur voit une fois « Nouveau dans Babi Life » avec le texte ci-dessous. Ouvertes : {live}/{list.length}.
      </p>
      <Err e={e} />
      <Ok t={ok} />
      <ul className="space-y-3">
        {list.map((u) => {
          const date = dates[u.id] ?? toField(u.opensAt)
          return (
            <li key={u.id}>
              <Card title={u.label}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-[#374151]">{u.about}</p>
                    {u.note && <p className="mt-1 text-xs font-semibold text-[#b45309]">{u.note}</p>}
                    <p className="mt-1 text-xs text-[#9ca3af]">
                      {u.live ? `Avec les joueurs${u.openedAt ? ` depuis le ${when(u.openedAt)}` : u.opensAt ? ` depuis le ${when(u.opensAt)}` : ''}` : u.opensAt ? `Fermée : ouvre toute seule le ${when(u.opensAt)}` : 'Fermée'}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${u.live ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#f3f4f6] text-[#6b7280]'}`}>{u.live ? 'Ouverte' : 'Fermée'}</span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {u.live ? (
                    sure === u.id ? (
                      <>
                        <span className="text-sm text-[#374151]">La retirer aux joueurs ?</span>
                        <Btn tone="light" onClick={() => setSure(null)}>
                          Annuler
                        </Btn>
                        <Btn tone="orange" onClick={() => void set(u, false, null, 'fermée')}>
                          Oui, fermer
                        </Btn>
                      </>
                    ) : (
                      <Btn tone="light" onClick={() => setSure(u.id)}>
                        Fermer
                      </Btn>
                    )
                  ) : sure === u.id ? (
                    <div className="w-full space-y-2">
                      <label className="flex items-center gap-2 text-sm font-medium">
                        <input type="checkbox" checked={notice.send} onChange={(x) => setNotice({ ...notice, send: x.target.checked })} />
                        Prévenir les joueurs (une notification à tous ceux qui les ont activées)
                      </label>
                      {notice.send && (
                        <div className="grid gap-2 rounded-lg border border-[#e5e7eb] p-3">
                          <Field maxLength={65} value={notice.title} onChange={(x) => setNotice({ ...notice, title: x.target.value })} placeholder="Titre" />
                          <textarea maxLength={240} rows={2} value={notice.body} onChange={(x) => setNotice({ ...notice, body: x.target.value })} className="w-full rounded-lg border border-[#d1d5db] p-2 text-sm outline-none focus:border-[#ea580c]" />
                          <p className="text-xs text-[#9ca3af]">Compte dans les envois du jour (onglet Notifications). Un toucher ouvre le jeu, ou l'appli de la mise à jour.</p>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm text-[#374151]">L'ouvrir à tous les joueurs maintenant ?</span>
                        <Btn tone="light" onClick={() => setSure(null)}>
                          Annuler
                        </Btn>
                        <Btn tone="orange" onClick={() => void set(u, true, null, 'ouverte')}>
                          Oui, ouvrir{notice.send ? ' et prévenir' : ''}
                        </Btn>
                      </div>
                    </div>
                  ) : (
                    <>
                      <Btn tone="orange" onClick={() => (setSure(u.id), setNotice({ send: false, title: `Nouveau : ${u.label}`.slice(0, 65), body: u.about.slice(0, 240) }))}>
                        Ouvrir maintenant
                      </Btn>
                      <span className="text-sm text-[#6b7280]">ou le</span>
                      <input
                        type="datetime-local"
                        value={date}
                        onChange={(x) => setDates((d) => ({ ...d, [u.id]: x.target.value }))}
                        className="rounded-lg border border-[#d1d5db] px-2 py-1.5 text-sm outline-none focus:border-[#ea580c]"
                      />
                      <Btn tone="light" disabled={!date || new Date(date).getTime() <= Date.now()} onClick={() => void set(u, false, date, `programmée le ${when(new Date(date).toISOString())}`)}>
                        Programmer
                      </Btn>
                      {u.opensAt && (
                        <Btn tone="light" onClick={() => (setDates((d) => ({ ...d, [u.id]: '' })), void set(u, false, null, 'programmation annulée'))}>
                          Annuler la date
                        </Btn>
                      )}
                    </>
                  )}
                </div>
              </Card>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/* ---------- Casino ---------- */

type OddsRate = { id: string; label: string; rate: number; natural: number; set: boolean; own: boolean; /** the lowest it can be set to */ min?: number }
type OddsState = { games: OddsRate[]; level: number | null; history: { game: string; rate: number | null; at: string }[]; min: number; max: number }
const pc = (r: number) => `${(Math.round(r * 1000) / 10).toLocaleString('fr-FR')} %`

function Casino({ k }: { k: string }) {
  const [st, setSt] = useState<OddsState | null>(null)
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [level, setLevel] = useState(85)
  const [typed, setTyped] = useState<Record<string, string>>({})
  useEffect(() => {
    call<OddsState>('/admin/casino', k).then(
      (x) => (setSt(x), x.level !== null && setLevel(Math.round(x.level * 1000) / 10)),
      (x: Error) => setE(x.message),
    )
  }, [k])
  const set = async (game: string, rate: number | null, said: string) => {
    setE(null)
    setOk(null)
    try {
      setSt(await call<OddsState>(`/admin/casino/${encodeURIComponent(game)}`, k, { method: 'POST', body: JSON.stringify({ rate }) }))
      setOk(said)
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  if (!st) return <Err e={e} />
  const name = (id: string) => (id === '*' ? 'Tous les jeux' : (st.games.find((g) => g.id === id)?.label ?? id))
  const lo = st.min * 100
  const hi = st.max * 100
  return (
    <div className="space-y-4">
      <p className="text-sm text-[#6b7280]">
        Le taux de retour, c'est ce qu'un jeu rend en moyenne pour 100 Djai misés : le reste, la maison le garde. Il est le même pour tous les joueurs, compte dès la prochaine partie (une partie commencée garde le sien) et s'affiche dans les règles de chaque jeu : on ne le cache pas, les joueurs
        peuvent acheter leurs Djai avec de l'argent réel. De {pc(st.min)} à {pc(st.max)} ; la roulette pas sous 50 %, le 21 et Babi Trade pas sous 55 % (en dessous ils ne pourraient plus rendre le taux annoncé) : un niveau pour tous plus bas les laisse à leur minimum, et c'est celui-là qu'ils affichent.
      </p>
      <Err e={e} />
      <Ok t={ok} />
      <Card title="Le niveau pour tous les jeux">
        <p className="mb-3 text-sm text-[#6b7280]">Il s'applique à chaque jeu qui n'a pas son propre réglage. {st.level === null ? "Aucun niveau : chaque jeu rend ce qu'il rendait d'origine." : `Niveau actuel : ${pc(st.level)}.`}</p>
        <div className="flex flex-wrap items-center gap-3">
          <input type="range" min={lo} max={hi} step={0.5} value={level} onChange={(x) => setLevel(Number(x.target.value))} className="w-64 accent-[#ea580c]" />
          <span className="w-16 text-sm font-bold">{level.toLocaleString('fr-FR')} %</span>
          <Btn tone="orange" onClick={() => void set('*', level / 100, `Niveau pour tous les jeux : ${level.toLocaleString('fr-FR')} %`)}>
            Appliquer à tous
          </Btn>
          {st.level !== null && (
            <Btn tone="light" onClick={() => void set('*', null, "Niveau retiré : chaque jeu rend ce qu'il rendait d'origine (sauf ceux réglés à part)")}>
              Retirer le niveau
            </Btn>
          )}
        </div>
      </Card>
      <Card title="Jeu par jeu">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-[#6b7280]">
                <th className="py-2">Jeu</th>
                <th>D'origine</th>
                <th>Maintenant</th>
                <th>Régler ce jeu</th>
              </tr>
            </thead>
            <tbody>
              {st.games.map((g) => {
                const v = typed[g.id] ?? ''
                const n = Number(v.replace(',', '.'))
                const gl = (g.min ?? st.min) * 100
                const good = v !== '' && n >= gl && n <= hi
                return (
                  <tr key={g.id} className="border-t border-[#f3f4f6]">
                    <td className="py-2 font-medium">{g.label}</td>
                    <td className="text-[#6b7280]">{pc(g.natural)}</td>
                    <td>
                      <span className="font-bold">{pc(g.rate)}</span>
                      <span className="ml-1.5 text-xs text-[#9ca3af]">{g.own ? 'réglé à part' : g.set ? 'niveau pour tous' : "d'origine"}</span>
                    </td>
                    <td>
                      <span className="flex flex-wrap items-center gap-1.5 py-1">
                        <input
                          value={v}
                          onChange={(x) => setTyped((t) => ({ ...t, [g.id]: x.target.value }))}
                          placeholder={`${gl}–${hi}`}
                          inputMode="decimal"
                          className="w-20 rounded-lg border border-[#d1d5db] px-2 py-1 outline-none focus:border-[#ea580c]"
                        />
                        <span className="text-xs text-[#6b7280]">%</span>
                        <Btn tone="light" disabled={!good} onClick={() => (setTyped((t) => ({ ...t, [g.id]: '' })), void set(g.id, n / 100, `${g.label} : ${n.toLocaleString('fr-FR')} %`))}>
                          Appliquer
                        </Btn>
                        {g.own && (
                          <Btn tone="light" onClick={() => void set(g.id, null, `${g.label} : suit le niveau pour tous`)}>
                            Remettre
                          </Btn>
                        )}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-[#9ca3af]">
          Machines, tickets et bingo : leurs gains sont mis à l'échelle. L'Envol part plus ou moins tôt. Babi Trade paie 2 × le taux. Roulette et 21 gardent leurs gains habituels, moins une commission de la maison sur le gain net, dite au joueur à chaque résultat.
        </p>
      </Card>
      <Card title="Les derniers changements">
        {st.history.length === 0 && <p className="text-sm text-[#6b7280]">Aucun changement : chaque jeu rend ce qu'il rendait d'origine.</p>}
        <ul className="space-y-1.5">
          {st.history.map((c, i) => (
            <li key={i} className="text-sm">
              <span className="text-[#9ca3af]">{when(c.at)}</span> · {name(c.game)} : <span className="font-bold">{c.rate === null ? (c.game === '*' ? 'niveau retiré' : 'suit le niveau pour tous') : pc(c.rate)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

/* ---------- WhatsApp ---------- */

type WaCampaign = { id: number; template: string; audience: string; total: number; sent: number; failed: number; status: 'running' | 'scheduled' | 'done' | 'stopped'; at: string; errors?: string[]; sendAt?: string }
type WaState = { configured: boolean; numbers: number; beta: number; optouts: number; campaigns: WaCampaign[]; list?: { firstName: string; contact: string; beta: boolean }[] }

function WhatsApp({ k }: { k: string }) {
  const [st, setSt] = useState<WaState | null>(null)
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [template, setTemplate] = useState('')
  const [lang, setLang] = useState('fr')
  const [audience, setAudience] = useState<'liste' | 'beta'>('liste')
  const [test, setTest] = useState('')
  const [sure, setSure] = useState(false)
  const [optout, setOptout] = useState('')
  const [manual, setManual] = useState(false)
  // Later, by itself: the day and hour (the game's opening, say), else now.
  const [later, setLater] = useState('')
  const [text, setText] = useState("Bonjour {prénom} ! Babi Life ouvre bientôt : ta vie à Abidjan, dans ton téléphone. On te prévient dès que c'est prêt. (Réponds STOP pour ne plus recevoir de message.)")
  const load = () => call<WaState>(`/admin/whatsapp${manual ? '?numbers=1' : ''}`, k).then(setSt, (x: Error) => setE(x.message))
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, manual])
  // While a campaign runs, its progress every 3 s.
  const running = st?.campaigns.some((c) => c.status === 'running')
  useEffect(() => {
    if (!running) return
    const t = setInterval(load, 3000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])
  const post = async (body: object, done: (r: { text?: string; total?: number }) => string) => {
    setE(null)
    setOk(null)
    try {
      const r = await call<{ text?: string; total?: number }>('/admin/whatsapp', k, { method: 'POST', body: JSON.stringify(body) })
      setOk(done(r))
      setSure(false)
      void load()
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  const target = audience === 'beta' ? st?.beta ?? 0 : st?.numbers ?? 0
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <Card title="Envoyer à la liste d'attente">
          <Err e={e} />
          <Ok t={ok} />
          <p className="mb-4 rounded-lg bg-[#fffbeb] px-3 py-2 text-xs text-[#92400e]">
            Les inscrits ont donné leur numéro « pour être prévenus de l'ouverture », pas pour de la pub : envoie seulement des nouvelles du jeu (ouverture, invitation à tester). Ceux qui répondent STOP vont dans la liste « ne plus écrire ».
          </p>
          {!st?.configured ? (
            <div className="rounded-lg border border-dashed border-[#d1d5db] p-4 text-sm text-[#374151]">
              <p className="font-semibold">L'API WhatsApp n'est pas branchée.</p>
              <p className="mt-1 text-[#6b7280]">
                Pour envoyer à tout le monde d'un coup : un compte WhatsApp Business sur Meta, un modèle de message approuvé, puis <code>WHATSAPP_TOKEN</code> et <code>WHATSAPP_PHONE_ID</code> sur Render. En attendant, envoie à la main avec les liens ci-dessous.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Modèle approuvé (nom dans WhatsApp Manager)
                <Field className="mt-1" placeholder="ouverture_babi" value={template} onChange={(x) => (setTemplate(x.target.value.trim()), setSure(false))} />
              </label>
              <label className="text-sm font-medium">
                Langue du modèle
                <Field className="mt-1" placeholder="fr" value={lang} onChange={(x) => setLang(x.target.value.trim())} />
              </label>
              <p className="text-xs text-[#6b7280] sm:col-span-2">Le {'{{1}}'} du modèle est remplacé par le prénom de chacun.</p>
              <div className="flex gap-2 sm:col-span-2">
                <Field placeholder="Ton numéro pour un test (+225…)" value={test} onChange={(x) => setTest(x.target.value)} />
                <Btn tone="light" disabled={!template || !test} onClick={() => void post({ template, lang, test }, (r) => r.text ?? 'Envoyé.')}>
                  Tester
                </Btn>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-[#f3f4f6] pt-3 sm:col-span-2">
                <select value={audience} onChange={(x) => (setAudience(x.target.value as 'liste' | 'beta'), setSure(false))} className="rounded-lg border border-[#d1d5db] px-3 py-2 text-sm">
                  <option value="liste">Toute la liste ({nf(st.numbers)})</option>
                  <option value="beta">Ceux qui veulent tester ({nf(st.beta)})</option>
                </select>
                {sure ? (
                  <>
                    <span className="text-sm">
                      {later ? `Programmer « ${template} » pour le ${when(new Date(later).toISOString())} ?` : `Envoyer « ${template} » à ${nf(target)} numéros ?`}
                    </span>
                    <Btn tone="light" onClick={() => setSure(false)}>
                      Annuler
                    </Btn>
                    <Btn tone="orange" onClick={() => void post(later ? { template, lang, audience, at: new Date(later).toISOString() } : { template, lang, audience }, (r) => (later ? `Envoi programmé : il partira tout seul le ${when(new Date(later).toISOString())}.` : `Envoi lancé : ${nf(r.total ?? 0)} numéros.`))}>
                      <Send size={14} /> {later ? 'Oui, programmer' : 'Oui, envoyer'}
                    </Btn>
                  </>
                ) : (
                  <Btn tone="orange" disabled={!template || !target || (running && !later)} onClick={() => setSure(true)}>
                    <Send size={14} /> {later ? 'Programmer' : `Envoyer à ${nf(target)} numéros`}
                  </Btn>
                )}
                <label className="flex items-center gap-2 text-sm text-[#374151]">
                  ou le
                  <input type="datetime-local" value={later} onChange={(x) => (setLater(x.target.value), setSure(false))} className="rounded-lg border border-[#d1d5db] px-2 py-1.5 text-sm" />
                </label>
                <p className="w-full text-xs text-[#6b7280]">Programmé, il part tout seul à l'heure dite (par exemple à l'ouverture du jeu), aux numéros qui ne l'ont pas encore reçu.</p>
              </div>
            </div>
          )}
        </Card>

        {!!st?.campaigns.length && (
          <Card title="Envois">
            <ul className="space-y-4">
              {st.campaigns.map((c) => (
                <li key={c.id} className="text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">
                      {c.template} · {c.audience === 'beta' ? 'testeurs' : 'toute la liste'}
                    </span>
                    <span className="text-xs text-[#9ca3af]">{when(c.at)}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#f3f4f6]">
                    <i className="block h-full bg-[#16a34a]" style={{ width: `${((c.sent + c.failed) / Math.max(1, c.total)) * 100}%` }} />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-[#6b7280]">
                    <span>
                      {nf(c.sent)} envoyés · {nf(c.failed)} échecs · {nf(c.total)} en tout · {c.status === 'running' ? 'en cours…' : c.status === 'scheduled' ? `programmé le ${c.sendAt ? when(c.sendAt) : ''}` : c.status === 'stopped' ? 'arrêté' : 'terminé'}
                    </span>
                    {(c.status === 'running' || c.status === 'scheduled') && (
                      <button className="font-semibold text-[#dc2626]" onClick={() => void call(`/admin/whatsapp/${c.id}/stop`, k, { method: 'POST', body: '{}' }).then(load)}>
                        Arrêter
                      </button>
                    )}
                  </div>
                  {c.errors?.map((x) => (
                    <p key={x} className="mt-1 text-xs text-[#b91c1c]">
                      {x}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card title="Envoyer à la main" right={<Btn tone="light" onClick={() => setManual(!manual)}>{manual ? 'Masquer' : 'Afficher les numéros'}</Btn>}>
          <p className="text-sm text-[#6b7280]">Sans l'API : chaque lien ouvre WhatsApp avec ton message déjà écrit pour la personne ; tu n'as qu'à appuyer sur Envoyer. {'{prénom}'} est remplacé.</p>
          {manual && (
            <>
              <textarea value={text} onChange={(x) => setText(x.target.value)} rows={3} className="mt-3 w-full rounded-lg border border-[#d1d5db] p-3 text-sm" />
              <ul className="mt-3 max-h-[420px] divide-y divide-[#f3f4f6] overflow-y-auto">
                {st?.list?.map((p) => (
                  <li key={p.contact} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span>
                      {p.firstName} <span className="text-[#9ca3af]">{p.contact}</span> {p.beta && <span className="ml-1 rounded bg-[#ecfeff] px-1.5 text-[10px] font-semibold text-[#0e7490]">testeur</span>}
                    </span>
                    <a className="inline-flex items-center gap-1 font-semibold text-[#16a34a]" target="_blank" rel="noreferrer" href={`https://wa.me/${p.contact.replace(/\D/g, '')}?text=${encodeURIComponent(text.replaceAll('{prénom}', p.firstName))}`}>
                      Ouvrir <ExternalLink size={13} />
                    </a>
                  </li>
                ))}
              </ul>
              {st?.list?.length === 0 && <p className="mt-3 text-sm text-[#6b7280]">Aucun numéro WhatsApp sur la liste.</p>}
            </>
          )}
        </Card>
      </div>

      <div className="space-y-6">
        <Card title="Numéros">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="text-2xl font-bold">{nf(st?.numbers ?? 0)}</div>
              <div className="text-xs text-[#6b7280]">WhatsApp</div>
            </div>
            <div>
              <div className="text-2xl font-bold">{nf(st?.beta ?? 0)}</div>
              <div className="text-xs text-[#6b7280]">testeurs</div>
            </div>
            <div>
              <div className="text-2xl font-bold">{nf(st?.optouts ?? 0)}</div>
              <div className="text-xs text-[#6b7280]">STOP</div>
            </div>
          </div>
        </Card>
        <Card title="Ne plus écrire à…">
          <p className="mb-3 text-sm text-[#6b7280]">Quelqu'un a répondu STOP ? Ajoute son numéro : il ne recevra plus rien.</p>
          <div className="flex gap-2">
            <Field placeholder="+225…" value={optout} onChange={(x) => setOptout(x.target.value)} />
            <Btn
              tone="light"
              disabled={!optout}
              onClick={() =>
                void call('/admin/whatsapp/optout', k, { method: 'POST', body: JSON.stringify({ contact: optout }) }).then(
                  () => (setOptout(''), setOk('Numéro retiré de la liste.'), void load()),
                  (x: Error) => setE(x.message),
                )
              }
            >
              Retirer
            </Btn>
          </div>
        </Card>
      </div>
    </div>
  )
}

/* ---------- E-mails ---------- */

type MailTemplate = { id: string; label: string; use: string; subject: string; preheader: string; tagline: string; title: string; text: string; button?: string; link?: string; note?: string; system?: boolean; image?: string; imageAlt?: string; video?: string; poster?: string }
type MailCampaign = { id: number; template: string; subject: string; audience: string; /** The audience in words (a players' filter's too). */ label?: string; total: number; sent: number; failed: number; status: 'running' | 'done' | 'stopped'; at: string; errors?: string[] }
type MailState = { configured: boolean; counts: Record<string, number>; audiences: Record<string, string>; optouts: number; templates: MailTemplate[]; campaigns: MailCampaign[] }
type Words = Pick<MailTemplate, 'subject' | 'preheader' | 'title' | 'text' | 'button' | 'link' | 'note' | 'image' | 'imageAlt' | 'video' | 'poster'>
const AUDIENCES = ['liste', 'beta', 'joueurs', 'testeurs', 'tous']

function Emails({ k }: { k: string }) {
  // A players' group sent from the Joueurs tab (« Envoyer un e-mail à ce groupe »): its filter, counted.
  const preset = new URLSearchParams(useLocation().search).get('audience') ?? ''
  const [group, setGroup] = useState<{ count: number; label: string } | null>(null)
  useEffect(() => {
    if (!preset.startsWith('filtre:')) return
    call<{ count: number; label: string }>(`/admin/email/count?audience=${encodeURIComponent(preset)}`, k).then(setGroup, () => setGroup(null))
  }, [k, preset])
  const [st, setSt] = useState<MailState | null>(null)
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [pick, setPick] = useState('sortie')
  // The words of each model, as changed here (kept when going from one to another).
  const [edits, setEdits] = useState<Record<string, Words>>({})
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null)
  const [audience, setAudience] = useState(preset.startsWith('filtre:') ? preset : 'liste')
  const [test, setTest] = useState('')
  const [sure, setSure] = useState(false)
  const [optout, setOptout] = useState('')
  const load = () => call<MailState>(`/admin/email?template=${pick}`, k).then(setSt, (x: Error) => setE(x.message))
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, pick])
  const running = st?.campaigns.some((c) => c.status === 'running')
  useEffect(() => {
    if (!running) return
    const t = setInterval(load, 3000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])
  const tpl = st?.templates.find((t) => t.id === pick)
  const words: Words | null = tpl ? (edits[pick] ?? { subject: tpl.subject, preheader: tpl.preheader, title: tpl.title, text: tpl.text, button: tpl.button ?? '', link: tpl.link ?? '', note: tpl.note ?? '' }) : null
  const set = (f: keyof Words, v: string) => words && (setEdits({ ...edits, [pick]: { ...words, [f]: v } }), setSure(false))
  const setMany = (w: Partial<Words>) => words && (setEdits({ ...edits, [pick]: { ...words, ...w } }), setSure(false))
  // The e-mail as it will arrive, a moment after the words stop changing.
  useEffect(() => {
    if (!tpl || !words) return
    const t = setTimeout(() => {
      call<{ subject: string; html: string }>('/admin/email/preview', k, { method: 'POST', body: JSON.stringify({ template: pick, words }) }).then(
        (p) => (setPreview(p), setE(null)),
        (x: Error) => setE(x.message),
      )
    }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick, JSON.stringify(words), st?.templates.length])
  const post = async (body: object, done: (r: { text?: string; total?: number }) => string) => {
    setE(null)
    setOk(null)
    try {
      const r = await call<{ text?: string; total?: number }>('/admin/email', k, { method: 'POST', body: JSON.stringify(body) })
      setOk(done(r))
      setSure(false)
      void load()
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  const target = audience.startsWith('filtre:') ? (group?.count ?? 0) : (st?.counts[audience] ?? 0)
  return (
    <div className="space-y-6">
      <Card title="Les modèles">
        <p className="mb-3 text-sm text-[#6b7280]">Tous les e-mails du jeu, dans son style. Choisis-en un, change ses mots si besoin : l'aperçu montre l'e-mail tel qu'il arrivera. {'{prénom}'} est remplacé par le prénom de chacun.</p>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {st?.templates.map((t) => (
            <button key={t.id} onClick={() => (setPick(t.id), setSure(false))} className={`rounded-lg border p-3 text-left ${pick === t.id ? 'border-[#ea580c] bg-[#fff7ed]' : 'border-[#e5e7eb] hover:bg-[#f9fafb]'}`}>
              <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                {t.label}
                {t.system && <span className="rounded bg-[#f3f4f6] px-1.5 text-[10px] font-semibold text-[#6b7280]">envoyé par le jeu</span>}
              </div>
              <div className="mt-1 text-xs text-[#6b7280]">{t.use}</div>
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_minmax(360px,560px)]">
        <div className="space-y-6">
          {tpl && words && (
            <Card title={tpl.system ? `${tpl.label} (envoyé par le jeu)` : `Écrire : ${tpl.label}`} right={!tpl.system && edits[pick] ? <Btn tone="light" onClick={() => setEdits({ ...edits, [pick]: undefined as unknown as Words })}>Remettre le texte du modèle</Btn> : undefined}>
              <Err e={e} />
              <Ok t={ok} />
              {tpl.system ? (
                <p className="text-sm text-[#6b7280]">Celui-là part tout seul quand quelqu'un demande un nouveau mot de passe : il ne s'envoie pas d'ici. L'aperçu le montre tel qu'il arrive.</p>
              ) : (
                <div className="grid gap-3">
                  <label className="text-sm font-medium">
                    Objet
                    <Field className="mt-1" maxLength={150} value={words.subject} onChange={(x) => set('subject', x.target.value)} />
                  </label>
                  <label className="text-sm font-medium">
                    La ligne à côté de l'objet (aperçu dans la boîte mail)
                    <Field className="mt-1" maxLength={200} value={words.preheader} onChange={(x) => set('preheader', x.target.value)} />
                  </label>
                  <label className="text-sm font-medium">
                    Titre
                    <Field className="mt-1" maxLength={80} value={words.title} onChange={(x) => set('title', x.target.value)} />
                  </label>
                  <label className="text-sm font-medium">
                    Texte (une ligne vide entre deux paragraphes)
                    <textarea maxLength={5000} rows={8} value={words.text} onChange={(x) => set('text', x.target.value)} className="mt-1 w-full rounded-lg border border-[#d1d5db] p-3 text-sm outline-none focus:border-[#ea580c]" />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-sm font-medium">
                      Bouton (vide : pas de bouton)
                      <Field className="mt-1" maxLength={40} value={words.button ?? ''} onChange={(x) => set('button', x.target.value)} />
                    </label>
                    <label className="text-sm font-medium">
                      Lien du bouton (/jeu, ou https://…)
                      <Field className="mt-1" maxLength={300} value={words.link ?? ''} onChange={(x) => set('link', x.target.value)} />
                    </label>
                  </div>
                  <label className="text-sm font-medium">
                    Encadré (l'ardoise, facultatif)
                    <Field className="mt-1" maxLength={400} value={words.note ?? ''} onChange={(x) => set('note', x.target.value)} />
                  </label>
                  <MailMedia k={k} words={words} set={setMany} />
                </div>
              )}
            </Card>
          )}

          {tpl && !tpl.system && (
            <Card title="Envoyer">
              {!st?.configured ? (
                <div className="rounded-lg border border-dashed border-[#d1d5db] p-4 text-sm text-[#374151]">
                  <p className="font-semibold">L'e-mail n'est pas branché sur l'API.</p>
                  <p className="mt-1 text-[#6b7280]">
                    Sur Render (service API) : <code>BREVO_API_KEY</code> et <code>MAIL_FROM</code>, puis redéployer.
                  </p>
                </div>
              ) : (
                <div className="grid gap-3">
                  <div className="flex gap-2">
                    <Field type="email" placeholder="Ton adresse pour un test" value={test} onChange={(x) => setTest(x.target.value)} />
                    <Btn tone="light" disabled={!test.includes('@')} onClick={() => void post({ template: pick, words, test }, (r) => r.text ?? 'Envoyé.')}>
                      Tester
                    </Btn>
                  </div>
                  <p className="rounded-lg bg-[#fffbeb] px-3 py-2 text-xs text-[#92400e]">
                    Seulement des nouvelles du jeu (sortie, nouveautés, événements), jamais de pub : les gens se sont inscrits pour être prévenus. Chaque e-mail a son lien « Ne plus recevoir ces e-mails ». Le plan gratuit de Brevo envoie 300 e-mails par jour : au-delà, les suivants échouent. Relance le même modèle le lendemain : il repart où il s'était arrêté (personne ne le reçoit deux fois). Les nombres ci-dessous comptent ceux qui ne l'ont pas encore reçu.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 border-t border-[#f3f4f6] pt-3">
                    <select value={audience} onChange={(x) => (setAudience(x.target.value), setSure(false))} className="rounded-lg border border-[#d1d5db] px-3 py-2 text-sm">
                      {preset.startsWith('filtre:') && (
                        <option value={preset}>
                          {group ? `${group.label} (${nf(group.count)})` : 'le groupe filtré…'}
                        </option>
                      )}
                      {AUDIENCES.map((a) => (
                        <option key={a} value={a}>
                          {st.audiences[a]} ({nf(st.counts[a] ?? 0)})
                        </option>
                      ))}
                    </select>
                    {sure ? (
                      <>
                        <span className="text-sm">
                          Envoyer « {words?.subject} » à {nf(target)} adresses ?
                        </span>
                        <Btn tone="light" onClick={() => setSure(false)}>
                          Annuler
                        </Btn>
                        <Btn tone="orange" onClick={() => void post({ template: pick, words, audience }, (r) => `Envoi lancé : ${nf(r.total ?? 0)} adresses.`)}>
                          <Send size={14} /> Oui, envoyer
                        </Btn>
                      </>
                    ) : (
                      <Btn tone="orange" disabled={!target || running} onClick={() => setSure(true)}>
                        <Send size={14} /> Envoyer à {nf(target)} adresses
                      </Btn>
                    )}
                  </div>
                </div>
              )}
            </Card>
          )}

          {!!st?.campaigns.length && (
            <Card title="Envois">
              <ul className="space-y-4">
                {st.campaigns.map((c) => (
                  <li key={c.id} className="text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">
                        {c.subject} · {c.label || st.audiences[c.audience] || c.audience}
                      </span>
                      <span className="text-xs text-[#9ca3af]">{when(c.at)}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#f3f4f6]">
                      <i className="block h-full bg-[#16a34a]" style={{ width: `${((c.sent + c.failed) / Math.max(1, c.total)) * 100}%` }} />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-[#6b7280]">
                      <span>
                        {nf(c.sent)} envoyés · {nf(c.failed)} échecs · {nf(c.total)} en tout · {c.status === 'running' ? 'en cours…' : c.status === 'stopped' ? 'arrêté' : 'terminé'}
                      </span>
                      {c.status === 'running' && (
                        <button className="font-semibold text-[#dc2626]" onClick={() => void call(`/admin/email/${c.id}/stop`, k, { method: 'POST', body: '{}' }).then(load)}>
                          Arrêter
                        </button>
                      )}
                    </div>
                    {c.errors?.map((x) => (
                      <p key={x} className="mt-1 text-xs text-[#b91c1c]">
                        {x}
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <MailCheck k={k} />

          <Card title="Ne plus écrire à…">
            <p className="mb-3 text-sm text-[#6b7280]">
              Quelqu'un demande à ne plus recevoir d'e-mails autrement que par le lien ? Ajoute son adresse. ({nf(st?.optouts ?? 0)} désinscrits)
            </p>
            <div className="flex gap-2">
              <Field type="email" placeholder="adresse@exemple.com" value={optout} onChange={(x) => setOptout(x.target.value)} />
              <Btn
                tone="light"
                disabled={!optout.includes('@')}
                onClick={() =>
                  void call('/admin/email/optout', k, { method: 'POST', body: JSON.stringify({ email: optout }) }).then(
                    () => (setOptout(''), setOk('Adresse retirée : elle ne recevra plus rien.'), void load()),
                    (x: Error) => setE(x.message),
                  )
                }
              >
                Retirer
              </Btn>
            </div>
          </Card>
        </div>

        <Card title="Aperçu" className="xl:sticky xl:top-6 xl:self-start">
          {preview ? (
            <>
              <div className="mb-2 text-sm">
                <span className="text-[#6b7280]">Objet : </span>
                <span className="font-semibold">{preview.subject}</span>
              </div>
              <iframe title="Aperçu de l'e-mail" srcDoc={preview.html} sandbox="" className="h-[760px] w-full rounded-lg border border-[#e5e7eb] bg-white" />
            </>
          ) : (
            <p className="text-sm text-[#6b7280]">Chargement…</p>
          )}
        </Card>
      </div>
    </div>
  )
}

/* ---------- Médias des campagnes ---------- */

type Uploaded = { id: string; kind: 'image' | 'video'; url: string; page?: string }

/** A picture or a video straight into the bucket (backend admin/media.go), its progress told. */
async function uploadMedia(k: string, file: Blob, type: string, title: string, progress?: (p: number) => void): Promise<Uploaded> {
  const up = await call<Uploaded & { put: string }>('/admin/media', k, { method: 'POST', body: JSON.stringify({ type, size: file.size, title }) })
  await new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest()
    x.open('PUT', up.put)
    x.setRequestHeader('Content-Type', type)
    x.upload.onprogress = (ev) => ev.lengthComputable && progress?.(ev.loaded / ev.total)
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error("L'envoi du fichier a échoué : réessaie.")))
    x.onerror = () => reject(new Error("L'envoi du fichier a échoué : vérifie ta connexion (ou les règles CORS du bucket)."))
    x.send(file)
  })
  return up
}

/**
 * A video's poster for an e-mail: a frame of the video (or the picture
 * given), as wide as the e-mail, with a play button drawn on it (mail apps
 * can't lay one over a picture), as a JPEG.
 */
async function posterOf(file: File): Promise<Blob> {
  const src = URL.createObjectURL(file)
  try {
    const el: HTMLVideoElement | HTMLImageElement = await new Promise((resolve, reject) => {
      if (file.type.startsWith('video/')) {
        const v = document.createElement('video')
        v.muted = true
        v.playsInline = true
        v.preload = 'auto'
        v.onloadedmetadata = () => (v.currentTime = Math.min(1, (v.duration || 2) / 3))
        v.onseeked = () => resolve(v)
        v.onerror = () => reject(new Error('Vidéo illisible : envoie un MP4.'))
        v.src = src
      } else {
        const i = new Image()
        i.onload = () => resolve(i)
        i.onerror = () => reject(new Error('Image illisible.'))
        i.src = src
      }
    })
    const w0 = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth
    const h0 = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight
    const w = Math.min(1032, w0 || 1032)
    const h = Math.round((w * (h0 || 581)) / (w0 || 1032))
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')!
    g.drawImage(el, 0, 0, w, h)
    // The play button: a dark disc, a light triangle.
    const r = Math.max(28, Math.min(w, h) * 0.13)
    g.fillStyle = 'rgba(43, 29, 20, 0.78)'
    g.beginPath()
    g.arc(w / 2, h / 2, r, 0, Math.PI * 2)
    g.fill()
    g.lineWidth = Math.max(3, r * 0.08)
    g.strokeStyle = '#fbf5e6'
    g.stroke()
    g.fillStyle = '#fbf5e6'
    g.beginPath()
    g.moveTo(w / 2 - r * 0.32, h / 2 - r * 0.45)
    g.lineTo(w / 2 + r * 0.5, h / 2)
    g.lineTo(w / 2 - r * 0.32, h / 2 + r * 0.45)
    g.closePath()
    g.fill()
    return await new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("L'image n'a pas pu être faite."))), 'image/jpeg', 0.85))
  } finally {
    URL.revokeObjectURL(src)
  }
}

const IMAGE_TYPES = 'image/jpeg,image/png,image/webp'

/** Choosing a picture: sent at once, its address given back. */
function ImagePick({ k, url, onChange, label = 'Ajouter une image' }: { k: string; url: string; onChange: (url: string) => void; label?: string }) {
  const [p, setP] = useState<number | null>(null)
  const [e, setE] = useState<string | null>(null)
  const pick = async (f: File | undefined) => {
    if (!f) return
    setE(null)
    try {
      setP(0)
      const up = await uploadMedia(k, f, f.type, f.name, setP)
      onChange(up.url)
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    } finally {
      setP(null)
    }
  }
  return (
    <div>
      {url ? (
        <div className="flex items-start gap-3">
          <img src={url} alt="" className="h-20 w-32 rounded-lg border border-[#e5e7eb] object-cover" />
          <Btn tone="light" onClick={() => onChange('')}>
            <Trash2 size={14} /> Retirer
          </Btn>
        </div>
      ) : (
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-[#d1d5db] px-3.5 py-2 text-sm font-semibold hover:bg-[#f9fafb]">
          <ImagePlus size={15} /> {p !== null ? `Envoi… ${Math.round(p * 100)} %` : label}
          <input type="file" accept={IMAGE_TYPES} className="hidden" disabled={p !== null} onChange={(x) => void pick(x.target.files?.[0])} />
        </label>
      )}
      <p className="mt-1 text-xs text-[#9ca3af]">JPG, PNG ou WebP, 5 Mo au plus.</p>
      {e && <p className="mt-1 text-xs text-[#b91c1c]">{e}</p>}
    </div>
  )
}

/* ---------- Notifications ---------- */

type PushCampaign = { id: number; title: string; body: string; image?: string; url: string; audience: string; detail?: string; source: string; test: boolean; total: number; sent: number; failed: number; devices: number; status: 'running' | 'done' | 'stopped'; at: string }
type PushStatus = {
  web?: boolean
  app?: boolean
  subs?: { web: number; app: number; users: number }
  audiences: Record<string, string>
  counts: Record<string, number>
  communes: { id: string; name: string; players: number }[]
  campaigns: PushCampaign[]
  today: number
  tests: number
  limit: number
  testsLimit: number
}
const PUSH_AUDIENCES = ['tous', 'actifs', 'commune', 'adultes', 'testeurs']
// Pages of the game a tap can open (backend admin/notify.go: a page of the site only).
const PUSH_LINKS: [string, string][] = [
  ['/jeu', 'Le jeu'],
  ['/jeu?app=gbairai', 'Gbairai'],
  ['/jeu?app=bet225', 'Bet225'],
  ['/jeu?app=boutique', 'La boutique'],
  ['/jeu?app=tikitoko', 'Tikitoko'],
  ['/jeu?app=babigram', 'Babigram'],
  ['/jeu?app=guide', 'Le guide'],
  ['/jeu?app=inviter', 'Inviter des amis'],
]
const TEST_WHO = 'babi.adminPushTest'

/** A notification as it shows on an Android phone (roughly: each phone draws its own). */
function PushPreview({ title, body, image }: { title: string; body: string; image: string }) {
  return (
    <div className="rounded-2xl bg-[#1f2937] p-3">
      <div className="rounded-xl bg-white p-3 shadow">
        <div className="flex items-center gap-2 text-[11px] text-[#6b7280]">
          <img src="/pin-favicon-48.png" alt="" className="h-4 w-4" /> Babi Life · maintenant
        </div>
        <p className="mt-1 text-sm font-semibold break-words">{title || 'Le titre'}</p>
        <p className="text-sm break-words text-[#374151]">{body || 'Le texte de la notification.'}</p>
        {image && <img src={image} alt="" className="mt-2 max-h-48 w-full rounded-lg object-cover" />}
      </div>
      <p className="mt-2 text-center text-[11px] text-[#9ca3af]">L'image s'affiche en grand sur Android (appli et Chrome) et sur ordinateur ; sur iPhone, le titre et le texte seulement.</p>
    </div>
  )
}

function Notifs({ k }: { k: string }) {
  const [st, setSt] = useState<PushStatus | null>(null)
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [image, setImage] = useState('')
  const [url, setUrl] = useState('/jeu')
  const [audience, setAudience] = useState('tous')
  const [days, setDays] = useState(7)
  const [commune, setCommune] = useState('')
  const [who, setWho] = useState(() => {
    try {
      return localStorage.getItem(TEST_WHO) ?? ''
    } catch {
      return ''
    }
  })
  const [sure, setSure] = useState(false)
  const load = () => call<PushStatus>(`/admin/notify?days=${days}&commune=${encodeURIComponent(commune)}`, k).then(setSt, (x: Error) => setE(x.message))
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, days, commune])
  const running = st?.campaigns.some((c) => c.status === 'running' && !c.test)
  useEffect(() => {
    if (!running) return
    const t = setInterval(load, 3000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])
  const words = { title, body, image, url }
  const post = async (extra: object, done: (r: { text?: string; total?: number }) => string) => {
    setE(null)
    setOk(null)
    try {
      const r = await call<{ text?: string; total?: number }>('/admin/notify', k, { method: 'POST', body: JSON.stringify({ ...words, ...extra }) })
      setOk(done(r))
      setSure(false)
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
    // A failed test is in the list too.
    void load()
  }
  const test = () => {
    try {
      localStorage.setItem(TEST_WHO, who)
    } catch {
      /* not kept */
    }
    void post({ test: who }, (r) => r.text ?? 'Envoyé.')
  }
  const target = st?.counts[audience] ?? 0
  const ready = !!(st?.web || st?.app)
  const left = st ? Math.max(0, st.limit - st.today) : 0
  const filled = title.trim() !== '' && body.trim() !== ''
  const where = (c: PushCampaign) => (c.test ? `test à ${c.detail}` : `${st?.audiences[c.audience] ?? c.audience}${c.audience === 'actifs' ? ` (${c.detail} j)` : c.audience === 'commune' ? ` (${st?.communes.find((x) => x.id === c.detail)?.name ?? c.detail})` : ''}`)
  return (
    <div className="space-y-6">
      <Card title="Qui peut recevoir">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ['Navigateurs', st?.subs?.web, Globe, st?.web ? 'Web Push branché' : 'Web Push non branché : VAPID_PUBLIC_KEY et VAPID_PRIVATE_KEY'],
            ['Appli Android', st?.subs?.app, Smartphone, st?.app ? 'Firebase branché' : 'Firebase non branché : FCM_SERVICE_ACCOUNT'],
            ['Joueurs joignables', st?.subs?.users, Users, 'au moins un téléphone ou navigateur abonné'],
          ].map(([label, n, Icon, note]) => {
            const I = Icon as typeof Globe
            return (
              <div key={label as string} className="rounded-lg border border-[#e5e7eb] p-3">
                <div className="flex items-center gap-2 text-sm text-[#6b7280]">
                  <I size={15} /> {label as string}
                </div>
                <div className="mt-1 text-2xl font-bold">{n === undefined ? '…' : nf(n as number)}</div>
                <div className="mt-0.5 text-xs text-[#9ca3af]">{note as string}</div>
              </div>
            )
          })}
        </div>
        <p className="mt-3 rounded-lg bg-[#fffbeb] px-3 py-2 text-xs text-[#92400e]">
          Un joueur reçoit les notifications seulement s'il a touché « Activer » dans le jeu, sur ce téléphone ou ce navigateur. Brave les bloque tant que « Utiliser les services Google pour la messagerie push » est coupé (Paramètres → Confidentialité et sécurité, ou brave://settings/privacy) ; sur iPhone, il faut ouvrir le jeu depuis l'écran d'accueil. Le jeu explique tout ça au joueur quand ça bloque.
        </p>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_minmax(320px,420px)]">
        <div className="space-y-6">
          <Card title="Écrire">
            <Err e={e} />
            <Ok t={ok} />
            <div className="grid gap-3">
              <label className="text-sm font-medium">
                Titre <span className="text-xs text-[#9ca3af]">({title.length}/65)</span>
                <Field className="mt-1" maxLength={65} value={title} onChange={(x) => (setTitle(x.target.value), setSure(false))} placeholder="Ce soir à Babi…" />
              </label>
              <label className="text-sm font-medium">
                Texte <span className="text-xs text-[#9ca3af]">({body.length}/240)</span>
                <textarea maxLength={240} rows={3} value={body} onChange={(x) => (setBody(x.target.value), setSure(false))} className="mt-1 w-full rounded-lg border border-[#d1d5db] p-3 text-sm outline-none focus:border-[#ea580c]" />
              </label>
              <div className="text-sm font-medium">
                Image (facultative)
                <div className="mt-1">
                  <ImagePick k={k} url={image} onChange={(u) => (setImage(u), setSure(false))} />
                </div>
              </div>
              <label className="text-sm font-medium">
                Ce qui s'ouvre quand on touche la notification
                <div className="mt-1 flex flex-wrap gap-2">
                  <select value={PUSH_LINKS.some(([v]) => v === url) ? url : ''} onChange={(x) => x.target.value && setUrl(x.target.value)} className="rounded-lg border border-[#d1d5db] px-3 py-2 text-sm">
                    {PUSH_LINKS.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                    <option value="">Autre page…</option>
                  </select>
                  <Field className="min-w-0 flex-1" maxLength={300} value={url} onChange={(x) => setUrl(x.target.value)} placeholder="/jeu?app=…" />
                </div>
              </label>
            </div>
          </Card>

          <Card title="Envoyer">
            {!st ? (
              <p className="text-sm text-[#6b7280]">Chargement…</p>
            ) : !ready ? (
              <div className="rounded-lg border border-dashed border-[#d1d5db] p-4 text-sm text-[#374151]">
                <p className="font-semibold">Les notifications ne sont pas branchées sur l'API.</p>
                <p className="mt-1 text-[#6b7280]">
                  Sur Render (service API) : <code>VAPID_PUBLIC_KEY</code>, <code>VAPID_PRIVATE_KEY</code> (le site) et <code>FCM_SERVICE_ACCOUNT</code> (l'appli Android), puis redéployer.
                </p>
              </div>
            ) : (
              <div className="grid gap-3">
                <div className="flex flex-wrap gap-2">
                  <Field className="min-w-0 flex-1" placeholder="Ton compte : e-mail, pseudo ou identifiant" value={who} onChange={(x) => setWho(x.target.value)} />
                  <Btn tone="light" disabled={!who.trim() || !filled || st.tests >= st.testsLimit} onClick={test}>
                    <BellRing size={14} /> M'envoyer un test
                  </Btn>
                </div>
                <p className="text-xs text-[#9ca3af]">
                  Le test part sur tous les téléphones et navigateurs où ce compte a activé les notifications ({st.tests}/{st.testsLimit} tests en 24 h).
                </p>
                <div className="flex flex-wrap items-center gap-2 border-t border-[#f3f4f6] pt-3">
                  <select value={audience} onChange={(x) => (setAudience(x.target.value), setSure(false))} className="rounded-lg border border-[#d1d5db] px-3 py-2 text-sm">
                    {PUSH_AUDIENCES.map((a) => (
                      <option key={a} value={a}>
                        {st.audiences[a]} ({nf(st.counts[a] ?? 0)})
                      </option>
                    ))}
                  </select>
                  {audience === 'actifs' && (
                    <label className="flex items-center gap-1.5 text-sm">
                      depuis
                      <Field type="number" min={1} max={90} value={days} onChange={(x) => setDays(Math.max(1, Math.min(90, Number(x.target.value) || 1)))} className="!w-20" />
                      jours
                    </label>
                  )}
                  {audience === 'commune' && (
                    <select value={commune} onChange={(x) => (setCommune(x.target.value), setSure(false))} className="rounded-lg border border-[#d1d5db] px-3 py-2 text-sm">
                      <option value="">Choisir la commune…</option>
                      {st.communes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({nf(c.players)})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {sure ? (
                    <>
                      <span className="text-sm">
                        Envoyer « {title} » à {nf(target)} joueurs ?
                      </span>
                      <Btn tone="light" onClick={() => setSure(false)}>
                        Annuler
                      </Btn>
                      <Btn tone="orange" onClick={() => void post({ audience, days, commune }, (r) => `Envoi lancé : ${nf(r.total ?? 0)} joueurs.`)}>
                        <Send size={14} /> Oui, envoyer
                      </Btn>
                    </>
                  ) : (
                    <Btn tone="orange" disabled={!target || !filled || running || !left || (audience === 'commune' && !commune)} onClick={() => setSure(true)}>
                      <Send size={14} /> Envoyer à {nf(target)} joueurs
                    </Btn>
                  )}
                  <span className="text-xs text-[#6b7280]">
                    {st.today}/{st.limit} envois en 24 h{left ? '' : ' : réessaie demain'}
                  </span>
                </div>
                <p className="rounded-lg bg-[#fffbeb] px-3 py-2 text-xs text-[#92400e]">
                  {st.limit} notifications par jour au plus (les « Prévenir les joueurs » des mises à jour comptent aussi) : trop, et les joueurs les coupent. Chacun la reçoit une fois, sur tous ses appareils.
                </p>
              </div>
            )}
          </Card>

          {!!st?.campaigns.length && (
            <Card title="Envois">
              <ul className="space-y-4">
                {st.campaigns.map((c) => (
                  <li key={c.id} className="text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">
                        {c.title} · {where(c)}
                        {c.source.startsWith('maj:') && <span className="ml-1.5 rounded bg-[#f3f4f6] px-1.5 text-[10px] font-semibold text-[#6b7280]">mise à jour</span>}
                        {c.image && <span className="ml-1.5 rounded bg-[#f3f4f6] px-1.5 text-[10px] font-semibold text-[#6b7280]">image</span>}
                      </span>
                      <span className="text-xs text-[#9ca3af]">{when(c.at)}</span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#6b7280]">{c.body}</p>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#f3f4f6]">
                      <i className="block h-full bg-[#16a34a]" style={{ width: `${((c.sent + c.failed) / Math.max(1, c.total)) * 100}%` }} />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-[#6b7280]">
                      <span>
                        {nf(c.sent)} joueurs atteints ({nf(c.devices)} appareils) · {nf(c.failed)} sans appareil valide · {nf(c.total)} en tout · {c.status === 'running' ? 'en cours…' : c.status === 'stopped' ? 'arrêté' : 'terminé'}
                      </span>
                      {c.status === 'running' && (
                        <button className="font-semibold text-[#dc2626]" onClick={() => void call(`/admin/notify/${c.id}/stop`, k, { method: 'POST', body: '{}' }).then(load)}>
                          Arrêter
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <Card title="Aperçu" className="xl:sticky xl:top-6 xl:self-start">
          <PushPreview title={title} body={body} image={image} />
        </Card>
      </div>
    </div>
  )
}

/** An e-mail's picture and video: sent to the bucket, shown in the preview. */
type BrevoEvent = { email: string; date: string; subject?: string; event: string; reason?: string; tag?: string; from?: string }
type BrevoCheck = {
  from: string
  account?: { email?: string; plan?: { type: string; credits?: number; creditsType?: string }[]; relay?: { enabled?: boolean } }
  senders?: { senders?: { email: string; name?: string; active?: boolean }[] }
  domains?: { domains?: { domain_name: string; authenticated?: boolean; verified?: boolean }[] }
  events?: { events?: BrevoEvent[] }
  errors: Record<string, string>
}
/** Brevo's names for what happened to an e-mail, in words, and whether it's bad news. */
const BREVO_EVENT: Record<string, [string, boolean]> = {
  requests: ['Pris par Brevo', false],
  delivered: ['Arrivé dans la boîte', false],
  opened: ['Ouvert', false],
  clicks: ['Lien cliqué', false],
  proxyOpen: ['Ouvert (protection de la boîte mail)', false],
  uniqueOpened: ['Ouvert', false],
  deferred: ['Retardé (la boîte mail le refuse pour l’instant)', true],
  softBounces: ['Refusé pour l’instant (boîte pleine, serveur absent…)', true],
  hardBounces: ['Refusé : adresse inexistante', true],
  invalid: ['Adresse invalide', true],
  blocked: ['Bloqué par Brevo (adresse sur liste noire ou désinscrite)', true],
  spam: ['Marqué comme spam', true],
  unsubscribed: ['Désinscrit', true],
  error: ['Erreur chez Brevo', true],
  loadedByProxy: ['Image chargée par la boîte mail', false],
}

/**
 * What became of the e-mails, from Brevo itself: « Envoyé » above only means Brevo took them. Here: the
 * account (may it send?), the sender and its domain (unverified, or without its DNS keys, the big inboxes
 * drop or hide the e-mails), and the last e-mails' fate, or one address's.
 */
function MailCheck({ k }: { k: string }) {
  const [email, setEmail] = useState('')
  const [r, setR] = useState<BrevoCheck | null>(null)
  const [e, setE] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const run = () => {
    setBusy(true)
    setE(null)
    call<BrevoCheck>(`/admin/email/check${email.includes('@') ? `?email=${encodeURIComponent(email.trim())}` : ''}`, k).then(
      (x) => (setR(x), setBusy(false)),
      (x: Error) => (setE(x.message), setBusy(false)),
    )
  }
  const fromDomain = r?.from.split('@')[1]?.toLowerCase() ?? ''
  const sender = r?.senders?.senders?.find((x) => x.email.toLowerCase() === r.from.toLowerCase())
  const domain = r?.domains?.domains?.find((d) => d.domain_name.toLowerCase() === fromDomain)
  const free = /^(gmail|yahoo|hotmail|outlook|live|icloud)\./.test(fromDomain)
  const problems: string[] = []
  if (r) {
    if (free) problems.push(`L'expéditeur (${r.from}) est une adresse ${fromDomain} : Gmail, Yahoo et Outlook rejettent les e-mails envoyés « au nom » d'une adresse gratuite par un autre serveur. Il faut une adresse de ton domaine (noreply@lifeinbabi.com), dans MAIL_FROM sur Render.`)
    else if (!domain) problems.push(`Le domaine ${fromDomain} n'est pas ajouté dans Brevo (Expéditeurs, domaines et IP dédiées → Domaines) : les grandes boîtes mail jettent ou cachent ces e-mails.`)
    else if (!domain.authenticated) problems.push(`Le domaine ${fromDomain} n'est pas authentifié dans Brevo : il manque ses enregistrements DNS (DKIM, DMARC, code Brevo). Gmail et Yahoo refusent ces e-mails. Ajoute-les chez ton hébergeur de domaine, puis « Authentifier » dans Brevo.`)
    if (!free && !sender && !domain?.verified) problems.push(`L'adresse ${r.from} n'est pas un expéditeur validé dans Brevo.`)
    if (sender && sender.active === false) problems.push(`L'expéditeur ${r.from} est désactivé dans Brevo.`)
    const plan = r.account?.plan ?? []
    const sendCredits = plan.find((p) => p.creditsType === 'sendLimit')
    if (sendCredits && (sendCredits.credits ?? 1) <= 0) problems.push('Le compte Brevo n’a plus de crédits d’envoi (gratuit : 300 par jour).')
  }
  const events = r?.events?.events ?? []
  return (
    <Card title="Suivi des envois (Brevo)">
      <p className="mb-3 text-sm text-[#6b7280]">« Envoyé » veut seulement dire que Brevo a pris l'e-mail. Ici, ce qui s'est passé ensuite, d'après Brevo : arrivé, ouvert, refusé, bloqué, spam… et si l'expéditeur est en règle. Laisse vide pour les derniers envois, ou mets une adresse pour la sienne.</p>
      <div className="flex gap-2">
        <Field type="email" placeholder="adresse@exemple.com (facultatif)" value={email} onChange={(x) => setEmail(x.target.value)} />
        <Btn disabled={busy} onClick={run}>
          {busy ? 'Vérification…' : 'Vérifier'}
        </Btn>
      </div>
      <Err e={e} />
      {r && (
        <div className="mt-4 space-y-3 text-sm">
          {Object.entries(r.errors).map(([key, msg]) => (
            <p key={key} className="rounded-lg bg-[#fef2f2] p-2 text-[#b91c1c]">
              Brevo ({key}) : {msg}
            </p>
          ))}
          {problems.length ? (
            <ul className="space-y-2">
              {problems.map((p) => (
                <li key={p} className="rounded-lg bg-[#fef2f2] p-2 font-medium text-[#b91c1c]">
                  {p}
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg bg-[#f0fdf4] p-2 text-[#166534]">Expéditeur {r.from} : domaine {fromDomain} authentifié, compte prêt.</p>
          )}
          <div className="max-h-80 overflow-auto rounded-lg border border-[#e5e7eb]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f9fafb] text-[#6b7280]">
                <tr>
                  <th className="p-2">Quand</th>
                  <th className="p-2">Adresse</th>
                  <th className="p-2">Ce qui s'est passé</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev, i) => {
                  const [word, bad] = BREVO_EVENT[ev.event] ?? [ev.event, false]
                  return (
                    <tr key={i} className="border-t border-[#f3f4f6]">
                      <td className="whitespace-nowrap p-2">{new Date(ev.date).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                      <td className="p-2">{ev.email}</td>
                      <td className={`p-2 ${bad ? 'font-semibold text-[#b91c1c]' : ''}`}>
                        {word}
                        {ev.reason ? <span className="block font-normal text-[#6b7280]">{ev.reason}</span> : null}
                      </td>
                    </tr>
                  )
                })}
                {!events.length && (
                  <tr>
                    <td colSpan={3} className="p-3 text-[#6b7280]">
                      Brevo n'a rien sur les 30 derniers jours{email ? ' pour cette adresse' : ''}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  )
}

function MailMedia({ k, words, set }: { k: string; words: Words; set: (w: Partial<Words>) => void }) {
  const [p, setP] = useState<string | null>(null)
  const [e, setE] = useState<string | null>(null)
  const [poster, setPoster] = useState<File | null>(null)
  const sendVideo = async (f: File | undefined) => {
    if (!f) return
    setE(null)
    try {
      if (f.type !== 'video/mp4') throw new Error('Envoie une vidéo MP4 (40 Mo au plus).')
      if (f.size > 40 << 20) throw new Error('Vidéo trop lourde : 40 Mo au plus.')
      // Its poster first (a frame of it, or the picture chosen), with the play button drawn on it.
      setP('Image de la vidéo…')
      const still = await posterOf(poster ?? f)
      const img = await uploadMedia(k, still, 'image/jpeg', `${f.name} (image)`)
      const up = await uploadMedia(k, f, f.type, words.title || f.name, (x) => setP(`Envoi de la vidéo… ${Math.round(x * 100)} %`))
      await call(`/admin/media/${up.id}/poster`, k, { method: 'POST', body: JSON.stringify({ url: img.url }) })
      set({ video: up.page ?? '', poster: img.url })
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    } finally {
      setP(null)
    }
  }
  return (
    <div className="grid gap-3 rounded-lg border border-[#e5e7eb] p-3">
      <div className="text-sm font-medium">
        Image sous le texte (facultative)
        <div className="mt-1">
          <ImagePick k={k} url={words.image ?? ''} onChange={(u) => set({ image: u })} />
        </div>
      </div>
      <div className="text-sm font-medium">
        Vidéo (facultative)
        <p className="text-xs font-normal text-[#6b7280]">Les boîtes mail ne lisent pas les vidéos : l'e-mail montre son image avec un bouton ▶, qui ouvre la vidéo sur le site.</p>
        {words.video ? (
          <div className="mt-1 flex items-start gap-3">
            {words.poster && <img src={words.poster} alt="" className="h-20 w-32 rounded-lg border border-[#e5e7eb] object-cover" />}
            <div className="space-y-1">
              <a href={words.video} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#ea580c]">
                <ExternalLink size={12} /> La page de la vidéo
              </a>
              <div>
                <Btn tone="light" onClick={() => set({ video: '', poster: '' })}>
                  <Trash2 size={14} /> Retirer
                </Btn>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-[#d1d5db] px-3.5 py-2 text-sm font-semibold hover:bg-[#f9fafb]">
              <Video size={15} /> {p ?? 'Ajouter une vidéo (MP4)'}
              <input type="file" accept="video/mp4" className="hidden" disabled={p !== null} onChange={(x) => void sendVideo(x.target.files?.[0])} />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-normal text-[#6b7280]">
              <input type="file" accept={IMAGE_TYPES} className="hidden" onChange={(x) => setPoster(x.target.files?.[0] ?? null)} />
              <ImagePlus size={13} /> {poster ? `Image choisie : ${poster.name}` : 'Son image : une image de la vidéo, ou choisis-en une (avant la vidéo)'}
            </label>
          </div>
        )}
      </div>
      {(words.image || words.video) && (
        <label className="text-sm font-medium">
          Ce que dit l'image, pour ceux qui ne la voient pas
          <Field className="mt-1" maxLength={150} value={words.imageAlt ?? ''} onChange={(x) => set({ imageAlt: x.target.value })} placeholder="La fête au Plateau samedi" />
        </label>
      )}
      {e && <p className="text-xs text-[#b91c1c]">{e}</p>}
    </div>
  )
}

/* ---------- Liste d'attente ---------- */

function Waitlist({ k }: { k: string }) {
  const [s, setS] = useState<Stats | null>(null)
  const [e, setE] = useState<string | null>(null)
  useEffect(() => void call<Stats>('/admin/stats', k).then(setS, (x: Error) => setE(x.message)), [k])
  const download = async () => {
    setE(null)
    try {
      const res = await fetch(`${BASE}/waitlist/export`, { headers: { 'X-Admin-Key': k } })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Export impossible')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(await res.blob())
      a.download = `liste-attente-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  return (
    <Card className="max-w-xl">
      <Err e={e} />
      <div className="flex items-end gap-8">
        <div>
          <div className="text-4xl font-bold">{s ? nf(s.waitlist) : '…'}</div>
          <div className="text-sm text-[#6b7280]">inscrits</div>
        </div>
        <div>
          <div className="text-2xl font-bold">{s ? nf(s.phones) : '…'}</div>
          <div className="text-sm text-[#6b7280]">avec WhatsApp</div>
        </div>
      </div>
      <Btn className="mt-5" onClick={() => void download()}>
        <Download size={15} /> Télécharger la liste (CSV)
      </Btn>
      <p className="mt-2 text-xs text-[#9ca3af]">Le fichier contient les contacts des inscrits : garde-le pour toi.</p>
    </Card>
  )
}

/* ---------- Pub ---------- */

type Invite = { code: string; label: string; createdAt: string; usedAt: string | null; revokedAt?: string | null; campaign: string | null }

function Pub({ k }: { k: string }) {
  const [list, setList] = useState<Status[] | null>(null)
  const [invites, setInvites] = useState<Invite[]>([])
  const [label, setLabel] = useState('')
  const [made, setMade] = useState<string | null>(null)
  const [e, setE] = useState<string | null>(null)
  const linkOf = (code: string) => `${location.origin}/pub/envoi/${code}`
  const load = () => {
    call<Status[]>('/ads/admin', k).then(setList, (x: Error) => setE(x.message))
    call<Invite[]>('/ads/admin/invites', k).then(setInvites, () => undefined)
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k])
  // A send link taken back before it's used: it no longer works.
  const revoke = async (code: string) => {
    if (!confirm('Révoquer ce lien ? Il ne marchera plus.')) return
    try {
      await call(`/ads/admin/invites/${encodeURIComponent(code)}/revoke`, k, { method: 'POST' })
      load()
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  const update = async (id: string, change: Partial<Pick<Status, 'status' | 'paid' | 'price' | 'note' | 'link'>>) => {
    try {
      await call(`/ads/admin/${id}`, k, { method: 'POST', body: JSON.stringify(change) })
      load()
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  const make = async (ev: React.FormEvent) => {
    ev.preventDefault()
    try {
      const r = await call<{ code: string }>('/ads/admin/invites', k, { method: 'POST', body: JSON.stringify({ label }) })
      setMade(linkOf(r.code))
      setLabel('')
      load()
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  return (
    <div className="space-y-6">
      <Err e={e} />
      <Card title="Liens d'envoi">
        <p className="mb-3 text-sm text-[#6b7280]">Quand le prix est convenu avec un annonceur, crée son lien et envoie-le lui. Il ne sert qu'une fois.</p>
        <form className="flex flex-wrap gap-2" onSubmit={make}>
          <Field className="min-w-0 flex-1" placeholder="Pour qui ? (ex. Garba Chez Tanti, 2 semaines Yop)" value={label} onChange={(x) => setLabel(x.target.value)} maxLength={120} />
          <Btn tone="orange">Créer le lien</Btn>
        </form>
        {made && (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#f9fafb] px-3 py-2">
            <code className="min-w-0 flex-1 text-xs break-all">{made}</code>
            <Btn tone="light" onClick={() => void navigator.clipboard?.writeText(made)}>
              Copier
            </Btn>
          </div>
        )}
        {invites.length > 0 && (
          <ul className="mt-4 divide-y divide-[#f3f4f6] text-sm">
            {invites.map((i) => (
              <li key={i.code} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">{i.label || 'Sans nom'}</span>
                <span className="text-xs text-[#9ca3af]">{when(i.createdAt)}</span>
                {i.usedAt ? (
                  <span className="text-xs font-semibold text-[#16a34a]">Utilisé</span>
                ) : i.revokedAt ? (
                  <span className="text-xs font-semibold text-[#9ca3af]">Révoqué</span>
                ) : (
                  <>
                    <button className="text-xs font-semibold text-[#ea580c]" onClick={() => void navigator.clipboard?.writeText(linkOf(i.code))}>
                      Copier le lien
                    </button>
                    <button className="text-xs font-semibold text-[#dc2626]" onClick={() => void revoke(i.code)}>
                      Révoquer
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title={`Campagnes (${list?.length ?? 0})`}>
        {list?.length === 0 && <p className="text-sm text-[#6b7280]">Pas encore de campagne.</p>}
        <div className="space-y-4">
          {list?.map((c) => (
            <Campaign key={c.id} c={c} onChange={(ch) => void update(c.id, ch)} />
          ))}
        </div>
      </Card>
    </div>
  )
}

function Campaign({ c, onChange }: { c: Status; onChange: (change: Partial<Pick<Status, 'status' | 'paid' | 'price' | 'note' | 'link'>>) => void }) {
  const [price, setPrice] = useState(String(c.price || ''))
  const [note, setNote] = useState(c.note)
  return (
    <div className="grid gap-4 rounded-lg border border-[#e5e7eb] p-4 md:grid-cols-[220px_1fr]">
      <div className="space-y-2">
        <div className="overflow-hidden rounded-md bg-[#111827]">{c.url ? <Preview type={c.type} url={c.url} className="aspect-[2/1]" /> : <p className="p-4 text-sm text-white/70">Bucket non branché</p>}</div>
        {/* The narrow boards' and the apps' own files, when sent: banderole, sucette (2:3), Tikitoko (9:16), Babigram (4:5). */}
        {c.banderole && (
          <figure>
            <Preview type={c.banderole.type} url={c.banderole.url} className="aspect-[6/1] rounded" />
            <figcaption className="text-center text-[10px] text-[#6b7280]">Banderole</figcaption>
          </figure>
        )}
        {(c.tiki || c.gram || c.sucette) && (
          <div className="flex gap-2">
            {c.sucette && (
              <figure className="w-[64px]">
                <Preview type={c.sucette.type} url={c.sucette.url} className="aspect-[2/3] rounded" />
                <figcaption className="text-center text-[10px] text-[#6b7280]">Sucette</figcaption>
              </figure>
            )}
            {c.tiki && (
              <figure className="w-[72px]">
                <Preview type={c.tiki.type} url={c.tiki.url} className="aspect-[9/16] rounded" />
                <figcaption className="text-center text-[10px] text-[#6b7280]">Tikitoko</figcaption>
              </figure>
            )}
            {c.gram && (
              <figure className="w-[96px]">
                <Preview type={c.gram.type} url={c.gram.url} className="aspect-[4/5] rounded" />
                <figcaption className="text-center text-[10px] text-[#6b7280]">Babigram</figcaption>
              </figure>
            )}
          </div>
        )}
      </div>
      <div className="space-y-2 text-sm">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <span className="text-base font-semibold">{c.title}</span>
          <span>{c.advertiser}</span>
          <span className="text-[#6b7280]">{c.contact}</span>
        </div>
        <div className="text-[#6b7280]">
          {c.starts} {c.startTime ?? '00:00'} → {c.ends} {c.endTime ?? '24:00'} · {c.communes.length ? c.communes.join(', ') : 'partout'} · {nf(c.views)} vues
        </div>
        <div className="text-[#6b7280]">
          {(c.places?.length ? c.places : (['panneaux'] as Place[])).map((p) => PLACES[p][0]).join(' · ')}
          {c.appName && ` · appli « ${c.appName} »`}
        </div>
        {c.link && (
          <div className="flex items-center gap-2">
            {c.icon && <img src={c.icon} alt="" className="h-8 w-8 rounded-md object-cover" />}
            <a href={c.link} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-[#2563eb] underline">
              {c.link}
            </a>
            {/* A link gone bad (or not wanted): taken off, the ad stays, nothing opens on a tap; the phone's app goes. */}
            <button className="text-xs font-semibold text-[#dc2626]" onClick={() => confirm('Révoquer le lien de cette pub ? Le bouton « En savoir plus » et l\'appli du téléphone disparaissent.') && onChange({ link: '' })}>
              Révoquer le lien
            </button>
          </div>
        )}
        <span className="inline-block rounded px-2 py-0.5 text-xs font-semibold text-white" style={{ background: { pending: '#d97706', approved: '#16a34a', rejected: '#dc2626', paused: '#6b7280' }[c.status] }}>
          {STATUS[c.status][0]}
          {c.paid ? ' · payée' : ' · non payée'}
        </span>
        {/* In the game right now, or why not (backend ads.airing). */}
        <p className={`rounded px-2 py-1 text-xs font-semibold ${c.airing ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fef3c7] text-[#92400e]'}`}>
          {c.airing ? `En ce moment dans le jeu${c.communes.length ? ` (${c.communes.length} commune${c.communes.length > 1 ? 's' : ''})` : ', partout'}, sur les panneaux de la ville en 3D (le jeu la voit dans les 5 minutes).` : `Ne passe pas en ce moment : ${c.why ?? '?'}.`}
          {c.airing && c.why ? ` ${c.why[0].toUpperCase()}${c.why.slice(1)}.` : ''}
        </p>
        <div className="flex flex-wrap gap-2">
          <Btn onClick={() => onChange({ status: 'approved' })}>Accepter</Btn>
          <Btn tone="red" onClick={() => onChange({ status: 'rejected', note })}>
            Refuser
          </Btn>
          <Btn tone="light" onClick={() => onChange({ status: 'paused' })}>
            Pause
          </Btn>
          <Btn tone="light" onClick={() => onChange({ paid: !c.paid })}>
            {c.paid ? 'Marquer non payée' : 'Marquer payée'}
          </Btn>
        </div>
        <div className="flex flex-wrap gap-2">
          <Field className="!w-36" inputMode="numeric" placeholder="Prix (F)" value={price} onChange={(x) => setPrice(x.target.value.replace(/\D/g, ''))} />
          <Field className="min-w-0 flex-1" placeholder="Note pour l'annonceur" value={note} onChange={(x) => setNote(x.target.value)} />
          <Btn tone="light" onClick={() => onChange({ price: Number(price || 0), note })}>
            Enregistrer
          </Btn>
        </div>
      </div>
    </div>
  )
}

/* ---------- Signalements ---------- */

type Report = { id: number; reporter: string; reporterName: string; reported: string; reportedName: string; messageId?: number; storyId?: number; postId?: number; grinId?: number; gramPostId?: number; gramCommentId?: number; snapId?: number; excerpt: string; reason: string; at: string }

function Reports({ k }: { k: string }) {
  const [list, setList] = useState<Report[] | null>(null)
  const [e, setE] = useState<string | null>(null)
  useEffect(() => void call<Report[]>('/moderation/reports', k).then(setList, (x: Error) => setE(x.message)), [k])
  const resolve = async (r: Report, remove: boolean) => {
    try {
      await call(`/moderation/reports/${r.id}`, k, { method: 'POST', body: JSON.stringify({ delete: remove }) })
      setList((l) => l?.filter((x) => x.id !== r.id) ?? l)
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    }
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-[#6b7280]">Ce que les joueurs ont signalé dans Gbairai, les stories, Tikitoko et Babigram. Celui qui signale a déjà bloqué l'autre. « Supprimer » retire le contenu pour tout le monde ; « Classer » ferme le signalement.</p>
      <Err e={e} />
      {list?.length === 0 && <Card>Rien à traiter.</Card>}
      {list?.map((r) => (
        <Card key={r.id}>
          <div className="grid gap-4 md:grid-cols-[200px_1fr]">
            <div className="overflow-hidden rounded-md bg-[#111827]">
              {r.storyId || r.postId || r.snapId || (r.gramPostId && !r.gramCommentId) ? <AdminPhoto k={k} query={r.storyId ? `story=${r.storyId}` : r.postId ? `post=${r.postId}` : r.snapId ? `snap=${r.snapId}` : `gram=${r.gramPostId}`} /> : <p className="p-4 text-sm whitespace-pre-wrap text-white">« {r.excerpt || '(pas de texte)'} »</p>}
            </div>
            <div className="space-y-2 text-sm">
              <span className="inline-block rounded bg-[#fee2e2] px-2 py-0.5 text-xs font-semibold text-[#b91c1c]">{r.reason}</span>
              <p>
                {r.storyId ? 'Story' : r.snapId ? 'Snap Flashé' : r.postId ? 'Vidéo Tikitoko' : r.gramCommentId ? 'Commentaire Babigram' : r.gramPostId ? 'Photo Babigram' : r.grinId ? 'Message du grin' : r.messageId ? 'Message Gbairai' : 'Personne'} de <b>{r.reportedName}</b>, signalé par {r.reporterName} · <span className="text-[#6b7280]">{when(r.at)}</span>
              </p>
              {(r.storyId || r.postId || r.snapId || (r.gramPostId && !r.gramCommentId)) && r.excerpt && <p className="text-[#374151]">Légende : « {r.excerpt} »</p>}
              <div className="flex gap-2 pt-1">
                {(r.messageId || r.storyId || r.postId || r.grinId || r.gramPostId || r.snapId) && (
                  <Btn tone="red" onClick={() => void resolve(r, true)}>
                    Supprimer
                  </Btn>
                )}
                <Btn tone="light" onClick={() => void resolve(r, false)}>
                  Classer
                </Btn>
              </div>
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}

/* ---------- Idées ---------- */

type Idea = { id: number; topic: 'jeu' | 'lieu' | 'bug' | 'autre'; text: string; status: 'new' | 'read' | 'kept' | 'done' | 'no'; reply: string; at: string; answeredAt?: string; user: string; simName: string }
const IDEA_TOPIC: Record<Idea['topic'], string> = { jeu: 'Activité', lieu: 'Lieu', bug: 'Souci', autre: 'Autre' }
const IDEA_STATUS: Record<Idea['status'], string> = { new: 'Nouvelle', read: 'Lue', kept: 'Retenue', done: 'Faite', no: 'Pas pour l’instant' }

function Ideas({ k }: { k: string }) {
  const [list, setList] = useState<Idea[] | null>(null)
  const [filter, setFilter] = useState<'open' | 'new' | 'kept' | 'done' | 'no' | 'all'>('open')
  const [e, setE] = useState<string | null>(null)
  const [draft, setDraft] = useState<Record<number, string>>({})
  const [busy, setBusy] = useState<number | null>(null)
  useEffect(() => void call<Idea[]>(`/admin/ideas?status=${filter}`, k).then(setList, (x: Error) => setE(x.message)), [k, filter])
  // A step on, or an answer (the status goes from « new » to « read » with it).
  const update = async (i: Idea, body: { status?: Idea['status']; reply?: string }) => {
    setBusy(i.id)
    setE(null)
    try {
      const got = await call<Idea>(`/admin/ideas/${i.id}`, k, { method: 'POST', body: JSON.stringify(body) })
      setList((l) => l?.map((x) => (x.id === i.id ? { ...x, ...got } : x)) ?? l)
      if (body.reply !== undefined) setDraft((d) => ({ ...d, [i.id]: '' }))
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-[#6b7280]">Ce que les joueurs proposent depuis l’appli Idées de leur téléphone. Le joueur voit le statut et la réponse dans son appli : « Retenue » promet qu’on le fera, « Faite » dit que c’est dans le jeu, « Pas pour l’instant » ferme sans vexer.</p>
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['open', 'À traiter'],
            ['new', 'Nouvelles'],
            ['kept', 'Retenues'],
            ['done', 'Faites'],
            ['no', 'Refusées'],
            ['all', 'Toutes'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} onClick={() => setFilter(id)} className={`rounded-full px-3 py-1 text-xs font-semibold ${filter === id ? 'bg-[#111827] text-white' : 'bg-white text-[#374151] ring-1 ring-[#e5e7eb]'}`}>
            {label}
          </button>
        ))}
      </div>
      <Err e={e} />
      {list?.length === 0 && <Card>Rien ici.</Card>}
      {list?.map((i) => (
        <Card key={i.id}>
          <div className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-[#eef2ff] px-2 py-0.5 text-xs font-semibold text-[#3730a3]">{IDEA_TOPIC[i.topic] ?? 'Autre'}</span>
              <span className={`rounded px-2 py-0.5 text-xs font-semibold ${i.status === 'new' ? 'bg-[#fef3c7] text-[#92400e]' : i.status === 'kept' ? 'bg-[#dbeafe] text-[#1e40af]' : i.status === 'done' ? 'bg-[#dcfce7] text-[#166534]' : i.status === 'no' ? 'bg-[#fee2e2] text-[#991b1b]' : 'bg-[#f3f4f6] text-[#374151]'}`}>{IDEA_STATUS[i.status] ?? i.status}</span>
              <span className="text-[#6b7280]">
                {i.user}
                {i.simName ? ` (${i.simName})` : ''} · {when(i.at)}
              </span>
            </div>
            <p className="whitespace-pre-wrap text-[#111827]">{i.text}</p>
            {i.reply && (
              <p className="rounded-lg bg-[#f9fafb] px-3 py-2 text-[#374151]">
                <b>Réponse :</b> {i.reply}
              </p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              {i.status !== 'read' && i.status !== 'kept' && i.status !== 'done' && (
                <Btn tone="light" onClick={() => void update(i, { status: 'read' })}>
                  Lue
                </Btn>
              )}
              {i.status !== 'kept' && i.status !== 'done' && (
                <Btn tone="light" onClick={() => void update(i, { status: 'kept' })}>
                  Retenue
                </Btn>
              )}
              {i.status !== 'done' && (
                <Btn tone="dark" onClick={() => void update(i, { status: 'done' })}>
                  Faite
                </Btn>
              )}
              {i.status !== 'no' && i.status !== 'done' && (
                <Btn tone="red" onClick={() => void update(i, { status: 'no' })}>
                  Pas pour l’instant
                </Btn>
              )}
            </div>
            <div className="flex gap-2">
              <input value={draft[i.id] ?? ''} onChange={(x) => setDraft((d) => ({ ...d, [i.id]: x.target.value.slice(0, 400) }))} placeholder={i.reply ? 'Changer la réponse…' : 'Répondre au joueur (il la verra dans l’appli)…'} className="min-w-0 flex-1 rounded-lg border border-[#d1d5db] px-3 py-2 text-sm" />
              <Btn tone="dark" onClick={() => void update(i, { reply: draft[i.id] ?? '' })}>
                {busy === i.id ? '…' : 'Envoyer'}
              </Btn>
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}

/* ---------- Suppressions ---------- */

type Deletion = { id: number; email: string; username: string; note: string; status: 'open' | 'done' | 'closed'; at: string; doneAt?: string; matches: { id: string; name: string; username: string; email: string; sim: string; byEmail: boolean; byUsername: boolean }[] }
const DELETION_STATUS: Record<Deletion['status'], string> = { open: 'À traiter', done: 'Compte supprimé', closed: 'Classée' }

/** The account deletions asked on the public page: the accounts each one matches, deleted here once checked (or the request closed). */
function Deletions({ k }: { k: string }) {
  const [list, setList] = useState<Deletion[] | null>(null)
  const [filter, setFilter] = useState<'open' | 'done' | 'closed' | 'all'>('open')
  const [e, setE] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [sure, setSure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const load = () => call<Deletion[]>(`/admin/deletions?status=${filter}`, k).then(setList, (x: Error) => setE(x.message))
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, filter])
  const act = async (d: Deletion, action: 'delete' | 'close', user = '') => {
    setBusy(true)
    setE(null)
    setOk(null)
    try {
      await call(`/admin/deletions/${d.id}`, k, { method: 'POST', body: JSON.stringify({ action, user }) })
      setOk(action === 'delete' ? 'Compte supprimé, avec son perso et tout ce qui le concernait.' : 'Demande classée.')
      setSure(null)
      void load()
    } catch (x) {
      setE(x instanceof Error ? x.message : 'Erreur')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-[#6b7280]">
        Les demandes faites sur la page publique <a href="/suppression-compte" target="_blank" rel="noreferrer" className="underline">/suppression-compte</a> par quelqu’un qui ne peut plus se connecter (dans le jeu, le joueur supprime son compte lui-même : Réglages › Supprimer mon compte). Avant de supprimer, vérifie que la demande vient bien de la personne : écris à l’e-mail du compte et attends sa réponse. La suppression est définitive (les achats restent, sans nom, pour la comptabilité). Réponds sous 30 jours.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['open', 'À traiter'],
            ['done', 'Supprimées'],
            ['closed', 'Classées'],
            ['all', 'Toutes'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} onClick={() => setFilter(id)} className={`rounded-full px-3 py-1 text-xs font-semibold ${filter === id ? 'bg-[#111827] text-white' : 'bg-white text-[#374151] ring-1 ring-[#e5e7eb]'}`}>
            {label}
          </button>
        ))}
      </div>
      <Err e={e} />
      <Ok t={ok} />
      {list?.length === 0 && <Card>Rien ici.</Card>}
      {list?.map((d) => (
        <Card key={d.id}>
          <div className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded px-2 py-0.5 text-xs font-semibold ${d.status === 'open' ? 'bg-[#fef3c7] text-[#92400e]' : d.status === 'done' ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#f3f4f6] text-[#374151]'}`}>{DELETION_STATUS[d.status]}</span>
              <span className="font-semibold">{d.email}</span>
              {d.username && <span className="text-[#6b7280]">pseudo : {d.username}</span>}
              <span className="text-[#9ca3af]">
                n° {d.id} · {when(d.at)}
              </span>
            </div>
            {d.note && <p className="whitespace-pre-wrap text-[#374151]">« {d.note} »</p>}
            {d.status === 'open' && (
              <>
                {d.matches.length === 0 && <p className="rounded-lg bg-[#f9fafb] px-3 py-2 text-[#6b7280]">Aucun compte avec cet e-mail ou ce pseudo (déjà supprimé, ou une erreur de frappe).</p>}
                {d.matches.map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-[#f9fafb] px-3 py-2">
                    <span className="min-w-0 flex-1">
                      <b>{m.name}</b> {m.username && <span className="text-[#6b7280]">@{m.username}</span>} · {m.email}
                      {m.sim && <span className="text-[#6b7280]"> · perso {m.sim}</span>}
                      <span className="block text-xs text-[#6b7280]">{m.byEmail && m.byUsername ? 'L’e-mail et le pseudo correspondent.' : m.byEmail ? 'L’e-mail correspond (pas le pseudo).' : 'Seul le pseudo correspond : vérifie bien.'}</span>
                    </span>
                    {sure === m.id ? (
                      <Btn tone="red" disabled={busy} onClick={() => void act(d, 'delete', m.id)}>
                        <Trash2 size={14} /> {busy ? '…' : 'Oui, supprimer pour toujours'}
                      </Btn>
                    ) : (
                      <Btn tone="light" onClick={() => setSure(m.id)}>
                        <Trash2 size={14} /> Supprimer ce compte
                      </Btn>
                    )}
                  </div>
                ))}
                <Btn tone="light" disabled={busy} onClick={() => void act(d, 'close')}>
                  Classer sans supprimer
                </Btn>
              </>
            )}
          </div>
        </Card>
      ))}
    </div>
  )
}

function AdminPhoto({ k, query }: { k: string; query: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    let made: string | null = null
    fetch(`${BASE}/moderation/photo?${query}`, { headers: { 'X-Admin-Key': k } })
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => setUrl((made = URL.createObjectURL(b))))
      .catch(() => setGone(true))
    return () => void (made && URL.revokeObjectURL(made))
  }, [k, query])
  const ratio = useMemo(() => 'aspect-[4/3] w-full object-cover', [])
  if (gone) return <p className="p-4 text-sm text-white/70">Photo déjà supprimée ou expirée.</p>
  return url ? <img src={url} alt="Photo signalée" className={ratio} /> : <div className="aspect-[4/3] animate-pulse" />
}
