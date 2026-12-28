# Lot 1 — Nouvelle coquille, tableau de bord, Rédaction, Pages du site, recherche globale

Branche `refonte-admin`. **Aucune fusion ni déploiement sur `main`** (rapport à valider).

## Ce qui est livré

### Coquille d'administration (`src/admin/Admin.tsx`, `tokens.css`)

- **6 entrées** dans la barre latérale : **Tableau de bord**, **Rédaction**, **Médiathèque**, **Pages du site**, **Demandes**, **Réglages**, avec badges dynamiques (contenus à valider, demandes en attente).
- Carte de compte en bas : initiales, nom affiché, rôle, liens **Mon compte**, **Voir le site**, **Se déconnecter**.
- Barre supérieure : fil d'Ariane, champ **Recherche globale** (raccourci **Ctrl/Cmd+K**), bouton **Nouvel article**, utilisateur.
- **Mobile** : barre supérieure (logo, recherche, utilisateur) et barre inférieure **Tableau · Rédaction · Médias · Pages/Compte · Plus** (Plus ouvre Demandes, Réglages, Mon compte, Voir le site, Se déconnecter).
- **Rôles** : le stagiaire ne voit que Tableau de bord, Rédaction, Médiathèque et Mon compte (pas de Pages du site, Demandes, Réglages) ; la matrice serveur du lot 4 reste appliquée (`GET /api/admin/pages` = 403 pour un stagiaire).
- Tous les anciens écrans restent accessibles : `Settings`, `Policy`, `Creatives`, `Prices`, `Partners` dans **Réglages** (onglets) ; `Slots` depuis **Pages du site** (« Photos et vidéos du site » et bouton « Choisir une photo » par emplacement, avec retour) ; `Account` via **Mon compte** ; contenus et formulaires dans **Rédaction** ; devis et messages dans **Demandes**.

### Tableau de bord (`src/admin/Dashboard.tsx`, `/api/admin/overview` étendu)

- Accueil personnalisé (date, prénom/nom affiché, résumé actionnable selon le rôle).
- **À valider** : contenus `pending` avec type, auteur, date, bouton Relire.
- **Demandes en attente** (admin) : devis à traiter et messages à traiter, dernières demandes.
- **Brouillons récents / Vos brouillons** : brouillons et révisions de l'utilisateur (le compte stagiaire ne voit que les siens ; la ligne technique « Rédaction ICT.RTV » est exclue).
- **Médiathèque à classer** : nombre d'images, sans titre ni alt, images historiques à nettoyer (lot 3b).
- **Emplacements sans photo** : compteur sur les 58 emplacements publics, barre de progression et répartition par page (15 pages + Menu, total 58).
- **Partenaires** (admin) et **Activité récente** (journal filtré par rôle).

### Rédaction (`src/admin/Redaction.tsx`, `Items.tsx`, API `GET /api/admin/items/:type`)

- Une entrée unique avec **7 onglets** : Actualités, Événements, Podcasts, Équipe, Statistiques, Programmes, Émissions.
- **Recherche plein texte** (titre, corps, slug), filtres **statut**, **rubrique** et **auteur** (actualités), **date du/au**, **tri** (date, dernière modification, titre A→Z), **pagination** (10/20/50 par page, Précédent/Suivant, compteur) ; bouton Réinitialiser.
- Filtrage, tri et pagination faits **côté serveur** via `GET /api/admin/items/:type?q=&status=&category=&author=&from=&to=&sort=&page=&pageSize=` ; sans paramètre, l'ancienne réponse tableau est conservée (rétrocompatibilité). Les brouillons d'autrui restent invisibles au stagiaire ; les publiés d'autrui sont en lecture seule.
- Formulaires existants conservés (tous types), avec les actions du lot 4 (Modifier, Soumettre / Demander la publication, Publier, Demander des corrections, Dépublier, Supprimer, Historique) et le bouton « Nouvel article » pour Actualités.

### Pages du site (`src/admin/Pages.tsx`, API `GET /api/admin/pages` admin uniquement)

- **15 pages publiques** (Accueil, Créatifs, Services médias, Média, À propos, Actualités, Événements, Podcasts, Équipe, Programmes, Émissions, Contact, Devis, Politique éditoriale, Musique) + **Menu du site** (11 aperçus) : 16 lignes avec URLs FR/EN et état réel des textes et des photos.
- Répartition vérifiée : Accueil 2, Créatifs 21, Média 18, Menu 11, Services 5, À propos 1 = **58 emplacements** ; `home.hero.video` et `home.hero.still` exclus ; `split.media` / `split.production` comptés une fois sur l'Accueil et signalés comme photo partagée sur Média / Créatifs.
- Détail d'une page : URLs et aperçus FR/EN, **Textes de la page** (groupes avec état et bouton vers le formulaire existant : Coordonnées, Politique, Créatifs, Tarifs, Partenaires, contenus), **Photos de la page** (miniatures/état, « Choisir une photo » ouvre Photos et vidéos du site ; le choix direct depuis la médiathèque sans quitter la page est prévu au lot 2), **Contenus liés**.
- Les compteurs de textes reflètent les données réelles (ex. Actualités : « 12 publié(s) / 15 fiche(s) », Créatifs : nombre de champs personnalisés, Tarifs : catégories renseignées, Politique : publiée/brouillon/vide, Coordonnées : x/7 renseignées).

### Recherche globale (`src/admin/SearchPalette.tsx`, API `GET /api/admin/search`)

- Palette ouverte au clic ou par **Ctrl/Cmd+K**, champ focalisé, **Échap** ferme, Tab parcourt les résultats.
- Groupes : **Contenus** (tous types accessibles, publiés + propres brouillons, publiés d'autrui marqués lecture seule), **Médias** (titre, alt, crédit, chemin), **Pages du site**, **Emplacements photo**, **Demandes** (devis/messages, admin seulement).
- Filtrage par rôle côté serveur : un stagiaire ne reçoit ni pages, ni emplacements, ni demandes, ni brouillons d'autrui.
- Un clic ouvre le bon écran : contenu → Rédaction avec le bon onglet, média → Médiathèque, page/emplacement → détail de la page, demande → Demandes avec le bon onglet.

### Médiathèque (transition lot 1, `src/admin/Media.tsx`)

- Entrée fonctionnelle en attendant le lot 2 : liste les fichiers existants (images nettoyées + anciennes vidéos/audios lisibles), recherche titre/alt/crédit, import d'une image (pipeline sharp existant), fiche en tiroir desktop / panneau mobile avec édition des métadonnées selon les droits du lot 4, suppression admin protégée. Dossiers, tags, usages « Utilisé dans », doublons et import multiple arrivent au lot 2.

### Demandes (`src/admin/Requests.tsx`) et Réglages

- **Demandes** : onglets **Devis** (statut, coordonnées, détail, suppression) et **Messages** (traité/à traiter, suppression — route `DELETE /api/admin/messages/:id` ajoutée), admin uniquement.
- **Réglages** : onglets **Coordonnées et réseaux**, **Politique éditoriale**, **Créatifs (textes)**, **Tarifs**, **Partenaires** + raccourci **Comptes** vers Mon compte. Tous les formulaires existants sont réutilisés.

## Fichiers modifiés / ajoutés

| Fichier | Rôle |
|---|---|
| `server/index.ts` | filtres/tri/pagination de `GET /api/admin/items/:type` ; `GET /api/admin/search` ; `GET /api/admin/pages` ; `DELETE /api/admin/messages/:id` ; `overview` complété (drafts, slotsByPage, media) |
| `src/admin/Admin.tsx` | nouvelle coquille 6 entrées, recherche (Ctrl+K), barre mobile, routage des anciens écrans, badges |
| `src/admin/Dashboard.tsx` (nouveau) | tableau de bord centré actions |
| `src/admin/Redaction.tsx` (nouveau) | onglets de types, recherche, filtres, tri, pagination |
| `src/admin/Pages.tsx` (nouveau) | 15 pages + Menu, détail textes/photos/contenus liés |
| `src/admin/SearchPalette.tsx` (nouveau) | palette de recherche globale |
| `src/admin/Media.tsx` (nouveau, transition) | médiathèque lot 1 |
| `src/admin/Requests.tsx` (nouveau) | Demandes : devis + messages |
| `src/admin/Items.tsx` | props `query`, `page`, `onPage` ; pagination ; bouton « Nouvel article » |
| `src/styles/tokens.css` | styles de la coquille, tableau de bord, Rédaction, Pages, médiathèque, recherche, mobile |
| `docs/refonte/lot1/` | ce rapport, captures, scripts et résultats de tests |

Aucune nouvelle migration : le lot 1 s'appuie sur les colonnes et tables du lot 4 (`status`, `created_by`, `live_*`, `handled_at`, `schema_migrations`).

## Tests

### API (`docs/refonte/lot1/tests/test_lot1.mjs`, `resultat-tests-lot1.txt`)

**57 vérifications réussies, 0 échec** sur serveur local temporaire (12 articles publiés, 2 brouillons, 1 en attente, auteur, image, emplacement rempli, devis, message) :

- `GET /api/admin/items/news` sans paramètre = tableau complet rétrocompatible (15) ; avec paramètres = `{items,total,page,pageSize,pages}` : 5 par page / 3 pages, page 2 distincte, page hors limite ramenée à la dernière, `pageSize` plafonné à 50.
- Recherche `q` titre et corps ; filtres statut (`draft` 2, `pending` 1), rubrique (Sport 5, insensible à la casse), auteur (6), date du/au (4) ; tri date décroissante, titre A→Z, dernière modification ; type vide paginé.
- Droits : liste stagiaire 14 contenus sans le brouillon admin, publiés d'autrui `readOnly`, recherche « secret » vide pour le stagiaire et 1 résultat pour l'admin.
- Recherche globale admin : contenus (Gamma 4), pages + emplacements (Média), demandes (Client Alpha), médias (Photo) ; stagiaire : aucun groupe demandes/pages/emplacements, brouillon admin absent ; recherche vide → groupes vides ; sans session 401.
- Pages : 16 pages dans l'ordre, 58 emplacements comptés une fois (Accueil 2, Créatifs 21, Média 18, Menu 11, Services 5, À propos 1, Actualités 0), hero exclus, photo partagée `split.media` signalée à part, compteur rempli 1/58, URLs FR/EN, groupes textes, compteur réel des contenus ; stagiaire 403, sans session 401.
- Overview : `drafts`, `slotsByPage` (16 entrées, total 58), `media` (total, missingAlt), `pending`, devis/messages ; stagiaire sans devis/messages ni brouillons d'autrui.
- Non-régression publique : API `/api/items/news` inchangée (12 articles, aucun champ de workflow), page article 200, sitemap généré.

### Navigateur (`docs/refonte/lot1/tests/test_lot1_ui.py`, `resultat-tests-lot1-ui.txt`)

**67 vérifications réussies, 0 échec** (Chromium 1440 et 390) :

- Admin : 6 entrées exactes + carte de compte ; tableau de bord (tous les blocs, compteur 1/58, progression 2 %) ; recherche (focus, Échap, Ctrl+K, groupes Pages/Emplacements/Contenus/Demandes, clic page → détail) ; Pages (16 lignes, Menu du site, 1/58, détail Créatifs 21 emplacements, « Choisir une photo » → Photos avec retour, « Ouvrir » les textes → Réglages · Créatifs) ; Rédaction (7 onglets, pagination 10 → page 2, recherche Gamma 4, filtre Brouillon 2, rubrique Sport 5, tri A→Z, 20/page 15 contenus) ; Réglages (onglets + formulaires existants) ; Demandes (devis + messages, marquer traité) ; Médiathèque (liste, métadonnées enregistrées, import d'une image) ; mobile (barre inférieure, 0 débordement sur Tableau/Rédaction/Pages/Médiathèque/fiche, bouton Plus).
- Stagiaire : 3 entrées seulement, tableau de bord sans demandes, recherche sans pages/emplacements/demandes/brouillon admin, Rédaction accessible avec ses brouillons seulement, Médiathèque accessible, mobile (Tableau, Rédaction, Médias, Compte, Plus) sans débordement.
- 0 erreur JavaScript ; seules erreurs console attendues : 401 du test de session au chargement (les deux rôles) et 422 de la soumission incomplète dans les tests du lot 4.
- Captures : `docs/refonte/lot1/shots/` (`dashboard-1440.png`, `redaction-1440.png`, `search-1440.png`, `pages-1440.png`, `page-detail-1440.png`, `settings-1440.png`, `requests-1440.png`, `media-1440.png`, `dashboard-mobile-390.png`, `redaction-mobile-390.png`, `pages-mobile-390.png`, `media-mobile-390.png`, `intern-dashboard-1440.png`, `intern-redaction-1440.png`, `intern-dashboard-mobile-390.png`).

### Non-régression des lots précédents

- `test_lot3a.mjs` : **118/118** ; `test_lot4.mjs` : **156/156** ; `test_youtube.py` : **48/48** (sélecteurs d'administration mis à jour pour la nouvelle coquille) ; `test_lot4_ui.py` : **46/46** (mis à jour pour la nouvelle coquille).
- `npm run build` : OK.

## Procédure de retour arrière

- **Code** : `git revert <commit du lot 1>` sur `refonte-admin`, puis `npm run build`. Aucune migration n'est ajoutée par ce lot ; les colonnes/tables du lot 4 restent utilisées par l'ancienne interface.
- **Base** : aucune restauration nécessaire pour le lot 1 ; pour un retour avant le lot 4, voir `docs/refonte/lot4/LOT-4.md` (sauvegarde SQLite à restaurer).
- **Fichiers** : aucun média supprimé ni déplacé par le lot 1.

## Dépendances / suite

- **Lot 2 (Médiathèque)** : remplacera `Media.tsx` (transition) par la grille complète (dossiers, tags, fiche avec « Utilisé dans », doublons, import multiple) et branchera « Choisir une photo » de Pages du site / couvertures directement sur la médiathèque sans quitter la page.
- **Lot 5 (éditeur TipTap)** : remplacera le formulaire d'article actuel ; les autres types gardent leurs formulaires.
- Le lot 3b (nettoyage des images existantes) reste non demandé.
