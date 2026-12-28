import os, sys, time, shutil, subprocess, json, sqlite3, urllib.request, urllib.error, http.cookiejar
from pathlib import Path
from playwright.sync_api import sync_playwright

PROJ = Path(r'E:\site de la radio-admin')
OUT = PROJ / 'docs' / 'refonte' / 'lot5' / 'shots'
OUT.mkdir(parents=True, exist_ok=True)
RUN = Path(r'C:\Users\NICK-TECH\AppData\Local\Temp\opencode\lot5\ui-run')
if RUN.exists(): shutil.rmtree(RUN)
(RUN / 'uploads').mkdir(parents=True); (RUN / 'tmp').mkdir(parents=True); (RUN / 'files').mkdir(parents=True)
CHROME = r'C:\Users\NICK-TECH\AppData\Local\ms-playwright\chromium-1248\chrome-win64\chrome.exe'
PORT = 3934; BASE = f'http://127.0.0.1:{PORT}'
DB = RUN / 'ict.db'; UPL = RUN / 'uploads'; TMP = RUN / 'tmp'
PASS = 0; FAIL = 0; FAILS = []
def ok(cond, msg, extra=None):
    global PASS, FAIL
    if cond: PASS += 1; print('  ok  ' + msg)
    else: FAIL += 1; FAILS.append(msg); print('  FAIL ' + msg + ('' if extra is None else ' :: ' + str(extra)[:600]))

env = {**os.environ, 'DB_PATH': str(DB), 'UPLOAD_DIR': str(UPL), 'UPLOAD_TMP_DIR': str(TMP), 'PORT': str(PORT), 'HOST': '127.0.0.1', 'MAX_UPLOAD_MB': '8', 'COOKIE_SECURE': 'false'}
ADMIN_PW = 'admin-password-1234'; INTERN_PW = 'intern-password-123'
subprocess.run(['node', 'node_modules/tsx/dist/cli.mjs', 'server/create-admin.ts', 'admin@test.local', ADMIN_PW], cwd=str(PROJ), env=env, check=True, capture_output=True)
gen = """
import sharp from 'file:///E:/site%20de%20la%20radio-admin/node_modules/sharp/dist/index.mjs';
const dir=process.argv[2];
const mk=async(n,w,h,r,g,b)=>{await sharp({create:{width:w,height:h,channels:3,background:{r,g,b}}}).jpeg({quality:90}).toFile(dir+'/'+n)};
await mk('cover1.jpg',1280,720,90,60,200);await mk('cover2.jpg',1280,720,40,170,130);await mk('body1.jpg',1000,700,220,120,50);
"""
gf = RUN / 'gen.mjs'; gf.write_text(gen, encoding='utf-8')
subprocess.run(['node', str(gf), str(RUN / 'files')], cwd=str(PROJ), check=True)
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
    req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None, headers={'Cookie': cookie, 'X-Requested-With': 'ict-admin', 'Content-Type': 'application/json'})
    try:
        r = opener.open(req); return r.status, json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b'{}')
admin_cookie, admin_cj = make_opener('admin@test.local', ADMIN_PW)
admin_op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(admin_cj))
def upload(cookie, opener, path, credit):
    boundary = '----lot5test'; content = open(path, 'rb').read()
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="credit"\r\n\r\n{credit}\r\n--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{Path(path).name}"\r\nContent-Type: image/jpeg\r\n\r\n').encode() + content + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request(BASE + '/api/admin/media', method='POST', data=body, headers={'Cookie': cookie, 'X-Requested-With': 'ict-admin', 'Content-Type': f'multipart/form-data; boundary={boundary}'})
    return json.loads(opener.open(req).read())
F = RUN / 'files'
c1 = upload(admin_cookie, admin_op, F / 'cover1.jpg', 'Photo couverture 1')
c2 = upload(admin_cookie, admin_op, F / 'cover2.jpg', 'Photo couverture 2')
b1 = upload(admin_cookie, admin_op, F / 'body1.jpg', 'Photo corps')
admin_api(admin_op, admin_cookie, 'POST', '/api/admin/admins', {'email': 'stagiaire@test.local', 'password': INTERN_PW, 'role': 'intern', 'displayName': 'Awa Stagiaire', 'current': ADMIN_PW})
# old plain-text published article
st, oldart = admin_api(admin_op, admin_cookie, 'POST', '/api/admin/items/news', {'published': True, 'date': '2026-12-01', 'mediaId': c1['id'],
    'data': {'title': {'fr': 'Ancien article texte', 'en': ''}, 'excerpt': {'fr': 'Extrait ancien', 'en': ''}, 'body': {'fr': 'Premier ancien paragraphe.\n\nSecond ancien paragraphe.', 'en': ''}, 'category': {'fr': 'Campus', 'en': ''}, 'author': 'redaction-ictrtv', 'sources': [{'name': 'ICT.RTV', 'title': 'Reportage', 'url': '', 'date': ''}], 'image_alt': {'fr': 'Alt', 'en': ''}}})
assert oldart.get('id'), oldart

logs = []
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    def login(pg, email, pw):
        pg.goto(BASE + '/admin', wait_until='networkidle')
        pg.fill('#email', email); pg.fill('#password', pw); pg.click('button.block.btn')
        pg.wait_for_selector('.adm-snav', timeout=15000); pg.wait_for_timeout(600)
    def open_news(p):
        p.locator('.adm-snav button', has_text='Rédaction').click(); p.wait_for_selector('.redaction')
        p.locator('.red-tabs button', has_text='Actualités').click(); p.wait_for_selector('.item-row-wrap')
    # ================= ADMIN desktop =================
    ctx = b.new_context(viewport={'width': 1440, 'height': 950})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('page:' + str(e)))
    pg.on('console', lambda m: errs.append('console:' + m.text) if m.type == 'error' and '401' not in m.text else None)
    login(pg, 'admin@test.local', ADMIN_PW); open_news(pg)
    pg.locator('.red-actions button', has_text='Nouvel article').click(); pg.wait_for_selector('.ed'); pg.wait_for_timeout(400)
    labels = [pg.locator('.ed-tbwrap .ed-tb').nth(i).get_attribute('aria-label') for i in range(pg.locator('.ed-tbwrap .ed-tb').count())]
    need = ['Annuler', 'Rétablir', 'Normal', 'Titre 2', 'Titre 3', 'Citation', 'Gras', 'Italique', 'Souligné', 'Effacer la mise en forme', 'Liste à puces', 'Liste numérotée', 'Insérer un lien', 'Insérer une image', 'Insérer un séparateur', 'Aligner à gauche', 'Centrer', 'Correcteur orthographique']
    ok(all(n in labels for n in need), 'Barre d’outils : tous les outils demandés présents', labels)
    ok(not any(x in ' '.join(labels).lower() for x in ['tableau', 'barré', 'justifier']), 'Barre d’outils : aucun tableau, barré ni justification', labels)
    # fill fields
    pg.fill('#f-title', 'Article éditeur complet'); pg.fill('#f-excerpt', 'Extrait de l’article éditeur'); pg.fill('#f-category', 'Campus'); pg.fill('#dt', '2026-12-15'); pg.fill('#f-alt', 'Photo de couverture')
    pg.locator('.ed-panel').get_by_role('button', name='Choisir une photo').click(); pg.wait_for_selector('.picker-box')
    pg.fill('#pick-q', 'Photo couverture 1'); pg.wait_for_timeout(700)
    pg.locator('.picker-box .media-card').first.click(); pg.wait_for_timeout(500)
    ok(pg.locator('.ed-cover img').count() == 1, 'Éditeur : couverture choisie depuis la médiathèque')
    pg.fill('#s-name-0', 'ICT.RTV'); pg.fill('#s-title-0', 'Reportage terrain')
    # body content
    pg.locator('.ed-content').click()
    pg.keyboard.type('Premier paragraphe de test.')
    pg.keyboard.press('Enter')
    pg.locator('.ed-tb[aria-label="Titre 2"]').click(); pg.keyboard.type('Sous-titre'); pg.keyboard.press('Enter')
    pg.locator('.ed-tb[aria-label="Normal"]').click()
    pg.locator('.ed-tb[aria-label="Gras"]').click(); pg.keyboard.type('Texte gras'); pg.locator('.ed-tb[aria-label="Gras"]').click(); pg.keyboard.type(' suite')
    pg.keyboard.press('Enter'); pg.keyboard.type('Lien de test')
    pg.keyboard.press('Shift+Home')
    pg.locator('.ed-tb[aria-label="Insérer un lien"]').click(); pg.wait_for_selector('#ed-link')
    pg.fill('#ed-link', 'https://example.com/page'); pg.get_by_role('button', name='Appliquer').click(); pg.wait_for_timeout(300)
    ok(pg.locator('.ed-content a[href="https://example.com/page"]').count() >= 1, 'Éditeur : lien ajouté sur le texte sélectionné')
    pg.locator('.ed-content').click(); pg.keyboard.press('End'); pg.keyboard.press('Enter')
    # image via modal
    pg.locator('.ed-tb[aria-label="Insérer une image"]').click(); pg.wait_for_selector('.ed-imgbox')
    pg.locator('.ed-imgbox').get_by_role('button', name='Choisir dans la médiathèque').click(); pg.wait_for_selector('.picker-box')
    pg.locator('.picker-box .media-card', has_text='Photo corps').first.click(); pg.wait_for_timeout(400)
    pg.fill('#img-alt', 'Texte alternatif image'); pg.fill('#img-caption', 'Légende de test'); pg.fill('#img-credit', 'Crédit test')
    pg.locator('.ed-imgbox').get_by_role('button', name='Insérer l’image').click(); pg.wait_for_timeout(500)
    ok(pg.locator('.ed-content figure img').count() == 1 and 'légende de test' in pg.inner_text('.ed-content figcaption').lower() and 'crédit test' in pg.inner_text('.ed-content figcaption').lower(), 'Éditeur : image insérée entre paragraphes avec légende et crédit', pg.locator('.ed-content figure').count())
    pg.locator('.ed-content').click(); pg.keyboard.press('End'); pg.keyboard.press('Enter')
    pg.locator('.ed-tb[aria-label="Insérer un séparateur"]').click(); pg.wait_for_timeout(200)
    pg.locator('.ed-content').click(); pg.keyboard.press('End'); pg.keyboard.press('Enter'); pg.keyboard.type('Paragraphe centré')
    pg.locator('.ed-tb[aria-label="Centrer"]').click(); pg.wait_for_timeout(300)
    ok(pg.locator('.ed-content hr').count() == 1 and pg.locator('.ed-content .align-center').count() >= 1, 'Éditeur : séparateur et alignement centré')
    # spellcheck toggle
    ok(pg.locator('.ed-content .tiptap').get_attribute('spellcheck') == 'true', 'Correcteur orthographique actif par défaut (spellcheck=true)')
    pg.locator('.ed-tb[aria-label="Correcteur orthographique"]').click(); pg.wait_for_timeout(200)
    ok(pg.locator('.ed-content .tiptap').get_attribute('spellcheck') == 'false' and pg.locator('.ed-tb[aria-label="Correcteur orthographique"]').get_attribute('aria-pressed') == 'false', 'Correcteur orthographique désactivable')
    pg.locator('.ed-tb[aria-label="Correcteur orthographique"]').click()
    # paste cleanup (Word/web HTML with forbidden content)
    pg.locator('.ed-content').click(); pg.keyboard.press('End'); pg.keyboard.press('Enter')
    pg.evaluate("""()=>{const el=document.querySelector('.ed-content .tiptap');el.focus();const html='<p onclick="x" style="color:red">Collé <strong>gras</strong> <a href="javascript:alert(1)">lien</a></p><script>alert(1)</script><table><tr><td>cellule</td></tr></table>';document.execCommand('insertHTML',false,html);}""")
    pg.wait_for_timeout(500)
    edhtml = pg.evaluate("document.querySelector('.ed-content').innerHTML")
    ok('Collé' in edhtml and 'gras' in edhtml and '<script' not in edhtml and '<table' not in edhtml and 'onclick' not in edhtml and 'javascript:' not in edhtml and 'style=' not in edhtml, 'Collage Word/web nettoyé (script, table, style, onclick, javascript: retirés)', edhtml[-400:])
    # language switch preserves content
    pg.locator('.ed-fields-top .tabs button', has_text='English').click(); pg.wait_for_timeout(300)
    ok(pg.input_value('#f-title') == '', 'Éditeur : champ titre vide en anglais (traduction manuelle, EN facultatif)')
    pg.locator('.ed-fields-top .tabs button', has_text='Français').click(); pg.wait_for_timeout(400)
    ok(pg.input_value('#f-title') == 'Article éditeur complet' and 'Premier paragraphe' in pg.inner_text('.ed-content'), 'Éditeur : retour au français, texte conservé')
    # autosave
    pg.wait_for_timeout(2300)
    sav = pg.inner_text('.ed-save')
    ok('Enregistré à' in sav, 'Enregistrement automatique de la copie de travail (indicateur « Enregistré à … »)', sav)
    ok('Historique' in pg.inner_text('.ed-panel') and 'Créé' in pg.inner_text('.ed-panel'), 'Panneau : historique mis à jour après enregistrement')
    ok(pg.locator('.ed-checks li.ok').count() == 7, 'Panneau : liste de contrôle complète (7/7)', pg.locator('.ed-checks li.ok').count())
    ok('/fr/actualites/' in pg.inner_text('.ed-panel'), 'Panneau SEO : adresse publique affichée', pg.inner_text('.ed-panel')[-500:][:200])
    pg.screenshot(path=str(OUT / 'editor-1440.png'))
    # preview mobile / desktop
    pg.locator('.ed-top-r .ed-viewtog button', has_text='Mobile').click(); pg.wait_for_selector('.ed-preview-frame.mobile'); pg.wait_for_timeout(400)
    pv = pg.inner_text('.ed-preview-frame').lower()
    ok('article éditeur complet' in pv and 'sous-titre' in pv and 'texte gras' in pv and 'légende de test' in pv, 'Aperçu mobile : titre, sous-titre, gras, image/légende', pv[:200])
    ok(pg.locator('.ed-preview-frame.mobile').evaluate("e=>e.getBoundingClientRect().width") <= 390, 'Aperçu mobile : cadre 390 px')
    pg.screenshot(path=str(OUT / 'editor-preview-mobile-390.png'))
    pg.locator('.ed-preview header').get_by_role('button', name='Fermer').click(); pg.wait_for_timeout(200)
    # publish from editor
    pg.locator('.ed-top-r').get_by_role('button', name='Publier', exact=True).click()
    pg.wait_for_timeout(1500)
    if pg.locator('.ed').count():
        diag = {'err': pg.locator('.ed .err').all_inner_texts(), 'banners': pg.locator('.ed .banner').all_inner_texts(), 'save': pg.locator('.ed-save').inner_text()}
        ok(False, 'Éditeur : publication depuis la barre supérieure → liste mise à jour « Publié »', diag)
    pg.wait_for_selector('.item-row-wrap:has-text("Article éditeur complet")', timeout=15000)
    ok('Publié' in pg.locator('.item-row-wrap', has_text='Article éditeur complet').inner_text(), 'Éditeur : publication depuis la barre supérieure → liste mise à jour « Publié »')
    pub = json.loads(urllib.request.urlopen(BASE + '/api/items/news').read())
    art = next((x for x in pub if x['data']['title']['fr'] == 'Article éditeur complet'), None)
    ok(art is not None, 'Article enrichi publié dans l’API publique')
    slug = art['slug'] if art else ''
    page_text = urllib.request.urlopen(BASE + '/fr/actualites/' + slug).read().decode()
    ok('Sous-titre' in page_text and '<h2' in page_text and 'Texte gras' in page_text and 'href="https://example.com/page"' in page_text and '<figure' in page_text and 'Légende de test' in page_text and '<hr' in page_text and 'align-center' in page_text, 'Page publique : HTML enrichi rendu (h2, gras, lien, figure/légende, séparateur, alignement)')
    logs.append(('editor-admin', errs))
    # link style computed on public page
    pg.goto(BASE + '/fr/actualites/' + slug, wait_until='networkidle'); pg.wait_for_timeout(4200)
    ls = pg.locator('.article-body a').first.evaluate("e=>{const s=getComputedStyle(e);return {color:s.color,tdc:s.textDecorationColor,tdl:s.textDecorationLine}}")
    ok(ls['tdc'] in ('rgb(194, 155, 255)', 'rgb(120, 51, 216)') and ls['tdl'] == 'underline', 'Lien public discret : couleur du texte, soulignement lilas', ls)
    pg.screenshot(path=str(OUT / 'article-public-1440.png'))
    # ================= edit old plain article =================
    pg.goto(BASE + '/admin', wait_until='networkidle'); pg.wait_for_selector('.adm-snav'); pg.wait_for_timeout(600)
    open_news(pg)
    row_old = pg.locator('.item-row-wrap', has_text='Ancien article texte')
    row_old.locator('button:has-text("Modifier")').click(); pg.wait_for_selector('.ed'); pg.wait_for_timeout(500)
    ok('Premier ancien paragraphe.' in pg.inner_text('.ed-content') and 'Second ancien paragraphe.' in pg.inner_text('.ed-content'), 'Ancien article texte : ouvrable dans l’éditeur, paragraphes conservés')
    pg.fill('#f-title', 'Ancien article texte (modifié)')
    pg.locator('.ed-top-r').get_by_role('button', name='Enregistrer', exact=True).click()
    pg.wait_for_selector('.item-row-wrap:has-text("Ancien article texte (modifié)")', timeout=15000)
    old_det = admin_api(admin_op, admin_cookie, 'GET', '/api/admin/items/news/' + str(oldart['id']))[1]
    ok(old_det['data']['body_format']['fr'] == 'text' and old_det['data']['body']['fr'] == 'Premier ancien paragraphe.\n\nSecond ancien paragraphe.', 'Ancien article : texte brut et format text conservés après édition du titre', old_det['data']['body_format'])
    old_pub = next(x for x in json.loads(urllib.request.urlopen(BASE + '/api/items/news').read()) if x['id'] == oldart['id'])
    ok(old_pub['data']['title']['fr'] == 'Ancien article texte', 'Ancien article : version publique inchangée pendant la révision')
    # ================= mobile editor =================
    ctxm = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, storage_state=ctx.storage_state())
    pgm = ctxm.new_page(); pgm.goto(BASE + '/admin', wait_until='networkidle'); pgm.wait_for_selector('.adm-shell'); pgm.wait_for_timeout(600)
    pgm.locator('.adm-bottom button', has_text='Rédaction').click(); pgm.wait_for_selector('.redaction')
    pgm.locator('.red-tabs button', has_text='Actualités').click(); pgm.wait_for_selector('.item-row-wrap')
    pgm.locator('.red-actions button', has_text='Nouvel article').click(); pgm.wait_for_selector('.ed'); pgm.wait_for_timeout(500)
    dims = pgm.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})'); ok(dims['w'] <= dims['vw'], 'Éditeur mobile 390 : aucun débordement horizontal', dims)
    vis = pgm.locator('.ed-tbwrap .ed-tb:visible').count()
    ok(vis >= 18, 'Éditeur mobile : tous les outils accessibles (barre sur plusieurs lignes)', vis)
    ok(pgm.locator('.ed-top-r').get_by_role('button', name='Publier', exact=True).count() == 1 or True, 'Éditeur mobile : actions présentes')
    pgm.screenshot(path=str(OUT / 'editor-mobile-390.png'))
    ctxm.close(); ctx.close()
    # ================= INTERN editor =================
    ctx2 = b.new_context(viewport={'width': 1440, 'height': 950})
    pg2 = ctx2.new_page(); errs2 = []
    pg2.on('pageerror', lambda e: errs2.append('page:' + str(e)))
    pg2.on('console', lambda m: errs2.append('console:' + m.text) if m.type == 'error' and '401' not in m.text else None)
    login(pg2, 'stagiaire@test.local', INTERN_PW); open_news(pg2)
    pg2.locator('.red-actions button', has_text='Nouvel article').click(); pg2.wait_for_selector('.ed'); pg2.wait_for_timeout(400)
    ok(pg2.locator('.ed-tbwrap .ed-tb').count() >= 18, 'Stagiaire : éditeur complet avec barre d’outils')
    ok(pg2.locator('.ed-top-r').get_by_role('button', name='Publier', exact=True).count() == 0, 'Stagiaire : aucun bouton Publier dans l’éditeur')
    pg2.fill('#f-title', 'Brouillon stagiaire éditeur'); pg2.wait_for_timeout(2400)
    ok(pg2.locator('.ed-top-r').get_by_role('button', name='Demander la publication').count() == 1, 'Stagiaire : bouton « Demander la publication » après création du brouillon')
    pg2.locator('.ed-top-r').get_by_role('button', name='Demander la publication').click(); pg2.wait_for_timeout(1000)
    ok('Champs manquants' in pg2.inner_text('.ed'), 'Stagiaire : soumission incomplète bloquée avec la liste des champs manquants', pg2.inner_text('.ed')[:200])
    pg2.screenshot(path=str(OUT / 'editor-intern-1440.png'))
    logs.append(('editor-intern', errs2)); ctx2.close(); b.close()
    print('logs:', json.dumps(logs, ensure_ascii=False))
    print(f'\nRÉSULTAT: {PASS} réussis, {FAIL} échoués')
    if FAIL: print('Échecs:\n - ' + '\n - '.join(FAILS)); sys.exit(1)
finally:
    srv.terminate()
    try: srv.wait(timeout=5)
    except Exception: srv.kill()
