# ICT.RTV — Mémoire du projet

Journal de bord de tout ce qui a été fait, des décisions prises et de ce qui reste à faire. À lire avant de reprendre le projet.

## Le projet en bref

- **Site** : https://ictuniversity.tv — média web bilingue FR/EN d’ICT University (Yaoundé) : actualités, émissions, podcasts, programmes radio, événements, équipe, Créatifs et Services médias.
- **Administration** : https://ictuniversity.tv/admin (en français).
- **Dépôt GitHub** : https://github.com/Yemel-art/ICT-RTV-website (branche `main`).
- **Production** : cPanel Web App `ict-rtv-website` sur `ictuniversity.tv` (conteneur Node 22, port 3000, `~/ea-podman.d/ict-rtv-website.ictutv.01/webapp`).
- **Stack** : React 18 + TypeScript (Vite, GSAP) ; Fastify 5 + SQLite (`data/ict.db`) ; images nettoyées avec sharp ; articles édités avec TipTap ; vidéos/audios uniquement via YouTube (`youtube-nocookie.com`, chargés au clic).
- **Accès serveur** : SSH `ictutv@ictuniversity.tv` avec la clé `~/.ssh/ict_cpanel_ed25519` (côté poste local).
- **Sauvegardes** : `~/backups/` sur le serveur (base SQLite via `.backup`, archive `uploads/`). Toujours sauvegarder avant une modification de la base ou une mise à jour.

## Fonctionnement général

- **SSR + hydratation React** : un seul serveur sert le site public, `/admin`, l’API et les fichiers statiques. Les pages publiques sont rendues côté serveur et mises en cache en mémoire (vidé à chaque écriture admin).
- **Publication** : l’admin travaille sur un brouillon ; la publication écrit un instantané en ligne (`live_data`, `live_media_id`, `live_date`, `live_at`). Seul le contenu publié est public.
- **Rôles** : `admin` (tout) et `intern`/stagiaire (ses brouillons, demandes de publication, pas de publication ni réglages ni demandes).
- **Workflow** : `draft → pending → published`, `pending → changes` (commentaire obligatoire) `→ draft`.
- **Bilingue** : FR obligatoire, EN manuelle ; la page EN n’existe que si la version anglaise est complète.
- **Images** : sharp convertit en WebP, supprime toutes les métadonnées, crée une vignette (≤ 800 px) ; originaux jamais servis.
- **Vidéos/audios** : jamais hébergés ; liens YouTube validés, lecteur chargé au clic.
- **Formulaire devis et contact** : enregistrés en SQLite (`quotes`, `contact_messages`), visibles dans `/admin › Demandes` (admin principal uniquement), limite 10/min.

## Ce qui a été fait (historique)

### 1. Refonte Actualités et articles (commit `27dce07`)
- Liste façon magazine : filtres catégorie, « À la une », « En images », « Dernières publications » (Voir plus), « Les plus lus », « Nos émissions ».
- Page article : auteur/date/temps de lecture (200 mots/min), partage (WhatsApp, Facebook, X, copier le lien), barre de progression, crédit photo, corps riche, mots-clés, sources, « À lire aussi », « Continuer la lecture ».
- Compteur de lectures par session (`POST /api/items/news/:slug/view`, table `news_views`).
- Admin : cases « À la une » et « En images », champ mots-clés (12 max × 40 car.), compteur de lectures en lecture seule, tableau de bord « Actualités en ligne ».
- Captures : `docs/refonte/actualites/shots/`.

### 2. Publicité Google AdSense (commits `765f658`, `dd95a6e`, `6b4e25d`)
- Script officiel AdSense `ca-pub-5960977716183080` dans `index.html` `<head>` (présent sur toutes les pages servies, y compris `/admin` et 404).
- CSP élargie dans `server/index.ts` (`ADS_SCRIPT`, `ADS_CONNECT`, `ADS_FRAME`, `CSP`) pour les domaines Google Ads ; `youtube-nocookie.com` conservé ; hôtes GA4 conditionnés par `GA_ID`.
- `public/ads.txt` servi à `/ads.txt` : `google.com, pub-5960977716183080, DIRECT, f08c47fec0942fa0`.
- Blocs manuels uniquement sur Actualités (`src/ads.ts`, `src/components/AdSlot.tsx`, styles dans `src/styles/news.css`) :
  - `newsList` : bloc « actualité - liste », slot `8495313821`, entre « En images » et « Dernières publications » (`/fr/actualites`, `/en/news`).
  - `newsArticle` : bloc « Actualité - article », slot `9106998397`, après le corps de l’article avant mots-clés/sources.
- Un `slot` vide désactive l’emplacement. **Ne pas activer Auto ads** (sinon pubs partout).
- Captures : `docs/refonte/publicite/shots/`.
- ⚠️ Google n’a pas encore validé le site ; décision prise de passer à **Monetag** (voir « À faire »).

### 3. Documentation README FR/EN (commits `0bf376c`, puis `fb4e3cb`)
- Version complète technique d’abord (README.md FR + README.en.md EN) avec tutoriels AdSense, admin, déploiement et captures.
- Puis README simplifié sur demande : présentation du site de la radio et de son fonctionnement (`README.md`, `README.en.md`), avec liens vers `DEPLOYMENT.md` et `docs/`.
- Création de `RELEASES.md` : historique v1.0 → v1.3, mémo de publication de release et messages WhatsApp prêts à partager.

### 4. Équipe : surnom et nom complet (commit `51feb98`)
- Admin › Rédaction › Équipe : champs **Surnom** (facultatif, affiché en grand) et **Nom complet** (affiché en petit sous le surnom).
- Affichage sur `/fr/equipe`, `/en/team` et dans le chapitre Équipe de la page Média (`src/lib/team.ts`, `src/Content.tsx`, `src/Chapters.tsx`, CSS `src/styles/v2.css` et `tokens.css`).
- Si aucun surnom : le nom complet reste affiché en grand (pas de doublon).

### 5. Notifications des devis et messages (commit `65d83c7`)
- Nouveau module `server/notify.ts` : e-mail SMTP via `nodemailer`, et WhatsApp optionnel via CallMeBot.
- Chaque devis/message déclenche un e-mail asynchrone (ne bloque jamais le visiteur) avec le détail, le client en `Reply-To` et le lien vers `/admin › Demandes`.
- Destinataire : variable `NOTIFY_TO` ou réglage admin `notify_email` (`/admin › Réglages`).
- Bouton **« Envoyer un e-mail de test »** dans `/admin › Réglages` + endpoint `POST /api/admin/notify-test`.
- Variables : `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `NOTIFY_FROM`, `NOTIFY_TO`, `CALLMEBOT_PHONE`, `CALLMEBOT_APIKEY` (documentées dans `.env.example`, README, DEPLOYMENT.md).
- **Configuré en production** (dans les variables d’environnement cPanel et `.env` géré par cPanel ; mot de passe non écrit ici) :
  - `SMTP_HOST=ictuniversity.tv` (⚠️ `mail.ictuniversity.tv` ne résout pas ; le serveur SMTP est le domaine), `SMTP_PORT=465`, `SMTP_SECURE=true`.
  - Boîte d’envoi : `notification@ictuniversity.tv`.
  - Destinataire : `jonathan.browser@proton.me` (`NOTIFY_TO` + réglage `notify_email` en base).
  - Testé en prod : log `notification sent` sur un message de contact réel ; message de test supprimé ensuite ; sauvegarde `~/backups/ict-prod-20261229-191354-before-notify-cleanup.db`.
- WhatsApp (CallMeBot) non configuré pour l’instant.

### 6. Espace équipe — projets, productions et tâches (v1.5, 30 décembre 2026)
- **Base** : nouvelles tables `projects`, `tasks`, `task_comments`, `task_checklist` (dans `server/schema.sql`, créées avec `IF NOT EXISTS`) ; colonnes `pole`, `job_title`, `discord_user_id`, `discord_username` ajoutées à `admin_users` (`server/db.ts`, migration idempotente au démarrage). Les rôles restent `admin` (Direction) / `intern` (membre).
- **Serveur** : `server/team.ts`, enregistré dans `server/index.ts` (`registerTeam(app)`), routes sous `/api/admin/team`, `/api/admin/projects`, `/api/admin/tasks` (session + CSRF vérifiés par le preHandler existant, contrôles de rôle internes).
  - Projets : création/modification/archivage/restauration/suppression réservés à la Direction ; tâches, checklist et commentaires ouverts à toute l’équipe ; suppression d’une tâche par son créateur ou la Direction ; profil personnel modifiable par chacun, fiches des autres par la Direction.
  - Garde-fous : dates AAAA-MM-JJ valides, liens http(s) uniquement, identifiant Discord numérique, projets archivés exclus des listes et interdits pour les nouvelles tâches, slug unique, fiche projet supprimée → tâches conservées sans projet.
  - `/api/admin/overview` renvoie en plus `tasks` (mes tâches ouvertes) et `projects.active` pour le tableau de bord.
- **Interface** : `src/admin/Tasks.tsx` (onglets Tâches / Projets & productions, Kanban avec glisser-déposer + sélecteur de statut, liste, filtres, tiroir de tâche avec checklist et commentaires, modale projet), `src/admin/Team.tsx` (mon profil + annuaire par pôle), `src/admin/teamShared.ts`, styles `src/styles/team.css` (importé dans `src/main.tsx`).
  - `src/admin/Admin.tsx` : entrées **Tâches & projets** et **Équipe** pour tous (direction et membres) ; barre mobile (Tableau, Tâches, Rédaction, Médias) et menu « Plus » (Équipe, Pages du site, Demandes, Réglages, Compte).
  - `src/admin/Dashboard.tsx` : carte « Mes tâches » + nombre de projets actifs. `src/admin/Account.tsx` : carte « Profil dans l’équipe ».
- **Tests locaux (base de démo copiée dans un dossier temporaire, port 3001)** : 63 contrôles API (droits admin/membre, validations, statuts, checklist, commentaires, archivage, réordonnancement) et 32 contrôles d’interface Playwright (bureau et mobile) réussis. Seul échec attendu : le 401 de `/api/admin/me` avant connexion.
- **Discord — demandes de devis (30 décembre 2026)** : `server/notify.ts` envoie chaque nouveau devis (table `quotes`) en embed dans le salon Discord « demande de devis » via webhook, en plus de l’e-mail/WhatsApp. URL du webhook stockée **côté serveur uniquement** dans la table `settings` (clé `discord_webhook_devis`, jamais renvoyée par l’API publique ni écrite dans les journaux) ; variable d’environnement `DISCORD_WEBHOOK_DEVIS` acceptée en priorité. Seuls les liens `https://discord.com/api/webhooks/…` sont acceptés ; `allowed_mentions` neutralisé (aucune mention globale). Échec Discord = simple ligne de log, la demande reste enregistrée. Testé (payload + envoi réel).
- **Non inclus dans cette version** : présence façon GitHub, activités déclarées, rapports, webhooks Discord pour projets/articles (lots 3–4, prévus en v1.6 ; lot 3 livré ci-dessous).

### 7. Présence, activités déclarées et rapports (v1.6, lot 3 — 30 décembre 2026)
- **Base** : tables `contributions` (une ligne = une action réelle, `UNIQUE(user_id,type,ref_type,ref_id,day)`, `source` auto|declare, `weight`, `day`, `label`) et `declared_activities` (type parmi `enquete, interview, tournage, montage, graphisme, recherche, reunion, autre`, libellé, projet optionnel, note, `day`), ajoutées à `server/schema.sql` (créées au démarrage, aucune migration destructrice). Rattrapage historique unique tracé dans `schema_migrations` (`l3_presence_backfill`).
- **Règles** : jour local `Africa/Douala` (AAAA-MM-JJ) ; un jour est actif dès qu’il porte au moins une contribution. Points : créer un contenu 1, modifier un contenu 1 (dédoublonné par contenu/jour ; l’enregistrement automatique de l’éditeur envoie `autosave:true` et n’est ni journalisé ni compté, le bouton « Enregistrer » compte), soumettre 2, publier 3 (crédité à `items.created_by`, l’auteur, même si la Direction valide), média livré 2 (image non dupliquée), tâche terminée 2 (création directe en Terminé, changement de statut, glisser-déposer), commentaire de travail 1 (plafond 3/jour), activité déclarée 1 (plafond 2/jour ; les activités au-delà du plafond restent enregistrées et visibles). Déclaration possible pour aujourd’hui ou jusqu’à 7 jours en arrière ; date future ou plus ancienne refusée. Un membre ne déclare que pour lui-même ; la Direction peut déclarer pour un membre, supprimer une activité déclarée (le point lié est retiré) et recalculer l’historique.
- **Serveur** : `server/presence.ts` (`addContribution()`, `presenceOverview()`, `registerPresence(app)`), enregistré dans `server/index.ts`. Routes sous `/api/admin/...` (session + CSRF du preHandler) :
  - `GET /api/admin/presence?userId=me|all|<id>&from&to` (défaut 371 jours = 53 semaines, 732 max) : jours avec niveau 0–4 (seuils 1–2, 3–4, 5–7, 8+), résumé (statut du jour, jours actifs, séries, points), 30 dernières contributions, activités déclarées, membres, règles.
  - `GET /api/admin/presence/export.csv` (Direction) : séparateur `;`, BOM UTF-8, antiformules tableur, filtre membre.
  - `GET/POST /api/admin/activities`, `DELETE /api/admin/activities/:id` (Direction).
  - `GET /api/admin/reports?period=week|month` (7 ou 30 derniers jours) : trois blocs séparés par membre et totaux équipe — présence active, régularité (jours actifs / période, séries), productivité (publiés, soumis, médias, tâches terminées, total livrables, commentaires) ; aucune note globale.
  - `POST /api/admin/contributions/recompute` (Direction) : reconstruit `contributions` depuis `activity_log`, `item_history` et `declared_activities` (idempotent).
  - `/api/admin/overview` renvoie en plus `presence` (jour du membre) et `teamPresence` (membres actifs aujourd’hui).
- **Points d’accroche** : `server/index.ts` (média non dupliqué, création de contenu, modification manuelle, soumission, publication créditée à l’auteur) ; `server/team.ts` (tâche créée en Terminé, `PATCH` statut, `/status`, `/reorder` vers Terminé, commentaire) ; `src/admin/Editor.tsx` (enregistrement automatique marqué `autosave:true`).
- **Interface** : `src/admin/Presence.tsx`, `src/admin/Reports.tsx`, `src/admin/presenceShared.ts`, styles `src/styles/team.css`. `Admin.tsx` : entrées **Présence** et **Rapports** pour tous (direction et membres), menu mobile « Plus ». `Dashboard.tsx` : cartes « Présence du jour » et « Activité de l’équipe ». `teamShared.ts` : messages d’erreur présence.
- **Tests locaux (copie de la base de démo dans un dossier temporaire, port 3001)** : 102 contrôles API (points, plafonds, anti-doublon, autosave ignoré, publication créditée à l’auteur, activités déclarées, plages, rôles, CSV, recalcul idempotent, tableau de bord) et 51 contrôles d’interface Playwright (bureau, membre, mobile, aucune erreur JS hors 401 initial de `/api/admin/me`). Corrigé pendant les tests : largeur du calendrier sur mobile (débordement horizontal, `min-width:0`) et minuterie des messages de confirmation.
- **Reste à faire (lot 4)** : webhooks Discord (forum `#projets`, forum `#articles`, `#publications`, option `#archives-projets`) — attendre les URLs de webhooks et la liste des membres.

### 8. Envoi de photos simplifié dans l’administration (v1.6.1 — 30 décembre 2026)
- **Principe** : envoi direct depuis l’ordinateur partout où une image est ajoutée (sans passer d’abord par la médiathèque), avec aperçu local immédiat, barre de progression réelle puis phase « Nettoyage et conversion… », et recadrage avant envoi.
- **Fichiers** : `src/admin/upload.tsx` (`uploadMedia()` en XMLHttpRequest pour la progression octet par octet, `useObjectUrl()` pour l’aperçu local, `UploadBar`), styles `.upbar*` dans `src/styles/tokens.css`. `src/admin/Cropper.tsx` réécrit : rotation libre au curseur −180°…180° (pas de 1°, exemple 13°) avec champ de saisie exacte de l’angle, boutons 90° gauche/droite, miroir horizontal/vertical (aperçu CSS + dessin canvas identique, géométrie par boîte englobante `bbox()` pour tout angle, l’offset tourne avec l’image), `ratio="source"` (format libre, fond noir pour le JPEG), `variant="logo"` (PNG 3:1, transparence conservée), « Sans recadrage » applique quand même rotation/miroir. L’ancien helper `src/admin/thumb.ts` (FormData) est supprimé, remplacé par `upload.tsx`.
- **Écrans couverts** : `Editor.tsx` (couverture 16:9 min 1200×675 avec recadrage + `markDirty()` désormais appelé ; image du corps en format libre ; insertion bloquée pendant l’envoi) ; `Items.tsx` (formulaires émissions/événements/etc. : aperçu immédiat + progression) ; `Slots.tsx` (progression à la confirmation, `slotRatio()` exporté) ; `MediaPicker.tsx` + `Pages.tsx` (« Envoyer une photo depuis l’ordinateur » avec crédit et recadrage au format de l’emplacement) ; `Partners.tsx` (recadrage logo, aperçu immédiat, progression, « Recadrer le logo » depuis un logo existant) ; `Media.tsx` (import multiple : vignettes locales immédiates et barre de progression par fichier).
- **Tests locaux (copie de la base de démo, port 3001)** : 38 contrôles Playwright sur les parcours d’envoi (pixels du canvas vérifiés après rotation 90° et miroir, aperçu `blob:` immédiat, barre visible, crédit transmis, partenaires, emplacements, médiathèque) + 28 contrôles bureau/mobile sur le recadreur (outils visibles, pas de débordement horizontal, miroir actif coloré, aperçu pendant l’envoi) + 29 contrôles sur la rotation libre (13° : dimensions de la boîte englobante et position des quatre quadrants vérifiées sur l’image serveur, curseur, saisie exacte négative, boutons 90°, réinitialisation, couverture 16:9, mobile). Corrigé pendant les tests : réinitialisation du sélecteur de médiathèque qui refermait le recadreur, classe `file` manquante sur le bouton d’envoi, style des boutons miroir actifs.

### 9. Optimisation de vitesse : images responsives et allègement (v1.6.2 - 30 décembre 2026)
- **Diagnostic** : serveur d'origine rapide en local (TTFB ~20 ms) ; lenteur perçue liée surtout au réseau (hébergement GoDaddy US sans CDN), aux deux images hero (221 Ko + 192 Ko servies sur chaque page) et aux gros envois historiques (jusqu'à 6,7 Mo / 8 160 px). Crawl du sitemap : 9 fichiers `/uploads/` référencés au total (759 Ko cumulés).
- **Pipeline d'envoi** (`server/media.ts`) : l'image principale est plafonnée à `MAIN_MAX=1920` px (qualité 80), une variante `-1280.webp` (qualité 78) est créée en plus de la miniature 800 px. `imageSrcset()` construit la liste `800w / 1280w / main` à partir des fichiers réellement présents.
- **Rendu** : `Pic` (`src/slots.tsx`) accepte `srcset`/`sizes` ; `publicSlots()` et `publicRow()` (`server/index.ts`) ajoutent `srcset` ; le préchargement LCP (`server/seo.ts`) utilise `imagesrcset`/`imagesizes` ; `Split.tsx`, `Sides.tsx`, `Production.tsx`, `Content.tsx`, `News.tsx` passent le `srcset`.
- **CSS** : `team.css` est sorti du bundle public et importé dans `src/admin/Admin.tsx` (build : `Admin-*.css` ~14,6 Ko chargé seulement sur `/admin`).
- **Maintenance** : `server/optimize-media.ts` (`npm run media:optimize -- --apply`) ré-encode les images > 1 920 px, crée les variantes 1 280 px manquantes et met à jour `media_assets`. Lancé en prod via un passage temporaire dans `npm run build` (retiré ensuite). Sauvegardes : `~/backups/ict-before-perf-20261230-203925.db` et `uploads-before-perf-20261230-203925.tar.gz`. Résultat : 45 images, 35 Mo -> 5,3 Mo, 27 variantes 1 280 px, plus aucune image > 1 920 px.
- **Mesures prod après** : hero `a86f…webp` 116 Ko (1 920 px) / 61 Ko (1 280 px) au lieu de 221 Ko ; HTML `/fr` ~35 Ko brotli (`imagesrcset` présent, `team.css` absent).
- **Pistes restantes** : Cloudflare (DNS GoDaddy), différer AdSense hors Actualités, intro raccourcie/optionnelle, lazy-loading des écrans lourds de l'admin (éditeur TipTap).

### 10. Formats SEO 16:9 et 9:16 dans le recadreur (v1.6.3 — 30 décembre 2026)
- **Principe** : dans le recadreur, un sélecteur « Format de l’image » propose **Paysage 16:9 · 1600 × 900 px** et **Portrait 9:16 · 1080 × 1920 px** (constante `SEO_FORMATS` dans `src/admin/Cropper.tsx`), en plus du format de l’emplacement (ou « Format d’origine » pour les images du corps d’article). L’image produite par le canvas est toujours exactement 1600 × 900 ou 1080 × 1920 ; la résolution naturelle du cadrage doit atteindre au minimum 1200 × 675 (16:9) ou 720 × 1280 (9:16), sinon message « Image trop petite » (pas d’étirement d’une petite image). Ces tailles passent intactes dans le plafond serveur de 1 920 px sur le grand côté (`MAIN_MAX`).
- **Présélection** : pour une image du corps d’article (`ratio="source"`, `allowFormats`), le format est choisi automatiquement dès que l’image est chargée (16:9 si paysage, 9:16 si portrait) ; « Format d’origine » reste accessible. Les couvertures d’articles et les actualités gardent le 16:9 imposé (désormais 1600 × 900).
- **Écrans** : `allowFormats` activé dans `Editor.tsx` (image du corps seulement), `Items.tsx` (formulaires hors actualités), `MediaPicker.tsx` (envoi depuis les pages du site) et `Slots.tsx` ; styles `.cr-fmt*` dans `src/styles/tokens.css`.
- **Tests locaux (copie de la base de démo, port 3002)** : 26 contrôles Playwright — présélection 16:9/9:16 selon l’orientation, dimensions serveur exactes 1600 × 900 et 1080 × 1920, quadrants vérifiés pixel par pixel, passage 16:9 → 9:16, message image trop petite en 9:16, format d’origine, couverture 16:9 seule, envoi 9:16 depuis la médiathèque des pages, sélecteur présent sur les emplacements, mobile sans débordement.

### 10. Direction « Signal », Calendrier et Chronologie des tâches (v1.7 - 1er janvier 2027)
- **Contrat de design (skill Open Design `reference-design-contract`)** : `DESIGN.md` (9 sections standard), `docs/design-contract.md`, `docs/implementation-handoff.md`. Direction « Signal » : Nuit/Craie/Violet aplat de la charte, angles 2–4 px, filets `rgba(245,243,238,.14)`, ombres et lueurs violettes supprimées, libellés mono à filet gradué, élément signature `.onde` (`src/components/Onde.tsx`, inséré dans l'accueil à propos et pied de page, + pseudo-élément des `p.label` de tête de page). Surcouche CSS unique `src/styles/signal.css` importée en dernier dans `src/main.tsx` (surcharge les tokens `--r-photo/--r-card/--r-pill`, `--v2-card*`, `--sh-card`, boutons, HUD, cartes, Actualités, formulaires, Créatifs).
- **Mouvement (skill Better Motion + 18 règles maison)** : tokens `--ease-out cubic-bezier(.23,1,.32,1)`, `--ease-in-out cubic-bezier(.77,0,.175,1)`, appui `.btn:active`/chips `scale(.97)` 120 ms, survols 150 ms sous `@media (hover:hover)`, pas de `transition: all`. GSAP resserré : menu `src/components/Nav.tsx` (ouverture ~320 ms / fermeture ~260 ms, titres stagger 25 ms), rideau `src/transition.ts` (IN .6 s, OUT .8×IN, titre .65 s, blocs .55 s), révélations `src/reveal.ts` (.55 s, y 16/44). `prefers-reduced-motion` respecté.
- **Corrigé** : débordement horizontal mobile des pages Créatifs (`.pr-dhero-g`, `.pr-cm-grid` → `minmax(0,1fr)` + `min-width:0` sous 900 px) ; vérifié 0 px sur les 61 URLs du sitemap en 1440×900 et 390×844.
- **Admin Calendrier** : `src/admin/TaskCalendar.tsx` (grille mensuelle lundi→dimanche, jour local Douala via `dayStr`, navigation mois/aujourd'hui, chips de statut, retards en filet rouge, panneau du jour, bouton « + » par jour, glisser-déposer → `PATCH /api/admin/tasks/:id {dueDate}` optimiste avec retour arrière). Entrée « Calendrier » dans `src/admin/Admin.tsx` (sidebar + « Plus » mobile), qui rend `Tasks initialView="calendar"`.
- **Vue chronologique** : `TaskChrono` dans `src/admin/Tasks.tsx` ; `view: 'kanban'|'list'|'chrono'|'calendar'` ; groupes En retard / Aujourd'hui / Demain / dates / Sans échéance, tri statut + priorité, statut modifiable, fiche tâche au clic. `TaskDrawer` accepte `defaultDue` (échéance préremplie depuis le calendrier). Styles `.tk-cal*` et `.tk-chrono*` dans `src/styles/team.css` (mouvements courts, hover gated, reduced motion).
- **Tests locaux (copie de base, port 3001)** : 23 contrôles Playwright admin (calendrier, panneau du jour, chip→fiche, création préremplie, glisser-déposer, navigation mois, chronologie, groupes, statut, 4 vues, mobile sans débordement) + 14 contrôles site public (61 URLs × desktop/mobile : h1, 0 débordement, 0 erreur console, 0 ressource >=400 ; menu, Échap, rideau, appui/chips). Build et `tsc` OK.

### 11. Tableau de bord admin « action-first » et échelle typographique/espacements (v1.8 - 1er janvier 2027)
- **Référence** : dashboard « Fieldnote » montré par Jonathan (vidéo TikTok) — une page où l'on décide, pas un rapport. Adaptée à la charte (Nuit/Craie/Violet, angles 3–4 px, filets) sans copier la marque.
- **Serveur** (`server/index.ts`, route `/api/admin/overview`) : ajout de `activitySeries` (60 jours : `day`, `points`, `users` depuis `contributions`, heure de Douala) et `taskOverview` (`open`, `overdue`, `today`, `list` des tâches ouvertes à échéance ≤ aujourd'hui ; équipe pour un admin, propres tâches pour un stagiaire). Les données existantes (items, quotes, messages, media, news, slots, partners, settings, activity, drafts, presence, teamPresence) restent servies à l'identique.
- **Tableau de bord** (`src/admin/Dashboard.tsx` réécrit) : en-tête (date/heure, période 7/30 jours, « + Nouvel article »), bandeau « À compléter », carte `dash-hero` Activité de l'équipe (grand chiffre, delta vs période précédente, graphique points/barres, repères, ouverture de la présence), grille principale `Contenus` (7 types, bande de 12 points, ratio en ligne/total, pastille d'état) + `À traiter` (file de 5 décisions max : tâches en retard, contenus à valider, devis, messages, action dans la ligne), grille secondaire 2×2 (Mes tâches, Actualités en ligne, Médiathèque, Emplacements sans photo) et bande Activité récente. Styles dans `src/styles/admin.css` (importé après `team.css` dans `Admin.tsx`).
- **Échelle typographique et espacements** : skills du cerveau `better-typography`, `better-layout`, `better-interface`, `regles-interface-ui` — tokens `--fs-cap .75rem`, `--fs-note .875rem`, `--fs-body 1rem`, `--fs-lead 1.125rem`, `--fs-h2`, `--fs-h1`, `--fs-display` ; `--sp-1..9` (4→64 px), `--gutter clamp(20px,4vw,64px)`, `--section-y clamp(64px,7.5vw,104px)`. Fichier `src/styles/typography.css` (importé après `signal.css` dans `main.tsx`) : base 16 px, `.label` 12 px, `.note` 14 px, titres de page 36–52 px (mobile 32–35 px), article 30–48 px / 1.1, interligne texte 1.6, largeurs de lecture 56–66ch, toutes les tailles sous 12 px relevées. `src/styles/admin.css` : mêmes tokens côté admin (h1 28–34 px, h2 17–20 px, notes 14 px, libellés/compteurs/tags ≥ 12 px, boutons 14 px/rayon 3 px, champs 16 px sur mobile, rayons 3–4 px), barre latérale 236 px, paddings resserrés.
- **Tests locaux (copie de base, port 3001)** : scrape des 61 URLs du sitemap en 1440×900 et 390×844 (0 débordement, 0 erreur console, 0 ressource ≥ 400) ; 13 contrôles Playwright du tableau de bord (graphique 7/30 jours, points/barres, lignes Contenus, file À traiter, actions vers Rédaction/Tâches) ; 24 contrôles du calendrier/chronologie rejoués ; audit automatique des polices < 11 px : 0 sur tableau de bord, tâches, tiroir, et pages publiques testées ; `tsc` et build OK.

## Exploitation : déploiement et sauvegardes

- **Déploiement automatique** : un `git push` sur `main` est détecté par le cron `ict-auto-deploy.py` (toutes les minutes) qui appelle l’API cPanel `WebApp/redeploy` et reconstruit/redémarre le conteneur.
- **Piège rencontré** : appeler `uapi WebApp redeploy` directement en SSH peut échouer (`build_start_failed`, dossier `/run/user/1006` absent). Passer par l’API cPanel (`https://127.0.0.1:2083/execute/WebApp/redeploy` avec le token `~/.config/ict-deploy-token`, comme le fait `ict-auto-deploy.py`) ou simplement par push/cron.
- **Après modification des variables d’environnement** : `uapi WebApp configure name=ict-rtv-website env='{...}'` avec **toutes** les variables existantes (remplacement complet), puis redéploiement pour que le conteneur prenne les nouvelles valeurs.
- **Sauvegarde avant toute modification de la base** :
  ```
  sqlite3 ~/ea-podman.d/ict-rtv-website.ictutv.01/webapp/data/ict.db ".backup '$HOME/backups/ict-prod-$(date +%Y%m%d-%H%M%S).db'"
  ```
- **Base locale** : `data/ict.db` (contenu de démo, 13 articles, admin `demo@ictrtv.local` / `demo-pass-2026`).
- **Base prod** : `/app/data/ict.db` dans le conteneur (côté hôte `~/ea-podman.d/ict-rtv-website.ictutv.01/webapp/data/ict.db`), 1 seul article publié.

## À faire / prochaines étapes

1. **Passer à Monetag pour la publicité** (Google AdSense met trop de temps à valider le site) :
   - Récupérer le code/zone ID depuis le tableau de bord Monetag (format choisi : MultiTag, Vignette, Interstitial, Push…).
   - Décider : pubs uniquement sur Actualités comme AdSense ou sur tout le site ; retirer AdSense ou le garder en secours.
   - Mettre à jour la CSP (`server/index.ts`) pour les domaines Monetag et adapter `src/ads.ts` / `src/components/AdSlot.tsx` ou le `<head>`.
2. **Google Search Console / GA4** : attendre le compte utilisateur et l’ID `G-…` (`GA4_MEASUREMENT_ID`) ; activer un message de consentement (CMP) pour l’EEE/UK si pubs personnalisées.
3. **Contenus à compléter** : coordonnées officielles dans `/admin › Réglages`, politique éditoriale FR/EN, page Musique (bientôt).
4. **WhatsApp notifications** (optionnel) : créer une clé CallMeBot et ajouter `CALLMEBOT_PHONE` / `CALLMEBOT_APIKEY` dans les variables cPanel.
5. **Releases** : ajouter chaque nouvelle version en haut de `RELEASES.md`, créer la release GitHub (tag `vX.Y.Z`) et partager le message WhatsApp correspondant.
6. **Sécurité** : le mot de passe de la boîte `notification@ictuniversity.tv` a circulé dans une conversation ; envisager de le changer dans cPanel et de mettre à jour `SMTP_PASS`.
7. **Espace équipe — v1.6 (lot 4 : Discord)** : reste du plan `E:\Cerveau Copilot\Média\ICT.RTV - Espace équipe interne (projet).md` (lot 3 présence/rapports livré, voir § 7) :
   - Discord via webhooks gratuits (`server/discord.ts`, forum `#projets` / `#articles`, `#publications`, `#archives-projets` optionnel, réglages admin + bouton test) — attendre que Jonathan crée les webhooks (URLs + identifiants des tags de forum) et confirme la liste des membres et les règles de présence.

## Documents de référence

- [README.md](../README.md) / [README.en.md](../README.en.md) — présentation du site.
- [RELEASES.md](../RELEASES.md) — versions, notes de release, messages WhatsApp.
- [DEPLOYMENT.md](../DEPLOYMENT.md) — hébergement, Docker, variables d’environnement.
- [docs/REFONTE-ADMIN.md](REFONTE-ADMIN.md), [docs/DESIGN-SYSTEM.md](DESIGN-SYSTEM.md), [docs/MEDIA-SLOTS.md](MEDIA-SLOTS.md), [docs/SEO-DISCOVER.md](SEO-DISCOVER.md), [docs/TEST-REPORT.md](TEST-REPORT.md), [docs/TRADUCTION-COMPARATIF.md](TRADUCTION-COMPARATIF.md).
- Captures : `docs/refonte/actualites/shots/`, `docs/refonte/publicite/shots/`.
