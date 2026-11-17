# Vyraze — jeu en monde ouvert (Three.js / WebGL)

Anciennement « Asphalte ». Le jeu tient dans un seul fichier, `vyraze.html`. Il suffit de l'ouvrir dans un navigateur récent (Chrome, Edge, Firefox ou Safari) sur ordinateur, téléphone ou tablette. Three.js r128 se charge depuis cdnjs, donc une connexion internet est nécessaire au premier lancement.

## Commandes

| Action | Clavier | Tactile | Manette |
|---|---|---|---|
| Accélérer / freiner | Z ou W, S ou ↑ ↓ (S maintenu à l'arrêt : marche arrière) | Pédales Gaz / Frein | RT / LT |
| Diriger | Q ou A, D ou ← → | Volant circulaire (on le tourne avec le doigt) | Stick gauche |
| Frein à main | Espace | Bouton « Frein à main » | A |
| Marche arrière forcée | — | Bouton R | — |
| Klaxon | H | Bouton haut-parleur | LB |
| Caméra (extérieure, rapprochée, cockpit / capot, conducteur) | C | Bouton caméra | Y |
| Descendre / monter, prendre une voiture du monde | F | Bouton « Sortir » / « Action » | B |
| Entrer dans un bâtiment (losange orange), concession, garage | E | Bouton « Action » | X |
| Arme : sortir / ranger (Maj + touche : arme suivante), tirer, viser | Q à pied, X ou Tab partout (Q tourne au volant), clic gauche (ou G), clic droit maintenu (ou R) | « Arme » (à pied et en voiture), « Tir », « Viser » | —, RT, LT |
| Regarder autour | Glisser à la souris | Glisser sur l'écran | Stick droit |
| Carte et destination | M (ou clic sur la minicarte) | Toucher la minicarte | Select |
| Heure +1 h, météo, menu | T, O, Échap | Bouton menu | Start |

AZERTY et QWERTY fonctionnent tous les deux, sans réglage.

## Architecture

Le code est découpé en modules dans `src/`. Ils sont concaténés dans le gabarit HTML par `build.py`, précédés de la bibliothèque d'arbres (`vendor/`).

| Module | Rôle |
|---|---|
| `01_core.js` | Constantes, bruit procédural, définition déterministe du monde : réseau routier, zones (dont le vieux quartier), îlots, bâtiments, relief, lacs, rivières, fermes |
| `02_gfx.js` | Textures procédurales, matériaux PBR, shader de façades (variantes de façades, brique, balcons, vitrines éclairées avec rayonnages, halls d'entrée, éclairage nocturne, pluie), ciel, cubemap d'environnement |
| `02c_props.js` | **Objets 3D CC0 des intérieurs** (PropLib) : décodage des modèles KayKit et Kenney embarqués dans `vendor/props_data.js`, cache des géométries |
| `02b_bldtex.js` | **Matériaux texturés des bâtiments** : décodage, relief, rugosité, occlusion, tableaux de textures WebGL 2, toits et maçonnerie |
| `03_models.js` | Supercar Fulmine Saetta |
| `03b_people.js` | Ancien rendu des personnages, gardé en secours |
| `03e_humans.js` | **Personnages réalistes** : corps MakeHuman animé sur le GPU (27 os, mains articulées), vêtements et cheveux, morphologies, trois niveaux de détail, marche et course à cinématique inverse |
| `03c_police.js` | Voiture de police d'intervention, hélicoptère de police |
| `03d_cars.js` | **Voitures du monde** : carrosseries générées par sections (citadine, deux compactes, deux berlines, break, deux SUV, coupé, sportive, pick-up, utilitaire, taxi, bus), pavillon vitré, passages de roues, optiques, roues complètes ; trois niveaux de détail ; une voiture = un appel de dessin ; voitures garées instanciées |
| `04_world.js` | Streaming par secteurs de 240 m, silhouettes instanciées par régions de 960 m, terrain lointain, eau, collisions statiques |
| `04b_flora.js` | Arbres réalistes (EZ-Tree) : 14 variantes, 3 niveaux de détail, instanciation, placement hors chaussée |
| `04d_arch.js` | **Architecture en relief** près du joueur : soubassements, bandeaux, corniches, acrotères, édicules et réservoirs de toit, balcons alignés sur les fenêtres du shader, auvents, porches, cheminées, portes de garage, quais de chargement ; tours à gradins |
| `04e_rural.js` | **Campagne détaillée** : petites routes et petits ponts, champs bordés de clôtures ou de haies, pâtures avec vaches et moutons, balles de foin, lignes électriques, balises, bornes, panneaux, maisons isolées, hameaux avec chapelle, villages (place, église, mairie, rue commerçante, garage), cafés-épiceries, stations-service, aires de repos, rochers, sous-bois, roseaux |
| `04f_coast.js` | **Côte** : plage, promenade, jetée, bateaux, palmiers |
| `04g_horizon.js` | **Horizon** : relief et silhouettes de ville jusqu'à 38 km |
| `04c_city.js` | **Ville dense** : 42 enseignes inventées, nouveaux îlots (rues commerçantes, vieux quartier, concessions, garages, centres commerciaux, parkings à étages, restauration rapide), mobilier (potelets, jardinières, terrasses de café, arceaux et vélos garés, kiosques à journaux, colonnes d'affichage, grilles d'arbres, totems, drapeaux, chariots, pneus) |
| `04i_pigeons.js` | **Pigeons** des places et trottoirs : bandes posées près des bancs, envol à l'approche ou au bruit (3 maillages instanciés) |
| `04j_life.js` | **Plage et nuit** : baigneurs en maillot de bain, videur et file d'attente devant les boîtes de nuit |
| `05b_interiors2.js` | **Intérieurs des commerces** : café, restaurant, boutique, banque, salon de coiffure, boîte de nuit ; tenues de soirée, du personnel, maillots de bain |
| `05_interior.js` | Générateur d'intérieurs, portes, escaliers, occupants, déplacement à pied |
| `06_sim.js` | Physique véhicule, collisions, trafic, foule, recherche, police, hélicoptères |
| `06b_officers.js` | Policiers à pied |
| `07_game.js` | Boucle de jeu, **détection des capacités de l'appareil et qualité automatique**, jour/nuit, météo, caméras, entrées, HUD, audio |
| `07b_vehicles.js` | **Prendre le volant** des voitures du monde : fiche de conduite par modèle, interaction, voiture quittée laissée sur place |
| `07c_places.js` | **Lieux interactifs** : garage (réparation + peinture), concession (choix d'un modèle livré devant le hall), icônes sur les cartes |
| `07d_perf.js` | **Fluidité mesurable** : mesure des temps d'image, des pics, des compilations de shaders tardives et des redimensionnements ; régulation (résolution, cadence 60/30, niveau) ; préparation de tous les shaders pendant l'écran de démarrage |
| `07e_post.js` | **Post-traitement** : FXAA ou MSAA, étalonnage, vignettage |
| `04h_ambient.js` | **Vie du paysage** : éoliennes animées, vols d'oiseaux |
| `07j_ballistics.js` | **Balles et impacts** : trajectoire réelle jusqu'au premier obstacle, impacts collés (murs, sol, tôle, vitres), pneus crevés un par un, vitres de voiture qui tombent, poussière, étincelles, éclats de verre |
| `07k_shopwin.js` | **Vitrines transparentes** : vrai intérieur vu à travers la vitre des commerces proches, fausse pièce en relief ailleurs, vitrines qui se fissurent et se brisent |
| `07o_engine.js` | **Sons de moteur** : synthèse par architecture (3 à 12 cylindres, diesels), turbo, pétarades, trafic et sirènes dans l'espace |
| `07n_contact.js` | **Ombres de contact** sous les voitures (un maillage instancié) |
| `08_map.js` | Carte plein écran, GPS façon Waze : itinéraire A* pondéré (bouchons, police), manœuvres, recalcul |

Pour ajouter un modèle de voiture, on ajoute une fiche dans `CAR_TYPES` (`03d_cars.js`) : dimensions, profil, pavillon, optiques et fiche de conduite. Le modèle 3D et la physique en sont déduits. Pour ajouter un quartier, on ajoute une zone dans `World.zoneOf` et un type d'îlot dans `World._makePlan`.

## Assembler et tester

```bash
npm install three@0.128.0          # pour les tests sous Node
python3 build.py                   # assemble src/ + template.html → asphalte.html
node tests/full.js                 # 38 vérifications automatiques
node tests/verify.js               # voitures garées (sol, bâtiments, chevauchements), mobilier hors chaussée, modèles
node tests/cars.js                 # les 14 modèles × 3 niveaux de détail : triangles, dimensions
node tests/takecar.js              # prendre une voiture garée / du trafic, reprendre la sienne, 0-100 par modèle
node tests/places.js               # garage (réparation, peinture) et concession (livraison)
TYPE=suv node tests/handling.js    # banc de tenue de route (sans TYPE : la supercar)
node tests/chase.js 1              # poursuite avec joueur en mouvement (graine 1)
node tests/seed_pol.js 1           # arrivée de la police et arrestation
node tests/crowd.js                # foule : traversées au feu rouge, trottoirs, chute, panique
node tests/npc.js                  # occupants des intérieurs (aucun dans un mur ou un meuble)
python3 tests/portrait.py v1       # captures « studio » des personnages dans Chromium
node tests/heli.js                 # hélicoptère à 4 étoiles : arrivée, détection, départ
node tests/officers.js 3           # policiers à pied : interpellation à pied et en voiture
node tests/route.js                # itinéraires GPS (tous les points sur la route)
node tests/gps.js                  # GPS façon Waze : manœuvres, recalcul, bouchons et police évités, demi-tour
node tests/sound.js                # sons de moteur : un moteur par modèle, régime du trafic, voix choisies
node tests/gun.js                  # pistolet : dégainer, tir à pied, en voiture (toutes directions), à l'intérieur, police
node tests/houses.js               # maisons, villas, immeubles anciens, annexes, ombres de contact
node tests/station.js              # commissariats : placement, voitures, aucun empiètement
python3 tests/touch.py             # commandes tactiles simulées dans Chromium
node tests/hitch.js                # à-coups : trajet rapide ville → campagne, temps par sous-système, secteurs manquants devant
python3 tests/fluid.py             # scénario navigateur : écrans noirs, shaders tardifs, redimensionnements, pics
node tests/police.js 1             # réponse policière par niveau : unités, distance et visibilité des apparitions, directions, rôles
node tests/rural.js                # densité de la campagne et des villages, bâtiments et voitures bien posés, tranches de construction
node tests/humans.js               # personnages : pieds au sol, tailles, variété des morphologies, coût de la pose
node tests/gait.js                 # continuité des mouvements (arrêt → course), pieds au sol
node tests/towers.js               # allure des passants, sursaut puis fuite, gratte-ciel (sommets, feux, arcades)
node tests/regions.js              # bâtiments de la ville toujours présents (300 km/h, après un saut)
node tests/coast.js                # ville côtière et autoroute : foule, trafic, police, bâtiments, côte
node tests/zfight.js               # scintillement : surfaces coplanaires superposées dans six secteurs
node tests/interior.js             # intérieurs : meubles dans les murs, objets hors de la pièce, accès à pied
node tests/pigeons.js              # pigeons : posés hors chaussée, envol à l'approche et au bruit
node tests/save.js                 # heure et météo reprises au lancement suivant
node tests/beach.js                # plage (baigneurs) et boîtes de nuit (horaires, file, danseurs)
python3 tools/textures/gen_textures.py   # regénère les textures des bâtiments (aperçu : tools/textures/preview.png)
POS='[[477,60]]' python3 tests/perfprobe.py med   # appels de dessin et triangles à des positions données
```

Dans `build.py`, le chemin de sortie pointe vers `/mnt/user-data/outputs/asphalte.html`. Adapte-le à ton dossier.

`tests/full.js` vérifie notamment :
- le streaming ;
- la variété des bâtiments et l'absence de chevauchements ou d'empiètement sur la route ;
- l'absence d'impasse en ville ;
- l'accélération, le freinage et l'adhérence selon la surface ;
- les collisions (murs, voitures garées, lampadaires) ;
- le trafic (feux, virages, aucune voiture dans un bâtiment) ;
- les piétons sur les trottoirs ;
- la police (apparition hors de vue, rattrapage, arrestation, évasion) ;
- les intérieurs et escaliers ;
- un trajet de 3 km en nature avec ponts, sans jamais passer sous le sol.

## Nouveautés de cette version (mesurées)

### Version 64 : défis du jour, classements en ligne, circuit Vyraze, événements, clips et photos, intro, invitations

Module `src/07zg_growth.js` (défis, records, classements, circuit, événements, intro, invitations) et `src/07zh_media.js` (clips vidéo, mode photo). Test : `tests/growth.js` (45 vérifications, serveur Supabase simulé).

- **Intro jouable** : une nouvelle carrière commence au volant, 2 étoiles et deux voitures de police derrière. Police semée (ou 80 s passées) : récompense, puis la mission la plus proche au GPS. Bouton « Passer ». Les anciennes carrières ne la voient pas (migration 5).
- **Défis du jour** (menu → Défis du jour, pastille 🔥 en haut à droite) : 3 défis tirés au sort à partir de la date (les mêmes pour tout le monde), difficulté selon le niveau. 9 types : km, missions, police semée, argent gagné, vitesse, circuit, poursuite tenue, quartiers traversés, médaille d'or. Chaque défi rapporte de l'argent et de l'XP (+10 % par jour de série, jusqu'à +100 %) ; les 3 : bonus. La série compte les jours d'affilée avec au moins un défi réussi.
- **Événement de la semaine** (rotation chaque lundi) : orage (pluie plus fréquente, éclairs et tonnerre, gains ×1,5 sous la pluie), course de nuit (départ de nuit, courses et circuit ×2 la nuit), chasse à la prime (une voiture de police de plus par niveau, 600 € par étoile quand tu sèmes la police), double XP.
- **Circuit Vyraze** : contre-la-montre en solo près du centre-ville (lettre V cyan). Tracé calculé avec une graine fixe : le même pour tout le monde.
- **Classements** (menu → Classements) : circuit (meilleur temps), fortune, plus longue poursuite, série de défis. Monde (visible sans compte) ou amis (compte nécessaire). Les records sont gardés dans la carrière et envoyés dès qu'un compte est connecté. Côté Supabase : table `scores` sans accès direct, fonctions `submit_score` (garde le meilleur, bornes de valeurs), `top_scores`, `friend_scores` (voir `supabase.sql`).
- **Clips vidéo** (bouton ● Clip ou J) : image verticale 720 × 1280 avec filigrane, sans l'interface. Réglage Affichage → Clips vidéo : en continu (les 10 à 20 dernières secondes, ordinateurs) ou à la demande (les 12 secondes suivantes, iPad). MP4 si le navigateur sait le faire (Safari, Chrome récent), sinon WebM. Sur iPad / téléphone : feuille de partage (TikTok, Photos).
- **Mode photo** (📷 ou B) : jeu en pause, caméra libre (glisser, pincer, molette, hauteur), 5 filtres, paysage ou vertical 9:16, filigrane, PNG partagé ou téléchargé.
- **Invitations** : le lien « Copier le lien » marche aussi sur le site Netlify (`#rejoindre=CODE`) ; en l'ouvrant, on rejoint la partie dès « Prendre le volant ». Bonus : 1 000 € une fois pour l'invité, 500 € pour l'hôte (3 par jour).
- Correction : en ligne, l'hôte en mission envoyait une erreur à chaque image (`Missions.active.s`).
- Limites : les classements ne peuvent pas empêcher toute triche (le jeu tourne chez le joueur) ; les valeurs impossibles sont refusées par le serveur. Le clip enregistre au rythme réel des images du jeu.

### Version 63 : comptes joueur (e-mail + mot de passe), pseudo unique, amis

- Carrières → **Mon compte** :
  - **Créer un compte** : e-mail, pseudo (3 à 16 caractères, unique), mot de passe (8 caractères minimum, tapé deux fois). Supabase envoie un lien de confirmation, puis on se connecte.
  - **Se connecter** : e-mail + mot de passe. Ou « Recevoir un code par e-mail » (la connexion de la v52, toujours là).
  - **Mot de passe oublié** : code à 6 chiffres par e-mail, puis choix d'un nouveau mot de passe. « Changer de mot de passe » est aussi disponible une fois connecté.
- Le compte garde : **toutes les carrières** (comme en v52), **les réglages** (qualité, son, commandes), **le pseudo** (nom affiché en ligne) et **les amis**. Sur un autre appareil ou un appareil vidé, la connexion fait tout revenir.
- **Amis** : ajout par pseudo, accepter / refuser / retirer. Un ami accepté qui joue en ligne apparaît « en ligne » avec un bouton **Rejoindre** (le code de sa partie n'est visible que par ses amis acceptés, pendant 3 minutes après son dernier signal).
- Code : `src/07zf_account.js` (étend MailSave). Appels REST Supabase : `/auth/v1/signup`, `/auth/v1/token?grant_type=password`, `/auth/v1/user` (nouveau mot de passe), table `profiles`, fonctions `pseudo_taken`, `friend_request`, `friend_answer`, `my_friends`.
- Base : `supabase.sql` complété (table `profiles` avec pseudo unique sans tenir compte des majuscules, table `friends` sans accès direct, fonctions `security definer`). À relancer une fois dans le SQL Editor (sans risque si déjà lancé).
- Sécurité : le mot de passe ne passe que par Supabase (jamais gardé dans le jeu ni sur l'appareil) ; seule la clé publique « anon » est dans le jeu ; chacun ne lit et ne modifie que ses données.
- **Mise en route** : comme la v52 (projet Supabase, `supabase.sql`, modèle d'e-mail avec `{{ .Token }}`, service d'envoi d'e-mails, `cloud.config.json`), plus : Authentication → URL Configuration → **Site URL** = l'adresse du jeu (Netlify), pour le lien de confirmation.
- Test : `tests/account.js` (26 vérifications, serveur simulé) ; `tests/mailsave.js` toujours vert.

### Version 62 : vraies façades 3D dans toute la ville, correction des blocs noirs

- **Façades réelles étendues** (kits Poly Haven « Modular Urban Apartments Facade » et « Modular Factory Facade », CC0, déjà utilisés depuis la v43 à l'est) :
  - ouest de la ville, Port-Azur (centre et ville), immeubles bas du centre ;
  - surtout des immeubles enduits hors de l'est ; les façades en pierre de taille et le Vieux Quartier restent comme avant.
- **Correction d'un bug présent depuis la v43** : les immeubles à façade réelle n'avaient pas de « graine » de façade, ce qui donnait un bloc entièrement noir là où les façades réelles ne s'affichent pas (iPad, téléphones, ordinateurs modestes). Ils ont maintenant leur façade habituelle (fenêtres, corniches, balcons).
- Sécurité en plus : quand les façades réelles sont coupées, la boîte n'entre plus jamais en mode « pièces intérieures ».
- **Limite honnête** : il n'existe toujours pas de modèles gratuits et réalistes de maisons ou de monuments entiers téléchargeables sans compte. Meshy (génération par IA) refuse la création par accès automatique sur l'offre gratuite ; les modèles faits sur meshy.ai ou téléchargés sur Sketchfab peuvent être envoyés et intégrés.
- Test : `tests/kit.js` (graine définie, zones).

### Version 61 : image « photo réaliste de jour » (lot 1 : lumière, ciel, sols, murs)

- Ciel : bleu moins saturé et plus clair, horizon plus laiteux.
- Exposition de jour baissée (0,95 → 0,86) : les trottoirs et murs clairs ne sont plus « brûlés ».
- Étalonnage : couleurs vives calmées ; plus d'aberration chromatique (franges colorées sur les bords).
- Reflets au sol : par temps sec, le bitume et l'herbe ne font plus miroir (les reflets restent sous la pluie).
- Pelouse : vert olive, brins clairs, foncés et jaunis, plaques sèches.
- Trottoirs : dalles de béton grises au lieu de crème.
- Murs : patine calculée dans le shader (coulures verticales, taches larges), plus de mur uni.
- Ombres : zone resserrée en Haute (78 m) et Ultra (92 m), donc plus fines près du joueur.
- Restent à faire (lots suivants) : façades et fenêtres, voitures, personnages.

### Version 60 : le jeu s'appelle Vyraze

- Nouveau nom partout : écran d'accueil, menu, titre de la page, fichier `vyraze.html`, marque fictive des voitures « Vyraze Motors », la ville (aéroport, gare maritime), les personnages qui parlent, le fichier de sauvegarde `vyraze-sauvegarde-….json`.
- **Sauvegardes conservées** : les clés internes du navigateur (`asphalte.*`) et le format des fichiers de sauvegarde (`asphalte-sauvegarde`) ne changent pas. Les anciennes carrières et les anciens fichiers se chargent tels quels.
- Les identifiants du mode en ligne restent les mêmes : pas de coupure entre joueurs.
- **Nouvelle cover** : écran d'accueil de nuit, logo VYRAZE en dégradé néon orange, rose et violet, sous-titre « La ville est à toi ». Les vidéos du jeu sont assombries derrière, et le bouton se remplit en dégradé pendant le chargement.

### Version 59 : 10 nouvelles missions à plusieurs, débloquées en chaîne

- 13 missions de groupe en tout (`COOP_MISSIONS`, dans l'ordre de la chaîne) : Tournée express, Convoi de nuit, Casse de la banque, puis **Colis égarés, Filature, Le siège du garage, Livraison chrono, L'évasion, L'escorte, Nuit sur les docks, Interception, Ravitaillement, Le coup final**.
- **Déblocage en chaîne** : chaque mission réussie débloque la suivante. C'est la progression du chef du groupe qui compte (`coopDone` de sa carrière). Les missions verrouillées s'affichent avec un cadenas et le nom de celle à réussir.
- **Nouveaux objectifs** (tous validés par le chef) :
  - `collect` : des caisses à ramasser autour d'un point. Chacun ramasse les siennes et le membre le signale au chef (`pget`). Caisses visibles en 3D et sur les cartes.
  - `chase` : une voiture suit un trajet sur la grille des rues, de carrefour en carrefour, sur les tronçons qui existent.
    - mode `catch` : rester près d'elle N secondes avant qu'elle s'échappe ;
    - mode `escort` : rester tous autour du fourgon jusqu'au bout. Si tout le monde s'éloigne plus de 10 s, le fourgon est perdu.
  - `hold` avec `waves` : défendre une zone contre des ennemis qui arrivent par vagues. Les ennemis sont retirés à la fin de l'étape.
  - `limit` : chrono par étape, affiché. Si le temps est écoulé, la mission échoue.
  - `police` : l'étape lance la police (N étoiles) chez chaque membre.
- Bandeau d'étape en haut de l'écran pour tous les membres : objectif, compteur et chrono.
- Échecs expliqués à tout le groupe (« Temps écoulé », « La voiture s'est échappée », « Le fourgon a été perdu »). Pas de récompense en cas d'échec.
- Les données du réseau (colis, trajets) sont vérifiées avant usage : nombres, tailles maximales.
- Test : `tests/coop2.js` (33 vérifications, passé avec plusieurs tirages au hasard).

### Version 58 : monuments, quartiers, places publiques (lot 6)

- `src/04s_monuments.js` (Monuments, Districts).
- **5 monuments** aux noms inventés :
  - Arche du Centenaire (centre, on passe dessous) ;
  - Tour de l'Horloge (Vieux Quartier ; ses 4 cadrans donnent l'heure du jeu) ;
  - Kiosque à musique (Hauts de Vallombre) ;
  - Obélisque des Navigateurs (Port-Azur) ;
  - La Vague, sculpture d'acier (front de mer).
- Chaque monument est au centre d'une **place dallée** bordée de cafés et de terrasses, avec des palmiers ou des arbres (jamais sur le monument).
- L'îlot de chaque monument est choisi par une recherche déterministe : bonne zone, ni gare, ni grand parc, ni pôle aéroport-port, deux îlots d'écart entre monuments. C'est le même à chaque partie.
- Géométrie en sommets colorés, sans fichier externe. Collisions sur les parties pleines.
- **Éclairage de nuit** : pierre mise en lumière, projecteurs au sol, cadrans allumés. Le coût est trois matériaux partagés, sans lumière dynamique en plus.
- **Quartiers** : 22 noms selon la zone et la position (Cœur de Ville, Les Tours, Vieux Quartier, Belleroche, Saint-Clair, Les Tilleuls, Zone des Forges, Hauts de Vallombre, 8 quartiers de banlieue, Port-Azur…).
  - Bandeau en bas à droite en entrant dans un quartier.
  - En arrivant près d'un monument : bandeau avec une phrase d'histoire, et 50 XP la première fois (`visited` dans la carrière).
  - Noms des quartiers et étoiles des monuments sur la grande carte. Les passants situent les lieux par quartier et monument.
- Les places existantes de Port-Azur sont maintenant dallées : la pelouse a été retirée sous le dallage.
- Test : `tests/monuments.js` (24 vérifications).

### Version 57 : groupes et missions à plusieurs, cinématiques (lot 5)

- **Groupes** (`src/07zd_coop.js`, Party) : dans une partie en ligne, « Inviter » à côté d'un joueur ; l'invité accepte ou refuse dans En ligne → Groupe. Jusqu'à 4 membres. Le chef peut nommer un autre chef ou retirer un membre ; quitter le groupe ; si le chef quitte la partie, le premier membre restant prend la tête (même choix calculé chez tous).
  - État `{ partyId, leaderId, members, activeMission, partyStatus }` publié dans la présence du chef ; les autres le recopient. Les actions des membres sont des événements adressés au chef (`pinv`, `pacc`, `pref`, `pleave`, `pstart`, `pdone`).
- **Missions coopératives** (`COOP_MISSIONS`, 3 missions) : `id, title, description, difficulty, minimumPlayers, maximumPlayers, objectives, rewards, cinematicSequence, completionConditions`.
  - Objectifs : `goto` (un membre atteint le point), `gather` (tous près du chef), `hold` (tous dans la zone pendant N secondes ; le compteur redescend si quelqu'un sort).
  - Le chef valide chaque étape à partir des positions de tous les membres et publie l'étape ; un membre ne peut ni lancer une mission ni valider une étape. Point violet sur la mini-carte et la grande carte, GPS sur l'étape.
  - Réussite : chaque membre reçoit la récompense complète, et `coopDone` dans sa carrière compte les réussites.
- **Cinématiques** (`CINEMATICS`, Cine) : `id, missionId, duration, cameraTracks, characterAnimations, dialogues, audioTracks, transitionSettings`. Pistes de caméra en coordonnées autour d'un point d'ancrage (tournées selon son cap), transitions lissées, geste du personnage, sous-titres, sons, fondu, bandes noires, interface masquée. Espace, Entrée, Échap ou un toucher pour passer. Lancées chez tous les membres au départ et à la fin d'une mission de groupe.
- **Limite honnête** : il n'y a pas de serveur de jeu. C'est la partie du chef qui fait autorité ; un joueur qui modifie son jeu pourrait tricher. Une vraie validation serveur demanderait un serveur dédié (ou des fonctions Supabase).
- Test : `tests/coop.js` (33 vérifications, côté chef et côté membre).

### Version 56 : logement et meubles (lot 4)

- `src/07zc_furni.js` (Props, Furni). Biens : le studio de départ et les propriétés achetées (`Props.list()`).
- Chez soi (maison possédée), touche K ou Menu → Logement :
  - 17 meubles (modèles Kenney CC0) posés devant soi ;
  - déplacer avec les flèches, tourner avec R ;
  - retirer (50 % remboursé) ;
  - changer le style de décoration (500 €, l'intérieur est reconstruit).
- Les meubles ont des collisions. Ils sont enregistrés par logement : `furniture`, `homeSeeds`, `propsInfo`.
- Migration v4 : ajoute ces champs, rien n'est supprimé.
- Nourriture tenue en main pendant qu'on mange (modèles Kenney Food Kit).
- Test : `tests/furni.js`.

### Version 55 : vêtements (lot 3)

- `src/07zb_wardrobe.js` (Wardrobe) : 18 vêtements (hauts, manteaux, robes, shorts, jupes, chaussures, écharpes, sacs, chapeaux, lunettes), plusieurs couleurs chacun.
- Vendus dans les boutiques de mode, de chaussures, de sport, de bijoux et d'optique (`it.clothesAt`). On les essaie sur soi avant de payer.
- Onglet « Ma garde-robe » : porter ou retirer les articles, enregistrer jusqu'à 6 tenues.
- Migration v3 : la tenue actuelle devient la garde-robe de départ.
- Test : `tests/wardrobe.js`.

### Version 54 : showroom des concessions (lot 2)

- `src/07za_showroom.js` (Showroom). On entre à pied dans une concession : salle d'exposition avec plateau tournant.
- Caméra en orbite (souris, molette, pincement), catalogue de la marque fictive « Asphalte Motors » par catégorie.
- Peinture changée en direct, options d'usine (moteur, freins, pneus, nitro) au prix affiché.
- Vérifications avant l'achat : niveau, argent. Après l'achat, la voiture est livrée devant la concession.
- Test : `tests/showroom.js`.

### Version 53 : sauvegardes versionnées, personnage, nourriture (lot 1 de la grande extension)

- **Sauvegardes versionnées** (`src/07z_life.js`, SaveSchema) : chaque carrière a `schema = { version, migrationHistory, lastMigrationDate }`. Au chargement (`Career.normalize`, donc aussi en changeant de carrière, en chargeant un fichier ou la sauvegarde par e-mail), les migrations manquantes sont appliquées dans l'ordre.
  - Elles ajoutent des champs, n'en suppriment aucun, gardent les identifiants, et sont idempotentes.
  - Avant chaque migration, une copie de la carrière est gardée sur l'appareil (`asphalte.backup.<id>.v<version>`, jamais écrasée).
  - Si une migration échoue, la carrière est remise exactement comme avant (rollback) et le jeu continue.
  - Migration v2 : `profile`, `food`, `hunger`, `buffs`, `purchases`. Un ancien joueur (progression, temps de jeu, monde enregistré…) reçoit un profil « hérité » sans écran de création, et un sandwich et une bouteille d'eau pour découvrir la nourriture. Les nouvelles carrières sont créées directement au dernier format (`SaveSchema.stampNew`).
- **Personnage** (Profile, CharCreate) : prénom, nom, sexe, peau, cheveux (couleur, coiffure), barbe, taille, haut, bas, chaussures, chapeau, lunettes, et pseudo en ligne (séparé de l'identité ; c'est lui que voient les autres joueurs). L'écran s'ouvre à la première partie d'une nouvelle carrière, avec un aperçu en direct sur le personnage. Anciens joueurs : Carrières → « Modifier mon personnage ». « Recommencer cette carrière » garde le personnage.
- **Nourriture** :
  - catalogue central `FOOD_ITEMS` (19 produits : id, nom, description, prix, catégorie, modèle, image, consommable, effets) ;
  - commerces `SHOP_TYPES` : cafés 6 h – 21 h, restaurants 11 h – minuit, supérettes 24 h/24 ;
  - `Economy.purchase` vérifie le commerce, l'horaire, le produit, la quantité et le solde, débite, ajoute au sac et enregistre la transaction (`transactionId, playerId, shopId, itemId, quantity, totalPrice, timestamp`, 100 dernières) ;
  - on commande au comptoir des cafés, au passe-plat des restaurants et à la caisse des supérettes (`it.foodAt`), à emporter ou sur place ;
  - consommation avec geste de la main à la bouche, depuis l'inventaire (I) ou avec la touche H (choisit l'aliment le plus utile) ;
  - effets : vie, satiété, bonus (« Café » : moins essoufflé 4 min ; « Énergie » : course +10 % et souffle plus rapide 2 min ; « Bon repas » : la vie remonte 2 min) ;
  - faim : la jauge se vide en une heure de jeu environ ; sous 25 %, le souffle revient moins vite ; à 0, on perd un peu de vie (jamais sous 30). Jauge « Faim » et bonus actifs sous la vie et l'endurance.
- Test : `tests/life.js` (21 vérifications : ancienne carrière migrée et intacte, copie de sécurité, idempotence, rollback, nouveau profil, achats, refus, effets, faim, sauvegarde).

### Version 52 : sauvegarde en ligne par e-mail (Supabase)

- Carrières (accueil ou menu) → « Sauvegarde en ligne par e-mail » : adresse → code à 6 chiffres reçu par e-mail → connecté. Toutes les carrières sont envoyées au serveur (toutes les 30 s quand quelque chose change, et en quittant le jeu). Sur un autre appareil ou une nouvelle version : même e-mail + code → tout revient (la version la plus récente de chaque carrière l'emporte). La connexion reste gardée sur l'appareil.
- Code : `src/07y_mailsave.js` (MailSave). Appels REST directs à Supabase : `/auth/v1/otp`, `/auth/v1/verify`, `/auth/v1/token?grant_type=refresh_token`, `/rest/v1/saves`, `/rest/v1/rpc/delete_my_account`.
- Mise en route (une fois) :
  1. Créer un projet sur supabase.com (gratuit, région Europe).
  2. SQL Editor : coller et exécuter `supabase.sql` (table `saves`, règles d'accès : chacun ne lit et n'écrit que sa sauvegarde ; fonction de suppression de compte).
  3. Authentication → Email Templates → « Magic Link » : mettre le code dans le message, par exemple `Ton code Asphalte : {{ .Token }}`.
  4. Authentication → SMTP Settings : brancher un service d'envoi (Brevo, Resend…). Sans ça, Supabase n'envoie les e-mails qu'aux membres de ton équipe Supabase, 2 par heure.
  5. Copier `cloud.config.example.json` en `cloud.config.json`, y mettre l'URL du projet et la clé « anon public » (Project Settings → API), ton nom et une adresse de contact (page Confidentialité), puis reconstruire (`python3 build.py`).
- RGPD : bouton « Confidentialité » (données gardées, pourquoi, où, durée, responsable, contact, droits) et « Supprimer mon compte » (efface l'adresse et la sauvegarde).
- Test : `tests/mailsave.js` (13 vérifications, serveur simulé).

### Version 51 : mes voitures, inventaire d'armes, passager en ligne

- **Mes voitures** (`src/07w_mycars.js`) : chaque voiture à toi est repérée sur la mini-carte et la grande carte (icône de sa couleur, la principale cerclée d'or, nom sur la grande carte). Leur position est enregistrée dans la carrière (`rec.at`) et elles sont remises à leur place au chargement (`MyCars.sync`, `PlayerCars.parkAs`). Menu → « Mes voitures » : état de chacune (au volant, garée à telle distance, à la concession) et GPS.
- **Inventaire d'armes** (`src/07x_inventory.js`) : touche I, bouton « Armes » sur iPad, ou menu → Armes. Armes par famille, munitions, caractéristiques, accessoires, gilet, arme en main.
- **Passager en ligne** (`Online.actRide`) : près de la voiture arrêtée d'un autre joueur, E pour monter (3 passagers maximum) ; on suit sa voiture et on peut tirer par la fenêtre ; E pour descendre ; si le conducteur sort, on descend aussi.
- Test : `tests/mycars.js` (12 vérifications).

### Version 50 : rendu ultra réaliste

- Paramètres → Graphismes → « Rendu : Ultra réaliste / Classique » (réaliste par défaut), et trois interrupteurs.
- Post-traitement (`src/07e_post.js`, `PostFX.realFX`) :
  - reflets au sol en espace écran : chaussée mouillée, flaques, vitrines et phares reflétés la nuit ; léger reflet rasant par temps sec ;
  - flou de mouvement de caméra (reprojection par la profondeur ; ce qui est à moins de 7 m, ta voiture ou ton personnage, reste net) ;
  - rayons de soleil à travers les bâtiments et les arbres ;
  - netteté adaptative (style CAS), légère aberration d'objectif sur les bords, étalonnage « caméra » (courbe filmique, ombres froides, lumières chaudes, couleurs moins saturées).
- Reflets et flou de mouvement : ordinateur, qualité Haute ou Ultra. Sur iPad : netteté, étalonnage et rayons seulement (mémoire et puissance protégées).

### Version 49 : sauvegarde dans un fichier

- Menu → Carrières (et accueil → Carrières) : « Enregistrer dans un fichier » et « Charger un fichier ». Le fichier `.json` contient toutes les carrières ; en le chargeant, chaque carrière plus récente que celle de l'appareil la remplace.
- Sur iPad/iPhone, l'enregistrement ouvre la feuille de partage (« Enregistrer dans Fichiers ») ; sur ordinateur, c'est un téléchargement ; sur la page publiée, la capacité `downloads`.
- Rappel automatique (bandeau non bloquant) toutes les 15 min de jeu et à chaque niveau gagné. Sur un appareil sans carrière (nouveau fichier, données effacées), l'accueil propose « Tu as un fichier de sauvegarde ? Le charger ».
- Pourquoi : Safari peut effacer les données d'un fichier HTML (ouvert depuis Fichiers, historique vidé, 7 jours sans l'ouvrir), et une nouvelle version du fichier peut repartir de zéro. Un navigateur ne peut pas écrire un fichier sans un appui de l'utilisateur.
- Test : `tests/saves.js` (17 vérifications).

### Version 48 : mode en ligne

- **Mode en ligne** (`src/07v_online.js`, Online) : « En ligne » sur l'accueil ou dans le menu pause.
  - Créer une partie donne un code de 6 caractères et un QR code ; rejoindre = taper le code. Jusqu'à 8 joueurs.
  - On voit les autres joueurs bouger : à pied (personnage avec sa tenue, arme en main), au volant (sa voiture, son modèle et sa couleur), leur nom au-dessus de la tête, des points sur la mini-carte et la grande carte (orange pour l'hôte).
  - Discussion écrite : Entrée (ou le bandeau vert en haut sur iPad).
  - Joueur contre joueur : les balles et explosions touchent les autres joueurs ; chaque joueur retire lui-même sa vie (il fait autorité sur lui-même) ; « X t'a éliminé » dans la discussion.
  - Missions en équipe : l'objectif de l'hôte s'affiche chez tous (point rose) ; quand l'hôte réussit une mission ou un coup, chaque joueur à moins de 1,5 km touche la moitié de la récompense et tout l'XP.
  - En rejoignant, on apparaît à côté de l'hôte ; sa propre carrière est gardée.
  - Transport : la « room » de la page publiée (capacité `room`, salle nommée `asph-<code>`). Tout passe par la présence de chaque joueur (état 10 fois par seconde + derniers événements numérotés), que tout joueur admis peut publier, même en simple lecteur.
  - Limites : seuls les comptes Claude qui ont accès à la page publiée peuvent se connecter (le propriétaire les invite avec « Partager ») ; la circulation, les passants et la police restent propres à chaque joueur ; on traverse les voitures des autres joueurs (pas de collision entre joueurs).
  - **Fichier HTML** (sans compte Claude) : pair-à-pair WebRTC avec PeerJS (MIT, `vendor/peerjs.js`). L'hôte prend l'identifiant `asphalte48-<code>` sur le serveur gratuit de mise en relation de PeerJS ; les autres s'y connectent et l'hôte relaie les présences (même format). Relais TURN de PeerJS si le réseau l'exige. Les joueurs du fichier et ceux de la page publiée ne sont pas dans les mêmes parties. Si l'hôte ferme le jeu, la partie s'arrête. Le QR code donne le code à taper. Testé avec un serveur PeerJS local (4 navigateurs) : connexion, relais, départ, hôte parti, code faux.
  - QR code : bibliothèque qrcode-generator (MIT, Kazuhiko Arase), `vendor/qrcode.js`.
  - Test : `tests/online.js` (16 vérifications, salle simulée).

### Version 47 : sauvegarde de carrière, armureries, boîtes de nuit sur la carte, paramètres, vie et endurance, moteurs plus graves

- **Sauvegarde de carrière** (`src/07u_saves.js`, SaveSys) :
  - plusieurs carrières, un personnage chacune. L'accueil affiche « Continuer » et le personnage en cours, et un panneau « Carrières » pour choisir, créer (avec un nom) ou supprimer (en deux temps). Le menu pause a un onglet « Carrières » : sauvegarder maintenant, charger un autre personnage sans quitter, en créer un ;
  - la situation exacte est reprise au lancement : à pied, au volant ou dans un bâtiment (même intérieur, même place) ; la voiture conduite ou laissée (modèle, couleur, santé, moteur, pneus crevés, vitres, et les bosses, rejouées depuis un journal des 24 derniers chocs) ; la vie, l'endurance, l'arme en main et son chargeur ;
  - arrêté, on reprend devant le commissariat, l'amende déjà payée. À l'hôpital, pareil. La sauvegarde est forcée juste après ces deux événements, sinon toutes les 4 s, et en quittant l'onglet ;
  - les étoiles de police et la mission en cours ne sont pas reprises ;
  - stockage : sur l'appareil (`localStorage` : `asphalte.careers`, `asphalte.career.<id>`, `asphalte.active`) et en ligne sur la page publiée (base de données de l'Artifact, dossier privé `data/users/<id>/` de chaque joueur, écriture au plus toutes les 20 s). Au chargement, la sauvegarde la plus récente l'emporte. L'ancienne sauvegarde unique devient « Ma carrière ».
  - Test : `tests/saves.js` (13 vérifications).
- **Armureries** (`src/07s_arsenal.js`) : toutes ouvertes, 21 armes (pistolets, mitraillettes, fusils à pompe, fusils, lourdes et explosifs, couteau et batte), gilets pare-balles, silencieux, lunettes, chargeurs grande capacité ; stand de tir avec 4 postes au fond du magasin (essai gratuit, record) ; roue des armes (Tab ou appui long).
- **Boîtes de nuit** sur la mini-carte et la grande carte, avec ouvert/fermé (22 h – 6 h) dans la recherche de lieux.
- **Paramètres** (`src/07t_settings.js`) : graphismes, son par catégorie, commandes (sensibilité, axe inversé, aide à la visée, taille des boutons), affichage (mini-carte, km/h ou mph, aides, bulles).
- **Vie et endurance** au-dessus de la mini-carte ; le sprint s'épuise.
- **Moteurs** : synthèse refaite, plus grave (centre spectral d'un V12 à 4 500 tr/min : 2 000 Hz → 855 Hz ; énergie au-dessus de 2 kHz : 35 % → 0,5 %).

### Version 46 : iPad sans plantage, nouvel écran d'accueil filmé dans le jeu, page de présentation

- **Plantages sur iPad et iPhone corrigés** (« Un problème récurrent est survenu », page qui se recharge seule). La cause : Safari ferme la page au-delà d'environ 1,5 Go, et le jeu en demandait trop.
  - Les 5 atlas des personnages numérisés font 4096 px : environ 425 Mo de mémoire graphique (mipmaps comprises), plus leur copie décodée. Sur tablette, téléphone, appareil modeste ou en mode Fluidité, le jeu charge une version 2048 px générée au montage, soit 4 fois moins. Mesure sur un iPad émulé : 164 Mo de textures dans la scène au lieu de 484 Mo.
  - iPad et iPhone : la qualité plafonne à « Moyenne ». Elle ne peut plus monter d'elle-même en cours de partie, ce qui provoquait les plantages au bout de quelques minutes.
  - Les façades réelles du quartier américain (≈ 80 Mo de textures) sont désactivées sur ces appareils.
  - Les vidéos de l'écran d'accueil sont arrêtées et libérées dès qu'on lance la partie.
- **Nouvel écran d'accueil**, « cinéma clair » :
  - six scènes filmées dans le jeu défilent en plein écran (centre d'affaires, Concept Volta, massif, heure de pointe, front de mer, nuit), avec le lieu et l'heure ;
  - voile clair, grand titre, bouton « Prendre le volant » qui se remplit pendant la préparation ;
  - panneaux « Commandes » et « Nouveautés ».
  Les vidéos (mp4 H.264, 960 × 540, 4,5 s) sont des fichiers à côté de la page publiée. Le fichier téléchargé n'a que les images fixes, animées en fondu.
- **Page de présentation** séparée : bande-annonce, chiffres, planche des six scènes, ce qu'on fait dans le jeu, bouton « Jouer ».
- Les clips sont tournés par `tools/clips/rec.py`, avec les plans décrits dans `tools/clips/clips.py`. Le rendu se fait image par image dans un navigateur sans écran, puis `ffmpeg` les assemble.

### Version 45 : nouvelles voitures, circulation réaliste, studio de départ, banditisme, chutes réalistes, dialogues

- **Voitures** :
  - un vrai modèle 3D, la « Concept Volta » : sportive électrique rare, avec intérieur, sièges, volant, freins et jantes détaillés. C'est le modèle « Car Concept » des exemples officiels glTF de Khronos (CC-BY 4.0). Il est converti par `tools/realcar/convert.mjs` : roues avant remises droites, logos et textures retirés, matériaux ramenés à la palette des voitures du jeu, 3 niveaux de détail (≈ 38 900 / 8 900 / 2 000 triangles). Il utilise le même shader, les mêmes dégâts, vitres et clignotants que les autres ;
  - 6 nouveaux modèles générés : Crossover Nova, Monospace Familia, Limousine Sovrana, Coupé Thunder V8, Berline Aurore 1974 et Camion Porteur. On les voit dans la circulation selon le quartier, et on peut les acheter en concession.
- **Circulation réaliste** :
  - plus de voitures au centre-ville qu'en banlieue, dans les quartiers chics et à la campagne. Avec le réglage Haute, au départ, on vise 199 voitures en centre-ville contre 56 en banlieue ;
  - la circulation dépend aussi de l'heure : pointes du matin et du soir, nuit presque vide ;
  - fin des bouchons sans issue : une voiture bloquée plus de 35 s hors de ta vue « tourne ailleurs », et un piéton planté devant une voiture est poussé doucement. Mesure sur 3 min au centre : aucune voiture bloquée plus de 30 s (avant : une trentaine).
- **Studio de départ** : un petit appartement à 160 m du départ, signalé par un panneau « CHEZ TOI » et une icône ⌂ bleue. À l'intérieur, le lit permet de dormir : on se réveille le matin (ou après une sieste de 6 h), en pleine santé, et la partie est sauvegardée.
- **Banditisme : quatre contacts** en plus de Varenne. Chaque contact a quatre sortes de missions, tirées au sort et rejouables à volonté, et la paie augmente avec le nombre de missions réussies :
  - **Mado (B, orange)**, braquages : supérette, tabac, pharmacie, station-service, bureau de change ; braquage avec voiture de fuite ; fourgon de recette ;
  - **Sacha (C, bleu)**, vols sur commande : voiture garée à rendre intacte, voiture gardée, double export vers le hangar, récupération à la fourrière ;
  - **Yanis (T, violet)**, trafic : livraison chronométrée, livraison avec poursuivants, tournée de trois clients, camionnette fragile ;
  - **Karim (G, jaune)**, guerre de gangs : descente chez les Corbeaux, tenir le territoire face à des vagues d'ennemis, représailles contre la voiture du chef, fin du racket.
- **Chutes réalistes** : une personne abattue n'est plus projetée. Elle s'effondre sur place en 0,6 à 1 s, de l'une de ces façons :
  - les genoux lâchent et elle tombe en avant ;
  - elle bascule en arrière sous l'impact ;
  - elle pivote et tombe de côté.
  La bascule suit la physique d'un corps qui pivote sur les pieds. Les bras traînent, il y a un petit rebond, puis le corps reste allongé. Une personne à plat ventre a les jambes tendues (plus rien ne s'enfonce dans le sol). Les projections par une voiture ont des membres plus lourds, sans moulinets. Un passant touché par balle meurt au lieu de se relever.
- **Dialogues** : l'IA répond d'abord à ce que tu viens de dire. Le message envoyé met ta phrase en dernier et en évidence, après la fiche du personnage et l'historique. Le modèle standard remplace le modèle rapide. Le personnage a une culture générale et ne détourne plus la conversation vers sa passion ou les rumeurs. Les réponses toutes prêtes (hors ligne) reconnaissent beaucoup plus de questions : heure, météo, nom, âge, argent, foot, musique…
- Tests : `tests/gangjobs.js` (16 missions jouées par un joueur automatique, studio, chute, nouveaux modèles) et `tests/traffic.js` (densité par quartier et par heure).
- Limites :
  - je n'ai trouvé qu'un seul vrai modèle de voiture réaliste téléchargeable avec une licence libre depuis cet environnement. Les autres sites de modèles (Sketchfab, etc.) ne sont pas accessibles d'ici, et je n'ai pas repris les modèles de marques réelles ;
  - le Camion Porteur reste simple ;
  - les dialogues dépendent de Claude sur la page en ligne ; le fichier téléchargé utilise les réponses toutes prêtes.

### Version 44 : passants solides, conduite naturelle, occupants dans les voitures

- **Les passants ont un corps** :
  - une voiture (la tienne, celles du trafic, la police) ne les traverse plus, même au pas : le contact se fait sur toute la carrosserie (avant, arrière, flancs), plus seulement au centre ;
  - réaction selon la vitesse du choc : au pas, il est poussé et proteste ; vers 5 à 16 km/h, il tombe, glisse un peu et se relève ; au-delà, il est renversé, et projeté sur le capot à grande vitesse ;
  - à pied, tu ne passes plus au travers : tu les bouscules (ils reculent plus que toi), et en pleine course tu peux les faire tomber ;
  - ils ne se traversent plus entre eux et contournent le mobilier du trottoir (lampadaires, poubelles, bornes, voitures garées…) ;
  - les voitures du trafic s'arrêtent pour tout passant sur la chaussée (traversée, fuite, chute), plus seulement aux passages piétons.
- **Conduite plus naturelle** :
  - quatre caractères de conducteurs : prudent (environ 30 %), normal (45 %), pressé (18 %), distrait (7 %). Chacun a sa vitesse, sa distance de sécurité, ses accélérations, ses réflexes et sa façon de changer de file ;
  - accélérations et freinages progressifs (à-coup limité à 3,2 m/s³ à l'accélération, 5 m/s³ au freinage ; seul le freinage d'urgence reste brusque) ;
  - au feu vert, le premier de la file démarre après un temps de réaction (long pour un distrait), les suivants suivent ;
  - virages ralentis selon leur rayon (environ 15 km/h à droite, 21 km/h à gauche) ;
  - **clignotants** pour tourner et changer de file, choix de la bonne file avant un carrefour, dépassement des voitures lentes par la gauche, retour à droite ; la voiture braque vraiment pendant le changement de file ;
  - un conducteur distrait laisse sa trajectoire flotter.
- **Réactions à toi** : klaxon si tu bloques la route, appel de phares la nuit, freinage d'urgence et coup de volant si tu leur coupes la route ; après un accrochage, le conducteur descend, s'énerve contre toi (feux de détresse allumés), puis remonte et repart. Après un choc violent ou si tu es armé, il s'enfuit.
- **Des gens dans les voitures** : toujours un conducteur, souvent des passagers, de vraies personnes assises. Le conducteur a les mains sur le volant, qui suivent le braquage, et regarde du côté où il tourne ; les passagers discutent. Ils sont visibles à travers des vitres devenues transparentes, à moins de 40 m.
- **Limites** : les passants ne grimpent pas sur une voiture à l'arrêt ; ils ne sont repoussés que par son contour. Les occupants ne sont affichés que près de la caméra (jusqu'à 40 personnes), et les voitures de police et les bus restent opaques.

### Version 43 : bâtiments réalistes (vraies pièces de façade, maisons américaines, Paris en pierre et zinc)

- **Immeubles montés en vraies pièces de façade** dans les quartiers « américains » (est de la ville et zone industrielle) :
  - deux kits réels de Poly Haven : immeubles d'habitation enduits (fenêtres à cadres, portes, devantures, socle, corniche, couronnement) et immeubles en briques de type entrepôt (grandes fenêtres à petits bois, portes cochères, portes de garage) ;
  - murs de 3 × 3 m posés travée par travée sur chaque façade, étages calés à 3 m, teinte propre à chaque immeuble, coulures et pied de mur sali ;
  - **escaliers de secours en fer** sur une façade des immeubles en briques (paliers, garde-corps, escaliers, échelle) et **descentes d'eau** aux angles ;
  - derrière les ouvertures, on voit les pièces (murs, sol, meubles, rideaux), éclairées certains soirs ;
  - près du joueur seulement (100 m) ; au-delà, la boîte texturée habituelle aux mêmes couleurs ;
- **Maisons américaines** dans l'est de la ville : clins de bois peints (blanc, bleu pâle, sauge, jaune beurre…), toits en bardeaux gris-vert, boîte aux lettres sur poteau.
- **Gouttières et descentes d'eau réelles** sur toutes les maisons proches (le long des égouts du toit).
- **Paris à l'ouest** : immeubles en pierre de taille plus fréquents, toits mansardés en **zinc** gris-bleu (sans lichen), balcons filants conservés.
- **Limites** :
  - pas de vrais modèles 3D de maisons entières (aucun modèle libre et réaliste n'est téléchargeable sans compte) : les maisons gardent leur construction par le code, avec des textures photo et des pièces réelles (gouttières) ;
  - les façades réelles ne s'affichent que sur ordinateur et appareils puissants (mémoire graphique) ;
  - en passant la limite des 100 m, une façade réelle remplace la boîte texturée (léger changement visible) ;
  - coût : jusqu'à environ un million de triangles en plus dans un quartier dense (ordinateur récent conseillé).

### Version 42 : les passants réagissent et parlent

- **Chaque passant a une fiche** : prénom, âge, métier (tiré de sa tenue : cadre, policier, pilote, soignant, ouvrier, livreur…), caractère (calme, jovial, râleur, timide, nerveux, curieux) et une passion.
- **Réactions réalistes** :
  - frôlé par ta voiture, il s'écarte puis lève le poing et t'insulte (ou reste choqué s'il est timide ou âgé) ;
  - bousculé à pied, il proteste ;
  - si tu le fixes de près trop longtemps, il te demande ce que tu veux ;
  - si tu le vises avec une arme, il lève les mains et supplie, puis s'enfuit ;
  - après un accident, un piéton renversé ou une course-poursuite, des témoins sortent leur téléphone pour filmer, l'un d'eux appelle la police ;
  - des bulles de paroles s'affichent au-dessus des têtes.
- **Mémoire** : chacun retient ce que tu lui as fait et ce qu'il a vu. La ville garde aussi une liste de rumeurs (« un piéton renversé vers le centre-ville »).
- **Conversation** (touche **V**, ou bouton « Parler » sur mobile, près d'un passant ou d'un employé dans un bâtiment) :
  - sur la page en ligne, **c'est Claude qui répond** dans la peau du personnage. Il connaît sa fiche, ses souvenirs, les rumeurs, le lieu, l'heure, la météo, ce que tu tiens en main, ton niveau de recherche et les lieux proches ;
  - le personnage peut agir à la fin de sa réplique : partir, fuir, te suivre un moment, se fâcher, appeler la police, rire, ou t'indiquer un lieu (un bouton le met alors sur le GPS) ;
  - la première fois, claude.ai demande ton accord. Les réponses comptent dans ton utilisation de Claude ;
  - dans le fichier téléchargé, ou si Claude n'est pas disponible, des réponses toutes prêtes prennent le relais (saluer, métier, chemin, rumeurs, suivre, insultes).
- **Limites** : les employés dans les bâtiments discutent mais ne se tournent pas vers toi ; les réactions automatiques sont des règles écrites, pas une vraie intelligence (seule la conversation passe par Claude).

### Version 41 : vraies personnes numérisées

- **65 avatars réels** de la bibliothèque Microsoft Rocketbox (licence MIT), avec de vraies textures de peau, de visage, de vêtements et de cheveux (mèches détourées). On y trouve :
  - 17 femmes et 21 hommes en tenue de ville ;
  - 11 personnes en tenue de bureau ;
  - 4 policiers en tenue de patrouille (casquette, chemise, gilet) ;
  - des pilotes, une cuisinière, des soignants, des agents de sécurité, des ouvriers, un livreur et des sportifs.
- **Mêmes animations qu'avant** : marche et course avec pieds posés au sol, conversation, téléphone, assis, chute, danse et recroquevillé. Chaque avatar est replié hors ligne sur le squelette du jeu :
  - les 81 os Biped sont regroupés sur les 27 os du jeu ;
  - le tronc est ajusté par une similitude sur les épaules, les hanches et le cou, ce qui garde au visage et au cou leurs vraies proportions ;
  - bras et jambes sont accrochés aux articulations du jeu et étirés le long du membre ;
  - la hauteur de cheville est corrigée pour que les pieds touchent le sol.
- **Qui porte quoi** :
  - les passants choisissent un avatar selon leur sexe (tenue de ville le plus souvent, parfois de bureau ou de sport, plus rarement livreur ou ouvrier) ;
  - les policiers, pilotes, agents, cuisiniers, serveurs, agents de sécurité et bagagistes prennent la tenue de leur métier ;
  - les personnes âgées, les maillots de bain, les agentes de police et le personnage du joueur restent les personnages MakeHuman, pour garder leurs tenues personnalisables.
- **Rendu** :
  - même foule instanciée et même texture des os qu'avant ;
  - un appel de dessin par avatar visible et par niveau de détail (8 700, 3 300 puis 1 100 triangles) ;
  - textures regroupées en 5 atlas WebP de 4 096 px.
  Outils : `tools/rocketbox` (`fetch.py`, `build.mjs`, `pack.py`).
- Limites :
  - pas de personne âgée ni d'agente en tenue de patrouille dans la bibliothèque ;
  - les mains et les doigts suivent les poses du jeu, mais la paume peut être légèrement tournée par rapport à l'original ;
  - le fichier passe d'environ 16 à 40 Mo, et les atlas demandent environ 400 Mo de mémoire graphique (version pensée pour l'ordinateur).

### Version 40 : routes sinueuses et pôle sur la carte

- **Réseau de routes courbes** : la route de montagne n'est plus la seule route sinueuse. Elle devient une route parmi treize, toutes construites de la même façon :
  - **Route des Collines** (campagne ouest) : quatre tronçons d'environ 2 km entre les chemins de la grille. La route serpente dans les collines et contourne le lac du nord-ouest. Elle remplace l'ancienne piste droite.
  - **Corniche** (côte est) : quatre tronçons qui suivent le rivage à environ 90 m de l'eau, avec des glissières côté mer.
  - **Route de l'Aéroport** : 3,4 km, du périphérique sud (x = 960) jusqu'au boulevard du pôle (z = -5 760).
  - **Route du Port** : 1,9 km, du périphérique sud (x = -2 880) jusqu'à la rue nord-sud de la zone industrielle.
  - **Deux grands parcs en ville**, le Parc des Tilleuls (3 × 3 îlots) et le Parc des Sources (4 × 3 îlots). Leurs rues intérieures sont remplacées par une allée courbe. Il y a des pelouses au ras de la chaussée, des arbres, des bancs le long de l'allée et un bassin, et le trottoir ne reste que le long des rues conservées.
- **Branchement sur la grille** :
  - chaque route courbe part d'un carrefour dans l'axe de la rue qu'elle remplace et arrive à un autre carrefour ;
  - les tronçons droits remplacés disparaissent, ainsi que les chemins qui ne menaient plus nulle part ;
  - le relief est aplani sous la route, avec talus et raccord exact à la hauteur de la grille aux deux bouts ;
  - les arbres, rochers, cultures, fermes et petits chemins s'écartent de la route.
- **GPS** : les routes courbes font partie du graphe d'itinéraire. Le tracé suit la courbe, et le guidage annonce le nom de la route sans signaler chaque virage.
- **Circulation** :
  - les voitures entrent sur les routes courbes, tout droit ou en tournant, les suivent en ralentissant dans les virages serrés (accélération latérale limitée), puis reviennent sur la grille ;
  - des voitures apparaissent aussi directement sur ces routes ;
  - la route de montagne a maintenant de la circulation.
- **Carte et mini-carte** :
  - l'aéroport, l'aérogare, la tour de contrôle, le port, la gare maritime, la marina et les sites industriels sont marqués d'une icône et d'un nom ;
  - les avions et les bateaux à piloter le sont aussi ;
  - nouvelle catégorie « Aéroport, port, industrie » dans la légende et dans le panneau « Lieux » (bouton « Y aller ») ;
  - de loin, les grands noms de zone restent lisibles.
- Limites :
  - les routes courbes ne se croisent pas entre elles et ne croisent pas la grille en dehors de leurs extrémités ;
  - en ville, seules les allées des deux grands parcs sont courbes : le centre reste en damier ;
  - la police poursuit toujours par la grille.

### Version 39 : aéroport, port et zone industrielle

Un grand pôle d'activité est ajouté au sud de la ville (environ 8 km × 3,5 km, relié par l'autoroute et deux routes de campagne).

- **Aéroport international** (à l'est) :
  - piste de 3 km avec marquages réglementaires, balisage lumineux, taxiways, aire de trafic ;
  - aérogare à 7 portes avec passerelles télescopiques, et tour de contrôle ;
  - hangars de maintenance, caserne des pompiers, dépôt de carburant, radar, manches à air, clôture, parkings, hôtels, fret, champ solaire, véhicules de piste.
- **Avions** modélisés par le code aux vraies dimensions : moyen-courrier, gros-porteur, turbopropulseur, jet d'affaires, avion léger. Les livrées de compagnies sont inventées. Les avions sont repoussés, roulent, attendent, décollent et atterrissent en boucle.
- **On peut piloter** deux avions légers, un turbopropulseur et un jet d'affaires (aviation générale et zone de maintenance). Commandes au clavier :
  - Maj./Ctrl : gaz ;
  - Z/S : tangage ;
  - Q/D : roulis ;
  - Espace : freins ;
  - C : trois vues (poursuite, lointaine, cockpit).
  Le modèle de vol est simplifié mais physique : portance, traînée, poussée, décrochage. Un crash fait exploser l'avion et le remet à sa place.
- **Intérieur de l'aérogare**, entièrement meublé :
  - hall d'enregistrement avec 30 comptoirs, bornes et écrans ;
  - contrôle de sûreté avec portiques et tapis ;
  - salles d'embarquement A1 à A6 ;
  - boutique hors taxes traversante, boutiques, café, restaurant et bar ;
  - mezzanine avec salon de compagnie et restaurant panoramique ;
  - livraison des bagages, avec bagages qui tournent sur les tapis ;
  - douane et hall d'arrivée avec loueurs, change et presse ;
  - coulisses : tri des bagages, vidéosurveillance, salle de repos, réserve ;
  - vigie de la tour de contrôle, à 60 m, par ascenseur.
  Une gare maritime est aussi ouverte au port. Les objets d'une zone ne sont affichés qu'à moins de 60 m du joueur.
- **Port** (à l'ouest) :
  - terminal à conteneurs avec portiques de quai, piles, cavaliers et tracteurs ;
  - gare maritime et rouliers ;
  - silos à grain, phare, balises ;
  - port de plaisance et de pêche.
- **Bateaux** modélisés par le code : porte-conteneurs, ferry, remorqueur, chalutier, voiliers, yachts, vedettes. Ils naviguent, accostent et repartent. **On peut piloter** deux vedettes et un yacht (Z/S : avancer et reculer, Q/D : barre).
- **Zone industrielle** (au nord du port) :
  - raffinerie (bacs, sphères, torchère qui scintille) ;
  - plateforme logistique avec quais de chargement ;
  - cimenterie, centrale électrique avec poste de transformation, usine ;
  - relais routier.
  Des silhouettes lointaines les rendent visibles depuis la ville.
- **Objets photoréalistes Poly Haven (CC0)** : 18 modèles numérisés, simplifiés à environ 40 000 triangles au total, avec leurs textures réunies dans un seul atlas WebP. On les trouve dans l'aérogare et dans le pôle :
  - fûts, caisses en bois, blocs béton, bouées de balisage et bouées de sauvetage ;
  - coffrets électriques, climatiseurs de toit, poubelles ;
  - panneau « sol glissant », chariot à café, caméras de surveillance, diable, cartons ;
  - étagères métalliques, fauteuils, caisses enregistreuses, plantes.
  Un appel de dessin par modèle et par secteur. Script : `tools/phprops` (`fetch.py`, `build.mjs`, `pack.py`).
- Limites :
  - aucun modèle CC0 d'avion de ligne ni de navire marchand n'était téléchargeable : avions et bateaux sont donc modélisés par le code, sans intérieur de cabine ;
  - l'aérogare est un volume intérieur à l'échelle (240 × 80 m), séparé de l'extérieur, comme les autres bâtiments ;
  - le modèle de vol est simplifié (pas de volets ni de vent) ;
  - seule une partie des routes du pôle porte la circulation automobile ;
  - pas de son de réacteur.

### Version 38 : textures photographiques, mer et image plus réalistes

- **Textures photo réelles (Poly Haven, CC0)** à la place des textures dessinées par le code, pour 18 matériaux :
  - façades : enduit peint, crépi, deux briques, pierre de taille, béton, bardage bois, tôle ondulée, moellons ;
  - toits : tuiles en terre cuite, ardoise, gravier ;
  - sols : asphalte usé, dalles de trottoir en béton, terre, sable, roche, éboulis.
  Chaque photo (albedo + carte de relief 1k) est corrigée hors ligne : balance des blancs neutre, saturation et luminosité harmonisées, grosses taches aplaties pour que la répétition ne se voie pas. Le moteur en tire normale, rugosité et occlusion comme avant. Script : `tools/textures/gen_photo.py` (aperçu : `tools/textures/preview_photo.png`).
- **Mer** : couleur selon la profondeur réelle (turquoise sur les hauts-fonds, bleu profond au large), eau plus transparente au bord, écume animée et rouleaux le long des plages, lacs intérieurs plus sombres et sans écume. Les reflets de la ville dans la mer sont fortement atténués : la mer n'est plus délavée.
- **Image façon photo** : étalonnage plus neutre (saturation retenue sur les couleurs vives, hautes lumières douces, contraste en S léger), grain fin et vignettage léger.
- **Téléphones haut de gamme** (8 Go de mémoire annoncés par le navigateur) : textures en pleine résolution 1024 px, comme sur ordinateur. Les autres téléphones gardent 512 px pour ne pas saturer la mémoire.
- Limites :
  - l'herbe reste générée par le code : Poly Haven n'a pas de pelouse verte qui se répète proprement ;
  - ambientCG est inaccessible depuis mon environnement (son domaine de téléchargement est bloqué) ;
  - ce n'est pas Google Maps : pas de photos aériennes réelles ni de vrais bâtiments, la géométrie reste générée par le code ;
  - le fichier passe d'environ 9 à environ 14,5 Mo.

### Version 37 : le monde devient une île, intérieurs encore plus décorés
- **Une île** : la mer entoure maintenant tout le monde, avec des plages sur tout le pourtour (le relief descend en pente douce sur le dernier kilomètre). Environ 13 × 15 km, 160 km² de terres.
  - la ville côtière est au nord-est, à 1,4 km de la ville principale (avant : à 4,8 km, au nord) ; l'autoroute qui les relie fait 1,4 km ;
  - le massif et la route de montagne (lacets, corniche, tunnel, viaduc) sont au nord-ouest ; la route a été prolongée le long du pied du massif jusqu'à l'entrée ouest de la ville côtière ;
  - autour de la ville principale : une bande de campagne d'environ 1 km (fermes, hameaux, villages, forêts, lacs), puis la plage ;
  - au-delà de la côte : la mer jusqu'à l'horizon (plus de chaînes de montagnes lointaines à calculer).
- **Décor des maisons** :
  - entrée : banc à chaussures avec chaussures, patères et manteaux, parapluie, vide-poche, miroir (du côté de la porte le plus dégagé) ;
  - cuisine : bouilloire, grille-pain, bloc à couteaux, pot à ustensiles, égouttoir, essuie-tout, épices ;
  - table : chemin de table, bougeoirs, vase ;
  - séjour : magazines et télécommande sur la table basse ;
  - chambres : livres, réveil, verre d'eau sur les chevets, chaussons, panier à linge ;
  - chambre d'enfant : jouets sur le tapis, ballon, petite voiture ;
  - salle de bain : flacons, gobelet et brosses à dents, tapis de bain, papier toilette, panier à linge.
- **Commerces et bureaux** : panneau de sortie lumineux, extincteur et consignes, détecteurs de fumée et grilles de ventilation au plafond, affiches au-dessus du mobilier, plantes dans les angles libres ; sur les bureaux, clavier, souris, feuilles et pot à crayons.
- **Coût mesuré** (mêmes vues qu'en v35, qualité haute) : en campagne, 130 appels de dessin au lieu de 260 et 0,55 million de triangles au lieu de 1,14 ; en ville, à peu près pareil (de -8 % à +10 % d'appels selon le quartier) ; temps de simulation par image 10 à 35 % plus court.
- **Voitures garées** : aucune voiture retirée. Les décorations sont à l'intérieur des bâtiments, qui sont rendus à part : elles ne coûtent rien quand on circule dehors.
- **Limites** :
  - les propriétés achetées dans la ville côtière avant cette version peuvent ne plus correspondre au même bâtiment (la ville a été déplacée) ;
  - la carte plein écran garde le même fonctionnement (pas de vue d'ensemble de l'île).

### Version 36 : départ dans la ville principale, intérieurs de maisons variés, villages plus calmes
- **Départ** : on apparaît toujours dans la ville principale, à un endroit au hasard (centre, quartiers, banlieue, zone d'activités), jamais dans la ville côtière ni à la campagne.
- **Intérieurs des maisons et appartements** : quatre styles, chacun avec plusieurs palettes :
  - moderne : murs blancs et mur d'accent, parquet clair ou grands carreaux, canapé bas (parfois avec méridienne), meuble TV suspendu, lampadaire arc, cuisine laquée avec îlot, douche à l'italienne ;
  - scandinave : bois clair, tasseaux, canapé sur pieds bois avec plaid, table ronde, beaucoup de plantes, étagères ouvertes dans la cuisine ;
  - industriel (loft) : mur de briques, béton ciré ou bois foncé, poutres et gaine métalliques, canapé cuir capitonné, cuisine noire, plafond plus haut ;
  - classique : papier peint, lambris, cheminée, canapé en velours, fauteuils, bois foncé, cadres dorés, tapis à bordure.
- **Ce qui change d'une maison à l'autre** : style et couleurs, proportions des pièces, séjour ouvert ou cloisonné, plan inversé gauche-droite, cuisine le long du mur ou sous la fenêtre (avec ou sans îlot), lit contre le mur du fond ou le mur latéral, meubles et objets.
- **Les niveaux sont respectés** : une maison de plain-pied ouvre sur un intérieur de plain-pied, une maison à étage sur un intérieur avec escalier (avant, certaines maisons de ville à un niveau avaient un escalier, et des maisons de campagne de plain-pied aussi).
- **Étage praticable** : en haut de l'escalier, un palier et un dégagement mènent à la chambre parentale (avec coin lecture), à la salle d'eau et à une chambre d'enfant ou un bureau. Correction : avant, on restait coincé en haut de l'escalier (25 cm entre la rampe et le mur). Même correction dans les immeubles de bureaux.
- **Villages et campagne** : moitié moins de voitures garées qu'en v35.
- **Limites** :
  - les meubles sont en volumes simples (pas de modèles détaillés), les canapés et lits ne sont pas déformés par les coussins ;
  - les intérieurs ne correspondent pas aux fenêtres vues de l'extérieur (l'intérieur est une scène à part).
- **Tests** : `tests/interior.js` vérifie aussi que l'étage est praticable depuis l'escalier ; `tests/scenic.js` que le départ est toujours dans la ville principale.

### Version 35 : gratte-ciel et maisons plus réalistes, moins de voitures garées
- **Moins de voitures garées** (pour la fluidité) : parkings et parkings à étages à moitié vides, une voiture sur cinq en moins le long des rues, une sur quatre en moins à la campagne. Le reste de la ville est généré à l'identique (même plan, mêmes bâtiments).
- **Gratte-ciel** :
  - les vitres reflètent aussi les immeubles d'en face (silhouettes, fenêtres, éclairées la nuit), plus seulement le ciel ; moins on est haut dans la tour, plus on en voit ;
  - façades moins répétitives : étages techniques (grilles de ventilation) tous les 10 à 18 étages, couronnement technique sur certaines tours ;
  - chaque tour de verre a sa teinte (vert d'eau, bronze, gris, argent) et chaque vitre varie un peu ;
  - vitres plus ou moins sales : coulures de pluie, dépôt en bas de vitre (reflets un peu moins nets là où c'est sale) ;
  - correction : les ailettes en aluminium vues en biais ne font plus de taches sombres « fumée » (ombrage des recoins limité aux petites distances).
- **Maisons** :
  - toits : tuiles de teintes variées, lichens et mousses (surtout côté nord), coulures noires dans le sens de la pente ; chaque toit a son âge ; gouttières et descentes aussi sur les toits à quatre pans ;
  - fenêtres : sur les maisons à volets battants, environ un volet sur sept est fermé ; les autres maisons ont des volets roulants (lames, lame finale) plus ou moins baissés ;
  - murs : remontées d'humidité au pied du mur, traînées verdâtres sous le toit ;
  - jardins : vraie limite sur rue (muret avec grille, muret avec lames de bois, clôture à piquets blancs ou grillage rigide vert), piliers, portillon et allée dallée jusqu'à la porte, clôture côté voisin ; passages libres pour l'allée du garage et la voiture garée. Les clôtures et portillons sont solides (on ne passe plus au travers).
- **Coût mesuré** (mêmes vues qu'en v34, qualité haute) : centre-ville 390 appels de dessin (394 avant), 1,78 million de triangles (1,83) ; deuxième ville 360 (363), 2,16 millions (2,38) ; banlieue 412 (372, +11 %), 2,82 millions (2,64, +7 %) ; pavillons 331 (326), 2,53 millions (2,38, +6 %) ; campagne inchangée. Les voitures retirées compensent les détails en ville, pas complètement en banlieue.
- **Limites** :
  - les reflets d'immeubles sont une approximation (silhouettes générées), pas le vrai reflet des bâtiments voisins ;
  - les tuiles restent une texture (pas de relief en 3D) ;
  - les portillons ne s'ouvrent pas.

### Version 34b : écran d'accueil sur téléphone à l'horizontale
- L'écran d'accueil se compacte quand l'écran est bas (téléphone tenu à l'horizontale) : tout tient sans défiler, bouton « Prendre le volant » compris.
- Si le texte dépasse quand même, on peut le faire défiler au doigt, et le bouton reste collé en bas de l'écran.
- Le mode tactile (aide au volant au lieu de la liste des touches du clavier) est activé dès l'ouverture de la page.

### Version 34 : passants à l'allure de GTA V, gratte-ciel réalistes
- **Passants plus calmes, partout** (rues, places, plages, campagne) :
  - allure de marche de 0,75 à 1,4 m/s (1,2 m/s en moyenne, comme dans une vraie rue) au lieu de 1,3 à 1,9 m/s ;
  - pas plus longs et cadence plus lente : environ 105 pas par minute à 1,2 m/s (un passant réel fait 100 à 115). Les jambes ne « mitraillent » plus ;
  - chacun son allure : les personnes âgées marchent plus lentement, avec des pas plus courts ; certains flânent, d'autres pressent le pas ;
  - en fuite, ils courent à 2,5-3,6 m/s (1,6 pour les personnes âgées) au lieu de sprinter.
- **Réaction progressive à un coup de feu ou un accident** : chacun sursaute d'abord (0,3 à 0,9 s, plus longtemps pour quelqu'un qui regarde son téléphone ou une personne âgée), se tourne vers le danger, puis s'enfuit. Certains, surtout s'ils sont tout près, se recroquevillent quelques secondes, mains sur la tête, avant de fuir.
- **Gratte-ciel** (centres-villes, tours de plus de 60 m) :
  - formes variées : tours en gradins, plans en croix avec angles rentrants, retraits successifs ;
  - sommets variés : lanterne ajourée, flèche, héliport, local technique avec mât ; feux rouges d'obstacle aux angles qui clignotent (plus visibles la nuit) ;
  - façades vitrées : chaque vitre a sa propre légère inclinaison, donc les reflets se brisent de vitre en vitre comme sur un vrai mur-rideau ; ailettes verticales en aluminium sur les tours de verre ;
  - pied de tour : arcade sur deux niveaux, avec poteaux en pierre (on ne passe pas au travers), marquise vitrée et porte tambour ;
  - la nuit : bureaux allumés par étages ou par plateaux entiers, plus de pixels allumés au hasard ; hall du rez-de-chaussée éclairé.
  - détails à proximité seulement, façades simples au loin, pour garder la fluidité.
- **Limites** :
  - les tours restent des blocs pleins : on ne peut pas entrer dans le hall ;
  - les reflets sont ceux du ciel, pas des immeubles voisins.
- **Coût mesuré** (même vue, qualité haute) : centre-ville 394 appels de dessin au lieu de 376 (+5 %) et 1,83 million de triangles au lieu de 1,63 (+13 %) ; deuxième ville +5 % d'appels, +4 % de triangles ; banlieue, pavillons et campagne inchangés.
- **Tests** : `tests/towers.js` (allures, cadence, sursaut puis fuite, couronnements, plans en croix, feux d'obstacle, poteaux d'arcade).

### Version 33 : ton pistolet à la ceinture, tir de partout, démarche plus naturelle
- **Pistolet porté dès le départ** : il est dans son étui, sur la hanche droite, avec 60 balles. Les munitions se rachètent à l'armurerie. Les parties en cours le reçoivent une fois au chargement.
- **Bouton « Arme »** (à pied, en voiture, à l'intérieur) : la main droite va chercher le pistolet à la ceinture et le sort (0,5 s). Un nouvel appui le range. On ne peut pas tirer pendant qu'on dégaine. Maj + touche passe à l'arme suivante si tu en as plusieurs.
- **Tirer de partout, visée libre au centre de l'écran** :
  - à pied, à l'arrêt, en marchant ou en courant (la dispersion augmente avec la vitesse) ;
  - **en voiture, dans toutes les directions** : tourne la caméra (souris, ou glisser au doigt) et le viseur apparaît au centre. La balle part de la vitre côté visé, ou du pare-brise devant, et ne touche pas ta voiture. La caméra ne se recentre plus toute seule tant que l'arme est sortie ;
  - **à l'intérieur des bâtiments**, en vue à la première personne : le pistolet est visible en bas de l'écran, avec le recul. Les murs, comptoirs et meubles arrêtent les balles. L'occupant touché tombe, les autres lèvent les mains, et un témoin prévient la police.
- **Police** : tirer sur un policier ou une voiture de police donne directement 3 étoiles.
- **Démarche des passants** (et de ton personnage) :
  - marche : attaque du talon pointe levée, puis pied à plat ; bassin qui bascule (la hanche côté jambe libre descend) et qui tourne, épaules qui compensent ; bras relâchés qui balancent depuis l'épaule, coude qui se plie en avant ;
  - course : coudes à 90°, mains à hauteur de poitrine, retour du bras plus ample vers l'arrière ; talon qui remonte plus haut quand on court vite ;
  - chacun a son allure : longueur de pas, balancement des bras, des hanches (plus marqué chez les femmes en moyenne) ; les personnes âgées font des pas plus courts.
  - transitions : la cadence reste calée sur la vitesse (pieds qui ne glissent pas) ; démarrages, arrêts et passage marche → course restent progressifs (tests de démarche inchangés et toujours réussis).
- **Limites** :
  - au volant, ton personnage ne sort pas le bras par la fenêtre : on voit la traçante partir de la vitre ;
  - à l'intérieur, les impacts ne laissent pas de trou dans les murs (petite poussière seulement) ;
  - les tirs à l'intérieur ne cassent pas les objets.
- **Tests** : `tests/gun.js` (pistolet de départ, dégainer et rengainer, tir à pied, depuis la voiture à droite, derrière et à gauche, policier → 3 étoiles, intérieur : occupant touché, mains levées, police prévenue).

### Version 32 : un vrai son de moteur par voiture, GPS qui suit la voiture
- **Sons de moteur** (synthèse en direct, aucun fichier ajouté) :
  - **Un moteur par modèle** : citadine 3 cylindres, compactes et berlines 4 cylindres (turbo pour la Brio et la Vela), V6 (Opale, Kodiaq), diesels 4 cylindres (break, SUV Tundra, utilitaire), V8 (coupé, pick-up, police), V10 (sportive), V12 (ta supercar), gros 6 cylindres diesel (bus).
  - Le son suit la fréquence d'allumage réelle (régime ÷ 60 × cylindres ÷ 2) avec un timbre propre à chaque architecture : « glouglou » du V8, cri aigu du V12, claquement des diesels au ralenti, son plus ouvert et rauque à pleine charge.
  - **Détails mécaniques** : démarreur quand tu montes, sifflement du turbo et soupape de décharge au lever de pied, coupure et claquement aux passages de rapport, pétarades à la décélération (V8, V10, V12), ratés quand le moteur est abîmé, crissement des pneus plus réaliste.
  - **Circulation et police** : les 5 véhicules les plus proches ont leur propre moteur, placé dans l'espace (gauche/droite, distance) avec effet Doppler. Le régime du trafic est simulé avec une boîte de vitesses.
  - **Sirènes** : les deux voitures de police les plus proches qui te poursuivent, placées dans l'espace, avec effet Doppler ; « wail » de loin, « yelp » rapide à moins de 70 m.
  - `asphalte-moteurs-demo.wav` : les 9 moteurs l'un après l'autre (ralenti, montée en régime, décélération) dans l'ordre 3 cylindres, 4 cylindres, 4 cylindres turbo, V6, diesel, diesel du bus, V8, V10, V12.
- **GPS** :
  - Le trait part toujours de la voiture et s'efface derrière elle (aussi sur la dernière ligne droite).
  - **À contresens** : si tu roules en t'éloignant du prochain point pendant 1 s (même sur la bonne rue), nouvel itinéraire tout de suite.
  - **Demi-tour proposé seulement s'il est plus court** : à chaque recalcul, le GPS compare « continuer » et « faire demi-tour » (un demi-tour compte pour 45 m de plus). Il annonce « Faites demi-tour » seulement si c'est au moins 15 % plus court, puis reprend le guidage normal dès que tu as tourné.
- **Limites** :
  - pas d'enregistrements réels : ils ne sont pas téléchargeables depuis mon environnement. Démarreur, turbo et pétarades sont aussi des sons de synthèse, générés une fois au lancement. Si tu m'envoies des fichiers libres de droits (CC0), je peux les intégrer ;
  - le son dépend des haut-parleurs : sur un téléphone, le grave du ralenti (25 à 45 Hz) disparaît, il reste les harmoniques ;
  - les voitures du trafic n'ont pas de vraie boîte de vitesses : leur régime est estimé d'après leur vitesse.
- **Tests** : `tests/sound.js` (un moteur par modèle, architectures, régime simulé du trafic, choix des voitures entendues) ; `tests/gps.js` complété (contresens sur la bonne rue, trait collé à la voiture, demi-tour proposé ou non).

### Version 31 : GPS façon Waze, vraies maisons, voitures plus réalistes
- **GPS façon Waze** :
  - **Bandeau de guidage** en haut de l'écran : flèche de la prochaine manœuvre (à droite, à gauche, tout droit, demi-tour, arrivée), distance (« Maintenant » sous 30 m), nom de la rue à prendre, et « puis à gauche » quand deux virages s'enchaînent.
  - **Temps et distance restants**, heure d'arrivée (heure du jeu).
  - **Recalcul automatique** : si tu prends la mauvaise rue ou fais demi-tour, l'itinéraire est recalculé en moins d'une seconde (« Nouvel itinéraire »), et il repart du carrefour devant toi, dans ton sens de marche.
  - **Bouchons et police évités** : les voitures arrêtées ou au pas pèsent sur le tronçon où elles sont. Quand tu es recherché, les voitures de police alourdissent fortement leur rue et un barrage la ferme. Toutes les 12 s, le GPS vérifie s'il existe un trajet au moins 15 % plus rapide et bascule dessus (« Itinéraire plus rapide trouvé »).
  - Chaque rue a un nom (Rue, Avenue, Boulevard, Allée…), stable d'une partie à l'autre.
- **Maisons** (banlieue, villages, villas) :
  - **Formes variées** : garage accolé avec porte sectionnelle et allée pavée jusqu'à la rue (une maison sur deux environ), aile en retour (plan en L), véranda vitrée côté jardin, lucarnes sur les maisons de plain-pied.
  - **Toits** : débords avec sous-face et planche de rive, rives de pignon, tuiles faîtières, cheminées avec mitrons. Le pignon est maintenant maçonné dans le plan de la façade, avec la même brique ou le même enduit (avant, c'était un triangle de couleur unie en saillie).
  - **Façades** : volets battants en bois en relief (à barres), porte d'entrée avec encadrement, panneaux, imposte vitrée, poignée et numéro, trois types d'entrée (porche à poteaux, marquise vitrée, simple seuil).
  - **Villas classiques** : toit à quatre pans et portique à colonnes avec fronton. **Villas contemporaines** : rez-de-chaussée blanc, étage en porte-à-faux (bardage bois ou enduit sombre) au-dessus de l'entrée, dalles débordantes, toit-terrasse avec garde-corps vitré, grandes baies à menuiseries noires, porte pivotante en bois.
  - Les jardins existants (massifs, terrasse, salon de jardin, balançoire…) s'étendent aux villas.
- **Immeubles anciens** (style haussmannien) : toit mansardé en ardoise et zinc, lucarnes à fronton une travée sur une ou deux, corniche moulurée, bandeau au-dessus de l'étage noble, balcons filants en fer forgé au 2e étage (et au dernier sur les immeubles hauts), souches de cheminées en briques.
- **Voitures** (circulation, voitures garées, ta supercar) :
  - **Vernis** sur la peinture : reflet net du ciel et des façades, plus fort en incidence rasante, éclat du soleil. La couche de base garde sa couleur.
  - **Ombre de contact** douce sous chaque voiture proche (garée, en circulation, police, la tienne), plus dense sous les roues : les voitures ne flottent plus, même à l'ombre ou la nuit. Un seul appel de dessin pour toutes.
  - **Détails** : plaques européennes (bandes bleues, caractères), essuie-glaces (et essuie-glace arrière des compactes et breaks), ligne de capot.
  - **Supercar** : plaques avant et arrière avec éclairage de plaque, joints de portes, poignées affleurantes, trappe à carburant, essuie-glace.
- **Coût mesuré** (Haute, logiciel de rendu du serveur, même trajet) : triangles affichés +5 à +13 % selon le quartier (centre 1,50 → 1,69 M, banlieue 2,34 → 2,59 M, vieux quartier 1,86 → 1,95 M) ; appels de dessin à peu près inchangés (de −68 à +35 selon l'endroit, ce qui reste dans la variation due à la circulation) : les nouveaux toits sont instanciés et regroupés pour tous les secteurs, les pignons texturés sont dans le même maillage que les autres détails, et les ombres de contact tiennent en un seul appel. Aucun shader compilé en retard (test de fluidité ordinateur et téléphone).
- **Limites** :
  - les intérieurs des nouvelles annexes (garage, aile, véranda) ne se visitent pas ;
  - les toits mansardés et les pignons maçonnés n'apparaissent qu'à distance de détail (quelques centaines de mètres) : au-delà, la silhouette reste celle d'avant ;
  - le vernis des voitures reflète l'environnement capturé du ciel et des façades, pas les voitures voisines ;
  - le GPS ne connaît pas les sens interdits (il n'y en a pas dans le jeu) et ne passe pas par la route de montagne.
- **Tests** : `tests/gps.js` (itinéraire, manœuvre annoncée, nom de rue, recalcul après une mauvaise route, bouchon et barrage contournés) et `tests/houses.js` (variété des maisons, villas, immeubles anciens, annexes dans leur îlot, garage et véranda comme obstacles, pignons texturés, ombres de contact).

### Version 30 : police façon GTA V, haies en vrai feuillage, mode Beauté plus fluide
- **Les accidents ne déclenchent plus la police tout seuls.** Façon GTA V :
  - accrocher ou percuter une voiture **seulement si la police le voit** ;
  - **toucher une voiture de police** : 1 étoile, même par accident (sauf si c'est elle qui te percute) ;
  - **renverser un passant** : 1 étoile seulement si un policier ou un **témoin** le voit (le témoin appelle) ;
  - **délit de fuite** : après un gros choc, si tu pars et qu'un témoin a vu, il appelle (1 étoile). Si tu t'arrêtes, rien.
  - Plus généralement, sans témoin (passant ou conducteur à moins de 45 m), personne n'appelle : voler une voiture garée dans une rue déserte ne donne rien.
  - Les coups de feu, eux, s'entendent de loin, comme avant.
  - Les patrouilles ne te donnent plus d'étoile automatiquement en passant près d'un accident. Elles ne se joignent à la poursuite que si tu es déjà recherché et qu'elles te voient.
- **Champs de vision** : un policier te voit dans un cône devant lui (environ 115° pour une voiture, 140° à pied), ou tout près (14 m), jamais à travers un mur. Pendant une poursuite où il te voit encore, il te suit des yeux ; hors de vue, il faut à nouveau entrer dans son champ. Les cônes s'affichent sur la mini-carte quand tu es recherché.
- **Zone de recherche** : quand la police t'a perdu de vue, les étoiles clignotent et un cercle rouge et bleu apparaît sur la mini-carte et la grande carte autour du dernier endroit où l'on t'a vu. Il faut en sortir, ou te cacher, pour semer.
- **Se cacher** : dans le tunnel de montagne, dans un parking couvert ou dans un bâtiment, la police ne te voit que de très près, l'hélicoptère pas du tout, et tu la sèmes plus vite (7,8 s contre 12,5 s à 2 étoiles dans le test). **Changer de voiture hors de vue** fait perdre ta trace plus vite.
- **Haies et buissons en vrai feuillage** : haies des champs, séparations des jardins (campagne et ville), haies des îlots, massifs des jardinières.
  - Le volume de la haie reçoit une texture de feuilles générée (projection triplanaire), plus sombre : c'est l'intérieur du feuillage.
  - Des touffes de feuilles (trois plans croisés, découpés) couvrent toutes ses faces : la silhouette n'est plus un bloc. Elles prennent la couleur de la haie, avec un sommet plus clair et un léger mouvement au vent.
  - Les touffes ne sont dessinées qu'à moins de 170 m (au plus 3 000 par secteur). Au-delà, le volume texturé suffit.
- **Fluidité (mode Beauté surtout)** :
  - **Bâtiments regroupés** : toutes les régions sont dessinées en 5 appels de dessin, un par style, au lieu de ~190. Les attributs de façade sont recopiés, donc le rendu est identique.
  - **Ombres** :
    - recalculées une image sur deux à pied ou au pas, à chaque image dès 12 m/s ;
    - les voitures garées lointaines et la circulation lointaine ne comptent plus dans le calcul ;
    - profondeur ramenée à 400 m ;
    - carte d'ombres 2048 sur tablette et téléphone.
  - **Marquages au sol** dessinés seulement de près.
  - **Passants** : derrière la caméra, ils sont animés une image sur huit, et au-delà de 30 m une image sur deux.
  - **Occultation ambiante** au quart de la résolution sur tablette et téléphone, puis floutée.
  - **Mesuré** (Haute, mode Beauté, centre-ville) : environ 410 appels de dessin par image en moyenne au lieu de 774, et 1,5 M triangles au lieu de 2,1 M ; logique du jeu 10,2 → 8,7 ms par image (sans affichage).
- **Limites** :
  - je ne peux pas mesurer les images par seconde d'un vrai téléphone ici ;
  - la voiture qui bouge vite garde des ombres recalculées à chaque image, c'est donc là que le gain d'ombres est le plus faible ;
  - les touffes de feuilles ajoutent des triangles : dans un lotissement plein de haies, ce sont jusqu'à quelques dizaines de milliers en plus, près de toi.
- **Tests** : `tests/gta_police.js`, 15 vérifications (accidents avec et sans police, délit de fuite avec et sans témoin, passant renversé, champs de vision, zone de recherche, cachette, changement de voiture).

### Version 29 : rendu plus réaliste (lumière, sols, façades, herbe, décor)
- **Lumière** :
  - **Occultation ambiante (SSAO)** à demi-résolution : les coins, les pieds de murs et le dessous des voitures s'assombrissent. Le monde ne « flotte » plus.
  - **Reflets d'une vraie ville** : un panorama HDRI réel (Potsdamer Platz, Poly Haven, CC0, via le paquet npm `@pmndrs/assets`) remplace le bas du ciel dans la carte de reflets. Les vitres, les carrosseries et les vitrines reflètent des immeubles, éclairés selon l'heure, avec des fenêtres allumées la nuit.
  - **Brume** un peu plus présente au loin.
- **Façades** :
  - vitrines plus crédibles : produits aux couleurs d'emballages réelles (blancs, cartons, quelques couleurs vives) au lieu d'un arc-en-ciel ;
  - de jour, la rue et les immeubles se reflètent dans les vitrines, et l'intérieur est plus sombre ;
  - coulures de pluie sous les appuis de fenêtres ;
  - descentes d'eaux pluviales en zinc aux angles ;
  - toits encombrés : groupes froids, antennes, paraboles, gaines ;
  - la nuit, moins de fenêtres allumées et de façon plus variée, avec un plafonnier et de la pénombre dans les coins des pièces.
- **Sols** (7 nouvelles textures originales générées par `tools/textures/gen_ground.py`, avec relief, rugosité et occlusion) :
  - **campagne et montagne** : herbe sur deux échelles mêlées (pas de motif répété visible) ;
  - terre sur les labours et les endroits usés ;
  - **roche en projection triplanaire** sur les falaises, sans étirement ;
  - éboulis au pied des pentes, sable près de l'eau ;
  - **routes** : granulats, fissures et reprises de l'enrobé, qui s'effacent sous les flaques ;
  - **trottoirs** en dalles de béton de 60 cm : joints, éclats, taches ;
  - rochers au grain de roche, et bien plus nombreux dans le massif.
- **Herbe en relief** :
  - des touffes de brins courbés autour du joueur, qui ondulent au vent, en campagne, dans la montagne, dans les parcs et les jardins ;
  - jamais sur les routes, chemins, allées, plages, roche, bâtiments ou piscines ;
  - un seul appel de dessin ; seules les rangées qui entrent dans la zone sont recalculées quand on avance.
  - Rayon : 41 m en Haute, 52 m en Ultra, 29 m en Moyenne, 23 m en mode Fluidité ; aucune en Basse.
- **Décor des rues** :
  - armoires techniques ;
  - scooters garés sur les trottoirs ;
  - sacs-poubelle au pied des immeubles ;
  - distributeurs de journaux ;
  - quelques petits chantiers avec des cônes.
- **Corrigé** : le relief lointain et les horizons ont la même luminosité moyenne que le sol proche texturé (plus de « tache claire » à la limite).
- **Mesuré** :
  - **taille du fichier** : 6,9 Mo → 9,5 Mo ;
  - **mémoire graphique en plus** : ~75 Mo à 1024 px (ordinateur puissant), ~19 Mo à 512 px (téléphone) ;
  - **test de fluidité, bureau comme téléphone** : aucun shader compilé en cours de partie.
  - **Coût** : sur la machine de test (rendu logiciel, sans carte graphique), le temps médian par image augmente d'environ 25 %. Sur un vrai GPU, l'écart devrait être plus faible, mais je n'ai pas pu le mesurer. Si l'appareil ralentit, la régulation automatique baisse la qualité, puis coupe l'herbe et l'occultation en qualité Basse.
- **Limites** :
  - les textures sont générées par du code, pas photographiques : je n'ai pas accès ici aux bibliothèques de textures photo CC0 (ambientCG, Poly Haven) ;
  - tout reste un jeu web Three.js : on est loin d'un rendu « comme la vraie vie » d'un jeu de console récent, avec son éclairage global, ses millions de polygones et ses textures photographiées.
- **Tests** : `tests/visuals.js`, 6 vérifications :
  - herbe en campagne, dans un parc et en centre-ville, jamais sur les routes ni les allées, ni dans les bâtiments ;
  - textures et panorama embarqués ;
  - nouveau mobilier présent.

### Version 28 : départ au hasard, villes rapprochées, massif et route de montagne
- **Départ au hasard, à pied.** À chaque lancement, tu apparais sur le trottoir d'une rue tirée au sort, dans l'une ou l'autre ville (environ moitié-moitié sur 200 tirages). Ta voiture est garée juste à côté, le long du trottoir, dans le sens de la circulation. Tu évites les carrefours, l'autoroute, le front de mer et les bords de ville. Les tests gardent l'ancien point de départ fixe.
- **Villes rapprochées** : la ville côtière est 3,8 km plus près (son bord sud passe de 12,5 km à 8,6 km du centre). L'autoroute relie toujours les deux villes en ligne droite.
- **Massif entre les deux villes**, à l'ouest de l'autoroute :
  - une crête jusqu'à environ 400 m, avec un versant sud en pente douce et un versant nord en falaise ;
  - un col, un plateau au nord ;
  - un éperon rocheux, et une gorge profonde.
  - Pas de lacs, de champs ni de petites routes droites à l'intérieur.
- **Route de montagne** (10,7 km, deux voies, marquages, accotements) de la ville du centre (sortie ouest, x = −1 440) jusqu'à la ville côtière :
  - routes vallonnées entre les collines (5 km en tout, au départ et à l'arrivée) ;
  - col en lacets : 4 épingles sur le versant sud, rayon mini 23 m ;
  - corniche taillée dans la falaise (1,1 km), paroi rocheuse d'un côté, vide et glissière de l'autre ;
  - tunnel de 390 m sous l'éperon, éclairé, avec têtes de tunnel en béton ;
  - viaduc de 570 m, à 93 m au-dessus de la gorge, avec piles et parapets ;
  - descente en deux grandes épingles vers la ville côtière.
- **Sur cette route** :
  - pente plafonnée à 10 % ;
  - glissières côté vide, et murs dans le tunnel et sur le viaduc : la voiture rebondit le long (dégâts de carrosserie compris) ;
  - la caméra reste sous la voûte du tunnel ;
  - la route est tracée sur la mini-carte et sur la grande carte (tunnel en pointillés).
- **Corrections d'affichage trouvées en route** :
  - **Bandes sombres sur le relief lointain** : avec les effets d'image activés (qualité Moyenne et plus), le tampon de profondeur n'avait que 16 bits. three.js r128 en réserve si peu quand on ne demande pas de gabarit. Les reliefs lointains se chevauchaient alors en bandes, en ville aussi, mais surtout visibles sur les pentes. Il a maintenant 24 bits.
  - Le relief grossier lointain est enfoncé davantage sur les pentes.
  - Le maillage du terrain est abaissé sous la chaussée et découpé à l'entrée du tunnel, pour qu'il ne traverse jamais le bitume.
  - La roche est un peu plus sombre.
- **Mesuré** :
  - tracé construit en ~70 ms, au premier besoin ;
  - relief au point de la route : ~4 µs ;
  - une voiture pilotée automatiquement parcourt les 10,7 km sans sortir ni décoller (écart d'altitude max 3 cm), tunnel et viaduc compris ;
  - un choc latéral contre la glissière de la corniche est renvoyé ;
  - 36 morceaux de route, affichés seulement dans le rayon des secteurs détaillés (~1 km).
  - le point de départ est tiré à la fin de l'écran de préparation, après la compilation autour du centre-ville ; le monde du nouveau point est chargé et compilé à son tour. Résultat au test de fluidité (bureau et téléphone, route de montagne comprise) : aucun shader compilé en cours de partie.
- **Limites** :
  - le GPS calcule ses itinéraires sur le quadrillage des routes et n'emprunte pas la route de montagne ;
  - pas de circulation ni de police sur cette route : les voitures et la police suivent le quadrillage, elles ne savent pas encore rouler dessus ;
  - une seule route de montagne.
- **Tests** : `tests/scenic.js`, 10 vérifications (tracé, pentes, relief sous la chaussée aux deux niveaux de détail, gorge, tunnel, conduite complète, glissière, départs au hasard dans les deux villes, voiture à portée).

### Version 27 : la page Claude fonctionne sur téléphone
- **Cause du chargement bloqué** : en préparant la page Claude, je retirais quelques balises HTML avec un motif trop large. Il supprimait aussi `<metalnessmap_fragment>` dans le code des shaders, car le texte commence par `<meta`. Sur la page Claude, les façades et les voitures avaient donc des shaders cassés sur tous les appareils, avec bascule en mode de secours. Le fichier `asphalte.html` téléchargé n'était pas touché. La balise d'écran des téléphones (`viewport`) était aussi retirée.
- **Correction** : `tools/prep_artifact.py` ne touche plus qu'aux balises de structure du document, jamais au code, et garde le `viewport`. Il vérifie que le code est intact avant d'écrire.
- **Page Claude (cadre isolé)** : la lecture de la manette, interdite dans ce cadre, déclenchait une erreur à chaque image ; elle est maintenant protégée. Une image qui ne se charge pas ne peut plus bloquer la préparation (au plus 6 s, puis l'étape est passée).
- **Diagnostic** : si le moteur 3D ne se télécharge pas, ou si une erreur survient avant le démarrage, le message s'affiche sur l'écran de chargement au lieu d'un chargement figé sans explication.
- **Vérifié** dans un cadre isolé comme celui de la page Claude (stockage interdit, manette interdite, règles de contenu strictes), en émulation iPhone en mode paysage : aucune erreur de shader, démarrage, commandes tactiles, conduite.
- **Limite** : je ne peux pas faire tourner le moteur d'un vrai iPhone ici (WebKit). Ce test utilise Chromium avec l'écran, le tactile et l'identité d'un iPhone.

### Version 26 : lieux mieux référencés
- **Bouton « Lieux » sur la grande carte.** Il ouvre une liste des lieux les plus proches, par catégorie : armureries, garages, concessions, missions (avec leur type, et le braquage de Varenne), hôpitaux, commissariats, magasins, et autres lieux. Chaque ligne donne le nom, la distance et la direction (« 1,3 km au nord-est »).
  - « Y aller » trace l'itinéraire GPS (ligne orange, balise lumineuse).
  - Toucher une ligne centre la carte sur le lieu.
  - Les missions encore verrouillées sont grisées, en fin de liste.
- **Légende cliquable** : chaque catégorie s'affiche ou se masque d'un geste, sur la carte comme sur la mini-carte. Le choix est mémorisé. L'armurerie a sa propre icône (une cible).
- **Grande carte plus lisible** :
  - icônes plus grandes ;
  - nom de chaque lieu quand on zoome ;
  - en vue éloignée, les restaurants, hôtels et parkings sont masqués pour que les lieux importants ressortent.
- **Mini-carte** :
  - icônes plus grandes ;
  - le lieu le plus proche de chaque catégorie importante (armurerie, garage, concession, mission, hôpital, commissariat, magasin) reste visible au bord, dans sa direction, même s'il est loin.
- **Performances** : les lieux sont inventoriés peu à peu autour de toi, environ 1 ms par image (un îlot dense peut coûter jusqu'à 6 ms la première fois qu'il est généré ; 4 ms quand le jeu est en pause), en commençant par les plus proches. L'inventaire est refait quand tu t'éloignes de plus de 700 m, et les lieux trop lointains sont oubliés.
- **Police (suite de la v25)** : avec moins de voitures, au plus la moitié se contente de te suivre. Les autres interceptent ou te prennent par les flancs. À partir de 3 étoiles, les renforts viennent surtout par la route, de directions variées, plutôt que du commissariat.
- **Tests** : `tests/places.js`, 9 vérifications (inventaire et coût par image, plus proche de chaque catégorie, tri, missions, itinéraire « Y aller », armureries jamais dans un mur, nouvel inventaire après un déplacement).

### Version 25 : recherche façon GTA, police qui tire, armureries
- **Étoiles selon la gravité.** Avant, chaque crime ajoutait des points, chaque balle tirée en comptait 14, et l'on montait vite à 3 étoiles. Maintenant :
  - petits délits (mobilier renversé, voiture garée heurtée, vitrine) : rien, sauf s'ils se répètent sous les yeux de la police (1 étoile au plus) ;
  - voler une voiture, accrocher la police, conduire dangereusement devant elle, tirer en ville, renverser un passant : 1 étoile ;
  - tirer sur un passant, percuter violemment la police, renverser un policier : 2 étoiles ;
  - tirer sur la police ou neutraliser un policier : 3 étoiles ;
  - continuer à s'en prendre à la police : 4 étoiles (environ deux policiers neutralisés de plus), puis 5 étoiles ;
  - fuir longtemps à 1 étoile fait passer à 2 étoiles (refus d'obtempérer), jamais plus par la seule poursuite.
- **Témoins** : sans policier présent, un passant appelle la police quelques secondes plus tard. La recherche est alors plafonnée à 2 étoiles. Les coups de feu ne sont signalés qu'une fois par rafale (toutes les 3 s au plus).
- **Effectifs** : 1, 2, 4, 6 puis 8 voitures de police selon les étoiles (avant : 2, 4, 6, 8, 11). Les renforts sont plus espacés, l'hélicoptère n'arrive qu'à 4 étoiles et les barrages sont moins fréquents.
- **Semer la police** : hors de vue et loin du dernier point repéré, il faut environ 7 s à 1 étoile, 13 s à 2 étoiles, jusqu'à 31 s à 5 étoiles.
- **La police tire à partir de 3 étoiles :**
  - **agents à pied** : ils sortent des voitures, gardent leurs distances (8 à 22 m), se décalent, s'abritent derrière leur voiture et visent. Les agents des commissariats et des barrages tirent aussi ;
  - **en voiture** : le passager tire par la vitre côté joueur ;
  - **précision** : elle monte avec les étoiles et baisse avec la distance et avec ta vitesse ;
  - **sur ta voiture** : les balles laissent de vrais impacts sur les modèles courants (trous collés, vitres, pneus) et font perdre de la santé. Les balles perdues s'écrasent sur les murs et au sol, jamais sur les passants ;
  - en dessous de 3 étoiles, ils cherchent toujours à t'interpeller.
- **Six armes** :
  - pistolet ;
  - revolver (gros calibre, 6 coups) ;
  - pistolet-mitrailleur ;
  - fusil à pompe (8 plombs, chacun avec son impact) ;
  - fusil d'assaut ;
  - fusil de précision : en visée, la lunette zoome (champ de 16°) et la sensibilité baisse ; à la hanche, il est imprécis.
  - Les armes d'épaule ont leur propre modèle dans la main.
- **Armureries** (« Armurerie Le Viseur », « Calibre & Chasse », enseignes inventées) : environ un îlot commerçant sur douze en a une, signalée par une cible sur la carte. Approche-toi à pied pour acheter des armes (prix et niveau requis) et des boîtes de munitions. Q, ou le bouton « Arme », change d'arme.
- **Fiabilité de la police** : une voiture de police qui n'avance plus depuis 16 s, hors de vue et à plus de 70 m, est remplacée par une voiture mieux placée. Si elle est coincée à moins de 60 m, ses agents descendent et finissent à pied. Les agents à pied contournent ce qui les bloque (une voiture, un mur) et peuvent t'interpeller dès qu'ils sont collés à ta voiture. Ces blocages existaient avant, mais une deuxième voiture compensait ; avec une seule voiture à 1 étoile, ils devenaient visibles.
- **Limites** : les armes d'épaule sont tenues dans la même pose que le pistolet (il n'y a pas d'animation à deux mains). Sur la supercar, les balles enlèvent de la santé mais ne laissent pas d'impacts visibles. Pour l'instant, on ne peut pas entrer dans l'armurerie : l'achat se fait devant la vitrine.
- **Tests** : `tests/wanted.js`, 21 vérifications (étoiles par crime, témoins, effectifs, tirs à 2 et 3 étoiles, impacts sur ta voiture, armes, fusil à pompe, lunette, armureries, semer la police). Les tests de police et de partie complète sont adaptés aux nouveaux effectifs.

### Version 24 : dégâts de carrosserie localisés
- **Le choc arrive à l'endroit exact du contact.** Chaque collision transmet son point de contact, sa direction et sa vitesse. Par exemple, une voiture qui te percute par la droite enfonce ton flanc droit, et seulement lui.
- **Ce qui s'abîme :**
  - **bosses** : la tôle s'enfonce au point de choc, en proportion de la vitesse. Les sommets sont froissés, avec un enfoncement cumulé de 40 cm au plus ;
  - **rayures** : la peinture saute par éclats et laisse voir le métal. Une éraflure le long d'un mur fait aussi des étincelles ;
  - **phares et feux** : ceux qui sont touchés se cassent et s'éteignent, avec des éclats de verre. De nuit, le phare de ta voiture s'éteint du côté cassé ;
  - **pièces** : le pare-chocs pend du côté touché, puis tombe sur la route après des chocs répétés. Le capot se plie, et parfois le coffre ;
  - **débris** : des morceaux de plastique et de peinture restent sur la chaussée ;
  - **vitres** : un gros choc sur le côté peut briser la vitre latérale, un très gros choc avant ou arrière le pare-brise ou la lunette ;
  - **pneus** : un gros choc sur une roue peut crever le pneu.
- **Conduite, jusqu'à la panne :**
  - en dessous de 50 % de santé, le moteur perd de la puissance et fume (vapeur blanche, puis fumée grise) ;
  - en dessous de 25 %, il a des ratés ;
  - à 0 %, le moteur est hors d'usage : la voiture n'avance plus et fume noir ;
  - un avant faussé fait tirer la voiture d'un côté ;
  - les gros chocs (au-delà d'environ 36 km/h) enlèvent plus de santé qu'avant.
- **Panne** : change de voiture, ou utilise « Remettre sur la route » dans le menu. La dépanneuse relance alors le moteur de justesse pour 150 € ; la carrosserie reste abîmée jusqu'au garage.
- **Toutes les voitures :**
  - ta voiture, la supercar comme celles que tu prends en ville ;
  - la circulation : une voiture très abîmée roule plus lentement. En panne, elle reste sur place, feux de détresse allumés, et son conducteur descend ;
  - la police : sa caisse est renforcée et perd sa santé moins vite. Une voiture de police hors d'usage reste en épave, et des renforts arrivent ;
  - les voitures garées.
  - Une voiture abîmée que tu prends garde ses bosses et son état moteur.
- **Garage** : la réparation remet tout à neuf. Son prix compte maintenant la carrosserie (bosses par zone, feux, pare-chocs).
- **Performances :**
  - au premier choc, une voiture reçoit sa propre copie de carrosserie, subdivisée pour que les grands panneaux (portières) puissent se bosseler ;
  - la déformation n'est calculée qu'au moment du choc, environ 1 à 4 ms, et une seule par image en cas de carambolage ;
  - entre deux chocs, rien ne coûte ;
  - les carrosseries subdivisées et un choc fictif sont préparés pendant l'écran de chargement, pour que le premier vrai choc ne fige pas l'image ;
  - tous les débris forment un seul appel de dessin ;
  - aucun shader n'est compilé en cours de partie.
- **Corrigé au passage :**
  - les étincelles, la poussière et les éclats de verre (tirs, v19) n'étaient jamais affichés : le préchauffage retirait l'objet réel de la scène ;
  - un commentaire avalait le réglage des ombres de la circulation lointaine (v22), qui projetait des ombres même en qualité basse. Sur le même parcours, les appels de dessin passent de 272 à 244 (Fluidité) et de 854 à 791 (Beauté).
- **Limites :**
  - les collisions du jeu se calculent à plat. La hauteur du choc est donc celle d'un pare-chocs (environ 50 cm), même si une voiture passe dessous ou dessus ;
  - les rayures sont dessinées par sommet : de près, elles ressemblent plus à des éclats qu'à de fines griffures ;
  - au-delà de 75 à 90 m, une voiture abîmée est dessinée dans sa version simplifiée, sans ses bosses.
- **Tests** : `tests/crash.js`, 25 vérifications (côté touché, enfoncement, feux, pare-chocs, panne, dépanneuse, police, voitures garées, réparation, coût d'une déformation). Partie complète, tirs, police, braquages et sauvegarde passent aussi.

### Version 23 : direction encore plus sensible
- Les réglages de la version 20 étaient toujours en place. Mais en vitesse, la limite d'adhérence plafonnait l'angle des roues, si bien que le volant plus vif ne se sentait presque qu'à l'arrêt. Cette limite est relevée.
- **Volant tactile** : braquage complet à 85° de rotation (120° en v20, 240° à l'origine), et une réponse encore plus forte autour du centre.
- **Roues** : elles braquent 2,3 fois plus vite que la valeur d'origine (1,6 en v20). En vitesse, la voiture accepte environ 20 % d'angle en plus par rapport à la v20. Au freinage, la limite stable d'origine est gardée.
- **Clavier** : la direction monte encore plus vite (environ 0,15 s).
- **Mesures** (berline, 3 s volant à fond) :
  - à 60 km/h, la voiture tourne de 137° (107° en v20) ;
  - à 100 km/h, 84° (66° en v20) ;
  - avec un tiers de volant à 60 km/h, 49° (39° en v20).
- Stabilité : aucun tête-à-queue (berline, sportive, SUV). Coup de volant à 110 km/h : 7,4° de dérive. Freinage en virage : 20,5° (17,8° en v20).
- Tous les tests passent : partie complète 39/39, tirs, police, braquages, sauvegarde. Les performances ne changent pas (seuls des coefficients ont bougé).

### Version 22 : plus de voitures et de passants
- **+50 % de voitures qui roulent et de passants** dans toute la ville, dans les deux modes (Fluidité et Beauté) et à tous les niveaux de qualité. Par exemple en Moyenne : 165 voitures au lieu de 110, 105 passants au lieu de 70.
- **Plus de groupes qui discutent et de gens assis** : la part de groupes passe de ~8 % à ~11 % des apparitions, celle des gens assis de 10 % à 16 % (quand un banc ou une terrasse est libre à proximité).
- **Pour garder la même fluidité**, sans changement visible :
  - les voitures passent en instances (dessinées par groupe) dès 38 m au lieu de 45 m ;
  - les voitures lointaines prennent leur modèle léger un peu plus tôt ;
  - les passants prennent leur modèle intermédiaire au-delà de 28 m au lieu de 34 m, et le détaillé dans un rayon un peu plus court.
- **Mesures**, moyenne de 6 images en roulant, même trajet et même tirage au hasard :
  - **Fluidité + Basse** : 262 appels de dessin (avant : 267) ; triangles 0,53 M (avant : 0,47 M) ;
  - **Beauté + Moyenne** : 824 appels (avant : 818) ; triangles 1,75 M (avant : 1,63 M).

  La logique du jeu coûte 0,3 à 0,5 ms de plus par image.
- Vérifié : partie complète 39/39, tirs, police, braquages, sauvegarde ; aucun shader compilé en cours de partie.

### Version 21 : fluidité
Ta vidéo sur iPad (puce A16) montrait environ 13 à 15 images par seconde, même après le passage automatique en qualité Basse. Les mesures ont montré que la logique du jeu coûte peu (environ 3 ms par image). Le gros du temps partait dans la préparation de l'image : trop d'appels de dessin.
- **Mode « Fluidité » / « Beauté »** (menu, ligne « Mode ») :
  - **Fluidité** est le mode par défaut sur tablette et téléphone. La vue est raccourcie : brouillard à 720 m, un seul anneau de secteurs détaillés, silhouettes de ville limitées à la région autour de toi, pas de montagnes lointaines (elles étaient de toute façon dans le brouillard).
  - La circulation et les passants gardent la **même densité près de toi** : il n'y a simplement plus de monde là où tu ne le verrais plus.
  - Dans ce mode, la qualité s'ajuste toute seule entre Basse et Moyenne. On ne voit pas l'intérieur réel des magasins à travers les vitrines, seulement la fausse pièce.
  - **Beauté** garde la vue lointaine d'avant.
  - Le choix est mémorisé.
- **Moins d'appels de dessin, dans les deux modes** :
  - le mobilier urbain instancié de tous les secteurs (lampadaires, bornes, poubelles, panneaux, jardinières, vélos…) est regroupé en un seul appel de dessin par type d'objet, au lieu d'un par secteur et par type ;
  - le petit mobilier n'est dessiné qu'à courte distance (110 m en Fluidité, 150 à 300 m selon la qualité) ;
  - les secteurs et régions gardés en mémoire hors de la zone voulue ne sont plus dessinés ;
  - les objets fixes ne recalculent plus leur position à chaque image ;
  - les voitures garées utilisent leur modèle allégé en Fluidité ;
  - la minicarte est redessinée moins souvent en Fluidité.
- **Mesures** (même vue de centre-ville) :

  | Réglage | Avant | Après |
  |---|---|---|
  | Basse | 522 appels de dessin | 348 |
  | Fluidité + Basse | — | 260 |
  | Moyenne | 1 124 appels | 810 |
  | Fluidité + Moyenne | — | 392 |

  Les triangles baissent aussi (0,75 M → 0,52 M en Fluidité + Basse).
- **iPad** :
  - en mode Beauté, la détection ne démarre plus en Ultra (on descendait ensuite palier par palier, avec une saccade à chaque palier) : départ en Moyenne, plafond Haute ;
  - les ombres douces, coûteuses, sont réservées aux ordinateurs.
- **Écran « Mesures »** (menu) : il affiche maintenant le temps de la logique et de la préparation de l'image, et indique si l'appareil est limité par le processeur ou par la carte graphique.
- Vérifié : aucun shader compilé en cours de partie (`tests/fluid.py`, ordinateur et mode mobile), partie complète, tirs, police, braquages, sauvegarde.

### Version 20 : direction plus sensible
- **Volant tactile** : le braquage complet s'obtient en tournant le volant de 120° (240° avant). La réponse est aussi plus vive autour du centre : un quart de tour donne environ 2,5 fois plus de braquage qu'avant.
- **Clavier** : la direction monte en 0,2 s au lieu de 0,4 s et revient plus vite au centre.
- **Roues** : elles braquent 1,6 fois plus vite, et la voiture accepte plus d'angle de braquage en vitesse (+20 %). Au freinage, la limite d'avant est gardée pour rester stable.
- **Mesures** (berline, `tests/handling.js`) :
  - virage à 72 km/h : 1,07 g, dérive de 4,9° (avant : 1,03 g et 4,3°) ;
  - coup de volant à 110 km/h : dérive maximale de 5,9°, sans tête-à-queue ;
  - freinage en virage : dérive de 17,8° (avant : 14,9°) ;
  - à 60 km/h volant à fond : la voiture tourne de 107° en 3 s (avant : 97°).
- Tous les tests passent : partie complète 39/39, poursuites de police.

### Version 19 : vitrines transparentes, viseur, impacts de balles, pneus crevés
- **Vitrines transparentes** :
  - devant les commerces proches (supérette, café, restaurant, boutique, banque, salon de coiffure), la vitrine du rez-de-chaussée devient une vraie vitre, avec montants, soubassement, imposte, porte vitrée et reflet du ciel selon l'angle ;
  - derrière la vitre du commerce le plus proche (2 en qualité Haute et Ultra), on voit **le vrai intérieur** : rayons, comptoir, clients qui bougent, éclairage de la boutique, la nuit comme le jour ;
  - pour les autres, une **fausse pièce en relief** suit la perspective : sol, plafond éclairé, fond, rayons ou tables ;
  - les portes vitrées des commerces sont désormais transparentes.
- **Viseur** :
  - quand tu sors ton arme à pied, la caméra passe à l'épaule droite et un viseur apparaît au centre de l'écran ;
  - il s'écarte quand tu bouges ou tires en rafale, et devient rouge sur une cible (personne ou véhicule) ; une croix blanche confirme une touche ;
  - **mode visée** (clic droit maintenu, touche R, bouton « Viser » au tactile, gâchette gauche de la manette) : caméra plus proche, léger zoom, déplacement lent en pas chassés, tir plus précis ;
  - sur ordinateur, avec une arme en main, le premier clic verrouille la souris comme dans un jeu de tir : la souris tourne la caméra, clic gauche = tir ; Échap libère la souris ;
  - une aide à la visée légère vise le torse des ennemis proches du viseur (plus forte au tactile) ; en voiture, le tir par la fenêtre garde le verrouillage automatique.
- **Balles et impacts collés** :
  - la balle part vers le centre du viseur et touche le premier obstacle réel ;
  - trous dans les murs, le béton et le sol, avec poussière ; étincelles sur le métal (poteaux, lampadaires, voitures) ;
  - trous dans la tôle collés à la voiture, qui la suivent quand elle roule ;
  - fissures en étoile sur les vitres de voiture ; au 2e impact sur une vitre latérale (3e pour le pare-brise et la lunette), la vitre tombe en éclats et on voit l'habitacle ;
  - fissures sur les vitrines ; au 3e impact sur un même pan, la vitrine se brise (éclats, bruit de verre) et il ne reste que des morceaux le long du cadre.
- **Pneus** :
  - chaque roue est touchée séparément : **seul le pneu touché se crève** ; il se dégonfle en une seconde et s'écrase sur la jante ;
  - la voiture penche de ce côté, tire du côté crevé, perd de l'adhérence et de la vitesse ; à vive allure sur un pneu à plat, la jante frotte et fait des étincelles ;
  - les conducteurs du trafic ralentissent, s'arrêtent, mettent les feux de détresse et descendent ;
  - une voiture aux pneus crevés que tu prends garde ses crevaisons ; les voitures de police et les véhicules ennemis aussi.
- Tirer sur une voiture garée la transforme en vraie voiture (pour qu'elle puisse garder ses impacts).
- **Rien de sanglant** : une personne touchée tombe, comme avant. Les passants touchés tombent, se relèvent et s'enfuient, et la police s'en mêle.
- **Performances** :
  - les impacts sont dessinés en instances (un appel de dessin pour le monde, un par voiture touchée) ;
  - les particules sont regroupées en un seul appel de dessin ;
  - chaque vrai intérieur derrière une vitrine coûte un rendu supplémentaire à demi-résolution, sans lumière ajoutée au monde. Mesure en qualité Haute devant une grande supérette, avec 2 intérieurs visibles : environ +160 appels de dessin et +0,9 million de triangles. De loin (plus de 13 m, 7 m en qualité Moyenne), les petits articles en rayon ne sont pas dessinés dans ce rendu ;
  - aucun shader n'est compilé en cours de partie (`tests/fluid.py` : 0) ;
  - en qualité Basse, il n'y a pas de vrai intérieur, seulement la fausse pièce.

### Version 18 : de vrais objets dans les magasins, bureaux et boutiques
Les pavés de couleur qui servaient d'articles et de meubles sont remplacés par **183 modèles 3D du domaine public (CC0)** : KayKit Furniture Bits et Restaurant Bits (Kay Lousberg), Kenney Food Kit. Ils sont embarqués dans le fichier HTML (environ 1,2 Mo de plus).
- **Supérette** : les rayons sont maintenant de vraies gondoles ouvertes, avec un montant central, des tablettes et des bandes de prix. Elles sont garnies de produits reconnaissables : conserves, canettes, briques de lait, bouteilles, bocaux, ketchup, moutarde, miel, pain, fromage. Les frigos vitrés ont un fond lumineux, des clayettes, des boissons et une porte en verre. L'étal de l'entrée a de vraies cagettes de tomates, carottes, salades, oignons et pommes de terre, et des confiseries attendent à la caisse.
- **Bug corrigé dans la supérette** : deux rayons sur trois tombaient dans l'allée d'entrée et étaient supprimés, ce qui laissait le magasin presque vide. Les rayons sont maintenant répartis des deux côtés de l'allée.
- **Café** : chaises et tables en bois, vraies tasses, vitrine de croissants, donuts, muffins et cupcakes, une viennoiserie sur certaines tables.
- **Restaurant** : assiettes, verres à pied, bouteilles de vin, plats servis. Au passe-plat, des assiettes garnies, une marmite, une poêle et une casserole.
- **Boutique** : les vêtements suspendus ont une vraie silhouette (t-shirts, robes, pantalons) sur des cintres. Les piles de vêtements pliés sont faites d'articles séparés. Les mannequins ont un buste, des épaules et une tête. Les étagères portent des livres, des cadres, des coussins et des cactus.
- **Bureaux, accueil, commissariat** : chaises de bureau rembourrées, tasses, classeurs, cactus et lampes sur les bureaux. L'accueil a une lampe et une plante, le coin attente une table basse et un tapis.
- **Banque** : lampes aux guichets, tapis rayé, tableaux encadrés.
- **Logements** : canapés et fauteuils à coussins, lits avec tête de lit et chevet décoré, tables et chaises, lampadaires, bibliothèques remplies de livres. La cuisine est faite de vrais modules : plans de travail, évier, cuisinière, hotte, placards hauts, réfrigérateur. Sur le plan de travail : planche à découper, pain, huile, bocal et casserole.
- **Salon de coiffure** : flacons et pots de produits. **Boîte de nuit** : bouteilles au bar et en carré VIP, cocktails sur le comptoir et les mange-debout.
- **Entrepôt** : caisses en bois sur les racks.
- **Performances** : les petits objets répétés sont instanciés (un appel de dessin par modèle). Les meubles d'une pièce sont fusionnés en un seul maillage. Le nombre d'articles en rayon est plafonné selon la qualité graphique (1 000 en Basse, 1 800 en Moyenne, 3 000 en Haute, 4 200 en Ultra). Mesures en qualité Moyenne :
  - supérette standard : environ 130 000 triangles ;
  - très grande supérette (30 × 22 m) : environ 375 000 triangles ;
  - autres intérieurs : 35 000 à 135 000 triangles, de 40 à 70 appels de dessin.

  Seul l'intérieur est dessiné quand on y est. Aucun shader n'est compilé en cours de partie (`tests/fluid.py` : 0).
- **Vérifié** :
  - `tests/interior.js` sur 120 intérieurs : aucun meuble dans un mur, aucun objet hors de la pièce, toutes les pièces accessibles ;
  - `tests/npc.js` : aucun occupant dans un meuble ;
  - `tests/full.js` (39/39), `tests/beach.js`, `tests/save.js`, `tests/zfight.js` ;
  - captures de chaque type d'intérieur.
- **Outil** : `tools/props/build_props.mjs` convertit les modèles glTF. Les sources et licences sont dans `vendor/props/` (voir `SOURCES.md`).

### Version 17.1 : l'heure du jeu est sauvegardée
- Quand tu quittes la partie, l'heure du jeu et la météo sont enregistrées avec ta progression. Au lancement suivant, tu reprends au même moment : s'il était 14 h, il est 14 h.
- La sauvegarde se fait toutes les 4 secondes, et aussi au moment où tu fermes l'onglet ou passes à une autre appli sur téléphone.
- Vérifié par `tests/save.js` (nouveau).

### Version 17 : bâtiments ouverts et remplis, plage animée, boîtes de nuit
- **Beaucoup plus de bâtiments où l'on peut entrer** : environ un sur six avant, maintenant à peu près un sur deux en ville et deux sur trois dans la ville côtière.
  - Chaque commerce a un intérieur selon son activité :
    - **café** : comptoir, machine à expresso, vitrine à pâtisseries, ardoise, tables rondes, banquette ;
    - **restaurant** : tables nappées dressées, bar à bouteilles éclairées, passe-plat de la cuisine avec le cuisinier, serveur qui fait le tour des tables ;
    - **boutique** : étagères pleines, portants de vêtements, tables de présentation, mannequins en vitrine, caisse, miroir ;
    - **banque** : guichets vitrés, porte de coffre-fort, distributeurs, file d'attente à cordons, sièges ;
    - **salon de coiffure** : fauteuils face aux miroirs, bacs à shampoing, présentoir de produits, canapé d'attente.
  - Des logements (appartements, maisons) et des tours de bureaux s'ouvrent aussi.
  - Dans les cafés et les restaurants, une bonne partie des places est occupée. Le personnel a sa tenue : barista, serveur, cuisinier, banquier, coiffeur.
  - Les losanges des portes ne s'affichent qu'à moins de 70 m, pour ne pas surcharger la vue et l'affichage.
- **Intérieurs existants remplis** :
  - **maison** : buffet, guéridon et lampe, coussins, casseroles, micro-ondes, corbeille de fruits, bureau avec ordinateur portable dans la chambre ;
  - **maison à étage** : salle de bain à l'étage, coin bureau ;
  - **supérette** : étal de fruits et légumes, présentoir à journaux ;
  - **entrepôt** : bureau vitré, palettes filmées, fûts, extincteurs ;
  - **immeuble de bureaux** : coin attente, fontaine à eau, écran, armoires, imprimante, plantes.
- **Plage de la ville côtière animée** (de 7 h à 20 h 30, hors pluie) :
  - jusqu'à environ 70 baigneurs autour de toi, en maillot de bain (short de bain, deux-pièces ou une-pièce) et pieds nus ;
  - allongés sur les serviettes (sur le dos ou sur le ventre), debout près des parasols, en petits groupes qui discutent ;
  - promeneurs au bord de l'eau, et baigneurs dans l'eau jusqu'à la taille ou qui font la planche ;
  - si une voiture fonce sur eux, ils se lèvent et s'écartent ;
  - en qualité Basse, ils sont environ deux fois moins nombreux.
- **Boîtes de nuit** (« Le Néon », « Club Orbite », « Velours Noir »), dans environ un îlot animé sur douze du centre et de la ville côtière :
  - ouvertes de 22 h à 6 h ; le jour, la porte est fermée (« ouvre à 22 h ») ;
  - la nuit, un videur et une file d'attente en tenue de soirée derrière des cordons rouges, et la musique qui s'entend sourdement depuis la rue ;
  - dedans :
    - piste de danse lumineuse dont les carreaux changent de couleur au rythme ;
    - DJ sur son estrade devant un mur de LED, enceintes ;
    - faisceaux colorés qui balaient la salle, boule à facettes ;
    - bar éclairé avec barmans et clients au comptoir ;
    - carrés VIP en velours, mange-debout ;
    - une quinzaine de danseurs et danseuses en tenue de soirée, chacun avec son style de danse ;
  - la musique (composée par le code, 124 battements par minute) joue fort à l'intérieur.
- **Vérifié** :
  - `tests/interior.js` contrôle 120 intérieurs de 12 types : aucun meuble dans un mur ou dans un autre meuble, rien hors de la pièce, entrée et portes accessibles ;
  - `tests/npc.js` : aucun occupant dans un meuble ou un mur ;
  - `tests/beach.js` (nouveau) couvre la plage et les boîtes de nuit ;
  - tous les tests existants repassés.

### Version 16 : graphismes, bugs des bâtiments, ville plus vivante
- **Scintillement des bâtiments corrigé** : deux surfaces posées exactement l'une sur l'autre clignotaient (balcons, volets roulants, encadrements de portes, appuis de fenêtres, balcons en double sur les immeubles méditerranéens).
  - Un détecteur automatique (`tests/zfight.js`) parcourt la géométrie réelle de six secteurs (centre, ville, zone industrielle, deux banlieues, ville côtière).
  - Il trouvait environ 23 500 paires de surfaces superposées ; il en reste une seule (1,1 m², un petit objet sur un toit de la ville côtière).
  - Correction générale : quand deux faces coplanaires se recouvrent, la plus petite avance de 1 cm. Le calcul est découpé en tranches pendant la construction des secteurs (2 fois plus rapide que la première version).
- **Bugs des intérieurs corrigés**, trouvés par un nouveau test (`tests/interior.js`, 36 intérieurs de 6 types, 90 avec `SEEDS=15`) :
  - le réfrigérateur traversait le mur de 8 cm ;
  - dans la maison à étage, le grand lit était posé au rez-de-chaussée, juste devant l'entrée ;
  - dans la maison, le canapé bloquait le passage à 10 cm de l'entrée ;
  - dans le hall de bureaux, le comptoir d'accueil mordait sur un canapé ;
  - le sol et les rayonnages de l'entrepôt étaient noirs (métal sans reflet) : sol en béton lissé avec joints, rayonnages peints bleu et orange, reflets de pièce éclairée pour le métal et le carrelage ;
  - murs avec un léger grain d'enduit.

  Le test vérifie aussi qu'aucun objet ne dépasse de la pièce et que l'entrée, les portes et les escaliers sont accessibles à pied (99 % de la surface libre atteinte en moyenne).
- **Piétons** : en entrant dans un immeuble, ils disparaissaient 10 cm dans le mur ; ils disparaissent maintenant sur le seuil.
- **Ciel et lumière** :
  - nuages éclairés par le soleil (bords lumineux, dessous gris) et voile de cirrus en altitude ;
  - brume claire au ras de l'horizon, disque solaire net et halo autour du soleil ;
  - couchers de soleil orangés sur les nuages ;
  - la nuit : ciel bleu nuit au lieu de noir, halo orangé de la ville près de l'horizon, étoiles qui scintillent, halo de lune, éclairage d'ambiance un peu plus présent.
  - En qualité Basse, l'éclairage des nuages est simplifié et les cirrus sont retirés, pour ménager les téléphones.
- **Routes et trottoirs** :
  - fini les grandes taches sombres qui se répétaient tous les 9 m et les fissures en gribouillis ;
  - l'enrobé varie maintenant à grande échelle, calculé selon la position dans le monde, donc sans motif répété ;
  - flaques quand la route est mouillée ;
  - la chaussée mouillée ne fait plus « miroir blanc » ;
  - dalles de trottoir de teintes variées, moins éblouissantes ;
  - toits des immeubles plus sombres et variés (gravier).
- **Façades** :
  - climatiseurs muraux sous certaines fenêtres et jardinières fleuries sur d'autres ;
  - garde-corps de balcons ajourés (main courante et barreaux) autour du joueur, en qualité Haute et Ultra ; plus loin, et en qualités Moyenne et Basse, la version simple ;
  - plus d'équipements sur les grands toits, posés sur le dernier gradin des tours.
- **Nuit** :
  - fenêtres allumées de teintes variées (ampoule chaude, neutre, néon froid, lueur d'écran) et moins éblouissantes ;
  - flaques de lumière des lampadaires plus larges et plus douces ;
  - affiches des colonnes éclairées.
- **Plus de choses dans les rues** :
  - kiosques à journaux et colonnes d'affichage sur les trottoirs du centre ;
  - vélos garés dans les arceaux, et plus d'arceaux ;
  - arbres en fosse avec grille sur les rues ordinaires de la ville, entre les lampadaires ; ils évitent kiosques, abribus et portes ;
  - les bus s'arrêtent aux abribus, attendent 6 à 11 s, puis repartent. Les voitures derrière changent de voie pour les dépasser ;
  - des pigeons près des bancs et des abribus : ils marchent, picorent, et s'envolent tous ensemble quand on approche, quand un passant court ou au premier coup de feu. Ils ne sortent pas la nuit ni sous la pluie.
- **Qualité automatique** selon l'appareil, comme avant. Les ajouts coûteux sont réservés aux qualités hautes (barreaux des balcons) ou simplifiés en Basse (ciel).
- **Vérifié** :
  - `tests/interior.js`, `tests/zfight.js` et `tests/pigeons.js` (nouveau) ;
  - `tests/traffic.js` vérifie les arrêts de bus ;
  - les 8 missions de l'histoire et 2 contrats rejoués par `tests/heists.js` ;
  - tous les tests existants repassés.

### Version 15 : police façon GTA, grand banditisme, armes arcade, chutes physiques
- **Police** :
  - Elle ne fonce plus droit sur toi. Elle te suit en décalé, colle ton coin arrière et tente de te faire partir en tête-à-queue (manœuvre PIT).
  - Une voiture devant toi ralentit pour t'encadrer. Une voiture qui arrive en face serre à droite et te laisse passer, et elle freine si un choc de face est imminent.
  - Quand tu es arrêté, elle se gare en biais pour te bloquer.
  - Barrages et hélicoptère dès 3 étoiles.
  - La circulation se range plus tôt devant les sirènes.
- **Arrestation réaliste** : plus d'arrestation « à distance ».
  - Si tu restes immobile, deux agents descendent : l'un vient à ta portière (celle qui est libre), l'autre couvre devant la voiture.
  - « Police ! Coupe le moteur et sors du véhicule ! » : on te sort de la voiture, tu lèves les mains, puis tu les mets dans le dos pour les menottes.
  - Fondu au noir, puis tu ressors à pied devant le commissariat le plus proche, avec une amende.
  - Tant que l'agent n'est pas sur toi, tu peux encore repartir. À pied, un agent qui te rattrape t'interpelle aussi.
- **Grand banditisme (histoire en chaîne)** : Lucien Varenne, receleur fictif du quartier industriel, t'attend à sa planque (marqueur rouge « V »). Chaque réussite débloque la mission suivante :
  1. Les présentations (vol sur commande)
  2. La cargaison (transport, avec des poursuivants armés)
  3. Sortir Nico (exfiltration sous le feu, puis 2 étoiles)
  4. Repérage de la bijouterie
  5. La voiture de fuite (garage gardé)
  6. Le coup de la bijouterie (braquage, 3 étoiles)
  7. Le fourgon blindé (interception)
  8. Le grand coup à la Banque Centrale (4 étoiles)

  Ensuite, Varenne propose des contrats à répétition : vol sur commande, transport, exfiltration. Les lieux sont trouvés sur la carte : planque dans un entrepôt de la zone industrielle, bijouterie, banque du centre, garage et hangar.
- **Armes arcade**, sans sang :
  - un pistolet, puis un pistolet-mitrailleur, reçus pendant l'histoire ;
  - touche G ou clic (voir version 19) pour tirer, Q pour changer d'arme ; boutons « Tir » et « Arme » sur écran tactile ;
  - visée automatique sur la cible la plus proche devant toi (ennemis d'abord), avec un réticule rouge ; on peut aussi tirer depuis la voiture ;
  - les ennemis ripostent à pied et en voiture, et les poursuivants tirent en roulant ;
  - une personne touchée tombe et reste à terre ;
  - les coups de feu font fuir les passants, et tirer près de la police fait monter les étoiles.
- **Santé à pied** : barre sous la mini-carte et bord de l'écran rouge quand tu es touché. La santé remonte lentement jusqu'à 60 %. À zéro, tu es transporté à l'hôpital le plus proche, avec des frais.
- **Piétons** :
  - **Course réaliste** : environ 11 km/h pour un passant qui fuit et 16,5 km/h pour toi, au lieu de 16 et 19 km/h. La foulée suit les mesures réelles : 1,05 m à 11 km/h, 1,5 m à 16 km/h, 1,9 m à 22 km/h, soit 170 à 185 pas par minute.
  - **Chute physique** quand ils sont percutés : le corps est projeté selon la vitesse, par-dessus le capot et le toit au-delà d'environ 25 km/h. Il tourne en l'air, rebondit, glisse, puis s'allonge sur le dos ou sur le ventre, bras et jambes relâchés.
  - En dessous d'environ 40 km/h, la personne se relève et s'enfuit ; au-delà, elle reste à terre.
  - **Traces discrètes** au sol, qui s'effacent en 2 minutes.
  - Distances mesurées : environ 5 m de projection à 15 km/h, 19 m à 50 km/h, 35 m à 80 km/h.
  - Les policiers à pied tombent de la même façon.
- **Vérifié** :
  - `tests/heists.js` joue les 8 missions de l'histoire puis 2 contrats de bout en bout, avec de vrais tirs sur les gardes ;
  - `tests/arrest.js` couvre l'interpellation complète et la poursuite : 0 choc de face en poursuite (hors barrages), manœuvres PIT observées ;
  - `tests/ragdoll.js` couvre la projection, aucune partie du corps sous le sol, le relevé ou non, et la cadence de course.

### Version 14 : circulation dense
- **Plus de voitures**, dans les deux villes, les banlieues, sur l'autoroute et sur les routes de campagne :

  | Qualité | Avant | Maintenant |
  |---|---|---|
  | Basse | 18 | 55 |
  | Moyenne | 28 | 110 |
  | Haute | 40 | 190 |
  | Ultra | 48 | 240 |

- **Rayon resserré autour du joueur** : 220 à 340 m au lieu de 500 m. Une partie des voitures apparaît loin devant, dans la direction du regard, pour que les rues que l'on voit restent animées. Résultat en qualité Haute, mesuré au centre-ville : environ 40 voitures à moins de 200 m, contre environ 8 avant.
- **Avenues et grands axes plus chargés** que les petites rues.
- **Rendu instancié des voitures lointaines** : au-delà d'environ 55 m, elles sont dessinées par groupes, avec 2 appels de dessin par modèle. 150 voitures coûtent ainsi environ 15 appels de dessin, au lieu d'environ 140 pour 60 voitures avec l'ancienne méthode.
  - Les voitures proches gardent leur maillage complet : roues qui tournent, feux stop, enseigne de taxi.
  - Les maillages des voitures qui disparaissent sont recyclés : pas de nouveau matériau à chaque apparition.
- **Simulation plus légère** :
  - chaque voiture ne regarde que ses voisines (grille de 48 m) ;
  - au-delà de 190 m, une voiture n'est mise à jour qu'une image sur deux ;
  - en qualité Haute, le trafic coûte environ 1 ms par image pour 190 voitures (machine de test).
- **Moins de blocages** :
  - une voiture arrêtée derrière un obstacle immobile (ta voiture, une épave) change de voie ou le contourne ;
  - deux voitures qui tournent dans un carrefour ne se bloquent plus mutuellement ;
  - une voiture coincée longtemps loin du joueur est retirée.
- **Vérifié par `tests/traffic.js`** : nombre de voitures atteint, 0 voiture hors chaussée, 0 accrochage spontané, plus longue immobilisation inférieure à 30 s, feux rouges compris.

### Version 13 : missions, argent, achats
- **Missions libres et répétables**, une soixantaine dans 6 × 6 km de ville. Ce sont des cercles lumineux sur la route, avec une lettre colorée sur la mini-carte et la carte. Pour en lancer une, on s'arrête dedans en voiture et on appuie sur E (bouton Action sur écran tactile).
  - **Livraisons chronométrées** (L, vert) : normale, fragile (chaque choc abîme le colis) ou urgente.
  - **Taxi** (T, jaune) : trois clients à la suite. Un vrai piéton attend sur le trottoir, marche jusqu'à la voiture puis descend à l'arrivée. Une note sur 5 baisse à chaque choc, et le pourboire dépend de la note et de la vitesse.
  - **Courses de rue** (C, violet, dès le niveau 2) : environ 2 km, trois adversaires, décompte et points de passage. Les adversaires sont de vraies voitures physiques : ils freinent avant les virages, contournent le trafic et peuvent être percutés.
  - **Semer la police** (S, bleu, niveau 3) : on démarre avec 2 ou 3 étoiles.
  - **Poursuite** (P, rouge, niveau 4) : rattraper une voiture volée et l'immobiliser en la percutant. C'est de l'arcade, sans arme, et la police ne s'en mêle pas.
- **Médailles** bronze, argent et or, selon le temps, la place, la note ou l'état du colis.
  - La meilleure médaille est gardée pour chaque mission, et une première médaille ou un record rapporte un bonus.
  - Une série de réussites ajoute 10 % par mission enchaînée, jusqu'à 50 %.
  - Après chaque mission, la plus proche est proposée au GPS.
- **Argent et niveaux** : on commence avec 1 500 €. L'argent et le niveau s'affichent en haut à droite, avec la barre d'expérience. Chaque niveau débloque des missions ou des voitures.
  - La police qui t'arrête prend une amende de 5 %, plafonnée à 2 000 €.
- **Achats** :
  - **Concession** : voitures de 9 000 € à 68 000 €, la sportive au niveau 5. Le garage personnel permet de ressortir gratuitement ses voitures, et l'exemplaire laissé ailleurs est rapatrié.
  - **Garage** : réparation payante et peinture (350 €, qui fait perdre ta trace à la police si elle ne t'a pas vu). On peut aussi « garder » une voiture prise dans la rue en payant ses papiers.
  - **Améliorations** des voitures à toi : moteur (+12 % de couple par niveau), freins, pneus, blindage (−18 % de dégâts par niveau) et nitro (touche N ou bouton NOS, 3 s de poussée).
  - **Propriétés** : des panneaux « À VENDRE » sont plantés devant certaines maisons, commerces, immeubles et entrepôts. Chacune rapporte chaque jour de jeu (≈ 24 min à vitesse normale).
  - **Boutique de vêtements**, dans les centres commerciaux : haut, pantalon, chaussures, casquette ou bonnet, lunettes. Un aperçu s'affiche sur ton personnage avant d'acheter.
- **Sauvegarde** automatique dans le navigateur, en localStorage. Si le navigateur la bloque, le jeu fonctionne quand même et le menu prévient que la progression sera perdue en quittant.
  - Le menu affiche aussi le résumé de la carrière, propose « Abandonner la mission » et permet de recommencer avec « Nouvelle partie ».
- **Vérifié** :
  - le test `tests/missions.js` (46 contrôles) joue chaque type de mission jusqu'au bout, ainsi que l'échec, les améliorations, le nitro, l'achat d'une propriété et ses revenus, la concession, les vêtements et la taille de la sauvegarde ;
  - les suites existantes passent toujours (complète 38/38) ;
  - aucun shader compilé en cours de partie ;
  - coût des missions : ≈ 0,13 ms par image pendant une course à trois adversaires (simulation physique comprise ≈ 0,3 ms).

### Version 12 : ombres, jardins, détails, intérieurs
- **Ombres** :
  - carte d'ombre deux fois plus fine près du joueur (qualité Moyenne : 2048 px sur ±62 m ; Haute : 4096 px sur ±95 m) ;
  - centre de l'ombre calé sur la grille des texels dans le repère du soleil, pour que les bords d'ombre ne scintillent plus quand on avance ;
  - à l'intérieur des bâtiments, la lampe principale projette des ombres (meubles, cloisons), avec un éclairage plus contrasté.
- **Jardins** :
  - devant les maisons : massifs fleuris en bordure, poubelles près de la rue ;
  - derrière : terrasse dallée avec salon de jardin et parasol, potager en rangs, balançoire ou trampoline, étendoir à linge, vasque, petite serre, cabane, arbustes en limite de terrain, pas japonais ;
  - les maisons de campagne ont une version plus simple (terrasse, étendoir, vasque, massifs).
- **Détails des maisons** : gouttières et descentes d'eau, panneaux solaires sur un pan de toit (une maison sur quatre), paraboles, coffret électrique et applique près de la porte.
- **Intérieurs** :
  - plinthes et corniches, fauteuil, tapis, poignées d'armoire, porte-serviettes et meuble de salle de bain ;
  - commerces : panneaux de rayon suspendus, bandes de prix, paniers et tapis d'entrée ;
  - entrepôts : palettes, lignes jaunes au sol, chariot élévateur plus détaillé, porte sectionnelle ;
  - parquet moins orangé.

### Version 11 : supercar redessinée, fluidité, image
- **Carrosserie de la supercar** : la caisse n'est plus faite de profils extrudés mais d'une seule surface lisse, construite à partir de 170 sections transversales qui suivent des courbes continues.
  - Lignes : nez plongeant, ailes avant bombées, flanc creusé jusqu'à une vraie prise d'air en creux, hanches arrière larges, pavillon en goutte d'eau, poupe tronquée.
  - Les passages de roues sont découpés dans la surface. Vitrages, entrées d'air et bas de caisse appartiennent à la même surface, donc sans couture.
  - Phares effilés posés sur la crête des ailes, feux arrière en C, rétroviseurs sur un pied fin.
  - Jantes à 10 branches galbées, avec écrous et cache-moyeu. Pneus à flancs bombés et rainures, disques ventilés.
- **Fluidité** :
  - la caméra de conduite vise un point amorti (fini les tremblements dus aux petites oscillations de la voiture) ;
  - derrière un obstacle, elle se rapproche vite mais sans saut d'image ;
  - les passants au-delà de 90 m sont reposés une image sur deux ;
  - les éoliennes apparaissent une cellule par image (plus d'à-coup en roulant vite).
- **Image** : halo lumineux (bloom) ajouté au post-traitement, discret de jour (reflets) et plus marqué la nuit (phares, vitrines, lampadaires). Calcul à un quart de la résolution, préparé pendant l'écran de démarrage (0 shader tardif sur le parcours complet).

### Version 10 : fenêtres rétablies, mouvements, profondeur, image, animations
- **Fenêtres rétablies partout.** Le contrôle visuel de la version 9 pouvait se tromper sur certains appareils : quand la lecture des pixels échoue, il croyait les bâtiments invisibles et passait sur des façades sans fenêtres. Il vérifie maintenant d'abord que la lecture des pixels fonctionne (sinon il ne conclut rien), et ne juge plus qu'un bâtiment est invisible tant qu'une seule couleur reste au fond de l'image.
- **Mouvements plus naturels et fluides** :
  - la marche se transforme progressivement en course, sans changement brusque de pose ;
  - les démarrages et les arrêts se font en douceur, avec de petits pas au début et à la fin ;
  - le corps ne « tombe » plus quand un pied quitte le sol ;
  - au repos, le poids passe d'une jambe à l'autre, la personne regarde autour d'elle et bouge un peu les mains ;
  - le joueur a de l'inertie : environ 0,3 s pour prendre de la vitesse, et il freine avant de faire demi-tour ;
  - les passants lointains sont animés à chaque image (avant, une image sur deux) ;
  - mesures (`tests/gait.js`) : aucune articulation ne saute entre deux images, pieds au sol à 2,2 cm près en marche.
- **Façades en profondeur** :
  - les fenêtres sont en retrait de 16 à 22 cm : selon l'angle, on voit le tableau, la voussure ombrée et l'appui, et la vitre porte l'ombre du haut de l'ouverture ;
  - appuis de fenêtres en relief (vraie géométrie) près du joueur ;
  - arêtes adoucies et pied de mur assombri.
- **Intérieurs plus riches** : tableaux encadrés, rideaux et tringles, bibliothèques remplies de livres, lampadaires, vases de fleurs, vaisselle sur les tables, bouteilles et ustensiles sur les plans de travail, horloges, plantes en pot moins cubiques, plafonds plus clairs.
- **Image** : post-traitement en qualité Moyenne et au-dessus. Il ajoute un anticrénelage FXAA quand le matériel n'en a pas (téléphones) ou garde le MSAA ×4 matériel (ordinateurs), un étalonnage léger (couleurs plus riches, contraste doux, ombres légèrement froides) et un vignettage discret. `?post=0` le désactive.
- **Animations** :
  - les portes des bâtiments s'ouvrent quand on approche, que ce soit le joueur ou un passant : battant en bois ou portes vitrées coulissantes ;
  - on entre en marchant vers la porte ouverte, et la porte s'ouvre aussi derrière soi en sortant ;
  - oriflammes qui ondulent ;
  - éoliennes sur les collines, visibles jusqu'à 4 km, avec rotors qui tournent plus vite sous la pluie et feu rouge clignotant la nuit ;
  - vols d'oiseaux qui battent des ailes, le jour.
- **Vérifications** :
  - tous les tests passent, `full.js` 38/38 compris, plus deux nouveaux : `gait.js` et `regions.js` ;
  - aucun shader compilé en cours de partie (59 programmes) ;
  - au plus une tranche de construction au-dessus de 12 ms (les sites de village sont maintenant calculés un par tranche).

### Bâtiments invisibles : contrôle visuel au démarrage (version 9)
- Pendant l'écran « Préparation », le jeu dessine hors écran un bâtiment et un toit avec les vrais shaders, près du départ, dans la ville côtière et au bout de la carte, puis il lit les pixels. Si un GPU compile le shader sans erreur mais ne dessine rien, le jeu passe sur la façade simplifiée, puis, si besoin, sur un matériau standard. Les résultats s'affichent avec F3. Testé en simulant un GPU qui n'affiche rien : la bascule est automatique.
- Les sphères englobantes des bâtiments et des toits sont calculées sur les instances réelles, relief et hauteur compris : un bâtiment ne peut plus être retiré à tort de l'affichage.
- La région de bâtiments où se trouve le joueur, et les huit voisines, sont construites immédiatement : plus de ville vide quelques images après un saut (mesure : 0 image, contre 8 avant). `node tests/regions.js` le vérifie.

### 0. Matériaux des bâtiments en haute qualité (version 8)
- **13 matériaux texturés** pour les maisons, immeubles, commerces, hangars et toits : enduit lissé, crépi, brique rouge, brique claire, pierre de taille, béton banché, bardage bois, bac acier, tuiles romanes, ardoises, gravier de toiture, moellons, panneaux d'aluminium.
- **Relief réel à la lumière** : chaque matériau a sa carte de relief, dont le jeu tire au chargement les normales, la rugosité et l'occlusion des creux (joints de briques, rangs de tuiles, pierres bombées).
- **Détails de façade** : appuis de fenêtres en pierre avec leur ombre portée, linteaux sur les façades en brique, ombre dans l'embrasure des fenêtres, chaînes d'angle en pierre et encadrements clairs sur une partie des maisons enduites.
- **Toits** : les rangs de tuiles restent horizontaux et suivent la pente de chaque pan. Le choix entre tuiles et ardoises se fait selon la couleur du toit. Les pignons sont enduits. Les normales des toits sont maintenant correctes, alors qu'avant elles étaient faussées par l'étirement des toits.
- **Églises et chapelles** en moellons texturés.
- **Choix du matériau** propre à chaque bâtiment : vieux quartier plutôt en pierre, tours d'habitation en brique ou béton, longères en moellons, granges en bardage, hangars en bac acier, ville côtière en enduit.
- **Taille selon l'appareil** : 1024 px sur un ordinateur puissant (environ 140 Mo de mémoire graphique), 512 px sur téléphone (environ 36 Mo), 256 px sur un appareil faible. On peut forcer la taille avec `?tex=1024`, `?tex=512` ou `?tex=256`, ou désactiver les textures avec `?tex=0`. F3 affiche la taille utilisée.
- **Coûts mesurés** : environ 2,3 Mo de plus dans le fichier. Aucune différence mesurable de temps de rendu dans le navigateur de test. Aucun shader compilé en cours de partie (55 programmes du début à la fin), aucune erreur. Sans WebGL 2, le jeu garde automatiquement les façades procédurales précédentes.
- **Origine** : création originale, générée par `tools/textures/gen_textures.py` à partir de bruits mathématiques et de motifs d'appareillage. Aucune photo ni texture téléchargée.

### 1. Écrans noirs et à-coups
- Scénario navigateur complet (conduite rapide, ville → campagne, hameau, station, quatre caméras, à pied, intérieur, voiture volée, poursuite 4 étoiles, qualité ↓ ↑, carte) : **0** shader compilé en cours de partie (53 programmes du début à la fin), **0** redimensionnement dangereux, **0** erreur WebGL.
- Bâtiments : garde-fou de shader (bascule automatique sur une version simplifiée si un GPU refuse le shader des façades), récupération après perte du contexte WebGL.
- Construction des secteurs en tranches : sur 66 secteurs de campagne et de villages, au plus **une** tranche dépasse 12 ms (sur environ 3 600).

### 2. Diagnostic intégré
- **F3** (ou menu « Mesures ») : images par seconde, temps d'image avec graphique, pics, mémoire (tas JavaScript si le navigateur le donne, géométries, textures, shaders), secteurs chargés, piétons, voitures, erreurs et réparations de shaders.

### 3. Personnages réalistes
- **Nouveau corps humain** construit à partir du maillage MakeHuman (CC0, voir `vendor/makehuman/SOURCES.md`) : vraies mains à cinq doigts articulés, bras, jambes, visage (yeux, sourcils, lèvres), cheveux, vêtements (manches, pantalons, jupes, manteaux, écharpes, chaussures), proportions naturelles.
- **Animation sur le GPU** (27 os) : toute la foule en quelques appels de dessin, trois niveaux de détail (17 400 / 6 700 / 2 100 triangles). Ancien rendu conservé en secours si l'appareil ne gère pas les textures de sommets.
- **Variété** : âge, genre, poids, musculature, taille et couleurs propres à chacun (19 morphologies distinctes sur 40 personnes tirées au hasard).
- **Mouvements** : marche et course avec pieds posés au sol (écart max 2,3 cm), bras opposés, doigts relâchés ou serrés, inclinaison du corps à l'accélération et dans les virages.

### 4. Monde agrandi
- **Montagnes** : chaînes à crêtes (jusqu'à environ 1 500 m) avec falaises en gradins, roche, neige, limite des arbres ; visibles de loin grâce à un anneau d'horizon (jusqu'à 38 km) et à un brouillard qui dépend de l'altitude.
- **Villages** : un bourg possible par carré de 1,9 km sur terrain plat. Chacun a sa propre disposition : place pavée (fontaine, monument, bancs, lampadaires, tilleuls), église, mairie (perron, drapeaux, horloge), rue de maisons de bourg mitoyennes avec trottoirs, volets et jardinières, commerces (café, boulangerie, épicerie, restaurant) avec store et terrasse, garage avec voitures en attente, puis maisons variées.
- **Maisons** : six formes (classique, en L, toit à quatre pans, longère, moderne à toit plat, maison de bourg) avec lucarnes, garages accolés, jardins, haies ou clôtures, abris, piscines. Aucune grille de copies identiques : tailles, couleurs, toits et détails tirés pour chaque maison.
- **Autoroute** à 2 × 2 voies entre les deux villes, à travers une vallée de campagne (hameaux, villages, forêts, lacs, rivières).

### 5. Ville côtière
- Seconde grande ville au sud, au bord de la mer : plage de sable, promenade, jetée, bateaux, bouées, hôtels et immeubles pastel en front de mer, places, palmiers, parkings, commerces.
- Piétons, trafic et police y fonctionnent comme dans la première ville (mesuré par `tests/coast.js`).

### 6. Vérifications
- Toutes les suites passent : `full.js` 38/38, `verify`, `crowd`, `people`, `places`, `takecar`, `police`, `rural`, `humans`, `coast` ; `station`, `heli`, `officers`, `chase`, `route`, `npc` sans anomalie.
- Campagne et villages (66 secteurs) : **0** bâtiment chevauché, sur la route ou flottant ; **0** voiture garée mal posée ; 1,5 % de cellules de 60 m vides.
- Ville côtière : **0** bâtiment de moins de 2 m, **0** personne dans un mur, mer et terre au bon endroit, trafic sur l'autoroute sans sortie de chaussée.

### Versions précédentes
- Version 6 : écrans noirs corrigés, régulation des performances, relief des bâtiments, intérieurs derrière les fenêtres, police par niveau, campagne détaillée.
- Ville dense (îlots, rues commerçantes, vieux quartier, concessions, garages, centres commerciaux, parkings à étages), arbres EZ-Tree, 14 modèles de voitures, prendre le volant des voitures du monde, garage (réparation et peinture), concession, conduite de la supercar retravaillée, détection de l'appareil et qualité automatique.

## Crédits et licences

- **Three.js r128** (MIT), chargé depuis cdnjs.
- **EZ-Tree 1.1.0** de Daniel Greenheck (MIT) : générateur d'arbres, embarqué et légèrement modifié (voir `vendor/eztree/TEXTURES-SOURCES.md`). Les feuilles sont fournies avec EZ-Tree (MIT).
- **Écorces** : Poly Haven « bark_brown_02 » et « bark_willow_02 » (CC0), TextureCan n° 221 et 588 (CC0). Elles sont réduites à 512 px.
- **Corps humain** : maillage, squelette, poids et cibles MakeHuman (CC0 1.0, assets seulement, aucun code AGPL), convertis hors ligne par `tools/human/build_human.js`. Détails : `vendor/makehuman/SOURCES.md`.
- **Objets des intérieurs** : KayKit Furniture Bits et KayKit Restaurant Bits de Kay Lousberg (kaylousberg.com), Kenney Food Kit (kenney.nl), tous en CC0 1.0 (domaine public). Ils sont convertis par `tools/props/build_props.mjs`. Les licences et les détails sont dans `vendor/props/` et `vendor/props/SOURCES.md`.
- **Textures photo des bâtiments et des sols** (v38) : Poly Haven (polyhaven.com), CC0 1.0 : painted_plaster_wall, white_stucco_02, brick_wall_001, brick_wall_02, white_sandstone_blocks_02, concrete_slab_wall, weathered_plank_siding, corrugated_iron_02, clay_roof_tiles, roof_slates_02, gravel_stones, stone_wall, dirt, rock_boulder_dry, rock_ground, worn_asphalt, concrete_pavement, sand_01. Converties par `tools/textures/gen_photo.py` dans `vendor/bld_textures.js` et `vendor/ground_textures.js` (chaque matériau porte sa source).
- **Objets photoréalistes du pôle et de l'aérogare** (v39) : Poly Haven (polyhaven.com), CC0 1.0 : Barrel_01, wooden_crate_01, concrete_road_barrier, ocean_buoy, lifebuoy, utility_box_01, exterior_aircon_unit, metal_trash_can, WetFloorSign_01, CoffeeCart_01, security_camera_01, hand_truck, cardboard_box_01, steel_frame_shelves_01, modern_arm_chair_01, CashRegister_01, anthurium_botany_01, calathea_orbifolia_01. Avions, bateaux, livrées et bâtiments du pôle sont originaux (code).
- **Personnages numérisés** (v41) : Microsoft Rocketbox Avatar Library (github.com/microsoft/Microsoft-Rocketbox), licence MIT, Copyright (c) Microsoft Corporation : 65 avatars (Female_Adult_01 à 17, Male_Adult_01 à 21, Business, Police, Pilot, Chef, Medical, Security, Construction, Delivery, Sports).
- **Pièces de façade réelles** (v43) : Poly Haven (polyhaven.com), CC0 1.0 : Modular Urban Apartments Facade et Modular Factory Facade (James Ray Cock), Modular Fire Escape, Modular Metal Gutter, Rollershutter Door. Converties et simplifiées par `tools/kitbld/` (les murs percés sont refaits en quelques triangles avec la même texture). Textures de maisons et de toits : blue_painted_planks, grey_roof_01, blue_metal_plate (Poly Haven, CC0).
- **Voiture « Concept Volta »** (v45) : modèle « Car Concept » d'Eric Chadwick / Darmstadt Graphics Group GmbH, Khronos glTF-Sample-Assets (github.com/KhronosGroup/glTF-Sample-Assets), licence CC-BY 4.0. Modifié : géométrie simplifiée, roues redressées, logos et textures supprimés, couleurs ramenées à la palette du jeu.
- **Textures « alu » et herbe** : création originale (`tools/textures/gen_textures.py`, `tools/textures/gen_ground.py`).
- **Panorama des reflets** (v29) : HDRI « Potsdamer Platz » de Poly Haven (CC0), repris du paquet npm `@pmndrs/assets` (CC0), réduit à 512 × 256 et ciel rendu transparent (`tools/env/decode_exr.mjs`, `vendor/env_city.js`).
- Tout le reste est original et généré par le code : bâtiments, voitures, enseignes, vêtements et animations des personnages, villages, ville côtière, sons.

## Choix techniques et limites

- **JavaScript plutôt que TypeScript.** Le jeu doit s'ouvrir sans étape de compilation.
- **Monde déterministe et procédural.** Il est infini : centre-ville, vieux quartier, ville, zone industrielle, banlieues, quartier de villas, puis campagne, forêts, montagnes, lacs, rivières et ponts.
- **Physique maison.** Bicyclette, pneus de Pacejka simplifiés, ABS, antipatinage et correcteur de trajectoire.
- **Bâtiments en boîtes texturées par shader.** Seuls les bâtiments marqués d'un losange orange ont un intérieur. Les intérieurs sont génériques (boutique, hall, maison, entrepôt, commissariat), pas propres à chaque enseigne.
- **Parkings à étages.** On les voit avec leurs voitures, mais on ne peut pas y monter en voiture.
- **Vitres des voitures du monde.** Elles sont opaques et réfléchissantes : il n'y a pas d'habitacle modélisé. Pour ces voitures, la vue intérieure est remplacée par une vue capot.
- **Combat.** Uniquement des armes arcade, sans sang (voir la version 15).
- **Missions (version 13).**
  - Elles sont libres, sans histoire ni personnages récurrents, et seulement dans les deux grandes villes et leurs banlieues : pas en campagne.
  - Les adversaires de course et le fuyard suivent un itinéraire calculé d'avance. Ils ne coupent pas par les parkings et ne font pas de dépassements agressifs.
  - Bloqués pour de bon hors de ta vue, ils sont replacés un peu plus loin sur leur trajet. Ils se tiennent aussi « dans la course » : un peu plus rapides derrière toi, un peu moins devant.
  - Le client du taxi disparaît en montant dans la voiture : il n'y a pas d'animation d'ouverture de portière ni de passager visible à bord.
  - La progression est stockée dans le navigateur. Elle ne passe donc pas d'un appareil à l'autre, et vider les données du site l'efface.
- **Performances.** Les mesures ont été faites dans Chromium avec un rendu logiciel (SwiftShader, 2 cœurs), pas sur un vrai téléphone ni sur un vrai GPU. Les temps d'image absolus de ce rendu logiciel (plusieurs centaines de ms) ne représentent pas un appareil réel. Les indicateurs fiables sont donc structurels : shaders tardifs, redimensionnements, secteurs manquants, appels de dessin et triangles, durée des tranches de construction. Mesure de la version 16 : au centre-ville, la qualité Basse affiche environ 0,8 million de triangles et 600 appels de dessin ; la qualité Haute environ 2,6 millions et 1 500 appels. Au cœur de la ville côtière en qualité Haute : environ 3,1 millions de triangles et 1 150 appels, dont environ 0,2 million pour les balcons détaillés autour du joueur. La qualité automatique corrige si un téléphone est plus lent que prévu.
- **Vitrines et tirs (version 19).**
  - Le vrai intérieur n'est visible qu'à travers la façade d'entrée des commerces, à moins de 32 m, pour 1 commerce (qualité Moyenne) ou 2 (Haute, Ultra). Les autres vitrines proches montrent une fausse pièce en relief. Au-delà de 60 m, c'est la vitrine dessinée d'avant.
  - Les vitrines brisées et les impacts ne sont pas sauvegardés. Les vitrines se réparent quand tu t'éloignes à plus de 400 m. Les impacts les plus anciens disparaissent au-delà de 220 dans le monde et de 16 par voiture.
  - Les impacts sur les bâtiments utilisent leurs volumes de collision (des boîtes) : un trou peut flotter de quelques centimètres devant une corniche ou un balcon en relief.
  - Une balle traverse une voiture dont la vitre est tombée. Elle ne traverse pas les murs.
  - Le garage répare aussi les pneus et les vitres (90 € par pneu, 120 € par vitre).
- **Assets externes.** Seuls quatre ensembles viennent de l'extérieur, tous vérifiés : arbres EZ-Tree (MIT), écorces (CC0), corps MakeHuman (CC0), objets d'intérieur KayKit et Kenney (CC0). Je n'ai pas trouvé d'ordinateurs ni d'écrans de bureau en CC0 téléchargeables depuis l'environnement de construction : les écrans, claviers et bureaux restent générés par le code. Les objets KayKit et Kenney ont un style low-poly coloré, pas photoréaliste. Leurs licences sont dans `vendor/`. Je n'ai pas trouvé de bâtiments ou de villages téléchargeables sous licence sûre et assez légers pour un seul fichier HTML : ils restent générés par le code.
- **Routes.** Le réseau suit une grille : les routes de montagne ne serpentent pas vraiment. Elles contournent les reliefs trop forts et les petites routes suivent le terrain, mais il n'y a pas de lacets.
- **Textures.** Les matériaux des bâtiments sont des images WebP embarquées, décompressées au chargement. Il n'y a pas de format compressé côté GPU (KTX2/Basis), ce qui demanderait un décodeur supplémentaire. La taille s'adapte donc à l'appareil. Les autres textures (routes, trottoirs) restent dessinées au lancement. La mémoire est tenue par la taille des textures et le déchargement des secteurs lointains.
- **Personnages.** Ils n'ont pas de visage photographique ni d'expressions faciales. Les vêtements sont dessinés par shader sur le corps, sans tissu simulé.
- **Campagne.** Les petites routes se conduisent (surface goudronnée ou terre), mais le trafic ne circule que sur les grandes routes. Les animaux sont immobiles.
- **Police, armes et banditisme (version 15).**
  - Les policiers ne tirent pas : ils poursuivent, bloquent et interpellent.
  - Seuls les ennemis (gangs, vigiles) ripostent.
  - On ne peut pas viser les passants : la visée automatique ne verrouille que les ennemis, puis les policiers.
  - Le braquage se joue devant l'entrée (arme en main), pas à l'intérieur du magasin.
  - Les complices disparaissent en montant en voiture, comme les clients du taxi.
  - Les voitures ennemies hors d'usage s'arrêtent net : pas d'explosion ni de fumée.
  - La chute des personnages est une physique simplifiée du corps entier (trajectoire, rotation, rebonds, position couchée), pas un squelette physique articulé membre par membre.
  - Dans une circulation très dense, la police met parfois plus de temps à arriver jusqu'à toi.
- **Graphismes (version 16).**
  - L'éclairage reste celui d'un jeu web léger : un soleil, un ciel, des ombres près du joueur, sans illumination globale ni occlusion ambiante. Les lampadaires éclairent la route par des « flaques » de lumière, pas par de vraies lumières ; entre deux lampadaires, la chaussée reste sombre la nuit.
  - Les flaques n'apparaissent que sur la chaussée, pas sur les trottoirs, et ne reflètent que le ciel (pas les bâtiments ni les phares).
  - Pour les textures étirées ou décalées, j'ai inspecté des façades de près (centre, ville, zone industrielle, ville côtière) sans en trouver, mais il n'existe pas de test automatique pour ce défaut : si tu en vois un, envoie-moi une capture avec l'endroit.
  - Le détecteur de scintillement ne regarde que six secteurs et les surfaces de plus de 4 cm². Il peut rester de petits cas ailleurs.
  - Les pigeons, les kiosques et les colonnes d'affichage sont décoratifs : on ne peut pas interagir avec eux, sauf faire envoler les pigeons.
  - Les nouveautés visuelles ont été vérifiées par captures dans un navigateur à rendu logiciel, pas sur un vrai téléphone.
- **Bâtiments, plage et nuit (version 17).**
  - Les intérieurs sont génériques par type (un café ressemble à un autre café, avec des variations de taille et de mobilier), pas propres à chaque enseigne.
  - Les grandes tours vitrées du centre ne s'ouvrent pas toutes.
  - Les baigneurs ne nagent pas vraiment : ils se tiennent debout dans l'eau ou font la planche. On ne peut pas se baigner soi-même.
  - Une voiture rapide peut encore traverser un baigneur avant qu'il ait le temps de s'écarter : ils ne sont pas dans la physique des collisions.
  - Dans la boîte de nuit, on ne peut ni danser ni commander au bar.
  - Les danseurs bougent sur place, sans se déplacer sur la piste.
  - Les danseuses et les danseurs ont des tenues de soirée variées (robes, tops, chemises), sans contenu déplacé.
- **Circulation (version 14).**
  - Les voitures circulent dans les rues des villes, des banlieues, sur l'autoroute et sur les routes principales de campagne, mais pas sur les petites routes de village.
  - Les voitures lointaines, dessinées en instances, n'ont pas d'animation de roues ni de feux stop individuels. Ces détails apparaissent quand elles se rapprochent, vers 55 m.
  - Plus dense, la circulation gêne davantage une conduite à l'aveugle : dans le scénario de test où le conducteur automatique fonce tout droit, il percute plus de voitures qu'avant.
