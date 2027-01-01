# Handoff d'implémentation — ICT.RTV « Signal » (v3)

À lire : `DESIGN.md`, `docs/design-contract.md`, `src/styles/tokens.css` (base), `src/styles/v2.css` (DA Air à surcharger), `src/styles/news.css`, `src/styles/team.css` (admin), `src/admin/Tasks.tsx`, `server/team.ts`.

## Fichiers créés / modifiés
- `src/styles/signal.css` (nouveau, importé **en dernier** dans `src/main.tsx`) : surcharges de tokens (rayons 2–4 px, surfaces, ombres supprimées, tokens motion), typographie, boutons/chips/filets, onde et libellés à filet gradué, cartes, navigation, accueil, actualités, formulaires.
- `src/components/Onde.tsx` (nouveau) : élément signature « onde » (`<div class="onde">`), inséré dans l'accueil (à propos, pied de page).
- `src/components/Nav.tsx` : durées d'ouverture/fermeture du menu resserrées (≤ 300 ms, sortie plus courte).
- `src/transition.ts`, `src/reveal.ts` : entrées en ease-out plus brèves (rideau 600 ms / sortie 480 ms, titre 650 ms, révélations 550 ms).
- `src/admin/Tasks.tsx` : `view: 'kanban' | 'list' | 'chrono' | 'calendar'`, composants `TaskChrono`, branchement `TaskCalendar`, `TaskDrawer` accepte `defaultDue` (date préremplie), `reschedule()` (PATCH `dueDate`), export du tiroir pour le calendrier.
- `src/admin/TaskCalendar.tsx` (nouveau) : calendrier mensuel (semaine du lundi au dimanche, jour local Douala), navigation mois/précédent/suivant/aujourd'hui, chips de tâches par jour, panneau du jour, glisser-déposer d'une tâche vers un autre jour.
- `src/admin/Admin.tsx` : entrée « Calendrier » dans la barre latérale (et « Plus » mobile), ouvre `Tasks` sur la vue calendrier ; `TITLES.calendar`.
- `src/styles/team.css` : styles `.tk-cal*`, `.tk-chrono*`, `.tk-viewtabs`, mouvements courts et `prefers-reduced-motion`.

## Jetons et contraintes
- Couleurs : Nuit `#000`, Craie `#F5F3EE`, surfaces `#0F0F12` / `#16161A` / `#18181D`, filet `rgba(245,243,238,.14)`, Violet `#7833D8` **aplat**, Lilas `#C29BFF` libellés seulement.
- Rayons : photo 2 px, bouton/champ 3 px, carte 4 px. Aucune ombre colorée, aucun dégradé.
- Typo : Archivo 500/800, Archivo Expanded 900 (titres d'émissions), Chivo Mono 500 (libellés, chiffres `tabular-nums`).
- Motion : `--ease-out: cubic-bezier(.23,1,.32,1)`, `--ease-in-out: cubic-bezier(.77,0,.175,1)`, appui `scale(.97)` 120 ms, survol/état 150 ms, menu 250/200 ms, panneau 350/280 ms. Jamais `transition: all`, jamais `scale(0)`, jamais `ease-in`, rebond interdit hors geste. Survols sous `@media (hover:hover)`. `prefers-reduced-motion: reduce` neutralise tout.
- Images : variantes responsives existantes (`srcset` 800/1280/1920) conservées ; 1 px de contour intérieur clair sur les photos de contenu, pas sur les logos.
- Ne pas toucher : logo `public/brand/`, textes i18n (sauf ajout de libellés admin en français), données, sauvegardes.

## Calendrier et chronologie (admin)
- Source unique : `GET /api/admin/tasks` (liste déjà chargée dans `Tasks`), filtrée par les filtres existants (`visible`).
- Tâches sans échéance : comptées hors grille, listées à part en chronologie (« Sans échéance »).
- Clic sur un jour : sélectionne le jour (panneau latéral) ; bouton « Ajouter une tâche ce jour » ouvre le tiroir avec `dueDate` prérempli.
- Clic sur une tâche (chip ou ligne) : ouvre le tiroir `TaskDrawer` existant.
- Glisser-déposer : `PATCH /api/admin/tasks/:id` avec `{dueDate: 'AAAA-MM-JJ'}` (accepté par `taskClean`), mise à jour optimiste + rollback en cas d'erreur.
- Statuts couleurs : `todo` filet craie, `doing` filet lilas, `review` filet violet, `done` atténué barré, en retard filet `#E10600`.

## Responsive
- ≥ 1100 px : calendrier + panneau du jour côte à côte ; chronologie pleine largeur.
- < 900 px : panneau du jour sous la grille ; cellules ≥ 44 px de haut ; pas de débordement horizontal (la grille reste dans la carte).
- Vérifier 1440×900 et 390×844.

## Premier artefact à prouver
1. Accueil desktop + mobile : split inchangé, libellés mono avec onde, cartes à filets, boutons à angles nets, aucun halo violet.
2. Actualités : chips rectangulaires, carte à la une + colonne, métadonnées mono.
3. Admin > Calendrier : mois courant, créer une tâche sur un jour, la déplacer par glisser-déposer, l'ouvrir.
4. Admin > Tâches & projets > Chronologie : groupes datés corrects (fuseau Douala), tâches en retard en tête, sans échéance en bas.
