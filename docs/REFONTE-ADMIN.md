# Refonte de l'administration ICT.RTV — audit, plan et maquettes

**Étape 1 — à valider avant tout code applicatif.**

- Branche de travail : `refonte-admin` (worktree `E:\site de la radio-admin`), créée depuis `origin/main` (`7ffdbad`).
- État : aucun fichier applicatif modifié, aucun paquet ajouté, aucune migration exécutée, aucun déploiement.
- Livrables de l'étape : ce document, `docs/TRADUCTION-COMPARATIF.md`, les maquettes `docs/mockups/*.html` et leurs captures `docs/mockups/shots/`.
- Public visé : ICT.RTV, site bilingue FR/EN (`ictuniversity.tv`).
- Référence : audit du code et des bases locale et de production réalisé les 27 et 28 décembre 2026, en lecture seule.

---

## 1. En bref

L'administration actuelle fonctionne, mais elle a grandi par ajouts : **17 onglets**, une navigation organisée par type de contenu et non par tâche, des photos et des textes répartis entre plusieurs écrans, aucun rôle, aucune validation avant publication, aucun historique, et des fichiers envoyés tels quels sur le serveur.

La refonte garde **la direction artistique, toutes les fonctionnalités et toutes les URL publiques**. Elle réorganise l'administration autour de six entrées et de six lots livrables séparément :

1. **Lot 1** — Tableau de bord, Rédaction (listes), Pages du site, Recherche globale, nouvelle coquille.
2. **Lot 2** — Médiathèque unique (dossiers, tags, fiche fichier, usages, doublons, suppression protégée).
3. **Lot 3** — Nettoyage des métadonnées à l'envoi et des fichiers existants (images, vidéos, audios).
4. **Lot 4** — Rôles administrateur principal / stagiaire, circuit de validation, versions en ligne protégées, historique.
5. **Lot 5** — Éditeur d'article dédié (TipTap), assainissement XSS, rendu SSR, anciens articles conservés.
6. **Lot 6** — Traduction assistée FR↔EN, uniquement si un service convient (comparatif joint).

Les maquettes montrent l'état cible ; elles utilisent des **données fictives** et ne préjugent pas des chiffres réels de production.

---

## 2. Audit de l'existant

### 2.1 Socle technique

| Élément | État actuel |
|---|---|
| Front public | React 18 + Vite, rendu SSR (`src/entry-server.tsx`), CSS `src/styles/tokens.css` et `v2.css` |
| Administration | React dans `src/admin/` (coquille `Admin.tsx`, écrans `Overview`, `Items`, `Slots`, `Creatives`, etc.) |
| API | Fastify 5 dans `server/index.ts` (417 lignes, toutes les routes publiques et admin) |
| Base | SQLite via `better-sqlite3` (`server/db.ts`, `server/schema.sql`), migrations automatiques idempotentes |
| Médias | Fichiers écrits dans `UPLOAD_DIR` (`/app/uploads` en production), servis par `/uploads/` avec cache `immutable` |
| Déploiement | Un conteneur `node:22-bookworm-slim` (Dockerfile), volumes `/app/data` et `/app/uploads` ; `main` se déploie automatiquement |
| SEO technique | Déjà fusionné et déployé sur `main` (`7ffdbad`) : robots.txt, sitemaps, RSS, JSON-LD, métadonnées |

### 2.2 L'administration actuelle : 17 onglets

- **Pilotage** : Aperçu, Demandes de devis, Messages.
- **Contenus** : Actualités, Événements, Podcasts, Équipe, Émissions, Chiffres, Programmes radio.
- **Site** : Coordonnées, Politique éditoriale, Créatifs (105 champs en 9 groupes), Tarifs, Partenaires, Photos et vidéos du site (emplacements `SLOTS`).
- **Compte** : Mon compte.

Constats :

- La navigation mélange pilotage, contenus et réglages ; une même page publique se règle à plusieurs endroits (ex. Créatifs : textes dans « Créatifs », photos dans « Photos et vidéos du site », tarifs et partenaires ailleurs).
- Aucune médiathèque : les fichiers sont envoyés depuis chaque formulaire, avec un nom aléatoire, sans titre, alt, dossier, tag ni vue d'ensemble.
- Aucun rôle : tout compte connecté peut tout faire (publier, supprimer, gérer les comptes, les devis, les messages, les pages).
- Aucune validation : `PUT /api/admin/items/:type/:id` écrase directement la version publique ; `published` est une simple case à cocher.
- Aucun historique : ni sur les contenus, ni sur les médias, ni sur les réglages.
- L'éditeur d'article est un formulaire générique : champs `Titre`, `Extrait`, `Texte complet` en `<textarea>`, texte brut découpé par `\n{2,}` à l'affichage (`src/News.tsx`), sans mise en forme, lien, image intercalée ni aperçu.
- La traduction FR/EN est entièrement manuelle : deux champs par langue, aucune aide.
- L'envoi de médias est brut : signature contrôlée (JPEG/PNG/WebP/MP4), mais les octets d'origine sont écrits tels quels dans `uploads/` et servis immédiatement.

### 2.3 État des données au moment de l'audit

- **Production (27/12/2026)** : 1 actualité, 0 événement, 0 podcast, 0 membre, 0 émission, 0 chiffre, 0 programme radio ; 2 emplacements remplis ; 8 partenaires dont 0 logo ; 5 fichiers dans `uploads/` (588 Ko) ; `data/` 460 Ko. Sauvegarde existante : `/home/ictutv/backups/ict-prod-20261227-204450.db`.
- **Base locale (`E:\site de la radio\data\ict.db`)** : 1 actualité, 7 médias, 2 emplacements remplis, 1 compte admin, 0 devis, 0 message, 0 membre ; 7 fichiers dans `uploads/` (6,6 Mo).
- **Emplacements** : `SLOTS` contient 60 définitions. L'aperçu en compte **58** (il exclut `home.hero.video` et `home.hero.still`, conservés pour plus tard, non affichés). Répartition par page : Créatifs 21, Média 18, Menu 11, Services médias 5, Accueil 2, À propos 1 (les deux emplacements `split.production` / `split.media` servent à la fois sur l'Accueil et sur Créatifs / Média ; `home.shows.*` et `home.moments.*` sont rattachés à Média).
- **Migrations** : le schéma contient encore les tables typées historiques (`news`, `events`, `podcasts`, `team_members`, `shows`, etc.) en plus de `items` ; les contenus actuels passent par `items` et `settings`.

### 2.4 Sécurité et limites actuelles

| Point | État actuel | Écart avec la cible |
|---|---|---|
| Authentification | `admin_users` (e-mail, mot de passe scrypt, clé de récupération), sessions 8 h (`sessions.token_hash`, cookie `sid` httpOnly, sameSite strict, secure si `COOKIE_SECURE=true`) | Pas de rôle, pas de nom affiché, pas de journal |
| Protection CSRF | `preHandler` : session obligatoire (401) + en-tête `X-Requested-With: ict-admin` pour toute méthode ≠ GET (403) sur `/api/admin/*` | À conserver et à tester pour chaque nouvelle route |
| Limitation de débit | login 5/min, recover 5/min, devis/contact 10/min | Prévoir une limite sur la traduction (lot 6) |
| En-têtes | CSP, `nosniff`, `frame DENY`, HSTS conditionnel, `X-Robots-Tag: noindex` sur `/admin` et `/api/` | À ne pas affaiblir ; le HTML enrichi ne doit pas imposer de styles en ligne |
| Comptes | Création/suppression par tout admin connecté + mot de passe actuel redemandé pour les actions sensibles | Réservé à l'administrateur principal ; protéger le dernier admin |
| Médias | Envoi brut, pas de route de suppression, pas de contrôle d'usage, pas de nettoyage | Médiathèque, pipeline unique de nettoyage, suppression bloquée si utilisé |
| Contenus | Écrasement direct de la version publiée, pas de brouillon séparé de l'en ligne | Copie de travail + instantané en ligne, circuit de validation |
| API `GET /api/admin/me` | Renvoie seulement `{ok:true}` | Renvoyer l'identité et le rôle pour l'interface |
| Journal | Aucun | `item_history` + `activity_log` |

### 2.5 Ce qui est conservé tel quel

- La direction artistique : noir pur `#000000`, violet ICT `#7833D8`, lilas `#C29BFF`, Archivo, Chivo Mono, élévation `#000000` < cartes `#13131A` < surfaces flottantes `#23232E`.
- Le logo (jamais recoloré).
- Les URL publiques et les slugs existants ; les routes SSR, sitemaps, RSS, JSON-LD et le robots.txt actuels.
- Les API publiques et leurs formats de réponse (elles liront désormais la version en ligne).
- Les fonctionnalités existantes : contenus, réglages, tarifs, partenaires, politique éditoriale, créatifs, emplacements, devis, messages, compte, sécurité, sauvegardes.

---

## 3. Architecture cible

### 3.1 Principes

1. **Serveur d'abord** : les droits, les transitions de statut, la validation des champs, l'assainissement HTML et le nettoyage des fichiers sont appliqués côté serveur. L'interface ne fait que refléter ces règles.
2. **Une seule porte d'entrée pour les médias** : tous les envois (médiathèque, éditeur, couverture, Pages du site, recadrage) passent par le même point d'entrée et le même pipeline `processUpload()`.
3. **La version en ligne est un instantané** : les contenus publiés sont lus depuis `live_data` / `live_media_id` / `live_date`. La copie de travail (`data`) peut changer sans toucher au site.
4. **Additif et réversible** : les nouvelles tables et colonnes s'ajoutent ; les colonnes historiques utiles sont conservées ; chaque lot a une sauvegarde et une procédure de retour arrière.
5. **Une seule source de vérité pour les usages de médias** : un index `media_usages` reconstruit à chaque écriture concernée sert à la fois à la fiche fichier (« utilisé dans ») et au blocage de suppression.
6. **Même langage visuel** : les maquettes réutilisent les jetons de `tokens.css` / `v2.css` ; aucun composant public n'est redessiné.

### 3.2 Découpage prévu du code

| Emplacement | Rôle |
|---|---|
| `server/index.ts` | Routes et branchement ; allégé au profit de modules |
| `server/authz.ts` (nouveau) | Rôles, helpers `requireUser`, `requireAdmin`, `requireOwnerOrAdmin` |
| `server/media.ts` (nouveau) | `processUpload()`, détection de type, sharp/ffmpeg, dérivés, doublons, usages, dossiers, tags |
| `server/items.ts` (nouveau) | Liste, lecture publique, validation, workflow, instantané en ligne, historique |
| `server/sanitize.ts` (nouveau) | Assainissement HTML côté serveur (enregistrement, publication et rendu SSR) |
| `server/translate.ts` (nouveau, lot 6) | Appel du fournisseur de traduction, protection des noms propres, clé côté serveur |
| `server/audit.ts` (nouveau) | `item_history` et `activity_log` |
| `server/db.ts` + `server/schema.sql` | Schéma et migrations versionnées (`schema_migrations`) |
| `src/admin/Admin.tsx` | Coquille, 6 entrées, garde d'accès selon le rôle |
| `src/admin/Dashboard.tsx` | Tableau de bord |
| `src/admin/Editor/*` (nouveau) | Éditeur TipTap, panneau latéral, aperçu, barre d'outils |
| `src/admin/Media.tsx` + `MediaDrawer.tsx` | Médiathèque, grille/liste, dossiers, tags, fiche fichier |
| `src/admin/Pages.tsx` | Pages du site (textes + photos par page, aperçu) |
| `src/admin/Requests.tsx` | Demandes (devis + messages) |
| `src/admin/Settings.tsx` | Réglages (coordonnées, politique éditoriale, tarifs, partenaires, comptes) |
| `src/admin/Items.tsx` | Listes de rédaction (recherche, filtres, tri, pagination) et formulaires des types autres que l'article |
| `src/admin/Search.tsx` | Recherche globale (Ctrl K) |
| `src/components/ArticleBody.tsx` (nouveau) | Rendu du corps d'article partagé entre le public et l'aperçu de l'éditeur |
| `src/News.tsx` + `src/entry-server.tsx` | Rendu SSR des articles avec le HTML assaini |

Dépendances nouvelles envisagées (aucune installée à ce stade) :

- `sharp` pour le traitement des images (lot 3).
- TipTap 2 et ses extensions nécessaires (lot 5) ; le paquet exact et la version seront figés au démarrage du lot.
- `sanitize-html` côté serveur (lot 5).
- Pour ffmpeg : ajout de `ffmpeg` au Dockerfile **ou** binaires `ffmpeg-static` / `ffprobe-static` — décision et vérification au lot 3 (voir § 9 et questions).
- Aucun SDK n'est nécessaire pour la traduction : un appel HTTP côté serveur suffit (lot 6).

### 3.3 Schéma de flux

```
Navigateur (admin React)
   │  cookie sid + X-Requested-With: ict-admin
   ▼
Fastify /api/admin/*
   ├─ authz (session, rôle, propriété) ─────────────► 401 / 403
   ├─ validation + assainissement ──────────────────► 422 (champs manquants)
   ├─ items : copie de travail (data) ──[Publier]──► instantané live_* ──► API publique + SSR
   ├─ médias : processUpload() ──► nettoyage sharp/ffmpeg ──► /uploads/ + media_assets
   └─ audit : item_history + activity_log
```

---

## 4. Modèle de données et migrations (proposition)

Toutes les évolutions ci-dessous sont **proposées** et seront appliquées par migrations versionnées dans une transaction, après sauvegarde. Les tables typées historiques ne sont pas supprimées.

### 4.1 `items` : copie de travail + instantané publié

Colonnes actuelles conservées : `id`, `type`, `slug`, `published`, `date`, `media_id`, `data`, `updated_at`, `UNIQUE(type, slug)`.

Nouvelles colonnes :

| Colonne | Type / contrainte | Rôle |
|---|---|---|
| `status` | `TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending','changes','published'))` | État du circuit de validation |
| `live_data` | `TEXT` (JSON) | Instantané publié, seul lu par le public |
| `live_media_id` | `INTEGER` | Image de couverture publiée |
| `live_date` | `TEXT` | Date publiée |
| `live_at` | `TEXT` | Date/heure de mise en ligne (UTC) ; `NULL` = jamais publié |
| `created_by` | `INTEGER REFERENCES admin_users(id)` | Propriétaire du brouillon (brouillons « propres » du stagiaire) |
| `updated_by` | `INTEGER REFERENCES admin_users(id)` | Dernier auteur de la modification |
| `submitted_at` | `TEXT` | Dernière soumission à validation |
| `reviewed_by` | `INTEGER REFERENCES admin_users(id)` | Dernier relecteur |
| `reviewed_at` | `TEXT` | Dernière décision |
| `review_comment` | `TEXT` | Dernier commentaire « À corriger » |
| `rev` | `INTEGER NOT NULL DEFAULT 0` | Verrou optimiste contre les modifications concurrentes |

Règles :

- `data` reste la **copie de travail** (même format JSON bilingue qu'aujourd'hui).
- `published` est conservé comme **colonne dérivée de compatibilité** : `1` tant que `live_at` n'est pas nul, `0` sinon. Le code public lit `live_data` / `live_media_id` / `live_date` ; il ne filtre plus sur `status = 'published'` seul, car un article en ligne peut avoir une révision en attente.
- Quand `status = 'published'`, la copie de travail et l'instantané publié sont identiques.
- **Migration des lignes existantes** : si `published = 1`, `status = 'published'` et `live_data = data`, `live_media_id = media_id`, `live_date = date`, `live_at = COALESCE(updated_at, date, maintenant)` ; sinon `status = 'draft'`. Les brouillons existants sont attribués au plus ancien compte admin (les comptes existants devenant administrateurs principaux).
- **Slug** : libre tant que l'article n'a jamais été publié ; **verrouillé dès la première publication** (`live_at` non nul) pour garantir qu'une révision ne change jamais l'URL publique. Un nouveau slug ne pourra être obtenu qu'en créant un nouvel article.
- Les autres types (`events`, `podcasts`, `team`, `shows`, `stats`, `radio`) restent dans `items` et bénéficient du même circuit et des mêmes droits ; seul `news` utilise le nouvel éditeur enrichi (les autres gardent leurs formulaires actuels).

### 4.2 Historique et activité

- `item_history(id, item_id, user_id, action, from_status, to_status, comment, created_at)` : cycle de vie d'un contenu. Actions : `created`, `revised`, `submitted`, `published`, `changes_requested`, `unpublished`, `deleted`. `user_id` référence `admin_users(id)` ; le nom/e-mail affiché est snapshoté dans `activity_log` pour rester lisible après suppression d'un compte.
- `activity_log(id, user_id, user_email, action, entity_type, entity_id, label, details, created_at)` : journal global (contenus, médias, réglages, demandes, comptes). Alimente « Activité récente » et « Historique ».
- Dates stockées en UTC (ISO 8601), affichées à l'heure de Douala.

### 4.3 Médias

`media_assets` (colonnes existantes conservées : `id`, `kind`, `path`, `youtube_id`, `thumb_path`, `credit`, `source_url`, `licence`, `is_placeholder`) :

| Colonne | Rôle |
|---|---|
| `title` | Titre lisible |
| `alt_fr`, `alt_en` | Textes alternatifs bilingues |
| `folder_id` | Dossier (`NULL` = Non classés) |
| `sha256_original` | Empreinte du fichier reçu (détection de doublons avant nettoyage) |
| `sha256_stored` | Empreinte du fichier nettoyé stocké |
| `bytes`, `width`, `height`, `duration_ms`, `mime` | Métadonnées techniques calculées côté serveur |
| `original_name` | Nom d'origine, conservé en base uniquement (jamais dans le fichier) |
| `uploaded_by`, `created_at` | Qui a envoyé, quand |
| `clean_version`, `cleaned_at` | Version du pipeline de nettoyage et date ; `cleaned_at` vide = fichier historique pas encore nettoyé |

- `kind` est élargi à `audio` (la contrainte `CHECK` impose de reconstruire la table `media_assets` ; les identifiants et références sont conservés à l'identique).
- `media_folders(id, name, slug, page_key, event_item_id, position, created_at)` : dossiers initialisés par page publique et par type de contenu, plus dossiers libres et dossiers d'événement. « Non classés » est virtuel (`folder_id IS NULL`).
- `media_tags(id, name, slug)` et `media_asset_tags(asset_id, tag_id, PRIMARY KEY(asset_id, tag_id))`.
- `media_usages(asset_id, ref_type, ref_id, ref_field, label, url, updated_at, PRIMARY KEY(asset_id, ref_type, ref_id, ref_field))` : index des usages (emplacements, contenus en ligne et brouillons, réglages JSON, partenaires, images insérées dans le corps HTML via `data-media-id`). Reconstruit par `rebuildMediaUsages()` après toute écriture concernée et lors de la migration ; la suppression vérifie cet index **et** relit les sources pour ne jamais laisser passer un usage.
- `is_placeholder` et `thumb_path` restent en place pour ne pas casser les emplacements existants ; les nouveaux fichiers téléversés ont `is_placeholder = 0` et une miniature générée côté serveur.

### 4.4 Comptes, demandes, réglages

- `admin_users` : ajout de `role TEXT NOT NULL DEFAULT 'admin' CHECK(role IN ('admin','intern'))` (les comptes existants deviennent administrateurs principaux) et, proposé, `display_name TEXT` (nom affiché, facultatif, par défaut le préfixe de l'e-mail).
- `contact_messages` : ajout proposé de `handled_at TEXT` pour distinguer les messages à traiter des messages traités (le tableau de bord ne peut pas compter de « non lus » fiables sans cela).
- `settings` : structure inchangée (clé/valeur JSON). Les références de médias qu'il contient (contenus Créatifs, partenaires, héros) sont indexées dans `media_usages`.

### 4.5 `schema_migrations`

Table `schema_migrations(version TEXT PRIMARY KEY, applied_at TEXT)`. Chaque lot apporte une ou plusieurs migrations nommées (`l1_...`, `l2_...`, etc.), exécutées au démarrage dans une transaction. Les helpers idempotents existants (`cols()`, `CREATE TABLE IF NOT EXISTS`) restent utilisables pour les colonnes simples.

---

## 5. Rôles, permissions et circuit de validation

### 5.1 Les deux rôles

- **Administrateur principal (`admin`)** : tout, y compris publier, dépublier, supprimer un contenu publié, gérer les pages, tarifs, partenaires, comptes, devis et messages.
- **Stagiaire (`intern`)** : créer et gérer ses propres brouillons, envoyer des médias, choisir/réutiliser des médias, remplir les métadonnées des médias, demander la publication, corriger et resoumettre après un commentaire. Il ne publie pas, ne supprime pas un contenu publié, ne modifie ni pages, ni tarifs, ni partenaires, ni comptes, et n'accède ni aux devis ni aux messages.

Les comptes existants deviennent administrateurs principaux. La création d'un compte choisit le rôle ; le dernier administrateur principal ne peut être ni supprimé ni rétrogradé.

### 5.2 Matrice des routes (proposée, vérifiée côté serveur)

| Route / groupe | Public | Stagiaire | Admin principal |
|---|---|---|---|
| `GET /api/items/:type`, `/api/items/:type/:slug`, `/api/authors/:slug` | Oui (version en ligne uniquement) | — | — |
| `GET /api/settings`, `/api/editorial-policy`, `/api/prices`, `/api/production-content`, `/api/slots`, `/api/partners`, `/api/hero` | Oui (version en ligne) | — | — |
| `POST /api/quotes`, `POST /api/contact` | Oui (limitée 10/min) | — | — |
| `POST /api/admin/login`, `/recover`, `/logout` | Oui (limitée 5/min) | — | — |
| `GET /api/admin/me` | Non (401) | Oui : `{id, email, displayName, role}` | Oui |
| `/api/admin/account/*` (mot de passe, e-mail, clé, déconnexion des autres sessions) | Non | Oui (son compte) | Oui |
| `/api/admin/admins` (liste, création, suppression, rôle) | Non | **403** | Oui |
| `GET /api/admin/overview`, `GET /api/admin/search` | Non | Oui, sans devis/messages ni brouillons d'autrui | Oui |
| `GET /api/admin/items/:type` | Non | Publiés + ses propres contenus | Tous |
| `POST /api/admin/items/:type` | Non | Oui → crée un brouillon (`created_by` = lui) | Oui |
| `GET /api/admin/items/:type/:id` | Non | Si publié ou propriétaire | Tous |
| `PUT /api/admin/items/:type/:id` | Non | Seulement ses contenus en `draft`/`changes` (ou `published` → crée une révision brouillon) | Tous ; ne touche jamais `live_*` |
| `POST .../:id/submit` | Non | Oui (ses brouillons / corrections) | Oui |
| `POST .../:id/publish` | Non | **403** | Oui |
| `POST .../:id/request-changes` (commentaire obligatoire) | Non | **403** | Oui |
| `POST .../:id/unpublish` | Non | **403** | Oui |
| `DELETE /api/admin/items/:type/:id` | Non | **403** si `live_at` non nul ou contenu d'autrui ; sinon ses brouillons | Oui |
| `GET .../:id/history` | Non | Ses contenus | Tous |
| `GET /api/admin/media*` (liste, fiche, dossiers, tags, doublons) | Non | Oui | Oui |
| `POST /api/admin/media` (envoi) et `PATCH /api/admin/media/:id` (métadonnées, dossier, tags) | Non | Oui | Oui |
| `POST/PATCH/DELETE /api/admin/media/folders*` | Non | **403** (dossiers gérés par l'admin ; le stagiaire range dans les dossiers existants) | Oui |
| `DELETE /api/admin/media/:id` | Non | **403** | Oui, bloqué (409) si utilisé ; confirmation requise |
| `GET /api/admin/slots`, `/settings`, `/prices`, `/production-content`, `/partners`, `/hero`, `/editorial-policy` | Non | Oui (lecture seule, utile pour Pages du site et les choix de photos) | Oui |
| `PUT /api/admin/slots/:id`, `/settings`, `/prices`, `/production-content`, `/partners`, `/hero`, `/editorial-policy` | Non | **403** | Oui |
| `/api/admin/quotes*`, `/api/admin/messages*` | Non | **403** | Oui |
| `POST /api/admin/translate` (lot 6, si activé) | Non | Oui (contenus qu'il peut éditer) | Oui |

Toutes les méthodes autres que GET exigent déjà `X-Requested-With: ict-admin` ; chaque nouvelle route le vérifie via le même `preHandler`. Les tests d'autorisation couvriront chaque ligne de cette matrice (401 sans session, 403 mauvais rôle, 403 contenu d'autrui, 404/403 sans fuite d'information).

### 5.3 Circuit de validation

```
                 ┌─────────────── Publier (admin) ───────────────┐
                 ▼                                               │
  [draft] ──Soumettre──► [pending] ──Demander des corrections──► [changes]
     ▲                      │                                       │
     │                      └──────── Publier (admin) ──► [published] (sans révision)
     │                                                              │
     └────────── Enregistrer / modifier (révision) ◄───────────────┘
        (la version en ligne reste affichée tant que la révision n'est pas publiée)
```

| Transition | Qui | Effet sur le site public | Historique |
|---|---|---|---|
| Créer / enregistrer un brouillon | Stagiaire (le sien), admin | Aucun | `created` / enregistrement auto |
| `draft` / `changes` → `pending` (Soumettre) | Propriétaire ou admin | Aucun | `submitted` |
| `pending` → `published` (Publier) | Admin seulement | La copie de travail devient l'instantané en ligne | `published` |
| `pending` → `changes` (À corriger) | Admin seulement, commentaire obligatoire | Aucun ; l'en ligne éventuel reste intact | `changes_requested` |
| `published` → révision (`draft`) à l'enregistrement | Admin, ou stagiaire sur son propre contenu | **Aucun** : `live_*` inchangé | `revised` |
| `published` → `draft` (Dépublier) | Admin seulement | Retiré du site | `unpublished` |

Précisions :

- **Modifier un article publié** ne modifie jamais `live_*` : l'enregistrement (y compris l'enregistrement automatique) bascule la copie de travail en révision `draft` ; `live_data`, `live_media_id`, `live_date` restent ceux de la version en ligne. Le statut affiché est « Modification en cours — version en ligne inchangée ». L'admin peut ensuite publier la révision (ou la laisser en brouillon) ; le stagiaire doit la soumettre.
- **Conflit de modification** : `rev` est incrémenté à chaque enregistrement ; un enregistrement avec une ancienne valeur reçoit `409` et l'interface propose de recharger sans écraser.
- **Validation avant soumission et avant publication** (même fonction côté serveur, `422` avec la liste des champs manquants) :
  - titre FR et EN, extrait FR et EN, corps FR et EN non vides ;
  - rubrique et auteur choisis ;
  - couverture présente, format 16:9, au moins 1200 × 675 px (règle actuelle des actualités), texte alternatif FR/EN et crédit ;
  - au moins une source valide pour une actualité (règle actuelle : nom ou titre, URL facultative en https) ;
  - pour le lot 5 : aucun champ marqué « À relire » (traduction non validée) ;
  - les contenus déjà publiés avant la refonte ne sont pas revalidés rétroactivement.
- **Historique** : chaque transition écrit une ligne dans `item_history` (qui, quoi, quand, commentaire) et une ligne dans `activity_log`. L'éditeur affiche l'historique du contenu ; le tableau de bord affiche les dernières activités.

---

## 6. Écrans et parcours (maquettes)

Maquettes à ouvrir dans un navigateur : `docs/mockups/index.html`. Captures : `docs/mockups/shots/`. Les données sont fictives.

### 6.1 Coquille et navigation

Six entrées : **Tableau de bord**, **Rédaction**, **Médiathèque**, **Pages du site**, **Demandes**, **Réglages**. En bas de la barre latérale : Mon compte, Voir le site, Se déconnecter. Sur mobile : barre supérieure (logo, recherche, compte) et barre inférieure (Tableau, Rédaction, Médias, Pages, Plus). Les badges (contenus à valider, demandes en attente, emplacements sans photo) sont calculés depuis l'API.

Recherche globale : champ dans la barre supérieure (raccourci `Ctrl K`), palette de résultats groupés (articles, autres contenus, médias, pages et emplacements, demandes pour l'admin), filtrés selon le rôle.

### 6.2 Tableau de bord (`dashboard.html`)

- **À valider** : contenus `pending` avec auteur, date, bouton Relire / Comparer (modification d'un article publié). L'état vide est prévu.
- **Demandes en attente** : devis `pending` + messages à traiter ; aperçu des dernières demandes.
- **Vos brouillons** : brouillons de l'utilisateur, modifiés récemment.
- **Médiathèque à classer** : sans dossier, sans texte alternatif, doublons potentiels.
- **Emplacements sans photo** : compteur sur les 58 emplacements publics, barre de progression et répartition par page.
- **Activité récente** : dernières actions de l'équipe.

Note d'implémentation : la colonne `items.status` est introduite dès le lot 1 (lecture seule pour le tableau de bord et les filtres) ; tant que le lot 4 n'est pas livré, la carte « À valider » affiche son état vide car aucun contenu ne peut encore être soumis.

### 6.3 Rédaction (listes)

Une entrée unique avec onglets de type (Articles, Événements, Podcasts, Équipe, Émissions, Chiffres, Programmes radio), recherche plein texte, filtres (statut, rubrique, auteur, date), tri (date, dernière modification, titre), pagination. Les brouillons d'autrui n'apparaissent pas pour un stagiaire. Un bouton « Nouvel article » ouvre l'éditeur (lot 5) ; les autres types gardent leurs formulaires, enrichis des actions du circuit (Soumettre, Publier, Demander des corrections, Dépublier) selon le rôle.

### 6.4 Éditeur d'article (`editor.html`)

- Barre supérieure : retour, rubrique › titre, statut, indicateur d'enregistrement automatique, aperçu Ordinateur / Mobile, actions (Demander des corrections, Publier pour l'admin ; Soumettre à validation pour le stagiaire), menu secondaire.
- Barre d'outils fixe sous la barre supérieure : annuler/rétablir ; Normal, Titre 2, Titre 3, Citation ; gras, italique, souligné, effacer la mise en forme ; listes à puces et numérotées ; lien (ajouter/modifier/retirer) ; image ; séparateur ; alignement gauche/centré ; correcteur orthographique (orthographe native du navigateur, activée/désactivée). **Pas de tableaux, pas de barré, pas de justification.**
- Zone d'édition centrale : titre, extrait, couverture (avec légende, crédit, alt FR/EN), corps enrichi ; sélecteur de langue FR/EN ; images insérées entre les paragraphes depuis la médiathèque ou par envoi, avec légende, crédit et alt.
- Panneau latéral repliable (tiroir sur mobile) : statut et liste de contrôle, rubrique/auteur/date, couverture, sources, SEO (titre, description, compteurs, aperçu résultat de recherche, adresse publique), historique.
- Enregistrement automatique : la copie de travail seulement ; jamais de publication automatique. Alerte avant de quitter s'il reste des modifications non enregistrées ou en cours d'envoi.
- Aperçu mobile / ordinateur fidèle au rendu public (même composant de rendu du corps).
- Liens dans l'article : discrets, couleur du texte avec fin soulignement lilas, plus visibles au survol et au clavier (focus).

### 6.5 Médiathèque et fiche fichier (`media.html`, `media-fiche-390.png`)

- En-tête : titre, rappel du nettoyage à l'import, Importer des fichiers, Nouveau dossier (admin).
- Outils : recherche (titre, alt, tag, crédit), type (images, vidéos, audios), tri, bascule grille/liste.
- Colonne dossiers : Tous les fichiers, Non classés, dossiers par page et par type/événement, Nouveau dossier. Bande de tags filtrables.
- Grille : miniature, format, titre, dimensions ou durée, badge « Utilisé · n » ou « Libre ».
- Fiche fichier (tiroir à droite sur ordinateur, panneau montant sur mobile) : aperçu, badge Nettoyé, titre, alt FR/EN, crédit, dossier, tags, métadonnées (format, dimensions, poids, date, auteur, « Sans GPS ni EXIF »), liste **Utilisé dans** avec liens vers les emplacements et contenus, bouton Supprimer (désactivé avec explication si utilisé), bouton Utiliser dans…
- Import multiple : file d'attente, progression par fichier, résultat individuel (ajouté, doublon ignoré/réutilisé, refusé avec motif).
- Doublons : détection par empreintes (`sha256_original` / `sha256_stored`) ; proposition de réutiliser le fichier existant plutôt que d'en créer un second.
- Suppression : bloquée tant qu'un usage existe (liste affichée) ; sinon confirmation explicite ; admin uniquement.
- Classement des fichiers existants : script idempotent qui propose un dossier d'après les usages (emplacement → page, contenu → type, non référencé → Non classés), sans changer les chemins ni casser les liens ; application après validation.

### 6.6 Pages du site (`pages.html`)

- Liste des **15 pages publiques** (Accueil, Créatifs, Services médias, Média, À propos, Actualités, Événements, Podcasts, Équipe, Programmes, Émissions, Contact, Devis, Politique éditoriale, Musique), plus **Menu du site** (11 aperçus du menu, hors pages publiques). Chaque ligne affiche l'état des textes et des photos (nombre, manquants).
- Détail d'une page : titres et URL FR/EN, aperçu de la page, actions (Ouvrir la page publique, Aperçu), **Textes de la page** (groupes de champs vers les formulaires existants), **Photos de la page** (emplacements avec photo ou « Choisir une photo »), **Contenus liés** (tarifs, partenaires, articles, événements…).
- « Choisir une photo » ouvre la médiathèque sans quitter la page ; le fichier est réutilisé, jamais renvoyé. « Remplacer » ne modifie pas les autres pages qui utilisent la même photo.
- Répartition réelle des 58 emplacements comptés par l'aperçu : Créatifs 21, Média 18, Menu 11, Services médias 5, Accueil 2, À propos 1 ; `split.production` et `split.media` sont partagés entre l'Accueil et Créatifs / Média et ne sont comptés qu'une fois dans le total ; `home.hero.video` et `home.hero.still` restent masqués.

### 6.7 Demandes et Réglages

- **Demandes** : devis (statut, coordonnées, détail, traitement, suppression) et messages (lecture, marquer comme traité, suppression) — admin uniquement.
- **Réglages** : Coordonnées et réseaux, Politique éditoriale (FR/EN, publication), Tarifs, Partenaires, Comptes (admin). Les textes et photos des Créatifs et les emplacements du site sont dans **Pages du site**. Le stagiaire ne voit pas Réglages.

### 6.8 Contrôles sur les maquettes

- Captures Playwright : ordinateur 1440 px et mobile 390 px pour les quatre écrans ; fiche fichier mobile ouverte ; éditeur en pleine page (`editor-full-1440.png`, `editor-full-390.png`) ; galerie `index-1440.png`.
- 0 erreur console, 0 requête échouée, aucun débordement horizontal (largeur document = largeur fenêtre) sur les 9 captures.
- Contrastes vérifiés sur les jetons utilisés dans les maquettes : texte/carte 16,67:1, texte/fond 18,94:1, texte secondaire/carte 6,42:1, lilas/fond 9,43:1, texte/violet 5,80:1, survol des boutons `#8B3EEB` 4,75:1, textes indicatifs `#9A9893` sur carte 6,42:1. Tous ≥ 4,5:1 (AA texte normal).
- Focus clavier visible (`:focus-visible`, contour lilas), libellés explicites sur les champs et boutons icônes (`aria-label`), `aria-current` sur la navigation, `aria-pressed` sur les bascules.

---

## 7. Nettoyage des métadonnées (lot 3) — principe

- **Point d'entrée unique** : `processUpload()` appelé par `POST /api/admin/media` ; aucun autre point d'entrée ne doit écrire dans `uploads/`. Les originaux sont reçus dans un dossier temporaire privé, jamais dans le dossier public.
- **Images (sharp)** :
  1. vérifier la signature réelle et les limites (type, taille, dimensions) ;
  2. appliquer l'orientation EXIF (`.rotate()`), convertir en sRGB pour des couleurs correctes, réencoder en WebP (qualité à régler et à mesurer) ;
  3. ne recopier aucune métadonnée (ni EXIF, ni GPS, ni XMP, ni IPTC, ni ICC non nécessaire) ;
  4. générer la miniature côté serveur ;
  5. écrire le fichier nettoyé dans `uploads/` avec un nom aléatoire, puis enregistrer en base dimensions, poids, `sha256_stored`, `clean_version`, `cleaned_at`.
- **Vidéos et audios (ffmpeg)** : après vérification que ffmpeg/ffprobe fonctionnent réellement sur le serveur cible, réencoder ou remuxer avec suppression des métadonnées (`-map_metadata -1`, chapitres retirés), sortie MP4 H.264/AAC avec `faststart` pour la vidéo (miniature générée depuis le fichier nettoyé) et format audio à valider (par exemple MP3/AAC). Les limites de taille, de durée et de temps de traitement sont explicites.
- **Crédit** : saisi par l'admin, conservé uniquement en base (`media_assets.credit`) et affiché par l'interface ; jamais inscrit dans les métadonnées du fichier.
- **Échec = envoi refusé** : si sharp ou ffmpeg échoue, si le format n'est pas reconnu ou si l'outil est absent, la réponse est une erreur claire (422 ou 503 avec message lisible) et aucun fichier n'est conservé. Aucun original non nettoyé n'est accessible publiquement.
- **Fichiers existants** : inventaire contradictoire base ↔ `uploads/` ; le nettoyage des fichiers en ligne est un script séparé, en `--dry-run` puis `--apply` **après sauvegarde et validation du rapport**. Les nouveaux fichiers nettoyés remplacent les anciens dans une transaction (mise à jour de tous les chemins : `media_assets.path`, `thumb_path`, `media_slots`, `items`, `settings` JSON, HTML des articles) ; les anciens fichiers sont déplacés hors de `uploads/` (archivés, non servis) pour qu'aucun original non nettoyé ne reste accessible.
- **Test GPS avant/après** : jeu d'essai avec photo paysage portant une orientation EXIF et des coordonnées GPS ; vérifier avant l'envoi la présence des balises, après l'envoi l'absence de GPS/appareil/logiciel/dates et le bon sens de l'image ; test de couleurs (profil large gamme) ; test vidéo/audio avec métadonnées ; test d'échec (fichier corrompu, ffmpeg indisponible).

---

## 8. Assainissement et rendu des articles (lot 5)

- **Format** : le corps d'article accepte le HTML enrichi produit par l'éditeur ; chaque langue porte un indicateur de format (`text` pour les anciens articles, `html` pour les nouveaux ou les articles édités). Les anciens articles restent en `text` et s'affichent exactement comme aujourd'hui ; à la première édition, ils sont convertis en paragraphes HTML équivalents (même texte, mêmes liens).
- **Balises autorisées** : paragraphes, titres 2 et 3, gras, italique, souligné, listes à puces et numérotées, citation, liens (`http`, `https`, `mailto`, `tel`, liens internes), figures d'image avec légende/crédit/alt et identifiant média, séparateur, sauts de ligne, alignements gauche/centré par classe (pas de style en ligne). Interdits : scripts, iframes, objets, styles, classes arbitraires, tableaux, barré, justification, images externes, `javascript:` et `data:`.
- **Double barrière** : assainissement côté serveur à l'enregistrement, à la publication et au rendu SSR ; assainissement côté client au collage (Word, web) et à l'insertion. Le rendu SSR et l'hydratation utilisent le même HTML assaini.
- **Images dans le corps** : insérées depuis la médiathèque ou envoyées via le même pipeline que le lot 2/3 ; le HTML référence `/uploads/...` et `data-media-id` ; les usages sont indexés dans `media_usages`.
- **Anciens articles** : aucun contenu existant n'est réécrit par la migration ; tests de non-régression sur le rendu et l'édition.
- **Liens publics** : couleur du texte, soulignement lilas discret (fin trait), état survol et focus clavier plus marqué, sans casser la direction artistique.

---

## 9. Plan de réalisation par lot

Chaque lot est développé et validé sur une branche/commits dédiés, sans fusion ni déploiement sans accord explicite. Livrable de chaque lot : code + migration + build `npm run build` + tests automatisés + captures ordinateur (1440) et mobile (390) + liste des fichiers modifiés + procédure de retour arrière. Les fichiers listés sont prévisionnels.

### Lot 1 — Tableau de bord, Rédaction, Pages du site, recherche

- **Objectif** : nouvelle coquille à 6 entrées, tableau de bord d'actions, listes de rédaction avec recherche/filtres/tri/pagination, Pages du site, recherche globale.
- **Contenu** :
  - `Admin.tsx` : navigation 6 entrées, sous-navigation Rédaction / Pages du site, badges dynamiques, responsive ; anciens écrans rattachés aux nouvelles entrées (Créatifs, Tarifs, Partenaires, Politique, Coordonnées, Comptes dans Réglages ou Pages du site).
  - `Dashboard.tsx` + évolution de `/api/admin/overview` (ou nouvel endpoint) : à valider, brouillons, demandes, emplacements sans photo, médiathèque à classer, activité récente.
  - `Items.tsx` : onglets par type, recherche, filtres (statut, rubrique, auteur, date), tri, pagination ; formulaires existants conservés pour les types autres que `news`.
  - `Pages.tsx` : agrégation des 15 pages + Menu du site à partir des routes `PAGES`, de `SLOTS`, des contenus de production, des réglages et des `items` ; détail avec textes, photos, aperçu et contenus liés ; actions branchées sur les formulaires existants (les choix de photo depuis la médiathèque seront branchés au lot 2).
  - `Search.tsx` + endpoint de recherche global (contenus, médias, pages/emplacements, demandes pour l'admin).
  - `schema_migrations` + colonnes `items.status`, `created_by`, `updated_by` (lecture seule pour le tableau de bord et les filtres ; les transitions arrivent au lot 4) ; `contact_messages.handled_at` proposé.
- **Tests** : build ; migration sur copie de la base locale et d'une copie de production ; tests API de recherche/filtres/pagination ; captures et contrôle axe/contrastes/clavier ; vérification que les pages publiques et l'API publique restent inchangées.
- **Critères d'acceptation** : 6 entrées, tous les anciens écrans accessibles, tableau de bord alimenté par l'API, filtres et pagination fonctionnels, Pages du site affichent les 15 pages + Menu, recherche globale au clavier, 0 régression publique.
- **Retour arrière** : commit de lot annulable ; restauration de la base si la migration a été appliquée.

### Lot 2 — Médiathèque unique

- **Pré-requis** : sauvegarde base + `uploads/`.
- **Contenu** :
  - Migration : colonnes `media_assets` (titre, alt FR/EN, dossier, empreintes, dimensions, poids, type, dates, nettoyage), `media_folders`, `media_tags`, `media_asset_tags`, `media_usages` ; reconstruction de `media_assets` pour accepter `audio` ; index.
  - API : liste paginée avec recherche/filtres/tri, fiche, modification des métadonnées, dossiers, tags, doublons, usages, suppression protégée, envoi multiple.
  - Interface : `Media.tsx`, fiche (tiroir desktop, panneau mobile) ; branchement de « Choisir une photo » (Pages du site, couvertures, formulaires) sur la médiathèque ; import multiple avec progression.
  - Classement des fichiers existants : script de proposition (dry-run) puis application ; aucun chemin existant n'est modifié à ce stade.
- **Tests** : API CRUD, droits, doublons, blocage de suppression avec usages réels (emplacement, article publié, brouillon, réglage JSON, partenaire, image dans le corps), import multiple, réutilisation sans nouvel envoi, captures desktop/mobile ; vérification que toutes les URL `/uploads/` existantes répondent toujours.
- **Critères d'acceptation** : une seule médiathèque, fiche complète avec « utilisé dans », suppression impossible si utilisée, réutilisation sans nouvel envoi, fichiers existants classés sans lien cassé.
- **Retour arrière** : code précédent + restauration base (les fichiers n'ont pas été modifiés par le lot 2).

### Lot 3 — Nettoyage des métadonnées

- **Vérification préalable obligatoire** : confirmer que ffmpeg/ffprobe peut tourner dans l'environnement de production (image Debian `node:22-bookworm-slim`, architecture, bibliothèques) ; à défaut, choisir les binaires statiques. Cette vérification conditionne le démarrage du lot pour les vidéos/audios.
- **Contenu** :
  - `server/media.ts` : `processUpload()`, détection par signature, sharp (orientation, sRGB, WebP, suppression des métadonnées, miniatures), ffmpeg (vidéo/audio, métadonnées supprimées, limites), erreurs claires, nettoyage des temporaires.
  - `POST /api/admin/media` branché sur ce pipeline ; vérification qu'aucune autre route n'accepte de fichier ; limite de taille et messages d'erreur.
  - Migration : `clean_version`, `cleaned_at`, `sha256_stored` ; marquage des fichiers historiques comme non nettoyés.
  - Script de nettoyage des fichiers existants (`--dry-run`, rapport, `--apply` après sauvegarde) avec réécriture transactionnelle des références et retrait des originaux du dossier public.
  - Tests : image avec GPS + orientation EXIF avant/après, profil couleur large gamme, vidéo et audio avec métadonnées, fichier corrompu refusé, ffmpeg manquant simulé, vérification qu'aucun original n'est accessible.
- **Critères d'acceptation** : tout nouvel envoi est nettoyé, tout échec refuse l'envoi avec un message clair, aucun original non nettoyé accessible, crédit conservé en base, rapport avant/après sur les fichiers existants validé avant application.
- **Retour arrière** : restauration de la sauvegarde `uploads/` + base (obligatoire si le nettoyage des fichiers existants a été appliqué).

### Lot 4 — Rôles, validation, versions et historique

- **Contenu** :
  - Migration : `admin_users.role` (comptes existants → `admin`), `display_name` proposé, colonnes workflow de `items`, `item_history`, `activity_log` ; reprise des contenus existants en instantané publié.
  - `server/authz.ts` : vérification du rôle et de la propriété sur chaque route ; `GET /api/admin/me` enrichi ; gestion des comptes réservée à l'admin, protection du dernier admin.
  - Routes de workflow (`submit`, `publish`, `request-changes`, `unpublish`, `history`) et lecture publique basée sur `live_*` (API + SSR + sitemaps/RSS).
  - Interface : actions et écrans selon le rôle, bandeau « À corriger » avec commentaire, historique dans l'éditeur, tableau de bord « À valider » alimenté, journal d'activité ; le stagiaire ne voit ni Réglages ni Demandes, Pages du site en lecture seule (à confirmer).
- **Tests** : matrice complète de la § 5.2 (401/403/200), transitions, commentaire obligatoire, modification d'un publié sans changement de l'API publique ni du HTML SSR, publication qui met à jour le public, dépublier, suppression interdite au stagiaire sur un publié, brouillons d'autrui inaccessibles, historique complet, conflit `409`, comptes existants admin.
- **Critères d'acceptation** : droits vérifiés côté serveur sur chaque route, aucune fuite de brouillon, version en ligne stable pendant une révision, historique qui/quoi/quand.
- **Retour arrière** : sauvegarde base avant migration ; code précédent + restauration base.

### Lot 5 — Éditeur d'article

- **Contenu** :
  - TipTap et schéma restreint aux outils demandés (pas de tableaux, barré, justification) ; barre d'outils fixe ; panneau latéral repliable ; aperçu ordinateur/mobile ; sélecteur FR/EN.
  - Nœuds/feuilles personnalisés : lien (ajout/modifier/retirer), image entre paragraphes (médiathèque ou envoi, légende, crédit, alt), séparateur, alignements gauche/centré.
  - Enregistrement automatique débouncé (copie de travail uniquement), verrou optimiste, alerte avant de quitter, validation des champs manquants avant soumission/publication.
  - Collage Word/web nettoyé côté client ; `server/sanitize.ts` côté serveur (enregistrement, publication, SSR) ; `ArticleBody.tsx` partagé public/aperçu ; styles publics des liens et des figures ; anciens articles en texte brut conservés et éditables.
- **Tests** : corpus XSS (script, événements inline, `javascript:`, iframe, style, image externe, SVG), collage HTML Word/web, rendu SSR identique à l'aperçu, anciens articles (rendu identique avant/après, ouverture et enregistrement sans perte), clavier (navigation barre d'outils, focus), contraste AA, captures desktop/mobile, tests de publication avec HTML enrichi.
- **Critères d'acceptation** : tous les outils demandés fonctionnent, aucun outil interdit, XSS neutralisé à l'enregistrement et au rendu, liens discrets et accessibles, anciens articles inchangés et modifiables.
- **Retour arrière** : code précédent ; les articles restés en `text` s'affichent comme avant ; sauvegarde base avant migration.

### Lot 6 — Traduction assistée (conditionnel)

- **Pré-requis** : décision sur le fournisseur après lecture de `docs/TRADUCTION-COMPARATIF.md` et validation du budget/moyen de paiement depuis le Cameroun. **Si aucun service ne convient, ce lot n'est pas codé.**
- **Contenu** :
  - `server/translate.ts` : clé et fournisseur uniquement côté serveur (`TRANSLATE_PROVIDER`, clé en variable d'environnement), limite de débit, limites de taille, erreurs lisibles, journalisation sans secret.
  - Bouton « Traduire » dans l'éditeur : préremplit titre, extrait, corps (mise en forme et liens conservés), légendes et alt ; les noms propres et « ICT.RTV » sont protégés par une liste de termes à ne pas traduire (glossaire) et des jetons de remplacement.
  - Résultat marqué « À relire » ; jamais publié automatiquement ; validation requise avant soumission/publication ; si le texte cible a été saisi ou modifié à la main, confirmation explicite obligatoire avant remplacement ; si la langue source change après traduction, la cible repasse « À relire ».
- **Tests** : fournisseur simulé (pas d'appel payant en test), structure HTML conservée, glossaire respecté, non-écrasement d'un texte manuel sans confirmation, blocage de publication tant qu'un champ est « À relire », aucune clé dans le bundle ni les réponses réseau.
- **Retour arrière** : fonctionnalité derrière un drapeau de configuration ; la désactiver suffit à revenir à la traduction manuelle.

---

## 10. Tests et qualité

Pour chaque lot :

1. **Build** : `npm run build` sans erreur TypeScript ni Vite ; vérification SSR.
2. **Base** : migration appliquée sur une copie de la base locale et une copie de la base de production ; `PRAGMA integrity_check` ; comparaison des compteurs avant/après.
3. **Tests API automatisés** : scripts Node exécutés sur un serveur de test et une base temporaire (droits, validation, workflow, médias, assainissement, traduction simulée).
4. **Navigateur** : Playwright (Chromium), captures ordinateur 1440 px et mobile 390 px dans `docs/refonte/lotN/shots/`, 0 erreur console, 0 débordement horizontal ; parcours clavier.
5. **Accessibilité** : axe-core (déjà présent en devDependency), contraste AA, libellés explicites, focus visible, `aria-*` sur les composants interactifs.
6. **Non-régression publique** : pages FR/EN, API publiques, sitemaps, RSS, JSON-LD, redirections et 404 inchangés ; vérification après chaque lot.
7. **Recette manuelle** : sur copie locale puis environnement de test, avant tout accord de fusion.

---

## 11. Sauvegardes, déploiement et retour arrière

### 11.1 Règles

- Ne jamais fusionner dans `main` ni déployer sans accord explicite : `main` se déploie automatiquement.
- Travailler sur `refonte-admin` (ou branches de lot), avec un commit par lot et livraison lot par lot.
- **Avant chaque lot susceptible de migrer la base ou de toucher aux médias** : sauvegarde de `data/ict.db` (API de sauvegarde cohérente de SQLite, pas une simple copie à chaud si WAL) et archive de `uploads/`, horodatées, conservées hors du dossier servi (production : `/home/ictutv/backups/` ; local : dossier de sauvegarde dédié). Vérifier l'intégrité de la sauvegarde avant de continuer.
- Ne jamais committer de base, de sauvegarde, d'uploads ni de secrets.
- Les sauvegardes de production existantes (dont `ict-prod-20261227-204450.db`) ne sont ni modifiées ni supprimées.

### 11.2 Procédure de déploiement d'un lot (après accord)

1. Sauvegarde base + médias ; noter les empreintes.
2. Fusionner le commit du lot (ou déployer la version validée) et vérifier le démarrage (migration, logs).
3. Vérifier : pages publiques clés FR/EN, `/admin`, API publiques, sitemaps/RSS, envoi de média test, parcours du lot.
4. En cas d'anomalie : appliquer le retour arrière ci-dessous.

### 11.3 Retour arrière

- **Sans migration destructive** : redéployer le commit précédent (`git revert` du commit de fusion) et vérifier.
- **Avec migration ou nettoyage de fichiers** : arrêter la webapp selon la procédure cPanel habituelle (sans `uapi WebApp redeploy`), restaurer `ict.db` et `uploads/` depuis la sauvegarde du lot, redéployer la version précédente, redémarrer, vérifier l'intégrité et les pages clés.
- **Lot 3 (nettoyage des fichiers existants)** : le script `--apply` n'est lancé qu'après validation du rapport et sauvegarde ; le retour arrière restaure l'archive `uploads/` et la base (les références réécrites redeviennent celles d'origine).
- La procédure exacte (chemins, commandes, redémarrage) sera répétée sur une copie avant chaque fusion et jointe au livrable du lot.

---

## 12. Risques et points de vigilance

| Risque | Impact | Mesure prévue |
|---|---|---|
| ffmpeg absent/inutilisable dans le conteneur de production | Lot 3 vidéos/audios bloqué | Vérification obligatoire avant code ; choix Dockerfile ou binaire statique ; refus clair si indisponible |
| Traitement vidéo long / volumineux (jusqu'à 100 Mo) | Timeout, mémoire, mauvaise expérience | Limites explicites, temporaires privés, messages de progression/erreur, tests de charge locale |
| sharp sur `node:22-bookworm-slim` | Build ou exécution | Prébuilt glibc attendu ; vérifier au build du lot 3 ; solution de repli à valider |
| Nettoyage des fichiers existants | Références cassées, perte d'originaux | Dry-run, rapport, sauvegarde, réécriture transactionnelle, archivage hors `uploads/` |
| XSS via collage ou HTML | Faille sur le site public | Assainissement serveur à l'enregistrement et au SSR, schéma TipTap restreint, corpus de tests |
| Publication accidentelle d'une révision ou d'une traduction | Article en ligne non validé | Lecture publique uniquement sur `live_*`, publication admin seulement, drapeau « À relire » bloquant |
| Déploiement automatique de `main` | Mise en ligne non désirée | Aucune fusion sans accord ; travail sur `refonte-admin` ; retour arrière préparé |
| Traduction : coût, quota, clé, données envoyées à un tiers | Lot 6 | Comparatif joint, clé serveur, plafond/limite, feature flag, décision utilisateur ; sinon lot reporté |
| Conflits d'édition simultanée | Perte de texte | Verrou optimiste `rev`, message 409, alerte avant de quitter |

---

## 13. Questions ouvertes — décisions demandées avant de coder

1. **Maquettes et navigation** : validez-vous les 4 écrans, la navigation à 6 entrées et le principe du tableau de bord ?
2. **Pages du site** : validez-vous le regroupement des textes/photos par page (15 pages + « Menu du site » pour les 11 aperçus du menu) ?
3. **Stagiaire et Pages du site** : le stagiaire doit-il voir Pages du site en lecture seule (proposé), ou ne pas y avoir accès du tout ?
4. **Stagiaire et médias** : peut-il modifier les métadonnées de tous les médias (proposé) et/ou supprimer un média non utilisé (proposé : suppression réservée à l'admin) ?
5. **Images nettoyées** : tout convertir en WebP (proposé) ou conserver le format d'origine (JPEG/PNG/WebP) après suppression des métadonnées ?
6. **Vidéos/audios** : acceptez-vous d'ajouter ffmpeg à l'image Docker (image plus lourde) ou préférez-vous les binaires statiques npm ? Confirmez-vous la vérification préalable sur le serveur ?
7. **Slug** : OK pour verrouiller le slug dès la première publication (recommandé pour ne jamais changer une URL publique) ?
8. **Validation bilingue** : faut-il exiger FR **et** EN complets pour soumettre/publier (proposé, hors contenus déjà publiés), ou FR seulement avec EN recommandé ?
9. **Messages** : OK pour ajouter `handled_at` aux messages de contact afin que le tableau de bord distingue les messages à traiter ?
10. **Traduction (lot 6)** : après le comparatif joint, quel fournisseur retenez-vous (Google Cloud Translation, LibreTranslate auto-hébergé, autre) et le paiement depuis le Cameroun est-il possible ? Sans réponse adaptée, le lot 6 est reporté.
11. **Hors refonte, toujours en attente** : textes FR/EN de la politique éditoriale, ID GA4 (`G-…`) et propriété/DNS TXT Search Console.
12. **Fusion/déploiement** : confirmez-vous la livraison lot par lot sur `refonte-admin`, puis fusion sur `main` (déploiement automatique) uniquement après votre accord explicite pour chaque lot ?

---

## 14. Annexes

- `docs/mockups/index.html` : galerie des maquettes (à ouvrir dans un navigateur).
- `docs/mockups/dashboard.html`, `editor.html`, `media.html`, `pages.html` : maquettes statiques (données fictives).
- `docs/mockups/assets/mockups.css` : styles des maquettes (jetons de la direction artistique).
- `docs/mockups/shots/` : captures `dashboard-1440.png`, `dashboard-390.png`, `editor-1440.png`, `editor-390.png`, `editor-full-1440.png`, `editor-full-390.png`, `media-1440.png`, `media-390.png`, `media-fiche-390.png`, `pages-1440.png`, `pages-390.png`, `index-1440.png`.
- `docs/TRADUCTION-COMPARATIF.md` : comparaison des services de traduction (coût, quota gratuit, disponibilité depuis le Cameroun, clé serveur), consultée le 28/12/2026.
- Documents existants à jour : `docs/DESIGN-SYSTEM.md`, `docs/MEDIA-SLOTS.md`, `docs/SEO-DISCOVER.md`, `docs/TEST-REPORT.md`.
