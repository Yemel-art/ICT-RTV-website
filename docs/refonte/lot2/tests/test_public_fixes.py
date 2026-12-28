import os, sys, time, shutil, subprocess, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
PROJ = Path(r'E:\site de la radio-admin')
OUT = PROJ / 'docs' / 'refonte' / 'lot2' / 'shots'
OUT.mkdir(parents=True, exist_ok=True)
RUN = Path(r'C:\Users\NICK-TECH\AppData\Local\Temp\opencode\lot2\public-run')
if RUN.exists(): shutil.rmtree(RUN)
(RUN / 'uploads').mkdir(parents=True); (RUN / 'tmp').mkdir(parents=True)
CHROME = r'C:\Users\NICK-TECH\AppData\Local\ms-playwright\chromium-1248\chrome-win64\chrome.exe'
PORT = 3942; BASE = f'http://127.0.0.1:{PORT}'
env = {**os.environ, 'DB_PATH': str(RUN / 'ict.db'), 'UPLOAD_DIR': str(RUN / 'uploads'), 'UPLOAD_TMP_DIR': str(RUN / 'tmp'), 'PORT': str(PORT), 'HOST': '127.0.0.1', 'COOKIE_SECURE': 'false'}
subprocess.run(['node', 'node_modules/tsx/dist/cli.mjs', 'server/create-admin.ts', 'admin@test.local', 'admin-password-1234'], cwd=str(PROJ), env=env, check=True, capture_output=True)
srv = subprocess.Popen(['node', 'node_modules/tsx/dist/cli.mjs', 'server/index.ts'], cwd=str(PROJ), env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
for _ in range(160):
    try: urllib.request.urlopen(BASE + '/api/items/news', timeout=1).read(); break
    except Exception: time.sleep(0.25)
else: print(srv.stdout.read().decode('utf-8', 'replace')[-2000:]); sys.exit('server not up')
PASS = 0; FAIL = 0; FAILS = []
def ok(c, m, e=None):
    global PASS, FAIL
    if c: PASS += 1; print('  ok  ' + m)
    else: FAIL += 1; FAILS.append(m); print('  FAIL ' + m + ('' if e is None else ' :: ' + str(e)[:500]))
logs = []
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('page:' + str(e)))
    pg.on('console', lambda m: errs.append('console:' + m.text) if m.type == 'error' else None)
    # Home: CTA buttons highlighted + dots canvas
    pg.goto(BASE + '/fr', wait_until='networkidle'); pg.wait_for_timeout(4200)
    cta = pg.locator('.sp-open').first
    st = cta.evaluate("e=>{const s=getComputedStyle(e);return {bg:s.backgroundColor,shadow:s.boxShadow,anim:s.animationName,color:s.color}}")
    ok('120, 51, 216' in st['bg'] or st['bg'] == 'rgb(120, 51, 216)', 'Accueil : bouton d’action du pôle en violet plein (Ouvrir Média)', st['bg'])
    ok(st['shadow'] != 'none' and 'rgb' in st['shadow'], 'Accueil : bouton d’action avec halo (box-shadow)', st['shadow'][:80])
    ok(st['anim'] == 'ctaPulse', 'Accueil : légère animation d’attention sur le bouton (ctaPulse)', st['anim'])
    op = cta.evaluate("e=>getComputedStyle(e).opacity")
    ok(op == '1' and cta.is_visible(), 'Accueil : bouton d’action visible sans survol sur le pôle large', op)
    ok(pg.locator('.fx canvas').count() == 1, 'Accueil : fond canvas de points présent')
    ok(pg.locator('.fx canvas').get_attribute('data-off') is None, 'Accueil : fond WebGL actif (pas de repli statique)', pg.locator('.fx canvas').get_attribute('data-off'))
    pg.screenshot(path=str(OUT / 'public-accueil-cta-1440.png'))
    # scroll and verify gesture still works; capture after scroll
    pg.evaluate("window.scrollTo(0, 520)"); pg.wait_for_timeout(700)
    ok(pg.evaluate("window.scrollY") > 0, 'Accueil : défilement effectué (500 px)')
    pg.screenshot(path=str(OUT / 'public-accueil-scroll-1440.png'))
    # Contact (static dots fallback): dots position follows scroll via --scroll-y
    pg.goto(BASE + '/fr/contact', wait_until='networkidle'); pg.wait_for_timeout(1500)
    ok(pg.locator('.fx-static').count() == 1, 'Contact : fond en points statique (hors 3 grandes pages)')
    before = pg.evaluate("getComputedStyle(document.querySelector('.fx-static')).backgroundPositionY")
    pg.evaluate("window.scrollTo(0, 400)"); pg.wait_for_timeout(500)
    sy = pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--scroll-y').trim()")
    after = pg.evaluate("getComputedStyle(document.querySelector('.fx-static')).backgroundPositionY")
    ok(sy.endswith('px') and float(sy[:-2] or 0) > 0, 'Contact : variable --scroll-y (px) mise à jour au défilement', sy)
    ok(before != after and after != '0px', 'Contact : position du fond en points décalée au défilement (parallaxe)', [before, after])
    pg.screenshot(path=str(OUT / 'public-contact-dots-1440.png'))
    # Media page CTAs
    pg.goto(BASE + '/fr/media', wait_until='networkidle'); pg.wait_for_timeout(4200)
    mctas = pg.locator('.side-cta .btn')
    ok(mctas.count() >= 2, 'Média : boutons d’action du pôle présents', mctas.count())
    mst = mctas.first.evaluate("e=>{const s=getComputedStyle(e);return {bg:s.backgroundColor,shadow:s.boxShadow,anim:s.animationName}}")
    ok('120, 51, 216' in mst['bg'] and mst['shadow'] != 'none' and mst['anim'] == 'ctaPulse', 'Média : bouton d’action en violet + halo + animation', mst)
    pg.screenshot(path=str(OUT / 'public-media-cta-1440.png'))
    # Production page CTAs
    pg.goto(BASE + '/fr/production', wait_until='networkidle'); pg.wait_for_timeout(4200)
    pctas = pg.locator('.side-cta .btn')
    ok(pctas.count() >= 2, 'Créatifs : boutons d’action du pôle présents', pctas.count())
    pst = pctas.first.evaluate("e=>{const s=getComputedStyle(e);return {bg:s.backgroundColor,shadow:s.boxShadow,anim:s.animationName}}")
    ok(pst['shadow'] != 'none' and pst['anim'] == 'ctaPulse', 'Créatifs : bouton d’action en halo + animation', pst)
    pg.screenshot(path=str(OUT / 'public-production-cta-1440.png'))
    # Mobile home CTA visible + no overflow
    ctxm = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pgm = ctxm.new_page(); pgm.goto(BASE + '/fr', wait_until='networkidle'); pgm.wait_for_timeout(4200)
    ok(pgm.locator('.sp-open').first.is_visible(), 'Mobile Accueil : bouton d’action visible')
    dims = pgm.evaluate('({w:document.documentElement.scrollWidth,vw:innerWidth})'); ok(dims['w'] <= dims['vw'], 'Mobile Accueil : aucun débordement horizontal', dims)
    pgm.screenshot(path=str(OUT / 'public-accueil-mobile-390.png'))
    ctxm.close()
    # Reduced motion: no attention animation
    ctxr = b.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    pgr = ctxr.new_page(); pgr.goto(BASE + '/fr', wait_until='networkidle'); pgr.wait_for_timeout(1500)
    rst = pgr.locator('.sp-open').first.evaluate("e=>getComputedStyle(e).animationName")
    ok(rst == 'none', 'Mouvement réduit : animation du bouton désactivée', rst)
    ctxr.close()
    logs.append(errs); ctx.close(); b.close()
    print('logs:', logs)
    print(f'\nRÉSULTAT: {PASS} réussis, {FAIL} échoués')
    if FAIL: print('Échecs:\n - ' + '\n - '.join(FAILS)); sys.exit(1)
finally:
    srv.terminate()
    try: srv.wait(timeout=5)
    except Exception: srv.kill()
