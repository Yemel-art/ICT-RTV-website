# Chantier SEO & Google Discover — livrables (28 décembre 2026)

Branche de travail : `seo-news-discover` (worktree `E:\site de la radio-seo`).
Les étapes 1 à 5 ont été fusionnées dans `main` via la PR #10 (`07d29f7`). Les correctifs finaux
(alt des images éditoriales, 404 côté client sur émissions/événements, slash final, RSS sans
articles datés dans le futur) sont sur `seo-news-discover`, **non fusionnés et non déployés** :
toute fusion dans `main` peut déclencher l'auto-déploiement cPanel (`ict-auto-deploy.py`).

## 1. Fichiers modifiés

### Étape 1 — Modèle éditorial et admin (`8d262a9`)
- `server/schema.sql`, `server/db.ts` : colonne `items.updated_at` (migration douce, backfill
  `updated_at = date` à la migration).
- `server/editorial.ts` (nouveau) : auteurs (`items` type `team`, auteur par défaut
  `redaction-ictrtv`), sources, dates Douala `+01:00`, traductions, image d'article, politique
  éditoriale (`settings.editorial_policy` en JSON `{fr,en,published}`).
- `server/index.ts` : `validateNews` (nouvel article : source + image 16:9 ≥ 1200×675
  obligatoires ; édition d'un ancien article : source requise seulement s'il en avait déjà, image
  vérifiée seulement si `media_id` change), API publique des auteurs, API politique éditoriale
  (vide/`published:false` tant que non publiée ; `PUT` refuse `published:true` sans texte),
  `updated_at` mis à jour à chaque création/modification.
- `src/admin/Items.tsx`, `src/admin/Cropper.tsx`, `src/admin/Admin.tsx`, `src/admin/Policy.tsx`
  (nouveau) : champs éditoriaux (auteur, sources, date de publication, alt FR/EN, recadrage 16:9),
  onglet Politique éditoriale.
- `src/i18n/routes.ts`, `src/boot.ts`, `src/App.tsx`, `src/i18n/messages.ts` : routes auteurs
  `/fr/auteurs/:slug` et `/en/authors/:slug`, page politique `/fr/politique-editoriale` et
  `/en/editorial-policy`, `authorPath()`.

### Étape 2 — Pages publiques et affichage (`8d262a9` + correctifs)
- `src/News.tsx` : liste d'actualités, article (byline avec lien auteur, dates publication/mise à
  jour, section sources, alt FR/EN), page auteur.
- `src/pages.tsx`, `src/Info.tsx` : page politique (encadré), 404, breadcrumbs.
- `src/components/Breadcrumb.tsx`, `src/components/NotFound.tsx` : fil d'Ariane visible discret,
  page 404 SSR (`noindex`, statut HTTP 404) ; auteurs sans article publié, politique non publiée
  ou vide, slugs inconnus (services, émissions, événements, articles) → 404.
- `src/AppShell.tsx`, `src/entry-server.tsx` : routage SSR des auteurs/politique/404, un seul H1,
  lien politique dans le pied de page uniquement si `boot.flags.policy[lang]`.
- `src/Chapters.tsx`, `src/Video.tsx`, `src/Info.tsx`, `src/pages.tsx`, `src/slots.tsx` : `alt`
  sur les images informatives (radio, émissions, événements, actualités, podcast, à-propos,
  catégories de services, affiche vidéo) ; images de fond décoratives de la barre partagée
  laissées en `alt=""`.
- `src/Content.tsx` : émission ou événement introuvable côté client → `<NotFound>`.
- `server/index.ts` : `bootFor` normalise le slash final (`/fr/auteurs/<slug>/` → même rendu).

### Étapes 3 et 4 — Métadonnées, JSON-LD, sitemaps, RSS (`5013c95`)
- `server/seo.ts` : `<title>` et meta description uniques, Open Graph complet, Twitter
  `summary_large_image`, meta robots `max-image-preview:large, max-snippet:-1,
  max-video-preview:-1`, favicon/nom cohérents ; canonical sans `?v=2` ; hreflang fr/en/x-default
  uniquement pour les vraies traductions (x-default = FR) ; JSON-LD `NewsArticle`
  (dates `+01:00`, auteur, image, `citation` des sources, publisher `NewsMediaOrganization`),
  `NewsMediaOrganization` + `WebSite` sur l'accueil, `BreadcrumbList`, `VideoObject`,
  `Person`, `Event`, `TVSeries`, `Service` conservés ; `/sitemap.xml` (lastmod réel, alternates),
  `/news-sitemap.xml` (moins de 2 jours, max 1000 URL, namespace news, Langues réelles),
  `/fr/rss.xml` et `/en/rss.xml` (articles datés dans le futur exclus), autodiscovery ;
  `robots.txt` sans blocage des pages/images/CSS/JS et sitemaps déclarés.
- `server/index.ts` : routes `/sitemap.xml`, `/news-sitemap.xml`, `/robots.txt`,
  `/:lang/rss.xml` ; injection de la meta `GOOGLE_SITE_VERIFICATION` si définie ; CSP adaptée à
  GA4 uniquement si `GA4_MEASUREMENT_ID` est défini.
- `src/components/Consent.tsx` (nouveau), `src/AppShell.tsx`, `src/boot.ts`, `src/styles/` :
  bandeau consentement GA4 FR/EN (« Accepter » et « Refuser » au même niveau, mémorisation
  `localStorage` `ict-consent`, aucun script GA avant acceptation ; sans ID rien ne charge).
- `.env.example` : `GA4_MEASUREMENT_ID`, `GOOGLE_SITE_VERIFICATION`.

### Design (commits séparés, sans changement de DA)
- `aa87e95` : élévation dark mode ; `54e6883` : fond de page noir pur.
- `src/styles/v2.css`, `src/styles/tokens.css` : styles breadcrumb, page article/sources, page
  auteur, bandeau consentement, 404.

## 2. Checklist — publier un nouvel article

1. Se connecter à `/admin` → onglet **Actualités** → **Nouveau**.
2. Renseigner le titre FR (obligatoire) et EN si l'article existe réellement en anglais (ne pas
   traduire automatiquement : le hreflang EN n'est émis que si le contenu EN existe).
3. Renseigner le chapô et le corps dans la/les langue(s) concernée(s), la rubrique.
4. Renseigner la **date de publication** (mise à jour automatique à chaque enregistrement).
5. Choisir l'**auteur** : un membre de l'équipe (`team`) ou laisser « Rédaction ICT.RTV »
   (`redaction-ictrtv`, par défaut).
6. Ajouter au moins une **source** : nom, titre, URL (facultative), date. Pour un reportage
   terrain, utiliser « Reportage de terrain ICT.RTV ».
7. Téléverser/cropper une **image propre à l'article** en 16:9, au moins **1200×675**
   (idéal 1600×900 ou plus) ; renseigner l'**alt FR** et, si l'article existe en anglais, l'**alt EN**.
8. Enregistrer en brouillon puis publier. Vérifier sur `/fr/actualites/<slug>` (et
   `/en/news/<slug>` si traduit) :
   - un seul H1, fil d'Ariane visible, byline avec lien vers la page auteur ;
   - date de publication et de mise à jour, section Sources ;
   - image avec alt ; aperçu social (OG/Twitter) ; canonical propre ;
   - si EN renseigné : hreflang fr/en/x-default réciproques ; sinon aucun hreflang.
9. Vérifier que la page auteur (`/fr/auteurs/<slug>`) liste l'article (elle n'existe que si
   l'auteur a au moins un article publié) et que l'article apparaît dans `/sitemap.xml`,
   `/news-sitemap.xml` (s'il a moins de 2 jours) et `/fr/rss.xml`.
10. Ancien article : la modification reste possible sans rétro-contrainte (source/image non
    ajoutées si l'article n'en avait pas et si l'image ne change pas).

## 3. Politique éditoriale — en attente du texte

La page reste **brouillon** (`published: false`) et renvoie 404, n'est ni liée ni dans le sitemap,
tant que le texte FR/EN n'est pas fourni. Pour la publier : `/admin` → **Politique éditoriale**,
saisir les textes FR et EN (le PUT refuse `published:true` si le texte est vide), publier. La
page devient accessible sur `/fr/politique-editoriale` et `/en/editorial-policy` (si le texte EN
est renseigné), avec breadcrumb, `BreadcrumbList`, hreflang réciproques et lien dans le pied de
page pour chaque langue publiée.

## 4. Google Search Console — pas-à-pas

Méthode recommandée : **DNS TXT chez GoDaddy** (aucune variable d'environnement à redémarrer).

1. search.google.com/search-console → **Ajouter une propriété** → type **Domaine** →
   `ictuniversity.tv`.
2. Copier la valeur TXT proposée (`google-site-verification=...`).
3. GoDaddy → **Mes produits → Domaines → DNS** → ajouter un enregistrement **TXT** sur `@`
   (hôte `@`, valeur complète `google-site-verification=...`, TTL par défaut) → enregistrer.
4. Attendre la propagation DNS (quelques minutes à quelques heures), puis cliquer **Vérifier**.
5. Alternative de secours : variable `GOOGLE_SITE_VERIFICATION=<jeton>` dans l'environnement
   du serveur (la meta est alors ajoutée sur toutes les pages), puis redémarrage de l'application.
6. Dans Search Console → **Sitemaps** : soumettre
   `https://ictuniversity.tv/sitemap.xml` et `https://ictuniversity.tv/news-sitemap.xml`
   (le `robots.txt` les déclare aussi).
7. **Inspection de l'URL** sur l'accueil, un article, sa page auteur et la page politique une
   fois publiée : vérifier « URL disponible pour Google », canonical, hreflang, extrait enrichi
   (NewsArticle / BreadcrumbList) et absence de blocage d'indexation.
8. En cas de succès, tester l'outil **Test en direct** après modification d'un article.

## 5. Google Analytics 4 — pas-à-pas

1. analytics.google.com → **Admin** → créer une propriété GA4 pour `ictuniversity.tv`.
2. Créer un **flux de données Web** avec l'URL `https://ictuniversity.tv`.
3. Copier l'**ID de mesure** `G-XXXXXXXXXX`.
4. Ajouter la variable d'environnement `GA4_MEASUREMENT_ID=G-XXXXXXXXXX` à l'application en
   production, puis redémarrer.
5. Tester dans un navigateur privé : avant clic, aucun script `googletagmanager.com` /
   `google-analytics.com` n'est chargé ; « Refuser » masque le bandeau, mémorise le refus et ne
   charge rien ; « Accepter » charge gtag et envoie une page_vue ; le choix est mémorisé au
   rechargement. Sans `GA4_MEASUREMENT_ID`, aucun bandeau et aucun script ne sont émis.
6. Vérifier dans GA4 → **Temps réel** après acceptation, puis attendre 24–48 h pour les rapports.

## 6. Images d'articles non conformes (audit production, 28/12/2026)

Vérification en lecture seule de la base et des uploads de production
(`/home/ictutv/ea-podman.d/ict-rtv-website.ictutv.01/webapp/`) :

- 1 actualité publiée (id 2, `cameroun-concerts-matchs-spectacles-de-2024-a-2026-les-grands-rassemblements-dev`),
  image `/uploads/22ca503f76787d12c45db453.webp` : **1280×720** (16:9, ≥ 1200 largeur) →
  **conforme**.
- 2 autres médias (photos de slots, non liés à une actualité) : 2560×1707 et 2560×1808, hors
  périmètre « image d'article ».
- **Liste des images d'articles non conformes : vide** au 28/12/2026.
- À noter : l'alt EN de l'article id 2 est vide (`image_alt.en = ""`) ; l'article étant FR seul,
  l'alt FR est utilisé. Les prochains articles sont contrôlés automatiquement à l'enregistrement
  (format 16:9 ± 2 %, largeur ≥ 1200 ; refus `image_size` / `image_ratio`).
- Rappel pour les anciens articles : l'image n'est vérifiée que si elle est remplacée ; une image
  historique non conforme ne bloque pas la modification d'un ancien article.

## 7. Tests exécutés (28/12/2026)

Serveur de test local sur base SQLite dédiée (`ict-seo-test.db`, port 3025), base edge
(fenêtre 48 h / traductions, port 3026) et base capacité (1000 URL, port 3027).

| Suite | Résultat |
|---|---|
| `test_step1.cjs` — validations 400 (`sources`, `image`, `image_size`, `image_ratio`, URL source), création valide, auteur public, édition ancien article, politique (vide/brouillon/publiée) | OK (toutes les assertions) |
| `test_step2.cjs` — SSR accueil/listes/article/auteur, H1, alt, liens `<a href>`, byline, sources, canonical `?v=2`, JSON-LD, OG/Twitter, hreflang réciproques, 404 auteurs/politique/inconnus | **53 OK, 0 FAIL** |
| `test_policy.cjs` — politique publiée FR/EN, breadcrumb + JSON-LD, hreflang, lien accueil, sitemap, FR seul, restauration brouillon | **12 OK, 0 FAIL** |
| `test_step34.cjs` — JSON-LD complet, OG, sitemaps, news-sitemap, robots, RSS, titres/descriptions uniques (32 pages), breadcrumbs | **65 OK, 0 FAIL** |
| `test_step6_edge.cjs` — fenêtre news-sitemap < 48 h, exclusions futur/ancien, traduction réelle, sitemap/RSS, édition ancien article, refus nouvel article sans source | **19 OK, 0 FAIL** |
| `test_step6_cap.cjs` — news-sitemap plafonné à 1000 URL, uniques, champs news complets | **4 OK, 0 FAIL** |
| `test_step5.py` (avec `GA4_MEASUREMENT_ID=G-TEST123456` et `GOOGLE_SITE_VERIFICATION`) — bandeau FR/EN, boutons de même niveau, aucun script avant accord, refus mémorisé, acceptation charge gtag, meta GSC injectée | **13 OK, 0 FAIL** |
| `test_step5_noid.py` (sans ID GA ni GSC) — aucun bandeau/script/ID, CSP stricte sans domaines Google, pas de meta GSC | **6 OK, 0 FAIL** |
| `test_step2_browser.py` (Chromium 1280×900 + 390×844) — hydratation pages clés, 404 visibles, navigation 404→accueil, actualités→article→auteur, pas de débordement mobile | OK (erreurs console limitées au 404 attendu et avertissements GSAP) |
| `check_all_routes.py` — 57 URLs du sitemap + 404 testées en Chromium : H1 unique, images sans alt manquant, pas de débordement horizontal, pas d'erreur JS | **0 page à corriger** |
| `final_browser_check.py` — slash final (`/fr/auteurs/redaction-ictrtv/`, `/fr/`, `/fr/page-inexistante/`), émission/événement inconnus côté client → `NotFound` | OK |
| `npx tsc --noEmit`, `npm run build` | OK |

Détail des vérifications : `docs/TEST-REPORT.md` (section SEO / Discover).

## 8. Déploiement et rollback (après accord explicite uniquement)

> Ne pas fusionner dans `main` ni déployer sans accord : l'auto-déploiement cPanel surveille `main`
> et redéploie automatiquement (cooldown 600 s). Ne jamais appeler `uapi WebApp redeploy`.

### Avant déploiement
1. Prendre une **sauvegarde SQLite fraîche** de la production (la sauvegarde du 27/12 ne contient
   pas l'actualité publiée le 28/12) :
   ```sh
   sqlite3 /home/ictutv/ea-podman.d/ict-rtv-website.ictutv.01/webapp/data/ict.db \
     ".backup '/home/ictutv/backups/ict-prod-$(date +%Y%m%d-%H%M%S).db'"
   ```
   Vérifier l'intégrité (`sqlite3 <fichier> "PRAGMA integrity_check;"`) et sauvegarder aussi
   `uploads/` si des médias ont été ajoutés.
2. Vérifier les variables d'environnement de production : `SITE_URL=https://ictuniversity.tv`,
   `COOKIE_SECURE=true`, `GOOGLE_SITE_VERIFICATION` (si méthode meta), `GA4_MEASUREMENT_ID`
   (si GA4 activé). Ne jamais committer `.env`.
3. Fusionner `seo-news-discover` dans `main` (ou laisser l'auto-déploiement s'exécuter), puis
   contrôler les logs et les pages publiques.

### Vérifications post-déploiement
- `https://ictuniversity.tv/robots.txt`, `/sitemap.xml`, `/news-sitemap.xml`,
  `/fr/rss.xml`, `/en/rss.xml` : 200, contenu attendu.
- Page d'accueil FR/EN : un H1, JSON-LD `NewsMediaOrganization` + `WebSite`, pas de régression DA.
- Article(s) publié(s) : `NewsArticle`, OG/Twitter, canonical, breadcrumb, sources, alt image.
- Anciennes URL inchangées ; `?v=2` → canonical propre ; 404 réels en statut 404 + `noindex`
  (page inconnue, auteur sans article, politique en brouillon).
- Bandeau consentement : absent sans `GA4_MEASUREMENT_ID`, aucun script GA avant acceptation.
- `/admin` : création d'un article de test en brouillon, validation des champs, suppression
  éventuelle du brouillon.

### Rollback
1. Restaurer la base sauvegardée juste avant déploiement :
   ```sh
   cp /home/ictutv/backups/ict-prod-AAAA.MM.JJ-HHMMSS.db '<chemin DB>/ict.db'
   ```
   (ou `sqlite3 '<chemin DB>/ict.db' ".restore '<sauvegarde>'"` ; arrêter l'application au
   préalable pour éviter les écritures concurrentes).
2. Revenir au commit précédent de `main` (revert du merge ou `git revert`), ce qui redéploie
   l'ancienne version via l'auto-déploiement ; conserver `uploads/` et vérifier que la base
   restaurée correspond bien à l'état d'avant déploiement.
3. Contrôler `/fr`, `/fr/actualites`, `/sitemap.xml`, `/admin` et les logs après rollback.

## 9. Points en attente de l'utilisateur

- **Texte FR/EN de la politique éditoriale** : à fournir pour publier la page (actuellement
  brouillon, 404, non liée, hors sitemap).
- **GA4** : créer la propriété et fournir `G-XXXXXXXXXX` (variable `GA4_MEASUREMENT_ID`).
- **Search Console** : la balise meta fournie (`google-site-verification`, contenu `lzIvNysAmEbWhXZKmrVYI0sD9CV-d9LTgBgkoHpPXLw`) est ajoutée dans `index.html` (`<head>`, avant `<body>`) : présente sur toutes les pages une seule fois. Vérifier la propriété dans Search Console après déploiement (l'ancien jeton par variable `GOOGLE_SITE_VERIFICATION` a été retiré pour éviter un doublon).
- **Accord explicite** avant fusion dans `main` / déploiement des correctifs finaux.
