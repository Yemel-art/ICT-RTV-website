# Lot 3a — Nettoyage des métadonnées des nouveaux envois

Branche `refonte-admin`. **Aucune fusion ni déploiement sur `main`** (rapport à valider).

## Ce qui change

Chaque fichier envoyé depuis l'administration passe désormais par un **point d'entrée unique** : `POST /api/admin/media` → `server/media.ts` (`processUpload()`). Les fichiers existants ne sont pas touchés par ce lot (leur nettoyage est le lot 3b, qui fera l'objet d'un rapport dry-run séparé après sauvegarde).

### Parcours d'un envoi

1. Le fichier multipart est écrit dans un **dossier temporaire privé hors de `uploads/`** (`UPLOAD_TMP_DIR`, par défaut `‹UPLOAD_DIR›/../.upload-tmp`). L'original n'est jamais servi.
2. Le type est détecté par **signature binaire** (jamais par l'extension ni par le type MIME déclaré par le navigateur).
3. Le fichier est **nettoyé** (voir ci-dessous) dans le dossier temporaire.
4. Seul le **résultat nettoyé** est déplacé dans `uploads/` (renommage atomique, nouveau nom aléatoire) puis enregistré dans `media_assets` avec l'empreinte SHA-256, le format, les dimensions, la durée, `clean_version = 1` et `cleaned_at`. Le **crédit saisi par l'admin reste en base** (`media_assets.credit`), jamais dans le fichier.
5. Le dossier temporaire est vidé dans tous les cas (`finally`). En cas d'échec, aucun fichier n'est conservé dans `uploads/` et aucune ligne n'est créée.

### Images (sharp, dans l'image Docker)

- **WebP** systématique (`qualité 82`, `alpha 90`) : `.jpg`/`.png`/`.webp` → `.webp`.
- **Orientation EXIF appliquée avant suppression** (`.rotate()`), puis **conversion en sRGB** (`.toColourspace('srgb')`, profils large gamme / CMJN correctement ramenés en sRGB).
- **Métadonnées supprimées** : EXIF (appareil, logiciel, auteur, dates internes, **GPS**), XMP, IPTC, ICC, miniature EXIF, orientation.
- **Transparence conservée** (canal alpha des PNG/WebP).
- **Miniature générée côté serveur** : WebP max 800 px (`<nom>-t.webp`) ; si l'image fait déjà ≤ 800 px, `thumb_path = path`. Le champ client `thumb` (ancien) est ignoré.
- Limites : 12 000 px max par côté, 50 mégapixels (`MAX_IMAGE_PIXELS`).
- `src/admin/thumb.ts` n'envoie plus que le crédit et le fichier ; le recadrage avant envoi (Cropper) est inchangé.

### Vidéos (ffmpeg/ffprobe)

- `ffprobe` analyse le fichier (type, flux, durée, rotation).
- **Copie sans réencodage** (`-c copy`) si le fichier est déjà compatible : conteneur MP4/MOV, vidéo H.264 `yuv420p`, audio AAC ou absent, rotation 0, ≤ 3840×2160. Les métadonnées, chapitres, sous-titres et données sont supprimés (`-map_metadata -1 -map_chapters -1 -sn -dn`), `+faststart`, bitstream filtré (`+bitexact`).
- Sinon **réencodage** en MP4 H.264 (`libx264`, CRF 23) + AAC 160 kbit/s, dimensions réduites à 1920 px max sur le grand côté (dimensions paires), rotation appliquée avant encodage (le fichier nettoyé n'a plus de rotation résiduelle).
- **Miniature** extraite du fichier nettoyé puis convertie en WebP ≤ 800 px sans métadonnées.
- Limites : 7680 px max à l'entrée, durée max 3600 s (`MAX_MEDIA_DURATION_S`), délai ffmpeg 10 min (`FFMPEG_TIMEOUT_MS`).

### Audios (ffmpeg/ffprobe)

- **MP3** → copie sans réencodage, sans aucune étiquette (pas d'ID3v2, pas d'ID3v1, pas d'en-tête Xing/LAME).
- **M4A/AAC** → copie sans réencodage en `.m4a` (`+faststart`), métadonnées supprimées.
- **Autres formats** (WAV, OGG, FLAC, Opus…) → transcodage MP3 192 kbit/s (`libmp3lame`), sans étiquette.
- Pas de miniature pour l'audio.

### Erreurs (l'admin affiche le `message` renvoyé, en français)

| Statut | `error` | Cas |
|---|---|---|
| 400 | `nofile` / `invalid` | aucun fichier, plusieurs fichiers |
| 413 | `size` | au-delà de `MAX_UPLOAD_MB` (message avec la limite) |
| 415 | `type` | signature non reconnue |
| 422 | `corrupt` / `too_large` / `too_long` / `processing` / `timeout` | fichier illisible ou refusé |
| 503 | `ffmpeg_unavailable` | ffmpeg/ffprobe absents sur le serveur (garde-fou) |
| 500 | `upload_failed` | erreur interne |

Les écrans `Items.tsx`, `Slots.tsx` et `Partners.tsx` affichent ce message (au lieu d'un texte générique).

### Base de données (migration automatique idempotente)

`media_assets` gagne : `bytes`, `width`, `height`, `duration_ms`, `mime`, `sha256_stored`, `clean_version` (défaut 0), `cleaned_at` ; la contrainte `CHECK(kind)` accepte désormais `'audio'` (reconstruction de table SQLite dans une transaction, clés étrangères vérifiées, lignes conservées). Les médias existants sont marqués **`clean_version = 0`** (« pas encore nettoyés »). `schema.sql` et `server/db.ts` sont alignés.

### Docker

- `Dockerfile` : paquet `ffmpeg` (Debian bookworm `main`, `7:5.1.9-0+deb12u1`) ajouté à l'étape `apt-get` ; **vérification au build** (`ffmpeg -version && ffprobe -version`) pour faire échouer l'image tôt si les binaires manquent.
- `sharp@^0.35.6` ajouté aux dépendances ; le `package-lock.json` contient les binaires Linux (`@img/sharp-linux-x64`) pour `npm ci` dans l'image.
- **Limite de vérification** : le poste n'a ni Docker ni WSL, et l'hôte de production n'expose pas de Docker accessible ; le conteneur réel n'a donc pas été construit ici. La disponibilité du paquet sur Debian bookworm a été vérifiée sur `tracker.debian.org/pkg/ffmpeg`. La construction réelle de l'image se fera au déploiement (après votre accord) ; si `ffmpeg` manquait malgré tout, le garde-fou runtime renvoie un refus 503 clair au lieu d'accepter un fichier non nettoyé.

## Fichiers modifiés

| Fichier | Rôle |
|---|---|
| `server/media.ts` (nouveau) | pipeline unique : réception temporaire, détection, images sharp, vidéos/audios ffmpeg, écriture dans `uploads/`, ligne `media_assets` |
| `server/index.ts` | `POST /api/admin/media` branché sur `processUpload()` ; `UP`/`MAX_UPLOAD_MB` importés de `media.ts` ; ancien `sniff()` et écriture directe supprimés |
| `server/db.ts` | migration `media_assets` (colonnes + `kind='audio'`) |
| `server/schema.sql` | schéma `media_assets` à jour |
| `Dockerfile` | `ffmpeg` + vérification au build |
| `package.json`, `package-lock.json` | `sharp` |
| `src/admin/thumb.ts` | n'envoie plus de miniature client |
| `src/admin/Items.tsx`, `Slots.tsx`, `Partners.tsx` | affichage du message d'erreur serveur |
| `docs/refonte/lot3a/` | ce rapport, captures, scripts de test et résultat |
| `docs/REFONTE-ADMIN.md`, `docs/TRADUCTION-COMPARATIF.md` | commit séparé : abandon du lot 6 (traduction manuelle) |

## Tests

Script : `docs/refonte/lot3a/tests/test_lot3a.mjs` (serveur local temporaire sur base, `uploads/` et dossier temporaire dédiés ; fixtures générées par `gen_lot3a.mjs` ; résultat complet dans `tests/resultat-tests.txt`).

**Résultat : 103 vérifications réussies, 0 échec.**

- **Authentification** : `POST /api/admin/media` refusé sans session (401) et sans en-tête `X-Requested-With` (403).
- **JPEG avec EXIF GPS + orientation 6** : avant, le fichier contient appareil, logiciel, auteur, date, GPS et orientation 6 ; après, WebP 675×1200 (orientation appliquée : haut rouge, bas bleu, vérifié au pixel), aucun EXIF/ICC/XMP/IPTC/orientation, aucune trace texte des métadonnées, miniature WebP ≤ 800 px sans EXIF, ligne `media_assets` complète, fichier servi en `image/webp`, dossier temporaire vide, aucun `.jpg` dans `uploads/`.
- **JPEG grand gamme (profil P3)** : converti en WebP sRGB sans ICC, rouge correct au pixel, miniature générée.
- **PNG transparent** : WebP avec alpha conservé (128 à gauche, 255 à droite) ; miniature = fichier principal (≤ 800 px).
- **PNG 1600×900** : miniature distincte 800×450 WebP ; crédit vide accepté.
- **Refus** : JPEG corrompu et MP4 corrompu → 422 `corrupt` avec message clair ; fichier texte → 415 ; fichier > limite → 413 avec la limite dans le message ; aucun fichier → 400 ; aucun fichier ni ligne créés, temporaires vidés.
- **Vidéo MP4 H.264/AAC compatible** : titre, auteur, lieu, date de création présents avant ; supprimés après (ffprobe et octets) ; flux vidéo et audio **identiques octet pour octet** (empreintes `streamhash` égales : copie sans réencodage) ; miniature WebP ; crédit conservé.
- **Vidéo WebM VP9/Opus 2560×1440** : réencodée en MP4 H.264 `yuv420p` + AAC, réduite à 1920×1080, métadonnées supprimées (y compris tags encodeur), miniature générée.
- **Vidéo tournée (matrice d'affichage 90°)** : avant 1280×720 + rotation 90 ; après 720×1280 sans rotation résiduelle, métadonnées supprimées.
- **MP3 avec ID3** : ID3, titre, artiste, commentaire supprimés ; audio **identique** (copie, empreinte `streamhash` égale) ; durée conservée ; crédit conservé.
- **WAV avec métadonnées** : converti en MP3, métadonnées absentes.
- **M4A AAC avec métadonnées** : conservé en M4A (copie, empreinte égale), métadonnées supprimées.
- **Ancien champ `thumb` client** : ignoré, la miniature serveur valide est utilisée.
- **Intégrité** : `integrity_check` ok, `foreign_key_check` vide, toutes les lignes créées `clean_version = 1`.
- **ffmpeg/ffprobe absents (simulation)** : image toujours acceptée ; vidéo et audio refusés en 503 `ffmpeg_unavailable` avec message clair ; aucun fichier conservé, temporaires vides.
- **Migration sur une copie de la base locale** (ancien schéma) : colonnes ajoutées, lignes historiques conservées et marquées `clean_version = 0`, `media_slots` et `items` existants inchangés (seul l'auteur par défaut déjà ajouté au démarrage par le code existant apparaît), nouveau schéma avec `audio`, intégrité et clés étrangères ok.

Build : `npm run build` (tsc + Vite client + SSR) réussi.

### Captures du parcours (serveur local, données de test)

- `envoi-recadrage-1440.png` : cadre de recadrage avant envoi (inchangé).
- `envoi-apercu-1440.png` / `envoi-apercu-390.png` : aperçu après envoi (WebP nettoyé servi par `/uploads/`, crédit affiché), aucun débordement horizontal (390 px).
- `envoi-erreur-1440.png` : MP4 corrompu → message « Fichier illisible ou corrompu : l'envoi a été refusé. ».

## Procédure de retour arrière

1. **Code** : `git revert <commit du lot 3a>` sur `refonte-admin` (ou revenir au commit `822dd82`), puis reconstruire (`npm run build`). L'ancien code d'envoi (écriture directe des fichiers) fonctionne à nouveau ; le paquet `sharp` peut rester installé sans effet.
2. **Base** : la migration est compatible avec l'ancien code (seules des colonnes ont été ajoutées et `kind='audio'` autorisé). Pour revenir strictement à l'état antérieur : restaurer la sauvegarde SQLite prise avant migration (`/home/ictutv/backups/…` en production, copie locale avant intervention).
3. **Fichiers** : les fichiers nettoyés portent un nom aléatoire et sont référencés dans `media_assets` ; un retour arrière du code ne les casse pas. Pour revenir aux fichiers d'origine, restaurer la sauvegarde de `uploads/`.
4. **Docker** : revenir au `Dockerfile` précédent retire `ffmpeg` et la vérification au build ; les images continuent de fonctionner car sharp est une dépendance npm.

## Hors périmètre de ce lot (rappel)

- **Lot 3b** : nettoyage des fichiers déjà en ligne (dry-run puis application après sauvegarde et validation) — non demandé à ce stade.
- Lots 4 (rôles, validation, historique, `live_*`), 1 (tableau de bord, listes, Pages du site), 2 (médiathèque), 5 (éditeur TipTap) : à suivre sur la même branche.
- Lot 6 (traduction) : abandonné (traduction FR/EN manuelle).
