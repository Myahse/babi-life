import { Suspense, lazy, useEffect, useState } from 'react'
import { Beer, Banana, CircleDot, Bird, Siren, Church, Drumstick, Binoculars, Ship, Sailboat, TreePalm, Shirt, Palette, Mountain, Sprout, Scale, Hand, PartyPopper, Fish, Sparkles, GraduationCap, ShoppingCart, Trophy, Waves, Coffee, Gamepad2, Car, Swords, Joystick, X, Baby, Blocks, Footprints, Music, type LucideIcon } from 'lucide-react'
import { api } from '../lib/api'
import { haptic } from '../lib/native'
import type { ActionResult, Look } from '../lib/types'
import { IconTile } from './ui'
import { ChallengeButton } from './SharedCard'
import { SHAREABLE } from '../lib/share'
import { GESTES, gesteOf, type GesteKind } from './defi/Gestes'
import { JeuMeProvider } from './defi/jeux/me'
import { JEUX, jeuOf } from './defi/jeux/data'
import { isExamId } from './defi/jeux/exams'
import { usePremiersOpen } from '../lib/premiersPas'
import { setLifted } from '../world3d/chatFraming'
import { PvpButton } from './pvp/PvpButton'
import { pvpOfDefi } from './pvp/games'
import { EpreuveDefi, epreuveOf } from './defi/epreuves'
import { t, tx } from '../lib/i18n'
import { reactToResult } from '../avatar/expressions'

// The mini-games, each loaded the first time it's played (not with the game). The ones the duels
// between players use too (pvp/) stay as they are.
const TeaDefi = lazy(() => import('./defi/Tea').then((m) => ({ default: m.TeaDefi })))
const CoursesDefi = lazy(() => import('./defi/Courses').then((m) => ({ default: m.CoursesDefi })))
const CourseDefi = lazy(() => import('./defi/Course').then((m) => ({ default: m.CourseDefi })))
const CombatDefi = lazy(() => import('./defi/Combat').then((m) => ({ default: m.CombatDefi })))
const StormGame = lazy(() => import('../storm/Game').then((m) => ({ default: m.StormGame })))
const BillardDefi = lazy(() => import('./defi/Billard').then((m) => ({ default: m.BillardDefi })))
const MoustiquesDefi = lazy(() => import('./defi/Moustiques').then((m) => ({ default: m.MoustiquesDefi })))
const SkiDefi = lazy(() => import('./defi/Ski').then((m) => ({ default: m.SkiDefi })))
const FootDefi = lazy(() => import('./defi/Foot').then((m) => ({ default: m.FootDefi })))
const EcoleDefi = lazy(() => import('./defi/Ecole').then((m) => ({ default: m.EcoleDefi })))
const CoucouDefi = lazy(() => import('./defi/Bebe').then((m) => ({ default: m.CoucouDefi })))
const CubesDefi = lazy(() => import('./defi/Bebe').then((m) => ({ default: m.CubesDefi })))
const HochetDefi = lazy(() => import('./defi/Bebe').then((m) => ({ default: m.HochetDefi })))
const PasDefi = lazy(() => import('./defi/Bebe').then((m) => ({ default: m.PasDefi })))
const JeuDefi = lazy(() => import('./defi/jeux').then((m) => ({ default: m.JeuDefi })))
const ActionDefi = lazy(() => import('./defi/Action').then((m) => ({ default: m.ActionDefi })))
const GarbaDefi = lazy(() => import('./defi/Garba').then((m) => ({ default: m.GarbaDefi })))
const BarDefi = lazy(() => import('./defi/Bar').then((m) => ({ default: m.BarDefi })))
const DodoDefi = lazy(() => import('./defi/Reve').then((m) => ({ default: m.DodoDefi })))
const AllocoDefi = lazy(() => import('./defi/Alloco').then((m) => ({ default: m.AllocoDefi })))
const CirculationDefi = lazy(() => import('./defi/Circulation').then((m) => ({ default: m.CirculationDefi })))
const BraquageDefi = lazy(() => import('./defi/Braquage').then((m) => ({ default: m.BraquageDefi })))
const ChauvesSourisDefi = lazy(() => import('./defi/ChauvesSouris').then((m) => ({ default: m.ChauvesSourisDefi })))
// Yamoussoukro and Bouaké (the updates « yakro-vivant », « bouake-vivant »).
const BasiliqueDefi = lazy(() => import('./defi/Basilique').then((m) => ({ default: m.BasiliqueDefi })))
const CaimansDefi = lazy(() => import('./defi/Caimans').then((m) => ({ default: m.CaimansDefi })))
const SafariDefi = lazy(() => import('./defi/Safari').then((m) => ({ default: m.SafariDefi })))
// San-Pédro and Korhogo (the updates « sanpedro-vivant », « korhogo-vivant »).
const GrueCacaoDefi = lazy(() => import('./defi/GrueCacao').then((m) => ({ default: m.GrueCacaoDefi })))
const PechePirogueDefi = lazy(() => import('./defi/PechePirogue').then((m) => ({ default: m.PechePirogueDefi })))
const ForetTaiDefi = lazy(() => import('./defi/ForetTai').then((m) => ({ default: m.ForetTaiDefi })))
const TissageDefi = lazy(() => import('./defi/Tissage').then((m) => ({ default: m.TissageDefi })))
// Man and Daloa (the updates « man-vivant », « daloa-vivant »).
const PontLianesDefi = lazy(() => import('./defi/PontLianes').then((m) => ({ default: m.PontLianesDefi })))
const CacaoDefi = lazy(() => import('./defi/Cacao').then((m) => ({ default: m.CacaoDefi })))

// Les défis: while making tea at the grin, water-skiing off Île Boulay, doing
// the shopping or playing at the salle de jeux vidéo (the foot, the car race,
// the fighting game, the arcade's mosquitoes: real games there), the player
// can take it on as a little game with an action button (components/defi/*). How it's played first, the game, then the score
// out of 100 and what it earned (backend sims/defi.go: once each time, a small
// bonus, the best score kept as a record to beat).

export type DefiKind = 'the' | 'ski' | 'courses' | 'foot' | 'course' | 'combat' | 'storm' | 'billard' | 'arcade' | 'ecole' | 'coucou' | 'cubes' | 'pas' | 'hochet' | 'bagarre' | GesteKind | 'geste' | 'garba' | 'alloco' | 'bar' | 'circulation' | 'chauves' | 'basilique' | 'caimans' | 'safari' | 'grue' | 'pirogue' | 'tai' | 'tissage' | 'toile' | 'dentman' | 'lianes' | 'pesee' | 'cacao' | 'evenement' | 'braquage' | 'epreuve'
/** The baby's games (the update « bebe-jeux »). */
export const BABY_DEFIS = new Set<DefiKind>(['coucou', 'cubes', 'pas', 'hochet'])
/** The home's gestures (the update « gestes-maison »): played, the action is done. */
export const GESTE_DEFIS = new Set<DefiKind>([...(Object.keys(GESTES) as GesteKind[]), 'geste', 'garba', 'alloco', 'bar'])
/** Played over the scene (the house, the street), the picture lifted: the gestures, and the street happenings' choices. */
const OVER_SCENE = new Set<DefiKind>([...GESTE_DEFIS, 'evenement'])

/** The défi of an activity (backend sims/defi.go defiFor says the same), or null. The pousse-pousse's tea is served: no défi. */
export const defiOf = (interactionId?: string): DefiKind | null =>
  ({ 'street-grin': 'the', 'chat-grin': 'the', 'ski-boulay': 'ski', supermarche: 'courses', courses: 'courses', 'console-foot': 'foot', 'console-defi': 'foot', 'tournoi-console': 'foot', 'console-course': 'course', 'console-combat': 'combat', 'console-storm': 'storm', 'billard-maquis': 'billard', 'borne-arcade': 'arcade', 'maison-foot': 'foot', 'maison-course': 'course', 'maison-combat': 'combat', 'aller-ecole': 'ecole', coucou: 'coucou', cubes: 'cubes', 'premiers-pas': 'pas', hochet: 'hochet', 'bagarre-bebe': 'bagarre', 'eat-garba': 'garba', 'street-garba': 'garba', 'eat-alloco': 'alloco', 'street-alloco': 'alloco', 'drink-with-friends': 'bar', 'regler-circulation': 'circulation', 'chasser-chauves-souris': 'chauves', 'basilique-visite': 'basilique', 'caimans-nourrir': 'caimans', 'safari-4x4': 'safari', 'safari-pied': 'safari', 'port-grue-cacao': 'grue', 'peche-pirogue': 'pirogue', 'tai-excursion': 'tai', 'waraniene-tisser': 'tissage', 'korhogo-toile-marche': 'toile', 'dent-monter': 'dentman', 'lianes-traverser': 'lianes', 'daloa-balances': 'pesee', 'plantation-cacao': 'cacao' } as Record<string, DefiKind>)[interactionId ?? ''] ?? (interactionId?.startsWith('evt-') ? 'evenement' : interactionId?.startsWith('epreuve-') ? 'epreuve' : interactionId?.startsWith('braquer-') ? 'braquage' : gesteOf(interactionId))

/** The foot's three ways: a match, the challenge where the loser pays, the Saturday tournament. */
const footMode = (interactionId?: string) => (interactionId === 'console-defi' ? 'defi' : interactionId === 'tournoi-console' ? 'tournoi' : 'match')
const FOOT: Record<ReturnType<typeof footMode>, { title: string; button: string; how: string }> = {
  match: { title: t('Babi Foot à la console'), button: t('Jouer à Babi Foot'), how: t('Match rapide : le format (5 contre 5 au maracana ou 11 contre 11 au stade), les deux équipes, la difficulté, la durée. Ou la Coupe : huit équipes, élimination directe, un nul aux tirs au but ou au but en or.') },
  defi: { title: t('Le défi du quartier'), button: t('Jouer le défi'), how: t('Contre le caïd du quartier : gagné, il te paie ta mise ; perdu, tu paies.') },
  tournoi: { title: t('Le tournoi du samedi'), button: t('Jouer le tournoi'), how: t('Quart, demi, finale, chaque équipe plus forte que la précédente ; un nul se joue au but en or. La coupe : 2 000 Djai ; la finale : 800. Un tournoi par jour.') },
}

// The home's gestures: played over the house, the Sim seen making each one.
const DODO_HOW = [t('Fais le lit, brosse-toi les dents, éteins la lumière, couche-toi : quelques flèches, et tu vois ton perso le faire.'), t('Puis tu rêves, sur un matelas volant au-dessus d’Abidjan : touche pour monter, lâche pour descendre, attrape les étoiles (un mouton en vaut deux).'), t('Les cauchemars (le moustique géant, la facture de la CIE, le maître et sa chicotte) te font perdre des étoiles ; trois, et tu te réveilles.')]
const GESTE_HOW = [t('Chaque étape est une combinaison de flèches : enchaîne-les avant la fin du temps.'), t('Chaque flèche juste, ton perso fait le geste. Une erreur, et la combinaison recommence.'), t('La dernière étape faite, c’est fait : pas besoin d’attendre.')]
const DEFIS: Record<DefiKind, { title: string; button: string; icon: LucideIcon; colors: [string, string]; how: string[]; bg: string }> = {
  garba: {
    title: t('Le garba'),
    button: t('Manger ton garba'),
    icon: Fish,
    colors: ['#ffa94d', '#e8590c'],
    how: [t('La tantie annonce un poisson : pioche-le dans l’huile avant les mains des autres clients.'), t('Puis mange à la main : prends une pincée d’attiéké, ou tiens « Pommer » et lâche dans le vert pour une grosse boule.'), t('L’attiéké ne passe pas facilement : surveille ta gorge et bois de l’eau, sinon tu t’étouffes.')],
    bg: 'transparent',
  },
  alloco: {
    title: t('L’alloco'),
    button: t('Prendre ton alloco'),
    icon: Banana,
    colors: ['#ffd43b', '#f08c00'],
    how: [t('Avec un œuf ? 100 Djai de plus.'), t('La tantie verse l’alloco : glisse le papier dessous et attrape tout.'), t('Avec l’œuf : écaille-le, chaque morceau de coquille.')],
    bg: 'transparent',
  },
  bar: {
    title: t('Le pot au maquis'),
    button: t('S’asseoir à la table'),
    icon: Beer,
    colors: ['#ffd166', '#e8a400'],
    how: [t('Tiens « Boire » : ton perso boit, l’ambiance monte… et l’alcool aussi. Trop longtemps d’un coup, tu t’étrangles.'), t('Le verre vide, tiens « Verser » (une tournée, 500 Djai) : la bouteille penche de plus en plus, trop vite ça mousse partout. « Billets » : lance l’argent, la table s’enflamme (payé).'), t('Surveille l’alcool, bois de l’eau : au trait rouge, tu es soûl et la soirée finit mal. « Se lever » quand l’ambiance est au top.')],
    bg: 'transparent',
  },
  circulation: {
    title: t('Régler la circulation'),
    button: t('Prendre le sifflet'),
    icon: Hand,
    colors: ['#ffd54f', '#ffa000'],
    how: [t('Tu es au carrefour, le sifflet et les gants blancs : les voitures de l’embouteillage attendent sur les quatre côtés.'), t('Touche pour changer de sens (ou glisse ◀ ▶, ▲ ▼) : une file s’arrête, l’autre passe. Attends que le carrefour soit vide, sinon ça freine à mort et ça klaxonne.'), t('Ne fais pas trop attendre une file. Vite et sans frayeur : le bouchon se vide pour tout le quartier.')],
    bg: 'linear-gradient(#1b2a3a, #0f1230)',
  },
  chauves: {
    title: t('Faire fuir les chauves-souris'),
    button: t('Prendre le lance-pierre'),
    icon: Bird,
    colors: ['#8ce99a', '#2f9e44'],
    how: [t('Sous les grands arbres du Plateau, les chauves-souris dorment, accrochées aux branches. Tu as le lance-pierre et un sac de boulettes d’argile.'), t('Pose le doigt sur les arbres, l’élastique se tend ; glisse pour viser, lâche : une boulette dans l’arbre, et elles s’envolent en criant (ou vise, et « Tirer ! »). On les fait fuir, on ne leur fait pas de mal.'), t('Dégage le plus d’arbres avant la fin du temps : chaque arbre dégagé rapporte quelques Djai.')],
    bg: 'linear-gradient(#9fd0f0, #3a6b3f)',
  },
  // Yamoussoukro and Bouaké (the updates « yakro-vivant », « bouake-vivant », backend game/villes.go).
  basilique: {
    title: t('La basilique avec le guide'),
    button: t('Suivre le guide'),
    icon: Church,
    colors: ['#74c0fc', '#1c7ed6'],
    how: [t('Sous la coupole de Notre-Dame de la Paix, le guide te parle des grands vitraux tout autour de la nef.'), t('Glisse pour tourner dans la nef, touche le vitrail qu’il décrit avant qu’il passe au suivant.'), t('Du premier coup et vite, c’est le mieux. Il y en a un célèbre : Félix Houphouët-Boigny à genoux parmi les apôtres.')],
    bg: 'linear-gradient(#1b1b22, #16357a)',
  },
  caimans: {
    title: t('Nourrir les caïmans sacrés'),
    button: t('Prendre le poulet'),
    icon: Drumstick,
    colors: ['#a9e34b', '#5c940d'],
    how: [t('Derrière la barrière du lac du palais, un poulet dans la main ; en bas de la rive, les caïmans sacrés.'), t('Pose le doigt sur le lac : la force monte et descend. Glisse pour viser le caïman qui ouvre la gueule, lâche au bon moment.'), t('Dans la gueule, de loin : c’est le mieux. Trop court sur la rive, un caïman sort vers toi : le gardien siffle !')],
    bg: 'linear-gradient(#f6c58a, #3f7a72)',
  },
  safari: {
    title: t('Le safari de la N’Zi'),
    button: t('Monter dans le 4x4'),
    icon: Binoculars,
    colors: ['#ffd43b', '#b5653a'],
    how: [t('Le 4x4 roule sur la piste à travers la savane ; à pied, tu suis le pisteur.'), t('Le guide annonce ce qu’il voit : glisse pour tourner la tête, « Photo ! » quand l’animal est dans le cadre.'), t('Bien cadré et de près, c’est une belle photo. Chaque espèce compte une fois : éléphants, buffles, kobs, singes, hippopotames.')],
    bg: 'linear-gradient(#f2d39a, #b7a35c)',
  },
  // San-Pédro and Korhogo (the updates « sanpedro-vivant », « korhogo-vivant », backend game/villes2.go).
  grue: {
    title: t('La grue du port'),
    button: t('Monter dans la cabine'),
    icon: Ship,
    colors: ['#ffd43b', '#f08c00'],
    how: [t('Au premier port de cacao du monde, une élingue de sacs de jute pend sous le chariot de ta grue ; le cargo attend, sa cale ouverte.'), t('Glisse pour faire rouler le chariot : la charge se balance, un petit geste dans l’autre sens la calme. Tiens « Descendre » au-dessus de la cale.'), t('Bien au milieu et sans balancer, c’est propre ; contre le bord, un sac se déchire.')],
    bg: 'linear-gradient(#9fd0f0, #e9d6a8)',
  },
  pirogue: {
    title: t('La pêche en pirogue'),
    button: t('Monter dans la pirogue'),
    icon: Sailboat,
    colors: ['#74c0fc', '#1c7ed6'],
    how: [t('À l’aube, la grande pirogue peinte sort du port de pêche ; l’équipage coupe le moteur au-dessus des bancs de sardinelles.'), t('Pose le doigt sur la mer : la force monte et descend. Glisse pour viser, lâche : l’épervier s’ouvre et tombe sur le banc.'), t('Les bancs nagent et fuient les éclaboussures : vise devant eux, là où plongent les mouettes.')],
    bg: 'linear-gradient(#f7b27a, #9fc8e0)',
  },
  tai: {
    title: t('Une journée à Taï'),
    button: t('Suivre le pisteur'),
    icon: TreePalm,
    colors: ['#8ce99a', '#2b8a3e'],
    how: [t('Le parc national de Taï, une des dernières grandes forêts d’Afrique de l’Ouest. Le pisteur de Djouroutou marche devant, sans un bruit.'), t('Glisse pour tourner la tête, « Photo ! » quand l’animal est dans le cadre. Un geste brusque fait craquer les feuilles : tout le monde se retourne. Quand le pisteur lève la main, ne bouge plus.'), t('Les chimpanzés de Taï cassent des noix avec des pierres : c’est la photo de ta vie. Et au ruisseau, peut-être, l’hippopotame pygmée.')],
    bg: 'linear-gradient(#6f8f6a, #2f4a2a)',
  },
  tissage: {
    title: t('Le métier de Waraniéné'),
    button: t('S’asseoir au métier'),
    icon: Shirt,
    colors: ['#a5d8ff', '#24386e'],
    how: [t('Sous le hangar des tisserands, le métier étroit : la chaîne court loin devant jusqu’à sa pierre, les pédales sont sous tes orteils.'), t('Sur le temps du balafon, trois gestes : la pédale ouvre les fils, la navette passe, on tasse. Dans l’ordre, et en rythme.'), t('Douze duites bien serrées, et les carreaux indigo et blancs apparaissent.')],
    bg: 'linear-gradient(#f6d9a8, #c98f5a)',
  },
  toile: {
    title: t('La vraie toile de Korhogo'),
    button: t('Regarder les toiles'),
    icon: Palette,
    colors: ['#ffc078', '#a0522d'],
    how: [t('Au grand marché, deux toiles peintes au même prix : la vraie, des peintres de Fakaha, et la copie d’un copieur pressé.'), t('Touche chaque faute du copieur : une figure qui manque, une à l’envers, la mauvaise encre, une tache de trop, le bord cassé.'), t('Une fausse touche te coûte quelques secondes. Trouve les cinq, et le vendeur baisse le prix.')],
    bg: '#6b4423',
  },
  // Man and Daloa (the updates « man-vivant », « daloa-vivant », backend game/villes3.go).
  dentman: {
    title: t('La Dent de Man'),
    button: t('Suivre le guide'),
    icon: Mountain,
    colors: ['#a9e34b', '#5c940d'],
    how: [t('La Dent de Man, la dent de roche au-dessus de la ville : le chemin dans le café et la forêt, puis le rocher, à mains nues.'), t('Grimpe prise après prise, sans lâcher, jusqu’au sommet.'), t('En haut, Man sous la brume, à tes pieds.')],
    bg: 'linear-gradient(#b9d7c9, #4f7a33)',
  },
  lianes: {
    title: t('Le pont de lianes'),
    button: t('Traverser'),
    icon: Footprints,
    colors: ['#8ce99a', '#5c4e24'],
    how: [t('À Lieupleu, près de Danané, le pont de lianes tissé par les initiés du village pend entre deux grands arbres, au-dessus de la rivière.'), t('Tiens « Avancer » pour marcher derrière le guide. Le pont se balance, plus fort au milieu : glisse le doigt de l’autre côté pour te pencher contre lui.'), t('Garde la barre au vert : trop penché·e trop longtemps, tu glisses et tu t’accroches aux lianes.')],
    bg: 'linear-gradient(#b9d7c9, #5f8f6a)',
  },
  pesee: {
    title: t('Les balances du cacao'),
    button: t('Regarder les pesées'),
    icon: Scale,
    colors: ['#ffc078', '#7a3b1a'],
    how: [t('Au grand marché de Daloa, les pisteurs pèsent les sacs des planteurs.'), t('Pour chaque pesée, dis si la balance est juste ou truquée.'), t('Une balance truquée vole le planteur : ne la laisse pas passer.')],
    bg: '#5e3a1e',
  },
  cacao: {
    title: t('La récolte du cacao'),
    button: t('Aller à la plantation'),
    icon: Sprout,
    colors: ['#e8b81a', '#5c9e31'],
    how: [t('Dans la boucle du cacao, les cabosses poussent sur le tronc : vertes, pas encore ; jaunes ou orange, elles sont mûres ; trop attendu, elles noircissent.'), t('Touche les mûres pour les couper, jamais les vertes.'), t('Puis l’écabossage : sur le bois, frappe quand la lame est au milieu de la cabosse, sans couper les fèves.')],
    bg: 'linear-gradient(#a8c79a, #4f6f3a)',
  },
  // A robbery (the update « braquages », backend game/braquage.go): the getaway, at a bank the vault first.
  braquage: {
    title: t('Le braquage'),
    button: t('Lancer le braquage'),
    icon: Siren,
    colors: ['#ff8787', '#c92a2a'],
    how: [t('À la caisse : la fuite. Cours dans les rues, ramasse les billets tombés, évite les menottes.'), t('À la banque : le coffre d’abord (la molette au bon moment), puis la fuite.'), t('Bien joué, la police a moins de chances de t’attraper. Mais ça dépend aussi du lieu, de l’heure, du commissariat le plus proche et de ton casier : attrapé·e, c’est la prison, l’amende et le casier.')],
    bg: 'linear-gradient(#1a1b2e, #5c0a0a)',
  },
  // A street happening's choice (the update « evenements-joues »): its own game (jeux/configs/evenements.ts).
  // A story's épreuve (backend game/epreuves.go): its title, its how and its game from defi/epreuves.
  epreuve: { title: t('L’épreuve'), button: t('Jouer l’épreuve'), icon: Trophy, colors: ['#ffd43b', '#e8590c'], how: [], bg: '#141416' },
  evenement: { title: t('L’événement'), button: t('Jouer'), icon: PartyPopper, colors: ['#ffd54f', '#ffa000'], how: [t('Bien joué, ça fait plus de bien (et ça rapporte plus) ; mal joué, gare à la mésaventure.')], bg: 'transparent' },
  geste: { title: t('L’action'), button: t('Jouer l’action'), icon: Sparkles, colors: ['#ffc233', '#e09a00'], how: GESTE_HOW, bg: 'transparent' },
  ...(Object.fromEntries(Object.entries(GESTES).map(([k, g]) => [k, { ...g, how: k === 'dodo' ? DODO_HOW : GESTE_HOW, bg: 'transparent' }])) as Record<GesteKind, { title: string; button: string; icon: LucideIcon; colors: [string, string]; how: string[]; bg: string }>),
  the: {
    title: t('Le thé du grin'),
    button: t('Défi : fais le thé'),
    icon: Coffee,
    colors: ['#ff9a3c', '#c8641e'],
    how: [t('Ton doigt tient la théière : pose-le, le thé coule ; monte-le, la théière monte avec.'), t('Versé de haut, ça mousse… mais le filet est dur à garder dans le petit verre, et trop haut, ça éclabousse.'), t("Remplis jusqu'au trait et sers. Trois verres, comme au grin.")],
    bg: 'linear-gradient(#141735, #2a1c2c)',
  },
  ski: {
    title: t('Le slalom de Boulay'),
    button: t('Défi : le slalom'),
    icon: Waves,
    colors: ['#3ba7ff', '#1c6fd6'],
    how: [t('Glisse le pouce sur l’eau (ou tiens ◀ ▶) : le skieur se déporte d’autant derrière le bateau.'), t("Passe chaque bouée par l'extérieur."), t('Aux tremplins : reviens au milieu et touche « Sauter » (ou tape l’eau) juste avant.')],
    bg: 'transparent',
  },
  foot: {
    title: t('Le foot à la console'),
    button: t('Jouer le match'),
    icon: Gamepad2,
    colors: ['#ff9a3c', '#e8590c'],
    how: [t("Le stick à gauche fait courir ton joueur, « Sprint » tenu le fait accélérer (il s'essouffle)."), t('« Passe », « Profondeur », « Centre », « Crochet » ; « Tir » tenu charge la frappe, le stick vise.'), t("Sans le ballon : « Changer » de joueur, « Tacle » pour le reprendre. L'arbitre siffle les fautes.")],
    bg: '#0b1a10',
  },
  course: {
    title: t('La course à deux'),
    button: t('Jouer la course'),
    icon: Car,
    colors: ['#4dabf7', '#1c7ed6'],
    how: [t('La voiture accélère toute seule : ◀ ▶ pour tourner, « Frein » avant les virages serrés.'), t("Frein tenu en tournant vite : tu dérapes ; lâche, c'est le mini-turbo. Les murs et les voitures te ralentissent."), t("Frôle les woro-woros et les gbakas, suis l'autre de près : ta jauge de « Nitro » se remplit. Deux tours pour gagner.")],
    bg: '#0d1b2a',
  },
  combat: {
    title: t('Le combat de rue'),
    button: t('Jouer le combat'),
    icon: Swords,
    colors: ['#ff6b6b', '#c92a2a'],
    how: [t("◀ ▶ pour bouger (deux fois vite : un pas rapide), ▲ pour sauter, ▼ pour t'accroupir."), t('« Poing » trois fois : jab, direct, uppercut. « Pied » : le coup de pied haut ; avec ▼ : le balayage.'), t('« Garde » tenue pare (accroupi pour les coups bas). Garde + Poing tout près : la saisie. Jauge pleine : « Super ». Deux rounds pour gagner.')],
    bg: '#120d24',
  },
  // Adjamé Storm 4 (the update « combat-arene »): the fighting game in 3D, its own game (storm/).
  storm: {
    title: 'Adjamé Storm 4',
    button: t('Lancer Adjamé Storm 4'),
    icon: Swords,
    colors: ['#ff3d7f', '#7048e8'],
    how: [t('Ton Sim ou un combattant d’Abidjan, contre l’ordinateur, toute l’échelle, ou un joueur en ligne.'), t('Cours partout dans l’arène, tourne autour de l’adversaire, fonce sur lui (« Rush »), saute, enchaîne « Attaque » jusqu’au coup qui l’envoie voler.'), t('« Garde » pare, « Esquive » roule et te sort d’une série. Jauge pleine : le « Spécial » de ton combattant. Deux rounds pour gagner.')],
    bg: '#120d24',
  },
  billard: {
    title: t('Le billard américain'),
    button: t('Jouer au billard'),
    icon: CircleDot,
    colors: ['#2fb36b', '#0f5e39'],
    how: [t('Touche la table pour viser (‹ › pour affiner) : la ligne montre où la blanche touche la première bille.'), t('Règle la force, puis « Tirer ». Rentre ta famille, les pleines ou les rayées (la première bille rentrée la donne), puis la noire.'), t('Faute (la blanche dans un trou, la mauvaise bille touchée) : l’autre a la bille en main. La noire rentrée trop tôt, c’est perdu.')],
    bg: '#0b2a1b',
  },
  arcade: {
    title: t('Moustiques !'),
    button: t('Jouer à la borne'),
    icon: Joystick,
    colors: ['#b197fc', '#7048e8'],
    how: [t('Glisse le doigt : la bombe PAF suit, et tire toute seule.'), t('Les moustiques tigres prennent trois coups. Attrape la spirale verte : tir triple.'), t("Trois piqûres et c'est fini. À 45 secondes, le Gros Moustique arrive.")],
    bg: '#070a1c',
  },
  ecole: {
    title: t('La leçon du maître'),
    button: t('Lever la main'),
    icon: GraduationCap,
    colors: ['#4dabf7', '#1864ab'],
    how: [t('Le maître pose six questions à la classe : calcul, français, la Côte d’Ivoire…'), t('Lève la main : touche la bonne réponse parmi les trois.'), t('Beaucoup de bonnes réponses : le maître te félicite, et ça compte pour le bac.')],
    bg: 'linear-gradient(#1b3a2c, #0f2219)',
  },
  coucou: {
    title: t('Coucou-caché'),
    button: t('Jouer à coucou-caché'),
    icon: Baby,
    colors: ['#ff8fb1', '#e64980'],
    how: [t('Maman cache son visage dans ses mains.'), t('Quand elle les ouvre (« Coucou ! »), touche « Rire » le plus vite possible.'), t('Trop tôt, ça ne compte pas. Six fois.')],
    bg: 'linear-gradient(#ffb3c8, #e64980)',
  },
  cubes: {
    title: t('La tour de cubes'),
    button: t('Jouer aux cubes'),
    icon: Blocks,
    colors: ['#4dabf7', '#1c7ed6'],
    how: [t('Le cube glisse d’un côté à l’autre : touche pour le lâcher.'), t('Ce qui dépasse du cube du dessous tombe : le suivant est plus petit.'), t('Huit cubes, la tour la plus large possible.')],
    bg: 'linear-gradient(#74c0fc, #1c7ed6)',
  },
  pas: {
    title: t('Les premiers pas'),
    button: t('Faire ses premiers pas'),
    icon: Footprints,
    colors: ['#69db7c', '#2f9e44'],
    how: [t('Bébé marche vers papa, mais ça tangue !'), t('Garde l’aiguille dans le vert : tiens « Pencher » du côté opposé.'), t('Trop penché, boum, on tombe et on se relève. Vite et sans tomber : le meilleur score.')],
    bg: 'linear-gradient(#8ce99a, #2f9e44)',
  },
  hochet: {
    title: t('Le hochet en rythme'),
    button: t('Secouer en rythme'),
    icon: Music,
    colors: ['#b197fc', '#7048e8'],
    how: [t('Un cercle se resserre sur l’anneau jaune, à chaque temps.'), t('Secoue le hochet pile quand il le touche.'), t('Douze temps : parfait, bien, presque… ou raté.')],
    bg: 'linear-gradient(#4b2e83, #2b1d4a)',
  },
  bagarre: {
    title: t('La bagarre de bébés'),
    button: t('Se bagarrer !'),
    icon: Swords,
    colors: ['#ff8fb1', '#e64980'],
    how: [t('Le cousin veut ton jouet : défends-le ! Les mêmes coups que le combat de rue, en tout petit.'), t('◀ ▶ pour avancer à quatre pattes… enfin presque. « Poing » : les petites tapes ; « Pied » : le coup de pied de bébé.'), t('« Garde » tenue pare. Jauge pleine : la « Colère de bébé ». Deux rounds pour garder le jouet.')],
    bg: '#2a1838',
  },
  courses: {
    title: t('La liste de courses'),
    button: t('Défi : la liste'),
    icon: ShoppingCart,
    colors: ['#00b86b', '#00894f'],
    how: [t('Les rayons défilent : touche ce qui est sur ta liste pour le mettre au panier.'), t("Pas d'achat en trop : chaque erreur coûte 2 secondes."), t('Tout trouvé, et vite : tu économises sur tes courses.')],
    bg: 'linear-gradient(#1b1f4b, #0f1230)',
  },
}

/** The games the phone's « Jeux » plays for practice, without network too (the ski brings its own lagoon, SkiDefi). */
export const PRACTICE: DefiKind[] = ['foot', 'course', 'combat', 'storm', 'ski', 'billard', 'arcade', 'the', 'courses']
/** A défi's name, icon and colours, for a list. */
export const defiLook = (kind: DefiKind) => ({ title: DEFIS[kind].title, icon: DEFIS[kind].icon, colors: DEFIS[kind].colors })

/** The défi to take on during the activity: a gold button under its card. */
export function DefiButton({ kind, interactionId, onClick, better }: { kind: DefiKind; interactionId?: string; onClick: () => void; /** Left to play by itself (le mode vie): its game, for a better result. */ better?: boolean }) {
  return (
    <button className="btn animate-pop mt-2 w-full !bg-[#ffc233] !py-2.5 !text-sm !text-[#16161c] shadow-[0_4px_0_#e09a00]" onClick={onClick}>
      <Trophy size={17} strokeWidth={2.6} /> {better ? t('Jouer pour un meilleur résultat') : kind === 'foot' ? FOOT[footMode(interactionId)].button : DEFIS[kind].button}
    </button>
  )
}

const stars = (score: number) => (score >= 85 ? 3 : score >= 50 ? 2 : score >= 15 ? 1 : 0)

/** The défi: how it's played, the game, the score and what it earned. */
export function DefiSheet({ kind, act, career, simId, big, older, interactionId, practice, send, challenge, me, onResult, onClose }: { /** Any action played as gestures: which (its name is the title, its icon its kind). */ act?: { id: string; label: string; icon: string }; /** At work: the career (its own game). */ career?: string; /** At school, a teenager: the harder questions. */ older?: boolean; kind: DefiKind; simId: string; /** The player's Sim, to play as itself (the fight; the foot's career: its money, its commune). */ me?: { look: Look; gender: 'femme' | 'homme'; money?: number; homeCommune?: string; /** Its family: the baby's maman and papa (avatar/Family). */ family?: string }; /** Something bought along the way (a signing in the foot's career): the server's answer, applied to the Sim. */ onResult?: (r: ActionResult) => void; /** The shopping at the supermarket: the longer list. */ big?: boolean; /** The activity it's played during (the foot's match, challenge or tournament). */ interactionId?: string; /** Played from the phone's « Jeux », for practice: nothing sent, nothing earned. */ practice?: boolean; /** The score sent: the server's answer (applied to the Sim), or null if it failed. */ send?: (score: number, extra?: string) => Promise<ActionResult | null>; /** Taken on from someone's score (a message, a link): played for the fun of it, nothing sent. */ challenge?: { score: number; from: string }; onClose: () => void }) {
  const mode = footMode(challenge ? undefined : interactionId)
  const ep = kind === 'epreuve' ? epreuveOf(interactionId) : undefined
  const d = ep ? { ...DEFIS.epreuve, title: ep.title, how: ep.how, bg: ep.bg } : kind === 'foot' ? { ...DEFIS.foot, title: FOOT[mode].title, how: [...DEFIS.foot.how, FOOT[mode].how] } : (kind === 'geste' || kind === 'evenement') && act ? (() => { const j = jeuOf(act, career); return { ...DEFIS[kind], title: j.title, how: kind === 'evenement' ? [j.how, ...DEFIS.evenement.how] : [j.how] } })() : DEFIS[kind]
  const [phase, setPhase] = useState<'intro' | 'play' | 'result'>('intro')
  // « premiers-pas-clairs »: the arrows said before (none for an exam: straight to its questions); closed, the action goes on.
  const premiers = usePremiersOpen()
  const exam = isExamId(act?.id ?? interactionId)
  const arrows = premiers && (kind === 'geste' || (kind in GESTES && kind !== 'dodo')) && !exam ? (kind === 'geste' ? (act ? jeuOf(act, career) : null) : (JEUX[`home:${kind}`] ?? null)) : undefined
  const goesOn = premiers && GESTE_DEFIS.has(kind) && !exam && !practice && !challenge
  const [best, setBest] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [said, setSaid] = useState<string | null>(null)
  // The fight and the race: their opponent chosen, the match on (the close button moves out of the bars' way).
  const [inMatch, setInMatch] = useState(false)
  useEffect(() => {
    void api
      .defis(simId)
      // (A street happening's choices are each their own game: no one record across them.)
      .then((r) => setBest(kind === 'evenement' || kind === 'epreuve' ? 0 : (r.best[kind] ?? 0)))
      .catch(() => setBest(0))
  }, [simId, kind])
  const end = async (s: number, extra?: string) => {
    if (s >= 50) haptic('success')
    // The player's Sim takes it on its face (avatar/expressions.ts): proud, a laugh, or disappointed.
    reactToResult('me', s >= 85 ? 'bigwin' : s >= 50 ? 'won' : s >= 30 ? 'ok' : 'lost', 6000)
    setScore(s)
    setPhase('result')
    if (practice) return setSaid(best && s > best ? t('Nouveau record d’entraînement ! Le vrai défi se joue sur place (la salle de jeux, le grin, le supermarché).') : t('Entraînement : rien n’est envoyé. Le vrai défi se joue sur place, et il rapporte.'))
    if (challenge) return setSaid(s > challenge.score ? t('Tu as battu {from} ({score}) ! Renvoie-lui ton score.', { from: challenge.from, score: challenge.score }) : s === challenge.score ? t('Égalité avec {from} : {s} partout !', { from: challenge.from, s }) : t('{from} reste devant avec {score}. Retente !', { from: challenge.from, score: challenge.score }))
    const r = await send?.(s, extra)
    setSaid(r?.outcome.text.replace(/^Défi \d+\/100\. /, '') ?? null)
  }
  const ski = kind === 'ski'
  // Played over the scene (the house, the maquis): the picture lifted so the Sim is seen above the game.
  useEffect(() => {
    if (!OVER_SCENE.has(kind) || practice || challenge) return
    setLifted(true)
    return () => setLifted(false)
  }, [kind, practice, challenge])
  // Over the scene (the lagoon, the house): the intro dims it, the game leaves it seen.
  const over = ski || OVER_SCENE.has(kind)
  const n = stars(score)
  // On a computer, Échap leaves the game (nothing sent: it can be played again later).
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  return (
    <div className="absolute inset-0 z-50 flex flex-col" style={{ background: phase === 'play' || !over ? d.bg : 'rgba(15,18,48,0.35)' }}>
      {phase === 'play' && (
        <Suspense fallback={<div className="flex flex-1 items-center justify-center"><span className="h-10 w-10 animate-spin rounded-full border-4 border-white border-t-transparent" /></div>}>
        {kind === 'the' ? (
          <TeaDefi onEnd={(s) => void end(s)} />
        ) : kind === 'courses' ? (
          <CoursesDefi big={!!big} onEnd={(s) => void end(s)} />
        ) : kind === 'foot' ? (
          <FootDefi mode={mode} me={me} simId={simId} onResult={onResult} onQuit={onClose} onEnd={(s) => void end(s)} />
        ) : kind === 'course' ? (
          <CourseDefi onStart={setInMatch} onEnd={(s) => void end(s)} />
        ) : kind === 'combat' || kind === 'bagarre' ? (
          <CombatDefi me={me} baby={kind === 'bagarre'} onStart={setInMatch} onEnd={(s) => void end(s)} />
        ) : kind === 'storm' ? (
          <StormGame me={me} onStart={setInMatch} onEnd={(s) => void end(s)} />
        ) : kind === 'billard' ? (
          <BillardDefi onStart={setInMatch} onEnd={(s) => void end(s)} />
        ) : kind === 'arcade' ? (
          <MoustiquesDefi onEnd={(s) => void end(s)} />
        ) : kind === 'ecole' ? (
          <EcoleDefi older={!!older} me={me} onEnd={(s) => void end(s)} />
        ) : kind === 'coucou' ? (
          <CoucouDefi me={me} onEnd={(s) => void end(s)} />
        ) : kind === 'cubes' ? (
          <CubesDefi me={me} onEnd={(s) => void end(s)} />
        ) : kind === 'pas' ? (
          <PasDefi me={me} onEnd={(s) => void end(s)} />
        ) : kind === 'hochet' ? (
          <HochetDefi me={me} onEnd={(s) => void end(s)} />
        ) : kind === 'dodo' ? (
          <DodoDefi nap={interactionId === 'nap'} look={me?.look} gender={me?.gender} onEnd={(s) => void end(s)} />
        ) : kind === 'bar' ? (
          <BarDefi money={me?.money ?? 0} onEnd={(s, extra) => void end(s, extra)} />
        ) : kind === 'garba' ? (
          <GarbaDefi onEnd={(s) => void end(s)} />
        ) : kind === 'circulation' ? (
          <CirculationDefi onEnd={(s) => void end(s)} />
        ) : kind === 'chauves' ? (
          <JeuMeProvider me={me}>
            <ChauvesSourisDefi onEnd={(s) => void end(s)} />
          </JeuMeProvider>
        ) : kind === 'basilique' ? (
          <JeuMeProvider me={me}>
            <BasiliqueDefi onEnd={(s) => void end(s)} />
          </JeuMeProvider>
        ) : kind === 'caimans' ? (
          <JeuMeProvider me={me}>
            <CaimansDefi onEnd={(s) => void end(s)} />
          </JeuMeProvider>
        ) : kind === 'safari' ? (
          <SafariDefi mode={interactionId === 'safari-pied' ? 'pied' : '4x4'} onEnd={(s) => void end(s)} />
        ) : kind === 'grue' || kind === 'pirogue' || kind === 'tissage' ? (
          <JeuMeProvider me={me}>{kind === 'grue' ? <GrueCacaoDefi onEnd={(s) => void end(s)} /> : kind === 'pirogue' ? <PechePirogueDefi onEnd={(s) => void end(s)} /> : <TissageDefi onEnd={(s) => void end(s)} />}</JeuMeProvider>
        ) : kind === 'tai' ? (
          <ForetTaiDefi onEnd={(s) => void end(s)} />
        ) : kind === 'lianes' || kind === 'cacao' ? (
          <JeuMeProvider me={me}>{kind === 'lianes' ? <PontLianesDefi onEnd={(s) => void end(s)} /> : <CacaoDefi onEnd={(s) => void end(s)} />}</JeuMeProvider>
        ) : kind === 'dentman' || kind === 'pesee' ? (
          // The stories « Le défi de la Dent de Man » and « Le cacao de Daloa »'s épreuves, played there for real.
          <EpreuveDefi interactionId={kind === 'dentman' ? 'epreuve-dent-de-man' : 'epreuve-cacao-daloa'} me={me} onEnd={(s) => void end(s)} />
        ) : kind === 'toile' ? (
          // The story « La fausse toile de Korhogo »'s épreuve, played at the market for real.
          <EpreuveDefi interactionId="epreuve-toile-korhogo" me={me} onEnd={(s) => void end(s)} />
        ) : kind === 'evenement' && act ? (
          <JeuDefi act={act} me={me} onEnd={(s) => void end(s)} />
        ) : kind === 'alloco' ? (
          <AllocoDefi onEnd={(s, egg) => void end(s, egg ? 'oeuf' : undefined)} />
        ) : GESTE_DEFIS.has(kind) ? (
          <ActionDefi kind={kind as GesteKind | 'geste'} act={act} career={career} look={me?.look} gender={me?.gender} onEnd={(s, x) => void end(s, x)} />
        ) : kind === 'epreuve' ? (
          <EpreuveDefi interactionId={interactionId} me={me} onEnd={(s) => void end(s)} />
        ) : kind === 'braquage' ? (
          <BraquageDefi bank={interactionId === 'braquer-banque'} onEnd={(s) => void end(s)} />
        ) : (
          <SkiDefi onEnd={(s) => void end(s)} lagoon={practice} me={me} />
        )}
        </Suspense>
      )}
      {/* Left halfway: nothing sent, the défi can be taken on again */}
      {phase === 'play' && kind !== 'foot' && (
        <button className={`absolute right-2 z-20 grid h-8 w-8 place-items-center rounded-full bg-black/45 text-white ${inMatch && (kind === 'combat' || kind === 'bagarre' || kind === 'storm') ? 'top-[96px]' : inMatch && kind === 'course' ? 'top-[150px]' : 'top-12'}`} onClick={onClose} aria-label={t('Quitter la partie')}>
          <X size={17} strokeWidth={2.6} />
        </button>
      )}
      {phase === 'intro' && (
        <div className={`flex flex-1 flex-col p-4 ${ski ? 'justify-end' : 'justify-center'}`}>
          <div className="card animate-pop mx-auto w-full max-w-[380px] p-4">
            <div className="flex items-center gap-3">
              <IconTile icon={d.icon} colors={d.colors} size={48} />
              <div className="min-w-0 flex-1 leading-tight">
                <div className="label">{t('Défi')}</div>
                <div className="font-display text-[19px] font-extrabold">{d.title}</div>
              </div>
              {!!best && (
                <span className="flex items-center gap-1 rounded-full bg-[#fff3c4] px-2.5 py-1 text-[12px] font-extrabold text-[#a06a00]">
                  <Trophy size={13} /> {best}
                </span>
              )}
            </div>
            {challenge && (
              <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#fff3c4] px-3 py-2 text-[13px] leading-snug font-extrabold text-[#7a5200]">
                <Trophy size={16} className="shrink-0" /> {tx('{from} a fait {score}/100. À toi de faire mieux !', { from: challenge.from, score: challenge.score })}
              </div>
            )}
            <ol className="mt-3 space-y-1.5 text-[14px] leading-snug font-bold text-[var(--color-ink)]">
              {d.how.map((h, k) => (
                <li key={k} className="flex gap-2">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--color-canvas)] text-[11px] font-extrabold">{k + 1}</span>
                  {h}
                </li>
              ))}
            </ol>
            {arrows !== undefined && (
              <p className="mt-3 rounded-2xl bg-[#fff3c4] px-3 py-2 text-[13px] leading-snug font-extrabold text-[#7a5200]" data-defi-arrows>
                {arrows === null
                  ? t('Des petites séries de flèches : glisse dans le sens indiqué.')
                  : arrows.engine === 'quiz'
                    ? tx('D’abord {n} petites séries de flèches : glisse dans le sens indiqué, puis les questions.', { n: kind === 'geste' ? 2 : 3 })
                    : tx('D’abord {n} petites séries de flèches : glisse dans le sens indiqué, puis le jeu.', { n: kind === 'geste' ? 2 : 3 })}
              </p>
            )}
            {goesOn && <p className="mt-2 text-[12.5px] leading-snug font-bold text-[var(--color-ink-soft)]">{t('Pas envie de jouer ? Ferme le jeu : l’action continue avec son résultat normal.')}</p>}
            <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
              {/* An action is played, not waited for: no « later » (left, it isn't done) */}
              <button className="btn btn-soft !py-2.5 !text-sm" onClick={onClose}>
                {goesOn ? t('Fermer le jeu') : (OVER_SCENE.has(kind) || BABY_DEFIS.has(kind)) && !practice && !challenge ? t('Laisser tomber') : t('Plus tard')}
              </button>
              <button className="btn !bg-[#ffc233] !py-2.5 !text-sm !text-[#16161c] shadow-[0_4px_0_#e09a00]" onClick={() => setPhase('play')}>
                <Trophy size={16} /> {t("C'est parti !")}
              </button>
            </div>
            {/* The same game against a real player (update « jeux-en-ligne »). */}
            {pvpOfDefi(kind) && !challenge && <PvpButton game={pvpOfDefi(kind)!} className="mt-2" />}
          </div>
        </div>
      )}
      {phase === 'result' && (
        <div className="absolute inset-0 grid place-items-center bg-[#0f1230]/55 p-5">
          <div className="card animate-pop w-full max-w-[340px] p-5 text-center">
            <div className="label">{d.title}</div>
            <div className="mt-1 font-display text-[54px] leading-none font-extrabold">{score}</div>
            <div className="text-[13px] font-extrabold text-[var(--color-ink-soft)]">{t('sur 100')}</div>
            <div className="mt-2 flex justify-center gap-1">
              {[0, 1, 2].map((k) => (
                <span key={k} className="animate-pop font-display text-[34px] leading-none" style={{ color: k < n ? '#ffc233' : '#dfe2ec', animationDelay: `${200 + k * 180}ms` }}>
                  ★
                </span>
              ))}
            </div>
            {best !== null && best > 0 && score > best && <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#fff3c4] px-3 py-1 text-[13px] font-extrabold text-[#a06a00]"><Trophy size={14} /> {t('Nouveau record !')}</div>}
            <p className="mt-3 min-h-[40px] text-[14px] leading-snug font-bold text-[var(--color-ink)]">{said ?? '…'}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {challenge || practice ? (
                <button className="btn btn-soft !py-2.5 !text-sm" onClick={() => (setSaid(null), setPhase('play'))}>
                  {t('Rejouer')}
                </button>
              ) : null}
              <button className={`btn !py-2.5 ${challenge || practice ? '' : 'col-span-2'}`} onClick={onClose}>
                {t('Super !')}
              </button>
            </div>
            {/* (The home's gestures are no challenge to send: the action, done.) */}
            {SHAREABLE.includes(kind) && <ChallengeButton kind={kind} score={score} title={d.title} />}
          </div>
        </div>
      )}
    </div>
  )
}
