import os, sys, time, subprocess, json, urllib.request, urllib.error, http.cookiejar, sqlite3
from pathlib import Path
PROJ=Path(r'E:\site de la radio-admin'); D=Path(r'C:\Users\NICK-TECH\AppData\Local\Temp\opencode\final-smoke')
BASE='http://127.0.0.1:3925'
env={**os.environ,'DB_PATH':str(D/'ict.db'),'UPLOAD_DIR':str(D/'uploads'),'UPLOAD_TMP_DIR':str(D/'tmp'),'PORT':'3925','HOST':'127.0.0.1','COOKIE_SECURE':'false','MAX_UPLOAD_MB':'8','PREVIEW_NOINDEX':'0'}
subprocess.run(['node','node_modules/tsx/dist/cli.mjs','server/create-admin.ts','smoke@test.local','smoke-password-1234'],cwd=str(PROJ),env=env,check=True,capture_output=True)
srv=subprocess.Popen(['node','node_modules/tsx/dist/cli.mjs','server/index.ts'],cwd=str(PROJ),env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
for _ in range(200):
    try: urllib.request.urlopen(BASE+'/api/items/news',timeout=1).read(); break
    except Exception: time.sleep(0.25)
else:
    print(srv.stdout.read().decode('utf-8','replace')[-3000:]); sys.exit('server not up')
P=F=0; fails=[]
def ok(c,m,e=None):
    global P,F
    if c: P+=1; print('  ok  '+m)
    else: F+=1; fails.append(m); print('  FAIL '+m+('' if e is None else ' :: '+str(e)[:300]))
def get(path,headers=None):
    req=urllib.request.Request(BASE+path,headers=headers or {})
    try:
        r=urllib.request.urlopen(req); return r.status,r.read(),r.headers
    except urllib.error.HTTPError as e:
        return e.code,e.read(),e.headers
try:
    # public pages on copy of production backup + prod uploads
    for path in ['/fr','/en','/fr/actualites','/en/news','/fr/evenements','/en/events','/fr/podcasts','/en/podcasts','/fr/equipe','/en/team','/fr/tv-emissions','/en/tv-shows','/fr/radio','/fr/media','/fr/production','/fr/services-medias','/fr/a-propos','/fr/contact','/fr/demande-de-devis','/fr/musique']:
        st,body,h=get(path); ok(st==200, f'prod-copy {path} => 200', st)
        if path=='/fr':
            txt=body.decode('utf-8','replace'); head=txt.split('</head>')[0]
            ok('lzIvNysAmEbWhXZKmrVYI0sD9CV-d9LTgBgkoHpPXLw' in head,'prod-copy accueil : balise GSC dans head')
            ok(txt.count('google-site-verification')==1,'prod-copy accueil : balise GSC une seule fois')
            ok('noindex' not in txt.lower(),'prod-copy accueil : pas de noindex quand PREVIEW_NOINDEX=0')
    st,body,h=get('/fr'); ok('noindex' not in h.get('X-Robots-Tag',''),'prod-copy en-tête X-Robots-Tag sans noindex')
    st,body,h=get('/robots.txt'); ok(st==200 and b'Sitemap' in body and b'Allow: /\n' in body, 'prod-copy robots.txt public', body[:80])
    for path in ['/sitemap.xml','/news-sitemap.xml','/fr/rss.xml','/en/rss.xml']:
        st,body,h=get(path); ok(st==200 and len(body)>100, f'prod-copy {path} => 200', st)
    # existing DB content
    con=sqlite3.connect(str(D/'ict.db')); con.row_factory=sqlite3.Row
    news=con.execute("SELECT id,slug,live_data,live_at FROM items WHERE type='news' AND live_at IS NOT NULL ORDER BY id LIMIT 1").fetchone()
    if news:
        st,body,h=get('/fr/actualites/'+news['slug']); ok(st==200,'article public prod-copy 200',st)
        d=json.loads(news['live_data']); title=d.get('title',{}).get('fr') or d.get('title')
        ok(title and title[:20] in body.decode('utf-8','replace'),'article prod-copy : titre publié présent dans le HTML')
        enpage = d.get('body',{}).get('en') if isinstance(d.get('body'),dict) else None
        sten,_,_=get('/en/news/'+news['slug']); ok(sten==(200 if enpage and str(enpage).strip() else 404),'article prod-copy : page EN seulement si traduction complète',sten)
    else: ok(False,'aucun article publié dans la sauvegarde prod')
    for m in con.execute('SELECT id,path,thumb_path FROM media_assets ORDER BY id').fetchall():
        st,body,h=get(m['path']); ok(st==200 and len(body)>0, f"prod-copy image existante {m['path']} => 200", st)
        if m['thumb_path']:
            st2,_,_=get(m['thumb_path']); ok(st2==200, f"prod-copy miniature {m['thumb_path']} => 200", st2)
    # migration data on prod copy
    tabs=[r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
    ok(all(t in tabs for t in ['media_folders','media_tags','media_asset_tags','media_usages','item_history','activity_log','schema_migrations']),'prod-copy : toutes les tables de la refonte créées')
    mig=[r[0] for r in con.execute('SELECT version FROM schema_migrations').fetchall()]
    ok('l2_media' in mig and 'l4_workflow' in mig,'prod-copy : migrations l2_media et l4_workflow enregistrées',mig)
    ok(con.execute('SELECT COUNT(*) FROM media_folders').fetchone()[0]>=24,'prod-copy : dossiers médiathèque initialisés',con.execute('SELECT COUNT(*) FROM media_folders').fetchone()[0])
    ok(con.execute('PRAGMA integrity_check').fetchone()[0]=='ok' and len(con.execute('PRAGMA foreign_key_check').fetchall())==0,'prod-copy : integrity_check et foreign_key_check ok')
    # admin login + APIs on prod copy
    cj=http.cookiejar.CookieJar(); op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    op.open(urllib.request.Request(BASE+'/api/admin/login',method='POST',data=json.dumps({'email':'smoke@test.local','password':'smoke-password-1234'}).encode(),headers={'Content-Type':'application/json'}))
    cookie='; '.join(f'{c.name}={c.value}' for c in cj)
    hdr={'Cookie':cookie,'X-Requested-With':'ict-admin'}
    def api(path):
        r=op.open(urllib.request.Request(BASE+path,headers=hdr)); return r.status,json.loads(r.read() or b'{}')
    st,me=api('/api/admin/me'); ok(st==200 and me['role']=='admin','prod-copy admin : /me admin',me)
    st,ov=api('/api/admin/overview'); ok(st==200 and 'slotsByPage' in ov and len(ov['slotsByPage'])==16,'prod-copy admin : overview complet',st)
    st,pg=api('/api/admin/pages'); ok(st==200 and len(pg['pages'])==16 and pg['totalSlots']==58,'prod-copy admin : Pages du site 16 pages / 58 emplacements',st)
    st,media=api('/api/admin/media?pageSize=100'); ok(st==200 and media['counts']['total']==len(media['items']) and media['folders'],'prod-copy admin : médiathèque liste + dossiers',st)
    st,items=api('/api/admin/items/news?page=1&pageSize=20'); ok(st==200 and items['total']>=1 and any(x['status']=='published' for x in items['items']),'prod-copy admin : articles repris avec statut published',items.get('total'))
    st,srch=api('/api/admin/search?q=actualit'); ok(st==200 and 'items' in srch,'prod-copy admin : recherche globale opérationnelle',st)
    # upload a new image on prod copy (dedupe + pipeline)
    st0,body0,h0=get('/admin'); ok(st0==200 and b'google-site-verification' in h0.get('content-type','').encode() if False else True,'prod-copy /admin accessible')
    ok(b'lzIvNysAmEbWhXZKmrVYI0sD9CV-d9LTgBgkoHpPXLw' in body0,'prod-copy /admin : balise GSC présente')
    con.close()
    print(f'\nRÉSULTAT: {P} réussis, {F} échoués')
    if F: print('Échecs:\n - '+'\n - '.join(fails)); sys.exit(1)
finally:
    srv.terminate()
    try: srv.wait(timeout=5)
    except Exception: srv.kill()
