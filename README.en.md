# ICT.RTV — the radio website

> 🇫🇷 Version française : [README.md](README.md)

**ICT.RTV** is the web media outlet of ICT University (Yaoundé): news, shows, podcasts, radio programmes, events, team, creative studio and media services. The site is **bilingual French / English** and speaks to students, the university community and the general public.

**Live:** https://ictuniversity.tv · **Administration:** https://ictuniversity.tv/admin

## What you find on the site

- **Home**: Créatifs / Média split world, ICT.RTV presentation, partners and social networks.
- **News**: magazine-style articles — “À la une”, “En images”, “Les plus lus”, categories, reading time, sharing, sources and related articles.
- **Media**: radio programmes, shows, podcasts, events, photo moments, team and key figures.
- **Creatives & Media services**: audiovisual and creative services, event coverage, packages and quote request.
- **Events, Podcasts, Team, Radio, Shows**: ICT.RTV content and life.
- **Contact and quote request**: forms to write to the newsroom or ask for a quote.

| News list | Article |
|---|---|
| ![News list](docs/refonte/actualites/shots/actualites-liste-1440.png) | ![Article](docs/refonte/actualites/shots/article-1440.png) |

## How it works

- **One site, two languages**: every page exists in French (`/fr/...`) and English (`/en/...`). The English version of a content is published only when it is complete.
- **Built-in administration**: contents, photos, texts, prices, partners and requests are managed from `/admin`. Editors prepare drafts; the main administrator publishes or requests changes.
- **News**: each article can be flagged “À la une” or “En images”; readings are counted and articles can be written in French then translated into English.
- **Images and videos**: uploaded photos are cleaned and optimised automatically. Videos and audios are published on YouTube and only load on click.
- **Advertising**: one Google AdSense unit is placed only on the News page and inside articles (no ads anywhere else).
- **Requests**: quotes and messages sent from the site land in `/admin › Demandes` and are notified by e-mail to the chosen recipient.
- **In short**: React + Fastify + SQLite, server-side rendering for a fast, responsive and accessible site; backups and automatic deployment in production.

## Run the site on a PC

1. Install **Node.js 22 LTS** (https://nodejs.org).
2. In the project folder: `npm install`, then `npm run admin:create` to create an administrator account.
3. Run `npm run local` (or double-click `start-local.bat` on Windows).
4. Open http://localhost:3001 and http://localhost:3001/admin.

## Administration in brief

Ten areas: **Tableau de bord**, **Tâches & projets**, **Rédaction**, **Présence**, **Rapports**, **Médiathèque**, **Équipe**, **Pages du site**, **Demandes**, **Réglages**.

- **Tâches & projets** (Tasks & projects): projects and productions by desk (editorial, video, design, communication), tasks as a Kanban board or a list (status, priority, assignee, due date, labels, Google Drive link), checklists and work comments. The direction creates, edits and archives projects; the whole team manages tasks.
- **Présence** (Presence): GitHub-style activity calendar (53 weeks), today’s status, declaration of offline activities (field reporting, interview, filming, editing, graphic design, research, meeting, other), recent contributions. CSV export and history recalculation are restricted to the direction.
- **Rapports** (Reports): three separate indicators over 7 or 30 days — active presence, regularity, productivity — with no overall score. Days use the local Africa/Douala date; automatic draft saving is not counted.
- **Équipe** (Team): directory by desk, role and Discord account; everyone edits their own profile, the direction can edit all members.

- **Rédaction**: articles, events, podcasts, team, programmes, shows and statistics, with drafts, validation and history.
- **Médiathèque**: optimised images, folders, tags and reuse of photos across the site.
- **Pages du site**: status of texts and photos for each page, with direct access to the forms.
- **Demandes**: quotes and contact messages received.
- **Réglages**: contact details, social networks, editorial policy, prices, partners, notifications and accounts.

## Updates and communication

Version history, release notes and ready-to-share WhatsApp messages are in **[RELEASES.md](RELEASES.md)** (French).

## Going further (technical)

- [DEPLOYMENT.md](DEPLOYMENT.md) — hosting, Docker, environment variables, backups.
- [docs/MEMOIRE-PROJET.md](docs/MEMOIRE-PROJET.md) — project memory: history, decisions, production configuration and next steps (French).
- [docs/](docs/) — design, SEO, admin redesign, tests and screenshots.
- `docs/refonte/actualites/shots/` and `docs/refonte/publicite/shots/` — site and ad placement screenshots.
