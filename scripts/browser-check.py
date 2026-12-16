import re
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:3020';S='/tmp/shots/';out=[]
def ok(n,c,extra=''):out.append(('PASS' if c else 'FAIL')+' '+n+(' '+extra if extra and not c else ''))
with sync_playwright() as p:
    b=p.chromium.launch();errs=[]
    def page(w,h,mobile=False):
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=mobile,has_touch=mobile,device_scale_factor=1);pg=c.new_page()
        pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None);pg.on('pageerror',lambda e:errs.append(str(e)));return pg
    d=page(1280,800)
    d.goto(B+'/en',wait_until='networkidle');d.wait_for_timeout(1500);d.screenshot(path=S+'home_desktop.png')
    d.evaluate('window.scrollTo(0,1100)');d.wait_for_timeout(1200);d.screenshot(path=S+'home_desktop_scroll.png')
    ok('home has slogan',d.locator('h1').first.inner_text().startswith('Un Média'))
    d.goto(B+'/en/events',wait_until='networkidle');d.click('a[hreflang=fr]');d.wait_for_url('**/fr/**',timeout=5000)
    ok('language switch keeps page (events->evenements)',d.url.endswith('/fr/evenements'),d.url)
    d.goto(B+'/fr/services-medias',wait_until='networkidle');d.wait_for_timeout(500);d.screenshot(path=S+'services_desktop.png',full_page=True)
    ok('prices shown',d.locator('.price').count()>=25,str(d.locator('.price').count()))
    d.goto(B+'/en/quote-request',wait_until='networkidle');d.click('button.btn');ok('quote validation errors',d.locator('.err').count()>=5,str(d.locator('.err').count()))
    d.fill('#name','Visual Test');d.fill('#phone','677000000');d.select_option('#type','weddings');d.fill('#date','2027-05-05');d.fill('#loc','Yaoundé');d.check('input[name=services] >> nth=0');d.click('button.btn');d.wait_for_selector('.ok',timeout=5000)
    ok('quote submit success message',d.locator('.ok').inner_text().startswith('Request received'))
    d.goto(B+'/en/news',wait_until='networkidle');d.click('text=Test article');d.wait_for_selector('.article',timeout=5000);ok('article opens',d.locator('h1').inner_text()=='Test article')
    d.click('a[hreflang=fr]');d.wait_for_timeout(800);ok('article language switch keeps slug',d.url.endswith('/fr/actualites/test-article'),d.url)
    d.goto(B+'/en/podcasts',wait_until='networkidle');d.screenshot(path=S+'podcasts_desktop.png');d.click('button.thumb');d.wait_for_selector('.player iframe',timeout=5000);ok('podcast plays in place (iframe, no modal)',d.locator('.player iframe').count()==1 and d.locator('[role=dialog]').count()==0)
    d.goto(B+'/en/events',wait_until='networkidle');d.click('text=Demo event');d.wait_for_selector('.article',timeout=5000);ok('event detail opens',d.locator('h1').inner_text()=='Demo event')
    m=page(390,844,True)
    m.goto(B+'/fr',wait_until='networkidle');m.wait_for_timeout(1500);m.screenshot(path=S+'home_mobile.png')
    ok('mobile: no horizontal overflow',m.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'),str(m.evaluate('document.documentElement.scrollWidth')))
    m.click('.burger');m.wait_for_timeout(500);m.screenshot(path=S+'menu_mobile.png');ok('mobile menu opens',m.locator('#m-nav').is_visible())
    m.click('#m-nav >> text=Services médias');m.wait_for_url('**/services-medias',timeout=5000);m.wait_for_timeout(800);ok('mobile menu navigates + closes',not m.locator('#m-nav').is_visible())
    m.screenshot(path=S+'services_mobile.png')
    ok('mobile services: no overflow',m.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'))
    a=page(1280,800);a.goto(B+'/admin',wait_until='networkidle');a.fill('#email','v@t.dev');a.fill('#password','visual-password-1');a.click('button.btn');a.wait_for_selector('.tabs',timeout=5000)
    a.click('text=Demandes de devis');a.wait_for_timeout(500);a.screenshot(path=S+'admin_quotes.png');ok('admin shows the quote',a.locator('.row').count()>=1)
    a.click('role=tab[name="Photos du site"]');a.wait_for_timeout(500);ok('admin photo slots listed',a.locator('.row').count()==24,str(a.locator('.row').count()))
    b.close()
print('\n'.join(out));print('console/page errors:',len(errs));[print('  ',e[:160]) for e in errs[:6]]
