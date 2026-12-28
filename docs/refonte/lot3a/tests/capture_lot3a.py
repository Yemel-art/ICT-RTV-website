import os, sys, time, shutil, subprocess, json
from pathlib import Path
from playwright.sync_api import sync_playwright

PROJ = Path(r'E:\site de la radio-admin')
OUT = PROJ / 'docs' / 'refonte' / 'lot3a'
OUT.mkdir(parents=True, exist_ok=True)
RUN = Path(r'C:\Users\NICK-TECH\AppData\Local\Temp\opencode\lot3a\shots-run')
if RUN.exists():
    shutil.rmtree(RUN)
RUN.mkdir(parents=True)
FX = Path(r'C:\Users\NICK-TECH\AppData\Local\Temp\opencode\lot3a')
CHROME = r'C:\Users\NICK-TECH\AppData\Local\ms-playwright\chromium-1248\chrome-win64\chrome.exe'
PORT = 3995
BASE = f'http://127.0.0.1:{PORT}'
DB = RUN / 'ict.db'
UPL = RUN / 'uploads'
TMP = RUN / 'tmp'
os.makedirs(UPL, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
env = {**os.environ, 'DB_PATH': str(DB), 'UPLOAD_DIR': str(UPL), 'UPLOAD_TMP_DIR': str(TMP),
       'PORT': str(PORT), 'HOST': '127.0.0.1', 'MAX_UPLOAD_MB': '5', 'COOKIE_SECURE': 'false'}
pw = 'test-password-1234'
subprocess.run(['node', 'node_modules/tsx/dist/cli.mjs', 'server/create-admin.ts', 'admin@test.local', pw],
               cwd=str(PROJ), env=env, check=True, capture_output=True)
srv = subprocess.Popen(['node', 'node_modules/tsx/dist/cli.mjs', 'server/index.ts'],
                       cwd=str(PROJ), env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
import urllib.request
for _ in range(120):
    try:
        urllib.request.urlopen(BASE + '/api/items/news', timeout=1).read()
        break
    except Exception:
        time.sleep(0.25)
else:
    print(srv.stdout.read().decode('utf-8', 'replace')[-3000:])
    sys.exit('server not up')

logs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME)

        def login(ctx):
            pg = ctx.new_page()
            pg.goto(BASE + '/admin', wait_until='networkidle')
            pg.fill('#email', 'admin@test.local')
            pg.fill('#password', pw)
            pg.click('button.block.btn')
            pg.wait_for_selector('.adm-nav', timeout=15000)
            return pg

        # ---------- Desktop 1440 ----------
        ctx = b.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=1)
        pg = login(ctx)
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append('console:' + m.text) if m.type == 'error' else None)
        pg.on('requestfailed', lambda r: errs.append('reqfail:' + r.url))
        # Événements -> + Ajouter -> crédit -> image -> cadre -> sans recadrage -> aperçu WebP
        pg.click('.adm-nav button:has-text("Événements")')
        pg.wait_for_selector('button:has-text("+ Ajouter")')
        pg.click('button:has-text("+ Ajouter")')
        pg.wait_for_selector('#cr')
        pg.fill('#cr', 'Rédaction ICT.RTV')
        pg.set_input_files('input[type=file]', str(PROJ / 'docs' / 'mockups' / 'assets' / 'img' / 'equipe-reunion.webp'))
        pg.wait_for_selector('.cr .cr-frame img', timeout=10000)
        pg.wait_for_timeout(500)
        pg.screenshot(path=str(OUT / 'envoi-recadrage-1440.png'))
        pg.click('.cr-acts button:has-text("Utiliser ce cadrage")')
        pg.wait_for_selector('.slot-pv img[src*="/uploads/"]', timeout=20000)
        pg.locator('.slot-pv').scroll_into_view_if_needed()
        pg.wait_for_timeout(500)
        dims = pg.evaluate("({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight})")
        pg.screenshot(path=str(OUT / 'envoi-apercu-1440.png'))
        logs.append(('envoi-apercu', '1440', dims, errs))
        # Podcasts -> fichier vidéo refusé dans le formulaire -> message clair (YouTube)
        errs2 = []
        pg.on('pageerror', lambda e: errs2.append(str(e)))
        pg.click('.adm-nav button:has-text("Podcasts")')
        pg.wait_for_selector('button:has-text("+ Ajouter")')
        pg.click('button:has-text("+ Ajouter")')
        pg.wait_for_selector('#cr')
        pg.set_input_files('input[type=file]', str(FX / 'corrupt.mp4'))
        pg.wait_for_selector('.err[role=alert]', timeout=15000)
        pg.locator('.err[role=alert]').scroll_into_view_if_needed()
        pg.wait_for_timeout(300)
        errtext = pg.inner_text('.err[role=alert]')
        pg.screenshot(path=str(OUT / 'envoi-erreur-1440.png'))
        logs.append(('envoi-erreur', '1440', errtext, errs2))
        ctx.close()

        # ---------- Mobile 390 ----------
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = login(ctx)
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.click('.adm-nav button:has-text("Événements")')
        pg.wait_for_selector('button:has-text("+ Ajouter")')
        pg.click('button:has-text("+ Ajouter")')
        pg.wait_for_selector('#cr')
        pg.fill('#cr', 'Rédaction ICT.RTV')
        pg.set_input_files('input[type=file]', str(FX / 'large.png'))
        pg.wait_for_selector('.cr .cr-frame img', timeout=10000)
        pg.wait_for_timeout(500)
        pg.click('.cr-acts button:has-text("Utiliser ce cadrage")')
        pg.wait_for_selector('.slot-pv img[src*="/uploads/"]', timeout=20000)
        pg.locator('.slot-pv').scroll_into_view_if_needed()
        pg.wait_for_timeout(500)
        dims = pg.evaluate("({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,vw:innerWidth})")
        pg.screenshot(path=str(OUT / 'envoi-apercu-390.png'))
        logs.append(('envoi-apercu', '390', dims, errs))
        ctx.close()
        b.close()

    # Vérifier ce qui a été réellement stocké par le parcours UI
    files = sorted(os.listdir(UPL))
    print('uploads:', files)
    for f in files:
        print('  ', f, os.path.getsize(UPL / f))
    print('logs:', json.dumps(logs, ensure_ascii=False, indent=1))
finally:
    srv.terminate()
    try:
        srv.wait(timeout=5)
    except Exception:
        srv.kill()
