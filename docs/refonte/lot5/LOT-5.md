# Lot 5 — Éditeur d'articles TipTap, assainissement XSS, rendu SSR + balise Google Search Console

Branche `refonte-admin`. **Aucune fusion ni déploiement sur `main`** (rapport à valider).

## A. Balise Google Search Console

La balise fournie est ajoutée dans `index.html`, section `<head>`, avant `<body>` :

```html
<meta name="google-site-verification" content="lzIvNysAmEbWhXZKmrVYI0sD9CV-d9LTgBgkoHpPXLw">
```

- Présente sur **toutes les pages** servies par l'application (accueil SSR `/fr`, `/en`, coquille `/admin`, pages 404) car `index.html` sert de modèle à `buildPage()` ; une seule occurrence par page (l'ancienne émission par variable d'environnement dans `server/seo.ts` a été retirée pour éviter tout doublon).
- Vérifié par test : balise dans `<head>` de `/fr`, une seule occurrence, présente aussi sur `/admin`.

## B. Éditeur d'article dédié (TipTap)

Dépendances ajoutées : `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-text-align`, `@tiptap/extension-placeholder` (et extensions lien/souligné incluses dans StarterKit v3).

### Structure (`src/admin/Editor.tsx`)

- **Éditeur plein écran dédié** (portail au-dessus de l'administration) pour les actualités ; les autres types gardent leurs formulaires.
- **Barre supérieure** : Retour (alerte si modifications non enregistrées), fil d'Ariane, titre, statut (« Brouillon », « À valider », « À corriger », « Publié », « Modification en cours · en ligne inchangée »), indicateur d'enregistrement automatique (« Enregistrement… », « Enregistré à HH:MM », « Modifications non enregistrées », « Conflit de version »), aperçu **Ordinateur / Mobile**, panneau repliable, **Enregistrer**, actions du circuit selon le rôle et le statut (Soumettre / Demander la publication, Publier, Demander des corrections avec commentaire obligatoire, Dépublier).
- **Barre d'outils fixe** : annuler/rétablir ; Normal, Titre 2, Titre 3, Citation ; gras, italique, souligné, effacer la mise en forme ; listes à puces/numérotées ; lien (ajouter/modifier/retirer avec validation `https`, `mailto:`, `tel:`, chemin interne) ; image ; séparateur ; alignement gauche/centré ; correcteur orthographique natif (bascule `spellcheck`). **Pas de tableaux, pas de barré, pas de justification.**
- **Zone d'édition** : titre, extrait, sélecteur de langue **Français (obligatoire) / English (facultatif)** — traduction manuelle, aucun bouton ni champ de traduction automatique — et corps enrichi.
- **Images dans le corps** : nœud personnalisé `figureImage` (entre paragraphes, `data-media-id`, `alt`, légende, crédit, alignement gauche/centré) inséré depuis la **médiathèque** (MediaPicker) ou par **envoi** (même pipeline sharp WebP sans EXIF) ; clic sur l'image + outil Image pour la modifier ou la supprimer.
- **Alignements par classe** (`align-left` / `align-center`), jamais de style en ligne.
- **Panneau latéral repliable** : statut et liste de contrôle (titre FR, extrait FR, texte FR, rubrique FR, auteur, couverture, source valide), rubrique/auteur/date/alt de couverture, couverture (médiathèque, envoi, crédit 16:9 ≥ 1200 × 675), sources, SEO (titre/description avec compteurs, aperçu résultat Google, adresse publique verrouillée dès la première publication), historique (qui/quoi/quand/commentaire).
- **Enregistrement automatique** débouncé (1,5 s) sur la copie de travail uniquement (brouillon / révision, jamais de publication) ; **verrou optimiste `rev`** (409 → message clair, arrêt de l'envoi) ; **alerte avant de quitter** (`beforeunload`) et confirmation au clic Retour ; **champs manquants** affichés avant soumission/publication (serveur 422 + liste).
- **Collage Word/web nettoyé** : `transformPastedHTML` passe par l'assainisseur partagé ; le schéma TipTap restreint retire en plus tableaux, styles, gestionnaires d'événements et liens `javascript:`.
- **Aperçu** : cadre ordinateur ou mobile 390 px utilisant le **même composant `ArticleBody`** que le site public (donc même HTML assaini).

### Assainissement et rendu public

- `src/lib/sanitize.ts` (partagé serveur / client / SSR) : liste blanche stricte (`p, h2, h3, blockquote, ul, ol, li, strong, em, u, b, i, a, figure, img, figcaption, hr, br`), attributs filtrés :
  - `a` : `href` seulement `http(s)`, `mailto:`, `tel:`, interne `/…` ou ancre `#…` (refus `javascript:`, `data:`, `vbscript:`, y compris avec caractères de contrôle) ; `target="_blank"` + `rel="noopener noreferrer"` pour les liens externes ;
  - `img` : `src` uniquement `/uploads/…`, `alt`, `data-media-id` numérique (aucune image externe, `data:` ou SVG) ;
  - `figure` : `data-media-id`, classe d'alignement ; `p/h2/h3/blockquote` : classe `align-left` ou `align-center` uniquement.
  - Blocs retirés avec leur contenu : `script`, `style`, `iframe`, `object`, `embed`, `svg`, `math`, `template`, `noscript`, `textarea`, `select`, `form`, `video`, `audio`. Tableaux, `strike`/`s`, `code`, `pre`, attributs `style`, `on*`, classes arbitraires : balises retirées, texte conservé.
- **Double barrière** : assainissement à l'enregistrement (`server/index.ts`, POST/PUT actualités), à la publication (avant écriture de `live_data`) et au rendu SSR/hydratation (`ArticleBody` → `articleBodyHtml` → `sanitizeHtml` à chaque rendu, même si la base contenait du HTML dangereux).
- **Anciens articles** : indicateur `data.body_format.{fr,en}` = `text` pour les anciens contenus (sans réécriture) ou `html` pour les nouveaux/édités. `ArticleBody` rend les anciens en paragraphes échappés (`<p>`, `<br>` pour les retours simples) comme avant ; l'ouverture dans l'éditeur affiche les paragraphes, et une édition qui ne touche pas au corps conserve `text` et le texte brut à l'identique.
- **Site public** (`src/News.tsx`) : le corps utilise `<ArticleBody>` ; styles ajoutés pour les liens discrets (couleur du texte, fin soulignement lilas, plus marqué au survol et focus clavier), titres 2/3, citation, listes, séparateur, figures/légendes, alignements.
- **SEO** : `seo_title` / `seo_description` facultatifs utilisés dans `<title>` et la meta description s'ils sont renseignés (sinon titre/extrait existants) ; page EN toujours 404 si traduction incomplète.

## Fichiers modifiés / ajoutés

| Fichier | Rôle |
|---|---|
| `index.html` | balise meta Google Search Console dans `<head>` |
| `server/seo.ts` | retrait de l'ancienne balise par env (pas de doublon) ; SEO title/desc personnalisés |
| `src/lib/sanitize.ts` (nouveau) | assainisseur HTML partagé + `sanitizeNewsBodies`, `articleBodyHtml` |
| `src/components/ArticleBody.tsx` (nouveau) | rendu partagé public / aperçu |
| `src/News.tsx` | corps d'article via `ArticleBody` |
| `server/index.ts` | assainissement des actualités à l'enregistrement et à la publication |
| `src/admin/Editor.tsx` (nouveau) | éditeur TipTap dédié complet |
| `src/admin/Items.tsx` | ouverture de l'éditeur pour les actualités |
| `src/admin/MediaPicker.tsx` | type `altFr` pour l'insertion d'image |
| `src/styles/tokens.css` | styles de l'éditeur, de l'aperçu, du corps d'article public |
| `package.json`, `package-lock.json` | dépendances TipTap |
| `docs/refonte/lot5/` | ce rapport, captures, tests |

## Tests

### API / SSR / sanitizer (`docs/refonte/lot5/tests/test_lot5.mjs`, `resultat-tests-lot5.txt`)

**30 vérifications réussies, 0 échec** :

- Corpus XSS envoyé dans le corps HTML : `script`, `onclick`, `onerror`, `javascript:` (y compris avec retour à la ligne dans le schéma), `iframe`, `svg`, `table/td`, `style=`, classe `justify`/`align-right`, `strike`, `code`, `pre` → tous retirés/nettoyés à l'enregistrement ; balises autorisées conservées (gras, italique, souligné, citation, h2/h3, listes, séparateur, liens `https`, `mailto:`, `tel:`, internes, image `/uploads` avec `data-media-id`, `align-center`).
- `body_format.fr = html` ; publication → API publique et SSR rendent le HTML assaini sans script/onerror ; image du corps indexée dans `media_usages`.
- Ancien article texte brut : publié en `text`, texte et `body_format` inchangés, SSR en paragraphes échappés (`5 &lt; 10 &amp; …`, `<br>`), modification du titre → révision brouillon, texte ancien et `text` conservés, page publique inchangée pendant la révision.
- Deuxième barrière SSR : `live_data` modifié directement en base avec `<script>` et `javascript:` → la page rendue contient uniquement le HTML assaini.
- Validation : publication refusée (422 `missing`) si titre FR vide même avec EN rempli ; article HTML FR seul publiable (EN facultatif), page EN 404 si traduction incomplète.
- Balise Google Search Console dans le `<head>` de l'accueil, une seule occurrence, présente aussi sur `/admin`.

### Navigateur (`docs/refonte/lot5/tests/test_lot5_ui.py`, `resultat-tests-lot5-ui.txt`)

**31 vérifications réussies, 0 échec** (Chromium 1440/390) :

- Barre d'outils : tous les outils demandés présents, aucun tableau/barré/justification.
- Éditeur : couverture depuis la médiathèque, titre/extrait/rubrique/date/alt, sources, corps (paragraphe, Titre 2, gras, lien ajouté sur sélection, image entre paragraphes avec légende/crédit/alt, séparateur, alignement centré), correcteur orthographique actif/désactivable, collage Word/web nettoyé (script, table, style, onclick, javascript: retirés), bascule FR/EN conservant le texte français, enregistrement automatique (« Enregistré à … »), historique, liste de contrôle 7/7, adresse publique SEO.
- Aperçu mobile 390 px fidèle (titre, sous-titre, gras, image/légende) ; publication depuis l'éditeur → liste « Publié », API publique et page publiée avec HTML enrichi ; lien public discret (soulignement lilas) ; ancien article ouvrable, paragraphes conservés, édition du titre sans perte du texte brut en `text`, version publique inchangée pendant la révision.
- Mobile 390 : éditeur sans débordement, tous les outils accessibles sur plusieurs lignes.
- Stagiaire : éditeur complet, pas de bouton Publier, « Demander la publication » après création du brouillon, soumission incomplète bloquée avec la liste des champs manquants.
- Captures : `docs/refonte/lot5/shots/` (`editor-1440.png`, `editor-mobile-390.png`, `editor-preview-mobile-390.png`, `article-public-1440.png`, `editor-intern-1440.png`).

### Non-régression

- `test_lot3a.mjs` 118/118 ; `test_lot1.mjs` 57/57 ; `test_lot2.mjs` 82/82 ; `test_lot4.mjs` 156/156 ; `test_lot5.mjs` 30/30 ; `test_lot1_ui.py` 69/69 ; `test_lot2_ui.py` 47/47 ; `test_lot4_ui.py` 46/46 ; `test_youtube.py` 48/48 ; `test_public_fixes.py` 17/17 ; `npm run build` OK (avertissement de taille du chunk Admin dû à TipTap, sans erreur).

## Procédure de retour arrière

1. **Code** : `git revert <commit du lot 5>` sur `refonte-admin`, `npm install --ignore-scripts` (retire TipTap), `npm run build`.
2. **Base** : aucune migration ; les articles enregistrés en HTML restent lisibles par l'ancien code ? Non : l'ancien code affichait le corps comme texte brut, des balises HTML apparaîtraient. En cas de retour arrière strict, restaurer la sauvegarde SQLite prise avant le lot (ou repasser les `body_format` à `text` sur les articles concernés si nécessaire). Les champs `body_format`, `seo_title`, `seo_description` sont ignorés par les versions antérieures.
3. **Balise GSC** : retirer la ligne `<meta name="google-site-verification" …>` de `index.html` si besoin.
4. **Fichiers** : aucune suppression de média ; les images insérées dans les corps restent dans `uploads/` et `media_assets`.

## Hors périmètre / rappels

- Lot 3b (nettoyage des images existantes) et classement réel des fichiers existants : non lancés, en attente de validation après sauvegarde.
- La balise Search Console doit être vérifiée dans l'interface Google après déploiement (le déploiement nécessite votre accord ; `main` se déploie automatiquement).
- Textes FR/EN de la politique éditoriale et ID GA4 toujours en attente hors refonte.
