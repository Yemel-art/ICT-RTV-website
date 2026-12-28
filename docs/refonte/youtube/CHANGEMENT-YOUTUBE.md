# Changement du 28 décembre 2026 — plus d'hébergement de vidéos ni d'audios (YouTube uniquement)

Branche `refonte-admin`. **Aucune fusion ni déploiement sur `main`.**

## Décision appliquée

1. **Nouveaux envois vidéo et audio refusés** par `POST /api/admin/media` : détection par signature binaire (MP4/MOV/M4A, WebM/MKV, AVI, WAV, OGG, FLAC, MP3, AAC), réponse `415` `error: 'youtube'` et message exact **« Publiez sur YouTube et collez le lien. »**. Aucun fichier ni ligne créés, dossier temporaire vidé. Un fichier texte non reconnu garde son message « format non reconnu » distinct.
2. **Champ « Lien YouTube » partout où une vidéo pouvait être envoyée** :
   - Podcasts, Émissions : champ existant, désormais **contrôlé** (navigateur + serveur) ;
   - Événements : champ ajouté, affiché en bande-annonce sur la page de l'événement ;
   - Accueil (`split.media` / `split.production`, Photos du site) : champ existant, texte et comportement mis à jour ;
   - emplacement vidéo d'ouverture (`home.hero.video`) : archive en lecture seule, aucun envoi possible.
   - Validation : `youtube.com/watch?v=…`, `youtu.be/…`, `youtube.com/shorts/…`, `/live/…`, `/embed/…`, `m.youtube.com`, `youtube-nocookie.com/embed/…` ou identifiant de 11 caractères. Lien invalide → erreur sous le champ et enregistrement bloqué ; serveur → `400 {error:'youtube', message}`. Lien vide = retiré.
3. **Lecteur youtube-nocookie.com chargé uniquement au clic** :
   - `src/yt.ts` : `ytPlayerSrc()` construit une URL `https://www.youtube-nocookie.com/embed/<id>?autoplay=1&playsinline=1&rel=0&modestbranding=1` ;
   - `src/Video.tsx` : plus d'autoplay au défilement ni d'iframe initial ; affiche + bouton « Lire », le clic crée l'iframe youtube-nocookie (ou `<video controls>` pour une ancienne vidéo hébergée) ; les erreurs YouTube retombent sur « Voir sur YouTube » ;
   - `src/Split.tsx` (accueil) : la photo reste affichée ; bouton « Lire la vidéo » sur le côté large → iframe youtube-nocookie dans ce côté (sans naviguer vers la page) ; bouton « Fermer la vidéo » → retour à la photo ;
   - CSP : `frame-src https://www.youtube-nocookie.com` uniquement (https://www.youtube.com retiré) ;
   - SEO : `VideoObject.embedUrl` reste sur youtube-nocookie.com (podcasts, émissions, événements).
4. **ffmpeg retiré** : `Dockerfile` revient à `python3 make g++` seulement ; `server/media.ts` ne garde que le pipeline image sharp (WebP, orientation EXIF, sRGB, sans métadonnées, transparence, miniature serveur) ; aucun code ni variable ffmpeg/ffprobe.
5. **Aucune vidéo supprimée** : `uploads/` continue de servir les anciens fichiers (cache immutable), les lignes `media_assets` `video`/`audio` restent en base, les pages publiques savent toujours lire un ancien MP4 au clic, l'emplacement d'ouverture reste une archive lisible.

## Liste des vidéos et audios existants (inventaire du 28/12/2026)

| Emplacement | Résultat |
|---|---|
| Production `uploads/` | 5 fichiers, tous `.webp` — **aucune vidéo, aucun audio** |
| Production `media_assets` | 3 lignes, toutes `kind='image'` (id 1, 2, 3) |
| Production `items` | 2 lignes (auteur par défaut + 1 actualité) ; aucun `video_url` |
| Production `settings` | aucun `hero.media.youtube` / `hero.production.youtube` |
| Base locale `E:\site de la radio\data\ict.db` | 7 médias, tous `image` ; aucun `video_url` |
| Base du worktree admin | absente (aucune base locale dans `E:\site de la radio-admin\data`) |

**Conclusion : aucune vidéo ou audio n'est hébergé aujourd'hui ; rien n'a été supprimé.** Le code de lecture des anciens MP4/audios est conservé par précaution (base restaurée ou contenu futur).

## Fichiers modifiés

- `server/media.ts` (réécrit, images uniquement), `server/index.ts` (validation YouTube, CSP, libellé archive), `server/seo.ts` (événements vidéo), `Dockerfile` (ffmpeg retiré), `src/admin/thumb.ts`, `src/admin/Items.tsx`, `src/admin/Slots.tsx`, `src/admin/Partners.tsx`, `src/yt.ts`, `src/Video.tsx`, `src/Split.tsx`, `src/Home.tsx`, `src/Content.tsx`, `src/Chapters.tsx`, `src/styles/tokens.css`, docs.

## Vérifications

- **API / pipeline** : `tests/test_lot3a.mjs` (copie dans `docs/refonte/lot3a/tests/`) — **118 réussis, 0 échec** (dont 13 refus vidéo/audio avec message exact, 6 formats YouTube valides + 6 invalides × 3 types + accueil, ancienne vidéo toujours servie, pages SSR sans iframe ni `<video>` avant clic, CSP). Les images sont toujours nettoyées comme avant (GPS/orientation/transparence/P3).
- **Navigateur** : `tests/test_youtube.py` — **48 réussis, 0 échec** (Chromium 1440/1280/390) : aucune requête vers le lecteur YouTube avant clic, iframe `youtube-nocookie.com/embed/...` après clic sur podcasts, événement, émission et accueil ; bouton « Fermer la vidéo » ; ancienne vidéo lisible en `<video controls>` ; admin : champs YouTube, lien invalide bloqué, lien valide enregistré, archive vidéo en lecture seule, mobile sans débordement, 0 erreur JS.
- **Build** : `npm run build` OK.
- **Captures** : `docs/refonte/youtube/*.png` (avant/après clic podcasts et accueil, ancienne vidéo, admin lien invalide, mobile, archive).
- Résultats : `tests/resultat-tests-lot3a.txt`, `tests/resultat-tests-youtube.txt`.

## Retour arrière

- `git revert` du commit de ce changement, puis `npm run build` ; aucune migration destructive n'est intervenue (la migration addititive du lot 3a reste en place et compatible).
- Aucun fichier vidéo/audio n'a été supprimé ; rien à restaurer côté médias.
- Pour un retour strict avant le lot 3a : restaurer la sauvegarde SQLite et `uploads/` de production (`/home/ictutv/backups/…`).

## Hors périmètre

- Lot 3b (nettoyage des images déjà en ligne) : non demandé.
- Lot 4 (rôles, circuit de validation, versions en ligne, historique) : traité dans le commit suivant sur `refonte-admin`.
