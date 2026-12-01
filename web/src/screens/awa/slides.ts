import ids from './slides.json'

// The slides behind Awa (/awa): what `show(slide)` puts on the screen. The ids are the agent's (slides.json, read by
// scripts/awa/agent.mjs for the client tool's enum). Pictures: real shots of the game (public/awa/, the videos'
// lab at 1920 × 1080 and the screenshots of the updates), and the short videos of the home page (public/apercu/).

export type SlideId = (typeof ids)[number]['id']
export const SLIDE_IDS = ids.map((s) => s.id) as SlideId[]
export const isSlide = (s: unknown): s is SlideId => typeof s === 'string' && (SLIDE_IDS as string[]).includes(s)

export type Pic = { src: string; alt: string; /** A phone screen, standing. */ tall?: boolean }
export type Slide = {
  id: SlideId
  kicker: string
  title: string
  en: string
  pics: Pic[]
  points: string[]
  /** What the « Mode vidéo » shows as the caption, without a voice. */
  say: string
}

const A = (f: string) => `/awa/${f}.webp`

export const SLIDES: Record<SlideId, Slide> = {
  titre: {
    id: 'titre',
    kicker: 'Bienvenue au Rotaract club',
    title: 'Babi Life',
    en: 'The life game set in Abidjan',
    pics: [{ src: A('titre-plateau-soir'), alt: 'Le Plateau au coucher du soleil, en blocs' }],
    points: ['Ta vie. Ton quartier. Ton Babi.', 'Gnambro ou laté ? Le sort décide.', 'lifeinbabi.com'],
    say: 'Babi Life, le jeu de la vie à Abidjan : en 3D en blocs, sur la vraie carte, et gratuit.',
  },
  abidjan: {
    id: 'abidjan',
    kicker: '01 · Chez nous',
    title: 'Abidjan, pour de vrai',
    en: 'The real map of Abidjan and Côte d’Ivoire',
    pics: [
      { src: A('abidjan-plateau'), alt: 'Le Plateau : la tour F, la Pyramide, la cathédrale' },
      { src: A('abidjan-foule'), alt: 'Les passants d’Abidjan, en pagne et en boubou' },
      { src: A('abidjan-aeroport'), alt: 'Port-Bouët et l’aéroport Félix-Houphouët-Boigny' },
    ],
    points: ['13 communes, du Plateau à Yopougon', 'Woro-woro, gbaka, garba au maquis', 'Bouaké, Yamoussoukro, Man, Korhogo, San-Pédro…'],
    say: 'On naît dans une famille tirée au sort, à Abidjan : le Plateau, Cocody, Yopougon… On prend le gbaka, on mange un garba au maquis.',
  },
  monde: {
    id: 'monde',
    kicker: '02 · Le monde',
    title: 'Le tour du monde',
    en: 'About 300 cities in about 150 countries',
    pics: [
      { src: A('monde-carte'), alt: 'La carte du monde et les lignes d’Air Lagune' },
      { src: A('monde-ouagadougou'), alt: 'Ouagadougou, le monument des Héros nationaux' },
      { src: A('monde-paris'), alt: 'Paris, la tour Eiffel en blocs' },
      { src: A('monde-rio'), alt: 'Rio de Janeiro et son Christ' },
    ],
    points: ['~300 villes, ~150 pays', 'Air Lagune vole partout', 'Monuments en blocs, rues de chaque pays'],
    say: 'Le jeu grandit jusqu’à toute la planète : environ trois cents villes, Air Lagune, les monuments en blocs, le Velora et le Lumio.',
  },
  espace: {
    id: 'espace',
    kicker: '04 · L’espace',
    title: 'Décollage depuis Sassandra',
    en: 'Space: the Calao rocket, Station Akwaba, the Moon, Mars',
    pics: [
      { src: A('espace-decollage'), alt: 'La fusée Calao décolle de Sassandra' },
      { src: A('espace-orbite'), alt: 'La Pirogue en orbite au-dessus de la Terre' },
      { src: A('espace-lune'), alt: 'La Base Clair-de-Terre, sur la Lune' },
      { src: A('espace-mars'), alt: 'La Colonie Harmattan, sur Mars' },
    ],
    points: ['L’agence Astrélia et la fusée Calao', 'La Station Akwaba, la Lune, Mars', 'Les messages de Mars : 12 minutes'],
    say: 'L’agence Astrélia lance la fusée Calao depuis Sassandra : la Station Akwaba, la Base Clair-de-Terre sur la Lune, la Colonie Harmattan sur Mars.',
  },
  astronaute: {
    id: 'astronaute',
    kicker: '05 · Un métier',
    title: 'Devenir astronaute',
    en: 'Becoming an astronaut',
    pics: [
      { src: A('astronaute-centre'), alt: 'Le centre d’entraînement Astrélia de Sassandra' },
      { src: A('astronaute-centrifugeuse'), alt: 'L’épreuve de la centrifugeuse' },
      { src: A('astronaute-piscine'), alt: 'La piscine en flottabilité neutre' },
      { src: A('astronaute-brevet'), alt: 'Le Brevet d’astronaute dans les Papiers' },
    ],
    points: ['Le concours, la centrifugeuse, la piscine', 'Le vol parabolique, la survie en mer', 'Le Brevet, puis six jeux aux commandes'],
    say: 'Au centre de Sassandra : le concours écrit, la centrifugeuse, la piscine, la survie en mer, le vol parabolique… et le Brevet d’astronaute.',
  },
  ferme: {
    id: 'ferme',
    kicker: '06 · La terre',
    title: 'Ta ferme au village',
    en: 'Farming and livestock',
    pics: [
      { src: A('ferme-mais'), alt: 'Le maïs qui pousse sur la parcelle' },
      { src: A('ferme-cacao'), alt: 'La récolte des cabosses de cacao' },
      { src: A('ferme-karakoro'), alt: 'Le troupeau de Karakoro, au nord' },
      { src: A('ferme-gonate'), alt: 'La parcelle de Gonaté, près de Daloa' },
    ],
    points: ['Des parcelles dans de vrais villages', 'Cacao, igname, maïs, mil, karité…', 'Poules, chèvres, bœufs, la coopérative'],
    say: 'Une parcelle à Gonaté ou à Karakoro : la daba, le cacao, l’igname, les poules, les bœufs, et la vente à la coopérative.',
  },
  gens: {
    id: 'gens',
    kicker: '03 · Tout le monde',
    title: 'Les gens du monde',
    en: 'Every face of the planet',
    pics: [
      { src: A('gens-visages'), alt: 'Des visages variés, en blocs' },
      { src: A('gens-coiffures'), alt: 'Les coiffures du monde' },
      { src: A('gens-voiles'), alt: 'Le hijab et le turban sikh' },
      { src: A('gens-foule'), alt: 'Une rue de Paris et ses passants' },
    ],
    points: ['22 nouveaux teints de peau', 'Coiffures, hijab, turban sikh', 'Yeux, nez, lèvres : ton perso te ressemble'],
    say: 'Vingt-deux nouveaux teints, les coiffures du monde, le hijab, le turban, les visages : chacun peut se reconnaître.',
  },
  metiers: {
    id: 'metiers',
    kicker: '07 · Gagner sa vie',
    title: 'Les métiers et le Djai',
    en: 'Jobs, the Djai and the phone apps',
    pics: [
      { src: A('metiers-aeroport'), alt: 'Au travail à l’aéroport' },
      { src: A('metiers-jeu'), alt: 'Le jeu à l’écran : l’aéroport d’Abidjan' },
      { src: '/apercu/telephone.jpg', alt: 'Le téléphone du perso et ses applis', tall: true },
    ],
    points: ['Des dizaines de métiers, en tenue', 'Le Djai, avec des plafonds du jour', 'Waye, Gnango, Gbairai, Tikitoko…'],
    say: 'On travaille en tenue, on monte en échelon, on gagne des Djai avec des plafonds du jour, et le téléphone a ses applis aux noms inventés.',
  },
  jouer: {
    id: 'jouer',
    kicker: '08 · À toi',
    title: 'Comment jouer',
    en: 'Free, on lifeinbabi.com',
    pics: [
      { src: '/apercu/sim.jpg', alt: 'Crée ton perso', tall: true },
      { src: '/apercu/look.jpg', alt: 'Change de look', tall: true },
      { src: '/apercu/gbaka.jpg', alt: 'Monte dans le gbaka', tall: true },
    ],
    points: ['lifeinbabi.com, sur le téléphone ou l’ordi', 'L’appli Android', 'Gratuit · marques inventées · tout public'],
    say: 'Ça se joue sur lifeinbabi.com, gratuit, et dans l’appli Android. Que des marques inventées, tout public, et le respect de chaque culture.',
  },
}

/** The talk's order (the agent's prompt says the same), and the « Mode vidéo »'s. */
export const ORDER: SlideId[] = ['titre', 'abidjan', 'monde', 'gens', 'espace', 'astronaute', 'ferme', 'metiers', 'jouer']
