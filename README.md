# ICT.RTV — site and administration

React 18 + TypeScript (Vite, GSAP) front end; Node + Fastify 5 + SQLite back end. One server serves the public site, `/admin` and the API. Images are cleaned with **sharp**; articles are edited with **TipTap**. Videos and audios are no longer hosted on the server: they are published on **YouTube** (player `youtube-nocookie.com`, loaded only on click).

## Run it on your PC (quick start, no hosting needed)
1. Install **Node.js 22 LTS** from https://nodejs.org (the version this was tested with). Accept the default options.
2. Unzip the project to a folder, for example `C:\ict-rtv`.
3. **Windows, easiest:** double-click `start-local.bat`. First time it installs everything, asks you for an admin email and a password (10+ characters), builds the site and starts it.
   **Any system, in a terminal opened in the project folder:**
   ```
   npm install
   npm run admin:create      (type your email, then a password of 10+ characters)
   npm run local
   ```
4. Open **http://localhost:3001** (public site) and **http://localhost:3001/admin** (administration).
5. Stop with `Ctrl+C`. Next time, run `npm run local` (or double-click `start-local.bat`) again. Your content stays in the `data/` and `uploads/` folders (back them up by copying them).

Notes: `npm run local` rebuilds the site each time (a few seconds). No `.env` file is needed locally. If port 3001 is busy, create `.env` with `PORT=3002`. If `npm install` fails on `better-sqlite3`, you are probably not on Node 22 LTS. `start-local.bat` was written for Windows.

## Requirements
Node.js 22.9 or newer (uses `--env-file-if-exists`). Python is only needed for the optional Playwright/API test scripts in `docs/refonte/`.

## Development mode (optional)
1. `npm install`
2. (optional) `cp .env.example .env`
3. `npm run admin:create` (prompts; or `npm run admin:create -- you@example.org "password"`; run again to change the password)
4. Terminal 1: `npm run server` (API, port 3001). Terminal 2: `npm run dev` (site, http://localhost:5173, `/api` and `/uploads` are proxied).
5. Open `/admin`.

## Production and Docker
Full guide (hosts, Docker, env vars, first admin): see [DEPLOYMENT.md](DEPLOYMENT.md).

`npm run build` then `npm run start`. Set `COOKIE_SECURE=true` (HTTPS only), `SITE_URL` to the real domain and `HOST=0.0.0.0` if needed. Put it behind HTTPS. The `Dockerfile` is based on `node:22-bookworm-slim`, installs `python3 make g++` (for better-sqlite3) and **no ffmpeg** (videos/audios are not processed or hosted), copies the app, builds it and exposes port 3001 with volumes on `/app/data` and `/app/uploads`.

**Backups:** before any update, back up `data/ict.db` with SQLite's online backup (`.backup`, coherent even with WAL) and archive `uploads/`. Migrations run automatically and idempotently at startup (`schema_migrations`: `l2_media`, `l4_workflow`, etc.); restoring the database and `uploads/` from the backup rolls everything back.

### Environment variables
| Variable | Default | Purpose |
|---|---|---|
| PORT | 3001 | Server port |
| HOST | 127.0.0.1 | Listen address |
| SITE_URL | http://localhost:3001 | Canonical URLs, sitemap, share previews |
| DB_PATH | data/ict.db | SQLite file (schema created and migrated automatically) |
| UPLOAD_DIR | uploads | Public cleaned media directory (`/uploads/…`) |
| UPLOAD_TMP_DIR | `<UPLOAD_DIR>/../.upload-tmp` | Private temporary directory for incoming files (never served) |
| MAX_UPLOAD_MB | 100 | Upload size limit (1–500) |
| MAX_IMAGE_PIXELS | 50000000 | Maximum image pixels accepted by sharp |
| COOKIE_SECURE | false | `true` in production (HTTPS-only session cookie) |
| TRUST_PROXY | false | Number of reverse proxies (`1`) or `true` so rate limits see the real visitor IP |
| PREVIEW_NOINDEX | false | `1` adds `noindex` everywhere (preview deployments) |
| GA4_MEASUREMENT_ID | — | Optional `G-…` ID; analytics loads only after consent |

The Google Search Console verification meta tag is in `index.html` (`<head>`, before `<body>`) and is kept on every served page (home SSR FR/EN, `/admin`, 404).

## The public site and how it works

The site is a bilingual **web media** (ICT University, Yaoundé) served from one Fastify server, with **French and English URLs** (`/fr/...`, `/en/...`; switching language keeps the same page and article slug).

### Pages
| Page | FR / EN address | What it shows |
|---|---|---|
| Accueil / Home | `/fr`, `/en` | Full-screen split **Créatifs / Média** (hover or tap to widen a side, arrow to switch, optional YouTube background loaded on click), then "ICT.RTV at a glance" (partner marquee, short presentation, social networks, key facts) and the footer with contact and all pages |
| Créatifs / Creatives | `/fr/production`, `/en/production` (+ service detail pages `/<service>`) | Creative studio page: hero, five services (audiovisual, digital, graphic design & branding, web design & development, creative solutions), portfolio, event coverage, packs and pricing, quote calls to action |
| Services médias / Media services | `/fr/services-medias`, `/en/media-services` | Event photo/video/live-streaming packages with starting prices in FCFA and quote links per category |
| Média / Media | `/fr/media`, `/en/media` | Hero + six scroll chapters: Programmes, Émissions, Ce qui se passe maintenant (events + news ticker), Podcasts (featured player + list), Moments (photo marquee), Équipe + figures |
| À propos / About | `/fr/a-propos`, `/en/about` | Presentation of ICT.RTV, photos, values and contacts |
| Actualités / News | `/fr/actualites`, `/en/news` (+ `/<slug>`) | Magazine-style list (category filters, À la une, En images, Dernières publications with "Voir plus", Les plus lus, Nos émissions) and reading page (author/date/reading time, share buttons, progress bar, cover credit, rich body, tags, sources, related articles, Continuer la lecture; EN page only when the English version is complete) |
| Auteurs / Authors | `/fr/auteurs/<slug>`, `/en/authors/<slug>` | Author profile and their published articles (Rédaction ICT.RTV or team members) |
| Événements / Events | `/fr/evenements`, `/en/events` (+ `/<slug>`) | Upcoming and past events (date, place, description, link, optional YouTube trailer) |
| Podcasts | `/fr/podcasts`, `/en/podcasts` | Episodes with cover image and YouTube player (loaded on click) or legacy hosted MP4 |
| Équipe / Team | `/fr/equipe`, `/en/team` | Team members (photo, role, biography, link) |
| Programmes / Radio | `/fr/radio`, `/en/radio` | Radio programmes (title, description, presenters, schedule, photo); no audio player |
| Émissions / Shows | `/fr/tv-emissions`, `/en/tv-shows` (+ `/<slug>`) | Show cards and show pages (description, photo, optional YouTube trailer, next show card) |
| Contact | `/fr/contact`, `/en/contact` | Official contact details, social links and contact form |
| Devis / Quote | `/fr/demande-de-devis`, `/en/quote-request` | Quote request form (service, event date, place, budget, preferred contact method, message) |
| Politique éditoriale / Editorial policy | `/fr/politique-editoriale`, `/en/editorial-policy` | Editorial policy text, served only when published and non-empty |
| Musique / Music | `/fr/musique`, `/en/music` | Reserved "coming soon" page (future phase) |

Visual content (hero photos, page photos, menu previews, home "Moments", etc.) comes from **photo slots** edited in the admin; until a slot is filled, an example photo, a borrowed photo or a numbered tile is shown. The site's black/chalk/violet design (Archivo, Chivo Mono, pure black `#000000`, violet `#7833D8`, lilac `#C29BFF`) is defined by the CSS tokens.

### Rendering and data flow
- **Server-side rendering (SSR)**: Fastify renders each public page to HTML using the same React components as the browser (`src/entry-server.tsx`), injects the critical CSS inline and a non-executable JSON block (`#ict-init`) with the data needed for the first render (slots, settings, items, chapters…). React then hydrates; route chunks are loaded lazily (`src/App.tsx`) and further navigation fetches the public API when needed.
- **Public API** (read-only, published snapshot only): `GET /api/items/:type`, `/api/items/:type/:slug`, `/api/authors/:slug`, `/api/slots`, `/api/settings`, `/api/editorial-policy`, `/api/prices`, `/api/production-content`, `/api/partners`, `/api/hero`. The only public write is `POST /api/items/news/:slug/view`, which increments the article's reading counter once per browser session (`sessionStorage`). Forms: `POST /api/quotes` (idempotency key, 10/min) and `POST /api/contact` (10/min) store requests in SQLite for the admin; no external e-mail service is used.
- **News payloads**: `#ict-init` and the public API carry a lightweight news list (no body, sources or SEO fields) on list pages; the article page adds the full current item plus the lightweight list. Reading counts live in the `news_views` table (created automatically at startup).
- **Only published content is public**: the admin works on a draft copy; publishing writes a live snapshot (`live_data / live_media_id / live_date / live_at`) which is the only thing read by the public API, SSR, sitemaps and RSS. Editing an online article never changes the public page until the revision is published.
- **Media**: images are served from `/uploads/` with a one-year immutable cache (new random name per upload, cleaned WebP + thumbnail); YouTube players use `youtube-nocookie.com` and are only created after a click; legacy hosted videos/audios remain readable if any exist.
- **Caching**: server-rendered pages are cached in memory with ETag/304 and brotli/gzip; the cache is dropped on every admin write; HTML is `no-cache`, hashed assets `/assets/` are immutable.

### Behaviour and accessibility
- **Animations** (GSAP/ScrollTrigger, Lenis smooth scroll, custom cursor, page wipes and thumbnail-to-hero morphs, Ken Burns on photos, reveal lines) are decorative; `prefers-reduced-motion` disables animations, autoplay and the scroll-linked dot background.
- The **dot-grid background** moves with the page scroll: WebGL wave on Accueil, Créatifs and Média; subtle lilac dotted layer with CSS parallax on other pages. Pole action buttons (Ouvrir Média / Ouvrir Créatifs and page hero actions) are violet with a glow and a slight attention animation.
- Keyboard-accessible navigation (Skip link, focus-visible outlines), semantic headings (one `h1` per page), alt text on images, `aria-current` on active links, reduced-motion support, and AA contrast (chalk on night 18.9:1, lilac on night 9.4:1, chalk on violet 5.8:1).
- **SEO**: per-page `<title>`, meta description, canonical, Open Graph/Twitter cards, JSON-LD (`Organization`, `WebSite`, `NewsArticle` with `wordCount` and `keywords`, `VideoObject` with youtube-nocookie embed, `Event`, `TVSeries`, `BreadcrumbList`), `hreflang` FR/EN only when the translation is complete, sitemaps (`/sitemap.xml`, `/news-sitemap.xml`), RSS feeds (`/fr/rss.xml`, `/en/rss.xml`), `robots.txt`, Google Search Console verification tag in `index.html`. Analytics (GA4) loads only after explicit consent.
- **Analytics consent banner** (`src/components/Consent.tsx`): no Google tag before acceptance.
- **Advertising (Google AdSense)**: the AdSense loader for `ca-pub-5960977716183080` is in `index.html` `<head>`, so it is present on every served page (SSR, `/admin`, 404). The CSP allows Google ad hosts, and `public/ads.txt` (served at `/ads.txt`) carries the authorised seller line. Ads are **manual units, only on Actualités / News pages**: `src/ads.ts` holds the `data-ad-slot` IDs (empty = placement disabled, nothing rendered), `src/components/AdSlot.tsx` renders one unit and pushes it once on the client. Two placements exist: between "En images" and "Dernières publications" on the list, and after the article body before tags/sources. Do not enable Auto ads in AdSense unless wanted site-wide.

### News and article pages (December 2026)
Fresh design in the ICT.RTV charte (black, Craie, Violet ICT flat fills, lilac labels, Archivo / Chivo Mono, dot grid), keeping the existing shell, URLs and SSR. The list follows the active category filter for its lead story, "En images" rail and "Les plus lus" ranking; published articles can be flagged **À la une** (lead) and **En images**. The article page shows reading time (200 words/min), share buttons (WhatsApp, Facebook, X, copy link), a top reading-progress line, tags, sources, "À lire aussi" and "Continuer la lecture". Screenshots below use local demo content.

| Actualités (1440) | Article (1440) |
|---|---|
| ![Actualités list, desktop](docs/refonte/actualites/shots/actualites-liste-1440.png) | ![Article page, desktop](docs/refonte/actualites/shots/article-1440.png) |

| Actualités (390) | Article (390) |
|---|---|
| <img src="docs/refonte/actualites/shots/actualites-liste-390.png" width="390" alt="Actualités list, mobile"> | <img src="docs/refonte/actualites/shots/article-390.png" width="390" alt="Article page, mobile"> |

| English list | Author page | Admin dashboard | Editor layout options |
|---|---|---|---|
| ![English news list](docs/refonte/actualites/shots/actualites-liste-en-1440.png) | ![Author page](docs/refonte/actualites/shots/auteur-1440.png) | ![Admin dashboard](docs/refonte/actualites/shots/admin-tableau-de-bord-1440.png) | ![Editor](docs/refonte/actualites/shots/admin-article-mise-en-page-1440.png) |

All captures: `docs/refonte/actualites/shots/` (also `article-en-1440.png` and `admin-redaction-1440.png`).

## Administration (`/admin`, in French)

Six entries in the sidebar: **Tableau de bord**, **Rédaction**, **Médiathèque**, **Pages du site**, **Demandes**, **Réglages**, plus **Mon compte / Voir le site / Se déconnecter** at the bottom. Global search with **Ctrl/Cmd+K**. Mobile layout: top bar + bottom bar (Tableau, Rédaction, Médias, Pages/Compte, Plus).

### Roles and validation workflow
- **Administrateur principal (`admin`)**: everything — publish, unpublish, request changes, delete published content, settings, pages/photos, prices, partners, accounts, quotes and messages. Existing accounts became `admin`.
- **Stagiaire (`intern`)**: creates and edits **their own** drafts, uploads images and edits metadata of **their own** files, requests publication, fixes and resubmits after a comment. No publishing, no unpublishing, no deletion of published content or other authors' content, no **Pages du site**, **Réglages**, **Demandes** (quotes/messages) or accounts. The server enforces the same rules on every route; private settings (`notify_email`) and other authors' drafts are never returned.
- Workflow: `draft → pending → published` or `pending → changes` (comment mandatory) `→ draft → …`. Editing an online article creates a **revision draft**; the public version (`live_data / live_media_id / live_date`) stays unchanged until published. Optimistic lock `rev` (409 on conflict). History (`item_history`) and activity log (`activity_log`) record who did what and when; last main administrator is protected.
- **FR is required, EN is optional** (manual translation). The EN page, EN hreflang and EN sitemap URL exist only when the English version is complete.

### Content (Rédaction)
- Tabs: Articles, Événements, Podcasts, Équipe, Statistiques, Programmes, Émissions. Full-text search, filters (status, category, author, date range for articles), sort (date, last modified, title), pagination — applied on the server.
- Articles list shows **À la une** / **En images** badges and the reading counter for each item. The dashboard **Actualités en ligne** card summarises online articles, lead, "En images" count, total readings and the four most-read articles.
- Other types keep their forms with the workflow actions (Modifier, Soumettre / Demander la publication, Publier, Demander des corrections, Dépublier, Supprimer, Historique).

### Article editor (TipTap, full-screen)
- Fixed toolbar: undo/redo; Normal, Heading 2, Heading 3, Quote; bold, italic, underline, clear formatting; bullet/numbered lists; link (add/edit/remove, validated); image; separator; align left/center; native spell-check toggle. **No tables, no strikethrough, no justify.**
- Title, excerpt, FR/EN language switch (manual), cover (media library or upload, 16:9 ≥ 1200 × 675 for news), sources, SEO title/description with counters and search preview, status checklist, history, desktop/mobile preview using the same `ArticleBody` component as the public site.
- News articles also have **Mise en page** (À la une / En images checkboxes), a comma-separated keywords field (up to 12 tags × 40 characters), and a read-only reading counter. This metadata is saved as a draft revision when editing a published article, like any other change.
- Autosave (working copy only), conflict detection (`rev`), leave warning, missing-fields list before submit/publish, Word/web paste cleaned, server-side HTML sanitising on save, publish and SSR. Old plain-text articles stay `text` and render exactly as before; editing them keeps their text unless the body is changed.

### Media library (Médiathèque)
- Folders (pages, content types, partners, events; admin can create/rename/delete), filterable tags, grid/list views, search (title, alt FR/EN, credit, tags, file name), type filter, sort, pagination.
- Multi-file import with per-file result (added / duplicate reused / refused with reason). Duplicates are detected by `sha256_original` / `sha256_stored` and reuse the existing file — no second upload.
- File sheet: preview, cleaned/historical badge, title, alt FR/EN, credit, folder, tags, metadata, **Used in** (slots, contents including article body `data-media-id`, settings, partners) and **Delete** (admin only, blocked with the usage list when used; existing videos/audios are never deleted).
- **Use in…** assigns an existing file to a site slot. The same media picker is used in **Pages du site** (choose/replace a photo without leaving the page) and in the article editor (cover and body images).

### Pages du site
- 15 public pages + **Menu du site**, with the real state of their texts and photos (58 photo slots counted once; hidden `home.hero.*` slots excluded). Detail per page: FR/EN URLs and preview links, text groups opening the existing forms (Settings, Policy, Creatives, Prices, Partners, content), photos, related contents.

### Demandes and Réglages
- **Demandes** (admin): quotes (status, details, delete) and contact messages (mark handled / reopen, delete).
- **Réglages** (admin): contact details and social links, editorial policy (FR/EN, publish flag), Créatifs texts, prices, partners; accounts are in **Mon compte** (add account with role admin/intern, display name, change role, remove, recovery keys, sessions).

## Images and videos
- **Images**: every upload goes through the server pipeline (`server/media.ts`): sharp converts to **WebP**, applies EXIF orientation, converts to sRGB, removes **all metadata (EXIF, GPS, device, dates, XMP, IPTC, ICC)** and creates a server-side thumbnail (≤ 800 px). Transparency is kept. Originals stay in the private temp directory and are never served. Credit is stored in the database only (`media_assets.credit`).
- **Videos and audios are not hosted**: uploads are refused with « Publiez sur YouTube et collez le lien. ». Paste a YouTube link in Podcasts, Émissions, Événements or the home split cards; links are validated on the client and server. The player uses `youtube-nocookie.com` and is only loaded on click. Existing video/audio files (if any) are kept and remain readable.
- **Classify existing files**: `npm run media:classify` (dry-run report) / `npm run media:classify -- --apply` (sets `folder_id` only; never changes paths or links).

## Structure
`src/` pages and components · `src/lib/sanitize.ts` shared HTML sanitiser · `src/i18n/` routes and fixed texts (EN/FR) · `src/admin/` admin shell (`Admin`, `Dashboard`, `Redaction`, `Editor`, `Media`, `Pages`, `Requests`, `SearchPalette`, settings screens) · `server/` API (`index.ts`), database/migrations (`db.ts`, `schema.sql`), media pipeline (`media.ts`), auth/roles (`auth.ts`, `authz.ts`), workflow validation (`workflow.ts`), SEO (`seo.ts`), editorial helpers (`editorial.ts`), media classification script (`classify-media.ts`) · `public/brand/` supplied logos · `docs/refonte/` lot reports, captures and automated tests · `docs/` design system, media slots, SEO, test report, final verification.

## Tests
- `npm run build` runs TypeScript (`tsc`) and builds the client + SSR bundles. `npx tsc` type-checks the front end only.
- Automated suites from the admin redesign live in `docs/refonte/lot*/tests/` and `docs/refonte/final/tests/`: API tests (`test_lot1.mjs`, `test_lot2.mjs`, `test_lot3a.mjs`, `test_lot4.mjs`, `test_lot5.mjs`, `final_smoke.py`) and browser tests (`test_lot1_ui.py` … `test_lot5_ui.py`, `test_youtube.py`, `test_public_fixes.py`). Each folder keeps its result file; see [docs/refonte/VERIFICATION-FINALE.md](docs/refonte/VERIFICATION-FINALE.md). A smoke test run is also kept on a copy of the production database and uploads (49 checks).
- `npm run smoke` (legacy shell script) requires bash and Python.

## Fixed vs editable
Editable in `/admin`: contents, contact details, editorial policy, Créatifs texts, prices, partners, images, folders/tags, accounts. Fixed in code: logo, page titles/hooks, layouts, animations, interface texts, the YouTube-only policy for videos/audios.

## Documentation
- [docs/REFONTE-ADMIN.md](docs/REFONTE-ADMIN.md) — audit, plan and specification of the admin redesign.
- [docs/refonte/VERIFICATION-FINALE.md](docs/refonte/VERIFICATION-FINALE.md) — final verification, tests and production-copy smoke test.
- [docs/refonte/lot1/LOT-1.md](docs/refonte/lot1/LOT-1.md), [lot2](docs/refonte/lot2/LOT-2.md), [lot3a](docs/refonte/lot3a/LOT-3A.md), [lot4](docs/refonte/lot4/LOT-4.md), [lot5](docs/refonte/lot5/LOT-5.md), [YouTube change](docs/refonte/youtube/CHANGEMENT-YOUTUBE.md).
- News and article redesign captures: [docs/refonte/actualites/shots/](docs/refonte/actualites/shots/).
- [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md), [docs/MEDIA-SLOTS.md](docs/MEDIA-SLOTS.md), [docs/SEO-DISCOVER.md](docs/SEO-DISCOVER.md), [DEPLOYMENT.md](DEPLOYMENT.md).
