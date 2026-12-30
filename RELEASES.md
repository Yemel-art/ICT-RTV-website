# ICT.RTV — Releases et annonces

Historique des mises à jour importantes du site, avec les textes prêts à partager (WhatsApp, réseaux sociaux). Les releases GitHub peuvent reprendre les mêmes notes.

---

## v1.5 — Espace équipe : projets, productions et tâches (30 décembre 2026)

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
