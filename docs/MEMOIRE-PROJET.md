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
- **Non inclus dans cette version** : présence façon GitHub, activités déclarées, rapports, webhooks Discord pour projets/articles (lots 3–4, prévus en v1.6).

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
7. **Espace équipe — v1.6 (présence + Discord)** : lots 3–4 du plan `E:\Cerveau Copilot\Média\ICT.RTV - Espace équipe interne (projet).md` :
   - présence façon GitHub (table `contributions`, `addContribution()` sur les routes contenus/médias/tâches, rattrapage historique, heatmap, export CSV) ;
   - activités déclarées et rapports (présence active / régularité / productivité séparées) ;
   - Discord via webhooks gratuits (`server/discord.ts`, forum `#projets` / `#articles`, `#publications`, réglages admin + bouton test) — attendre que Jonathan crée les webhooks.

## Documents de référence

- [README.md](../README.md) / [README.en.md](../README.en.md) — présentation du site.
- [RELEASES.md](../RELEASES.md) — versions, notes de release, messages WhatsApp.
- [DEPLOYMENT.md](../DEPLOYMENT.md) — hébergement, Docker, variables d’environnement.
- [docs/REFONTE-ADMIN.md](REFONTE-ADMIN.md), [docs/DESIGN-SYSTEM.md](DESIGN-SYSTEM.md), [docs/MEDIA-SLOTS.md](MEDIA-SLOTS.md), [docs/SEO-DISCOVER.md](SEO-DISCOVER.md), [docs/TEST-REPORT.md](TEST-REPORT.md), [docs/TRADUCTION-COMPARATIF.md](TRADUCTION-COMPARATIF.md).
- Captures : `docs/refonte/actualites/shots/`, `docs/refonte/publicite/shots/`.
