# ICT.RTV — DESIGN.md

**Direction « Signal » (v3 — 1er janvier 2027)** — refonte visuelle du site public `ictuniversity.tv` et du tableau de bord d'administration.
Périmètre : pages publiques FR/EN (Accueil, Média, Créatifs, Actualités, Programmes, Émissions, Événements, Podcasts, Équipe, Services, Contact) et vues d'administration (Tâches & projets, Calendrier, Chronologie).
Références internes : charte graphique ICT.RTV v1.2, `docs/DESIGN-SYSTEM.md`, captures avant refonte (janvier 2027), règles maison `regles-animation-ui`, `regles-couleur-ui`, `regles-interface-ui`.

## 1. Visual Theme & Atmosphere
Un média de nuit, réglé comme une fréquence radio. Le fond reste le Nuit de la marque, le texte la Craie, l'accent le Violet ICT en aplat. Ce qui change par rapport à la DA v2 « Air » : on quitte les cartes très arrondies, les ombres portées et les lueurs violettes pour une **grille éditoriale nette** — angles quasi vifs (2–4 px), filets d'une épingle, repères mono, et un nouvel élément signature : **l'onde**, un filet horizontal gradué de petits traits avec un repère violet, qui ouvre chaque grande section comme le cadran d'un tuner. L'atmosphère est calme, dense et précise : beaucoup de noir, des photos plein cadre, des libellés courts, une seule couleur qui guide l'action. Le grain fin et la trame de points de la charte restent en fond, sans jamais gêner la lecture.

## 2. Color
Règle 60-30-10 tenue partout.
- **60 % fond** : Nuit `#000000` (noir pur du site), texte Craie `#F5F3EE` (contraste > 14:1).
- **30 % surfaces** : `--v2-card #0F0F12`, `--v2-card-2 #16161A`, `--v2-pop #18181D`, `--v2-pop-2 #202027`; filet standard `rgba(245,243,238,.14)`, filet appuyé `.28`. Surfaces séparées par des filets, jamais par une ombre seule.
- **10 % marque** : Violet ICT `#7833D8` **en aplat seulement** — bouton principal unique par écran, bloc du mot-clé dans les titres, état actif d'un onglet/filtre, repère de l'onde. Jamais de violet en texte sur Nuit. Lilas `#C29BFF` réservé aux libellés mono. Violet vif `#A328FD` réservé aux très grands titres.
- **États** : erreur `#E10600` (Angle Mort) en petit texte ou filet ; succès en Craie + coche, sans vert criard. Accents d'émission inchangés (Angle Mort `#E10600`, YAHBAD `#FF3D8B`).
- Interdits : dégradé violet en fond, néon, lueur/box-shadow violette, plus d'un aplat violet par bloc visible.
- Images : cadre `1px` intérieur `oklch(1 0 0 / .10)` sur les photos de contenu (pas sur les logos), rayon 2 px.

## 3. Typography
- **Archivo** (500 texte, 800 titres), **Archivo Expanded Black** (noms d'émissions, chiffres clés), **Chivo Mono** (libellés, index, chiffres, sources, méta). Auto-hébergées, rien d'autre.
- **Titres** : `h1` `clamp(2.8rem, 7.5vw, 6rem)` / 0.94, interlettrage `-0.03em` ; `h2` 0.96 ; titres de section `clamp(2rem, 4.6vw, 4rem)` / 0.95. Jamais plus de deux lignes de titre sans respiration.
- **Corps** : 17 px / 1.6, paragraphes alignés à gauche, largeur max 62ch. Chapeaux `.lead` 1.08–1.7 rem / 1.6.
- **Libellés mono** : `.label` 0.72 rem, capitales, interlettrage `0.18em`, Lilas `#C29BFF`. Un libellé ne contient jamais plus de 6 mots.
- **Chiffres** : `font-variant-numeric: tabular-nums` dans les tableaux, calendriers, compteurs et dates.
- **Casse** : titres FR en phrase (seule la première lettre + noms propres), EN en phrase aussi (pas de Title Case).
- **Échelle en vigueur (v1.8, `src/styles/typography.css`)** : libellé 12 px, note 14 px, texte 16 px, chapeau 18 px, titre de section 24–30 px, titre de page 36–52 px, affiche 38–60 px ; interlignes 1.04 (affiche), 1.15–1.25 (titres), 1.6 (texte) ; aucun texte sous 12 px. Les règles d'administration reprennent la même échelle dans `src/styles/admin.css` (équivalent robuste d'une grille de 8 pt).

## 4. Spacing & Grid
- Échelle 4 px : 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Gouttière de page `clamp(24px, 6vw, 96px)`, contenu max ~1360 px.
- Rythme vertical : un bloc = `clamp(56px, 9vh, 120px)` de respiration ; l'espace au-dessus d'un titre est toujours supérieur à l'espace en dessous (rapport ~2:1).
- Grille éditoriale 12 colonnes sur desktop, 4 sur mobile ; les libellés alignés sur la grille, les filets vont d'un bord à l'autre du conteneur.
- **L'onde** porte la séparation : 11 px de haut, filet 1 px, graduations tous les 12 px, repère violet de 56 px. Une onde par grande section, jamais deux collées.
- Cartes : padding 20–24 px, rayon 4 px ; boutons : rayon 3 px, padding vertical 0.8em / horizontal 1.4em.
- **Échelle d'espacement (v1.8)** : 4, 8, 12, 16, 20, 24, 32, 48, 64 px ; gouttière `clamp(20px, 4vw, 64px)` ; respiration de section `clamp(64px, 7.5vw, 104px)` ; padding de carte 20 px (16 px sur mobile) ; l'espace entre deux groupes vaut au moins le double de l'espace interne.

## 5. Layout & Composition
- **Accueil** : première vue = split Créatifs / Média sous le slogan, inchangé dans sa logique ; bandeau partenaires en marquee ; bloc « Qui sommes-nous » à gauche + deux cartes (réseaux, infos) à droite ; pied de page à trois colonnes (contact, toutes les pages, logo + retour en haut).
- **Pages intérieures** : pain d'épice → libellé mono suivi de l'onde → `h1` → chapeau → contenu. En-tête de page aéré, jamais centré au-delà de deux lignes.
- **Actualités** : filtres en chips rectangulaires (actif = aplat violet), une à la une large + colonne secondaire, grille régulière, métadonnées mono.
- **Admin** : barre latérale Nuit + contenu sur carte `#0F0F12` ; les vues Tâches (Kanban, Liste, Chronologie, Calendrier) partagent les mêmes filtres. Le calendrier mensuel occupe la largeur, 7 colonnes égales, panneau du jour à droite sur desktop, dessous sur mobile.
- **Tableau de bord admin (v1.8, « action-first »)** : une page où l'on décide, pas un rapport. En-tête avec date/heure, période 7 / 30 jours et action principale ; carte d'activité de l'équipe (grand chiffre, évolution, série de points ou de barres, repères du jour) ; puis deux blocs côte à côte — « Contenus » (lignes avec bande de 12 points et pastille d'état) et « À traiter » (file de décisions : tâches en retard, contenus à valider, devis, messages, avec l'action dans la ligne) ; enfin 4 cartes secondaires en 2×2 (Mes tâches, Actualités, Médiathèque, Emplacements) et l'activité récente en bande pleine largeur.
- **Mobile** : une seule colonne, titres `clamp` fluides, cibles tactiles ≥ 40 px, jamais de débordement horizontal.

## 6. Components
- **Boutons** : `.btn` primaire = aplat Violet, texte Craie, rayon 3 px, sans ombre ; `.btn.line` = filet Craie 1 px, fond transparent ; à l'appui `scale(.97)` en 120 ms ; `touch-action: manipulation`.
- **Chips / filtres** : mono ou Archivo 600, filet 1 px, rayon 3 px ; actif = aplat Violet.
- **Cartes** : surface `--v2-card`, filet 1 px, rayon 4 px, pas d'ombre ; au survol (pointeur fin seulement) la surface passe à `--v2-card-2` et le filet s'éclaircit.
- **Photo** : rayon 2 px, filet intérieur clair 10 %, zoom lent déjà en place ; jamais d'image étirée.
- **L'onde** : composant `Onde` / pseudo-élément des libellés de section (filet + graduations + repère violet).
- **Liens** : texte Craie, soulignement discret à l'appui/survol ; focus visible 2 px Lilas, décalé de 3 px.
- **Champs** : libellé au-dessus, fond Nuit, filet 1 px, rayon 3 px, focus Lilas.
- **Calendrier** : grille 7 colonnes, jour = numéro mono, aujourd'hui = pastille violette (pas un halo), tâches = chip de statut (fait = barré atténué, en retard = filet rouge), glisser une tâche sur un jour change son échéance ; panneau du jour avec bouton « Ajouter une tâche ce jour ».
- **Chronologie** : rail vertical à gauche, groupes par date (En retard, Aujourd'hui, Demain, dates suivantes, Sans échéance), lignes compactes ouvertes au clic vers la fiche tâche.

## 7. Motion & Interaction
Règles Better Motion + règles maison (18 règles). Le mouvement sert la continuité et le retour, jamais la décoration.
- **Tokens** : `--ease-out cubic-bezier(.23,1,.32,1)` (entrées, retours d'état), `--ease-in-out cubic-bezier(.77,0,.175,1)` (déplacements). Jamais `ease-in`. Pas de ressort hors gestes.
- **Durées** : appui 120 ms ; survol/état 150 ms ; menu 250 ms entrée / 200 ms sortie ; panneau, modale, tiroir 350 ms / 280 ms ; révélation au scroll 550 ms ; rideau de page 600 ms entrée / 480 ms sortie ; sorties ~20 % plus courtes que les entrées ; toute micro-interaction < 300 ms.
- **Règles** : `transform` et `opacity` seulement (sauf changement de couleur/fond) ; `:active` à `scale(.97)` sur boutons et cartes cliquables ; popovers `scale(.95)` vers/depuis le déclencheur, modales centrées ; `scale(0)` interdit ; pas de rebond ; entrée et sortie animées par paires.
- **Survol** : styles de survol uniquement sous `@media (hover: hover)` ; sur tactile rien ne reste « collé ».
- **Réduction** : `prefers-reduced-motion: reduce` neutralise rides, révélations, Ken Burns et transitions ; les états restent lisibles par la couleur, l'icône ou le texte.
- **Son** : aucun. Pas de whoosh, pas de clic.

## 8. Voice & Brand
- Slogan inchangé : « Un Média, Plusieurs Possibilités. / Let's make it known ».
- Ton : direct, chaleureux, journalistique, sans jargon ; français d'abord, anglais naturel ; libellés d'interface en casse de phrase (« Nouvelle tâche », « Enregistrer »).
- Un bouton dit ce qu'il fait (« Demander un devis », « Créer la tâche ») ; un état vide propose l'action suivante.
- Le logo ne se redessine ni ne se recolore jamais : seuls les fichiers `public/brand/` sont utilisés.
- La charte (`ICT.RTV - Charte graphique`) prime sur toute règle de style en cas de conflit.

## 9. Anti-patterns
- Pas de dégradé, néon, lueur ou ombre colorée autour des boutons/cartes/logo.
- Pas de violet en texte sur fond Nuit ; pas plus d'un bouton violet plein dans un même écran.
- Pas de coins très arrondis (pills > 6 px) sur les boutons, cartes, champs ou filtres ; pas de cartes flottantes sans filet.
- Pas de `transition: all`, pas de `ease-in`, pas de `scale(0)`, pas d'animation > 300 ms sur un état d'interface répété, pas de rebond sur une transition courante.
- Pas de paragraphe centré de plus de deux lignes, pas de texte courant en gras, pas de libellé en Capitales Chaque Mot.
- Pas de survol animé sans `@media (hover: hover)` ; pas de mouvement sans alternative `prefers-reduced-motion`.
- Pas de son, pas d'image étirée, pas de logo retouché, pas de remplacement des polices Archivo / Chivo Mono.
- Pas de contrôle factice (bouton sans action, filtre inactif) ; pas de calendrier ou de chronologie déconnecté des vraies tâches.
