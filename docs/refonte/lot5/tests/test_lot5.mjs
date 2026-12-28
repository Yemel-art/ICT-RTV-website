import {createRequire} from 'node:module';
import {spawn,execFileSync} from 'node:child_process';
import {mkdirSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';

const PROJ='E:/site de la radio-admin';
const req=createRequire(PROJ+'/package.json');const sharp=req('sharp');const Database=req('better-sqlite3');
const DIR='C:/Users/NICK-TECH/AppData/Local/Temp/opencode/lot5';const RUN=join(DIR,'run');
rmSync(RUN,{recursive:true,force:true});mkdirSync(RUN,{recursive:true});
const DB=join(RUN,'ict.db'),UPL=join(RUN,'uploads'),TMP=join(RUN,'tmp');mkdirSync(UPL,{recursive:true});mkdirSync(TMP,{recursive:true});
const PORT=3937,BASE=`http://127.0.0.1:${PORT}`;let pass=0,fail=0;const failures=[];
function ok(c,m,e){if(c){pass++;console.log('  ok  '+m)}else{fail++;failures.push(m);console.log('  FAIL '+m+(e!==undefined?' :: '+JSON.stringify(e).slice(0,800):''))}}
const q=(db,sql,...a)=>{const d=new Database(db,{readonly:true});try{return d.prepare(sql).all(...a)}finally{d.close()}};
const run=(db,sql,...a)=>{const d=new Database(db);try{return d.prepare(sql).run(...a)}finally{d.close()}};
let ch,log='';
function start(){const e={...process.env,DB_PATH:DB,UPLOAD_DIR:UPL,UPLOAD_TMP_DIR:TMP,PORT:String(PORT),HOST:'127.0.0.1',MAX_UPLOAD_MB:'8',COOKIE_SECURE:'false',PREVIEW_NOINDEX:'1'};ch=spawn(process.execPath,['node_modules/tsx/dist/cli.mjs','server/index.ts'],{cwd:PROJ,env:e,stdio:['ignore','pipe','pipe']});ch.stdout.on('data',d=>log+=d);ch.stderr.on('data',d=>log+=d)}
async function waitUp(){for(let i=0;i<200;i++){try{const r=await fetch(BASE+'/api/items/news');if(r.ok)return}catch{}await new Promise(r=>setTimeout(r,250))}throw new Error('server not up')}
const mkAdmin=()=>execFileSync(process.execPath,['node_modules/tsx/dist/cli.mjs','server/create-admin.ts','admin@test.local','admin-password-1234'],{cwd:PROJ,env:{...process.env,DB_PATH:DB,UPLOAD_DIR:UPL,UPLOAD_TMP_DIR:TMP},stdio:'pipe'});
async function login(email,pw){const r=await fetch(BASE+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:pw})});if(!r.ok)throw new Error('login '+r.status);return r.headers.get('set-cookie').split(';')[0]}
async function api(cookie,method,path,body){const r=await fetch(BASE+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),'X-Requested-With':'ict-admin',...(body!==undefined?{'Content-Type':'application/json'}:{})},body:body!==undefined?JSON.stringify(body):undefined});let j=null;try{j=await r.json()}catch{}return {status:r.status,json:j}}
async function upload(cookie,buf){const fd=new FormData();fd.append('credit','Photo test');fd.append('file',new Blob([buf],{type:'image/jpeg'}),'photo.jpg');const r=await fetch(BASE+'/api/admin/media',{method:'POST',headers:{Cookie:cookie,'X-Requested-With':'ict-admin'},body:fd});return r.json()}
const newsData=(title,bodyFr,extra={})=>({title:{fr:title,en:''},excerpt:{fr:'Extrait '+title,en:''},body:{fr:bodyFr,en:''},body_format:{fr:'html'},category:{fr:'Campus',en:''},author:'redaction-ictrtv',sources:[{name:'ICT.RTV',title:'Reportage',url:'',date:''}],image_alt:{fr:'Alt',en:''},...extra});
const html=async u=>{const r=await fetch(BASE+u);return {status:r.status,text:await r.text()}};
try{
 mkAdmin();start();await waitUp();const admin=await login('admin@test.local','admin-password-1234');
 const imgBuf=await sharp({create:{width:1280,height:720,channels:3,background:{r:130,g:70,b:190}}}).jpeg({quality:90}).toBuffer();
 const img=await upload(admin,imgBuf);
 const xss=`<p onclick="alert(1)">Bonjour <strong>monde</strong> <em>italique</em> <u>souligné</u> <a href="https://example.com" target="_blank">lien ok</a> <a href="javascript:alert(1)">lien js</a> <a href="java&#10;script:alert(2)">lien js2</a></p>
<script>alert('xss')</script><style>body{display:none}</style><iframe src="https://evil.example"></iframe><svg onload="alert(3)"></svg>
<img src="https://evil.example/x.jpg" alt="externe" onerror="alert(4)"><img src="/uploads/ok.webp" alt="ok" data-media-id="7">
<table><tr><td>cellule tableau</td></tr></table><p style="color:red" class="align-center justify foo">Centre</p><p class="align-right">Droite</p><strike>barré</strike><code>code</code><pre>pré</pre>
<blockquote><p>Citation</p></blockquote><hr><h2>Titre 2</h2><h3>Titre 3</h3><ul><li>puce</li></ul><ol><li>num</li></ol><a href="mailto:test@example.com">mail</a><a href="tel:+237600000000">tel</a><a href="/fr/actualites">interne</a><img src="/uploads/${img.path.split('/').pop()}" alt="article" data-media-id="${img.id}">`;
 const draft=await api(admin,'POST','/api/admin/items/news',{date:'2026-12-12',mediaId:img.id,data:newsData('Article enrichi',xss)});
 ok(draft.status===200&&draft.json?.id,'brouillon HTML créé',draft.json);
 const det=await api(admin,'GET','/api/admin/items/news/'+draft.json.id);const stored=det.json.data.body.fr;const s=stored;
 ok(typeof stored==='string'&&!stored.includes('<script>')&&!stored.includes('onclick')&&!stored.includes('onerror')&&!stored.includes('javascript:')&&!stored.includes('<iframe')&&!stored.includes('<svg')&&!stored.includes('<table')&&!stored.includes('<td')&&!stored.includes('style=')&&!stored.includes('justify')&&!stored.includes('align-right'),'corpus XSS/HTML interdit retiré à l’enregistrement (script, onclick, onerror, javascript:, iframe, svg, table, style, justify, align-right)',stored.slice(0,500));
 ok(s.includes('<strong>monde</strong>')&&s.includes('<em>italique</em>')&&s.includes('<u>souligné</u>')&&s.includes('<blockquote>')&&s.includes('<h2>Titre 2</h2>')&&s.includes('<h3>Titre 3</h3>')&&s.includes('<ul><li>puce</li></ul>')&&s.includes('<ol><li>num</li></ol>')&&s.includes('<hr>'),'balises autorisées conservées (gras, italique, souligné, citation, titres 2/3, listes, séparateur)');
 ok(s.includes('href="https://example.com"')&&s.includes('rel="noopener noreferrer"')&&s.includes('target="_blank"'),'lien externe conservé avec rel/target sûrs');
 ok(!s.includes('lien js</a>')&&!s.includes('javascript'),'liens javascript: neutralisés (balise a retirée, texte conservé)');
 ok(s.includes('class="align-center"')&&!s.includes('align-right'),'seul align-center conservé');
 ok(s.includes(`src="/uploads/${img.path.split('/').pop()}"`)&&s.includes(`data-media-id="${img.id}"`)&&!s.includes('evil.example/x.jpg'),'image interne /uploads conservée (avec data-media-id), image externe supprimée');
 ok(s.includes('cellule tableau')&&!s.includes('<td>')&&s.includes('barré')&&!s.includes('<strike>'),'tableau et barré : balises retirées, texte conservé');
 ok(s.includes('href="mailto:test@example.com"')&&s.includes('href="tel:+237600000000"')&&s.includes('href="/fr/actualites"'),'liens mailto:, tel: et internes conservés');
 ok(det.json.data.body_format?.fr==='html','indicateur de format body_format.fr = html');
 // publish complete and check public API + SSR sanitized
 const pub=await api(admin,'POST','/api/admin/items/news/'+draft.json.id+'/publish',{rev:det.json.rev});ok(pub.status===200&&pub.json?.status==='published','publication de l’article HTML',pub.json);
 const pubList=await (await fetch(BASE+'/api/items/news')).json();const pubItem=pubList.find(x=>x.id===draft.json.id);
 ok(!!pubItem&&!JSON.stringify(pubItem).includes('<script')&&!JSON.stringify(pubItem).includes('javascript:')&&pubItem.data.body.fr===stored,'API publique : HTML assaini, identique au stocké',pubItem?.data?.body?.fr?.slice(0,120));
 const page=await html('/fr/actualites/'+draft.json.slug);ok(page.status===200&&page.text.includes('<strong>monde</strong>')&&page.text.includes('<blockquote>')&&!page.text.includes('<script>alert')&&!page.text.includes('javascript:alert')&&!page.text.includes('onerror'),'SSR : corps enrichi rendu et assaini (aucun script/onerror)',page.status);
 const style=await fetch(BASE+'/fr/actualites/'+draft.json.slug);ok(style.status===200,'page article riche servie');
 // image usage indexed from body
 const mdet=await api(admin,'GET','/api/admin/media/'+img.id);ok((mdet.json.usages||[]).some(u=>u.ref_type==='item'&&u.ref_field==='body'),'image du corps indexée dans media_usages',mdet.json.usages);
 // old plain text article: unchanged rendering, escaped, body_format text
 const oldBody='Premier paragraphe avec 5 < 10 & des "guillemets".\n\nSecond paragraphe\nsur deux lignes.';
 const old=await api(admin,'POST','/api/admin/items/news',{published:true,date:'2026-12-01',mediaId:img.id,data:{title:{fr:'Ancien article texte',en:''},excerpt:{fr:'Extrait ancien',en:''},body:{fr:oldBody,en:''},category:{fr:'Campus',en:''},author:'redaction-ictrtv',sources:[{name:'ICT.RTV',title:'Reportage',url:'',date:''}],image_alt:{fr:'Alt',en:''}}});
 ok(old.status===200&&old.json?.slug,'ancien article (texte brut sans body_format) publié',old.json);
 const oldDet=await api(admin,'GET','/api/admin/items/news/'+old.json.id);
 ok(oldDet.json.data.body_format?.fr==='text'&&oldDet.json.data.body.fr===oldBody,'ancien article conserve son texte brut intact et body_format=text',oldDet.json.data.body_format);
 const oldPage=await html('/fr/actualites/'+old.json.slug);
 ok(oldPage.status===200&&oldPage.text.includes('<p>Premier paragraphe avec 5 &lt; 10 &amp; des "guillemets".</p>')&&oldPage.text.includes('<p>Second paragraphe<br>sur deux lignes.</p>'),'SSR ancien article : paragraphes échappés comme avant (balises non interprétées)',oldPage.text.slice(oldPage.text.indexOf('<div class="article-body'),oldPage.text.indexOf('<div class="article-body')+300));
 // edit old article title only through the editor-style save (no body_format provided, body unchanged) -> remains text
 const oldRev=oldDet.json.rev;
 const upd=await api(admin,'PUT','/api/admin/items/news/'+old.json.id,{rev:oldRev,date:'2026-12-01',mediaId:img.id,data:{...oldDet.json.data,title:{fr:'Ancien article texte (titre modifié)',en:''}}});
 ok(upd.status===200&&upd.json?.status==='draft','modification d’un ancien article : révision brouillon, version en ligne inchangée',upd.json);
 const oldDet2=await api(admin,'GET','/api/admin/items/news/'+old.json.id);
 ok(oldDet2.json.data.body.from===undefined&&oldDet2.json.data.body.fr===oldBody&&oldDet2.json.data.body_format?.fr==='text','ancien texte toujours en format text après enregistrement',oldDet2.json.data.body_format);
 const oldPubPage=await html('/fr/actualites/'+old.json.slug);ok(oldPubPage.text.includes('Premier paragraphe avec 5 &lt; 10 &amp;'),'page publique de l’ancien article inchangée pendant la révision');
 // SSR double barrier: tamper DB live_data with script and fetch page -> sanitized at render
 {const row=q(DB,'SELECT live_data FROM items WHERE id=?',draft.json.id)[0];const d=JSON.parse(row.live_data);d.body.fr='<p>OK</p><script>alert("ssr")</script><a href="javascript:alert(1)">x</a>';run(DB,'UPDATE items SET live_data=? WHERE id=?',JSON.stringify(d),draft.json.id);}
 const tamper=await html('/fr/actualites/'+draft.json.slug+'?v=tamper');const bodySeg=(tamper.text.match(/<div class="article-body">([\s\S]*?)<\/div>/)||[])[1]||'';
 ok(tamper.status===200&&bodySeg.includes('<p>OK</p>')&&!bodySeg.includes('<script')&&!bodySeg.includes('javascript:')&&!tamper.text.includes('<script>alert("ssr")'),'SSR : deuxième barrière d’assainissement même si la base contient du HTML dangereux',{status:tamper.status,seg:bodySeg.slice(0,200)});
 // validation: missing FR fields refused at publish, EN optional
 const bad=await api(admin,'POST','/api/admin/items/news',{date:'2026-12-12',data:{title:{fr:'',en:'Only EN'},excerpt:{fr:'',en:''},body:{fr:'<p>corps</p>',en:''},body_format:{fr:'html'},category:{fr:'',en:''},sources:[]}});
 ok(bad.status===200,'brouillon incomplet accepté');
 const badPub=await api(admin,'POST','/api/admin/items/news/'+bad.json.id+'/publish',{rev:0});ok(badPub.status===422&&badPub.json?.missing.includes('title_fr'),'publication refusée si FR incomplet (422 missing)',badPub.json);
 // rich HTML FR only publish ok (EN optional)
 const frOnly=await api(admin,'POST','/api/admin/items/news',{date:'2026-12-13',mediaId:img.id,data:newsData('Article FR seul enrichi','<h2>Sous-titre</h2><p>Texte <a href="https://example.com">lien</a></p>')});
 const frPub=await api(admin,'POST','/api/admin/items/news/'+frOnly.json.id+'/publish',{rev:0});ok(frPub.status===200&&frPub.json?.status==='published','article HTML FR seul (EN vide) publiable (EN facultatif)');
 const enPage=await html('/en/news/'+frOnly.json.slug);ok(enPage.status===404,'page EN absente (traduction incomplète)');
 // Google Search Console meta tag present in home <head> before <body>
 const home=await html('/fr');const headPart=home.text.split('</head>')[0];ok(headPart.includes('<meta name="google-site-verification" content="lzIvNysAmEbWhXZKmrVYI0sD9CV-d9LTgBgkoHpPXLw">'),'balise Google Search Console présente dans <head> de l’accueil',headPart.slice(-300));
 ok((home.text.match(/google-site-verification/g)||[]).length===1,'balise google-site-verification présente une seule fois');
 // exists once in built index.html too (admin shell)
 const adminHtml=await html('/admin');ok(adminHtml.text.split('</head>')[0].includes('lzIvNysAmEbWhXZKmrVYI0sD9CV-d9LTgBgkoHpPXLw'),'balise GSC également sur la coquille /admin');
 // sanitizeHtml idempotence: publishing again doesn't alter stored html
 const det3=await api(admin,'GET','/api/admin/items/news/'+draft.json.id); // note live_data tampered; working data still sanitized
 ok(!det3.json.data.body.fr.includes('<script'),'copie de travail toujours assainie');
 console.log(`\nRÉSULTAT: ${pass} réussis, ${fail} échoués`);if(fail){console.log('Échecs:\n - '+failures.join('\n - '));process.exitCode=1}
}catch(e){console.error('ERREUR TEST',e);console.error('log tail:',log.slice(-2000));process.exitCode=2}finally{try{ch.kill()}catch{}}
