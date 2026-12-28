# Lot 4 — Rôles, circuit de validation, versions en ligne protégées, historique

Branche `refonte-admin`. **Aucune fusion ni déploiement sur `main`** (rapport à valider).

## Ce qui est livré

### Rôles et droits (vérifiés côté serveur sur chaque route)

- `admin_users.role` : `admin` (administrateur principal, comptes existants → `admin`) ou `intern` (stagiaire) ; `display_name` facultatif (nom affiché, sinon préfixe de l'e-mail).
- `GET /api/admin/me` renvoie `{id,email,displayName,role}`.
- **Stagiaire** : crée et gère ses propres brouillons (tous types), envoie des images, modifie les métadonnées de **ses propres** fichiers (`media_assets.uploaded_by`), demande la publication, corrige et resoumet après commentaire. Il voit les contenus publiés des autres en lecture seule (instantané en ligne uniquement, jamais leur révision en cours ni leurs brouillons).
- **Interdit au stagiaire (403 côté API, entrées masquées dans l'interface)** : publier, dépublier, demander des corrections, supprimer un contenu publié ou le contenu d'un autre, gérer les comptes, les réglages, les pages/emplacements, tarifs, partenaires, Créatifs, politique éditoriale, les devis et les messages.
- **Réglages privés** : `GET /api/admin/settings` ne renvoie au stagiaire que les champs publics (`PUB`) ; `notify_email` et tout réglage privé ne sont jamais renvoyés. Les écritures de réglages sont réservées à l'admin.
- **Comptes** : liste/création/modification de rôle/suppression réservées à l'admin ; le dernier administrateur principal ne peut être ni supprimé (`409 last_admin`) ni rétrogradé. Un compte stagiaire ne reçoit pas la liste des comptes dans `/api/admin/account`.
- **Médias** : `GET /api/admin/media` (les deux rôles, avec `canEdit`/`canDelete`), `PATCH /api/admin/media/:id` (admin : tous ; stagiaire : seulement `uploaded_by = lui`), `DELETE /api/admin/media/:id` (admin seulement ; bloqué `409 in_use` si utilisé, `409 archived_media` pour une vidéo/audio existant qui n'est jamais supprimée). Chaque envoi enregistre `uploaded_by` et `created_at`.
- **Messages** : `handled_at` ajouté ; `PATCH /api/admin/messages/:id {handled}` (admin) et compteur « à traiter » dans l'aperçu et l'onglet Messages.

### Circuit de validation

`items` : `data` = copie de travail ; `live_data / live_media_id / live_date / live_at` = instantané publié, **seul lu par le public** (API, SSR, sitemaps, RSS, pages auteur). Colonnes ajoutées : `status` (`draft|pending|changes|published`), `created_by`, `updated_by`, `submitted_at`, `reviewed_by`, `reviewed_at`, `review_comment`, `rev`. `published` reste une colonne de compatibilité (`1` tant que `live_at` est non nul).

| Action | Qui | Effet | Historique |
|---|---|---|---|
| Créer / enregistrer | stagiaire (le sien), admin | `draft` ; jamais en ligne | `created` (création), `revised` (1re modification d'un publié) |
| Soumettre / Demander la publication | propriétaire ou admin | `draft`/`changes` → `pending` ; validation complète (422 `missing` + liste des champs) | `submitted` |
| Demander des corrections | admin seulement | `pending` → `changes` ; **commentaire obligatoire** (400 `comment`) | `changes_requested` + commentaire |
| Publier | admin seulement | `pending`/`draft`/`changes` → `published` ; `live_*` = copie de travail | `published` |
| Modifier un publié | admin ou propriétaire | `live_*` **inchangé** ; la copie de travail passe en révision `draft` (« Modification en cours · en ligne inchangée ») | `revised` |
| Dépublier | admin seulement | `live_*` effacés, `published = 0`, `status = draft`, retiré du site | `unpublished` |
| Supprimer | admin partout ; stagiaire : ses propres contenus non publiés | suppression | `item.deleted` dans `activity_log` |

- **Conflit optimiste (`rev`)** : `PUT` et actions exigent la `rev` courante ; une ancienne valeur reçoit `409 {error:'conflict', rev}` sans écrasement.
- **Slug** : inchangé par toute modification (verrouillé de fait dès la création ; jamais modifié par `PUT`).
- **Validation avant soumission/publication** (`server/workflow.ts`) : **FR obligatoire, EN facultatif** (décision § 13) ; actualité : titre, extrait, texte, rubrique FR, auteur, au moins une source valide, image de couverture 16:9 ≥ 1200 × 675 px (une image en ligne déjà publiée et conservée n'est pas revalidée) ; événement : titre + description FR ; podcast : titre + description FR ; émission : nom + description FR ; équipe : nom ; statistique : libellé FR + valeur + source ; programme : titre + description FR. Les brouillons peuvent rester incomplets.
- **FR/EN à l'affichage public** : la page EN d'un article, d'un événement ou d'une émission, le `hreflang` EN et l'URL EN du sitemap n'existent que si la version anglaise est complète ; sinon 404 et seul le FR est indexé (le RSS et le Google News sitemap filtraient déjà par langue). Les pages listes EN et l'interface EN du site restent inchangées.
- **Historique** : `item_history` (qui, quoi, quand, commentaire, statut avant/après, lien vers le compte) et `activity_log` (journal global avec e-mail snapshoté, contenus, médias, demandes, messages, comptes). Affichés dans l'éditeur/liste (bouton « Historique ») et dans l'aperçu (« Activité récente », « À valider »).

### Migration (automatique, idempotente, versionnée)

- `schema_migrations(version, applied_at)` ; migration `l4_workflow` enregistrée une seule fois.
- Colonnes ajoutées : `admin_users.role/display_name`, `items` (workflow + `live_*`), `media_assets.title/alt_fr/alt_en/uploaded_by/created_at`, `contact_messages.handled_at`.
- Reprise des contenus existants : `published = 1` → `status = published` + `live_data = data`, `live_media_id = media_id`, `live_date = date`, `live_at = COALESCE(updated_at, date, maintenant)` ; `published = 0` → `status = draft`, aucun `live_*`. Les brouillons existants sont attribués au plus ancien compte admin ; les comptes existants deviennent `admin`.
- Tables `item_history`, `activity_log`, `schema_migrations`.

### Interface (en attendant les lots 1–2 pour la nouvelle coquille)

- Navigation selon le rôle : le stagiaire ne voit que **Aperçu**, les 7 rubriques de contenus et **Mon compte** ; l'admin garde tout (Pilotage, Contenus, Site, Compte).
- En-tête : rôle et nom affiché ; note expliquant les droits du stagiaire.
- Listes de contenus : badges de statut (Brouillon, À valider, À corriger, Publié, « Modification en cours · en ligne inchangée »), actions contextuelles (Modifier, Soumettre / Demander la publication, Publier, Demander des corrections avec commentaire obligatoire, Dépublier, Supprimer avec confirmation, Historique), bandeau « À corriger : commentaire » dans le formulaire, bandeau « Version en ligne inchangée » quand on modifie un publié, message de conflit 409, liste des champs manquants (422).
- Aperçu : cartes « À valider », panneaux « À valider », « Activité récente » ; côté stagiaire, ni devis ni messages.
- Mon compte : gestion des comptes avec rôle (Administrateur principal / Stagiaire), nom affiché, changement de rôle, protection du dernier admin ; le stagiaire voit seulement son compte.

## Fichiers modifiés / ajoutés

| Fichier | Rôle |
|---|---|
| `server/authz.ts` (nouveau) | rôles, helpers de droits, journal d'activité et historique |
| `server/workflow.ts` (nouveau) | validation avant soumission/publication (FR requis, EN facultatif) |
| `server/db.ts`, `server/schema.sql` | migration lot 4 (`l4_workflow`), colonnes et tables |
| `server/index.ts` | routes workflow, matrice de droits, `me` enrichi, comptes/rôles, messages `handled_at`, médias PATCH/DELETE, lecture publique sur `live_*`, aperçu par rôle |
| `server/media.ts` | `uploaded_by` / `created_at` à l'envoi |
| `server/seo.ts`, `server/editorial.ts` | SEO/sitemaps/RSS/pages auteur sur `live_*` ; EN seulement si traduction complète |
| `src/i18n/translation.ts` (nouveau) | règle de complétude EN côté client |
| `src/News.tsx`, `src/Content.tsx` | page EN 404 si traduction incomplète |
| `src/admin/Admin.tsx` | navigation selon le rôle, en-tête, messages traités |
| `src/admin/Items.tsx` | statuts, actions workflow, historique, conflits, erreurs 422 |
| `src/admin/Overview.tsx` | « À valider », activité récente, vue stagiaire |
| `src/admin/Account.tsx` | comptes et rôles, protection dernier admin |
| `src/styles/tokens.css` | styles liste/historique/en-tête |
| `docs/refonte/lot4/` | ce rapport, captures, scripts et résultats de tests |

## Tests

### API et migration (`docs/refonte/lot4/tests/test_lot4.mjs`, `resultat-tests-lot4.txt`)

**156 vérifications réussies, 0 échec**, sur serveur local temporaire :

- **401/403** : 401 sans session sur les routes admin ; stagiaire 403 sur admins (liste, création, changement de rôle, suppression), devis, messages, réglages/tarifs/Créatifs/emplacements/partenaires/héro/politique (écriture), sans `X-Requested-With` ; 403 sur publication, dépublier, corrections, suppression d'un publié.
- **Réglages privés** : `GET /api/admin/settings` stagiaire = champs publics seulement (jamais `notify_email`) ; admin = tout ; lecture seule autorisée pour `slots`, `prices`, `production-content`, `partners`, `hero`, `editorial-policy` ; aperçu stagiaire sans devis, messages ni avertissement de réglages.
- **Médias** : envoi des deux rôles, `uploaded_by`, stagiaire modifie ses métadonnées seulement (403 sur le fichier d'un autre), admin modifie tout, suppression stagiaire 403, image utilisée 409 `in_use`, ancienne vidéo 409 `archived_media`, image libre supprimée par l'admin.
- **Brouillons propres** : brouillon stagiaire privé (jamais vu par l'admin ? l'admin voit tout ; le stagiaire ne voit pas le brouillon admin : 404 en lecture/écriture/suppression, publié d'autrui en lecture seule `readOnly`, PUT d'un publié d'autrui 403).
- **Validation** : publication directe admin incomplète 422 `missing` (aucune ligne créée) ; soumission incomplète 422 avec liste ; image trop petite 422 `image_size` ; FR complet + EN vide accepté ; 422 liste les champs manquants.
- **Actions** : soumission → `pending` (403 du stagiaire en `pending` pour modifier/resoumettre/publier/dépublier/corrections) ; demande de corrections sans commentaire 400 `comment`, avec commentaire → `changes` + commentaire ; correction → `draft` ; resoumission ; publication avec ancienne rev 409, avec rev courante 200 ; `live_*` = copie de travail.
- **Version en ligne protégée** : modification d'un publié (admin puis stagiaire propriétaire) → `draft` révision, `live_data` inchangé, **API publique identique**, **HTML SSR identique** (hors horodatage de boot), titre de révision absent, sitemap inchangé ; soumission de révision toujours invisible ; publication met à jour API + SSR + sitemap.
- **EN complet vs incomplet** : article FR seul → page `/en/news/<slug>` 404, pas de `hreflang="en"`, sitemap sans URL EN ; article bilingue → page EN 200, hreflang FR/EN, sitemap FR + EN ; en-tête EN.
- **Dépublier / supprimer** : dépublier → `live_*` effacés, API et page 404 ; dépublier hors ligne 409 ; stagiaire supprime son brouillon mais pas un publié (403) ; admin supprime brouillon et publié.
- **Historique / journal** : actions `created`, `revised`, `submitted`, `changes_requested`, `published`, `unpublished` avec e-mail/nom, date, commentaire ; historique d'autrui interdit au stagiaire (403) ; `activity_log` alimenté, aucune action stagiaire sur devis/messages.
- **Comptes** : suppression de soi 400, rétrogradation du dernier admin 409 `last_admin`, promotion/rétrogradation quand un autre admin existe, compte stagiaire sans liste des comptes, compte admin avec rôles.
- **Migration sur copies** : base locale et sauvegarde de production `ict-prod-20261227-204450.db` → colonnes/tables créées, `l4_workflow` enregistrée, comptes existants `admin`, contenus publiés → instantané `live_*` + `status = published`, brouillons → `draft` sans `live_*`, attribution au plus ancien admin, médias et emplacements inchangés, `integrity_check` et `foreign_key_check` ok.

### Navigateur (`docs/refonte/lot4/tests/test_lot4_ui.py`, `resultat-tests-lot4-ui.txt`)

**54 vérifications réussies, 0 échec** (Chromium 1440 et 390) :

- **Admin** : en-tête Administrateur principal ; toutes les entrées de navigation ; Aperçu avec « À valider » et activité récente ; demande de corrections avec commentaire obligatoire (envoi désactivé à vide) → ligne « À corriger » + commentaire ; modification d'un publié → bandeau « Version en ligne inchangée », enregistrement → « Modification en cours · en ligne inchangée (Brouillon) », API toujours l'ancien titre, clic Publier → API et SSR mis à jour ; historique affiché (Créé, Modifié (révision), Publié) ; Mon compte avec comptes, rôles et sélecteur ; mobile 390 sans débordement.
- **Stagiaire** : en-tête Stagiaire + nom ; seules les entrées autorisées (aucune entrée Demandes/Site) ; Aperçu sans devis ni messages ; liste = publiés + contenus propres, jamais le brouillon admin ; publié d'autrui sans aucune action ; « À corriger » + commentaire visibles ; aucun bouton Publier/Dépublier ; brouillon propre avec Modifier + Demander la publication ; soumission incomplète bloquée avec la liste des champs manquants ; Mon compte sans gestion des comptes ; mobile 390 sans débordement.
- Erreurs console : uniquement le 401 attendu du test de session au chargement et le 422 attendu de la soumission incomplète ; 0 erreur JavaScript.
- Captures : `docs/refonte/lot4/shots/` (`admin-overview-1440.png`, `admin-items-workflow-1440.png`, `admin-revision-banner-1440.png`, `admin-history-1440.png`, `admin-account-roles-1440.png`, `admin-items-mobile-390.png`, `intern-overview-1440.png`, `intern-items-1440.png`, `intern-account-1440.png`, `intern-items-mobile-390.png`).

### Non-régression des lots précédents

- `test_lot3a.mjs` : **118 réussis, 0 échec** (mis à jour pour envoyer `rev` sur les PUT).
- `test_youtube.py` : **48 réussis, 0 échec**.
- `npm run build` : OK.

## Procédure de retour arrière

1. **Sauvegarde obligatoire avant migration** : `data/ict.db` (API de sauvegarde SQLite) et `uploads/` horodatés hors ligne (production : `/home/ictutv/backups/`).
2. **Code** : `git revert <commit du lot 4>` sur `refonte-admin`, puis reconstruire. L'ancien code lit `items.data/media_id/date` et `published` (colonne conservée) ; il ignore les colonnes et tables ajoutées.
3. **Base** : la migration est additive ; pour un retour strict à l'état antérieur, restaurer la sauvegarde SQLite prise avant migration (et `uploads/` si nécessaire). Aucun fichier média n'est supprimé ni modifié par ce lot.
4. **Contenus rédigés pendant le lot** : les révisions en brouillon non publiées ne sont pas dans `live_*` ; en cas de retour arrière, elles restent dans `data` et redeviennent visibles comme contenus existants.

## Points de vigilance / suite

- Les lots 1 (nouvelle coquille, tableau de bord, listes, Pages du site), 2 (médiathèque, dossiers/tags/usages, suppression protégée complète) et 5 (éditeur TipTap) restent à livrer ; la coquille actuelle à 17 onglets est conservée et filtrée par rôle en attendant le lot 1.
- La suppression de média est protégée pour les usages connus actuels (emplacements, contenus, partenaires) ; l'index complet `media_usages` (contenu HTML, réglages JSON) arrive au lot 2.
- La page EN d'un contenu est 404 si la version anglaise est incomplète (SSR, SEO, client) ; les listes EN restent servies avec le contenu traduit disponible.
- Les tests navigateur réutilisent la session pour les captures mobiles (la limite de 5 connexions par minute n'est pas modifiée).
