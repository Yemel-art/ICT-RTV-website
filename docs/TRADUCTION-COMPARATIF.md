# Traduction assistée FR↔EN — comparatif des services

**Lot 6 — document d'aide à la décision. Consulté le 28 décembre 2026.**

> **Décision du 28 décembre 2026 : lot 6 abandonné.** Aucune API de traduction n'est retenue : pas de bouton « Traduire », pas de clé, aucun code lié. La traduction FR/EN reste manuelle. Ce document est conservé uniquement comme archive.

Aucun service n'est installé, aucun compte n'est créé, aucune clé n'est demandée. Ce comparatif servait à décider si le lot 6 était codé, et avec quel fournisseur.

## Ce dont ICT.RTV a besoin

- Traduire **FR → EN** (et **EN → FR**) : titres, extraits, corps d'article (mise en forme et liens conservés), légendes et textes alternatifs.
- Volume probable faible à modéré : quelques articles par mois ; le quota gratuit mensuel devrait suffire dans un premier temps (un article de 6 000 caractères × 10 articles/mois ≈ 60 000 caractères).
- **Clé et appels uniquement côté serveur** (jamais dans le bundle ni dans le navigateur).
- Ne pas traduire les noms propres ni « ICT.RTV » (glossaire et jetons de protection côté serveur, quel que soit le fournisseur).
- Résultat toujours marqué « À relire » et jamais publié sans validation humaine.
- Paiement et accès fiables depuis le Cameroun.

## Tableau comparatif

| Critère | Google Cloud Translation | DeepL API | LibreTranslate (auto-hébergé) |
|---|---|---|---|
| Nature | Service cloud (Basic / Advanced NMT, et LLM Adaptive) | Service cloud (API) | Logiciel libre à installer sur le serveur |
| Quota gratuit | **500 000 caractères/mois** (crédit de 10 $/mois) pour Basic et Advanced NMT | API Developer : **1 000 000 caractères au total** (pas par mois). API Free et API Pro ne sont **plus souscriptibles** | Pas de quota : coût nul au caractère |
| Tarif au-delà | **20 $ / 1 000 000 caractères** (Basic facturé par 1 000 000 octets) ; remises sur engagement ; LLM Adaptive 25 $/M en entrée + 25 $/M en sortie | API Growth : prix fixe mensuel ou annuel avec caractères inclus, plafond 50 M caractères/mois ; **montant non affiché dans la page consultée → à confirmer**. Enterprise sur devis | Coût du serveur uniquement (CPU/RAM) — hébergement à vérifier |
| Qualité FR↔EN | Bonne (NMT), très bonne avec LLM Adaptive | Réputée très bonne, surtout pour les nuances | Variable selon le modèle installé (souvent moins bon que Google/DeepL) |
| Accès depuis le Cameroun | Possible techniquement ; nécessite un compte de facturation Google Cloud avec moyen de paiement accepté (carte internationale) — **non testé depuis le Cameroun** | La page `deepl.com/en/pro-api` affiche pour le Cameroun des offres au tarif consommateur en USD (Individual 8,74 $/mois en annuel, 300 000 car./mois ; Team 28,74 $/utilisateur/mois en annuel) ; ces offres ne sont pas l'API et le montant API Growth reste à confirmer — **paiement non testé** | Aucune dépendance externe : accessible dès que le serveur l'est |
| Intégration sur notre serveur | API REST simple (un appel HTTP par texte ou lot), clé en variable d'environnement, réponse JSON ; aucun SDK indispensable | API REST simple (clé en en-tête), réponse JSON ; SDK officiel disponible | API REST auto-hébergée ; nécessite de lancer un service et charger un modèle de langue |
| Contraintes serveur | Aucune sur le conteneur actuel | Aucune sur le conteneur actuel | **Podman/cPanel : lancer un second service n'est pas vérifié** ; modèle à télécharger (plusieurs centaines de Mo) ; RAM et temps de démarrage à prévoir |
| Données envoyées à un tiers | Oui (textes des articles) | Oui (textes des articles) | Non, tout reste sur le serveur |
| Limite de débit / coût maîtrisé | Quota mensuel et plafond de dépense configurables dans Google Cloud ; limite de débit côté serveur ICT.RTV en plus | Limite de caractères du forfait ; limite de débit côté serveur ICT.RTV à ajouter | Limite de débit côté serveur ICT.RTV à ajouter |
| Risque | Dépendance à un tiers, facturation en USD | Prix API Growth inconnu à ce stade, offres API Free/Pro retirées | Qualité moindre, maintenance d'un service supplémentaire, faisabilité serveur incertaine |

## Sources consultées (28/12/2026)

- Google Cloud Translation — `cloud.google.com/translate/pricing` : Basic et Advanced NMT, 500 000 caractères/mois gratuits (crédit 10 $/mois), puis 20 $/1 000 000 de caractères ; LLM Adaptive 25 $/M en entrée + 25 $/M en sortie ; remises sur engagement.
- DeepL — `support.deepl.com`, article « DeepL API plans » (mis à jour le 02/10/2026) : API Free et API Pro plus souscriptibles ; API Developer gratuite limitée à 1 000 000 de caractères au total ; API Growth à prix fixe avec plafond 50 M caractères/mois ; Enterprise sur devis. Page `deepl.com/en/pro-api` consultée avec le Cameroun : offres consommateurs en USD (Individual 8,74 $/mois annuel, 300 000 car./mois ; Team 28,74 $/utilisateur/mois annuel).
- LibreTranslate — dépôt GitHub du projet (logiciel libre, auto-hébergement) ; la faisabilité d'un service supplémentaire dans l'environnement cPanel/Podman actuel **n'a pas été vérifiée**.

## Recommandation (à valider)

1. **Google Cloud Translation (Basic ou Advanced NMT)** — premier choix si un compte de facturation Google Cloud avec un moyen de paiement utilisable depuis le Cameroun peut être ouvert : 500 000 caractères/mois gratuits (large pour le volume prévu), 20 $/1 M au-delà, API simple, plafond de dépense et quota configurables. Le coût annuel resterait vraisemblablement nul ou très faible.
2. **LibreTranslate** — solution de repli si ICT.RTV préfère qu'aucun texte ne parte chez un tiers et si un test sur le serveur confirme que le service peut tourner (RAM, Podman). Qualité à vérifier sur un article témoin avant de s'engager.
3. **DeepL** — à ne retenir que si le montant exact de l'API Growth et un moyen de paiement depuis le Cameroun sont confirmés ; sinon écarter.

Si aucune de ces options n'est retenue (pas de moyen de paiement, pas d'hébergement possible), **le lot 6 est laissé de côté** et la traduction reste manuelle comme aujourd'hui.

## Ce qui sera fait si le lot 6 est validé

- Clé stockée uniquement en variable d'environnement côté serveur (`TRANSLATE_PROVIDER`, `TRANSLATE_API_KEY`), jamais dans le bundle ni renvoyée aux navigateurs.
- Bouton « Traduire » dans l'éditeur : préremplit la langue cible (titre, extrait, corps avec mise en forme et liens, légendes, alt), marque les champs「À relire」.
- Glossaire des noms propres et de « ICT.RTV » protégés par jetons avant l'appel, restaurés après.
- Aucun remplacement d'un texte saisi ou modifié à la main sans confirmation explicite.
- Publication bloquée tant qu'un champ traduit est encore marqué « À relire ».
- Limite de débit et limite de taille côté serveur ; journalisation sans secret ; tests avec un fournisseur simulé (pas d'appel payant en test).

## Questions à trancher

1. Retenez-vous **Google Cloud Translation** (recommandé), **LibreTranslate**, DeepL, ou **le report du lot 6** ?
2. Si Google est retenu : un compte de facturation Google Cloud avec paiement depuis le Cameroun est-il possible ?
3. Si LibreTranslate est envisagé : acceptez-vous un test de faisabilité sur le serveur avant de coder ?
