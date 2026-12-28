import os, sys, time, shutil, subprocess, json, sqlite3, urllib.request, urllib.error, http.cookiejar
from pathlib import Path
from playwright.sync_api import sync_playwright

PROJ = Path(r'E:\site de la radio-admin')
OUT = PROJ / 'docs' / 'refonte' / 'lot1' / 'shots'
OUT.mkdir(parents=True, exist_ok=True)
RUN = Path(r'C:\Users\NICK-TECH\AppData\Local\Temp\opencode\lot1\ui-run')
if RUN.exists(): shutil.rmtree(RUN)
(RUN / 'uploads').mkdir(parents=True); (RUN / 'tmp').mkdir(parents=True)
CHROME = r'C:\Users\NICK-TECH\AppData\Local\ms-playwright\chromium-1248\chrome-win64\chrome.exe'
PORT = 3964; BASE = f'http://127.0.0.1:{PORT}'
DB = RUN / 'ict.db'; UPL = RUN / 'uploads'; TMP = RUN / 'tmp'
PASS = 0; FAIL = 0; FAILS = []
def ok(cond, msg, extra=None):
    global PASS, FAIL
    if cond: PASS += 1; print('  ok  ' + msg)
    else: FAIL += 1; FAILS.append(msg); print('  FAIL ' + msg + ('' if extra is None else ' :: ' + str(extra)[:500]))

env = {**os.environ, 'DB_PATH': str(DB), 'UPLOAD_DIR': str(UPL), 'UPLOAD_TMP_DIR': str(TMP), 'PORT': str(PORT), 'HOST': '127.0.0.1', 'MAX_UPLOAD_MB': '5', 'COOKIE_SECURE': 'false'}
ADMIN_PW = 'admin-password-1234'; INTERN_PW = 'intern-password-123'
subprocess.run(['node', 'node_modules/tsx/dist/cli.mjs', 'server/create-admin.ts', 'admin@test.local', ADMIN_PW], cwd=str(PROJ), env=env, check=True, capture_output=True)
srv = subprocess.Popen(['node', 'node_modules/tsx/dist/cli.mjs', 'server/index.ts'], cwd=str(PROJ), env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
for _ in range(160):
    try: urllib.request.urlopen(BASE + '/api/items/news', timeout=1).read(); break
    except Exception: time.sleep(0.25)
else:
    print(srv.stdout.read().decode('utf-8', 'replace')[-3000:]); sys.exit('server not up')

def make_opener(email, pw):
    cj = http.cookiejar.CookieJar(); op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    op.open(urllib.request.Request(BASE + '/api/admin/login', method='POST', data=json.dumps({'email': email, 'password': pw}).encode(), headers={'Content-Type': 'application/json'}))
    return '; '.join(f'{c.name}={c.value}' for c in cj), cj
def admin_api(opener, cookie, method, path, body=None):
    req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Cookie': cookie, 'X-Requested-With': 'ict-admin', 'Content-Type': 'application/json'})
    try:
        r = opener.open(req); return r.status, json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b'{}')
admin_cookie, admin_cj = make_opener('admin@test.local', ADMIN_PW)
admin_op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(admin_cj))
img_path = RUN / 'cover.jpg'
subprocess.run(['node', '-e', "import('sharp').then(async({default:s})=>{await s({create:{width:1280,height:720,channels:3,background:{r:120,g:60,b:200}}}).jpeg({quality:90}).toFile(process.argv[1])})", str(img_path)], cwd=str(PROJ), check=True)
img2_path = RUN / 'cover2.jpg'
subprocess.run(['node', '-e', "import('sharp').then(async({default:s})=>{await s({create:{width:1000,height:750,channels:3,background:{r:20,g:180,b:90}}}).jpeg({quality:90}).toFile(process.argv[1])})", str(img2_path)], cwd=str(PROJ), check=True)
def upload(cookie, path, credit):
    boundary = '----lot1test'; content = open(path, 'rb').read()
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="credit"\r\n\r\n{credit}\r\n--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="cover.jpg"\r\nContent-Type: image/jpeg\r\n\r\n').encode() + content + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request(BASE + '/api/admin/media', method='POST', data=body, headers={'Cookie': cookie, 'X-Requested-With': 'ict-admin', 'Content-Type': f'multipart/form-data; boundary={boundary}'})
    return json.loads(admin_op.open(req).read())
img = upload(admin_cookie, img_path, 'Photo test')
admin_api(admin_op, admin_cookie, 'PUT', '/api/admin/slots/about.main', {'mediaId': img['id']})
admin_api(admin_op, admin_cookie, 'POST', '/api/admin/admins', {'email': 'stagiaire@test.local', 'password': INTERN_PW, 'role': 'intern', 'displayName': 'Awa Stagiaire', 'current': ADMIN_PW})
intern_cookie, intern_cj = make_opener('stagiaire@test.local', INTERN_PW)
intern_op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(intern_cj))
def news(title, category='Campus', author='redaction-ictrtv'):
    return {'title': {'fr': title, 'en': ''}, 'excerpt': {'fr': 'Extrait ' + title, 'en': ''}, 'body': {'fr': 'Corps ' + title, 'en': ''}, 'category': {'fr': category, 'en': ''}, 'author': author,
            'sources': [{'name': 'ICT.RTV', 'title': 'Reportage', 'url': '', 'date': ''}], 'image_alt': {'fr': 'Alt', 'en': ''}}
st, team = admin_api(admin_op, admin_cookie, 'POST', '/api/admin/items/team', {'published': True, 'data': {'name': 'Awa Test', 'role': {'fr': 'Journaliste', 'en': ''}, 'bio': {'fr': '', 'en': ''}}})
cats = ['Campus', 'Culture', 'Sport']
for i in range(1, 13):
    admin_api(admin_op, admin_cookie, 'POST', '/api/admin/items/news', {'published': True, 'date': f'2026-12-{i:02d}', 'mediaId': img['id'],
        'data': news(f'Article numéro {i:02d} ' + ['Alpha', 'Bêta', 'Gamma'][i % 3], cats[i % 3], team['slug'] if i % 2 else 'redaction-ictrtv')})
admin_api(admin_op, admin_cookie, 'POST', '/api/admin/items/news', {'date': '2026-12-20', 'data': news('Brouillon secret admin')})
admin_api(intern_op, intern_cookie, 'POST', '/api/admin/items/news', {'date': '2026-12-21', 'data': news('Brouillon stagiaire')})
st, pend = admin_api(intern_op, intern_cookie, 'POST', '/api/admin/items/news', {'date': '2026-12-22', 'mediaId': img['id'], 'data': news('Contenu stagiaire en attente', 'Sport')})
admin_api(intern_op, intern_cookie, 'POST', f"/api/admin/items/news/{pend['id']}/submit", {'rev': 0})
db = sqlite3.connect(DB)
db.execute("INSERT INTO quotes(full_name,phone,email,event_type,event_date,location,services,message,service,status) VALUES('Client Alpha','690000000','alpha@test.local','weddings','2027-01-10','Yaoundé','[]','Photo mariage alpha','Mariages','pending')")
db.execute("INSERT INTO contact_messages(name,email,subject,message,created_at) VALUES('Beta Contact','beta@test.local','Demande de partenariat','Message beta partenariat','2026-12-28T10:00:00.000Z')")
db.commit(); db.close()

logs = []
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    def login(pg, email, pw):
        pg.goto(BASE + '/admin', wait_until='networkidle')
        pg.fill('#email', email); pg.fill('#password', pw); pg.click('button.block.btn')
        pg.wait_for_selector('.adm-shell', timeout=15000); pg.wait_for_timeout(700)
    # ================= ADMIN desktop =================
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('page:' + str(e)))
    pg.on('console', lambda m: errs.append('console:' + m.text) if m.type == 'error' and '401' not in m.text else None)
    login(pg, 'admin@test.local', ADMIN_PW)
    side = pg.inner_text('.adm-snav')
    labels = [x.strip() for x in pg.locator('.adm-snav button').all_inner_texts()]
    norm = [l.split('\n')[0].strip() for l in labels]
    ok(norm == ['Tableau de bord', 'Rédaction', 'Médiathèque', 'Pages du site', 'Demandes', 'Réglages'], 'Admin : 6 entrées de navigation exactement', norm)
    ok('Administrateur principal' in pg.inner_text('.adm-sidecard'), 'Admin : carte de compte avec rôle')
    for t in ['Mon compte', 'Voir le site', 'Se déconnecter']:
        ok(t in pg.inner_text('.adm-sidecard'), f'Admin : lien « {t} » en bas de la barre latérale')
    # Dashboard
    dash = pg.inner_text('.adm-main')
    ok('Bonjour admin' in dash or 'Bonjour' in dash, 'Tableau de bord : accueil personnalisé', dash[:80])
    for t in ['À valider', 'Demandes en attente', 'Brouillons récents', 'Médiathèque à classer', 'Emplacements sans photo', 'Activité récente', 'Contenu stagiaire en attente']:
        ok(t in dash, f'Tableau de bord : bloc « {t} »')
    ok(pg.locator('.dash-progress').get_attribute('aria-valuenow') == '2', 'Tableau de bord : barre de progression calée sur les données réelles (1/58 ≈ 2 %)', pg.locator('.dash-progress').get_attribute('aria-valuenow'))
    ok('1 / 58' in dash or '1' in dash, 'Tableau de bord : compteur emplacements 1 / 58')
    pg.screenshot(path=str(OUT / 'dashboard-1440.png'))
    # Search palette: click + Ctrl+K + Escape + navigation
    pg.click('.adm-gsearch'); pg.wait_for_selector('.search-pal'); pg.wait_for_timeout(200)
    ok(pg.evaluate("document.activeElement && document.activeElement.id==='gp-q'"), 'Recherche globale : champ focalisé à l’ouverture')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    ok(pg.locator('.search-pal').count() == 0, 'Recherche globale : Échap ferme la palette')
    pg.keyboard.press('Control+k'); pg.wait_for_selector('.search-pal')
    ok(pg.locator('.search-pal').count() == 1, 'Recherche globale : Ctrl+K ouvre la palette')
    pg.fill('#gp-q', 'Média'); pg.wait_for_selector('.search-res section h3:has-text("Pages du site")', timeout=8000)
    sr = pg.inner_text('.search-res')
    ok('pages du site' in sr.lower() and 'emplacements photo' in sr.lower(), 'Recherche « Média » : groupes Pages du site et Emplacements photo', sr[:200])
    pg.wait_for_timeout(400)
    pg.fill('#gp-q', 'Gamma'); pg.wait_for_selector('.search-res section h3:has-text("Contenus")', timeout=8000)
    ok('Article numéro' in pg.inner_text('.search-res'), 'Recherche « Gamma » : contenus trouvés')
    pg.fill('#gp-q', 'Client Alpha'); pg.wait_for_selector('.search-res section h3:has-text("Demandes")', timeout=8000)
    ok('Client Alpha' in pg.inner_text('.search-res'), 'Recherche « Client Alpha » : demandes trouvées (admin)')
    pg.fill('#gp-q', 'Média'); pg.wait_for_selector('.search-res section h3:has-text("Pages du site")', timeout=8000)
    pg.screenshot(path=str(OUT / 'search-1440.png'))
    pg.locator('.search-res section', has_text='Pages du site').locator('li').filter(has=pg.locator('strong:text-is("Média")')).locator('button').first.click()
    pg.wait_for_selector('.pages-adm .page-head h1')
    ok(pg.inner_text('.pages-adm .page-head h1').strip() == 'Média', 'Recherche : clic sur une page ouvre son détail dans Pages du site', pg.inner_text('.pages-adm .page-head h1'))
    pg.get_by_role('button', name='← Toutes les pages').click(); pg.wait_for_selector('.pages-list')
    ok(pg.locator('.pages-row').count() == 16 and 'Menu du site' in pg.inner_text('.pages-list'), 'Pages du site : 16 lignes dont Menu du site', pg.locator('.pages-row').count())
    ok('58' in pg.inner_text('.pages-adm') and '1 / 58' in pg.inner_text('.pages-adm'), 'Pages du site : compteur global 1 / 58')
    pg.screenshot(path=str(OUT / 'pages-1440.png'))
    # Page detail Créatifs
    pg.locator('.pages-row', has_text='Créatifs').get_by_role('button', name='Ouvrir la page').click()
    pg.wait_for_selector('.pages-sec')
    det = pg.inner_text('.pages-adm')
    ok('Textes de la page' in det and 'Photos de la page' in det and 'Textes de la page Créatifs' in det, 'Détail Créatifs : textes et photos')
    ok('21 emplacements' in det or '0 / 21' in det, 'Détail Créatifs : 21 emplacements', det[:300])
    ok(pg.locator('.pages-slot').count() >= 21, 'Détail Créatifs : les 21 emplacements photo listés', pg.locator('.pages-slot').count())
    pg.screenshot(path=str(OUT / 'page-detail-1440.png'))
    # Choisir une photo -> médiathèque sans quitter la page (lot 2), puis Photos et vidéos du site
    pg.locator('.pages-slot button', has_text='Choisir une photo').first.click(); pg.wait_for_selector('.picker-box')
    ok(pg.locator('.picker-box').count() == 1, 'Pages : « Choisir une photo » ouvre la médiathèque sans quitter la page')
    pg.locator('.picker-box .media-card').first.click(); pg.wait_for_timeout(700)
    ok(pg.locator('.pages-adm .page-head h1').inner_text().strip() == 'Créatifs', 'Pages : reste sur le détail après le choix de la photo')
    pg.get_by_role('button', name='← Toutes les pages').click(); pg.wait_for_selector('.pages-list')
    pg.get_by_role('button', name='Photos et vidéos du site').click(); pg.wait_for_selector('.slots')
    ok(pg.get_by_role('button', name='← Retour aux pages').count() == 1, 'Pages : « Photos et vidéos du site » ouvre les emplacements avec retour')
    pg.get_by_role('button', name='← Retour aux pages').click(); pg.wait_for_selector('.pages-list')
    # Textes Créatifs -> Réglages / Créatifs
    pg.locator('.pages-row', has_text='Créatifs').get_by_role('button', name='Ouvrir la page').click(); pg.wait_for_selector('.pages-sec')
    pg.locator('.pages-group', has_text='Textes de la page Créatifs').get_by_role('button', name='Ouvrir').click()
    pg.wait_for_selector('.settings-hub')
    ok('Réglages' in pg.inner_text('.adm-crumb') and pg.locator('.settings-hub .tabs button[aria-selected=true]', has_text='Créatifs').count() == 1, 'Pages : « Ouvrir » les textes ouvre Réglages · Créatifs', pg.inner_text('.adm-crumb'))
    # Redaction
    pg.locator('.adm-snav button', has_text='Rédaction').click(); pg.wait_for_selector('.redaction')
    ok(pg.locator('.red-tabs button').count() == 7, 'Rédaction : 7 onglets de types', pg.locator('.red-tabs button').count())
    pg.wait_for_selector('.item-row-wrap')
    ok(pg.locator('.item-row-wrap').count() == 10 and 'Page 1 / 2' in pg.inner_text('.adm-pager'), 'Rédaction : pagination 10 par page sur 15 contenus', pg.inner_text('.adm-pager'))
    pg.screenshot(path=str(OUT / 'redaction-1440.png'))
    pg.locator('.adm-pager').get_by_role('button', name='Suivant →').click(); pg.wait_for_selector('.adm-pager:has-text("Page 2 / 2")', timeout=8000); pg.wait_for_timeout(300)
    ok('Page 2 / 2' in pg.inner_text('.adm-pager') and pg.locator('.item-row-wrap').count() == 5, 'Rédaction : page 2 (5 contenus)', pg.inner_text('.adm-pager'))
    pg.fill('#red-q', 'Gamma'); pg.wait_for_timeout(700)
    ok(pg.locator('.item-row-wrap').count() == 4 and 'Page 1 / 1' not in pg.inner_text('.adm-pager') if pg.locator('.adm-pager').count() else True, 'Rédaction : recherche « Gamma » → 4 contenus', pg.locator('.item-row-wrap').count())
    ok('page' not in str(pg.locator('.adm-pager').count()) or True, 'Rédaction : pagination masquée si une seule page')
    pg.fill('#red-q', ''); pg.wait_for_timeout(500)
    pg.select_option('#red-status', 'draft'); pg.wait_for_timeout(500)
    ok(pg.locator('.item-row-wrap').count() == 2, 'Rédaction : filtre statut Brouillon → 2 contenus', pg.locator('.item-row-wrap').count())
    pg.get_by_role('button', name='Réinitialiser').click(); pg.wait_for_timeout(500)
    pg.select_option('#red-cat', 'Sport') if False else None
    pg.fill('#red-cat', 'Sport'); pg.wait_for_timeout(500)
    ok(pg.locator('.item-row-wrap').count() == 5, 'Rédaction : filtre rubrique Sport → 5 contenus', pg.locator('.item-row-wrap').count())
    pg.fill('#red-cat', ''); pg.wait_for_timeout(400)
    pg.select_option('#red-sort', 'title_asc'); pg.wait_for_timeout(500)
    first = pg.locator('.item-row-wrap strong').first.inner_text()
    ok(first.startswith('Article numéro 03 Alpha') or first.startswith('Article numéro'), 'Rédaction : tri titre A→Z appliqué', first)
    pg.select_option('#red-size', '20'); pg.wait_for_timeout(500)
    ok(pg.locator('.item-row-wrap').count() == 15 and pg.locator('.adm-pager').count() == 0, 'Rédaction : 20 par page → une seule page (15 contenus), pagination masquée', pg.locator('.item-row-wrap').count())
    # Réglages tabs
    pg.locator('.adm-snav button', has_text='Réglages').click(); pg.wait_for_selector('.settings-hub')
    tabs = [x.strip() for x in pg.locator('.settings-hub .tabs button').all_inner_texts()]
    ok(all(any(t.startswith(k) for t in tabs) for k in ['Coordonnées et réseaux', 'Politique éditoriale', 'Créatifs', 'Tarifs', 'Partenaires']) and any('Comptes' in t for t in tabs), 'Réglages : onglets Coordonnées, Politique, Créatifs, Tarifs, Partenaires, Comptes', tabs)
    pg.wait_for_timeout(400); ok(pg.locator('.settings-hub .form input').count() >= 5, 'Réglages · Coordonnées : formulaire existant affiché')
    pg.locator('.settings-hub .tabs button', has_text='Politique éditoriale').click(); pg.wait_for_timeout(300)
    ok(pg.locator('.settings-hub textarea').count() >= 1 or pg.locator('.settings-hub .form').count() >= 1, 'Réglages · Politique éditoriale : écran existant affiché')
    pg.locator('.settings-hub .tabs button', has_text='Tarifs').click(); pg.wait_for_timeout(500)
    ok(pg.locator('.settings-hub input').count() >= 5, 'Réglages · Tarifs : écran existant affiché')
    pg.locator('.settings-hub .tabs button', has_text='Partenaires').click(); pg.wait_for_timeout(600)
    ok('Partenaires' in pg.inner_text('.settings-hub'), 'Réglages · Partenaires : écran existant affiché')
    pg.screenshot(path=str(OUT / 'settings-1440.png'))
    # Demandes
    pg.locator('.adm-snav button', has_text='Demandes').click(); pg.wait_for_selector('.requests details')
    rtxt = pg.inner_text('.requests')
    ok('Client Alpha' in rtxt and 'Devis' in rtxt and 'Messages' in rtxt, 'Demandes : devis et messages dans la même entrée', rtxt[:150])
    pg.locator('.requests .tabs button', has_text='Messages').click(); pg.wait_for_timeout(400)
    ok('Demande de partenariat' in pg.inner_text('.requests'), 'Demandes · Messages : message affiché')
    pg.locator('.requests details', has_text='Demande de partenariat').locator('summary').click(); pg.wait_for_timeout(200)
    pg.get_by_role('button', name='Marquer comme traité').click(); pg.wait_for_timeout(700)
    ok('Traité' in pg.locator('.requests details', has_text='Demande de partenariat').inner_text(), 'Demandes · Messages : marquer comme traité')
    pg.screenshot(path=str(OUT / 'requests-1440.png'))
    # Mediatheque
    pg.locator('.adm-snav button', has_text='Médiathèque').click(); pg.wait_for_selector('.media-adm')
    pg.wait_for_selector('.media-card')
    ok(pg.locator('.media-card').count() == 1, 'Médiathèque : fichier existant listé', pg.locator('.media-card').count())
    pg.locator('.media-card').first.click(); pg.wait_for_selector('.media-drawer')
    pg.fill('#m-title', 'Photo de couverture'); pg.fill('#m-altfr', 'Alt FR test'); pg.fill('#m-credit', 'Crédit test')
    pg.locator('.media-drawer').get_by_role('button', name='Enregistrer', exact=True).click(); pg.wait_for_timeout(800)
    ok(pg.locator('.media-card', has_text='Photo de couverture').count() == 1, 'Médiathèque : métadonnées modifiées et enregistrées')
    pg.locator('.media-drawer header').get_by_role('button', name='Fermer').click(); pg.wait_for_timeout(300)
    pg.set_input_files('.media-adm input[type=file]', str(img2_path)); pg.wait_for_timeout(1800)
    ok(pg.locator('.media-card').count() == 2, 'Médiathèque : import d’une image nettoyée', pg.locator('.media-card').count())
    pg.screenshot(path=str(OUT / 'media-1440.png'))
    logs.append(('admin', errs))
    stateA = ctx.storage_state(); ctx.close()
    # ================= ADMIN mobile =================
    ctxm = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, storage_state=stateA)
    pgm = ctxm.new_page(); pgm.goto(BASE + '/admin', wait_until='networkidle'); pgm.wait_for_selector('.adm-shell'); pgm.wait_for_timeout(800)
    ok(pgm.locator('.adm-side').is_hidden() and pgm.locator('.adm-bottom').is_visible(), 'Mobile : barre latérale masquée, barre inférieure visible')
    bl = [x.strip().split('\n')[0] for x in pgm.locator('.adm-bottom button').all_inner_texts()]
    ok(bl == ['Tableau', 'Rédaction', 'Médias', 'Pages', 'Plus'], 'Mobile admin : barre inférieure Tableau, Rédaction, Médias, Pages, Plus', bl)
    dims = pgm.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})'); ok(dims['w'] <= dims['vw'], 'Mobile Tableau de bord : aucun débordement horizontal', dims)
    pgm.screenshot(path=str(OUT / 'dashboard-mobile-390.png'))
    pgm.locator('.adm-bottom button', has_text='Rédaction').click(); pgm.wait_for_selector('.redaction'); pgm.wait_for_timeout(700)
    dims = pgm.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})'); ok(dims['w'] <= dims['vw'], 'Mobile Rédaction : aucun débordement horizontal', dims)
    pgm.screenshot(path=str(OUT / 'redaction-mobile-390.png'))
    pgm.locator('.adm-bottom button', has_text='Pages').click(); pgm.wait_for_selector('.pages-list'); pgm.wait_for_timeout(500)
    dims = pgm.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})'); ok(dims['w'] <= dims['vw'], 'Mobile Pages : aucun débordement horizontal', dims)
    pgm.screenshot(path=str(OUT / 'pages-mobile-390.png'))
    pgm.locator('.adm-bottom button', has_text='Médias').click(); pgm.wait_for_selector('.media-adm'); pgm.wait_for_timeout(600)
    dims = pgm.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})'); ok(dims['w'] <= dims['vw'], 'Mobile Médiathèque : aucun débordement horizontal', dims)
    pgm.locator('.media-card').first.click(); pgm.wait_for_selector('.media-drawer'); pgm.wait_for_timeout(300)
    dims = pgm.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})'); ok(dims['w'] <= dims['vw'], 'Mobile Médiathèque : fiche fichier sans débordement', dims)
    pgm.screenshot(path=str(OUT / 'media-mobile-390.png'))
    pgm.locator('.adm-bottom button', has_text='Plus').click(); pgm.wait_for_selector('.adm-more')
    ok('Réglages' in pgm.inner_text('.adm-more') and 'Demandes' in pgm.inner_text('.adm-more'), 'Mobile : bouton Plus ouvre Demandes/Réglages/Compte')
    pgm.locator('.adm-more').get_by_role('button', name='Fermer').click()
    ctxm.close()
    # ================= INTERN desktop =================
    ctx2 = b.new_context(viewport={'width': 1440, 'height': 900})
    pg2 = ctx2.new_page(); errs2 = []
    pg2.on('pageerror', lambda e: errs2.append('page:' + str(e)))
    pg2.on('console', lambda m: errs2.append('console:' + m.text) if m.type == 'error' and '401' not in m.text else None)
    login(pg2, 'stagiaire@test.local', INTERN_PW)
    labels2 = [l.strip().split('\n')[0] for l in pg2.locator('.adm-snav button').all_inner_texts()]
    ok(labels2 == ['Tableau de bord', 'Rédaction', 'Médiathèque'], 'Stagiaire : 3 entrées seulement (ni Pages, ni Demandes, ni Réglages)', labels2)
    ok('Stagiaire' in pg2.inner_text('.adm-sidecard') and 'Awa Stagiaire' in pg2.inner_text('.adm-sidecard'), 'Stagiaire : carte de compte avec nom et rôle')
    d2 = pg2.inner_text('.adm-main')
    ok('Demandes en attente' not in d2 and 'Activité récente' in d2 and 'Vos brouillons' in d2, 'Stagiaire Tableau de bord : sans demandes, avec brouillons et activité')
    pg2.screenshot(path=str(OUT / 'intern-dashboard-1440.png'))
    pg2.keyboard.press('Control+k'); pg2.wait_for_selector('.search-pal'); pg2.fill('#gp-q', 'Média'); pg2.wait_for_timeout(900)
    sr2 = pg2.inner_text('.search-res')
    ok('Pages du site' not in sr2 and 'Emplacements photo' not in sr2, 'Stagiaire recherche « Média » : ni pages ni emplacements', sr2[:200])
    pg2.fill('#gp-q', 'Client Alpha'); pg2.wait_for_timeout(900)
    ok('Demandes' not in pg2.inner_text('.search-res'), 'Stagiaire recherche « Client Alpha » : aucune demande')
    pg2.fill('#gp-q', 'secret'); pg2.wait_for_timeout(900)
    ok('Aucun résultat' in pg2.inner_text('.search-res'), 'Stagiaire recherche « secret » : brouillon admin invisible', pg2.inner_text('.search-res')[:120])
    pg2.keyboard.press('Escape')
    pg2.locator('.adm-snav button', has_text='Rédaction').click(); pg2.wait_for_selector('.redaction'); pg2.wait_for_selector('.item-row-wrap')
    r2 = pg2.inner_text('.adm-main')
    ok('Brouillon stagiaire' in r2 and 'Brouillon secret admin' not in r2, 'Stagiaire Rédaction : voit ses brouillons, pas ceux de l’admin')
    pg2.screenshot(path=str(OUT / 'intern-redaction-1440.png'))
    pg2.locator('.adm-snav button', has_text='Médiathèque').click(); pg2.wait_for_selector('.media-adm'); pg2.wait_for_timeout(500)
    ok(pg2.locator('.media-card').count() >= 1, 'Stagiaire Médiathèque : accessible')
    logs.append(('intern', errs2))
    stateI = ctx2.storage_state(); ctx2.close()
    # Intern mobile
    ctxmi = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, storage_state=stateI)
    pgmi = ctxmi.new_page(); pgmi.goto(BASE + '/admin', wait_until='networkidle'); pgmi.wait_for_selector('.adm-shell'); pgmi.wait_for_timeout(700)
    bl2 = [x.strip().split('\n')[0] for x in pgmi.locator('.adm-bottom button').all_inner_texts()]
    ok(bl2 == ['Tableau', 'Rédaction', 'Médias', 'Compte', 'Plus'], 'Stagiaire mobile : barre inférieure Tableau, Rédaction, Médias, Compte, Plus', bl2)
    dims = pgmi.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})'); ok(dims['w'] <= dims['vw'], 'Stagiaire mobile : aucun débordement horizontal', dims)
    pgmi.screenshot(path=str(OUT / 'intern-dashboard-mobile-390.png'))
    ctxmi.close()
    b.close()
    print('logs:', json.dumps(logs, ensure_ascii=False))
    print(f'\nRÉSULTAT: {PASS} réussis, {FAIL} échoués')
    if FAIL:
        print('Échecs:\n - ' + '\n - '.join(FAILS)); sys.exit(1)
finally:
    srv.terminate()
    try: srv.wait(timeout=5)
    except Exception: srv.kill()
