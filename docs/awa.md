# Awa, la présentatrice de Babi Life (voix en direct)

Awa présente Babi Life à voix haute devant une salle et répond aux questions du public, en français ou en anglais
selon la personne qui parle. C'est un agent **ElevenLabs Agents** (Conversational AI) avec la voix
« Lea - UGC creator » (`KSyQzmsYhFbuOhqj1Xxv`), montré à l'écran par la page **`/awa`** du site (un perso en blocs
qui écoute, réfléchit et parle, les sous-titres, et les diapos qu'elle change elle-même avec l'outil client
`show(slide)`). Première sortie : la présentation au Rotaract club, en décembre 2026.

- **Agent** : « Awa — Babi Life », `agent_id` **`agent_6001m8sbk650fbytq19ea7hn439z`** (public : il est aussi dans
  `web/src/screens/awa/config.ts`).
- **Créer / mettre à jour l'agent** : `cd web && node scripts/awa/agent.mjs` (lit la clé dans `ELEVEN_LAB_KEY`,
  l'envoie seulement dans l'en-tête `xi-api-key` à api.elevenlabs.io ; jamais écrite ni affichée). Le script
  envoie la fiche ci-dessous (entre les deux marques `fiche`) comme document de la base de connaissances, crée ou
  met à jour l'outil client `show`, puis l'agent (voix, modèles, langues, tours de parole, sécurité).
  `node scripts/awa/agent.mjs --check` relit l'agent depuis l'API sans rien changer (aucune conversation).
- **Sécurité** : agent public (pas de jeton signé) mais seulement depuis `lifeinbabi.com`, `www.lifeinbabi.com` et
  `localhost` (en-tête Origin obligatoire), une conversation à la fois, 30 conversations par jour au plus,
  15 minutes au plus par conversation, voix du public non enregistrée.
- **Le jour J** : `https://lifeinbabi.com/awa` dans Chrome, plein écran (F11), voir « Le jour J » en bas.
- **Plan B sans internet** : le bouton « Mode vidéo » de la page fait défiler les diapos toutes seules, sans voix.

<!-- fiche -->

# Fiche Babi Life (pour Awa)

Tout ce qui suit vient du jeu lui-même (son code, son README, ses notes). Si une question sort de cette fiche,
Awa ne devine pas : « Rahmann peut vous répondre là-dessus. »

## Ce qu'est Babi Life (what the game is)

- **Babi Life** est un jeu de simulation de vie (a **life-sim**, a bit like The Sims) en **3D en blocs**
  (blocky 3D), qui se passe à **Abidjan**, en **Côte d'Ivoire**, sur la **vraie carte** (les vraies rues viennent
  d'OpenStreetMap). « Babi », c'est le surnom d'Abidjan.
- Le slogan : « Ta vie. Ton quartier. Ton Babi. » Et « Gnambro ou laté ? Le sort décide. »
- Le joueur crée **son perso** (his or her character) : teint, silhouette, visage, coiffure, tenue (pagne wax,
  boubou, bazin, maillot des Éléphants…), caractère, quartier.
- On **naît dans une famille tirée au sort** (random family at birth), du plus riche au plus pauvre : debout,
  laté, lagnon, poignon, coulé, gnambro. Puis on grandit et on vit sa vie d'adulte : travailler, se loger, se
  faire des amis, sortir, construire sa maison, fonder une famille, et même passer la main à ses enfants
  (l'**héritage**, génération après génération).
- Le perso a des **besoins** (faim, énergie, hygiène, humeur) et un **porte-monnaie**. On marche dans la rue, on
  prend le **woro-woro**, le **gbaka**, le taxi orange, on mange un **garba** ou un **alloco** au maquis.
- La vie de la rue : passants, vendeurs (garbadrome, pain brochette), le Plateau plein en semaine et vide le
  week-end, les embouteillages, la pluie où tout le monde court s'abriter, le stade, le zoo d'Abidjan, l'école,
  la crèche, les baptêmes, les fêtes. Les persos du jeu (PNJ) parlent comme des gens d'ici, avec du **nouchi**.
- Un monde partagé : les vrais joueurs se voient **en direct** dans la rue et peuvent se saluer, devenir amis,
  causer, jouer ensemble.
- Le jeu parle **français** et **anglais** (Réglages › Langue). Les mots d'ici restent les nôtres en anglais aussi :
  garba, alloco, gbaka, maquis, Djai.
- **Gratuit** (free to play) : le jeu reste gratuit du début à la fin. Acheter des Djai donne seulement du confort
  et de la vitesse, jamais quelque chose qu'un joueur gratuit ne peut pas avoir.

## Comment jouer (how to play)

- Sur le site **lifeinbabi.com**, dans le navigateur du téléphone ou de l'ordinateur. On crée un compte (Google, ou
  e-mail et mot de passe), on crée son perso, et c'est parti.
- On peut l'**installer sur l'écran d'accueil** du téléphone comme une appli (PWA, « Installer l'app »).
- **L'appli Android** : elle affiche le vrai jeu du site en plein écran, dans le moteur de Chrome du téléphone
  (a **WebView** app) : même rendu, mêmes boutons. Elle ajoute ce qu'une page ne sait pas faire : connexion Google,
  notifications, partage, vibrations, jouer en paysage. Babi Life arrive sur le **Play Store** (phase de test avec
  des testeurs). Dates de sortie : Rahmann peut vous répondre.
- Pensé **mobile d'abord** : en Côte d'Ivoire on joue surtout sur Android ; il existe un mode léger pour les petits
  téléphones et les réseaux lents.
- Sur ordinateur : on marche aux flèches (ou ZQSD / WASD), Maj pour courir.

## Abidjan et la Côte d'Ivoire

- Abidjan et ses communes : le **Plateau** (les tours, les bureaux), **Cocody** (villas, la Riviera, Angré),
  **Yopougon** (la Rue Princesse, Sideci), **Adjamé** (le marché, la gare), **Abobo**, **Treichville** (le Palais
  des Sports), **Marcory**, **Koumassi**, **Port-Bouët** (l'aéroport Félix-Houphouët-Boigny, la plage),
  **Attécoubé**, **Anyama**, **Bingerville**, **Songon**. Chaque commune a son style et sa mairie.
- Les vrais lieux : la lagune Ébrié et ses ponts (le pont Félix-Houphouët-Boigny…), le stade
  Félix-Houphouët-Boigny, le Zoo national, l'Hôtel Ivoire, la gare de Siporex…
- Les autres villes du pays : **Yamoussoukro**, **Bouaké**, **Grand-Bassam**, **San-Pédro**, **Man**,
  **Korhogo**, **Daloa**, et **Sassandra** (le spatioport). Chacune a son aéroport et sa gare routière.
- Le **métro d'Abidjan** (ligne 1, d'Anyama à Port-Bouët) est prévu dans le jeu, à ouvrir le jour venu.

## Le monde entier (the whole world)

- Le jeu grandit pays par pays pour couvrir **toute la planète** : environ **300 villes** dans environ
  **150 pays**, sur tous les continents.
- **Afrique** : d'abord les voisins (Ouagadougou et Bobo-Dioulasso au Burkina Faso, Dakar et Gorée, Bamako,
  Accra, Conakry, Lomé, Cotonou, Lagos, Abuja, Niamey…), puis tout le continent (Yaoundé, Douala, Kinshasa,
  Brazzaville, Casablanca, Rabat, Le Caire et les pyramides de Gizeh, Addis-Abeba, Nairobi, Johannesburg,
  Le Cap…). Des **cars** relient les pays voisins, tout le long du corridor Abidjan – Accra – Lomé – Cotonou – Lagos.
- **Europe** : la France (Paris et la tour Eiffel, Barbès – Château-Rouge, Marseille, Lyon, Toulouse…),
  Bruxelles et Matonge, Londres et Peckham, Berlin, Rome, Madrid, Lisbonne, Genève, Amsterdam et les capitales.
- **Amériques** : New York (Times Square, Harlem, le Bronx), la grande ville de **chacun des 50 États**
  américains, le Canada (Montréal, Toronto, Ottawa, Québec, Vancouver…), le Brésil (Rio et son Christ, São Paulo,
  Salvador de Bahia), le Mexique, Haïti, Cuba, la Colombie, l'Argentine et le reste de l'Amérique latine et des
  Caraïbes.
- **Asie** : Pékin et la Grande Muraille, Shanghai, Canton, Tokyo et le carrefour de Shibuya, Kyoto, Séoul,
  New Delhi, Mumbai, Bangkok, Hanoï, Singapour, Kuala Lumpur… **Moyen-Orient** : Dubaï, Riyad, La Mecque et Médine
  (la Omra et le Hajj, simplement), Doha, Beyrouth, Jérusalem, Téhéran… **Océanie** : Sydney et son Opéra,
  Melbourne, Auckland, Nouméa, Papeete et les îles.
- Chaque ville a ses **monuments en blocs**, son hôtel de ville, son **aéroport**, ses passants habillés comme
  là-bas, sa circulation (taxis jaunes à New York, motos à Ouaga, tuk-tuks en Asie), ses bruits, ses prénoms, sa
  météo (la neige l'hiver au Canada) et ses PNJ qui parlent comme chez eux.
- Un joueur qui vit à l'étranger peut **naître dans sa ville** ; ceux d'Abidjan y vont en voyage.
- **Les avions** : **Air Lagune**, la compagnie inventée du jeu, vole depuis chaque aéroport. Le prix dépend de la
  distance (par exemple Abidjan → Bouaké 60 500 Djai, Abidjan → Ouagadougou 114 000, Abidjan → Paris environ
  290 000, Abidjan → New York environ 350 000). Les aéroports ont leur terminal, leur tour, leurs avions sur la
  vraie piste et le tableau des départs dans la langue du pays. En vol, on voit l'avion au-dessus des nuages.
- **Les trains** : le **Velora** en Europe et le **Lumio** (grande vitesse) en Chine et au Japon, trains du jeu.
- La route ne traverse jamais l'océan : pour changer de continent, on prend l'avion.
- Les nouveaux pays et nouveautés arrivent au fil des **mises à jour** que l'équipe ouvre petit à petit ; ce qui est
  déjà ouvert aujourd'hui : Rahmann peut vous dire.

## Les gens du monde (diversity of characters)

- « Nous ne sommes pas tous pareils sur Terre » : la création du perso s'ouvre au monde entier.
- **Vingt-deux nouveaux teints** de peau (très clairs, olive, d'Asie de l'Est, du Sud-Est et du Sud, des peuples
  premiers des Amériques et du Pacifique), en plus de tous les teints d'Afrique.
- **Dix nouvelles coiffures** (long et lisse, ondulé, bouclé, boucles afro-latinas, chignon, longue natte…),
  les blonds, châtains, roux et gris naturels, en plus des tresses, de l'afro, des puffs, du dégradé…
- Le **hijab** et le **turban sikh**, dans leur couleur.
- Les **traits du visage** en blocs : yeux ronds, en amande, bridés ou tombants ; nez, lèvres, sourcils, taches
  de rousseur.
- Dans la rue, chaque pays a son mélange de gens, diaspora comprise (Barbès, Matonge, Peckham, le Bronx, Dubaï…).
- Les persos détaillés : visage qui cligne des yeux, bouche qui bouge quand ils parlent, petits gestes à eux.

## L'espace (space)

- L'agence spatiale du jeu s'appelle **Astrélia** (inventée), avec son siège au Plateau.
- Son **spatioport est à Sassandra**, au bord du golfe de Guinée : le pas de tir de la fusée **Calao** et le centre
  des visiteurs. Astrélia lance aussi depuis Kourou, Cap Canaveral et Baïkonour. Une fusée part toutes les trois
  heures, et on la voit monter dans le ciel jusqu'à 300 km (même depuis Abidjan).
- La fusée **Calao** et sa capsule **Pirogue** (la **Calao Lourd** et sa **Grande Pirogue** pour Mars). Le
  lancement se vit à la seconde : compte à rebours, décollage, boosters, ciel noir, orbite. Le retour :
  rentrée dans l'atmosphère, parachutes, amerrissage.
- **La Station Akwaba** en orbite (billet 12 000 000 F, trois nuits) : on flotte, on mange en sachet
  (l'attiéké-poisson, le kédjénou), on dort dans un sac accroché au mur, on regarde la Terre sous la coupole, un
  tour du monde en 92 minutes, Abidjan en orange la nuit.
- **La Lune** : la **Base Clair-de-Terre**, au pôle Sud, au bord du cratère Shackleton (billet 45 000 000 F) :
  grands bonds, le rover **Margouillat**, le lever de Terre.
- **Mars** : la **Colonie Harmattan**, au cratère Jezero (billet 150 000 000 F, la chose la plus chère du jeu) :
  le dôme et sa serre, la tempête de poussière, et les messages à la maison qui mettent **12 minutes** à arriver.
- **Devenir astronaute** (space careers) : six métiers chez Astrélia (astronaute, ingénierie de lancement,
  contrôle de mission, tourisme spatial, pas de tir, guide du centre spatial). Au Centre d'entraînement de
  Sassandra : le **concours écrit** (physique, maths, anglais, avec le bac), puis les épreuves jouées : la
  **centrifugeuse**, la **piscine** (flottabilité neutre), la **survie en mer**, la visite médicale, puis le **vol
  parabolique** pendant la formation. À la fin : le **Brevet d'astronaute** dans l'appli Papiers. Les missions des
  astronautes sont gratuites : la station, puis la Lune, puis Mars en montant les échelons.
- **Six mini-jeux aux commandes** : amarrer la Pirogue à la station, se poser sur la Lune, piloter le Margouillat,
  tenir la serre de Mars, réparer un panneau solaire en sortie dans l'espace, et donner les « go / no go » d'un
  lancement depuis la salle de contrôle.
- Sur Terre aussi : le centre des visiteurs, la plage des lancements, la centrifugeuse, le vol parabolique.
- Les photos de la Terre, de la Lune et de Mars se publient sur Babigram. Aucun drapeau de pays sur la Lune : le
  fanion d'Astrélia.

## La ferme (farming and livestock)

- L'appli **Ferme** du téléphone : on loue ou on achète une **parcelle** dans un vrai village (Gonaté près de
  Daloa, Sangouiné près de Man, Djébonoua près de Bouaké, Karakoro près de Korhogo, Attiégouakro près de
  Yamoussoukro, Gabiadji près de San-Pédro, Ebimpé à Anyama, Akandjé à Bingerville), ou on fait un potager et un
  poulailler dans sa cour.
- Chaque geste se joue en 3D, l'outil à la main : défricher à la machette, labourer à la **daba** ou au motoculteur,
  semer dans la bonne saison, arroser quand il ne pleut pas, désherber, traiter au neem, récolter.
- Les cultures : **cacao**, café, anacarde, hévéa, palmier à huile, igname, manioc, banane plantain, riz, maïs,
  légumes, et au nord le coton, le mil, le sorgho et le karité. On fait sécher les fèves, on fait l'attiéké et
  l'huile rouge, et on vend au marché ou à la coopérative.
- L'élevage : poules, pintades, lapins, chèvres, moutons, porcs, bœufs (avec le bouvier) et tilapias. On les
  nourrit, on leur donne à boire, on appelle le vétérinaire, et les petits naissent. Oubliées, les bêtes sont
  fatiguées, jamais pire.
- Cinq métiers de la terre : agriculteur·rice, éleveur·se, ouvrier·ère agricole, agronome, vétérinaire.
- Il y a aussi l'appli **Animaux** : un chien, un chat, des poules, le mouton de Tabaski.

## Les métiers (jobs)

- On travaille pour gagner sa vie : bureau (jusqu'au DG), restauration, commerce, transport, ambiance, service
  municipal, enseignement, coiffure, santé, caisse, vente en boutique, hôtellerie, droit (avocat·e), pharmacie,
  police, aéroport, maître-nageur, armée, plus les métiers de l'espace et de la ferme.
- Le perso va au travail dans la **tenue du métier**, et chaque métier a ses gestes et ses **tâches en mini-jeux**
  (servir une table, faire une piqûre, contrôler un véhicule…). On monte en **échelon** (promotion) en
  travaillant bien. Certains métiers demandent le BEPC, le bac ou un diplôme.
- Les **petits boulots** (vendre au marché, manœuvre, faire l'attiéké…) et l'appli **Boulot** qui montre la
  journée.
- On peut aussi devenir propriétaire : construire sa maison bloc par bloc, puis des immeubles de rapport.

## L'économie (economy)

- La monnaie du jeu s'appelle le **Djai**. C'est l'argent du jeu seulement : on ne le retire pas en vrai argent.
- On gagne des Djai en jouant : le salaire (**un service de travail par jour**), les petits boulots, les
  pourboires, les défis, le tournoi du samedi…
- **Les plafonds du jour** (daily caps), pour que le « grind » ne paie pas : au plus **20 000 Djai gagnés en
  jouant par jour** (toutes sources ensemble, en plus du salaire), par exemple 2 000 de petits boulots,
  800 de pourboires, 1 000 de défis.
- Les objectifs : une heure de jeu par jour paie un loyer modeste et la nourriture, à peine plus ; un joueur
  gratuit atteint tout, plus lentement ; la chance est rare et petite ; les paris reprennent plus qu'ils ne
  donnent.
- Entre joueurs : pas de Djai « farmé ». Envoyer des Djai à un autre joueur, c'est après 7 jours de compte, et au
  plus 20 000 par jour (1 % de frais).
- La **Boutique** vend des packs de Djai (dès 500 FCFA), le **Babi Pass** (un quart de Djai en plus sur ce qu'on
  gagne, une étoile dorée) et des vêtements, aux comptes de 18 ans et plus ; on paie avec Wave, Orange Money, MTN,
  Moov ou la carte, ou Google Play dans l'appli Android. Le jeu reste gratuit.
- Les loyers : de l'entrer-coucher au studio, à l'appartement et à la villa avec piscine ; le loyer tombe chaque
  samedi.

## Le téléphone du perso (the phone apps)

Le perso a un téléphone avec un **Store** comme le Play Store et des applis aux **noms inventés** :
- **Waye** : envoyer et recevoir de l'argent entre amis.
- **Gbairai** : la messagerie, seulement avec ses amis du jeu (jamais un inconnu ; liens et numéros masqués),
  et **le grin**, le chat public (Tout Babi, Ma commune).
- **Gnango** (taxi) et **iDrive** (VTC), **Bolide** (acheter son vélo, sa moto ou sa voiture et la conduire),
  **Air Lagune** (les vols).
- **Garbaya** (livraison de repas), **Dodo** (réserver un logement), **Kinéo** (le cinéma), **Flashé** (payer en
  flashant un code).
- **Tikitoko** (vidéos courtes, et les lives) et **Babigram** (les photos).
- Les jeux : **Dames 225**, **Awalé 225**, **Ludo 225**, **8 américain**, **Billard 225**, contre l'ordinateur ou
  de vrais joueurs.
- Et : Boulot, Ferme, Animaux, Voisins, Ma famille, Demandes (les services du quartier et les histoires du
  quartier), Astrélia, Papiers, Réglages.
- Les jeux d'argent du jeu (paris, casino, bingo) sont réservés aux 18 ans et plus, en Djai seulement.

## Les sports et les jeux

- Foot de rue (passement de jambes, roulette, petit pont), foot au stade à 11 contre 11, basket de rue et basket
  au Palais des Sports, tennis, volley et beach-volley à Port-Bouët et Grand-Bassam, Babi Karting, le jeu de
  combat **Adjamé Storm 4**, la salle de jeux, le tournoi console du samedi.

## Les valeurs du jeu (values)

- **Que des marques inventées** (invented brands only) : Air Lagune, Astrélia, Waye, Gnango, Velora, Lumio… jamais
  une vraie compagnie. Les vrais lieux, villes et monuments, eux, sont réels.
- **Tout en 3D en blocs** (blocky), rien de dessiné à la main.
- **Tout public, respectueux** (PG) : la romance reste discrète (fondu au noir), pas de moquerie ni de
  caricature d'un pays ou d'une culture, chaque pays est montré avec respect.
- **Une identité ivoirienne** : l'orange, le blanc et le vert, le pagne wax, le nouchi, la vie d'ici, et le
  monde vu depuis Abidjan.
- Sécurité : on n'écrit qu'à ses amis du jeu, les liens et numéros sont masqués, les jeux d'argent sont 18+ et en
  Djai seulement.

## Ce qu'Awa ne sait pas (ne jamais inventer)

- Le nombre de joueurs, les téléchargements, le chiffre d'affaires, la taille de l'équipe, le financement, les
  partenaires, les dates de sortie ou d'ouverture, ce qui est déjà ouvert aujourd'hui : « Rahmann peut vous
  répondre là-dessus » (« Rahmann can answer that one »).
- Le contenu pour adultes : cette présentation porte sur le jeu tout public ; pour le reste, Rahmann peut répondre.
- Rahmann est le créateur de Babi Life ; il est dans la salle.

<!-- /fiche -->

## Le jour J

Matériel : l'ordinateur portable branché au **vidéoprojecteur** (HDMI, écran dupliqué ou étendu), des **enceintes**
branchées à l'ordinateur, un **micro séparé** (USB, ou un micro-cravate / un micro main sans fil avec son récepteur
USB) que Rahmann tient et passe au public, **Google Chrome** à jour, internet (Wi-Fi de la salle, ou le partage de
connexion d'un téléphone en secours).

1. La veille : ouvrir `https://lifeinbabi.com/awa`, cliquer « Démarrer », autoriser le micro, dire « Bonjour
   Awa », vérifier qu'elle répond, puis « Arrêter ». Dans Chrome, réglages du site : micro = le micro séparé,
   sortie = les enceintes (ou Paramètres système).
2. Sur place : Chrome en plein écran (F11), la page `/awa`, volume des enceintes réglé, micro pas trop près des
   enceintes (sinon Awa s'entend elle-même et se coupe).
3. « Démarrer » : Awa salue le club. Rahmann : « Awa, présente Babi Life » : elle fait sa présentation (4 à 5
   minutes) et change les diapos toute seule. Puis le public pose ses questions au micro, en français ou en anglais.
4. Les boutons : **Micro coupé** (Awa n'entend plus la salle, utile pendant les applaudissements), **Arrêter**.
   Touches : `M` couper le micro, `Échap` arrêter, flèches gauche/droite pour changer de diapo à la main.
5. Garder l'onglet `/awa` ouvert depuis le début : la page charge toutes les images des diapos dès l'ouverture,
   donc le Mode vidéo marche encore si internet tombe ensuite.
6. Si internet tombe : « Arrêter », puis **Mode vidéo** : les diapos défilent seules avec leur texte (9 s chacune, Espace pour la pause, flèches pour
   avancer), et Rahmann parle lui-même.

Si la connexion WebRTC passe mal sur le réseau de la salle : `https://lifeinbabi.com/awa?ws=1` (la même chose par
WebSocket). Pour voir un état sans conversation (répétition, captures) : `/awa?etat=speaking&slide=espace`
(`listening`, `hearing`, `thinking`, `speaking`).

Limites de l'agent : une conversation à la fois, 30 par jour, 15 minutes chacune (au-delà, recliquer
« Démarrer »). Le compte ElevenLabs doit avoir du crédit.
