# ICT.RTV — le site de la radio

> 🇬🇧 English version: [README.en.md](README.en.md)

**ICT.RTV** est le média web d’ICT University (Yaoundé) : actualités, émissions, podcasts, programmes radio, événements, équipe, créatifs et services médias. Le site est **bilingue français / anglais** et s’adresse aux étudiants, à la communauté universitaire et au grand public.

**En ligne :** https://ictuniversity.tv · **Administration :** https://ictuniversity.tv/admin

## Ce que l’on trouve sur le site

- **Accueil** : univers Créatifs / Média, présentation d’ICT.RTV, partenaires et réseaux sociaux.
- **Actualités** : articles façon magazine — « À la une », « En images », « Les plus lus », catégories, temps de lecture, partage, sources et articles liés.
- **Média** : programmes radio, émissions, podcasts, événements, moments en images, équipe et chiffres clés.
- **Créatifs & Services médias** : services audiovisuels et créatifs, couverture d’événements, offres et demande de devis.
- **Événements, Podcasts, Équipe, Radio, Émissions** : les contenus et la vie d’ICT.RTV.
- **Contact et demande de devis** : formulaires pour écrire à la rédaction ou demander un devis.

| Actualités | Article |
|---|---|
| ![Liste des actualités](docs/refonte/actualites/shots/actualites-liste-1440.png) | ![Article](docs/refonte/actualites/shots/article-1440.png) |

## Comment ça marche

- **Un seul site, deux langues** : chaque page existe en français (`/fr/...`) et en anglais (`/en/...`). La version anglaise d’un contenu n’est publiée que lorsqu’elle est complète.
- **Administration intégrée** : les contenus, photos, textes, prix, partenaires et demandes se gèrent depuis `/admin`. Les rédacteurs préparent leurs brouillons ; l’administrateur principal publie ou demande des corrections.
- **Actualités** : chaque article peut être marqué « À la une » ou « En images » ; les lectures sont comptées et les articles peuvent être rédigés en français puis traduits en anglais.
- **Images et vidéos** : les photos envoyées sont nettoyées et optimisées automatiquement. Les vidéos et audios sont publiés sur YouTube et ne se chargent qu’au clic.
- **Publicité** : un bloc Google AdSense est placé uniquement sur la page Actualités et dans les articles (aucune pub ailleurs).
- **Demandes** : les devis et messages envoyés depuis le site arrivent dans `/admin › Demandes` et sont notifiés par e-mail à la personne désignée.
- **En bref** : React + Fastify + SQLite, rendu côté serveur pour un site rapide, responsive et accessible ; sauvegardes et déploiement automatique en production.

## Lancer le site sur un PC

1. Installer **Node.js 22 LTS** (https://nodejs.org).
2. Dans le dossier du projet : `npm install`, puis `npm run admin:create` pour créer un compte administrateur.
3. Lancer `npm run local` (ou double-cliquer sur `start-local.bat` sous Windows).
4. Ouvrir http://localhost:3001 et http://localhost:3001/admin.

## Administration en bref

Dix espaces : **Tableau de bord**, **Tâches & projets**, **Rédaction**, **Présence**, **Rapports**, **Médiathèque**, **Équipe**, **Pages du site**, **Demandes**, **Réglages**.

- **Tâches & projets** : projets et productions par pôle (rédaction, vidéo, design, communication), tâches en Kanban ou en liste (statut, priorité, assigné, échéance, étiquettes, lien Google Drive), checklist et commentaires de travail. La direction crée, modifie et archive les projets ; toute l’équipe gère les tâches.
- **Présence** : calendrier d’activité façon GitHub (53 semaines), statut du jour, déclaration d’activités hors ligne (enquête, interview, tournage, montage, graphisme, recherche, réunion, autre), dernières contributions. L’export CSV et le recalcul de l’historique sont réservés à la direction.
- **Rapports** : trois indicateurs séparés sur 7 ou 30 jours — présence active, régularité, productivité — sans note globale. Le jour est le jour local Africa/Douala ; l’enregistrement automatique des brouillons n’est pas compté.
- **Équipe** : annuaire par pôle, fonction et compte Discord ; chacun modifie son propre profil, la direction peut modifier celui de tous les membres.
- **Rédaction** : articles, événements, podcasts, équipe, programmes, émissions et statistiques, avec brouillons, validation et historique.
- **Médiathèque** : images optimisées, dossiers, tags et réutilisation des photos sur tout le site.
- **Pages du site** : état des textes et photos de chaque page, avec accès direct aux formulaires.
- **Demandes** : devis et messages de contact reçus.
- **Réglages** : coordonnées, réseaux sociaux, politique éditoriale, prix, partenaires, notifications et comptes.

## Mises à jour et communication

L’historique des versions, les notes de release et les messages prêts à partager sur WhatsApp sont dans **[RELEASES.md](RELEASES.md)**.

## Pour aller plus loin (technique)

- [DEPLOYMENT.md](DEPLOYMENT.md) — hébergement, Docker, variables d’environnement, sauvegardes.
- [docs/MEMOIRE-PROJET.md](docs/MEMOIRE-PROJET.md) — mémoire du projet : historique, décisions, configuration de production et prochaines étapes.
- [docs/](docs/) — design, SEO, refonte de l’administration, tests et captures.
- `docs/refonte/actualites/shots/` et `docs/refonte/publicite/shots/` — captures du site et des emplacements publicitaires.
