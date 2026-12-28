import os, sys, time, shutil, subprocess, json, sqlite3, urllib.request, urllib.error, http.cookiejar
from pathlib import Path
from playwright.sync_api import sync_playwright

PROJ = Path(r'E:\site de la radio-admin')
OUT = PROJ / 'docs' / 'refonte' / 'lot4' / 'shots'
OUT.mkdir(parents=True, exist_ok=True)
RUN = Path(r'C:\Users\NICK-TECH\AppData\Local\Temp\opencode\lot4\ui-run')
if RUN.exists(): shutil.rmtree(RUN)
(RUN / 'uploads').mkdir(parents=True); (RUN / 'tmp').mkdir(parents=True)
CHROME = r'C:\Users\NICK-TECH\AppData\Local\ms-playwright\chromium-1248\chrome-win64\chrome.exe'
PORT = 3974; BASE = f'http://127.0.0.1:{PORT}'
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
# image upload via admin (JPEG 1280x720 generated with node sharp)
img_path = RUN / 'cover.jpg'
subprocess.run(['node', '-e', "import('sharp').then(async({default:s})=>{await s({create:{width:1280,height:720,channels:3,background:{r:120,g:60,b:200}}}).jpeg({quality:90}).toFile(process.argv[1])})", str(img_path)], cwd=str(PROJ), check=True)
def upload(cookie, path, credit):
    import mimetypes
    boundary = '----lot4test'
    content = open(path, 'rb').read()
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="credit"\r\n\r\n{credit}\r\n--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="cover.jpg"\r\nContent-Type: image/jpeg\r\n\r\n').encode() + content + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request(BASE + '/api/admin/media', method='POST', data=body, headers={'Cookie': cookie, 'X-Requested-With': 'ict-admin', 'Content-Type': f'multipart/form-data; boundary={boundary}'})
    r = admin_op.open(req); return json.loads(r.read())
img = upload(admin_cookie, img_path, 'Photo test')
# create intern
admin_api(admin_op, admin_cookie, 'POST', '/api/admin/admins', {'email': 'stagiaire@test.local', 'password': INTERN_PW, 'role': 'intern', 'displayName': 'Awa Stagiaire', 'current': ADMIN_PW})
intern_cookie, intern_cj = make_opener('stagiaire@test.local', INTERN_PW)
intern_op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(intern_cj))
def news(title, extra=None):
    d = {'title': {'fr': title, 'en': ''}, 'excerpt': {'fr': 'Extrait de test', 'en': ''}, 'body': {'fr': 'Corps de test', 'en': ''}, 'category': {'fr': 'Campus', 'en': ''}, 'author': 'redaction-ictrtv',
         'sources': [{'name': 'ICT.RTV', 'title': 'Reportage', 'url': '', 'date': ''}], 'image_alt': {'fr': 'Texte alternatif', 'en': ''}}
    if extra: d.update(extra)
    return d
# published article by admin
st, pub = admin_api(admin_op, admin_cookie, 'POST', '/api/admin/items/news', {'published': True, 'date': '2026-12-10', 'mediaId': img['id'], 'data': news('Article publié initial')})
pub_id = pub['id']
# pending article by intern
st, d1 = admin_api(intern_op, intern_cookie, 'POST', '/api/admin/items/news', {'date': '2026-12-11', 'mediaId': img['id'], 'data': news('Article en attente')})
st, sub = admin_api(intern_op, intern_cookie, 'POST', f"/api/admin/items/news/{d1['id']}/submit", {'rev': 0})
# incomplete own draft by intern
st, draft = admin_api(intern_op, intern_cookie, 'POST', '/api/admin/items/news', {'date': '2026-12-12', 'data': {'title': {'fr': 'Brouillon stagiaire', 'en': ''}}})
# private admin draft
st, adraft = admin_api(admin_op, admin_cookie, 'POST', '/api/admin/items/news', {'date': '2026-12-12', 'data': news('Brouillon admin privé')})
assert pub_id and d1.get('id') and draft.get('id') and adraft.get('id'), (pub, d1, draft, adraft)

logs = []
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    def login(pg, email, pw):
        pg.goto(BASE + '/admin', wait_until='networkidle')
        pg.fill('#email', email); pg.fill('#password', pw); pg.click('button.block.btn')
        pg.wait_for_selector('.adm-snav', timeout=15000)
        pg.wait_for_timeout(600)
    def open_news(p):
        p.click('.adm-snav button:has-text("Rédaction")'); p.wait_for_selector('.redaction')
        p.click('.red-tabs button:has-text("Actualités")'); p.wait_for_selector('.item-row-wrap')
    # ================= ADMIN =================
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console:' + m.text) if m.type == 'error' else None)
    login(pg, 'admin@test.local', ADMIN_PW)
    nav = pg.inner_text('.adm-snav')
    ok('administrateur principal' in pg.inner_text('.adm-sidecard').lower(), 'Admin : en-tête indique Administrateur principal', pg.inner_text('.adm-sidecard')[:120])
    for t in ['Tableau de bord', 'Rédaction', 'Médiathèque', 'Pages du site', 'Demandes', 'Réglages']:
        ok(t in nav, f'Admin : entrée de navigation « {t} » présente')
    ok('Mon compte' in pg.inner_text('.adm-sidecard'), 'Admin : Mon compte dans la carte de compte')
    ok('À valider' in pg.inner_text('.adm-main') and 'Article en attente' in pg.inner_text('.adm-main'), 'Admin Aperçu : panneau « À valider » liste l’article en attente')
    ok('Activité récente' in pg.inner_text('.adm-main'), 'Admin Aperçu : activité récente affichée')
    pg.screenshot(path=str(OUT / 'admin-overview-1440.png'))
    # Actualités list + request changes
    open_news(pg)
    rows = pg.locator('.item-row-wrap')
    ok(rows.count() >= 4, 'Admin Actualités : tous les contenus listés (publié, en attente, brouillons)', rows.count())
    row_p = rows.filter(has_text='Article en attente')
    ok('À valider' in row_p.inner_text(), 'Admin : badge « À valider » sur le contenu soumis')
    row_p.locator('button:has-text("Demander des corrections")').click()
    ok(row_p.locator('textarea').count() == 1, 'Admin : formulaire de correction avec commentaire')
    ok(row_p.locator('button:has-text("Envoyer le commentaire")').is_disabled(), 'Admin : envoi désactivé sans commentaire')
    row_p.locator('textarea').fill('Ajoutez une source.'); row_p.locator('button:has-text("Envoyer le commentaire")').click()
    pg.wait_for_selector('.item-row-wrap:has-text("Article en attente") .tag:has-text("À corriger")', timeout=10000)
    ok('Commentaire : Ajoutez une source.' in pg.locator('.item-row-wrap', has_text='Article en attente').inner_text(), 'Admin : contenu passé « À corriger » avec le commentaire affiché')
    pg.screenshot(path=str(OUT / 'admin-items-workflow-1440.png'))
    # edit published article -> revision banner -> save -> publish
    row_pub = pg.locator('.item-row-wrap', has_text='Article publié initial')
    ok(row_pub.locator('button:has-text("Modifier")').count() == 1 and row_pub.locator('button:has-text("Dépublier")').count() == 1, 'Admin : actions Modifier + Dépublier sur un publié')
    row_pub.locator('button:has-text("Modifier")').click(); pg.wait_for_selector('#f-title')
    ok('Version en ligne inchangée' in pg.inner_text('.form.edit'), 'Admin : bandeau « Version en ligne inchangée » quand on modifie un publié')
    pg.fill('#f-title', 'Article publié modifié')
    pg.screenshot(path=str(OUT / 'admin-revision-banner-1440.png'))
    pg.click('button:has-text("Enregistrer")'); pg.wait_for_selector('.item-row-wrap:has-text("Article publié modifié")', timeout=10000)
    row_rev = pg.locator('.item-row-wrap', has_text='Article publié modifié')
    ok('Modification en cours' in row_rev.inner_text() and 'en ligne inchangée' in row_rev.inner_text(), 'Admin : après enregistrement, « Modification en cours · en ligne inchangée (Brouillon) »', row_rev.inner_text()[:200])
    pub_api = json.loads(urllib.request.urlopen(BASE + '/api/items/news').read())
    ok(any(x['id'] == pub_id and x['data']['title']['fr'] == 'Article publié initial' for x in pub_api), 'Public : l’API renvoie toujours l’ancien titre pendant la révision')
    row_rev.get_by_role('button', name='Publier', exact=True).click()
    pg.wait_for_selector('.item-row-wrap:has-text("Article publié modifié") .tag:has-text("Publié")', timeout=10000)
    pub_api = json.loads(urllib.request.urlopen(BASE + '/api/items/news').read())
    ok(any(x['id'] == pub_id and x['data']['title']['fr'] == 'Article publié modifié' for x in pub_api), 'Public : après Publier, l’API renvoie le nouveau titre')
    html = urllib.request.urlopen(BASE + '/fr/actualites/' + pub['slug']).read().decode()
    ok('Article publié modifié' in html, 'Public : la page SSR affiche le nouveau titre')
    # history
    pg.locator('.item-row-wrap', has_text='Article publié modifié').locator('button:has-text("Historique")').click()
    pg.wait_for_selector('.item-hist')
    ht = pg.inner_text('.item-hist')
    ok('Publié' in ht and 'Modifié (révision)' in ht and 'Créé' in ht, 'Admin : historique affiché (Créé, Modifié (révision), Publié)', ht[:200])
    pg.screenshot(path=str(OUT / 'admin-history-1440.png'))
    # account roles
    pg.click('.adm-sidelinks button:has-text("Mon compte")'); pg.wait_for_selector('.acc')
    acc = pg.inner_text('.acc')
    ok('Comptes de l’administration' in acc and 'Stagiaire' in acc and 'Awa Stagiaire' in acc, 'Admin Mon compte : gestion des comptes et rôles')
    ok(pg.locator('.acc select').count() >= 1, 'Admin Mon compte : sélecteur de rôle')
    pg.screenshot(path=str(OUT / 'admin-account-roles-1440.png'))
    logs.append(('admin', errs))
    stateA = ctx.storage_state(); ctx.close()
    # Admin mobile (session réutilisée : la limite de 5 connexions/minute n'est pas contournée)
    ctxm = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, storage_state=stateA)
    pgm = ctxm.new_page(); pgm.goto(BASE + '/admin', wait_until='networkidle'); pgm.wait_for_selector('.adm-shell', timeout=15000); pgm.wait_for_timeout(600)
    pgm.locator('.adm-bottom button', has_text='Rédaction').click(); pgm.wait_for_selector('.redaction')
    pgm.locator('.red-tabs button', has_text='Actualités').click(); pgm.wait_for_selector('.item-row-wrap')
    dims = pgm.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})')
    ok(dims['w'] <= dims['vw'], 'Admin mobile 390 : aucun débordement horizontal (liste)', dims)
    pgm.screenshot(path=str(OUT / 'admin-items-mobile-390.png'))
    ctxm.close()
    # ================= INTERN =================
    ctx2 = b.new_context(viewport={'width': 1440, 'height': 900})
    pg2 = ctx2.new_page(); errs2 = []
    pg2.on('pageerror', lambda e: errs2.append(str(e)))
    pg2.on('console', lambda m: errs2.append('console:' + m.text) if m.type == 'error' else None)
    login(pg2, 'stagiaire@test.local', INTERN_PW)
    nav2 = pg2.inner_text('.adm-snav')
    ok('stagiaire' in pg2.inner_text('.adm-sidecard').lower() and 'Awa Stagiaire' in pg2.inner_text('.adm-sidecard'), 'Stagiaire : en-tête indique Stagiaire et son nom', pg2.inner_text('.adm-sidecard')[:120])
    for t in ['Tableau de bord', 'Rédaction', 'Médiathèque', 'Mon compte']:
        ok(t in nav2 or t in pg2.inner_text('.adm-sidecard'), f'Stagiaire : entrée « {t} » présente')
    for t in ['Pages du site', 'Demandes', 'Réglages']:
        ok(t not in nav2, f'Stagiaire : entrée interdite « {t} » absente')
    ok('Compte stagiaire' in pg2.inner_text('.adm-main'), 'Stagiaire : note expliquant ses droits')
    ov2 = pg2.inner_text('.adm-main')
    ok('Demandes en attente' not in ov2 and 'Derniers messages' not in ov2, 'Stagiaire Aperçu : ni cartes devis ni messages')
    ok('Article en attente' in ov2 or 'En attente de validation' in ov2, 'Stagiaire Aperçu : section validation')
    pg2.screenshot(path=str(OUT / 'intern-overview-1440.png'))
    pg2.click('.adm-snav button:has-text("Rédaction")'); pg2.wait_for_selector('.redaction')
    tabs2 = pg2.inner_text('.red-tabs')
    ok(all(t in tabs2 for t in ['Actualités', 'Événements', 'Podcasts', 'Équipe', 'Statistiques', 'Programmes', 'Émissions']), 'Stagiaire Rédaction : les 7 onglets de contenus présents', tabs2[:120])
    pg2.click('.red-tabs button:has-text("Actualités")'); pg2.wait_for_selector('.item-row-wrap')
    lst = pg2.inner_text('.adm-main')
    ok('Article publié modifié' in lst and 'Brouillon stagiaire' in lst and 'Article en attente' in lst, 'Stagiaire : voit publiés + ses propres contenus')
    ok('Brouillon admin privé' not in lst, 'Stagiaire : ne voit jamais le brouillon privé de l’admin')
    row_pub2 = pg2.locator('.item-row-wrap', has_text='Article publié modifié')
    ok(row_pub2.locator('button:has-text("Modifier")').count() == 0 and row_pub2.locator('button:has-text("Supprimer")').count() == 0 and row_pub2.locator('button:has-text("Historique")').count() == 0, 'Stagiaire : publié d’autrui en lecture seule (aucune action)')
    row_ch = pg2.locator('.item-row-wrap', has_text='Article en attente')
    ok('À corriger' in row_ch.inner_text() and 'Ajoutez une source.' in row_ch.inner_text(), 'Stagiaire : voit « À corriger » et le commentaire de l’admin')
    ok(row_ch.get_by_role('button', name='Publier', exact=True).count() == 0 and row_ch.get_by_role('button', name='Dépublier', exact=True).count() == 0, 'Stagiaire : aucun bouton Publier / Dépublier')
    row_d = pg2.locator('.item-row-wrap', has_text='Brouillon stagiaire')
    ok(row_d.locator('button:has-text("Modifier")').count() == 1 and row_d.locator('button:has-text("Demander la publication")').count() == 1, 'Stagiaire : brouillon propre avec Modifier + Demander la publication')
    row_d.locator('button:has-text("Demander la publication")').click()
    pg2.wait_for_selector('.err[role=alert]', timeout=10000)
    em = pg2.inner_text('.err[role=alert]')
    ok('Champs manquants' in em and 'Extrait (FR)' in em and 'Image de couverture' in em, 'Stagiaire : soumission incomplète bloquée avec la liste des champs manquants', em)
    pg2.screenshot(path=str(OUT / 'intern-items-1440.png'))
    pg2.click('.adm-sidelinks button:has-text("Mon compte")'); pg2.wait_for_selector('.acc')
    ok('Comptes de l’administration' not in pg2.inner_text('.acc'), 'Stagiaire Mon compte : pas de gestion des comptes')
    pg2.screenshot(path=str(OUT / 'intern-account-1440.png'))
    logs.append(('intern', errs2))
    stateI = ctx2.storage_state(); ctx2.close()
    # Intern mobile (session réutilisée)
    ctxmi = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, storage_state=stateI)
    pgmi = ctxmi.new_page(); pgmi.goto(BASE + '/admin', wait_until='networkidle'); pgmi.wait_for_selector('.adm-shell', timeout=15000); pgmi.wait_for_timeout(600)
    pgmi.locator('.adm-bottom button', has_text='Rédaction').click(); pgmi.wait_for_selector('.redaction')
    pgmi.locator('.red-tabs button', has_text='Actualités').click(); pgmi.wait_for_selector('.item-row-wrap')
    dims = pgmi.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})')
    ok(dims['w'] <= dims['vw'], 'Stagiaire mobile 390 : aucun débordement horizontal', dims)
    pgmi.screenshot(path=str(OUT / 'intern-items-mobile-390.png'))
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
