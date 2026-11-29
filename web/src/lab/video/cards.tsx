import { q } from './shot'

// The films' title and end cards (video.html?scene=card&kind=title|end): the Babi Life mark and name, the film's
// title, the address. CSS animations only (the virtual clock steps them with the film).
//   &title=L'espace  &sub=Nouveau dans Babi Life  &chip=NOUVEAU  &url=lifeinbabi.com  &line=…

const STARS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 37.7) % 100, y: (i * 61.3) % 100, s: 1 + (i % 3), d: (i % 7) * 0.4 }))

const css = `
@keyframes vcard-pop { 0% { transform: scale(.6); opacity: 0 } 60% { transform: scale(1.06); opacity: 1 } 100% { transform: scale(1) } }
@keyframes vcard-up { 0% { transform: translateY(18px); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes vcard-twinkle { 0%, 100% { opacity: .25 } 50% { opacity: 1 } }
@keyframes vcard-drift { 0% { transform: scale(1) } 100% { transform: scale(1.08) } }
`

export function Card() {
  const end = q.get('kind') === 'end'
  const landscape = q.get('__landscape') === '1'
  const title = q.get('title') ?? 'Babi Life'
  const sub = q.get('sub')
  const chip = q.get('chip')
  const url = q.get('url') ?? 'lifeinbabi.com'
  const line = q.get('line')
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'radial-gradient(120% 80% at 50% 110%, #ff7a00 0%, #7b2d6b 28%, #1d1a4a 55%, #0f1230 100%)' }}>
      <style>{css}</style>
      <div className="absolute inset-0" style={{ animation: 'vcard-drift 4s ease-out both' }}>
        {STARS.map((s, i) => (
          <div key={i} className="absolute rounded-full bg-white" style={{ left: `${s.x}%`, top: `${s.y * 0.7}%`, width: s.s, height: s.s, animation: `vcard-twinkle 2.4s ${s.d}s ease-in-out infinite` }} />
        ))}
      </div>
      <div className={`absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-white ${landscape ? 'gap-2' : 'gap-3'}`}>
        <img src="/pin-icon.svg" alt="" style={{ width: landscape ? 74 : 92, height: landscape ? 74 : 92, borderRadius: 22, boxShadow: '0 10px 30px rgba(0,0,0,.4)', animation: 'vcard-pop .7s ease-out both' }} />
        <div className="font-display leading-none font-extrabold" style={{ fontSize: landscape ? 44 : 46, animation: 'vcard-up .5s .25s ease-out both' }}>
          Babi Life
        </div>
        {end ? (
          <>
            {line && (
              <div className="font-display font-extrabold text-[#ffd27a]" style={{ fontSize: 22, animation: 'vcard-up .5s .45s ease-out both' }}>
                {line}
              </div>
            )}
            <div className="font-display mt-2 rounded-full bg-[#ff7a00] px-5 py-1.5 font-extrabold" style={{ fontSize: landscape ? 26 : 25, animation: 'vcard-pop .6s .6s ease-out both', boxShadow: '0 6px 22px rgba(255,122,0,.45)' }}>
              {url}
            </div>
          </>
        ) : (
          <>
            {chip && (
              <div className="font-display mt-3 rounded-full bg-[#ff7a00] px-3 py-0.5 text-[13px] font-extrabold tracking-[.18em]" style={{ animation: 'vcard-up .4s .5s ease-out both' }}>
                {chip}
              </div>
            )}
            <div className="font-display leading-none font-extrabold text-[#ffd27a]" style={{ fontSize: landscape ? 66 : 64, textShadow: '0 6px 26px rgba(0,0,0,.45)', animation: 'vcard-pop .7s .65s ease-out both' }}>
              {title}
            </div>
            {sub && (
              <div className="font-display font-bold opacity-90" style={{ fontSize: 19, animation: 'vcard-up .5s .95s ease-out both' }}>
                {sub}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
