import os, sys, time, shutil, subprocess, json, sqlite3, urllib.request, urllib.error, http.cookiejar
from pathlib import Path
from playwright.sync_api import sync_playwright

PROJ = Path(r'E:\site de la radio-admin')
OUT = PROJ / 'docs' / 'refonte' / 'youtube'
OUT.mkdir(parents=True, exist_ok=True)
RUN = Path(r'C:\Users\NICK-TECH\AppData\Local\Temp\opencode\lot3a\yt-run')
if RUN.exists(): shutil.rmtree(RUN)
(RUN / 'uploads').mkdir(parents=True)
(RUN / 'tmp').mkdir(parents=True)
FX = Path(r'C:\Users\NICK-TECH\AppData\Local\Temp\opencode\lot3a')
CHROME = r'C:\Users\NICK-TECH\AppData\Local\ms-playwright\chromium-1248\chrome-win64\chrome.exe'
PORT = 3994
BASE = f'http://127.0.0.1:{PORT}'
DB = RUN / 'ict.db'; UPL = RUN / 'uploads'; TMP = RUN / 'tmp'
PASS = 0; FAIL = 0; FAILS = []
def ok(cond, msg, extra=None):
    global PASS, FAIL
    if cond: PASS += 1; print('  ok  ' + msg)
    else: FAIL += 1; FAILS.append(msg); print('  FAIL ' + msg + ('' if extra is None else ' :: ' + str(extra)[:400]))

env = {**os.environ, 'DB_PATH': str(DB), 'UPLOAD_DIR': str(UPL), 'UPLOAD_TMP_DIR': str(TMP),
       'PORT': str(PORT), 'HOST': '127.0.0.1', 'MAX_UPLOAD_MB': '5', 'COOKIE_SECURE': 'false'}
pw = 'test-password-1234'
subprocess.run(['node', 'node_modules/tsx/dist/cli.mjs', 'server/create-admin.ts', 'admin@test.local', pw],
               cwd=str(PROJ), env=env, check=True, capture_output=True)
# Legacy video kept in uploads + media row (as if uploaded before the change)
shutil.copyfile(FX / 'compat.mp4', UPL / 'legacy-video.mp4')
db = sqlite3.connect(DB)
db.execute("INSERT INTO media_assets(kind,path,credit,is_placeholder,clean_version) VALUES('video','/uploads/legacy-video.mp4','Archive ICT',0,0)")
vid_id = db.execute('SELECT last_insert_rowid()').fetchone()[0]
db.commit(); db.close()

srv = subprocess.Popen(['node', 'node_modules/tsx/dist/cli.mjs', 'server/index.ts'], cwd=str(PROJ), env=env,
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
for _ in range(160):
    try: urllib.request.urlopen(BASE + '/api/items/news', timeout=1).read(); break
    except Exception: time.sleep(0.25)
else:
    print(srv.stdout.read().decode('utf-8', 'replace')[-3000:]); sys.exit('server not up')

def admin_api(cookie, method, path, body=None):
    req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Cookie': cookie, 'X-Requested-With': 'ict-admin', 'Content-Type': 'application/json'})
    try:
        r = urllib.request.urlopen(req); return r.status, json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b'{}')

cj = http.cookiejar.CookieJar(); op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
op.open(urllib.request.Request(BASE + '/api/admin/login', method='POST', data=json.dumps({'email': 'admin@test.local', 'password': pw}).encode(), headers={'Content-Type': 'application/json'}))
cookie = '; '.join(f'{c.name}={c.value}' for c in cj)
# Seed public content
admin_api(cookie, 'POST', '/api/admin/items/podcasts', {'published': True, 'date': '2026-12-23',
    'data': {'title': {'fr': 'Podcast YouTube', 'en': ''}, 'description': {'fr': 'Épisode publié sur YouTube.', 'en': ''}, 'video_url': 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'}})
admin_api(cookie, 'POST', '/api/admin/items/podcasts', {'published': True, 'date': '2026-12-22', 'mediaId': vid_id,
    'data': {'title': {'fr': 'Podcast ancienne vidéo', 'en': ''}, 'description': {'fr': 'Ancienne vidéo hébergée.', 'en': ''}}})
admin_api(cookie, 'POST', '/api/admin/items/events', {'published': True, 'date': '2026-12-24',
    'data': {'title': {'fr': 'Événement vidéo', 'en': ''}, 'description': {'fr': 'Avec bande-annonce YouTube.', 'en': ''}, 'location': 'Yaoundé', 'video_url': 'https://youtu.be/M7lc1UVf-VE'}})
admin_api(cookie, 'POST', '/api/admin/items/shows', {'published': True, 'date': '2026-12-24',
    'data': {'name': 'Émission test', 'description': {'fr': 'Émission avec bande-annonce.', 'en': ''}, 'video_url': 'https://youtu.be/M7lc1UVf-VE'}})
admin_api(cookie, 'PUT', '/api/admin/hero', {'side': 'media', 'url': 'https://youtu.be/dQw4w9WgXcQ'})
admin_api(cookie, 'PUT', '/api/admin/slots/home.hero.video', {'mediaId': vid_id})

def click_load_check(pg, url, label):
    reqs = []
    pg.on('request', lambda r: reqs.append(r.url))
    pg.goto(BASE + url, wait_until='networkidle')
    pg.wait_for_timeout(3200)  # laisse l'écran d'ouverture du site se terminer avant les captures
    ok(pg.locator('iframe').count() == 0, f'{label} : aucun iframe avant le clic')
    ok(pg.locator('video').count() == 0, f'{label} : aucune balise video avant le clic')
    ok(not any('youtube' in u and '/embed' in u for u in reqs), f'{label} : aucune requête vers le lecteur YouTube avant le clic', [u for u in reqs if 'youtube' in u and '/embed' in u])
    return reqs

logs = []
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    # ---------- Public: podcasts ----------
    ctx = b.new_context(viewport={'width': 1280, 'height': 900})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    click_load_check(pg, '/fr/podcasts', 'Podcasts')
    ok(pg.locator('.vid-play').count() >= 2, 'Podcasts : boutons de lecture présents (YouTube + ancienne vidéo)')
    pg.screenshot(path=str(OUT / 'podcasts-avant-clic-1280.png'))
    # click the YouTube play button (first player)
    pg.locator('.vid-play').first.click()
    pg.wait_for_selector('.vid iframe', timeout=8000)
    src = pg.locator('.vid iframe').first.get_attribute('src')
    ok(src.startswith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?'), 'Podcasts : clic => iframe youtube-nocookie (autoplay, lectures sur clic)', src)
    ok('autoplay=1' in src and 'enablejsapi=1' in src, 'Podcasts : iframe autoplay + API pour détecter les erreurs', src)
    pg.screenshot(path=str(OUT / 'podcasts-apres-clic-1280.png'))
    # legacy video player: second .vid with mp4
    leg = pg.locator('.vid').filter(has=pg.locator('video'))
    # the legacy play button is the one inside the item with title 'Podcast ancienne vidéo'
    art = pg.locator('article', has_text='Podcast ancienne vidéo')
    ok(art.locator('video').count() == 0, 'Podcasts : ancienne vidéo non chargée avant clic')
    art.locator('.vid-play').click()
    art.locator('video').wait_for(timeout=8000)
    vsrc = art.locator('video').get_attribute('src')
    ok(vsrc == '/uploads/legacy-video.mp4', 'Podcasts : clic sur l’ancienne vidéo => lecteur <video> /uploads/legacy-video.mp4 (toujours lisible)', vsrc)
    ok(art.locator('video').get_attribute('controls') is not None, 'Podcasts : lecteur natif avec contrôles')
    pg.wait_for_timeout(600)
    pg.screenshot(path=str(OUT / 'podcasts-ancienne-video-1280.png'))
    logs.append(('podcasts', errs))
    # ---------- Public: event + show ----------
    ctx2 = b.new_context(viewport={'width': 1280, 'height': 900})
    pg2 = ctx2.new_page()
    click_load_check(pg2, '/fr/evenements/evenement-video', 'Événement')
    ok(pg2.locator('.show-tr .vid-play').count() == 1, 'Événement : section bande-annonce avec bouton de lecture')
    pg2.locator('.show-tr .vid-play').click(); pg2.wait_for_selector('.show-tr iframe', timeout=8000)
    ok(pg2.locator('.show-tr iframe').get_attribute('src').startswith('https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?'), 'Événement : clic => lecteur youtube-nocookie')
    click_load_check(pg2, '/fr/tv-emissions/emission-test', 'Émission')
    ok(pg2.locator('.show-tr .vid-play').count() == 1, 'Émission : bande-annonce avec bouton de lecture')
    pg2.locator('.show-tr .vid-play').click(); pg2.wait_for_selector('.show-tr iframe', timeout=8000)
    ok(pg2.locator('.show-tr iframe').get_attribute('src').startswith('https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?'), 'Émission : clic => lecteur youtube-nocookie')
    ctx2.close()
    # ---------- Public: home split ----------
    ctx3 = b.new_context(viewport={'width': 1440, 'height': 900})
    pg3 = ctx3.new_page(); errs3 = []
    pg3.on('pageerror', lambda e: errs3.append(str(e)))
    reqs = click_load_check(pg3, '/fr', 'Accueil')
    ok(pg3.locator('.sp-vidbtn').count() == 1 and pg3.locator('.sp-vidbtn').is_visible(), 'Accueil : bouton « Lire la vidéo » visible sur le côté large (Média)')
    ok(pg3.locator('.sp-vidbtn').inner_text().strip().lower() == 'lire la vidéo', 'Accueil : libellé « Lire la vidéo » (capitales du style label)', pg3.locator('.sp-vidbtn').inner_text())
    pg3.screenshot(path=str(OUT / 'accueil-avant-clic-1440.png'))
    pg3.locator('.sp-vidbtn').click()
    pg3.wait_for_selector('.sp-yt.is-playing iframe', timeout=8000)
    ssrc = pg3.locator('.sp-yt iframe').get_attribute('src')
    ok(ssrc.startswith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?') and 'autoplay=1' in ssrc, 'Accueil : clic => iframe youtube-nocookie dans le côté Média', ssrc)
    ok(pg3.url.rstrip('/') == BASE + '/fr', 'Accueil : le clic sur « Lire la vidéo » n’ouvre pas la page Média', pg3.url)
    pg3.wait_for_timeout(500)
    pg3.screenshot(path=str(OUT / 'accueil-apres-clic-1440.png'))
    ok(pg3.locator('.sp-vidclose').is_visible(), 'Accueil : bouton « Fermer la vidéo » présent')
    pg3.locator('.sp-vidclose').click(); pg3.wait_for_timeout(300)
    ok(pg3.locator('.sp-yt').count() == 0, 'Accueil : « Fermer la vidéo » retire le lecteur (retour à la photo)')
    logs.append(('accueil', errs3))
    ctx3.close()
    # ---------- Mobile public ----------
    ctxm = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pgm = ctxm.new_page()
    pgm.goto(BASE + '/fr/podcasts', wait_until='networkidle')
    dims = pgm.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})')
    ok(dims['w'] <= dims['vw'], 'Podcasts mobile 390 : aucun débordement horizontal', dims)
    pgm.locator('.pod-feat .vid-play').click(); pgm.wait_for_selector('.pod-feat iframe', timeout=8000)
    ok(pgm.locator('.pod-feat iframe').get_attribute('src').startswith('https://www.youtube-nocookie.com/embed/'), 'Podcasts mobile : clic => lecteur youtube-nocookie')
    pgm.screenshot(path=str(OUT / 'podcasts-mobile-390.png'))
    ctxm.close()
    # ---------- Admin forms ----------
    ctxa = b.new_context(viewport={'width': 1440, 'height': 900})
    pga = ctxa.new_page(); errsa = []
    pga.on('pageerror', lambda e: errsa.append(str(e)))
    pga.goto(BASE + '/admin', wait_until='networkidle')
    pga.fill('#email', 'admin@test.local'); pga.fill('#password', pw); pga.click('button.block.btn')
    pga.wait_for_selector('.adm-snav', timeout=15000)
    pga.click('.adm-snav button:has-text("Rédaction")'); pga.wait_for_selector('.redaction')
    pga.click('.red-tabs button:has-text("Podcasts")'); pga.wait_for_selector('button:has-text("+ Ajouter")')
    pga.click('button:has-text("+ Ajouter")'); pga.wait_for_selector('#f-video_url')
    ok(pga.locator('#f-video_url').count() == 1, 'Admin Podcasts : champ « Lien YouTube (facultatif) » présent')
    acc = pga.locator('input[type=file]').get_attribute('accept')
    ok(acc == 'image/jpeg,image/png,image/webp' and 'video' not in acc, 'Admin Podcasts : envoi de fichier limité aux images (plus de vidéo)', acc)
    note = pga.locator('fieldset').inner_text()
    ok('Les vidéos ne sont plus hébergées sur le site' in note and 'Publiez sur YouTube' in note or 'publiez sur YouTube' in note, 'Admin Podcasts : note explique le refus des vidéos et le lien YouTube')
    # invalid link: inline error + save blocked
    pga.fill('#f-title', 'Essai lien'); pga.fill('#f-video_url', 'https://vimeo.com/123')
    pga.wait_for_timeout(200)
    ok(pga.locator('.f:has(#f-video_url) .err').count() == 1, 'Admin Podcasts : lien invalide signalé sous le champ (« Lien YouTube non reconnu. »)')
    pga.fill('#dt', '2026-12-28'); pga.click('button:has-text("Enregistrer")')
    pga.wait_for_timeout(500)
    ok(pga.locator('.err[role=alert]').count() >= 1 and 'Lien YouTube non reconnu' in pga.locator('.err[role=alert]').first.inner_text(), 'Admin Podcasts : enregistrement bloqué avec lien invalide')
    pga.screenshot(path=str(OUT / 'admin-podcast-lien-invalide-1440.png'))
    pub_before = json.loads(urllib.request.urlopen(BASE + '/api/items/podcasts').read())
    ok(not any((i.get('data', {}).get('title', {}).get('fr') == 'Essai lien') for i in pub_before), 'Admin Podcasts : aucun contenu créé avec le lien invalide')
    # valid link: saved
    pga.fill('#f-video_url', 'https://youtu.be/aqz-KE-bpKQ'); pga.wait_for_timeout(200)
    ok(pga.locator('.f:has(#f-video_url) .err').count() == 0, 'Admin Podcasts : lien valide accepté (erreur disparue)')
    pga.click('button:has-text("Enregistrer")')
    pga.wait_for_selector('.item-row:has-text("Essai lien")', timeout=15000)
    ok(pga.locator('.item-row:has-text("Essai lien")').count() == 1, 'Admin Podcasts : contenu enregistré avec lien YouTube valide')
    pga.click('.red-tabs button:has-text("Événements")'); pga.wait_for_selector('button:has-text("+ Ajouter")'); pga.click('button:has-text("+ Ajouter")')
    pga.wait_for_selector('#f-video_url')
    ok(pga.locator('#f-video_url').count() == 1, 'Admin Événements : champ « Lien YouTube (facultatif) » présent')
    pga.click('.red-tabs button:has-text("Émissions")'); pga.wait_for_selector('button:has-text("+ Ajouter")'); pga.click('button:has-text("+ Ajouter")')
    pga.wait_for_selector('#f-video_url')
    ok(pga.locator('#f-video_url').count() == 1, 'Admin Émissions : champ « Lien YouTube » présent')
    # Slots: split card YouTube field + archive video read-only
    pga.click('.adm-snav button:has-text("Pages du site")'); pga.wait_for_selector('.pages-adm')
    pga.get_by_role('button', name='Photos et vidéos du site').click(); pga.wait_for_selector('.slots')
    pga.wait_for_selector('#slot-split\\.media .slot-yt', timeout=10000)
    card = pga.locator('#slot-split\\.media')
    ok(card.locator('.slot-yt').count() == 1, 'Admin Photos : carte Média avec champ « Lien YouTube » (split)')
    ok('ne se charge qu’au clic' in card.inner_text() or 'n’est chargé qu’au clic' in card.inner_text(), 'Admin Photos : note explique le chargement du lecteur au clic (youtube-nocookie)')
    ok(card.locator('.slot-yt input[type=file]').count() == 0, 'Admin Photos : pas d’envoi vidéo sur cette carte')
    # change link to invalid and check error from client
    card.locator('#yt-media').fill('https://example.com/abc'); pga.wait_for_timeout(200)
    ok(card.locator('.err').count() >= 1 and 'Lien YouTube non reconnu' in card.locator('.err').first.inner_text(), 'Admin Photos : lien invalide refusé sous le champ')
    pga.screenshot(path=str(OUT / 'admin-photos-accueil-youtube-1440.png'))
    # archive video slot is read-only, existing video displayed
    pga.locator('details summary').click(); pga.wait_for_selector('#slot-home\\.hero\\.video')
    arch = pga.locator('#slot-home\\.hero\\.video')
    ok('Les vidéos ne sont plus hébergées' in arch.inner_text(), 'Admin Photos : emplacement vidéo archive explique le changement')
    ok(arch.locator('input[type=file]').count() == 0, 'Admin Photos : archive vidéo sans envoi de fichier')
    ok(arch.locator('video[src="/uploads/legacy-video.mp4"]').count() == 1, 'Admin Photos : ancienne vidéo toujours visible dans l’archive')
    pga.screenshot(path=str(OUT / 'admin-photos-archive-video-1440.png'))
    logs.append(('admin', errsa)); ctxa.close()
    # Mobile admin podcast form
    ctxam = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pgam = ctxam.new_page()
    pgam.goto(BASE + '/admin', wait_until='networkidle')
    pgam.fill('#email', 'admin@test.local'); pgam.fill('#password', pw); pgam.click('button.block.btn')
    pgam.wait_for_selector('.adm-shell', timeout=15000); pgam.wait_for_timeout(500)
    pgam.locator('.adm-bottom button', has_text='Rédaction').click(); pgam.wait_for_selector('.redaction')
    pgam.locator('.red-tabs button', has_text='Podcasts').click(); pgam.wait_for_selector('button:has-text("+ Ajouter")')
    pgam.click('button:has-text("+ Ajouter")'); pgam.wait_for_selector('#f-video_url')
    pgam.fill('#f-title', 'Essai mobile'); pgam.fill('#f-video_url', 'https://youtu.be/aqz-KE-bpKQ')
    dims = pgam.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})')
    ok(dims['w'] <= dims['vw'], 'Admin Podcasts mobile 390 : aucun débordement horizontal', dims)
    pgam.locator('#f-video_url').scroll_into_view_if_needed(); pgam.wait_for_timeout(300)
    pgam.screenshot(path=str(OUT / 'admin-podcast-mobile-390.png'))
    ctxam.close()
    b.close()
    print('logs:', json.dumps(logs, ensure_ascii=False))
    print(f'\nRÉSULTAT: {PASS} réussis, {FAIL} échoués')
    if FAIL:
        print('Échecs:\n - ' + '\n - '.join(FAILS)); sys.exit(1)
finally:
    srv.terminate()
    try: srv.wait(timeout=5)
    except Exception: srv.kill()
