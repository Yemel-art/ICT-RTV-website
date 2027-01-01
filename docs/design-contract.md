# Contrat de design — ICT.RTV « Signal » (v3)

Date : 1er janvier 2027 · Projet : site public `ictuniversity.tv` + administration `/admin` (E:\site de la radio)
Méthode : skill `reference-design-contract` (OpenDesign) + `better-motion`, complétés par `regles-animation-ui`, `regles-couleur-ui`, `regles-interface-ui`.

## 1. But et artefact cible
Refondre l'habillage du site public ICT.RTV (toutes les pages FR/EN) avec une direction plus nette et éditoriale, en gardant le contenu, les routes, le SSR et les fonctions existantes ; appliquer les règles Better Motion aux micro-interactions ; ajouter côté administration un **calendrier mensuel relié aux tâches** et une **vue chronologique** du tableau des tâches.

## 2. Preuves

| Preuve | Source | Confiance |
|---|---|---|
| Palette Nuit #0C0C0E/#000, Craie #F5F3EE, Violet #7833D8 en aplat, Lilas #C29BFF ; dégradé réservé au point du logo | `ICT.RTV - Charte graphique.md`, `docs/DESIGN-SYSTEM.md` | fournie |
| Polices Archivo, Archivo Expanded Black, Chivo Mono auto-hébergées | charte + `src/styles/tokens.css` | fournie |
| DA v2 « Air » actuelle : cartes arrondies 18–24 px, boutons pilules, ombres, lueur violette sur boutons | `src/styles/v2.css` (observé) | observée |
| Captures avant refonte des pages Accueil, Média, Créatifs, Actualités, Programmes, Équipe | `shots/before-*.png` (locales, 1er janvier 2027) | observée |
| Règles motion exactes (appui 0.97 / 120 ms, sorties −20 %, menus 150–250 ms, popover 0.95, pas de ressort, `prefers-reduced-motion`) | skill `better-motion`, `regles-animation-ui` | fournie |
| 60-30-10 et test des yeux plissés | `regles-couleur-ui` | fournie |
| 20 détails d'interface (libellé au-dessus du champ, libellés en casse de phrase, bouton qui dit ce qu'il fait, états vides avec action) | `regles-interface-ui` | fournie |
| Calendrier et chronologie demandés, reliés aux tâches (échéance, statut, fiche tâche, création depuis un jour) | demande utilisateur (1er janvier 2027) | fournie |
| Faisabilité : `PATCH /api/admin/tasks/:id` accepte `{dueDate}` seul ; `put` partiel `taskClean` | `server/team.ts` (observé) | observée |

## 3. Références : garder / changer / ne pas copier

| Référence | Keep (garder) | Change (adapter) | Do not copy (ne pas copier) |
|---|---|---|---|
| Charte ICT.RTV v1.2 | Couleurs, polices, logo, bloc violet, lignes de construction, point, grain + trame de points | Hiérarchie et rythme plus éditoriaux, angle des surfaces | Recolorer ou redessiner le logo ; dégradé en fond |
| DA v2 « Air » (site actuel) | Structure des pages, split accueil, carrousels, grain | Rayons 18–24 px → 2–4 px ; ombres et lueurs → filets ; pilules → chips rectangulaires | Conserver une lueur violette ou des ombres portées lourdes |
| Skill OpenDesign (`reference-design-contract`) | Méthode en 9 sections, contrat traçable, handoff | Adaptation à la charte ICT.RTV | Un clone de marque ou une maquette générique |
| Skill Better Motion | Valeurs exactes, transitions plutôt que keyframes, pas de rebond | Application aux composants existants (GSAP conservé, durées resserrées) | Animations décoratives, `scale(0)`, `ease-in` |
| Tableaux de bord d'outils (Linear, Notion, GitHub Projects) | Lisibilité des vues calendrier/chronologie, densité, filtres | Habillage Nuit/Craie/Violet, composants maison | Copier l'identité, la mise en page ou les libellés |

## 4. Direction retenue (un seul parti)
**« Signal » : une édition nocturne réglée comme un cadran radio.** Le site garde son ADN (noir, craie, violet aplat, Archivo, photos plein cadre) mais gagne une géométrie nette — angles 2–4 px, filets d'une épingle, libellés mono indexés, tableaux de chiffres alignés — et un élément signature, **l'onde** : un filet gradué avec un repère violet qui ouvre les grandes sections. La couleur de marque reste rare (10 %) : un seul bouton violet plein par écran, le bloc du mot-clé, l'état actif. Le mouvement est bref, net et réversible : appui 0.97 en 120 ms, entrées en ease-out, sorties plus courtes, aucun rebond ni lueur.

## 5. Risques et inconnues
- **Beaucoup de règles CSS existantes** (≈1 250 dans `tokens.css`, 270 dans `v2.css`, 190 dans `news.css`) : la refonte se fait par surcouche `src/styles/signal.css` importée en dernier, plus quelques retouches JSX/GSAP ciblées. Risque de spécificité à contrôler capture par capture (desktop + mobile).
- **Régression fonctionnelle** (tâches, calendrier, navigation, SSR) : atténuée par `tsc`, build, tests Playwright locaux sur copie de base (port 3001) et captures avant/après.
- **Cache navigateur** : le CSS est inliné dans le HTML à chaque build (hachage des assets pour le reste) ; le HTML est `no-cache`.
- **Inconnue** : goût final de Jonathan sur le passage des pilules aux chips rectangulaires — le pari est assumé par la demande « nouvelles règles et éléments de design » ; retour arrière possible en retirant les surcharges de rayons dans `signal.css`.
- **Fuseau** : les dates de tâches sont des jours locaux Africa/Douala (`dayStr`), pas des instants UTC.

## 6. Porte de qualité (à vérifier avant livraison)
- [ ] `DESIGN.md` présent avec les 9 titres standard ; contrat et handoff écrits dans `docs/`.
- [ ] Un seul parti visuel cohérent sur toutes les pages publiques (desktop + mobile), aucune lueur violette, aucun violet en texte sur Nuit.
- [ ] Appui 0.97 / 120 ms sur boutons, survols sous `@media (hover:hover)`, `prefers-reduced-motion` respecté, aucune animation d'état > 300 ms hors transitions de page/menu.
- [ ] Calendrier admin : navigation mois, aujourd'hui, pastille du jour, tâches par échéance, panneau du jour, création préremplie à la date choisie, glisser-déposer pour déplacer l'échéance, ouverture de la fiche tâche.
- [ ] Vue chronologique : groupes datés (en retard / aujourd'hui / demain / à venir / sans échéance), tri, accès à la fiche, changement de statut.
- [ ] Filtres des tâches appliqués au calendrier et à la chronologie ; rôles inchangés (stagiaire : mêmes droits qu'avant).
- [ ] `npx tsc --noEmit`, `npm run build`, tests Playwright locaux verts, aucune erreur console sur les pages publiques et l'admin.
