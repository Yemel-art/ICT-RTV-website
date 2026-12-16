# ICT.RTV — site and administration

React + TypeScript (Vite, GSAP) front end; Node + Fastify + SQLite back end. One server serves the site, `/admin` and the API.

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

Notes: `npm run local` rebuilds the site each time (a few seconds). No `.env` file is needed locally. If port 3001 is busy, create `.env` with `PORT=3002`. If `npm install` fails on `better-sqlite3`, you are probably not on Node 22 LTS. `npm run smoke` needs bash and Python (optional, for developers). `start-local.bat` was written for Windows but not tested on Windows.

## Requirements
Node.js 22.9 or newer (uses `--env-file-if-exists`). Python is only needed for `npm run smoke`.

## Development mode (optional)
1. `npm install`
2. (optional) `cp .env.example .env`
3. `npm run admin:create` (prompts; or `npm run admin:create -- you@example.org "password"`; run again to change the password)
4. Terminal 1: `npm run server` (API, port 3001). Terminal 2: `npm run dev` (site, http://localhost:5173, `/api` and `/uploads` are proxied).
5. Open `/admin`.

## Production
Full guide (hosts, Docker, env vars, first admin): see [DEPLOYMENT.md](DEPLOYMENT.md).

`npm run build` then `npm run start`. Set `COOKIE_SECURE=true` (HTTPS only), `SITE_URL` to the real domain and `HOST=0.0.0.0` if needed. Put it behind HTTPS (cookies are `secure` when `NODE_ENV=production`). Back up `data/` (database) and `uploads/` (media).

## Environment variables
| Variable | Default | Purpose |
|---|---|---|
| PORT | 3001 | Server port |
| HOST | 127.0.0.1 | Listen address |
| SITE_URL | http://localhost:3001 | Canonical URLs, sitemap, share previews |
| DB_PATH | data/ict.db | SQLite file (schema created automatically) |
| UPLOAD_DIR | uploads | Uploaded media |
| MAX_UPLOAD_MB | 100 | Upload size limit |

## Admin guide (`/admin`, in French)
- **Demandes de devis**: open a request, set status (pending / reviewed / completed), delete (two-step confirmation).
- **Messages**: contact form submissions.
- **Actualités, Événements, Podcasts, Équipe, Émissions**: Add / edit. Switch FR/EN to edit each language. Tick *Publié* to show on the site (unticked = draft, hidden).
- **Coordonnées**: official email, phones, WhatsApp, social URLs (only http(s) accepted), private notification email. Empty fields are not shown.
- **Radio**: programmes (title, description, presenters, schedule, image). No audio player. Team, shows and radio display in creation order (oldest first).
- **Statistiques**: counters shown on the home page (label FR/EN, number, suffix, source). Nothing is shown until you publish one.
- **Tarifs**: 25 starting prices in full FCFA.
- **Photos et vidéos du site**: every image/video slot of the public site, each shown as the site shows it right now (your photo, or the example / borrowed photo / tile shown while empty), at its real shape, with where it appears and a "Voir sur le site" link. Choosing a file shows current and new side by side; nothing changes until "Confirmer le remplacement". Filter by page or by "empty only".
- **Mon compte**: change password, change login e-mail, create/replace the recovery key, add or remove other administrators, sign out other devices. Each change asks for the current password. Every password field has an eye button to show what you type.
- **Mot de passe oublié ?** (login page): e-mail + recovery key (clé de secours) + new password. No e-mail or outside service is used. The key works once; a new one is shown right after. Keys come from `npm run admin:create` or Mon compte. No key? On the computer that runs the site, run `npm run admin:create` again with the same e-mail (content and photos are kept).

## Media
Upload JPEG, PNG, WebP or MP4 inside any content item (type checked on file content, random file names). Enter the photo credit *before* choosing the file. Podcasts: YouTube link and/or uploaded MP4; for a thumbnail use an image + YouTube link. Replace by uploading another file, then Save.

## Structure
`src/` pages and components · `src/i18n/` routes and fixed texts (EN/FR) · `src/admin/` dashboard · `server/` API, SEO, schema · `public/brand/` supplied logos · `scripts/smoke.sh` API checks · `docs/` design system, media slots, test report.

## Tests
`npm run smoke` starts a temporary server and runs 42 end-to-end API checks. `npx tsc` type-checks the front end.

## Fixed vs editable
Editable in `/admin`: contents above, contact details, prices, media. Fixed in code: logo, page titles/hooks, layouts, animations, interface texts.
