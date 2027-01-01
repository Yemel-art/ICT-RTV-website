# ICT.RTV — Releases et annonces

Historique des mises à jour importantes du site, avec les textes prêts à partager (WhatsApp, réseaux sociaux). Les releases GitHub peuvent reprendre les mêmes notes.

---

## v1.6.3 — Photos 16:9 et 9:16 prêtes pour le SEO (30 décembre 2026)

Un outil de format directement dans le recadreur de l’administration :

- **Choisir le format avant l’envoi** : à chaque ajout de photo (articles, émissions et autres contenus, emplacements des pages du site, photos et vidéos du site), le recadreur propose **Paysage 16:9 (1600 × 900 px)** et **Portrait 9:16 (1080 × 1920 px)**, les dimensions recommandées pour le référencement. Le format de l’emplacement reste le choix par défaut, et le format d’origine reste disponible pour les images du corps des articles.
- **Présélection intelligente** : une image du corps d’article est automatiquement cadrée en 16:9 si elle est paysage, en 9:16 si elle est portrait ; un clic permet de changer ou de garder le format d’origine.
- **Réglage exact des pixels** : l’image envoyée est toujours produite à 1600 × 900 px (16:9) ou 1080 × 1920 px (9:16), sans jamais étirer une toute petite image (message « Image trop petite » si la résolution naturelle est insuffisante : 1200 × 675 px minimum en 16:9, 720 × 1280 px minimum en 9:16).
- **Couvertures d’articles** : elles gardent le 16:9 imposé par le site, désormais produites à 1600 × 900 px.

## v1.7 — Direction « Signal » du site + Calendrier et Chronologie des tâches (1er janvier 2027)

Le site public change d'habillage avec la direction **« Signal »** (contrat de design Open Design + règles Better Motion) :

- **Plus net et plus éditorial** : angles quasi vifs, filets fins à la place des ombres et des lueurs violettes, titres resserrés, libellés mono indexés. Nouvel élément signature, **l'onde** : un filet gradué avec un repère violet qui ouvre les grandes sections (à propos, pied de page, en-têtes de pages) et rappelle le cadran d'un tuner radio. Le violet reste réservé aux boutons principaux, au bloc du mot-clé et à l'état actif.
- **Actualités** : filtres en chips rectangulaires mono, cartes à filets, images cerclées d'un liseré discret.
- **Mouvement (Better Motion)** : appui des boutons à 0,97 en 120 ms, survols en 150 ms (pointeur fin seulement), menu plus rapide (environ 250 ms à l'ouverture, 200 ms à la fermeture), rideau de page 600 ms / sortie plus courte, révélations 550 ms. `prefers-reduced-motion` neutralise toujours les mouvements.
- **Corrigé au passage** : plus de débordement horizontal sur mobile dans les pages Créatifs (production et fiches service).

Dans l'administration :

- **Calendrier** (nouvelle entrée de la barre latérale, et « Plus » sur mobile) : vue mensuelle des tâches à leur date d'échéance. Panneau du jour à côté du calendrier, clic sur une tâche = fiche tâche, bouton « + » sur un jour = nouvelle tâche avec cette date déjà remplie, et **glisser-déposer une tâche sur un autre jour change son échéance**. Le jour courant est marqué d'une pastille violette, les retards d'un filet rouge.
- **Vue chronologique** : le sélecteur Affichage propose désormais **Kanban / Liste / Chronologie / Calendrier**. La chronologie range les tâches par date : En retard, Aujourd'hui, Demain, dates suivantes, puis Sans échéance ; statut modifiable en un clic, fiche tâche au clic.
- Les filtres existants (recherche, projet, assigné, priorité, catégorie) s'appliquent au calendrier et à la chronologie.
- Documents de design ajoutés : `DESIGN.md`, `docs/design-contract.md`, `docs/implementation-handoff.md`.

## v1.6.2 — Site plus léger : images adaptées à l’écran et fichiers anciens ré-optimisés (30 décembre 2026)

Optimisation de vitesse, sans changement visible pour les visiteurs :

- **Images adaptées à l’écran** : les grandes photos sont désormais proposées en plusieurs versions (miniature 800 px pour téléphone, 1 280 px et 1 920 px maximum pour ordinateur), et le navigateur télécharge seulement celle qui correspond à son écran. La photo d’accueil passe par exemple de 221 Ko à 61 Ko (tablette/ordinateur portable) ou 116 Ko (grand écran). Le préchargement de la grande image d’accueil tient compte de ces versions.
- **Envois futurs plafonnés** : toute nouvelle photo est ramenée à 1 920 px maximum (au lieu de 12 000 px) avec création automatique de la version 1 280 px. Les images importées depuis le téléphone ne pèsent plus 5–10 Mo.
- **Médiathèque allégée** : les 45 images déjà en ligne ont été ré-encodées si besoin (1 920 px maximum, versions 1 280 px créées). Le poids total des images stockées passe d’environ 35 Mo à 5,3 Mo, sans changer leurs adresses ni leurs légendes.
- **CSS de l’administration séparé** : les styles de l’administration ne sont plus envoyés aux visiteurs du site public (fichier séparé chargé uniquement sur `/admin`).

Aucune base de données perdue : sauvegarde avant intervention dans `~/backups/` (base et dossier `uploads`).

## v1.6.1 — Envoi de photos simplifié dans l’administration (30 décembre 2026)

Toutes les images de l’administration s’envoient maintenant directement depuis l’ordinateur, sans passer d’abord par la médiathèque :

- **Aperçu immédiat** : la photo choisie s’affiche tout de suite dans la page, avant même la fin de l’envoi et de la conversion.
- **Barre de progression** : pourcentage réel de l’envoi, puis phase « Nettoyage et conversion… » (WebP sans EXIF ni GPS côté serveur).
- **Recadrage partout** : le cadre s’ouvre avant l’envoi pour les couvertures d’articles (16:9), les images du corps des articles (format libre), les émissions et autres contenus, les emplacements des pages du site (format de l’emplacement) et les logos des partenaires (3:1, transparence conservée). Nouveaux outils : **rotation libre au curseur** (de −180° à 180°, par exemple 13°, avec saisie exacte de l’angle), **rotation 90° à gauche / à droite** et **miroir horizontal / vertical**, en plus du zoom, du glisser et de « Sans recadrage ».
- **Pages du site** : « Choisir une photo » propose désormais aussi « Envoyer une photo depuis l’ordinateur » (crédit, recadrage au format de l’emplacement, progression, aperçu).
- **Médiathèque** : import multiple avec vignettes locales immédiates et barre de progression par fichier.
- **Couverture d’article** : l’envoi d’une nouvelle couverture marque bien l’article comme modifié.

Aucun changement côté site public ni dans la base : uniquement l’administration.

## v1.6 - Présence, activités déclarées et rapports (30 décembre 2026)

Deux nouveaux espaces dans l’administration, réservés aux comptes de l’équipe :

- **Présence** : calendrier d’activité façon GitHub (53 semaines), statut du jour (Actif / Activité déclarée / Inactif), dernières contributions, déclaration d’activités hors ligne (enquête, interview, tournage, montage, graphisme, recherche, réunion, autre — aujourd’hui ou jusqu’à 7 jours en arrière), export CSV et recalcul de l’historique réservés à la Direction.
- **Rapports** : trois indicateurs volontairement séparés sur 7 ou 30 jours — présence active, régularité, productivité — sans note globale.
- **Points d’activité** (jour local Africa/Douala ; un jour est actif dès qu’il porte au moins une contribution) : créer un contenu 1 pt, modifier un contenu 1 pt (une fois par contenu et par jour ; l’enregistrement automatique des brouillons n’est pas compté), envoyer à validation 2 pts, publier 3 pts (crédités à l’auteur du contenu), livrer une image 2 pts, terminer une tâche 2 pts, commenter une tâche 1 pt (3 par jour au maximum), activité déclarée 1 pt (2 par jour au maximum ; les suivantes restent enregistrées et visibles par la Direction).
- **Tableau de bord** : cartes « Présence du jour » et « Activité de l’équipe » (membres actifs aujourd’hui).
- L’historique déjà enregistré (contenus, médias, tâches, commentaires) est reconstruit automatiquement au premier démarrage ; la Direction peut le recalculer à tout moment.

Rien n’est public : présences et activités déclarées restent dans l’administration. La base SQLite est mise à jour automatiquement au démarrage.

## v1.5 - Espace équipe : projets, productions et tâches (30 décembre 2026)

L’administration accueille un nouvel espace de travail pour l’équipe :

- **Tâches & projets** : projets et productions classés par pôle (rédaction, vidéo, design, communication), tâches en **Kanban** (À faire / En cours / À relire / Terminé) ou en **liste**, avec priorité, assigné, échéance, étiquettes, lien Google Drive, checklist et commentaires de travail. La direction crée, modifie et archive les projets ; toute l’équipe gère les tâches.
- **Équipe** : annuaire par pôle, fonction et compte Discord. Chacun complète son profil ; la direction peut modifier les fiches.
- **Tableau de bord** : nouvelle carte « Mes tâches » (tâches assignées en cours et en retard).
- **Mon compte** : accès direct au profil d’équipe.
- **Discord — demandes de devis** : chaque nouvelle demande de devis envoyée depuis le site est aussi postée automatiquement dans le salon Discord prévu (webhook gratuit, réglage côté serveur, aucune donnée exposée publiquement).

Les comptes, la sécurité et les sauvegardes restent les mêmes ; la base SQLite est migrée automatiquement au démarrage.

## v1.4 — Indexation : pages vides exclues, liens EN corrigés (29 décembre 2026)

Les pages de rubrique encore vides (Radio, Émissions, Événements, Podcasts, News EN, page Musique, auteur sans article EN) restent accessibles mais passent en `noindex` et sortent du sitemap tant qu’elles n’ont pas de contenu publié. Les liens vers un article/événement/émission non traduit en anglais redirigent vers la liste EN au lieu d’une 404, et `/index.html` redirige vers l’accueil.

## v1.3 — Notifications automatiques des demandes (29 décembre 2026)

Chaque nouveau **devis** ou **message de contact** envoyé depuis le site est maintenant notifié par e-mail, avec le détail de la demande et l’adresse du client en « Répondre à ». Les demandes restent bien sûr consultables dans `/admin › Demandes`. Un bouton « Envoyer un e-mail de test » permet de vérifier le réglage dans `/admin › Réglages`.

## v1.2 — Équipe : surnom et nom complet (29 décembre 2026)

La présentation de l’équipe affiche désormais le **surnom en grand** et le **nom complet en petit** juste en dessous, sur la page Notre équipe et dans le chapitre Équipe de la page Média. Les champs se renseignent dans `/admin › Rédaction › Équipe`.

## v1.1 — Publicité sur les Actualités (29 décembre 2026)

Mise en place de Google AdSense avec **deux blocs manuels uniquement sur les Actualités** : un dans la liste (entre « En images » et « Dernières publications ») et un dans les articles (après le texte). Aucune publicité sur le reste du site.

## v1.0 — Refonte des Actualités et des articles (29 décembre 2026)

Nouvelle page Actualités façon magazine : « À la une », « En images », « Les plus lus », filtres par catégorie, compteur de lectures ; article plus lisible avec temps de lecture, partage, sources, mots-clés et articles liés. L’administration permet de choisir « À la une » et « En images » et de suivre les lectures.

---

## Message WhatsApp — mise à jour du site

```text
📣 Le site ICT.RTV évolue !

Nouveau sur ictuniversity.tv :
• Actualités : une page repensée, plus claire, avec « À la une », « En images » et des articles plus faciles à lire et à partager.
• Équipe : découvrez les visages derrière ICT.RTV.
• Créatifs & Services médias : nos offres photo, vidéo et création de contenu.
• Le site est disponible en français et en anglais.

👉 À découvrir : https://ictuniversity.tv
```

## Message WhatsApp — version courte

```text
📣 Mise à jour ICT.RTV : nouvelle page Actualités, nouvelle présentation de l’équipe et un site plus rapide à consulter.
👉 https://ictuniversity.tv
```

## Publier une nouvelle release (mémo)

1. Faire le commit et le `git push` sur `main` (le site de production se redéploie automatiquement).
2. Ajouter l’entrée de version en haut de ce fichier, avec la date et un résumé court.
3. Créer la release GitHub (tag `vX.Y.Z`) en reprenant le même texte.
4. Partager le message WhatsApp ci-dessus (adapter la phrase d’accroche si besoin) avec le lien du site.
