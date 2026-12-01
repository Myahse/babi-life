import { useCallback, useEffect, useRef, useState } from 'react'
import { AudioLines, Brain, ChevronLeft, ChevronRight, Ear, Film, LoaderCircle, Maximize, Mic, MicOff, Pause, Play, Square, X } from 'lucide-react'
import { AwaFigure, type Levels, type Mood } from './AwaFigure'
import { ORDER, SLIDES, isSlide, type Slide, type SlideId } from './slides'
import type { Live } from './session'

// /awa: Awa presents Babi Life on a projector and answers the room, live (docs/awa.md). A 16:9 stage (1920 × 1080,
// scaled to the screen): Awa in 3D on the left, the slides she changes herself (the agent's client tool
// `show(slide)`) on the right, the captions below. « Démarrer » asks for the mic and connects (session.ts, the SDK
// loaded then); « Mode vidéo » plays the slides on a timer, no voice, no internet needed once the page is open.
// Not linked from the game; nothing here touches a player. ?etat=hearing|thinking|speaking|listening&slide=…
// shows a state without a conversation (the screenshots).

const VIDEO_SECONDS = 9
const CHARS_PER_S = 14

type Phase = 'off' | 'connecting' | 'live'

/** Awa's reply cut into what fits the captions, sentence by sentence. */
function chunks(text: string) {
  const parts = text.replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]+["»”)]*\s*|[^.!?…]+$/g) ?? [text]
  const out: string[] = []
  for (const p of parts.map((s) => s.trim()).filter(Boolean)) {
    const last = out[out.length - 1]
    if (last && last.length + p.length < 120) out[out.length - 1] = `${last} ${p}`
    else out.push(p)
  }
  return out
}

function useFake() {
  const q = new URLSearchParams(location.search)
  const etat = q.get('etat')
  const mood = (['off', 'listening', 'hearing', 'thinking', 'speaking'] as const).find((m) => m === etat) ?? null
  const slide = q.get('slide')
  return {
    mood,
    slide: isSlide(slide) ? slide : null,
    texte: q.get('texte'),
    question: q.get('question'),
    video: q.get('video') === '1',
    websocket: q.get('ws') === '1',
  }
}

export default function AwaScreen() {
  const fake = useRef(useFake()).current
  const [phase, setPhase] = useState<Phase>(fake.mood && fake.mood !== 'off' ? 'live' : 'off')
  const [speaking, setSpeakingNow] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [hearing, setHearing] = useState(false)
  const [muted, setMuted] = useState(false)
  const [slide, setSlide] = useState<SlideId>(fake.slide ?? 'titre')
  const [question, setQuestion] = useState(fake.question ?? '')
  const [lines, setLines] = useState<string[]>(fake.texte ? [fake.texte] : [])
  const [lineAt, setLineAt] = useState(0)
  const [error, setError] = useState('')
  const [video, setVideo] = useState<{ at: number; paused: boolean } | null>(fake.video ? { at: Math.max(0, ORDER.indexOf(fake.slide ?? 'titre')), paused: false } : null)
  const live = useRef<Live | null>(null)
  const levels = useRef<Levels>({ input: 0, output: 0 })
  const said = useRef(0)

  // Every slide's pictures fetched now, so the « Mode vidéo » still shows them once internet is gone.
  useEffect(() => {
    const keep = ORDER.flatMap((id) => SLIDES[id].pics).map((p) => Object.assign(new Image(), { src: p.src }))
    return () => void keep.splice(0)
  }, [])

  useEffect(() => {
    const was = document.title
    document.title = 'Awa · Babi Life'
    return () => void (document.title = was)
  }, [])

  // The levels, every frame: from the conversation, or made up for a fake state; the room heard (with some
  // slack), and how far into her reply the captions are.
  useEffect(() => {
    let raf = 0
    let quietSince = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = now - last
      last = now
      const t = now / 1000
      if (fake.mood) {
        levels.current = {
          input: fake.mood === 'hearing' ? 0.25 + 0.2 * Math.abs(Math.sin(t * 5.3)) : 0,
          output: fake.mood === 'speaking' ? 0.2 + 0.25 * Math.abs(Math.sin(t * 11) * Math.sin(t * 3.1)) : 0,
        }
      } else if (live.current) levels.current = live.current.levels()
      else levels.current = { input: 0, output: 0 }
      if (!fake.mood && live.current) {
        const loud = levels.current.input > 0.06 && !muted
        if (loud) quietSince = now
        setHearing(loud || now - quietSince < 450)
      }
      if (levels.current.output > 0.02) said.current += dt
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [fake.mood, muted])

  // The captions follow her voice: the next piece once she has had time to say this one.
  useEffect(() => {
    if (lines.length < 2 || fake.mood) return
    const id = setInterval(() => {
      setLineAt((i) => {
        const need = ((lines[i]?.length ?? 0) / CHARS_PER_S) * 1000
        if (i < lines.length - 1 && said.current >= need) {
          said.current = 0
          return i + 1
        }
        return i
      })
    }, 150)
    return () => clearInterval(id)
  }, [lines, fake.mood])

  const stop = useCallback(async () => {
    const l = live.current
    live.current = null
    setPhase('off')
    setSpeakingNow(false)
    setThinking(false)
    setHearing(false)
    setMuted(false)
    if (l) await l.stop().catch(() => undefined)
  }, [])

  const start = useCallback(async () => {
    if (live.current || phase === 'connecting') return
    setVideo(null)
    setError('')
    setPhase('connecting')
    try {
      const { startAwa } = await import('./session')
      live.current = await startAwa(
        {
          onConnected: () => setPhase('live'),
          onMode: (s) => {
            setSpeakingNow(s)
            if (s) setThinking(false)
          },
          onAgentText: (text) => {
            said.current = 0
            setLines(chunks(text))
            setLineAt(0)
          },
          onUserText: (text) => {
            setQuestion(text)
            setThinking(true)
          },
          onInterrupted: () => setLines((l) => (l.length ? [l[0]] : l)),
          onSlide: (s) => setSlide(s),
          onEnded: (why) => {
            live.current = null
            setPhase('off')
            setSpeakingNow(false)
            setThinking(false)
            if (why !== 'user' && why !== 'agent') setError(`Awa s'est déconnectée (${why}). Recommence, ou passe en Mode vidéo.`)
          },
          onError: (m) => setError(`Awa : ${m}`),
        },
        { websocket: fake.websocket },
      )
    } catch (e) {
      live.current = null
      setPhase('off')
      const m = e instanceof Error ? e.message : String(e)
      setError(/permission|denied|NotAllowed/i.test(m) ? 'Le micro est refusé : autorise-le dans Chrome (le cadenas à gauche de l’adresse).' : `Awa ne répond pas (${m}). Vérifie internet, ou passe en Mode vidéo.`)
    }
  }, [phase, fake.websocket])

  // Thinking doesn't last for ever (a question she didn't answer).
  useEffect(() => {
    if (!thinking) return
    const id = setTimeout(() => setThinking(false), 9000)
    return () => clearTimeout(id)
  }, [thinking])

  useEffect(() => () => void live.current?.stop().catch(() => undefined), [])

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      live.current?.mute(!m)
      return !m
    })
  }, [])

  // The « Mode vidéo »: the slides on a timer.
  useEffect(() => {
    if (!video || video.paused) return
    const id = setTimeout(() => setVideo((v) => v && { ...v, at: (v.at + 1) % ORDER.length }), VIDEO_SECONDS * 1000)
    return () => clearTimeout(id)
  }, [video])
  useEffect(() => {
    if (video) setSlide(ORDER[video.at])
  }, [video])
  const startVideo = useCallback(async () => {
    await stop()
    setError('')
    setQuestion('')
    setVideo({ at: 0, paused: false })
  }, [stop])

  const step = useCallback(
    (d: number) => {
      if (video) setVideo((v) => v && { ...v, at: (v.at + d + ORDER.length) % ORDER.length })
      else setSlide((s) => ORDER[(ORDER.indexOf(s) + d + ORDER.length) % ORDER.length])
    },
    [video],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (e.key === 'ArrowRight') step(1)
      else if (e.key === 'ArrowLeft') step(-1)
      else if (e.key === 'm' || e.key === 'M') toggleMute()
      else if (e.key === 'Escape') {
        if (video) setVideo(null)
        else void stop()
      } else if (e.key === 'f' || e.key === 'F') void document.documentElement.requestFullscreen?.().catch(() => undefined)
      else if (e.key === ' ' && video) {
        e.preventDefault()
        setVideo((v) => v && { ...v, paused: !v.paused })
      } else return
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step, toggleMute, stop, video])

  const mood: Mood = fake.mood ?? (phase === 'off' ? 'off' : phase === 'connecting' ? 'connecting' : speaking ? 'speaking' : thinking ? 'thinking' : hearing ? 'hearing' : 'listening')
  const scale = useStageScale()
  const s = SLIDES[slide]
  const caption = video ? s.say : lines[lineAt] ?? ''

  return (
    <div className="fixed inset-0 z-[70] overflow-hidden bg-[#0b0e26] select-none">
      <style>{CSS}</style>
      <div className="awa-stage absolute top-1/2 left-1/2 text-white" style={{ width: 1920, height: 1080, transform: `translate(-50%, -50%) scale(${scale})` }}>
        {/* Top bar: the mark, what's on, the controls. */}
        <header className="absolute top-7 right-10 left-10 flex h-16 items-center justify-between">
          <div className="flex items-center gap-4">
            <img src="/awa/logo.svg" alt="Babi Life" className="h-16" />
            <span className="rounded-full bg-white/10 px-5 py-2 text-[22px] font-extrabold tracking-wide text-white/80">{video ? 'Mode vidéo' : 'Awa · en direct'}</span>
          </div>
          <div className="awa-controls flex items-center gap-3">
            {phase !== 'off' && (
              <>
                <Ctl onClick={toggleMute} label={muted ? 'Micro coupé (M)' : 'Couper le micro (M)'} active={muted}>
                  {muted ? <MicOff size={26} /> : <Mic size={26} />}
                </Ctl>
                <Ctl onClick={() => void stop()} label="Arrêter (Échap)">
                  <Square size={24} />
                </Ctl>
              </>
            )}
            {video && (
              <>
                <Ctl onClick={() => step(-1)} label="Diapo précédente">
                  <ChevronLeft size={28} />
                </Ctl>
                <Ctl onClick={() => setVideo((v) => v && { ...v, paused: !v.paused })} label={video.paused ? 'Reprendre (Espace)' : 'Pause (Espace)'}>
                  {video.paused ? <Play size={26} /> : <Pause size={26} />}
                </Ctl>
                <Ctl onClick={() => step(1)} label="Diapo suivante">
                  <ChevronRight size={28} />
                </Ctl>
                <Ctl onClick={() => setVideo(null)} label="Quitter le Mode vidéo">
                  <X size={26} />
                </Ctl>
              </>
            )}
            {phase === 'off' && !video && (
              <Ctl onClick={() => void startVideo()} label="Mode vidéo (sans voix ni internet)">
                <Film size={26} />
              </Ctl>
            )}
            <Ctl onClick={() => void document.documentElement.requestFullscreen?.().catch(() => undefined)} label="Plein écran (F)">
              <Maximize size={24} />
            </Ctl>
          </div>
        </header>

        {/* Awa. */}
        <section className="absolute top-[120px] left-10 h-[740px] w-[580px]">
          <div className="absolute inset-0 rounded-[40px]" style={{ background: 'radial-gradient(60% 55% at 50% 45%, rgba(255,138,26,.28), rgba(122,47,110,.18) 55%, transparent 75%)' }} />
          <AwaFigure mood={video ? 'off' : mood} levels={levels} className="!absolute inset-0" />
          <div className="absolute right-0 bottom-2 left-0 flex flex-col items-center gap-3">
            <MoodPill mood={video ? 'off' : mood} muted={muted} />
          </div>
        </section>

        {/* The slide. */}
        <section className="absolute top-[120px] right-10 h-[740px] w-[1220px] overflow-hidden rounded-[40px] bg-white/[.06] ring-1 ring-white/10">
          <SlideView key={slide} s={s} />
          {video && (
            <div className="absolute right-0 bottom-0 left-0 h-2 bg-white/10">
              <div key={`${slide}-${video.paused}`} className="h-full bg-[#ff8a1a]" style={{ animation: video.paused ? undefined : `awa-progress ${VIDEO_SECONDS}s linear forwards` }} />
            </div>
          )}
        </section>

        {/* Captions: what was heard, what she says. */}
        <footer className="absolute right-10 bottom-8 left-10 flex h-[160px] items-center gap-8 rounded-[32px] bg-black/40 px-10 ring-1 ring-white/10">
          {phase === 'off' && !video ? (
            <div className="flex w-full items-center justify-between gap-8">
              <p className="text-[30px] leading-snug font-bold text-white/80">
                {error || (
                  <>
                    Clique sur <b className="text-[#ffb15c]">Démarrer</b>, puis dis : <b className="text-white">« Awa, présente Babi Life »</b>
                  </>
                )}
              </p>
              <div className="flex shrink-0 items-center gap-4">
                <button type="button" onClick={() => void startVideo()} className="awa-controls flex items-center gap-3 rounded-full bg-white/10 px-7 py-4 text-[24px] font-extrabold text-white/85 hover:bg-white/20">
                  <Film size={26} /> Mode vidéo
                </button>
                <button type="button" onClick={() => void start()} className="awa-start flex items-center gap-4 rounded-full bg-[#ff8a1a] px-12 py-6 text-[40px] font-extrabold text-white shadow-[0_10px_40px_rgba(255,138,26,.5)] hover:bg-[#ff9a33]">
                  <Mic size={40} /> Démarrer
                </button>
              </div>
            </div>
          ) : phase === 'connecting' ? (
            <p className="flex items-center gap-4 text-[32px] font-bold text-white/80">
              <LoaderCircle size={36} className="animate-spin" /> Awa arrive…
            </p>
          ) : (
            <div className="flex w-full flex-col justify-center gap-2">
              {question && !video && (
                <p className="truncate text-[24px] font-semibold text-white/60">
                  <Mic size={22} className="mr-2 inline -translate-y-0.5" />« {question} »
                </p>
              )}
              <p key={caption} className="awa-caption line-clamp-2 text-[38px] leading-[1.2] font-extrabold text-white">
                {caption || (mood === 'thinking' ? '…' : '')}
              </p>
            </div>
          )}
        </footer>

        {error && phase !== 'off' && <div className="absolute top-28 left-1/2 -translate-x-1/2 rounded-full bg-red-600/90 px-8 py-3 text-[22px] font-bold">{error}</div>}
      </div>
    </div>
  )
}

function Ctl({ onClick, label, active, children }: { onClick: () => void; label: string; active?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} className={`grid h-14 w-14 place-items-center rounded-full transition ${active ? 'bg-red-600 text-white' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}>
      {children}
    </button>
  )
}

function MoodPill({ mood, muted }: { mood: Mood; muted: boolean }) {
  const [label, icon, tone] =
    mood === 'speaking'
      ? ['Awa parle', <AudioLines key="i" size={26} />, 'bg-[#ff8a1a]']
      : mood === 'thinking'
        ? ['Awa réfléchit…', <Brain key="i" size={26} />, 'bg-[#7a2f6e]']
        : mood === 'hearing'
          ? ['Awa vous écoute', <Ear key="i" size={26} />, 'bg-[#12a37a]']
          : mood === 'listening'
            ? [muted ? 'Micro coupé' : 'Posez vos questions', muted ? <MicOff key="i" size={26} /> : <Mic key="i" size={26} />, muted ? 'bg-red-600' : 'bg-white/15']
            : mood === 'connecting'
              ? ['Connexion…', <LoaderCircle key="i" size={26} className="animate-spin" />, 'bg-white/15']
              : ['Awa · présentatrice de Babi Life', null, 'bg-white/10']
  return (
    <div className={`flex items-center gap-3 rounded-full px-6 py-2.5 text-[24px] font-extrabold ${tone}`}>
      {icon}
      {label}
      {mood === 'hearing' && <span className="awa-dots" />}
    </div>
  )
}

function SlideView({ s }: { s: Slide }) {
  if (s.id === 'titre')
    return (
      <div className="awa-slide absolute inset-0">
        <img src={s.pics[0].src} alt={s.pics[0].alt} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(11,14,38,.92) 0%, rgba(11,14,38,.65) 45%, rgba(11,14,38,0) 80%)' }} />
        <div className="absolute top-14 left-16 flex max-w-[680px] flex-col gap-5">
          <span className="w-fit rounded-full bg-[#ff8a1a] px-5 py-2 text-[22px] font-extrabold tracking-wider uppercase">{s.kicker}</span>
          <img src="/awa/logo.svg" alt="Babi Life" className="w-[340px]" />
          <p className="font-display text-[54px] leading-[1.05] font-extrabold">Le jeu de la vie à Abidjan</p>
          <p className="text-[28px] font-semibold text-white/70 italic">{s.en}</p>
          <ul className="flex flex-col gap-2">
            {s.points.map((p) => (
              <li key={p} className="text-[30px] font-bold text-white/90">
                {p === 'lifeinbabi.com' ? <span className="rounded-2xl bg-white px-4 py-1 text-[#0b0e26]">{p}</span> : p}
              </li>
            ))}
          </ul>
        </div>
      </div>
    )
  const tall = s.pics.filter((p) => p.tall)
  const wide = s.pics.filter((p) => !p.tall)
  const [hero, ...small] = wide
  return (
    <div className="awa-slide absolute inset-0 flex flex-col p-10">
      <div className="mb-6 flex items-end justify-between gap-6">
        <div>
          <span className="rounded-full bg-[#ff8a1a] px-4 py-1.5 text-[20px] font-extrabold tracking-wider uppercase">{s.kicker}</span>
          <h1 className="font-display mt-3 text-[68px] leading-none font-extrabold">{s.title}</h1>
          <p className="mt-2 text-[26px] font-semibold text-white/60 italic">{s.en}</p>
        </div>
        {s.id === 'jouer' && <div className="font-display rounded-3xl bg-white px-8 py-4 text-[56px] leading-none font-extrabold text-[#0b0e26] shadow-xl">lifeinbabi.com</div>}
      </div>
      <div className="flex min-h-0 flex-1 gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex min-h-0 flex-1 gap-4">
            {hero && <Pic p={hero} className="min-w-0 flex-1" />}
            {tall.map((p) => (
              <Pic key={p.src} p={p} className="aspect-[9/16] h-full shrink-0" />
            ))}
          </div>
          {small.length > 0 && (
            <div className="flex h-[150px] shrink-0 gap-4">
              {small.map((p) => (
                <Pic key={p.src} p={p} className="min-w-0 flex-1" />
              ))}
            </div>
          )}
        </div>
        <ul className="flex w-[300px] shrink-0 flex-col justify-center gap-4">
          {s.points.map((p, i) => (
            <li key={p} className="awa-point rounded-3xl bg-white/[.08] p-5 text-[26px] leading-tight font-bold" style={{ animationDelay: `${0.25 + i * 0.18}s` }}>
              <span className="mb-1 block text-[20px] font-extrabold text-[#ffb15c]">{String(i + 1).padStart(2, '0')}</span>
              {p}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function Pic({ p, className = '' }: { p: { src: string; alt: string }; className?: string }) {
  return (
    <figure className={`relative overflow-hidden rounded-3xl bg-black/30 ring-1 ring-white/10 ${className}`}>
      <img src={p.src} alt={p.alt} className="absolute inset-0 h-full w-full object-cover" />
    </figure>
  )
}

/** The 1920 × 1080 stage fitted to the window (black bands, never cut). */
function useStageScale() {
  const get = () => Math.min(window.innerWidth / 1920, window.innerHeight / 1080)
  const [s, set] = useState(get)
  useEffect(() => {
    const on = () => set(get())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return s
}

const CSS = `
@keyframes awa-in { from { opacity: 0; transform: translateY(18px) scale(.985) } to { opacity: 1; transform: none } }
@keyframes awa-point { from { opacity: 0; transform: translateX(24px) } to { opacity: 1; transform: none } }
@keyframes awa-progress { from { width: 0 } to { width: 100% } }
@keyframes awa-cap { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
@keyframes awa-dot { 0%, 100% { opacity: .25 } 50% { opacity: 1 } }
@keyframes awa-pulse { 0%, 100% { box-shadow: 0 10px 40px rgba(255,138,26,.45) } 50% { box-shadow: 0 10px 60px rgba(255,138,26,.85) } }
.awa-stage { font-family: var(--font-sans) }
.awa-slide { animation: awa-in .6s cubic-bezier(.2,.8,.2,1) both }
.awa-point { animation: awa-point .5s cubic-bezier(.2,.8,.2,1) both }
.awa-caption { animation: awa-cap .35s ease-out both }
.awa-start { animation: awa-pulse 2.4s ease-in-out infinite }
.awa-dots::after { content: '•••'; letter-spacing: 3px; animation: awa-dot 1s infinite }
@media (prefers-reduced-motion: reduce) { .awa-slide, .awa-point, .awa-caption, .awa-start { animation: none } }
`
