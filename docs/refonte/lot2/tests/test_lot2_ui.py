import os, sys, time, shutil, subprocess, json, sqlite3, urllib.request, urllib.error, http.cookiejar
from pathlib import Path
from playwright.sync_api import sync_playwright

PROJ = Path(r'E:\site de la radio-admin')
OUT = PROJ / 'docs' / 'refonte' / 'lot2' / 'shots'
OUT.mkdir(parents=True, exist_ok=True)
RUN = Path(r'C:\Users\NICK-TECH\AppData\Local\Temp\opencode\lot2\ui-run')
if RUN.exists(): shutil.rmtree(RUN)
(RUN / 'uploads').mkdir(parents=True); (RUN / 'tmp').mkdir(parents=True); (RUN / 'files').mkdir(parents=True)
CHROME = r'C:\Users\NICK-TECH\AppData\Local\ms-playwright\chromium-1248\chrome-win64\chrome.exe'
PORT = 3944; BASE = f'http://127.0.0.1:{PORT}'
DB = RUN / 'ict.db'; UPL = RUN / 'uploads'; TMP = RUN / 'tmp'
PASS = 0; FAIL = 0; FAILS = []
def ok(cond, msg, extra=None):
    global PASS, FAIL
    if cond: PASS += 1; print('  ok  ' + msg)
    else: FAIL += 1; FAILS.append(msg); print('  FAIL ' + msg + ('' if extra is None else ' :: ' + str(extra)[:500]))

env = {**os.environ, 'DB_PATH': str(DB), 'UPLOAD_DIR': str(UPL), 'UPLOAD_TMP_DIR': str(TMP), 'PORT': str(PORT), 'HOST': '127.0.0.1', 'MAX_UPLOAD_MB': '8', 'COOKIE_SECURE': 'false'}
ADMIN_PW = 'admin-password-1234'; INTERN_PW = 'intern-password-123'
subprocess.run(['node', 'node_modules/tsx/dist/cli.mjs', 'server/create-admin.ts', 'admin@test.local', ADMIN_PW], cwd=str(PROJ), env=env, check=True, capture_output=True)
# generate fixture images (unique colours)
gen = """
import sharp from 'file:///E:/site%20de%20la%20radio-admin/node_modules/sharp/dist/index.mjs';
import {mkdirSync} from 'node:fs';
const dir=process.argv[2];mkdirSync(dir,{recursive:true});
const mk=async(name,w,h,r,g,b)=>{await sharp({create:{width:w,height:h,channels:3,background:{r,g,b}}}).jpeg({quality:90}).toFile(dir+'/'+name)};
await mk('large1.jpg',1280,720,120,60,200);
await mk('large2.jpg',1280,720,30,160,120);
await mk('large3.jpg',1100,800,210,120,40);
for(let i=1;i<=12;i++)await mk('small'+String(i).padStart(2,'0')+'.jpg',320,220,(i*31)%255,(i*67)%255,(i*113)%255);
await mk('fresh.jpg',900,650,250,80,90);
await mk('intern.jpg',960,640,60,200,220);
"""
genfile = RUN / 'gen.mjs'; genfile.write_text(gen, encoding='utf-8')
subprocess.run(['node', str(genfile), str(RUN / 'files')], cwd=str(PROJ), check=True)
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
def upload(cookie, opener, path, credit):
    boundary = '----lot2test'; content = open(path, 'rb').read()
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="credit"\r\n\r\n{credit}\r\n--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{Path(path).name}"\r\nContent-Type: image/jpeg\r\n\r\n').encode() + content + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request(BASE + '/api/admin/media', method='POST', data=body, headers={'Cookie': cookie, 'X-Requested-With': 'ict-admin', 'Content-Type': f'multipart/form-data; boundary={boundary}'})
    return json.loads(opener.open(req).read())
F = RUN / 'files'
big1 = upload(admin_cookie, admin_op, F / 'large1.jpg', 'Photo réunion')
big2 = upload(admin_cookie, admin_op, F / 'large2.jpg', 'Portrait campus')
big3 = upload(admin_cookie, admin_op, F / 'large3.jpg', 'Photo partenaire')
for i in range(1, 13):
    upload(admin_cookie, admin_op, F / f'small{i:02d}.jpg', f'Petite image {i:02d}')
admin_api(admin_op, admin_cookie, 'PATCH', f"/api/admin/media/{big2['id']}", {'title': 'Portrait d’étudiant', 'altFr': 'Étudiant souriant', 'altEn': 'Smiling student', 'tags': ['Campus', 'Portrait']})
admin_api(admin_op, admin_cookie, 'PUT', '/api/admin/slots/about.main', {'mediaId': big1['id']})
admin_api(admin_op, admin_cookie, 'PUT', '/api/admin/partners', {'partners': [{'name': 'Partenaire Test', 'mediaId': big3['id']}]})
admin_api(admin_op, admin_cookie, 'POST', '/api/admin/items/news', {'published': True, 'date': '2026-12-10', 'mediaId': big1['id'],
    'data': {'title': {'fr': 'Article du jour', 'en': ''}, 'excerpt': {'fr': 'Extrait', 'en': ''}, 'body': {'fr': 'Corps', 'en': ''}, 'category': {'fr': 'Campus', 'en': ''}, 'author': 'redaction-ictrtv', 'sources': [{'name': 'ICT.RTV', 'title': 'Reportage', 'url': '', 'date': ''}], 'image_alt': {'fr': 'Alt', 'en': ''}}})
admin_api(admin_op, admin_cookie, 'POST', '/api/admin/admins', {'email': 'stagiaire@test.local', 'password': INTERN_PW, 'role': 'intern', 'displayName': 'Awa Stagiaire', 'current': ADMIN_PW})
intern_cookie, intern_cj = make_opener('stagiaire@test.local', INTERN_PW)
intern_op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(intern_cj))
internImg = upload(intern_cookie, intern_op, F / 'intern.jpg', 'Photo stagiaire')

logs = []
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    def login(pg, email, pw):
        pg.goto(BASE + '/admin', wait_until='networkidle')
        pg.fill('#email', email); pg.fill('#password', pw); pg.click('button.block.btn')
        pg.wait_for_selector('.adm-snav', timeout=15000); pg.wait_for_timeout(600)
    # ================= ADMIN =================
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('page:' + str(e)))
    pg.on('console', lambda m: errs.append('console:' + m.text) if m.type == 'error' and '401' not in m.text else None)
    login(pg, 'admin@test.local', ADMIN_PW)
    pg.locator('.adm-snav button', has_text='Médiathèque').click(); pg.wait_for_selector('.media-layout'); pg.wait_for_selector('.media-card')
    txt = pg.inner_text('.media-adm')
    ok('16 fichiers' in txt and '16 non classés' in txt, 'Médiathèque : compteurs 16 fichiers / 16 non classés', txt[:180])
    ok(pg.locator('.media-folders button', has_text='Tous les fichiers').count() == 1 and pg.locator('.media-folders button', has_text='Non classés').count() == 1, 'Colonne dossiers : Tous les fichiers, Non classés')
    ftxt = pg.inner_text('.media-folders')
    for f in ['Accueil', 'Média', 'Type · Articles', 'Type · Événements', 'Partenaires']:
        ok(f in ftxt, f'Dossiers : « {f} » présent')
    ok(pg.locator('.media-card').count() == 16, 'Grille : 16 fichiers affichés', pg.locator('.media-card').count())
    ok('utilisé · 2' in txt.lower() and 'utilisé · 1' in txt.lower() and 'libre' in txt.lower(), 'Badges Utilisé · n / Libre sur la grille', pg.locator('.media-grid').inner_text()[:300])
    pg.screenshot(path=str(OUT / 'media-grid-1440.png'))
    # tags band + filter
    ok(pg.locator('.media-tags .tag').count() == 2 and 'Campus' in pg.inner_text('.media-tags') and 'Portrait' in pg.inner_text('.media-tags'), 'Bande de tags : #Campus et #Portrait', pg.inner_text('.media-tags'))
    pg.locator('.media-tags .tag', has_text='Campus').click(); pg.wait_for_timeout(600)
    ok(pg.locator('.media-card').count() == 1, 'Filtre par tag Campus : 1 fichier', pg.locator('.media-card').count())
    pg.locator('.media-tags .tag', has_text='Campus').click(); pg.wait_for_timeout(500)
    # search, type, sort, view
    pg.fill('#media-q', 'Portrait'); pg.wait_for_timeout(600)
    ok(pg.locator('.media-card').count() == 1 and 'Portrait d’étudiant' in pg.inner_text('.media-grid'), 'Recherche « Portrait » : 1 fichier', pg.locator('.media-card').count())
    pg.fill('#media-q', ''); pg.wait_for_timeout(500)
    pg.select_option('#media-size', '12'); pg.wait_for_timeout(700)
    ok('Page 1 / 2' in pg.inner_text('.adm-pager') and pg.locator('.media-card').count() == 12, 'Pagination : 12 par page, page 1 / 2', pg.inner_text('.adm-pager'))
    pg.locator('.adm-pager').get_by_role('button', name='Suivant →').click(); pg.wait_for_timeout(600)
    ok('Page 2 / 2' in pg.inner_text('.adm-pager') and pg.locator('.media-card').count() == 4, 'Page 2 : 4 fichiers restants', pg.locator('.media-card').count())
    pg.locator('.adm-pager').get_by_role('button', name='← Précédent').click(); pg.wait_for_timeout(500)
    pg.locator('.media-viewtog button', has_text='Liste').click(); pg.wait_for_selector('.media-table')
    ok(pg.locator('.media-tr').count() >= 13, 'Vue Liste : tableau des fichiers', pg.locator('.media-tr').count())
    pg.screenshot(path=str(OUT / 'media-list-1440.png'))
    pg.locator('.media-viewtog button', has_text='Grille').click(); pg.wait_for_timeout(300)
    pg.select_option('#media-sort', 'title'); pg.wait_for_timeout(600)
    ok('Portrait d’étudiant' in pg.locator('.media-card strong').first.inner_text() or 'Petite image' in pg.locator('.media-card strong').first.inner_text(), 'Tri titre appliqué', pg.locator('.media-card strong').first.inner_text())
    pg.select_option('#media-size', '24'); pg.wait_for_timeout(500)
    # Folders: create, rename, delete
    pg.get_by_role('button', name='+ Nouveau dossier').click(); pg.fill('#nf-name', 'Reportage test'); pg.get_by_role('button', name='Créer le dossier').click(); pg.wait_for_timeout(700)
    ok(pg.locator('.media-folders button', has_text='Reportage test').count() == 1, 'Nouveau dossier créé : Reportage test')
    pg.locator('.media-folders').get_by_role('button', name='Renommer Reportage test').click(); pg.wait_for_selector('#rf-name')
    pg.fill('#rf-name', 'Reportage test 2026'); pg.get_by_role('button', name='Enregistrer', exact=True).click(); pg.wait_for_timeout(600)
    ok(pg.locator('.media-folders button', has_text='Reportage test 2026').count() == 1, 'Dossier renommé : Reportage test 2026')
    # Drawer: image with usages
    pg.locator('.media-card', has_text='Photo réunion').first.click(); pg.wait_for_selector('.media-drawer')
    dr = pg.inner_text('.media-drawer')
    ok('Utilisé dans (2)' in dr and 'Image principale' in dr or 'À propos' in dr, 'Fiche image : « Utilisé dans (2) » avec emplacement et contenu', dr[:400])
    ok('Suppression impossible' in dr and pg.get_by_role('button', name='Supprimer le fichier').count() == 0, 'Fiche image utilisée : suppression désactivée avec explication')
    ok(pg.locator('#m-title').count() == 1 and pg.locator('#m-folder').count() == 1 and pg.locator('#m-tags').count() == 1, 'Fiche : titre, alt, crédit, dossier, tags modifiables')
    # assign folder + tags to big1 via drawer
    pg.select_option('#m-folder', label='Reportage test 2026'); pg.fill('#m-tags', 'Campus, Reportage'); pg.get_by_role('button', name='Enregistrer', exact=True).click(); pg.wait_for_timeout(800)
    ok('Enregistré' in pg.inner_text('.media-adm') or pg.locator('.okmsg').count() == 1, 'Fiche : enregistrement dossier + tags confirmé')
    pg.screenshot(path=str(OUT / 'media-drawer-1440.png'))
    pg.locator('.media-drawer header').get_by_role('button', name='Fermer').click(); pg.wait_for_timeout(400)
    ok(pg.locator('.media-folders button', has_text='Reportage test 2026').inner_text().strip().endswith('1'), 'Compteur du dossier : 1 fichier', pg.locator('.media-folders button', has_text='Reportage test 2026').inner_text())
    # filter by folder
    pg.locator('.media-folders button', has_text='Reportage test 2026').click(); pg.wait_for_timeout(600)
    ok(pg.locator('.media-card').count() == 1 and 'Photo réunion' in pg.inner_text('.media-grid'), 'Filtre dossier Reportage test 2026 : 1 fichier', pg.locator('.media-card').count())
    pg.locator('.media-folders button', has_text='Tous les fichiers').click(); pg.wait_for_timeout(600)
    # delete folder (asset becomes unclassified, kept)
    pg.locator('.media-folders').get_by_role('button', name='Supprimer Reportage test 2026').click(); pg.wait_for_timeout(700)
    ok(pg.locator('.media-folders button', has_text='Reportage test 2026').count() == 0, 'Dossier supprimé')
    # Import multiple with a new file + a duplicate of big1
    pg.set_input_files('.media-adm input[type=file]', [str(F / 'fresh.jpg'), str(F / 'large1.jpg')])
    pg.wait_for_selector('.media-results', timeout=15000); pg.wait_for_timeout(1800)
    res = pg.inner_text('.media-results')
    ok('fresh.jpg' in res and 'Ajouté' in res and 'large1.jpg' in res and 'Doublon' in res and 'réutilisé' in res, 'Import multiple : 1 ajouté + 1 doublon réutilisé', res)
    ok(pg.locator('.media-card').count() == 17, 'Import : total 17 fichiers (doublon non dupliqué)', pg.locator('.media-card').count())
    pg.screenshot(path=str(OUT / 'media-import-1440.png'))
    # free image delete: open fresh.jpg? locate by credit? fresh credit empty title empty -> file name not shown; search fresh? search uses original_name 'fresh.jpg' -> find card, open, delete
    pg.fill('#media-q', 'fresh'); pg.wait_for_timeout(700)
    ok(pg.locator('.media-card').count() == 1, 'Recherche par nom d’origine (fresh.jpg) : 1 fichier', pg.locator('.media-card').count())
    pg.locator('.media-card').first.click(); pg.wait_for_selector('.media-drawer')
    ok('Libre' in pg.inner_text('.media-drawer') and pg.get_by_role('button', name='Supprimer le fichier').count() == 1, 'Fichier libre : bouton Supprimer disponible')
    # Utiliser dans...
    pg.get_by_role('button', name='Utiliser dans…').click(); pg.wait_for_selector('.picker-box')
    slotBtns = pg.locator('.picker-box .picker-grid button')
    ok(slotBtns.count() > 20, 'Utiliser dans… : liste des emplacements du site', slotBtns.count())
    slotBtns.filter(has_text='À propos · image principale').first.click(); pg.wait_for_timeout(900)
    ok('associé à l’emplacement' in pg.inner_text('.media-adm') or pg.locator('.okmsg').count() == 1, 'Utiliser dans… : fichier associé à un emplacement')
    ok('Utilisé dans (1)' in pg.inner_text('.media-drawer'), 'Fiche mise à jour : Utilisé dans (1)', pg.inner_text('.media-usages')[:150])
    pg.screenshot(path=str(OUT / 'media-usages-1440.png'))
    # delete now blocked (used) -> remove usage impossible from drawer; close and delete fresh? Use another free image via small12 maybe; test delete via newly imported fresh now used; so test delete on a free small image instead.
    pg.locator('.media-drawer header').get_by_role('button', name='Fermer').click(); pg.wait_for_timeout(300)
    pg.fill('#media-q', 'Petite image 12'); pg.wait_for_timeout(700)
    pg.locator('.media-card').first.click(); pg.wait_for_selector('.media-drawer')
    pg.get_by_role('button', name='Supprimer le fichier').click(); pg.wait_for_timeout(200)
    pg.get_by_role('button', name='Confirmer la suppression du fichier').click(); pg.wait_for_timeout(900)
    ok(pg.locator('.media-card').count() == 0, 'Suppression d’un fichier libre confirmée : retiré de la liste', pg.locator('.media-card').count())
    pg.fill('#media-q', ''); pg.wait_for_timeout(500)
    # Pages du site : pick from mediatheque without leaving the page
    before_media = len(json.loads(urllib.request.urlopen(urllib.request.Request(BASE + '/api/admin/media?pageSize=100', headers={'Cookie': admin_cookie, 'X-Requested-With': 'ict-admin'})).read())['items'])
    pg.locator('.adm-snav button', has_text='Pages du site').click(); pg.wait_for_selector('.pages-list')
    pg.locator('.pages-row', has_text='Créatifs').get_by_role('button', name='Ouvrir la page').click(); pg.wait_for_selector('.pages-sec')
    pg.locator('.pages-slot button', has_text='Choisir une photo').first.click(); pg.wait_for_selector('.picker-box')
    ok('Choisir une photo' in pg.inner_text('.picker-box'), 'Pages : « Choisir une photo » ouvre la médiathèque sans quitter la page')
    pg.locator('.picker-box .media-card').first.click(); pg.wait_for_timeout(900)
    ok('Photo choisie depuis la médiathèque' in pg.inner_text('.pages-adm') or pg.locator('.okmsg').count() == 1, 'Pages : photo existante réutilisée (aucun nouvel envoi)')
    ok(pg.locator('.pages-adm .page-head h1').inner_text().strip() == 'Créatifs', 'Pages : toujours sur le détail de la page Créatifs')
    after_media = len(json.loads(urllib.request.urlopen(urllib.request.Request(BASE + '/api/admin/media?pageSize=100', headers={'Cookie': admin_cookie, 'X-Requested-With': 'ict-admin'})).read())['items'])
    ok(after_media == before_media, 'Pages : aucun fichier ajouté à la médiathèque', [before_media, after_media])
    pg.screenshot(path=str(OUT / 'pages-picker-1440.png'))
    # Items : choose cover from mediatheque
    pg.locator('.adm-snav button', has_text='Rédaction').click(); pg.wait_for_selector('.redaction'); pg.wait_for_selector('.item-row-wrap')
    pg.locator('.red-actions button', has_text='Nouvel article').click(); pg.wait_for_selector('.ed'); pg.wait_for_selector('#f-title')
    pg.locator('.ed-panel').get_by_role('button', name='Choisir une photo').click(); pg.wait_for_selector('.picker-box')
    pg.locator('.picker-box .media-card').first.click(); pg.wait_for_timeout(500)
    ok(pg.locator('.ed-cover img').count() == 1, 'Rédaction : couverture choisie depuis la médiathèque dans l’éditeur (aperçu affiché)')
    ok(pg.locator('#cr-cover').is_visible(), 'Rédaction : crédit toujours disponible pour un nouvel envoi')
    pg.once('dialog', lambda d: d.accept())
    pg.locator('.ed-top-l').get_by_role('button', name='← Retour').click(); pg.wait_for_selector('.item-row-wrap')
    logs.append(('admin', errs))
    stateA = ctx.storage_state(); ctx.close()
    # ================= ADMIN mobile =================
    ctxm = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, storage_state=stateA)
    pgm = ctxm.new_page(); pgm.goto(BASE + '/admin', wait_until='networkidle'); pgm.wait_for_selector('.adm-shell'); pgm.wait_for_timeout(600)
    pgm.locator('.adm-bottom button', has_text='Médias').click(); pgm.wait_for_selector('.media-layout'); pgm.wait_for_selector('.media-card'); pgm.wait_for_timeout(500)
    dims = pgm.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})'); ok(dims['w'] <= dims['vw'], 'Mobile Médiathèque : aucun débordement horizontal', dims)
    pgm.screenshot(path=str(OUT / 'media-mobile-390.png'))
    pgm.locator('.media-card').first.click(); pgm.wait_for_selector('.media-drawer'); pgm.wait_for_timeout(400)
    dims = pgm.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})'); ok(dims['w'] <= dims['vw'], 'Mobile fiche fichier : aucun débordement horizontal', dims)
    pgm.screenshot(path=str(OUT / 'media-fiche-mobile-390.png'))
    ctxm.close()
    # ================= INTERN =================
    ctx2 = b.new_context(viewport={'width': 1440, 'height': 900})
    pg2 = ctx2.new_page(); errs2 = []
    pg2.on('pageerror', lambda e: errs2.append('page:' + str(e)))
    pg2.on('console', lambda m: errs2.append('console:' + m.text) if m.type == 'error' and '401' not in m.text else None)
    login(pg2, 'stagiaire@test.local', INTERN_PW)
    pg2.locator('.adm-snav button', has_text='Médiathèque').click(); pg2.wait_for_selector('.media-layout'); pg2.wait_for_selector('.media-card')
    ok(pg2.get_by_role('button', name='+ Nouveau dossier').count() == 0, 'Stagiaire : pas de bouton Nouveau dossier')
    ok(pg2.locator('.media-folders').get_by_role('button', name='Renommer Non classés').count() == 0 and pg2.locator('.media-folder-tools').count() == 0, 'Stagiaire : aucun outil de gestion des dossiers')
    pg2.fill('#media-q', 'Photo réunion'); pg2.wait_for_timeout(700)
    pg2.locator('.media-card').first.click(); pg2.wait_for_selector('.media-drawer')
    ok(pg2.locator('#m-title').count() == 0 and 'lecture seule' in pg2.inner_text('.media-drawer'), 'Stagiaire : fichier d’un autre en lecture seule (pas de formulaire)')
    ok(pg2.get_by_role('button', name='Utiliser dans…').count() == 0 and pg2.get_by_role('button', name='Supprimer le fichier').count() == 0, 'Stagiaire : ni « Utiliser dans… » ni suppression')
    pg2.locator('.media-drawer header').get_by_role('button', name='Fermer').click()
    pg2.fill('#media-q', 'Photo stagiaire'); pg2.wait_for_timeout(700)
    pg2.locator('.media-card').first.click(); pg2.wait_for_selector('.media-drawer')
    ok(pg2.locator('#m-title').count() == 1 and pg2.get_by_role('button', name='Enregistrer', exact=True).count() == 1, 'Stagiaire : peut modifier les métadonnées de son propre fichier')
    ok(pg2.get_by_role('button', name='Utiliser dans…').count() == 0, 'Stagiaire : pas de bouton « Utiliser dans… » (emplacements réservés à l’admin)')
    pg2.screenshot(path=str(OUT / 'media-intern-1440.png'))
    logs.append(('intern', errs2)); ctx2.close()
    b.close()
    print('logs:', json.dumps(logs, ensure_ascii=False))
    print(f'\nRÉSULTAT: {PASS} réussis, {FAIL} échoués')
    if FAIL:
        print('Échecs:\n - ' + '\n - '.join(FAILS)); sys.exit(1)
finally:
    srv.terminate()
    try: srv.wait(timeout=5)
    except Exception: srv.kill()
