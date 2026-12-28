# Lot 2 — Médiathèque unique, dossiers/tags/usages, réutilisation sans nouvel envoi + retouches du site public

Branche `refonte-admin`. **Aucune fusion ni déploiement sur `main`** (rapport à valider).

## A. Médiathèque unique

### Base de données (migration automatique `l2_media`, idempotente)

- `media_assets` : colonnes ajoutées `folder_id`, `sha256_original`, `original_name` (en plus de `title`, `alt_fr`, `alt_en`, `uploaded_by`, `created_at`, `sha256_stored`, `clean_version`, `cleaned_at` déjà en place).
- Nouvelles tables : `media_folders`, `media_tags`, `media_asset_tags`, `media_usages` (index des usages : emplacements, contenus — couverture et corps HTML `data-media-id`/`/uploads/…` —, réglages et partenaires).
- Dossiers créés à la migration : 16 dossiers de page (Accueil, Créatifs, Services médias, Média, À propos, Actualités, Événements, Podcasts, Équipe, Programmes, Émissions, Contact, Devis, Politique éditoriale, Musique, Menu du site), 7 dossiers de type (Articles, Événements, Podcasts, Équipe, Émissions, Chiffres, Programmes radio), Partenaires, et un dossier par événement existant. Les fichiers existants ne sont pas déplacés (`folder_id` vide = Non classés) ; chemins et liens inchangés.
- `media_usages` reconstruit au démarrage et après chaque écriture d'administration (emplacements, contenus, réglages, partenaires, médias).

### API

- `POST /api/admin/media` : calcule `sha256_original` (fichier reçu) et `sha256_stored` (fichier nettoyé), enregistre `original_name` ; **doublons** : même original ou même fichier nettoyé qu'un fichier existant → réponse `200` avec `duplicate: true` et la fiche existante, aucun fichier ni ligne créés, crédit existant non écrasé.
- `GET /api/admin/media` : `{items,total,page,pageSize,pages,folders,tags,counts}` avec recherche `q` (titre, alt FR/EN, crédit, tags, chemin, nom d'origine), filtre `type` (image/video/audio), `folder` (`all`/`none`/id), `tag` (slug), tri (`recent`/`oldest`/`title`/`size`), pagination (12/24/48/96). Chaque fiche porte `folderId/folderName`, `tags`, `usageCount`, `canEdit`, `canDelete`.
- `GET /api/admin/media/folders` (les deux rôles, avec compteurs) ; `POST/PATCH/DELETE /api/admin/media/folders*` réservés à l'admin (créer, renommer, supprimer : les fichiers du dossier supprimé redeviennent Non classés, jamais supprimés).
- `GET /api/admin/media/tags` (tags + compteurs).
- `GET /api/admin/media/:id` : fiche complète + `usages` (pour un stagiaire, les usages « brouillon d'autrui » sont masqués) + métadonnées (format, dimensions, poids, date, auteur, nom d'origine, empreinte).
- `PATCH /api/admin/media/:id` : titre, alt FR/EN, crédit, dossier (existant ou null), tags (créés/réutilisés, dédupliqués, max 20) ; droits lot 4 (admin ou propriétaire du fichier ; stagiaire peut ranger dans un dossier existant).
- `DELETE /api/admin/media/:id` : admin seulement ; `409 archived_media` pour une vidéo/audio existant ; reconstruit les usages et refuse `409 in_use` avec la liste des usages si le fichier est utilisé ; sinon supprime fichiers + miniature + ligne (transaction).

### Interface (`src/admin/Media.tsx`, `MediaPicker.tsx`)

- En-tête : titre, compteurs (fichiers, non classés), **Importer des fichiers** (multiple, images), **+ Nouveau dossier** (admin).
- Colonne **Dossiers** : Tous les fichiers, Non classés, dossiers de page/type/événement/partenaires avec compteurs ; édition admin (renommer/supprimer), filtre au clic.
- Outils : recherche, type, tri, nombre par page, bascule **Grille / Liste**, **bande de tags** filtrables.
- Grille : miniature, format (WebP/JPEG/PNG/MP4…), titre/crédit, dimensions/poids, badge **Utilisé · n** ou **Libre**, dossier. Vue Liste : tableau.
- **Import multiple** : file d'attente séquentielle avec progression (`Envoi i / n · fichier`) et résultat par fichier (Ajouté et nettoyé / Doublon : fichier existant réutilisé / Refusé avec motif).
- **Fiche fichier** (tiroir droit desktop, panneau montant mobile) : aperçu, badges Nettoyé/Historique + format + « Sans GPS ni EXIF » (ou image historique à nettoyer lot 3b), formulaire titre/alt FR/EN/crédit/dossier/tags (lecture seule pour le fichier d'un autre), métadonnées, **Utilisé dans (n)** avec liens vers l'emplacement, le contenu ou le réglage, message « Suppression impossible » si utilisé, bouton Supprimer avec confirmation si libre, bouton **Utiliser dans…** (admin : choisir un emplacement du site et associer le fichier existant).
- **MediaPicker** : sélecteur réutilisable (recherche + grille) branché dans :
  - **Pages du site** : « Choisir une photo » / « Remplacer la photo » ouvre la médiathèque sans quitter la page, réutilise un fichier existant (aucun nouvel envoi), associe l'emplacement ; les autres emplacements partageant la même photo ne sont pas modifiés ;
  - **Rédaction** : « Choisir dans la médiathèque » pour la couverture d'un contenu (en plus du recadrage + envoi existant).
- Les anciennes vidéos/audios restent visibles et lisibles ; ils ne peuvent être ni supprimés ni remplacés par l'import (images uniquement).

### Classement des fichiers existants

Script `server/classify-media.ts` (`npm run media:classify`, dry-run par défaut ; `npm run media:classify -- --apply` pour appliquer) : idempotent, ne touche jamais aux chemins, miniatures ou liens ; propose un dossier d'après les usages (emplacement → page, contenu → type, partenaire → Partenaires, sinon Non classés) et n'écrit que `folder_id` des fichiers sans dossier.

Rapports dry-run sur copies migrées (aucune modification des bases réelles) :
- `docs/refonte/lot2/classement-dry-run-local.txt` : 7 fichiers, 3 classables (Accueil ×2 pour `split.production`/`split.media`, Type · Articles ×1), 4 non classés.
- `docs/refonte/lot2/classement-dry-run-prod.txt` (sauvegarde `ict-prod-20261227-204450.db`) : 2 fichiers, 2 classables (Accueil ×2), 0 non classé.

Aucun `--apply` n'a été lancé sur les bases locale ou de production : l'application se fera après votre validation du rapport et sauvegarde.

## B. Retouches du site public

1. **Fond en petits points qui suit le défilement** :
   - grandes pages (Accueil, Créatifs, Média) : le shader WebGL `DotGridWave` reçoit un paramètre `u_scroll` (parallaxe : ~12 % de la grille par hauteur de vue) mis à jour dans la boucle d'animation à partir de `window.scrollY` ; les points se déplacent désormais avec le défilement en plus de l'onde et de l'effet du pointeur ;
   - autres pages : le fond `.fx-static` utilise des points lilas discrets et une parallaxe CSS (`--scroll-y` mis à jour au scroll par `AppShell`, `background-position` décalé de -12 %) ;
   - mouvement réduit : shader figé et `background-position` remis à zéro (respect de `prefers-reduced-motion`).
2. **Boutons d'action des pôles (Média / Créatifs) mis en avant** :
   - Accueil (`Ouvrir Média` / `Ouvrir Créatifs`, `.sp-open`) : violet plein ICT `#7833D8`, texte craie, **halo lumineux** (`box-shadow` violet/lilas) et **petite animation d'attention** `ctaPulse` (léger soulèvement -2 px + respiration du halo, 3,2 s) ; le bouton du pôle large (Média par défaut) est maintenant **visible sans attendre le survol** sur ordinateur ; survol/focus plus lumineux (`#8B3EEB`, halo renforcé) ;
   - pages Média et Créatifs (`.side-cta .btn`) : même traitement violet + halo + `ctaPulse` ; boutons secondaires en bordure lilas avec halo discret et décalage d'animation ;
   - contraste : violet ICT + texte craie 5,80:1 (AA), survol 4,75:1 ; animations désactivées en mouvement réduit (règle globale existante).

## Fichiers modifiés / ajoutés

| Fichier | Rôle |
|---|---|
| `server/db.ts`, `server/schema.sql` | migration `l2_media`, colonnes `media_assets`, tables `media_folders`, `media_tags`, `media_asset_tags`, `media_usages`, dossiers initiaux |
| `server/media.ts` | empreintes originale/stockée, `original_name`, doublons réutilisés |
| `server/index.ts` | API médiathèque (liste/filtres/tri/pagination, fiche, dossiers, tags, usages, suppression protégée), `rebuildMediaUsages()`, reconstruction après écritures |
| `server/classify-media.ts` (nouveau) | script de classement des fichiers existants (dry-run / apply) |
| `package.json` | script `media:classify` |
| `src/admin/Media.tsx` (réécrit) | médiathèque complète (dossiers, tags, grille/liste, import multiple, fiche, usages, suppression) |
| `src/admin/MediaPicker.tsx` (nouveau) | sélecteur de médiathèque réutilisable |
| `src/admin/Pages.tsx` | « Choisir / Remplacer la photo » via MediaPicker sans quitter la page |
| `src/admin/Items.tsx` | « Choisir dans la médiathèque » pour la couverture |
| `src/admin/Admin.tsx` | liens des usages vers contenu / page / réglage |
| `src/components/DotGridWave.tsx`, `src/AppShell.tsx`, `src/styles/tokens.css` | fond en points lié au défilement, boutons d'action des pôles, styles médiathèque/sélecteur |
| `docs/refonte/lot2/` | ce rapport, captures, tests, rapports de classement dry-run |

## Tests

### API (`docs/refonte/lot2/tests/test_lot2.mjs`, `resultat-tests-lot2.txt`)

**82 vérifications réussies, 0 échec** :

- Doublons : même fichier → `duplicate:true`, même id, aucune ligne/fichier créé, crédit existant conservé ; fichier différent → nouvel envoi ; temporaires vides.
- Dossiers : 24+ dossiers créés à la migration (pages, types, partenaires), lecture stagiaire OK, écriture stagiaire 403, création/renommage/suppression admin, fichiers du dossier supprimé conservés et Non classés, dossier inexistant 400, compteurs.
- Liste : pagination (5 fichiers, 2/page, 3 pages, page hors limite), recherche nom d'origine/crédit/alt EN, filtres tag/type, tris titre/poids, réponse `{items,folders,tags,counts}`, droits `canEdit/canDelete` stagiaire.
- Métadonnées/tags : titre, alt FR/EN, tags dédupliqués (`Campus`, `Portrait`, `campus`, `Reportage`), filtre tag, liste des tags avec compteurs.
- Usages : emplacement, contenu publié, brouillon (masqué au stagiaire), corps HTML `data-media-id`/chemin, partenaire, réglage `production_content` ; `usageCount` ; suppression utilisée 409 `in_use` + usages et fichier conservé ; stagiaire 403 ; image libre supprimée (fichier + miniature + ligne) ; vidéo existante 409 `archived_media`.
- Réutilisation : remplacement d'un emplacement avec un fichier existant met à jour les usages sans nouvel envoi.
- Migration sur copies base locale et sauvegarde prod : médias/emplacements inchangés, colonnes et tables créées, `l2_media` enregistrée, dossiers initialisés, intégrité et clés étrangères ok.
- Classement : dry-run produit un rapport sans rien modifier ; `--apply` classe les fichiers d'emplacement dans la page (Accueil), sans changer aucun chemin ; script relançable.

### Navigateur (`docs/refonte/lot2/tests/test_lot2_ui.py`, `resultat-tests-lot2-ui.txt`)

**47 vérifications réussies, 0 échec** (Chromium 1440/390) : compteurs, colonne dossiers, grille + badges Utilisé · n / Libre, bande de tags et filtre, recherche, pagination 12/page, vue Liste, tri, création/renommage/suppression de dossier, fiche avec « Utilisé dans (2) » et suppression désactivée, enregistrement dossier + tags, import multiple (1 ajouté + 1 doublon réutilisé, total +1), suppression d'un fichier libre avec confirmation, « Utiliser dans… » vers un emplacement, Pages du site : choix d'une photo existante sans quitter la page et sans nouvel envoi, Rédaction : couverture depuis la médiathèque, mobile sans débordement (grille + fiche), stagiaire : pas de gestion des dossiers, fichier d'autrui en lecture seule, fichier propre modifiable, ni « Utiliser dans… » ni suppression. 0 erreur JavaScript.

### Site public (`docs/refonte/lot2/tests/test_public_fixes.py`, `resultat-tests-public-fixes.txt`)

**17 vérifications réussies, 0 échec** : bouton « Ouvrir Média » violet plein + halo + animation `ctaPulse` et visible sans survol ; canvas de points actif sur l'Accueil ; défilement effectué ; Contact (fond statique) : `--scroll-y` mis à jour en px et `background-position` décalée (parallaxe) ; boutons Média et Créatifs violet/halo/animation ; bouton mobile visible sans débordement ; mouvement réduit : animation désactivée ; 0 erreur console.

### Non-régression

- `test_lot3a.mjs` : 118/118 ; `test_lot1.mjs` : 57/57 ; `test_lot4.mjs` : 156/156 ; `test_lot1_ui.py` : 69/69 ; `test_lot4_ui.py` : 46/46 ; `test_youtube.py` : 48/48 ; `npm run build` OK.

### Captures

`docs/refonte/lot2/shots/` : `media-grid-1440.png`, `media-list-1440.png`, `media-drawer-1440.png`, `media-usages-1440.png`, `media-import-1440.png`, `media-mobile-390.png`, `media-fiche-mobile-390.png`, `pages-picker-1440.png`, `media-intern-1440.png`, `public-accueil-cta-1440.png`, `public-accueil-scroll-1440.png`, `public-contact-dots-1440.png`, `public-media-cta-1440.png`, `public-production-cta-1440.png`, `public-accueil-mobile-390.png`.

## Procédure de retour arrière

1. **Sauvegarde avant migration** : `data/ict.db` (API de sauvegarde SQLite) et `uploads/` horodatés (production : `/home/ictutv/backups/`).
2. **Code** : `git revert <commit du lot 2>` sur `refonte-admin`, puis `npm run build`. L'ancien code ignore les nouvelles colonnes/tables ; aucune migration destructive, aucun fichier média déplacé ou supprimé par la migration.
3. **Base** : la migration est additive ; pour un retour strict, restaurer la sauvegarde SQLite (et `uploads/` si des imports ont eu lieu depuis). Les fichiers supprimés par l'admin pendant l'utilisation ne sont pas récupérables sans sauvegarde `uploads/`.
4. **Classement** : le script `--apply` n'a été lancé sur aucune base réelle (seulement sur des copies de test) ; si appliqué plus tard, seul `folder_id` est modifié (aucun chemin).
5. **Site public** : les retouches fond/boutons sont du CSS/JS sans migration ; un revert du commit restaure le comportement précédent.

## Suite

- Lot 5 (éditeur TipTap) : à livrer après ce lot ; il réutilisera `MediaPicker` pour les images du corps et les usages `data-media-id`.
- Lot 3b (nettoyage des images existantes) et classement réel des fichiers existants : après sauvegarde et validation des rapports.
