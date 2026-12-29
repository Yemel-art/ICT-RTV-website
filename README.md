# ICT.RTV — site et administration

> 🇬🇧 English version: [README.en.md](README.en.md)

Front end **React 18 + TypeScript** (Vite, GSAP) ; back end **Node + Fastify 5 + SQLite**. Un seul serveur sert le site public, `/admin` et l'API. Les images sont nettoyées avec **sharp** ; les articles sont édités avec **TipTap**. Les vidéos et les audios ne sont plus hébergés sur le serveur : ils sont publiés sur **YouTube** (lecteur `youtube-nocookie.com`, chargé uniquement au clic).

## Sommaire
- [Lancer le site sur votre PC](#lancer-le-site-sur-votre-pc-démarrage-rapide)
- [Prérequis](#prérequis)
- [Mode développement (optionnel)](#mode-développement-optionnel)
- [Production, déploiement et sauvegardes](#production-déploiement-et-sauvegardes)
- [Le site public et son fonctionnement](#le-site-public-et-son-fonctionnement)
- [Publicité Google AdSense (tutoriel)](#publicité-google-adsense-tutoriel)
- [Actualités et articles (décembre 2026)](#actualités-et-articles-décembre-2026)
- [Administration (`/admin`) — guide et tutoriels](#administration-admin-en-français--guide-et-tutoriels)
- [Images et vidéos](#images-et-vidéos)
- [Structure du projet](#structure)
- [Tests](#tests)
- [Fixe vs éditable](#fixe-vs-éditable)
- [Documentation](#documentation)

## Lancer le site sur votre PC (démarrage rapide)

1. Installez **Node.js 22 LTS** depuis https://nodejs.org (version testée). Acceptez les options par défaut.
2. Décompressez le projet dans un dossier, par exemple `C:\ict-rtv`.
3. **Windows, le plus simple :** double-cliquez sur `start-local.bat`. La première fois, il installe tout, vous demande un e-mail administrateur et un mot de passe (10 caractères minimum), construit le site et le démarre.
   **Sur n'importe quel système, dans un terminal ouvert dans le dossier du projet :**
   ```
   npm install
   npm run admin:create      (saisissez votre e-mail, puis un mot de passe de 10 caractères minimum)
   npm run local
   ```
4. Ouvrez **http://localhost:3001** (site public) et **http://localhost:3001/admin** (administration).
5. Arrêtez avec `Ctrl+C`. La fois suivante, relancez `npm run local` (ou `start-local.bat`). Votre contenu reste dans les dossiers `data/` et `uploads/` (sauvegardez-les en les copiant).

Remarques : `npm run local` reconstruit le site à chaque lancement (quelques secondes). Aucun fichier `.env` n'est nécessaire en local. Si le port 3001 est occupé, créez `.env` avec `PORT=3002`. Si `npm install` échoue sur `better-sqlite3`, vous n'êtes probablement pas sur Node 22 LTS. `start-local.bat` est prévu pour Windows.

## Prérequis

Node.js 22.9 ou plus récent (utilise `--env-file-if-exists`). Python n'est nécessaire que pour les scripts de test optionnels Playwright/API dans `docs/refonte/`.

## Mode développement (optionnel)

1. `npm install`
2. (optionnel) `cp .env.example .env`
3. `npm run admin:create` (interactif ; ou `npm run admin:create -- vous@exemple.org "motdepasse"` ; relancez pour changer le mot de passe)
4. Terminal 1 : `npm run server` (API, port 3001). Terminal 2 : `npm run dev` (site, http://localhost:5173, `/api` et `/uploads` sont proxifiés).
5. Ouvrez `/admin`.

## Production, déploiement et sauvegardes

Guide complet (hébergeurs, Docker, variables d'environnement, premier admin) : voir [DEPLOYMENT.md](DEPLOYMENT.md).

`npm run build` puis `npm run start`. Réglez `COOKIE_SECURE=true` (HTTPS uniquement), `SITE_URL` sur le vrai domaine et `HOST=0.0.0.0` si nécessaire. Placez l'application derrière HTTPS. Le `Dockerfile` est basé sur `node:22-bookworm-slim`, installe `python3 make g++` (pour `better-sqlite3`) et **pas ffmpeg** (les vidéos/audios ne sont ni traités ni hébergés), copie l'application, la construit et expose le port 3001 avec des volumes sur `/app/data` et `/app/uploads`.

### Mettre à jour le site en production (tutoriel)

En production, `https://ictuniversity.tv` tourne dans une **cPanel Web App** branchée sur la branche `main` du dépôt GitHub. Un `git push` sur `main` déclenche automatiquement la reconstruction (`npm run build`) et le redémarrage de l'application (constaté en production : push puis redéploiement automatique en quelques minutes).

1. **Sauvegardez avant toute mise à jour** : copie cohérente de la base SQLite (`.backup`, même avec WAL) dans `~/backups/` et archive de `uploads/`. Exemple en SSH (remplacez `/chemin/vers` par le dossier réel de l'application, celui qui contient `data/` et `uploads/`) :
   ```
   mkdir -p ~/backups
   sqlite3 /chemin/vers/data/ict.db ".backup '$HOME/backups/ict-$(date +%Y%m%d-%H%M%S).db'"
   tar czf ~/backups/uploads-$(date +%Y%m%d-%H%M%S).tar.gz -C /chemin/vers uploads
   ```
2. **Testez en local** : `npm run build`, lancez le serveur, vérifiez les pages modifiées (console navigateur, CSP, débordement mobile).
3. **Publiez** : `git add …`, `git commit`, `git push` sur `main`.
4. **Vérifiez le déploiement** : ouvrez le site en production (pages FR et EN concernées + `/admin` + `/ads.txt`), vérifiez le numéro de commit déployé et l'absence d'erreur console.
5. **Sauvegarde post-déploiement** : refaites les deux sauvegardes ci-dessus une fois la mise à jour confirmée.

Les migrations de base de données s'exécutent automatiquement et de manière idempotente au démarrage (`schema_migrations` : `l2_media`, `l4_workflow`, etc.) ; restaurer la base et `uploads/` depuis la sauvegarde annule tout.

### Variables d'environnement

| Variable | Défaut | Rôle |
|---|---|---|
| PORT | 3001 | Port du serveur |
| HOST | 127.0.0.1 | Adresse d'écoute |
| SITE_URL | http://localhost:3001 | URLs canoniques, sitemap, aperçus de partage |
| DB_PATH | data/ict.db | Fichier SQLite (schéma créé et migré automatiquement) |
| UPLOAD_DIR | uploads | Dossier public des médias nettoyés (`/uploads/…`) |
| UPLOAD_TMP_DIR | `<UPLOAD_DIR>/../.upload-tmp` | Dossier temporaire privé des fichiers entrants (jamais servi) |
| MAX_UPLOAD_MB | 100 | Taille maximale d'un envoi (1–500) |
| MAX_IMAGE_PIXELS | 50000000 | Nombre maximal de pixels accepté par sharp |
| COOKIE_SECURE | false | `true` en production (cookie de session HTTPS uniquement) |
| TRUST_PROXY | false | Nombre de reverse proxies (`1`) ou `true` pour que les limites de débit voient la vraie IP du visiteur |
| PREVIEW_NOINDEX | false | `1` ajoute `noindex` partout (déploiements d'aperçu) |
| GA4_MEASUREMENT_ID | — | ID `G-…` optionnel ; Analytics ne se charge qu'après consentement |
| SMTP_HOST / SMTP_PORT / SMTP_SECURE | — / 587 / false | Serveur SMTP pour les notifications e-mail des devis et messages (ex. `mail.ictuniversity.tv` ; port 465 avec `SMTP_SECURE=true`) |
| SMTP_USER / SMTP_PASS | — | Boîte d'envoi (adresse complète) et mot de passe SMTP |
| NOTIFY_FROM / NOTIFY_TO | SMTP_USER / réglage `notify_email` | Expéditeur et destinataire des notifications (le destinataire peut aussi être réglé dans `/admin` › Réglages) |
| CALLMEBOT_PHONE / CALLMEBOT_APIKEY | — | Optionnel : notification WhatsApp via CallMeBot (numéro avec indicatif + clé API) |

La balise de vérification Google Search Console est dans `index.html` (`<head>`, avant `<body>`) et conservée sur chaque page servie (accueil SSR FR/EN, `/admin`, 404).

## Le site public et son fonctionnement

Le site est un **média web** bilingue (ICT University, Yaoundé) servi par un seul serveur Fastify, avec des **URL françaises et anglaises** (`/fr/...`, `/en/...` ; changer de langue conserve la même page et le même slug d'article).

### Pages

| Page | Adresse FR / EN | Ce qu'elle affiche |
|---|---|---|
| Accueil / Home | `/fr`, `/en` | Écran partagé plein cadre **Créatifs / Média** (survol ou appui pour élargir un côté, flèche pour basculer, fond YouTube optionnel chargé au clic), puis « ICT.RTV en bref » (marquee partenaires, présentation, réseaux sociaux, chiffres clés) et le pied de page avec contact et toutes les pages |
| Créatifs / Creatives | `/fr/production`, `/en/production` (+ pages détail `/<service>`) | Page studio créatif : hero, cinq services (audiovisuel, digital, design graphique & branding, web design & développement, solutions créatives), portfolio, couverture d'événements, packs et tarifs, appels à devis |
| Services médias / Media services | `/fr/services-medias`, `/en/media-services` | Offres photo/vidéo/live d'événements avec prix de départ en FCFA et liens de devis par catégorie |
| Média / Media | `/fr/media`, `/en/media` | Hero + six chapitres au défilement : Programmes, Émissions, Ce qui se passe maintenant (événements + fil actualités), Podcasts (lecteur à la une + liste), Moments (marquee photo), Équipe + chiffres |
| À propos / About | `/fr/a-propos`, `/en/about` | Présentation d'ICT.RTV, photos, valeurs et contacts |
| Actualités / News | `/fr/actualites`, `/en/news` (+ `/<slug>`) | Liste façon magazine (filtres par catégorie, À la une, En images, Dernières publications avec « Voir plus », Les plus lus, Nos émissions) et page de lecture (auteur/date/temps de lecture, boutons de partage, barre de progression, crédit photo, corps riche, mots-clés, sources, articles liés, Continuer la lecture ; page EN uniquement si la version anglaise est complète) |
| Auteurs / Authors | `/fr/auteurs/<slug>`, `/en/authors/<slug>` | Profil de l'auteur et ses articles publiés (Rédaction ICT.RTV ou membres de l'équipe) |
| Événements / Events | `/fr/evenements`, `/en/events` (+ `/<slug>`) | Événements à venir et passés (date, lieu, description, lien, bande-annonce YouTube optionnelle) |
| Podcasts | `/fr/podcasts`, `/en/podcasts` | Épisodes avec image de couverture et lecteur YouTube (chargé au clic) ou ancien MP4 hébergé |
| Équipe / Team | `/fr/equipe`, `/en/team` | Membres de l'équipe (photo, surnom affiché en grand, nom complet en petit, rôle, biographie, lien) |
| Programmes / Radio | `/fr/radio`, `/en/radio` | Programmes radio (titre, description, animateurs, horaires, photo) ; pas de lecteur audio |
| Émissions / Shows | `/fr/tv-emissions`, `/en/tv-shows` (+ `/<slug>`) | Cartes d'émissions et pages d'émission (description, photo, bande-annonce YouTube optionnelle, prochaine diffusion) |
| Contact | `/fr/contact`, `/en/contact` | Coordonnées officielles, réseaux sociaux et formulaire de contact |
| Devis / Quote | `/fr/demande-de-devis`, `/en/quote-request` | Formulaire de demande de devis (service, date, lieu, budget, moyen de contact préféré, message) |
| Politique éditoriale / Editorial policy | `/fr/politique-editoriale`, `/en/editorial-policy` | Texte de politique éditoriale, servi seulement s'il est publié et non vide |
| Musique / Music | `/fr/musique`, `/en/music` | Page réservée « bientôt disponible » (phase ultérieure) |

Le contenu visuel (photos hero, photos de page, aperçus du menu, « Moments » de l'accueil, etc.) vient d'**emplacements photo** modifiés dans l'admin ; tant qu'un emplacement est vide, une photo d'exemple, une photo empruntée ou une vignette numérotée est affichée. La charte noir/craie/violet du site (Archivo, Chivo Mono, noir pur `#000000`, violet `#7833D8`, lilas `#C29BFF`) est définie par les tokens CSS.

### Rendu et flux de données

- **Rendu côté serveur (SSR)** : Fastify rend chaque page publique en HTML avec les mêmes composants React que le navigateur (`src/entry-server.tsx`), injecte le CSS critique en ligne et un bloc JSON non exécutable (`#ict-init`) avec les données nécessaires au premier rendu (slots, réglages, contenus, chapitres…). React hydrate ensuite ; les chunks de route sont chargés paresseusement (`src/App.tsx`) et la navigation suivante interroge l'API publique quand il le faut.
- **API publique** (lecture seule, instantané publié uniquement) : `GET /api/items/:type`, `/api/items/:type/:slug`, `/api/authors/:slug`, `/api/slots`, `/api/settings`, `/api/editorial-policy`, `/api/prices`, `/api/production-content`, `/api/partners`, `/api/hero`. Seule écriture publique : `POST /api/items/news/:slug/view`, qui incrémente le compteur de lectures une fois par session navigateur (`sessionStorage`). Formulaires : `POST /api/quotes` (clé d'idempotence, 10/min) et `POST /api/contact` (10/min) enregistrent les demandes dans SQLite pour l'admin ; aucun service d'e-mail externe n'est utilisé.
- **Données d'actualités** : `#ict-init` et l'API publique transportent une liste légère (sans corps, sources ni champs SEO) sur les pages liste ; la page article ajoute l'article complet courant plus la liste légère. Les compteurs de lectures vivent dans la table `news_views` (créée automatiquement au démarrage).
- **Seul le contenu publié est public** : l'admin travaille sur une copie brouillon ; la publication écrit un instantané en ligne (`live_data / live_media_id / live_date / live_at`) qui est la seule chose lue par l'API publique, le SSR, les sitemaps et le RSS. Modifier un article en ligne ne change jamais la page publique avant publication de la révision.
- **Médias** : images servies depuis `/uploads/` avec cache immuable d'un an (nouveau nom aléatoire à chaque envoi, WebP nettoyé + vignette) ; les lecteurs YouTube utilisent `youtube-nocookie.com` et ne sont créés qu'après un clic ; d'anciennes vidéos/audios hébergés restent lisibles s'il en existe.
- **Cache** : les pages rendues côté serveur sont mises en cache en mémoire avec ETag/304 et brotli/gzip ; le cache est vidé à chaque écriture admin ; le HTML est `no-cache`, les assets hachés `/assets/` sont immuables.

### Comportement et accessibilité

- **Animations** (GSAP/ScrollTrigger, smooth scroll Lenis, curseur personnalisé, transitions de page et morphs vignette→hero, Ken Burns sur les photos, lignes de révélation) : décoratives ; `prefers-reduced-motion` désactive animations, autoplay et le fond de points lié au défilement.
- **Fond de grille de points** : se déplace avec le défilement — vague WebGL sur Accueil, Créatifs et Média ; fine couche de points lilas avec parallaxe CSS sur les autres pages. Les boutons d'action (Ouvrir Média / Ouvrir Créatifs et actions hero) sont violets avec halo et légère animation d'attention.
- Navigation accessible au clavier (lien d'évitement, contours `focus-visible`), titres sémantiques (un `h1` par page), textes alternatifs, `aria-current` sur les liens actifs, respect de `prefers-reduced-motion`, contraste AA (craie sur nuit 18.9:1, lilas sur nuit 9.4:1, craie sur violet 5.8:1).
- **SEO** : `<title>` par page, meta description, canonical, cartes Open Graph/Twitter, JSON-LD (`Organization`, `WebSite`, `NewsArticle` avec `wordCount` et `keywords`, `VideoObject` avec embed youtube-nocookie, `Event`, `TVSeries`, `BreadcrumbList`), `hreflang` FR/EN seulement quand la traduction est complète, sitemaps (`/sitemap.xml`, `/news-sitemap.xml`), flux RSS (`/fr/rss.xml`, `/en/rss.xml`), `robots.txt`, balise de vérification Google Search Console dans `index.html`. Analytics (GA4) ne se charge qu'après consentement explicite.
- **Bandeau de consentement Analytics** (`src/components/Consent.tsx`) : aucune balise Google avant acceptation.
- **Publicité (Google AdSense)** : voir la section dédiée ci-dessous.

## Publicité Google AdSense (tutoriel)

Le site utilise **Google AdSense** avec des **blocs manuels placés uniquement sur les pages Actualités / News**. Google ne place aucune annonce tout seul.

### Ce qui est en place

| Élément | Fichier / emplacement | Rôle |
|---|---|---|
| Script AdSense | `index.html` `<head>` | Script officiel `adsbygoogle.js?client=ca-pub-5960977716183080`, présent sur **toutes** les pages servies (SSR public, `/admin`, 404). Exigé par Google pour la vérification du site. Ne pas le dupliquer dans les pages. |
| CSP | `server/index.ts` (`ADS_SCRIPT`, `ADS_CONNECT`, `ADS_FRAME`, `CSP`) | Autorise les domaines Google Ads (scripts, iframes, appels de mesure) sans ouvrir la CSP au reste. Les hôtes GA4 restent conditionnés par `GA_ID` ; `youtube-nocookie.com` est conservé dans `frame-src`. |
| `ads.txt` | `public/ads.txt` → servi à `/ads.txt` | Ligne vendeur autorisé : `google.com, pub-5960977716183080, DIRECT, f08c47fec0942fa0`. |
| Identifiants des blocs | `src/ads.ts` (`ADS_CLIENT`, `AD_SLOTS`) | ID client et `data-ad-slot` des deux emplacements. Un `slot` vide désactive entièrement l'emplacement (aucun DOM, aucun `push`). |
| Composant | `src/components/AdSlot.tsx` | Rend le bloc `<ins class="adsbygoogle">` avec le libellé « Publicité » / « Advertisement » et appelle `adsbygoogle.push({})` **côté navigateur uniquement**, une fois par montage (donc une nouvelle pub à chaque article ouvert en navigation interne). |
| Styles | `src/styles/news.css` (`.ad-slot`, `.ad-label`, `.ap .ad-slot`) | Bloc centré, fond transparent, libellé discret aligné sur la charte ; pleine largeur dans l'article. |

### Les deux emplacements

| Emplacement | Clé `AD_SLOTS` | Bloc AdSense | `data-ad-slot` | Position |
|---|---|---|---|---|
| Liste Actualités | `newsList` | « actualité - liste » (Annonces display, responsive) | `8495313821` | Entre « En images » et « Dernières publications », sur `/fr/actualites` et `/en/news` |
| Article | `newsArticle` | « Actualité - article » (Annonces display, responsive) | `9106998397` | Après le corps de l'article, avant les mots-clés et les sources |

Aucun bloc n'est rendu sur l'accueil, Média, Créatifs, Podcasts, etc.

| Actualités + pub (1440) | Article + pub (1440) |
|---|---|
| ![Bloc publicitaire dans la liste des actualités, bureau](docs/refonte/publicite/shots/actualites-liste-pub-1440.png) | ![Bloc publicitaire dans un article, bureau](docs/refonte/publicite/shots/article-pub-1440.png) |

| Actualités + pub (390) | Article + pub (390) |
|---|---|
| <img src="docs/refonte/publicite/shots/actualites-liste-pub-390.png" width="390" alt="Bloc publicitaire dans la liste des actualités, mobile"> | <img src="docs/refonte/publicite/shots/article-pub-390.png" width="390" alt="Bloc publicitaire dans un article, mobile"> |

Liste anglaise : `docs/refonte/publicite/shots/en-news-pub-1440.png`. Les captures montrent l'emplacement réservé avec son libellé « PUBLICITÉ » ; le cadre blanc est l'iframe vide renvoyée par Google quand aucune annonce n'est servie (test local). Dès que le compte est approuvé et les annonces actives, elles remplissent cet espace.

### Tutoriel 1 — Créer un bloc dans AdSense et récupérer son ID

1. Dans AdSense : **Annonces → Par bloc d'annonces → Créer**.
2. Choisissez **Annonces display** (format recommandé pour nos emplacements), nommez le bloc (par exemple `Actualités – liste` ou `Actualité – article`), laissez **Réactif / Responsive**, puis **Créer**.
3. Dans l'écran suivant, récupérez le code HTML. Seul l'identifiant `data-ad-slot="…"` (un nombre d'environ 10 chiffres) nous intéresse, par exemple :
   ```html
   <ins class="adsbygoogle" data-ad-client="ca-pub-5960977716183080" data-ad-slot="8495313821" …></ins>
   ```
4. **Ne recopiez pas** le `<script async src="https://pagead2.googlesyndication.com/…">` (déjà dans `index.html`) ni le code AMP (le site n'est pas en AMP).
5. Reportez le numéro dans `src/ads.ts` (voir tutoriel 2).

### Tutoriel 2 — Changer, activer ou désactiver un bloc

Tout se passe dans `src/ads.ts` :

```ts
export const AD_SLOTS: { [k in 'newsList' | 'newsArticle']: Unit } = {
  newsList: { slot: '8495313821', format: 'auto' },     // « actualité - liste »
  newsArticle: { slot: '9106998397', format: 'auto' },  // « Actualité - article »
};
```

- **Changer de bloc** : remplacez le `slot` par le nouvel ID fourni par AdSense.
- **Désactiver un emplacement** : mettez `slot: ''`. Le composant ne rend rien (pas d'espace vide, pas d'appel à Google).
- **Tester en local** : `npm run build`, `npm run start`, ouvrez `/fr/actualites` et un article ; vérifiez dans l'onglet Réseau les requêtes vers `pagead2.googlesyndication.com` et `googleads.g.doubleclick.net` avec `slotname=…`, et l'absence d'erreur CSP dans la console.
- **Déployer** : commit + `git push` sur `main` (redéploiement automatique cPanel), puis vérifiez en production : script dans `<head>`, bloc au bon endroit, `https://ictuniversity.tv/ads.txt` en 200.

### Tutoriel 3 — Ajouter un nouvel emplacement

1. Créez d'abord le bloc correspondant dans AdSense (tutoriel 1) et notez son `data-ad-slot`.
2. Dans `src/ads.ts` : ajoutez la clé dans l'union du type `AD_SLOTS` et une entrée `{ slot: '…', format: 'auto' }`.
3. Dans le composant concerné (par exemple `src/News.tsx`), insérez `<AdSlot name="maCle" lang={lang}/>` à l'endroit voulu. Dans une page article qui change de slug sans démontage, ajoutez `key={a.slug}` pour qu'un nouvel appel `adsbygoogle.push` soit fait à chaque article.
4. Vérifiez en local (taille correcte sur 1440 et 390 px, pas de débordement), commitez et poussez.
5. Mettez à jour ce README (tableau des emplacements) et, si vous sortez des pages Actualités, la documentation de la page concernée.

### Points de vigilance

- **Ne pas activer « Annonces automatiques » (Auto ads)** dans AdSense : elles ajouteraient des pubs sur tout le site, y compris hors Actualités. L'emplacement est maîtrisé par le code (`AdSlot`).
- **Validation du compte** : tant que Google n'a pas approuvé le compte et que les blocs ne servent pas d'annonces, l'emplacement reste réservé avec le libellé « Publicité » (cadre vide). C'est normal.
- **Consentement (EEE / Royaume-Uni)** : activez un message de consentement (CMP) dans AdSense (**Confidentialité et messages**). Le bandeau actuel (`src/components/Consent.tsx`) ne couvre que Google Analytics ; le script AdSense se charge immédiatement, comme demandé par Google.
- **CSP** : si vous ajoutez un autre réseau publicitaire ou une CMP externe, ajoutez ses domaines dans la CSP (`server/index.ts`), sinon le navigateur les bloquera.

## Actualités et articles (décembre 2026)

Nouveau design dans la charte ICT.RTV (noir, Craie, aplats Violet ICT, libellés lilas, Archivo / Chivo Mono, grille de points), en conservant le shell existant, les URL et le SSR. La liste suit le filtre de catégorie actif pour son article de tête, le rail « En images » et le classement « Les plus lus » ; les articles publiés peuvent être marqués **À la une** (tête de liste) et **En images**. La page article affiche le temps de lecture (200 mots/min), les boutons de partage (WhatsApp, Facebook, X, copier le lien), une ligne de progression de lecture en haut, les mots-clés, les sources, « À lire aussi » et « Continuer la lecture ». Les captures ci-dessous utilisent le contenu de démonstration local.

| Actualités (1440) | Article (1440) |
|---|---|
| ![Liste des actualités, bureau](docs/refonte/actualites/shots/actualites-liste-1440.png) | ![Page article, bureau](docs/refonte/actualites/shots/article-1440.png) |

| Actualités (390) | Article (390) |
|---|---|
| <img src="docs/refonte/actualites/shots/actualites-liste-390.png" width="390" alt="Liste des actualités, mobile"> | <img src="docs/refonte/actualites/shots/article-390.png" width="390" alt="Page article, mobile"> |

| Liste anglaise | Page auteur | Tableau de bord admin | Mise en page dans l'éditeur |
|---|---|---|---|
| ![Liste des actualités en anglais](docs/refonte/actualites/shots/actualites-liste-en-1440.png) | ![Page auteur](docs/refonte/actualites/shots/auteur-1440.png) | ![Tableau de bord admin](docs/refonte/actualites/shots/admin-tableau-de-bord-1440.png) | ![Éditeur d'article](docs/refonte/actualites/shots/admin-article-mise-en-page-1440.png) |

Toutes les captures : `docs/refonte/actualites/shots/` (aussi `article-en-1440.png` et `admin-redaction-1440.png`). Captures AdSense : `docs/refonte/publicite/shots/`.

## Administration (`/admin`, en français) — guide et tutoriels

Six entrées dans la barre latérale : **Tableau de bord**, **Rédaction**, **Médiathèque**, **Pages du site**, **Demandes**, **Réglages**, plus **Mon compte / Voir le site / Se déconnecter** en bas. Recherche globale avec **Ctrl/Cmd+K**. Mobile : barre du haut + barre du bas (Tableau, Rédaction, Médias, Pages/Compte, Plus).

### Rôles et validation

- **Administrateur principal (`admin`)** : tout — publier, dépublier, demander des corrections, supprimer un contenu publié, réglages, pages/photos, prix, partenaires, comptes, devis et messages. Les comptes existants sont devenus `admin`.
- **Stagiaire (`intern`)** : crée et modifie **ses propres** brouillons, envoie des images et modifie les métadonnées de **ses propres** fichiers, demande la publication, corrige et resoumet après un commentaire. Pas de publication, pas de dépublication, pas de suppression de contenu publié ou d'autres auteurs, pas de **Pages du site**, **Réglages**, **Demandes** (devis/messages) ni comptes. Le serveur applique les mêmes règles sur chaque route ; les réglages privés (`notify_email`) et les brouillons des autres auteurs ne sont jamais renvoyés.
- Workflow : `draft → pending → published` ou `pending → changes` (commentaire obligatoire) `→ draft → …`. Modifier un article en ligne crée un **brouillon de révision** ; la version publique (`live_data / live_media_id / live_date`) reste inchangée jusqu'à la publication. Verrou optimiste `rev` (409 en cas de conflit). L'historique (`item_history`) et le journal d'activité (`activity_log`) enregistrent qui a fait quoi et quand ; le dernier administrateur principal est protégé.
- **Le FR est obligatoire, l'EN est optionnelle** (traduction manuelle). La page EN, le `hreflang` EN et l'URL EN du sitemap n'existent que lorsque la version anglaise est complète.

### Tutoriel — publier un article Actualités

1. Connectez-vous à `/admin`, ouvrez **Rédaction** → onglet **Articles** → créez un article.
2. Renseignez le **Titre (FR) obligatoire** et l'**Extrait (FR)**, puis rédigez le corps dans l'éditeur (titres, listes, citations, liens, images, gras/italique/souligné).
3. (Optionnel) Ajoutez la **version anglaise** avec le sélecteur de langue manuel ; la page EN n'apparaîtra que si titre et corps EN sont complets.
4. Choisissez une **couverture** depuis la médiathèque ou en l'envoyant (16:9, ≥ 1200 × 675 px pour les actualités), le texte alternatif et le crédit.
5. Ajoutez les **sources** (nom, titre, URL, date), le **titre/description SEO** (compteurs et aperçu Google), et les **mots-clés** (12 maximum, 40 caractères chacun).
6. Dans **Mise en page**, cochez **À la une** (article principal en tête de la page Actualités) et/ou **En images** (affiché dans le bandeau « En images », format portrait). Le compteur de lectures est affiché en lecture seule.
7. **Enregistrer** (brouillon) puis **Soumettre** (stagiaire) ou **Publier** (admin). Après publication, l'article et sa pub éventuelle apparaissent sur `/fr/actualites` (et `/en/news` si EN complet).

| Rédaction (liste des contenus) | Éditeur — Mise en page |
|---|---|
| ![Écran Rédaction](docs/refonte/actualites/shots/admin-redaction-1440.png) | ![Mise en page d'un article](docs/refonte/actualites/shots/admin-article-mise-en-page-1440.png) |

### Contenu (Rédaction)

- Onglets : Articles, Événements, Podcasts, Équipe, Statistiques, Programmes, Émissions. Recherche plein texte, filtres (statut, catégorie, auteur, plage de dates pour les articles), tri (date, dernière modification, titre), pagination — appliqués côté serveur.
- La liste des articles affiche les badges **À la une** / **En images** et le compteur de lectures de chaque élément. La carte **Actualités en ligne** du tableau de bord résume les articles en ligne, la une, le nombre « En images », le total des lectures et les quatre articles les plus lus.
- Les autres types gardent leurs formulaires avec les actions de workflow (Modifier, Soumettre / Demander la publication, Publier, Demander des corrections, Dépublier, Supprimer, Historique).

### Éditeur d'article (TipTap, plein écran)

- Barre d'outils fixe : annuler/rétablir ; Normal, Titre 2, Titre 3, Citation ; gras, italique, souligné, effacer la mise en forme ; listes à puces/numérotées ; lien (ajouter/modifier/retirer, validé) ; image ; séparateur ; aligner à gauche/centrer ; correcteur orthographique natif. **Pas de tableaux, pas de barré, pas de justifié.**
- Titre, extrait, sélecteur de langue FR/EN (manuel), couverture (médiathèque ou envoi, 16:9 ≥ 1200 × 675 pour les actualités), sources, SEO titre/description avec compteurs et aperçu de recherche, liste des champs manquants, historique, aperçu ordinateur/mobile avec le même composant `ArticleBody` que le site public.
- Les articles d'actualité ont aussi **Mise en page** (cases À la une / En images), un champ mots-clés séparés par des virgules (jusqu'à 12 tags × 40 caractères) et le compteur de lectures en lecture seule. Ces métadonnées sont enregistrées dans un brouillon de révision lors de la modification d'un article publié, comme toute autre modification.
- Enregistrement automatique (copie de travail uniquement), détection de conflit (`rev`), avertissement en cas de sortie, liste des champs manquants avant soumission/publication, collage Word/web nettoyé, nettoyage HTML côté serveur à l'enregistrement, à la publication et au SSR. Les anciens articles en texte brut restent `text` et s'affichent exactement comme avant ; les modifier conserve leur texte tant que le corps n'est pas changé.

### Médiathèque

- Dossiers (pages, types de contenu, partenaires, événements ; l'admin peut créer/renommer/supprimer), tags filtrables, vues grille/liste, recherche (titre, alt FR/EN, crédit, tags, nom de fichier), filtre par type, tri, pagination.
- Import multi-fichiers avec résultat par fichier (ajouté / doublon réutilisé / refusé avec raison). Les doublons sont détectés par `sha256_original` / `sha256_stored` et réutilisent le fichier existant — pas de second envoi.
- Fiche fichier : aperçu, badge nettoyé/historique, titre, alt FR/EN, crédit, dossier, tags, métadonnées, **Utilisé dans** (slots, contenus y compris le corps d'article `data-media-id`, réglages, partenaires) et **Supprimer** (admin uniquement, bloqué avec la liste des usages si utilisé ; les vidéos/audios existants ne sont jamais supprimés).
- **Utiliser dans…** affecte un fichier existant à un emplacement du site. Le même sélecteur de médias est utilisé dans **Pages du site** (choisir/remplacer une photo sans quitter la page) et dans l'éditeur d'article (couverture et images du corps).

### Pages du site

- 15 pages publiques + **Menu du site**, avec l'état réel de leurs textes et photos (58 emplacements photo comptés une fois ; les slots cachés `home.hero.*` sont exclus). Détail par page : URL FR/EN et liens d'aperçu, groupes de textes ouvrant les formulaires existants (Réglages, Politique, Créatifs, Prix, Partenaires, contenus), photos, contenus liés.

### Demandes et Réglages

- **Demandes** (admin) : devis (statut, détails, suppression) et messages de contact (marquer traité / rouvrir, supprimer).
- **Notifications des demandes** : chaque nouveau devis ou message est enregistré dans **Demandes** et peut être notifié automatiquement par e-mail (SMTP, `nodemailer`) et/ou WhatsApp (CallMeBot) dès que les variables d'environnement correspondantes sont renseignées (voir [Variables d'environnement](#variables-denvironnement) et `.env.example`). Le destinataire e-mail est le réglage **Réglages → E-mail de notification des devis et messages** (ou `NOTIFY_TO`). Un bouton **Envoyer un e-mail de test** dans Réglages vérifie la configuration. Sans configuration, les demandes restent consultables uniquement dans `/admin` › Demandes.
- **Réglages** (admin) : coordonnées et réseaux sociaux, politique éditoriale (FR/EN, case publier), textes Créatifs, prix, partenaires ; les comptes sont dans **Mon compte** (ajouter un compte avec rôle admin/stagiaire, nom affiché, changer le rôle, retirer, clés de récupération, sessions).

## Images et vidéos

- **Images** : chaque envoi passe par le pipeline serveur (`server/media.ts`) : sharp convertit en **WebP**, applique l'orientation EXIF, passe en sRGB, supprime **toutes les métadonnées (EXIF, GPS, appareil, dates, XMP, IPTC, ICC)** et crée une vignette côté serveur (≤ 800 px). La transparence est conservée. Les originaux restent dans le dossier temporaire privé et ne sont jamais servis. Le crédit est stocké uniquement en base (`media_assets.credit`).
- **Vidéos et audios non hébergés** : les envois sont refusés avec « Publiez sur YouTube et collez le lien. ». Collez un lien YouTube dans Podcasts, Émissions, Événements ou les cartes de l'accueil ; les liens sont validés côté client et serveur. Le lecteur utilise `youtube-nocookie.com` et n'est chargé qu'au clic. Les anciens fichiers vidéo/audio (s'il en existe) sont conservés et restent lisibles.
- **Classer les fichiers existants** : `npm run media:classify` (rapport à blanc) / `npm run media:classify -- --apply` (définit uniquement `folder_id` ; ne change jamais les chemins ni les liens).

## Structure

`src/` pages et composants · `src/ads.ts` identifiants AdSense · `src/components/AdSlot.tsx` bloc publicitaire · `src/lib/sanitize.ts` nettoyeur HTML partagé · `src/i18n/` routes et textes fixes (EN/FR) · `src/admin/` shell admin (`Admin`, `Dashboard`, `Redaction`, `Editor`, `Media`, `Pages`, `Requests`, `SearchPalette`, écrans de réglages) · `server/` API (`index.ts`), base/migrations (`db.ts`, `schema.sql`), pipeline média (`media.ts`), auth/rôles (`auth.ts`, `authz.ts`), validation du workflow (`workflow.ts`), SEO (`seo.ts`), helpers éditoriaux (`editorial.ts`), script de classement média (`classify-media.ts`) · `public/brand/` logos fournis · `public/ads.txt` vendeur AdSense · `docs/refonte/` rapports de lots, captures et tests automatisés · `docs/` design system, emplacements médias, SEO, rapport de tests.

## Tests

- `npm run build` lance TypeScript (`tsc`) et construit les bundles client + SSR. `npx tsc` vérifie uniquement les types du front.
- Les suites automatisées de la refonte admin vivent dans `docs/refonte/lot*/tests/` : tests API (`test_lot1.mjs`, `test_lot2.mjs`, `test_lot3a.mjs`, `test_lot4.mjs`, `test_lot5.mjs`) et tests navigateur (`test_lot1_ui.py` … `test_lot5_ui.py`, `test_youtube.py`, `test_public_fixes.py`). Chaque dossier conserve son fichier de résultats ; voir aussi `docs/TEST-REPORT.md`.
- `npm run smoke` (ancien script shell) nécessite bash et Python.

## Fixe vs éditable

Éditable dans `/admin` : contenus, coordonnées, politique éditoriale, textes Créatifs, prix, partenaires, images, dossiers/tags, comptes. Fixé dans le code : logo, titres/accroches de pages, mises en page, animations, textes d'interface, politique YouTube uniquement pour vidéos/audios, identifiants AdSense et emplacements publicitaires (`src/ads.ts`, `src/News.tsx`).

## Documentation

- [DEPLOYMENT.md](DEPLOYMENT.md) — hébergement, Docker, variables d'environnement, premier admin.
- [docs/REFONTE-ADMIN.md](docs/REFONTE-ADMIN.md) — audit, plan et spécification de la refonte admin.
- [docs/refonte/lot1/LOT-1.md](docs/refonte/lot1/LOT-1.md), [lot2](docs/refonte/lot2/LOT-2.md), [lot3a](docs/refonte/lot3a/LOT-3A.md), [lot4](docs/refonte/lot4/LOT-4.md), [lot5](docs/refonte/lot5/LOT-5.md), [changement YouTube](docs/refonte/youtube/CHANGEMENT-YOUTUBE.md).
- Captures refonte Actualités : [docs/refonte/actualites/shots/](docs/refonte/actualites/shots/).
- Captures publicité AdSense : [docs/refonte/publicite/shots/](docs/refonte/publicite/shots/).
- [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md), [docs/MEDIA-SLOTS.md](docs/MEDIA-SLOTS.md), [docs/SEO-DISCOVER.md](docs/SEO-DISCOVER.md), [docs/TEST-REPORT.md](docs/TEST-REPORT.md), [docs/TRADUCTION-COMPARATIF.md](docs/TRADUCTION-COMPARATIF.md).
