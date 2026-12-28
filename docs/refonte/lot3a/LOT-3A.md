# Lot 3a — Nettoyage des images envoyées (et fin de l'hébergement des vidéos/audios)

Branche `refonte-admin`. **Aucune fusion ni déploiement sur `main`** (rapport à valider).

> **Changement du 28 décembre 2026** : le serveur n'héberge plus de vidéos ni d'audios. Les nouveaux envois vidéo et audio sont refusés avec le message **« Publiez sur YouTube et collez le lien. »** ; partout où une vidéo pouvait être envoyée, un champ **Lien YouTube** est proposé (validation côté navigateur et côté serveur). Les lecteurs YouTube utilisent **youtube-nocookie.com** et ne sont chargés **qu'au clic**. `ffmpeg` et le code vidéo/audio ont été retirés du serveur et du Dockerfile. Le nettoyage des **images** avec sharp est conservé. Aucune vidéo existante n'est supprimée : elles restent servies et lisibles (voir `docs/refonte/youtube/CHANGEMENT-YOUTUBE.md`).

## Ce qui change pour les images

Chaque image envoyée depuis l'administration passe par un **point d'entrée unique** : `POST /api/admin/media` → `server/media.ts` (`processUpload()`). Les fichiers existants ne sont pas touchés par ce lot (leur nettoyage est le lot 3b, après sauvegarde et rapport dry-run).

1. Le fichier multipart est écrit dans un **dossier temporaire privé hors de `uploads/`** (`UPLOAD_TMP_DIR`, par défaut `‹UPLOAD_DIR›/../.upload-tmp`). L'original n'est jamais servi.
2. Le type est détecté par **signature binaire** (jamais par l'extension ni par le type MIME déclaré). Une signature vidéo/audio (MP4/MOV/M4A, WebM/MKV, AVI, WAV, OGG, FLAC, MP3, AAC) est **refusée** : `415`, `error: 'youtube'`, message exact `Publiez sur YouTube et collez le lien.` Un fichier non reconnu renvoie `415 type` (« Format non reconnu ou non accepté. Envoyez une image JPEG, PNG ou WebP. »).
3. L'image est **nettoyée avec sharp** : WebP systématique (qualité 82, alpha 90), **orientation EXIF appliquée avant suppression**, **conversion sRGB** (profils large gamme / CMJN), **métadonnées supprimées** (EXIF, GPS, appareil, logiciel, auteur, dates internes, XMP, IPTC, ICC, miniature EXIF, orientation), **transparence conservée**, **miniature serveur** WebP ≤ 800 px. Limites : 12 000 px par côté, 50 mégapixels.
4. Seul le **résultat nettoyé** est déplacé dans `uploads/` (nouveau nom aléatoire) et enregistré dans `media_assets` : `kind='image'`, `mime='image/webp'`, `bytes`, `width`, `height`, `sha256_stored`, `clean_version=1`, `cleaned_at` ; `duration_ms` reste vide pour les images. Le **crédit saisi par l'admin reste en base** (`media_assets.credit`), jamais dans le fichier.
5. Le dossier temporaire est vidé dans tous les cas (`finally`). En cas d'échec : aucun fichier dans `uploads/`, aucune ligne créée.

`src/admin/thumb.ts` n'envoie plus que le crédit et le fichier ; le champ client `thumb` (ancien) est ignoré. Le recadrage avant envoi (Cropper) est inchangé.

## Vidéos et audios : plus d'hébergement

- `server/media.ts` ne contient plus aucun code ffmpeg/ffprobe ni de traitement audio/vidéo ; il ne reste que la réception temporaire, la détection par signature, le nettoyage sharp et l'écriture dans `uploads/`.
- `Dockerfile` : `ffmpeg` et la vérification `ffmpeg -version` ont été retirés ; il reste `python3 make g++` pour better-sqlite3. `sharp` reste une dépendance npm (binaires Linux présents dans `package-lock.json`).
- Les **anciennes vidéos/audios** restent servies telles quelles depuis `/uploads/` (cache immutable), les lignes `media_assets` de kind `video`/`audio` sont conservées, et les pages publiques savent encore lire un ancien MP4 au clic (bouton de lecture, balise `<video controls>` créée seulement après le clic). L'emplacement `home.hero.video` devient une archive en lecture seule (aperçu lisible, aucun envoi possible).
- Les vidéos passent par **YouTube** :
  - champs **« Lien YouTube »** : Podcasts, Émissions, Événements (nouveau champ) et accueil `split.media` / `split.production` (existant) ;
  - validation du lien côté navigateur (message sous le champ, enregistrement bloqué) et côté serveur (`400 {error:'youtube', message}`) : formats acceptés `youtube.com/watch?v=…`, `youtu.be/…`, `youtube.com/shorts/…`, `youtube.com/live/…`, `youtube.com/embed/…`, `m.youtube.com`, `youtube-nocookie.com/embed/…` ou identifiant de 11 caractères ; lien vide = retiré ;
  - **lecteur youtube-nocookie.com uniquement**, chargé **seulement au clic** : aucun `<iframe>` dans le HTML initial, aucune requête vers le lecteur avant le clic (vérifié au navigateur) ; le CSP `frame-src` est limité à `https://www.youtube-nocookie.com` ;
  - accueil : la photo reste affichée, un bouton « Lire la vidéo » crée le lecteur dans le côté large ; « Fermer la vidéo » le retire et revient à la photo ;
  - podcasts / bande-annonce d'émission / événement : affiche (image ou vignette YouTube) + bouton de lecture ; le clic crée le lecteur.
- SEO : le JSON-LD `VideoObject` garde `embedUrl` sur `youtube-nocookie.com` pour les podcasts, émissions et événements avec lien YouTube (et l'ancien `contentUrl` pour un éventuel MP4 existant).

### Erreurs d'envoi (l'admin affiche le `message` renvoyé, en français)

| Statut | `error` | Cas |
|---|---|---|
| 400 | `nofile` / `invalid` | aucun fichier, plusieurs fichiers |
| 413 | `size` | au-delà de `MAX_UPLOAD_MB` (message avec la limite) |
| 415 | `youtube` | vidéo ou audio (signature binaire) : « Publiez sur YouTube et collez le lien. » |
| 415 | `type` | fichier non reconnu |
| 422 | `corrupt` / `too_large` / `processing` | image illisible, trop grande, miniature impossible |
| 500 | `upload_failed` | erreur interne |

## Base de données (migration automatique idempotente)

`media_assets` gagne : `bytes`, `width`, `height`, `duration_ms`, `mime`, `sha256_stored`, `clean_version` (défaut 0), `cleaned_at` ; la contrainte `CHECK(kind)` accepte `'image'`, `'video'`, `'audio'` (reconstruction de table SQLite dans une transaction, clés étrangères vérifiées, lignes conservées). Les médias existants sont marqués **`clean_version = 0`**. `schema.sql` et `server/db.ts` sont alignés.

## Inventaire des vidéos et audios existants (au 28/12/2026)

Aucun fichier vidéo ou audio n'est hébergé aujourd'hui :

- **Production** (`/home/ictutv/ea-podman.d/ict-rtv-website.ictutv.01/webapp`) : 5 fichiers dans `uploads/`, tous `.webp` ; `media_assets` = 3 images (identifiants 1, 2, 3) ; aucun `video_url` dans les contenus ; aucun `hero.*.youtube`.
- **Base locale** (`E:\site de la radio\data\ict.db`) : 7 médias, tous `image` ; aucun `video_url` ; aucune vidéo d'ouverture.

La liste est donc **vide** : aucune vidéo à supprimer, aucun contenu à migrer. Le code conserve le rendu des anciens MP4/audios au cas où une base restaurée en contiendrait.

## Fichiers modifiés

| Fichier | Rôle |
|---|---|
| `server/media.ts` | pipeline image unique (sharp), refus vidéo/audio avec le message YouTube ; code ffmpeg supprimé |
| `server/index.ts` | route d'envoi branchée sur `processUpload()` ; validation des liens YouTube (podcasts, émissions, événements) ; CSP `frame-src` limité à youtube-nocookie ; libellé de l'emplacement archive |
| `server/seo.ts` | `VideoObject` pour les événements avec lien YouTube |
| `Dockerfile` | `ffmpeg` et vérification retirés |
| `package.json`, `package-lock.json` | `sharp` |
| `src/admin/thumb.ts` | n'envoie plus de miniature client |
| `src/admin/Items.tsx` | champ « Lien YouTube » (Podcasts, Émissions, Événements) avec contrôle du lien ; envoi d'image uniquement ; message d'erreur serveur ; note pour une ancienne vidéo |
| `src/admin/Slots.tsx` | champ « Lien YouTube » de l'accueil (texte mis à jour) ; emplacement vidéo archive en lecture seule ; envoi d'image uniquement |
| `src/admin/Partners.tsx` | affichage du message d'erreur serveur |
| `src/yt.ts` | `ytId()` (validation) et `ytPlayerSrc()` (lecteur youtube-nocookie) |
| `src/Video.tsx` | lecteur chargé uniquement au clic (YouTube youtube-nocookie ou ancienne vidéo `<video controls>`) ; plus d'autoplay au défilement |
| `src/Split.tsx`, `src/Home.tsx`, `src/styles/tokens.css` | vidéo YouTube de l'accueil chargée au clic (« Lire la vidéo » / « Fermer la vidéo ») |
| `src/Content.tsx`, `src/Chapters.tsx` | lecteur au clic ; bande-annonce YouTube des événements ; ancien MP4 toujours lisible |
| `docs/refonte/lot3a/`, `docs/refonte/youtube/` | rapports, captures, scripts et résultats de tests |

## Tests

### API et pipeline (`docs/refonte/lot3a/tests/test_lot3a.mjs`, résultat `tests/resultat-tests.txt`)

**118 vérifications réussies, 0 échec**, sur un serveur local temporaire (base, `uploads/` et dossier temporaire dédiés) :

- **Auth** : 401 sans session, 403 sans `X-Requested-With`.
- **Image EXIF GPS + orientation 6** : avant, EXIF/appareil/logiciel/auteur/GPS et orientation 6 présents ; après, WebP 675×1200 (orientation appliquée, pixels haut rouge / bas bleu vérifiés), aucun EXIF/ICC/XMP/IPTC/orientation, aucune trace texte des métadonnées, miniature WebP ≤ 800 px sans EXIF, ligne `media_assets` complète, servie en `image/webp`, temporaires vides, aucun `.jpg` dans `uploads/`.
- **Profil P3** → WebP sRGB sans ICC, rouge correct au pixel, miniature générée.
- **PNG transparent** → WebP avec alpha conservé (128 à gauche, 255 à droite) ; miniature = fichier principal (≤ 800 px).
- **PNG 1600×900** → miniature distincte 800×450 WebP ; crédit vide accepté.
- **Vidéos et audios refusés** : MP4 H.264/AAC, WebM VP9, MP4 tourné, MP3, WAV, M4A AAC, MP4 corrompu (signature ftyp) → `415`, `error:'youtube'`, message exact `Publiez sur YouTube et collez le lien.` ; MP3 renommé en `.jpg` et envoyé en `image/jpeg` → refusé par signature ; MP3 sans ID3 (en-tête de trame) et AAC ADTS → refusés ; aucune ligne ni fichier créés, temporaires vides, aucun nouveau fichier vidéo/audio dans `uploads/`.
- **Autres refus** : JPEG corrompu → 422 ; fichier texte → 415 `type` distinct du message YouTube ; fichier > limite → 413 avec la limite ; aucun fichier → 400.
- **Ancien champ `thumb` client** ignoré, miniature serveur valide.
- **Anciennes vidéos/audios** : lignes `video` et `audio` conservées ; ancienne vidéo toujours servie par `/uploads/legacy-video.mp4` (200, `video/mp4`, octets identiques) ; podcast existant avec ancienne vidéo toujours renvoyé par l'API publique ; emplacement archive `home.hero.video` relu intact.
- **Liens YouTube (serveur)** : pour Podcasts, Émissions et Événements, 6 formats valides acceptés (watch, youtu.be, shorts, mobile, nocookie, identifiant) et 6 liens invalides refusés (Vimeo, example.com, identifiant trop court, texte, script, domaine trompeur `youtube.com.evil.example`) avec `error:'youtube'` ; espaces retirés ; modification avec lien invalide refusée ; lien retirable ; endpoints `/api/admin/hero` : liens invalides refusés, lien valide enregistré et renvoyé, lien retirable.
- **Pages publiques SSR** : `/fr/podcasts`, événement avec vidéo, émission avec bande-annonce et `/fr` → aucun `<iframe>`, aucune source `/embed` de lecteur dans le HTML initial, aucun `<video>` avant le clic ; bouton de lecture présent ; ancienne vidéo référencée sans être chargée ; CSP `frame-src https://www.youtube-nocookie.com` uniquement.
- **Intégrité** : `integrity_check` ok, `foreign_key_check` vide, images créées `clean_version=1`.
- **Migration sur copie de la base locale** (ancien schéma) : colonnes ajoutées, lignes historiques conservées `clean_version=0`, `media_slots` et `items` existants inchangés, schéma avec `audio`, intégrité et clés étrangères ok.

### Navigateur (`docs/refonte/youtube/tests/test_youtube.py`, résultat `tests/resultat-tests-youtube.txt`)

**48 vérifications réussies, 0 échec** (Chromium desktop 1440/1280 et mobile 390) :

- **Podcasts** : aucun iframe, aucune balise `<video>`, **aucune requête vers le lecteur YouTube avant le clic** ; clic sur la vignette YouTube → iframe `https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?...autoplay=1...` ; clic sur l'ancienne vidéo → `<video controls src="/uploads/legacy-video.mp4">` toujours lisible ; mobile 390 sans débordement.
- **Événement** et **Émission** : section bande-annonce, aucun lecteur avant clic, clic → iframe youtube-nocookie.
- **Accueil** : aucun iframe avant clic ; bouton « Lire la vidéo » visible sur le côté large ; clic → iframe youtube-nocookie dans le côté Média **sans ouvrir la page Média** ; « Fermer la vidéo » retire le lecteur et revient à la photo.
- **Admin** : champ « Lien YouTube (facultatif) » présent sur Podcasts, Événements, Émissions ; envoi de fichier limité aux images (`accept` sans vidéo) ; note expliquant le refus des vidéos ; lien invalide → erreur sous le champ + enregistrement bloqué, aucun contenu créé ; lien valide → contenu enregistré ; carte accueil (split) : champ YouTube, texte « chargé au clic », lien invalide refusé ; archive vidéo en lecture seule avec l'ancienne vidéo visible ; formulaire Podcasts mobile 390 sans débordement ; 0 erreur JavaScript.
- **Captures** : `docs/refonte/youtube/` (`podcasts-avant-clic-1280.png`, `podcasts-apres-clic-1280.png`, `podcasts-ancienne-video-1280.png`, `podcasts-mobile-390.png`, `accueil-avant-clic-1440.png`, `accueil-apres-clic-1440.png`, `admin-podcast-lien-invalide-1440.png`, `admin-podcast-mobile-390.png`, `admin-photos-accueil-youtube-1440.png`, `admin-photos-archive-video-1440.png`).
- **Captures du parcours d'envoi image** : `docs/refonte/lot3a/` (`envoi-recadrage-1440.png`, `envoi-apercu-1440.png`, `envoi-apercu-390.png`, `envoi-erreur-1440.png`).

Build : `npm run build` (tsc + Vite client + SSR) réussi.

## Procédure de retour arrière

1. **Code** : `git revert <commit>` sur `refonte-admin`, puis `npm run build`. Le paquet `sharp` peut rester installé.
2. **Base** : la migration est compatible avec l'ancien code (colonnes ajoutées, `kind` élargi). Pour un retour strict à l'état antérieur : restaurer la sauvegarde SQLite prise avant migration (`/home/ictutv/backups/…` en production, copie locale avant intervention).
3. **Fichiers** : aucune vidéo/audio supprimé ; les images nettoyées portent un nom aléatoire référencé dans `media_assets`. Pour revenir aux fichiers d'origine, restaurer la sauvegarde de `uploads/`.
4. **Docker** : le `Dockerfile` actuel n'installe plus ffmpeg ; revenir à une version antérieure n'est nécessaire que pour réactiver l'ancien traitement vidéo/audio.

## Hors périmètre (rappel)

- **Lot 3b** : nettoyage des images déjà en ligne (dry-run puis application après sauvegarde et validation).
- **Lot 4** (rôles, validation, historique, `live_*`) : lot suivant sur la même branche.
- Lots 1, 2, 5 : à suivre. Lot 6 (traduction) : abandonné.
