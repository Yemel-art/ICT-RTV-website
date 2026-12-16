# Test report (12 Dec 2026, updated 14 Dec 2026)
## 14 Dec 2026: hero video + show pages
- `npm run smoke`: 51/51 (added: hero video slot refuses an image, image slot refuses a video, video assigned and public with kind, show API by slug, show page SEO title + TVSeries data, unknown show 404, shows and events in the sitemap). The smoke script now stops its server properly (a leftover server made a second run fail).
- Chrome desktop 1440x900 and phone 390x844, 18/18: hero video plays and fades in, credit shown, pause/play button, video pauses off screen; 3 home show cards linked; home card, TV list and next-show card open the right show pages; title updates; trailer plays in place; FR page; unknown show message; reduced motion shows the still only; no horizontal overflow on phone (home, show page). axe: 0 new violations on the TV list and show pages (2 older ones on /en remain: Moments words mid-animation contrast, language link outside a landmark).
- Not verified: how the morph feels by eye (only that the View Transitions path is taken), Safari/Firefox, real footage, contrast of the slogan over very bright footage.

## Verified by running code
- `npm run smoke`: 42/42 API checks pass: quote and contact validation, duplicate-submission protection, login, wrong password, CSRF header, logout/session closing, login rate limit, upload type check (non-image refused), draft vs published visibility, unknown content type, settings validation and privacy, price validation, SEO tags (canonical, hreflang), 404 handling, sitemap, quote deletion, event detail + structured data, statistics, photo slots (list, auth, unknown slot, missing media, assign, public visibility, clear).
- `tsc` type-check and `vite build` succeed. Server starts with `--env-file`.
## Verified in a real browser (Chromium, desktop 1280x800 and phone 390x844)
15/15 checks pass: slogan on home; language switch keeps the page (events -> evenements) and the article slug; prices displayed (25); quote form shows validation errors, then a success message; article and event detail pages open; podcast plays in place (YouTube iframe, no modal/dialog); mobile menu opens, navigates and closes; no horizontal overflow on mobile (home, services); admin login, quote list and the 24 photo slots display. One console message (401) is the expected "am I logged in?" probe on /admin. Bug found and fixed during this pass: an old mobile-menu CSS rule hid the new menu.
Also verified in browser: 3D tilt applies on hover and resets, grain overlay present, About reveals complete, About has no horizontal overflow on phone.
Also verified in browser: TV & Shows, Events, Podcasts recomposed (show accents, large expanded dates, featured podcast plays in place); no horizontal overflow on phone for TV, Events, Podcasts, Home, Team, About; no page errors.
Accessibility (Chromium): axe-core WCAG 2.0/2.1/2.2 A+AA and best-practice rules on 16 pages (home EN/FR, about, radio, TV, news + article, events + detail, podcasts, music, team, services, quote, contact, admin login): 0 violations after fixing one (aria-label on a statistic figure). Keyboard: skip link, visible focus outlines, podcast start with Enter, gallery with arrow keys, form errors linked to fields, mobile menu open/Escape with focus return. Reduced motion: marquee stops, content stays visible.
Scripts: `scripts/axe-audit.py` and `scripts/browser-check.py` (need Playwright, a running server on port 3020 and seeded demo content; adapt the paths/credentials at the top).
Admin UI in browser (16/16, `scripts/admin-ui-check.py`): no duplicate tabs; photo-slot upload with credit, public page shows it, file served, removal; bilingual article created with image, published, visible on EN and FR news, article page; fake image refused with a clear message; unpublish hides it; delete asks for confirmation; quote status change; logout. Bugs found by this pass and fixed: duplicate 'Actualités' tab (old one showed nothing), logout button failed (empty JSON body returned 400; fixed in the UI and the server, regression test added to the smoke script).
Radio page (programmes from admin, slit device): axe 0 violations, no overflow on phone, language switch keeps the page, smoke test covers the radio API.
## Not verified
Safari/Firefox and real devices; visual quality of animations (marquee speed, reveals, view transitions, drag gallery feel); real screen reader (NVDA/VoiceOver) pass; Lighthouse/performance; reduced-motion in the browser.
## Implemented
11 routes EN/FR (language switch keeps the page), home, services with editable prices, quote and contact forms, admin (quotes, messages, 5 content types, contact details, prices, media upload), public News/Events/Podcasts/Team/Shows/About, SEO, sitemap, robots.
## Known limitations / missing
- No real photos yet (slots are editable but empty); no asset register; no home hero image/video slot (hero has no image in the design yet).
- Notifications (email/WhatsApp) for new quotes: not sent (needs SMTP or WhatsApp Business details). Music: placeholder page only; Radio is managed from the admin but has no audio player (by design); no music-future admin fields UI (table `music_future` exists, unused).
- One media per content item (events: image or flyer, not both; MP4 podcast has no thumbnail). No pagination.
- Per-show art direction not built (only the accent colours). 3D depth = subtle mouse tilt on home gallery tiles only (no 3D on touch devices).
- Admin interface is French only. Sessions are stored in SQLite (survive restarts). Single server; no email password reset.
- Texts to review: French translations are drafts; page descriptions; tagline FR; conference "Pictures only" price (80,000 vs Videos 70,000); official name (ICT.RTV vs ICT-U.RTV).

## Film, cursor, intro (14 Dec 2026)
Checked in Chrome (Playwright, system Chrome) on the preview build with sample data:
- Desktop 1440×900: intro assembles the logo, shows the slogan and lifts after about 3.4s; it does not return with `?nointro`/later pages of the same session. Cursor: plain dot over text, ring over the Menu pill and service rows, "Open" over show cards, news and event photos, "Play" over the home podcast frame, "Drag" over the Moments rows. Dragging a Moments row moves it; clicking an event photo opens the event page. Background tone stepped Night → #150D22 (radio) → per-show tones (#1A0F2C … #200C18) → Night (now) → #1A0F2C (podcasts) → #120C1B (moments). Angle Mort show page settles on #1E0B0C; News returns to Night. Slow zoom running only on photos on screen. No page errors.
- Phone 390×844 (touch): intro plays, no custom cursor.
- Reduced motion: no intro, no cursor, no zoom, grain still.
