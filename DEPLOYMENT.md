# Deploying ICT.RTV

One Node.js process serves everything: the public site, `/admin` and the `/api`. It stores content in a SQLite file and uploaded photos and videos on disk, so the host **must give the app a persistent disk**. Serverless or static-only hosts (Vercel, Netlify, GitHub Pages) will not work: the database and uploads would be wiped.

Good fits: a VPS (any Linux server), Render (with a Disk), Railway (with a Volume), Fly.io (with a Volume), or any Docker host.

## Requirements
- Node.js **22 LTS** (22.9 or newer)
- A persistent folder for `data/` (database) and `uploads/` (media)
- HTTPS in front of the app (the host's proxy, Caddy or Nginx)

## Commands
| Step | Command |
|---|---|
| Install | `npm ci` |
| Build | `npm run build` |
| Start | `npm run start` |
| Create / reset an admin | `npm run admin:create` (or `npm run admin:create -- you@example.org "password"`) |

The build needs the dev packages (TypeScript, Vite), so install with `npm ci`, not `npm ci --omit=dev`.

## Environment variables (production)
| Variable | Production value | Purpose |
|---|---|---|
| `HOST` | `0.0.0.0` | Listen on all interfaces (the default `127.0.0.1` is unreachable from outside) |
| `PORT` | host's port, e.g. `3001` | Most hosts set this for you |
| `SITE_URL` | `https://your-domain` | Canonical URLs, sitemap, share previews |
| `COOKIE_SECURE` | `true` | Admin session cookie sent over HTTPS only |
| `DB_PATH` | a path on the persistent disk, e.g. `/var/data/ict.db` | SQLite database (created automatically) |
| `UPLOAD_DIR` | a path on the persistent disk, e.g. `/var/data/uploads` | Uploaded media |
| `MAX_UPLOAD_MB` | `100` | Upload size limit (1 to 500) |
| `TRUST_PROXY` | `1` behind Nginx/Caddy on the same machine, `true` for a single platform proxy | Lets the app read the visitor's real IP (rate limits) from `X-Forwarded-For`; leave empty when the app is exposed directly |

See `.env.example`. Never commit a real `.env`.

### Optional: quote/contact notifications
New requests are always stored in `/admin` › Demandes. To also receive them by e-mail, set `SMTP_HOST` (e.g. `mail.your-domain.tld`), `SMTP_PORT` (`587`, or `465` with `SMTP_SECURE=true`), `SMTP_USER` (full mailbox address), `SMTP_PASS`, and optionally `NOTIFY_FROM`, `NOTIFY_TO`. The default recipient is the `/admin` › Réglages field « E-mail de notification des devis et messages ». WhatsApp (optional, via CallMeBot): `CALLMEBOT_PHONE` and `CALLMEBOT_APIKEY`. Discord (optional): `DISCORD_WEBHOOK_DEVIS` posts each new quote request as an embed in the matching Discord channel; the URL can also be stored server-side in the `settings` table (key `discord_webhook_devis`) so it never appears in the code or in public API responses. Test the setup with the « Envoyer un e-mail de test » button in Réglages.

## First start
1. Deploy, then open a shell on the server (or the host's console) in the app folder.
2. Run `npm run admin:create` with the same environment variables as the app, so the admin is written to the right database. Note the recovery key it prints.
3. Open `https://your-domain/admin` and sign in.

## Option A: Docker (any host)
```
docker build -t ict-rtv .
docker run -d --name ict-rtv -p 3001:3001 \
  -e SITE_URL=https://your-domain -e COOKIE_SECURE=true \
  -v ict-data:/app/data -v ict-uploads:/app/uploads ict-rtv
docker exec -it ict-rtv npm run admin:create
```

## Option B: Render
- New Web Service from this repository, runtime Node.
- Build command: `npm ci && npm run build`. Start command: `npm run start`.
- Add a Disk mounted at `/var/data`.
- Environment: `HOST=0.0.0.0`, `SITE_URL=https://…`, `COOKIE_SECURE=true`, `DB_PATH=/var/data/ict.db`, `UPLOAD_DIR=/var/data/uploads`, `NODE_VERSION=22`.
- Create the admin from the service's Shell tab: `npm run admin:create`.

## Option C: VPS (Ubuntu)
```
git clone https://github.com/Yemel-art/ICT-RTV-website.git && cd ICT-RTV-website
npm ci && npm run build
cp .env.example .env   # then edit: HOST=0.0.0.0, SITE_URL, COOKIE_SECURE=true
npm run admin:create
npx pm2 start npm --name ict-rtv -- run start && npx pm2 save
```
Put Caddy or Nginx in front for HTTPS (proxy to `127.0.0.1:3001`).

## Speed
`npm run build` also writes compressed copies (`.br`, `.gz`) of the JavaScript and CSS, and the server sends them to browsers that accept them (JS about 435 KB to 127 KB). Hashed files in `dist/assets/` are cached by browsers for a year, uploads for a week. The ~150 MB `node_modules` folder is only the build tools on your computer; it is never uploaded.

## Updating
`git pull && npm ci && npm run build`, then restart the app. Content in `data/` and `uploads/` is kept.

## Backups
Copy the database file (`DB_PATH`) and the uploads folder (`UPLOAD_DIR`) regularly. Those two hold everything edited in `/admin`.
