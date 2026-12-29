# ICT.RTV — website and administration

> 🇫🇷 Version française : [README.md](README.md)

**React 18 + TypeScript** front end (Vite, GSAP); **Node + Fastify 5 + SQLite** back end. One server serves the public site, `/admin` and the API. Images are cleaned with **sharp**; articles are edited with **TipTap**. Videos and audios are no longer hosted on the server: they are published on **YouTube** (player `youtube-nocookie.com`, loaded only on click).

## Contents
- [Run it on your PC](#run-it-on-your-pc-quick-start-no-hosting-needed)
- [Requirements](#requirements)
- [Development mode (optional)](#development-mode-optional)
- [Production, deployment and backups](#production-deployment-and-backups)
- [The public site and how it works](#the-public-site-and-how-it-works)
- [Google AdSense advertising (tutorial)](#google-adsense-advertising-tutorial)
- [News and article pages (December 2026)](#news-and-article-pages-december-2026)
- [Administration (`/admin`) — guide and tutorials](#administration-admin-in-french--guide-and-tutorials)
- [Images and videos](#images-and-videos)
- [Project structure](#structure)
- [Tests](#tests)
- [Fixed vs editable](#fixed-vs-editable)
- [Documentation](#documentation)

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

## Production, deployment and backups

Full guide (hosts, Docker, env vars, first admin): see [DEPLOYMENT.md](DEPLOYMENT.md).

`npm run build` then `npm run start`. Set `COOKIE_SECURE=true` (HTTPS only), `SITE_URL` to the real domain and `HOST=0.0.0.0` if needed. Put it behind HTTPS. The `Dockerfile` is based on `node:22-bookworm-slim`, installs `python3 make g++` (for better-sqlite3) and **no ffmpeg** (videos/audios are not processed or hosted), copies the app, builds it and exposes port 3001 with volumes on `/app/data` and `/app/uploads`.

### Updating the production site (tutorial)

In production, `https://ictuniversity.tv` runs in a **cPanel Web App** connected to the `main` branch of the GitHub repository. A `git push` to `main` automatically triggers the rebuild (`npm run build`) and restarts the application (observed in production: push then automatic redeploy within a few minutes).

1. **Back up before any update**: a coherent copy of the SQLite database (`.backup`, even with WAL) in `~/backups/` and an archive of `uploads/`. Example over SSH (replace `/path/to` with the actual app folder, the one containing `data/` and `uploads/`):
   ```
   mkdir -p ~/backups
   sqlite3 /path/to/data/ict.db ".backup '$HOME/backups/ict-$(date +%Y%m%d-%H%M%S).db'"
   tar czf ~/backups/uploads-$(date +%Y%m%d-%H%M%S).tar.gz -C /path/to uploads
   ```
2. **Test locally**: `npm run build`, start the server, check the changed pages (browser console, CSP, mobile overflow).
3. **Publish**: `git add …`, `git commit`, `git push` to `main`.
4. **Check the deployment**: open the production site (changed FR and EN pages + `/admin` + `/ads.txt`), check the deployed commit and that the console has no errors.
5. **Post-deployment backup**: redo both backups once the update is confirmed.

Database migrations run automatically and idempotently at startup (`schema_migrations`: `l2_media`, `l4_workflow`, etc.); restoring the database and `uploads/` from the backup rolls everything back.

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
| SMTP_HOST / SMTP_PORT / SMTP_SECURE | — / 587 / false | SMTP server for e-mail notifications of quotes and messages (e.g. `mail.ictuniversity.tv`; port 465 with `SMTP_SECURE=true`) |
| SMTP_USER / SMTP_PASS | — | Sending mailbox (full address) and SMTP password |
| NOTIFY_FROM / NOTIFY_TO | SMTP_USER / `notify_email` setting | Sender and recipient of notifications (recipient can also be set in `/admin` › Réglages) |
| CALLMEBOT_PHONE / CALLMEBOT_APIKEY | — | Optional: WhatsApp notification through CallMeBot (phone with country code + API key) |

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
| Équipe / Team | `/fr/equipe`, `/en/team` | Team members (photo, nickname shown large, full name in small text, role, biography, link) |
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
- **Advertising (Google AdSense)**: see the dedicated section below.

## Google AdSense advertising (tutorial)

The site uses **Google AdSense** with **manual units placed only on the Actualités / News pages**. Google never places ads on its own.

### What is in place

| Item | File / location | Purpose |
|---|---|---|
| AdSense loader | `index.html` `<head>` | Official script `adsbygoogle.js?client=ca-pub-5960977716183080`, present on **every** served page (public SSR, `/admin`, 404). Required by Google for the site check. Do not duplicate it in pages. |
| CSP | `server/index.ts` (`ADS_SCRIPT`, `ADS_CONNECT`, `ADS_FRAME`, `CSP`) | Allows Google Ads hosts (scripts, iframes, measurement calls) without opening the CSP to anything else. GA4 hosts remain gated by `GA_ID`; `youtube-nocookie.com` stays in `frame-src`. |
| `ads.txt` | `public/ads.txt` → served at `/ads.txt` | Authorised seller line: `google.com, pub-5960977716183080, DIRECT, f08c47fec0942fa0`. |
| Unit IDs | `src/ads.ts` (`ADS_CLIENT`, `AD_SLOTS`) | Client ID and `data-ad-slot` of the two placements. An empty `slot` disables the placement completely (no DOM, no `push`). |
| Component | `src/components/AdSlot.tsx` | Renders the `<ins class="adsbygoogle">` unit with a "Publicité" / "Advertisement" label and calls `adsbygoogle.push({})` **on the client only**, once per mount (so a fresh ad is requested whenever another article is opened through client-side navigation). |
| Styles | `src/styles/news.css` (`.ad-slot`, `.ad-label`, `.ap .ad-slot`) | Centred block, transparent background, discreet label matching the charte; full width inside the article. |

### The two placements

| Placement | `AD_SLOTS` key | AdSense unit | `data-ad-slot` | Position |
|---|---|---|---|---|
| News list | `newsList` | « actualité - liste » (Annonces display, responsive) | `8495313821` | Between "En images" and "Dernières publications", on `/fr/actualites` and `/en/news` |
| Article | `newsArticle` | « Actualité - article » (Annonces display, responsive) | `9106998397` | After the article body, before tags and sources |

No unit is rendered on the home page, Média, Créatifs, Podcasts, etc.

| News list + ad (1440) | Article + ad (1440) |
|---|---|
| ![Ad unit in the news list, desktop](docs/refonte/publicite/shots/actualites-liste-pub-1440.png) | ![Ad unit in an article, desktop](docs/refonte/publicite/shots/article-pub-1440.png) |

| News list + ad (390) | Article + ad (390) |
|---|---|
| <img src="docs/refonte/publicite/shots/actualites-liste-pub-390.png" width="390" alt="Ad unit in the news list, mobile"> | <img src="docs/refonte/publicite/shots/article-pub-390.png" width="390" alt="Ad unit in an article, mobile"> |

English list: `docs/refonte/publicite/shots/en-news-pub-1440.png`. The screenshots show the reserved placement with its "PUBLICITÉ" label; the white frame is the empty iframe returned by Google when no ad is served (local test). Once the account is approved and ads are active, they fill that space.

### Tutorial 1 — Create an AdSense unit and get its ID

1. In AdSense: **Ads → By ad unit → Create** (French UI: **Annonces → Par bloc d'annonces → Créer**).
2. Choose **Display ads** (recommended format for our placements), name the unit (for example `Actualités – liste` or `Actualité – article`), keep **Responsive**, then **Create**.
3. On the next screen, copy the HTML code. Only the `data-ad-slot="…"` ID matters to us (a number of about 10 digits), for example:
   ```html
   <ins class="adsbygoogle" data-ad-client="ca-pub-5960977716183080" data-ad-slot="8495313821" …></ins>
   ```
4. **Do not copy** the `<script async src="https://pagead2.googlesyndication.com/…">` (already in `index.html`) nor the AMP code (this site is not AMP).
5. Put the number into `src/ads.ts` (see tutorial 2).

### Tutorial 2 — Change, enable or disable a unit

Everything happens in `src/ads.ts`:

```ts
export const AD_SLOTS: { [k in 'newsList' | 'newsArticle']: Unit } = {
  newsList: { slot: '8495313821', format: 'auto' },     // « actualité - liste »
  newsArticle: { slot: '9106998397', format: 'auto' },  // « Actualité - article »
};
```

- **Change the unit**: replace `slot` with the new ID from AdSense.
- **Disable a placement**: set `slot: ''`. The component renders nothing (no empty space, no call to Google).
- **Test locally**: `npm run build`, `npm run start`, open `/fr/actualites` and an article; check the Network tab for requests to `pagead2.googlesyndication.com` and `googleads.g.doubleclick.net` with `slotname=…`, and that the console has no CSP error.
- **Deploy**: commit + `git push` to `main` (cPanel automatic redeploy), then check production: script in `<head>`, unit in the right place, `https://ictuniversity.tv/ads.txt` returns 200.

### Tutorial 3 — Add a new placement

1. First create the matching unit in AdSense (tutorial 1) and note its `data-ad-slot`.
2. In `src/ads.ts`: add the key to the `AD_SLOTS` type union and an entry `{ slot: '…', format: 'auto' }`.
3. In the relevant component (for example `src/News.tsx`), insert `<AdSlot name="myKey" lang={lang}/>` where you want it. On an article page whose slug changes without unmounting, add `key={a.slug}` so a new `adsbygoogle.push` runs for each article.
4. Check locally (correct size at 1440 and 390 px, no overflow), commit and push.
5. Update this README (placements table) and, if you go beyond the News pages, the documentation of the page concerned.

### Things to watch

- **Do not enable Auto ads** in AdSense: they would add ads across the whole site, including outside Actualités. Placement is controlled in code (`AdSlot`).
- **Account approval**: until Google approves the account and units serve ads, the placement stays reserved with the "Publicité" label (empty frame). This is expected.
- **Consent (EEA / UK)**: enable a consent message (CMP) in AdSense (**Privacy & messaging** / **Confidentialité et messages**). The current banner (`src/components/Consent.tsx`) only covers Google Analytics; the AdSense script loads immediately, as Google requires.
- **CSP**: if you add another ad network or an external CMP, add its domains to the CSP (`server/index.ts`), otherwise the browser will block them.

## News and article pages (December 2026)

Fresh design in the ICT.RTV charte (black, chalk, flat ICT Violet, lilac labels, Archivo / Chivo Mono, dot grid), keeping the existing shell, URLs and SSR. The list follows the active category filter for its lead story, the "En images" rail and the "Les plus lus" ranking; published articles can be flagged **À la une** (lead) and **En images**. The article page shows reading time (200 words/min), share buttons (WhatsApp, Facebook, X, copy link), a top reading-progress line, tags, sources, "À lire aussi" and "Continuer la lecture". The screenshots below use local demo content.

| News list (1440) | Article (1440) |
|---|---|
| ![News list, desktop](docs/refonte/actualites/shots/actualites-liste-1440.png) | ![Article page, desktop](docs/refonte/actualites/shots/article-1440.png) |

| News list (390) | Article (390) |
|---|---|
| <img src="docs/refonte/actualites/shots/actualites-liste-390.png" width="390" alt="News list, mobile"> | <img src="docs/refonte/actualites/shots/article-390.png" width="390" alt="Article page, mobile"> |

| English list | Author page | Admin dashboard | Editor layout options |
|---|---|---|---|
| ![English news list](docs/refonte/actualites/shots/actualites-liste-en-1440.png) | ![Author page](docs/refonte/actualites/shots/auteur-1440.png) | ![Admin dashboard](docs/refonte/actualites/shots/admin-tableau-de-bord-1440.png) | ![Editor](docs/refonte/actualites/shots/admin-article-mise-en-page-1440.png) |

All captures: `docs/refonte/actualites/shots/` (also `article-en-1440.png` and `admin-redaction-1440.png`). AdSense captures: `docs/refonte/publicite/shots/`.

## Administration (`/admin`, in French) — guide and tutorials

Six entries in the sidebar: **Tableau de bord**, **Rédaction**, **Médiathèque**, **Pages du site**, **Demandes**, **Réglages**, plus **Mon compte / Voir le site / Se déconnecter** at the bottom. Global search with **Ctrl/Cmd+K**. Mobile layout: top bar + bottom bar (Tableau, Rédaction, Médias, Pages/Compte, Plus).

### Roles and validation workflow

- **Administrateur principal (`admin`)**: everything — publish, unpublish, request changes, delete published content, settings, pages/photos, prices, partners, accounts, quotes and messages. Existing accounts became `admin`.
- **Stagiaire (`intern`)**: creates and edits **their own** drafts, uploads images and edits metadata of **their own** files, requests publication, fixes and resubmits after a comment. No publishing, no unpublishing, no deletion of published content or other authors' content, no **Pages du site**, **Réglages**, **Demandes** (quotes/messages) or accounts. The server enforces the same rules on every route; private settings (`notify_email`) and other authors' drafts are never returned.
- Workflow: `draft → pending → published` or `pending → changes` (comment mandatory) `→ draft → …`. Editing an online article creates a **revision draft**; the public version (`live_data / live_media_id / live_date`) stays unchanged until published. Optimistic lock `rev` (409 on conflict). History (`item_history`) and activity log (`activity_log`) record who did what and when; last main administrator is protected.
- **FR is required, EN is optional** (manual translation). The EN page, EN hreflang and EN sitemap URL exist only when the English version is complete.

### Tutorial — Publish a News article

1. Sign in at `/admin`, open **Rédaction** → **Articles** tab → create an article.
2. Fill in the **Titre (FR) required** and **Extrait (FR)**, then write the body in the editor (headings, lists, quotes, links, images, bold/italic/underline).
3. (Optional) Add the **English version** with the manual language switch; the EN page only appears if the EN title and body are complete.
4. Choose a **cover** from the media library or upload one (16:9, ≥ 1200 × 675 px for news), the alt text and the credit.
5. Add the **sources** (name, title, URL, date), the **SEO title/description** (counters and Google preview), and the **keywords** (up to 12, 40 characters each).
6. Under **Mise en page**, tick **À la une** (lead story at the top of the News page) and/or **En images** (shown in the "En images" rail, portrait format). The reading counter is displayed read-only.
7. **Enregistrer** (draft) then **Soumettre** (intern) or **Publier** (admin). Once published, the article and its ad (if any) appear on `/fr/actualites` (and `/en/news` if the EN version is complete).

| Rédaction (content list) | Editor — Layout options |
|---|---|
| ![Rédaction screen](docs/refonte/actualites/shots/admin-redaction-1440.png) | ![Article layout options](docs/refonte/actualites/shots/admin-article-mise-en-page-1440.png) |

### Content (Rédaction)

- Tabs: Articles, Événements, Podcasts, Équipe, Statistiques, Programmes, Émissions. Full-text search, filters (status, category, author, date range for articles), sort (date, last modified, title), pagination — applied on the server.
- Articles list shows **À la une** / **En images** badges and the reading counter for each item. The dashboard **Actualités en ligne** card summarises online articles, lead, "En images" count, total readings and the four most-read articles.
- Other types keep their forms with the workflow actions (Modifier, Soumettre / Demander la publication, Publier, Demander des corrections, Dépublier, Supprimer, Historique).

### Article editor (TipTap, full-screen)

- Fixed toolbar: undo/redo; Normal, Heading 2, Heading 3, Quote; bold, italic, underline, clear formatting; bullet/numbered lists; link (add/edit/remove, validated); image; separator; align left/center; native spell-check toggle. **No tables, no strikethrough, no justify.**
- Title, excerpt, FR/EN language switch (manual), cover (media library or upload, 16:9 ≥ 1200 × 675 for news), sources, SEO title/description with counters and search preview, missing-fields list, history, desktop/mobile preview using the same `ArticleBody` component as the public site.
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
- **Request notifications**: every new quote or message is stored under **Demandes** and can also be notified automatically by e-mail (SMTP, `nodemailer`) and/or WhatsApp (CallMeBot) once the matching environment variables are set (see [Environment variables](#environment-variables) and `.env.example`). The e-mail recipient is the **Réglages → E-mail de notification des devis et messages** setting (or `NOTIFY_TO`). An **Envoyer un e-mail de test** button in Réglages checks the configuration. Without configuration, requests remain visible only in `/admin` › Demandes.
- **Réglages** (admin): contact details and social links, editorial policy (FR/EN, publish flag), Créatifs texts, prices, partners; accounts are in **Mon compte** (add account with role admin/intern, display name, change role, remove, recovery keys, sessions).

## Images and videos

- **Images**: every upload goes through the server pipeline (`server/media.ts`): sharp converts to **WebP**, applies EXIF orientation, converts to sRGB, removes **all metadata (EXIF, GPS, device, dates, XMP, IPTC, ICC)** and creates a server-side thumbnail (≤ 800 px). Transparency is kept. Originals stay in the private temp directory and are never served. Credit is stored in the database only (`media_assets.credit`).
- **Videos and audios are not hosted**: uploads are refused with « Publiez sur YouTube et collez le lien. ». Paste a YouTube link in Podcasts, Émissions, Événements or the home split cards; links are validated on the client and server. The player uses `youtube-nocookie.com` and is only loaded on click. Existing video/audio files (if any) are kept and remain readable.
- **Classify existing files**: `npm run media:classify` (dry-run report) / `npm run media:classify -- --apply` (sets `folder_id` only; never changes paths or links).

## Structure

`src/` pages and components · `src/ads.ts` AdSense IDs · `src/components/AdSlot.tsx` ad unit · `src/lib/sanitize.ts` shared HTML sanitiser · `src/i18n/` routes and fixed texts (EN/FR) · `src/admin/` admin shell (`Admin`, `Dashboard`, `Redaction`, `Editor`, `Media`, `Pages`, `Requests`, `SearchPalette`, settings screens) · `server/` API (`index.ts`), database/migrations (`db.ts`, `schema.sql`), media pipeline (`media.ts`), auth/roles (`auth.ts`, `authz.ts`), workflow validation (`workflow.ts`), SEO (`seo.ts`), editorial helpers (`editorial.ts`), media classification script (`classify-media.ts`) · `public/brand/` supplied logos · `public/ads.txt` AdSense seller file · `docs/refonte/` lot reports, captures and automated tests · `docs/` design system, media slots, SEO, test report.

## Tests

- `npm run build` runs TypeScript (`tsc`) and builds the client + SSR bundles. `npx tsc` type-checks the front end only.
- Automated suites from the admin redesign live in `docs/refonte/lot*/tests/`: API tests (`test_lot1.mjs`, `test_lot2.mjs`, `test_lot3a.mjs`, `test_lot4.mjs`, `test_lot5.mjs`) and browser tests (`test_lot1_ui.py` … `test_lot5_ui.py`, `test_youtube.py`, `test_public_fixes.py`). Each folder keeps its result file; see also `docs/TEST-REPORT.md`.
- `npm run smoke` (legacy shell script) requires bash and Python.

## Fixed vs editable

Editable in `/admin`: contents, contact details, editorial policy, Créatifs texts, prices, partners, images, folders/tags, accounts. Fixed in code: logo, page titles/hooks, layouts, animations, interface texts, the YouTube-only policy for videos/audios, AdSense IDs and ad placements (`src/ads.ts`, `src/News.tsx`).

## Documentation

- [DEPLOYMENT.md](DEPLOYMENT.md) — hosting, Docker, environment variables, first admin.
- [docs/REFONTE-ADMIN.md](docs/REFONTE-ADMIN.md) — audit, plan and specification of the admin redesign.
- [docs/refonte/lot1/LOT-1.md](docs/refonte/lot1/LOT-1.md), [lot2](docs/refonte/lot2/LOT-2.md), [lot3a](docs/refonte/lot3a/LOT-3A.md), [lot4](docs/refonte/lot4/LOT-4.md), [lot5](docs/refonte/lot5/LOT-5.md), [YouTube change](docs/refonte/youtube/CHANGEMENT-YOUTUBE.md).
- News redesign captures: [docs/refonte/actualites/shots/](docs/refonte/actualites/shots/).
- AdSense captures: [docs/refonte/publicite/shots/](docs/refonte/publicite/shots/).
- [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md), [docs/MEDIA-SLOTS.md](docs/MEDIA-SLOTS.md), [docs/SEO-DISCOVER.md](docs/SEO-DISCOVER.md), [docs/TEST-REPORT.md](docs/TEST-REPORT.md), [docs/TRADUCTION-COMPARATIF.md](docs/TRADUCTION-COMPARATIF.md).
