# Refonte administration ICT.RTV — vérification finale avant fusion

Branche `refonte-admin` — **aucune fusion ni déploiement effectués sur `main`**.

## État de la branche

Commits livrés sur `refonte-admin` (du plus ancien au plus récent) :

| Commit | Contenu |
|---|---|
| `d1e81a5` | Audit, plan de refonte, comparatif traduction, maquettes (étape 1) |
| `628d474` | Corrections des maquettes (titres craie, éditeur mobile, avatar, badge 41, Yaoundé) |
| `822dd82` | Documentation : abandon du lot 6 (traduction manuelle) |
| `0fb2582` | Lot 3a — nettoyage des images (sharp WebP, sans métadonnées, miniature serveur) |
| `c7fe432` | Vidéos/audios : plus d'hébergement, liens YouTube, youtube-nocookie chargé au clic, ffmpeg retiré, anciennes vidéos conservées |
| `fe4a1d9` | Lot 4 — rôles admin/stagiaire, circuit de validation, `live_*`, historique, conflits `rev` |
| `4f6e4d3` | Lot 1 — coquille 6 entrées, tableau de bord, Rédaction (filtres/tri/pagination), Pages du site, recherche globale |
| `15d319c` | Lot 2 — médiathèque unique (dossiers, tags, usages, doublons, import multiple, sélecteur) + fond en points lié au scroll + boutons des pôles mis en avant |
| `2b94bd0` | Lot 5 — éditeur TipTap dédié, assainissement XSS partagé, rendu SSR/anciens articles, balise Google Search Console |

Lot 6 (traduction) abandonné. Lot 3b (nettoyage des images existantes) et `media:classify -- --apply` sur les bases réelles : non lancés, en attente de validation.

## Tests automatisés (tous verts)

| Test | Périmètre | Résultat |
|---|---|---|
| `test_lot3a.mjs` | Pipeline images sharp, refus vidéo/audio « Publiez sur YouTube et collez le lien. », anciennes vidéos conservées, liens YouTube, SSR sans lecteur avant clic | 118 / 118 |
| `test_lot4.mjs` | Matrice rôles 401/403, workflow, `live_*`, conflits, historique, comptes, migration copies locale + sauvegarde prod | 156 / 156 |
| `test_lot1.mjs` | Filtres/tri/pagination Rédaction, recherche globale, Pages du site, overview | 57 / 57 |
| `test_lot2.mjs` | Doublons, dossiers, tags, usages, suppression protégée, réutilisation, migration + classement copies | 82 / 82 |
| `test_lot5.mjs` | Corpus XSS/HTML, assainissement enregistrement/publication/SSR, anciens articles, validation FR/EN, balise GSC | 30 / 30 |
| `test_lot1_ui.py` | Coquille 6 entrées, tableau de bord, Rédaction, Pages du site, recherche, médiathèque, mobile, stagiaire | 69 / 69 |
| `test_lot2_ui.py` | Médiathèque complète (dossiers, tags, grille/liste, import multiple, fiche, usages, sélecteur Pages/Rédaction), mobile, stagiaire | 47 / 47 |
| `test_lot4_ui.py` | Circuit de validation dans l'interface (admin + stagiaire), révision sans changement public, historique | 46 / 46 |
| `test_lot5_ui.py` | Éditeur TipTap (outils, lien, image, collage, autosave, aperçu, publication, ancien article, mobile, stagiaire) | 31 / 31 |
| `test_youtube.py` | Lecteur youtube-nocookie chargé au clic (podcasts, accueil, événement, émission, ancienne vidéo), admin | 48 / 48 |
| `test_public_fixes.py` | Fond en points lié au scroll + boutons d'action des pôles (violet, halo, animation, mouvement réduit) | 17 / 17 |

Build : `npm run build` OK (tsc + Vite client + SSR + precompress). Avertissement Vite sur la taille du chunk Admin (TipTap), sans erreur.

## Vérification sur copie de la production (snapshot du 28/12/2026)

Test `final_smoke.py` exécuté sur une **copie** de la base de production (snapshot SQLite cohérent pris à distance, aucune écriture sur la production) et copie des `uploads/` de production, avec la version de `refonte-admin` :

**49 vérifications réussies, 0 échec** :

- Toutes les pages publiques FR/EN testées sur les vraies données : Accueil, Actualités, Événements, Podcasts, Équipe, Émissions, Programmes, Média, Créatifs, Services médias, À propos, Contact, Devis, Musique, robots.txt, sitemaps, RSS FR/EN → 200 ; article publié présent ; page EN 404 si traduction incomplète ; balise Google Search Console dans `<head>` une seule fois ; pas de `noindex` hors préversion.
- Toutes les images et miniatures existantes servies en 200.
- Migration automatique sur la copie : tables `media_folders`, `media_tags`, `media_asset_tags`, `media_usages`, `item_history`, `activity_log`, `schema_migrations` créées ; `l2_media` et `l4_workflow` enregistrées ; 24+ dossiers ; `integrity_check` et `foreign_key_check` ok ; article existant repris en `published` avec instantané `live_*`.
- Admin sur la copie : `/me` admin, `/api/admin/overview` complet (16 lignes `slotsByPage`), `/api/admin/pages` 16 pages / 58 emplacements, médiathèque + dossiers, articles avec statut, recherche globale, `/admin` avec balise GSC.

**Aucune modification n'a été apportée à la base ni aux fichiers de production.**

## Avant fusion / déploiement (nécessite votre accord explicite)

1. Confirmer la fusion de `refonte-admin` dans `main` (rappel : `main` se déploie automatiquement).
2. Sauvegarde obligatoire avant migration en production : `ict.db` (`.backup` SQLite) + archive de `uploads/`, horodatées dans `/home/ictutv/backups/`, intégrité vérifiée.
3. Déployer, vérifier le démarrage (migrations `l2_media`, `l4_workflow`), puis :
   - pages publiques clés FR/EN, `/admin` (6 entrées), connexion admin, envoi d'une image test (WebP nettoyé), ancien article toujours lisible ;
   - vérifier la propriété Google Search Console avec la balise déjà présente ;
   - vérifier le conteneur Docker : `ffmpeg` retiré, `sharp` installé, build OK (non testé ici : pas de Docker sur le poste).
4. Optionnel après validation : `npm run media:classify -- --apply` (classement des images existantes, `folder_id` seulement, chemins inchangés) et lot 3b (nettoyage des images historiques) après sauvegarde et validation des rapports.
5. Retour arrière : redéployer le commit précédent + restaurer la sauvegarde `ict.db` / `uploads/` si nécessaire (procédures détaillées dans `docs/refonte/lot1/LOT-1.md` à `lot5/LOT-5.md`).

## Points d'attention connus

- **Docker** : le conteneur n'a pas pu être construit sur le poste (ni Docker ni WSL) ; le `Dockerfile` garde `python3 make g++` et `sharp` (binaires Linux présents dans `package-lock.json`). Le déploiement réel validera l'image.
- **Hors refonte, toujours en attente** : textes FR/EN de la politique éditoriale, ID GA4 (`G-…`), propriété/DNS Search Console (la balise meta est désormais en place).
- **Classement des fichiers existants** : rapports dry-run dans `docs/refonte/lot2/classement-dry-run-local.txt` et `-prod.txt` ; aucun `--apply` sur les bases réelles.
- **Lot 3b** : non lancé ; les images existantes portent `clean_version=0` et la médiathèque les marque « Historique ».
