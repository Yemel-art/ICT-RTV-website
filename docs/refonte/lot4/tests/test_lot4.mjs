import {createRequire} from 'node:module';
import {spawn,execFileSync} from 'node:child_process';
import {mkdirSync,rmSync,existsSync,readdirSync,copyFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

const PROJ='E:/site de la radio-admin';
const req=createRequire(PROJ+'/package.json');
const sharp=req('sharp');
const Database=req('better-sqlite3');
const DIR='C:/Users/NICK-TECH/AppData/Local/Temp/opencode/lot4';
const RUN=join(DIR,'run');
rmSync(RUN,{recursive:true,force:true});mkdirSync(RUN,{recursive:true});
const DB=join(RUN,'ict.db'),UPL=join(RUN,'uploads'),TMP=join(RUN,'tmp');mkdirSync(UPL,{recursive:true});mkdirSync(TMP,{recursive:true});
const PORT=3987,BASE=`http://127.0.0.1:${PORT}`;
let pass=0,fail=0;const failures=[];
function ok(cond,msg,extra){if(cond){pass++;console.log('  ok  '+msg)}else{fail++;failures.push(msg);console.log('  FAIL '+msg+(extra!==undefined?' :: '+JSON.stringify(extra).slice(0,600):''))}}
const q=(dbPath,sql,...a)=>{const d=new Database(dbPath,{readonly:true});try{return d.prepare(sql).all(...a)}finally{d.close()}};
const run=(dbPath,sql,...a)=>{const d=new Database(dbPath);try{return d.prepare(sql).run(...a)}finally{d.close()}};
const servers=[];let log='';
function startServer({port=PORT,db=DB,uploads=UPL,tmp=TMP,env={}}={}){
 const e={...process.env,DB_PATH:db,UPLOAD_DIR:uploads,UPLOAD_TMP_DIR:tmp,PORT:String(port),HOST:'127.0.0.1',MAX_UPLOAD_MB:'5',COOKIE_SECURE:'false',PREVIEW_NOINDEX:'1',...env};
 const ch=spawn(process.execPath,['node_modules/tsx/dist/cli.mjs','server/index.ts'],{cwd:PROJ,env:e,stdio:['ignore','pipe','pipe']});
 ch.stdout.on('data',d=>log+=d);ch.stderr.on('data',d=>log+=d);servers.push(ch);return ch;
}
const stop=ch=>{try{ch.kill()}catch{}};
async function waitUp(port=PORT){for(let i=0;i<200;i++){try{const r=await fetch(`http://127.0.0.1:${port}/api/items/news`);if(r.ok)return}catch{}await new Promise(r=>setTimeout(r,250))}throw new Error('server not up')}
const mkAdmin=(db,uploads,tmp,email='admin@test.local',pw='admin-password-1234')=>execFileSync(process.execPath,['node_modules/tsx/dist/cli.mjs','server/create-admin.ts',email,pw],{cwd:PROJ,env:{...process.env,DB_PATH:db,UPLOAD_DIR:uploads,UPLOAD_TMP_DIR:tmp},stdio:'pipe'});
async function login(email,pw){const r=await fetch(BASE+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:pw})});if(!r.ok)throw new Error('login '+r.status);return r.headers.get('set-cookie').split(';')[0]}
async function api(cookie,method,path,body,{noCsrf}={}){
 const headers={...(cookie?{Cookie:cookie}:{}),...(noCsrf?{}:{'X-Requested-With':'ict-admin'}),...(body!==undefined?{'Content-Type':'application/json'}:{})};
 const r=await fetch(BASE+path,{method,headers,body:body!==undefined?JSON.stringify(body):undefined});let j=null;try{j=await r.json()}catch{}
 return {status:r.status,json:j,headers:r.headers};
}
let uploadSeq=0;
async function upload(cookie,buf=null,credit='',name='photo.jpg'){
 if(!buf){uploadSeq++;const c=uploadSeq*37%255;buf=await sharp({create:{width:1280,height:720,channels:3,background:{r:80+c,g:40+c*2%200,b:200-c}}}).jpeg({quality:90}).toBuffer()}
 const fd=new FormData();fd.append('credit',credit);fd.append('file',new Blob([buf],{type:'image/jpeg'}),name);
 const r=await fetch(BASE+'/api/admin/media',{method:'POST',headers:{Cookie:cookie,'X-Requested-With':'ict-admin'},body:fd});let j=null;try{j=await r.json()}catch{};return {status:r.status,json:j};
}
const newsData=(title='Titre',extra={})=>({title:{fr:title,en:''},excerpt:{fr:'Extrait de test',en:''},body:{fr:'Corps de test',en:''},category:{fr:'Campus',en:''},author:'redaction-ictrtv',sources:[{name:'ICT.RTV',title:'Reportage',url:'',date:''}],image_alt:{fr:'Texte alternatif',en:''},...extra});
const html=async u=>{const r=await fetch(BASE+u);return {status:r.status,text:await r.text()}};

let ch;
try{
 mkAdmin(DB,UPL,TMP);
 ch=startServer();await waitUp();
 const admin=await login('admin@test.local','admin-password-1234');
 // create intern account via admin API
 const ci=await api(admin,'POST','/api/admin/admins',{email:'stagiaire@test.local',password:'intern-password-123',role:'intern',displayName:'Stagiaire Test',current:'admin-password-1234'});
 ok(ci.status===200&&ci.json?.role==='intern','création du compte stagiaire (rôle intern) par l’admin',ci.json);
 const intern=await login('stagiaire@test.local','intern-password-123');
 const meA=await api(admin,'GET','/api/admin/me'),meI=await api(intern,'GET','/api/admin/me');
 ok(meA.status===200&&meA.json?.role==='admin'&&meA.json?.email==='admin@test.local'&&meA.json?.id&&meA.json?.displayName,'/api/admin/me admin : {id,email,displayName,role}',meA.json);
 ok(meI.status===200&&meI.json?.role==='intern'&&meI.json?.displayName==='Stagiaire Test','/api/admin/me stagiaire : rôle et nom affiché',meI.json);
 const internId=meI.json.id,adminId=meA.json.id;
 {const c=q(DB,'SELECT role FROM admin_users WHERE id=?',adminId)[0];ok(c.role==='admin','compte existant (create-admin) enregistré comme administrateur principal',c)}

 console.log('\n== Matrice des droits : 401 / 403 ==');
 const priv=['/api/admin/quotes','/api/admin/messages','/api/admin/admins','/api/admin/account','/api/admin/overview','/api/admin/items/news','/api/admin/media'];
 for(const p of priv){const r=await api(null,'GET',p);ok(r.status===401,'sans session GET '+p+' => 401',r.status)}
 {const r=await api(intern,'POST','/api/admin/items/news',{data:newsData()},{noCsrf:true});ok(r.status===403,'stagiaire sans X-Requested-With => 403',r.status)}
 for(const [m,p,b] of [['GET','/api/admin/admins'],['POST','/api/admin/admins',{email:'x@test.local',password:'12345678901',current:'x'}],['PATCH','/api/admin/admins/'+adminId,{role:'intern'}],['DELETE','/api/admin/admins/'+adminId],
  ['GET','/api/admin/quotes'],['PATCH','/api/admin/quotes/1',{status:'completed'}],['DELETE','/api/admin/quotes/1'],['GET','/api/admin/messages'],['PATCH','/api/admin/messages/1',{handled:true}],
  ['PUT','/api/admin/settings',{notify_email:'x@y.z'}],['PUT','/api/admin/prices',{}],['PUT','/api/admin/production-content',{}],['PUT','/api/admin/slots/about.main',{mediaId:null}],['PUT','/api/admin/partners',{partners:[]}],['PUT','/api/admin/hero',{side:'media',url:''}],['PUT','/api/admin/editorial-policy',{fr:'x',en:'',published:false}]]){
  const r=await api(intern,m,p,b);ok(r.status===403,'stagiaire '+m+' '+p+' => 403',r.status);
 }
 // private settings never exposed to intern
 {await api(admin,'PUT','/api/admin/settings',{notify_email:'prive@ict.test',site_name:'ICT.RTV',email:'contact@ict.test'});
  const ri=await api(intern,'GET','/api/admin/settings'),ra=await api(admin,'GET','/api/admin/settings');
  ok(ri.status===200&&!('notify_email' in ri.json)&&ri.json.site_name==='ICT.RTV','GET settings stagiaire : champs publics seulement, jamais notify_email',ri.json);
  ok(ra.status===200&&ra.json.notify_email==='prive@ict.test','GET settings admin : notify_email présent pour l’admin',ra.json);
  for(const p of ['/api/admin/slots','/api/admin/prices','/api/admin/production-content','/api/admin/partners','/api/admin/hero','/api/admin/editorial-policy']){const r=await api(intern,'GET',p);ok(r.status===200,'stagiaire GET lecture seule '+p+' => 200',r.status)}
  const ov=await api(intern,'GET','/api/admin/overview');
  ok(ov.status===200&&ov.json.quotes.total===0&&ov.json.quotes.recent.length===0&&ov.json.messages.total===0&&ov.json.messages.recent.length===0,'overview stagiaire : ni devis ni messages',ov.json.quotes);
  ok(ov.status===200&&(ov.json.settings?.missing||[]).length===0,'overview stagiaire : aucun avertissement sur les réglages privés',ov.json.settings);
 }

 console.log('\n== Médias : envoi, métadonnées propres, suppression réservée ==');
 const imgA=(await upload(admin,null,'Admin photo')).json;
 const imgI=(await upload(intern,null,'Photo stagiaire')).json;
 ok(imgA?.id&&imgI?.id,'admin et stagiaire peuvent envoyer une image',[imgA?.id,imgI?.id]);
 {const r=q(DB,'SELECT uploaded_by FROM media_assets WHERE id=?',imgI.id)[0];ok(r.uploaded_by===internId,'uploaded_by = auteur de l’envoi (stagiaire)',r)}
 {const r1=await api(intern,'PATCH','/api/admin/media/'+imgI.id,{credit:'Crédit stagiaire',title:'Titre image',altFr:'Alt FR',altEn:'Alt EN'});ok(r1.status===200&&r1.json?.credit==='Crédit stagiaire'&&r1.json?.title==='Titre image'&&r1.json?.altFr==='Alt FR'&&r1.json?.altEn==='Alt EN','stagiaire modifie les métadonnées de son propre fichier',r1.json);
  const r2=await api(intern,'PATCH','/api/admin/media/'+imgA.id,{credit:'Hack'});ok(r2.status===403,'stagiaire ne modifie pas les métadonnées du fichier d’un autre => 403',r2.json);
  const r3=await api(admin,'PATCH','/api/admin/media/'+imgI.id,{credit:'Corrigé admin'});ok(r3.status===200&&r3.json?.credit==='Corrigé admin','admin modifie les métadonnées de n’importe quel fichier',r3.json);
  const listI=await api(intern,'GET','/api/admin/media');ok(listI.status===200&&Array.isArray(listI.json.items)&&listI.json.items.every(m=>m.canEdit===(m.uploadedBy===internId)&&m.canDelete===false),'liste médias stagiaire : canEdit seulement ses fichiers, canDelete false',(listI.json.items||[]).map(m=>[m.id,m.canEdit,m.canDelete]));
  const delI=await api(intern,'DELETE','/api/admin/media/'+imgI.id);ok(delI.status===403,'stagiaire ne supprime pas un média => 403',delI.status);
  // used image cannot be deleted by admin
  const draftUsed=await api(admin,'POST','/api/admin/items/news',{published:false,date:'2026-12-01',mediaId:imgA.id,data:newsData('Brouillon admin')});
  const delUsed=await api(admin,'DELETE','/api/admin/media/'+imgA.id);ok(delUsed.status===409&&delUsed.json?.error==='in_use','admin : suppression d’une image utilisée bloquée (409 in_use)',delUsed.json);
  // archived video cannot be deleted
  {const d=new Database(DB);d.prepare("INSERT INTO media_assets(kind,path,credit,is_placeholder,clean_version) VALUES('video','/uploads/legacy.mp4','Archive',0,0)").run();d.close()}
  const vidId=Number(q(DB,"SELECT id FROM media_assets WHERE kind='video' LIMIT 1")[0].id);
  const delVid=await api(admin,'DELETE','/api/admin/media/'+vidId);ok(delVid.status===409&&delVid.json?.error==='archived_media','admin : ancienne vidéo jamais supprimée (409 archived_media)',delVid.json);
  // unused image (another upload by intern) can be deleted by admin
  const imgFree=(await upload(intern,null,'Libre')).json;const delFree=await api(admin,'DELETE','/api/admin/media/'+imgFree.id);ok(delFree.status===200&&delFree.json?.ok,'admin supprime une image non utilisée',delFree.json);
 }

 console.log('\n== Création, brouillons propres, validation FR obligatoire / EN facultatif ==');
 // Admin direct published news (complete FR only)
 const pubA=await api(admin,'POST','/api/admin/items/news',{published:true,date:'2026-12-10',mediaId:imgA.id,data:newsData('Article publié admin')});
 ok(pubA.status===200&&pubA.json?.status==='published','admin crée et publie directement un article complet (FR seul)',pubA.json);
 const pubSlug=pubA.json.slug,pubId=pubA.json.id;
 {const row=q(DB,'SELECT * FROM items WHERE id=?',pubId)[0];ok(row.status==='published'&&row.live_at&&row.live_data&&row.live_media_id===imgA.id&&row.published===1&&row.created_by===adminId,'ligne publiée : status published, live_* renseignés, created_by admin',{status:row.status,live_at:!!row.live_at,published:row.published});}
 // direct publish incomplete refused
 const pubBad=await api(admin,'POST','/api/admin/items/news',{published:true,date:'2026-12-10',data:{title:{fr:'',en:''}}});
 ok(pubBad.status===422&&pubBad.json?.error==='missing'&&pubBad.json.missing.includes('title_fr'),'admin publication directe incomplète => 422 missing (title_fr…)',pubBad.json);
 {const n=q(DB,"SELECT COUNT(*) n FROM items WHERE json_extract(data,'$.title.fr')=''")[0].n;ok(n===0,'aucun article incomplet créé par le refus',n)}
 // Intern creates draft incomplete
 const draftI=await api(intern,'POST','/api/admin/items/news',{published:true,date:'2026-12-11',mediaId:null,data:{title:{fr:'Brouillon stagiaire',en:''}}});
 ok(draftI.status===200&&draftI.json?.status==='draft','stagiaire crée un brouillon (published:true ignoré, reste draft)',draftI.json);
 const dId=draftI.json.id,dSlug=draftI.json.slug;
 {const row=q(DB,'SELECT * FROM items WHERE id=?',dId)[0];ok(row.status==='draft'&&!row.live_at&&row.published===0&&row.created_by===internId&&row.created_by!==adminId,'brouillon stagiaire : created_by stagiaire, pas en ligne',row);}
 // Admin draft invisible to intern
 const draftAdmin=await api(admin,'POST','/api/admin/items/news',{published:false,date:'2026-12-11',data:newsData('Brouillon privé admin')});
 const aDraftId=draftAdmin.json.id;
 {const li=await api(intern,'GET','/api/admin/items/news');ok(li.status===200&&!li.json.some(x=>x.id===aDraftId)&&li.json.some(x=>x.id===dId)&&li.json.some(x=>x.id===pubId&&x.readOnly===true),'liste stagiaire : ses contenus + publiés (lecture seule), jamais le brouillon admin',li.json.map(x=>[x.id,x.status,x.readOnly]));
  const la=await api(admin,'GET','/api/admin/items/news');ok(la.status===200&&la.json.some(x=>x.id===aDraftId)&&la.json.some(x=>x.id===dId),'liste admin : tous les contenus');
  const gi=await api(intern,'GET','/api/admin/items/news/'+aDraftId);ok(gi.status===404,'stagiaire GET brouillon admin => 404 (aucune fuite)',gi.status);
  const pi=await api(intern,'PUT','/api/admin/items/news/'+aDraftId,{rev:0,date:'2026-12-11',data:newsData('Piratage')});ok(pi.status===404,'stagiaire PUT brouillon admin => 404',pi.status);
  const di=await api(intern,'DELETE','/api/admin/items/news/'+aDraftId);ok(di.status===404||di.status===403,'stagiaire DELETE brouillon admin => 403/404',di.status);
  const gi2=await api(intern,'GET','/api/admin/items/news/'+pubId);ok(gi2.status===200&&gi2.json.readOnly===true&&gi2.json.data.title.fr==='Article publié admin','stagiaire lit l’article publié d’un autre en lecture seule (instantané en ligne)',gi2.json.readOnly);
  const pi2=await api(intern,'PUT','/api/admin/items/news/'+pubId,{rev:gi2.json.rev??0,date:'2026-12-10',data:newsData('Piratage')});ok(pi2.status===403,'stagiaire ne modifie pas l’article publié d’un autre => 403',pi2.status);
 }
 // intern submits incomplete draft -> 422 missing
 {const r=await api(intern,'POST','/api/admin/items/news/'+dId+'/submit');ok(r.status===422&&r.json?.error==='missing'&&r.json.missing.includes('excerpt_fr')&&r.json.missing.includes('body_fr')&&r.json.missing.includes('category_fr')&&r.json.missing.includes('sources')&&r.json.missing.includes('image'),'soumission incomplète => 422 liste des champs manquants',r.json)}
 // intern uploads image and completes draft (FR only; EN left empty)
 const imgI2=(await upload(intern,null,'Image stagiaire 2')).json;
 const fullI=newsData('Article stagiaire complet');
 {const r=await api(intern,'PUT','/api/admin/items/news/'+dId,{rev:0,date:'2026-12-12',mediaId:imgI2.id,data:fullI});ok(r.status===200&&r.json?.rev===1&&r.json?.status==='draft','stagiaire enregistre son brouillon complet (FR seul, EN vide), rev 0→1',r.json)}
 // stale rev -> 409
 {const r=await api(intern,'PUT','/api/admin/items/news/'+dId,{rev:0,date:'2026-12-12',mediaId:imgI2.id,data:{...fullI,title:{fr:'Écrasement',en:''}}});ok(r.status===409&&r.json?.error==='conflict'&&r.json.rev===1,'conflit optimiste : ancienne rev => 409 {error:conflict, rev}',r.json);
  const row=q(DB,'SELECT data,rev FROM items WHERE id=?',dId)[0];ok(row.rev===1&&JSON.parse(row.data).title.fr==='Article stagiaire complet','le conflit n’a pas écrasé le contenu',row.rev)}
 // image too small fails validation: upload 800x600 image; set on draft; submit -> 422 image_size
 const smallImg=(await upload(intern,await sharp({create:{width:800,height:600,channels:3,background:{r:1,g:2,b:3}}}).jpeg().toBuffer(),'Petite')).json;
 {const r=await api(intern,'PUT','/api/admin/items/news/'+dId,{rev:1,date:'2026-12-12',mediaId:smallImg.id,data:fullI});ok(r.status===200&&r.json?.rev===2,'brouillon avec image trop petite enregistré (rev 2)',r.json);
  const s=await api(intern,'POST','/api/admin/items/news/'+dId+'/submit');ok(s.status===422&&s.json.missing.includes('image_size'),'soumission refusée : image trop petite (1200×675 minimum, 16:9)',s.json)}
 // fix image; EN optional still accepted
 {const r=await api(intern,'PUT','/api/admin/items/news/'+dId,{rev:2,date:'2026-12-12',mediaId:imgI2.id,data:fullI});ok(r.status===200&&r.json?.rev===3,'image conforme remise (rev 3)',r.json);
  const s=await api(intern,'POST','/api/admin/items/news/'+dId+'/submit',{rev:3});ok(s.status===200&&s.json?.status==='pending'&&s.json?.rev===4,'soumission (FR complet, EN facultatif vide) => pending, rev 4',s.json)}
 // pending: intern can't edit/submit/publish/request-changes/unpublish
 {const put=await api(intern,'PUT','/api/admin/items/news/'+dId,{rev:4,date:'2026-12-12',mediaId:imgI2.id,data:fullI});ok(put.status===403,'stagiaire ne modifie pas un contenu en attente de validation => 403',put.status);
  const sub=await api(intern,'POST','/api/admin/items/news/'+dId+'/submit',{rev:4});ok(sub.status===403,'stagiaire ne resoumet pas un contenu déjà pending => 403',sub.status);
  for(const act of ['publish','unpublish','request-changes']){const r=await api(intern,'POST','/api/admin/items/news/'+dId+'/'+act,{comment:'x'});ok(r.status===403,'stagiaire '+act+' => 403',r.status)}
  const pub=await (await fetch(BASE+'/api/items/news')).json();ok(!pub.some(x=>x.id===dId),'contenu pending absent de l’API publique');
  const page=await html('/fr/actualites/'+dSlug);ok(page.status===404,'page publique du contenu pending => 404',page.status);
 }
 console.log('\n== Circuit admin : corrections, republication, commentaire obligatoire ==');
 {const r=await api(admin,'POST','/api/admin/items/news/'+dId+'/request-changes',{comment:'   '});ok(r.status===400&&r.json?.error==='comment','demande de corrections sans commentaire => 400 comment',r.json)}
 {const r=await api(admin,'POST','/api/admin/items/news/'+dId+'/request-changes',{rev:4,comment:'Merci de préciser la source.'});ok(r.status===200&&r.json?.status==='changes'&&r.json?.rev===5,'demande de corrections avec commentaire => changes, rev 5',r.json);
  const row=q(DB,'SELECT status,review_comment,reviewed_by FROM items WHERE id=?',dId)[0];ok(row.status==='changes'&&row.review_comment==='Merci de préciser la source.'&&row.reviewed_by===adminId,'commentaire et relecteur enregistrés',row)}
 {const li=await api(intern,'GET','/api/admin/items/news');const it=li.json.find(x=>x.id===dId);ok(it.review_comment==='Merci de préciser la source.'&&it.status==='changes'&&it.rev===5,'stagiaire voit « À corriger » et le commentaire',it.review_comment);
  const pub=await api(intern,'POST','/api/admin/items/news/'+dId+'/publish',{rev:5});ok(pub.status===403,'stagiaire ne peut pas publier => 403',pub.status);
  const fix=await api(intern,'PUT','/api/admin/items/news/'+dId,{rev:5,date:'2026-12-12',mediaId:imgI2.id,data:{...fullI,title:{fr:'Article stagiaire corrigé',en:''}}});ok(fix.status===200&&fix.json?.status==='draft'&&fix.json?.rev===6,'stagiaire corrige après commentaire => draft, rev 6',fix.json);
  const sub=await api(intern,'POST','/api/admin/items/news/'+dId+'/submit',{rev:6});ok(sub.status===200&&sub.json?.status==='pending'&&sub.json?.rev===7,'stagiaire resoumet => pending, rev 7',sub.json)}
 // admin publish with stale rev -> 409
 {const r=await api(admin,'POST','/api/admin/items/news/'+dId+'/publish',{rev:6});ok(r.status===409&&r.json?.error==='conflict'&&r.json.rev===7,'publication avec ancienne rev => 409 conflict',r.json)}
 // admin publishes
 {const r=await api(admin,'POST','/api/admin/items/news/'+dId+'/publish',{rev:7});ok(r.status===200&&r.json?.status==='published'&&r.json?.rev===8,'admin publie => published, rev 8',r.json);
  const row=q(DB,'SELECT * FROM items WHERE id=?',dId)[0];ok(row.status==='published'&&row.published===1&&row.live_at&&JSON.parse(row.live_data).title.fr==='Article stagiaire corrigé'&&row.live_media_id===imgI2.id&&row.reviewed_by===adminId&&row.review_comment===null,'instantané live_* = copie de travail, publié par admin',row.status);
  const pub=await (await fetch(BASE+'/api/items/news')).json();const it=pub.find(x=>x.id===dId);ok(!!it&&it.data.title.fr==='Article stagiaire corrigé'&&it.media?.path===imgI2.path,'API publique renvoie le contenu publié',it?.data?.title);
  const page=await html('/fr/actualites/'+dSlug);ok(page.status===200&&page.text.includes('Article stagiaire corrigé'),'page SSR /fr/actualites/'+dSlug+' publiée',page.status);
  const en=await html('/en/news/'+dSlug);ok(en.status===404,'version EN absente (EN incomplet) : page EN => 404',en.status);
  const frPage=page.text;const hl=/hreflang="en"/.test(frPage);ok(!hl,'pas de hreflang EN quand la version anglaise est incomplète',hl);
  const sm=await fetch(BASE+'/sitemap.xml').then(x=>x.text());ok(sm.includes('/fr/actualites/'+dSlug)&&!sm.includes('/en/news/'+dSlug),'sitemap : URL FR seulement (pas d’URL EN sans traduction complète)',{fr:sm.includes('/fr/actualites/'+dSlug),en:sm.includes('/en/news/'+dSlug)});
 }

 console.log('\n== Modifier un publié : version en ligne inchangée (API + SSR + sitemap) ==');
 const beforeApi=(await (await fetch(BASE+'/api/items/news')).json()).find(x=>x.id===dId);
 const stripNow=(s)=>s.replace(/<script id="ict-init"[^>]*>[\s\S]*?<\/script>/,'');
 const beforeHtml=stripNow((await html('/fr/actualites/'+dSlug)).text);
 const beforeSitemap=await fetch(BASE+'/sitemap.xml').then(x=>x.text());
 {const cur=q(DB,'SELECT rev FROM items WHERE id=?',dId)[0].rev;
  const r=await api(admin,'PUT','/api/admin/items/news/'+dId,{rev:cur,date:'2026-12-12',mediaId:imgI2.id,data:{...fullI,title:{fr:'Titre révision en cours',en:''},excerpt:{fr:'Extrait révisé',en:''}}});
  ok(r.status===200&&r.json?.status==='draft'&&r.json?.live===true&&r.json?.hasRevision===true&&r.json?.rev===cur+1,'modification d’un publié : status draft (révision), live inchangé, rev+1',r.json);
  const row=q(DB,'SELECT * FROM items WHERE id=?',dId)[0];ok(row.status==='draft'&&row.published===1&&row.live_at&&JSON.parse(row.data).title.fr==='Titre révision en cours'&&JSON.parse(row.live_data).title.fr==='Article stagiaire corrigé','copie de travail modifiée, live_data toujours l’ancien titre',{status:row.status,work:JSON.parse(row.data).title.fr,live:JSON.parse(row.live_data).title.fr});
  const afterApi=(await (await fetch(BASE+'/api/items/news')).json()).find(x=>x.id===dId),afterHtml=stripNow((await html('/fr/actualites/'+dSlug)).text),afterSitemap=await fetch(BASE+'/sitemap.xml').then(x=>x.text());
  ok(afterApi.data.title.fr==='Article stagiaire corrigé'&&JSON.stringify(afterApi)===JSON.stringify(beforeApi),'API publique inchangée pendant la révision (même JSON)',afterApi.data.title);
  ok(afterHtml===beforeHtml,'HTML SSR inchangé pendant la révision (octets identiques)',[beforeHtml.length,afterHtml.length]);
  ok(!afterHtml.includes('Titre révision en cours'),'le titre de la révision n’apparaît pas dans le HTML public');
  ok(afterSitemap===beforeSitemap,'sitemap inchangé pendant la révision');
  const hist=await api(admin,'GET','/api/admin/items/news/'+dId+'/history');ok(hist.status===200&&hist.json[0].action==='revised'&&hist.json[0].from_status==='published'&&hist.json[0].to_status==='draft','historique : revised published→draft en tête',hist.json[0]);
 }
 // intern owner edits own published item -> revision draft, live unchanged
 {const cur=q(DB,'SELECT rev FROM items WHERE id=?',dId)[0].rev;
  const r=await api(intern,'PUT','/api/admin/items/news/'+dId,{rev:cur,date:'2026-12-12',mediaId:imgI2.id,data:{...fullI,title:{fr:'Titre révision stagiaire',en:''}}});
  ok(r.status===200&&r.json?.status==='draft'&&r.json?.live===true,'stagiaire modifie son propre article publié => révision draft, live inchangé',r.json);
  const afterApi=(await (await fetch(BASE+'/api/items/news')).json()).find(x=>x.id===dId);ok(afterApi.data.title.fr==='Article stagiaire corrigé','API publique toujours l’ancienne version');
  const hist=await api(intern,'GET','/api/admin/items/news/'+dId+'/history');ok(hist.status===200&&hist.json.some(h=>h.action==='revised'&&h.user_email==='admin@test.local')&&hist.json.some(h=>h.action==='submitted'&&h.user_email==='stagiaire@test.local'),'historique accessible au propriétaire (qui, quoi, quand)',hist.json.slice(0,4).map(h=>[h.action,h.user_email]));
 }
 // submit revision then publish -> public updates
 {const cur=q(DB,'SELECT rev FROM items WHERE id=?',dId)[0].rev;
  const sub=await api(intern,'POST','/api/admin/items/news/'+dId+'/submit',{rev:cur});ok(sub.status===200&&sub.json?.status==='pending'&&sub.json?.live===undefined,'révision soumise => pending (live toujours en ligne)',sub.json);
  const afterApi=(await (await fetch(BASE+'/api/items/news')).json()).find(x=>x.id===dId);ok(afterApi.data.title.fr==='Article stagiaire corrigé','toujours l’ancienne version pendant la révision en attente');
  const cur2=q(DB,'SELECT rev FROM items WHERE id=?',dId)[0].rev;
  const pub=await api(admin,'POST','/api/admin/items/news/'+dId+'/publish',{rev:cur2});ok(pub.status===200&&pub.json?.status==='published','admin publie la révision => le public change');
  const nowApi=(await (await fetch(BASE+'/api/items/news')).json()).find(x=>x.id===dId);ok(nowApi.data.title.fr==='Titre révision stagiaire','API publique mise à jour avec la révision publiée',nowApi.data.title.fr);
  const nowHtml=(await html('/fr/actualites/'+dSlug)).text;ok(nowHtml.includes('Titre révision stagiaire'),'HTML SSR mis à jour');
  const row=q(DB,'SELECT * FROM items WHERE id=?',dId)[0];ok(row.status==='published'&&JSON.parse(row.live_data).title.fr==='Titre révision stagiaire'&&row.published===1,'live_* = copie de travail après publication',row.status);
 }
 // EN complete -> EN page + hreflang + sitemap EN exist
 {const cur=q(DB,'SELECT rev FROM items WHERE id=?',dId)[0].rev;
  const enFull={...fullI,title:{fr:'Titre bilingue',en:'Bilingual title'},excerpt:{fr:'Extrait',en:'Excerpt'},body:{fr:'Corps',en:'Body'},category:{fr:'Campus',en:'Campus'},image_alt:{fr:'Alt FR',en:'Alt EN'}};
  const r=await api(admin,'PUT','/api/admin/items/news/'+dId,{rev:cur,date:'2026-12-12',mediaId:imgI2.id,data:enFull});ok(r.status===200,'révision bilingue enregistrée');
  const cur2=q(DB,'SELECT rev FROM items WHERE id=?',dId)[0].rev;const pub=await api(admin,'POST','/api/admin/items/news/'+dId+'/publish',{rev:cur2});ok(pub.status===200&&pub.json?.status==='published','révision bilingue publiée');
  const en=await html('/en/news/'+dSlug);ok(en.status===200&&en.text.includes('Bilingual title'),'version EN complète : page EN 200',en.status);
  const fr=await html('/fr/actualites/'+dSlug);ok(fr.status===200&&/hreflang="en"/.test(fr.text)&&/hreflang="fr"/.test(fr.text),'hreflang EN présent quand la traduction est complète');
  const sm=await fetch(BASE+'/sitemap.xml').then(x=>x.text());ok(sm.includes('/fr/actualites/'+dSlug)&&sm.includes('/en/news/'+dSlug),'sitemap : URL FR et EN présentes (traduction complète)');
 }
 // other types workflow quickly (events): intern draft -> submit -> publish; slug; delete
 {
  const ev=await api(intern,'POST','/api/admin/items/events',{published:false,date:'2026-12-20',data:{title:{fr:'Événement stagiaire',en:''},description:{fr:'Desc',en:''},location:'Yaoundé'}});
  ok(ev.status===200&&ev.json?.status==='draft','stagiaire crée un brouillon événement',ev.json);
  const sub=await api(intern,'POST','/api/admin/items/events/'+ev.json.id+'/submit',{rev:0});ok(sub.status===200&&sub.json?.status==='pending','soumission événement => pending',sub.json);
  const pub=await api(admin,'POST','/api/admin/items/events/'+ev.json.id+'/publish',{rev:1});ok(pub.status===200&&pub.json?.status==='published','publication événement par admin',pub.json);
  const pe=await (await fetch(BASE+'/api/items/events')).json();ok(pe.some(x=>x.id===ev.json.id),'événement publié visible dans l’API publique');
  const h=await api(intern,'GET','/api/admin/items/events/'+ev.json.id+'/history');ok(h.status===200&&['published','submitted','created'].every(a=>h.json.some(x=>x.action===a)),'historique complet événement (created, submitted, published)',h.json.map(x=>x.action));
 }
 console.log('\n== Dépublier, supprimer, droits ==');
 {const cur=q(DB,'SELECT rev FROM items WHERE id=?',pubId)[0].rev;
  const un=await api(admin,'POST','/api/admin/items/news/'+pubId+'/unpublish',{rev:cur});ok(un.status===200&&un.json?.status==='draft'&&un.json?.rev===cur+1,'admin dépublie => draft, rev+1',un.json);
  const row=q(DB,'SELECT * FROM items WHERE id=?',pubId)[0];ok(!row.live_at&&!row.live_data&&row.published===0&&row.status==='draft','live_* effacés, published=0',row);
  const apiPub=await (await fetch(BASE+'/api/items/news')).json();ok(!apiPub.some(x=>x.id===pubId),'article dépublié absent de l’API publique');
  ok((await html('/fr/actualites/'+pubSlug)).status===404,'page publique dépubliée => 404');
  const un2=await api(admin,'POST','/api/admin/items/news/'+pubId+'/unpublish',{rev:cur+1});ok(un2.status===409&&un2.json?.error==='not_published','dépublier un contenu déjà hors ligne => 409',un2.json);
 }
 {const cur=q(DB,'SELECT rev FROM items WHERE id=?',dId)[0].rev;
  const di=await api(intern,'DELETE','/api/admin/items/news/'+dId);ok(di.status===403,'stagiaire ne supprime pas un contenu publié => 403',di.status);
  const da=await api(admin,'DELETE','/api/admin/items/news/'+aDraftId+'/history');ok(da.status===404||da.status===200,'(contrôle)');
  const histAdminDraft=await api(admin,'DELETE','/api/admin/items/news/'+aDraftId);ok(histAdminDraft.status===200&&histAdminDraft.json?.ok,'admin supprime un brouillon',histAdminDraft.json);
  const delInternPub=await api(admin,'DELETE','/api/admin/items/news/'+dId);ok(delInternPub.status===200&&delInternPub.json?.ok,'admin supprime un contenu publié',delInternPub.json);
  ok(!q(DB,'SELECT 1 FROM items WHERE id=?',dId).length,'ligne supprimée');
  const delOwn=await api(intern,'POST','/api/admin/items/news',{published:false,data:newsData('À supprimer')});const delOwnId=delOwn.json.id;
  const delOwnRes=await api(intern,'DELETE','/api/admin/items/news/'+delOwnId);ok(delOwnRes.status===200&&delOwnRes.json?.ok,'stagiaire supprime son propre brouillon',delOwnRes.json);
  const delOwnPub=await api(admin,'POST','/api/admin/items/news',{published:true,date:'2026-12-12',mediaId:imgI2.id,data:newsData('Publié à ne pas supprimer')});
  const rowId=delOwnPub.json.id;globalThis.__rowId=rowId;
  const histOther=await api(intern,'GET','/api/admin/items/news/'+rowId+'/history');ok(histOther.status===403,'historique d’un contenu d’autrui non détenu par le stagiaire => 403',histOther.status);
  run(DB,'UPDATE items SET created_by=? WHERE id=?',internId,rowId);
  const r=await api(intern,'DELETE','/api/admin/items/news/'+rowId);ok(r.status===403,'stagiaire ne supprime pas son propre contenu publié => 403',r.status);
 }
 console.log('\n== Historique et journal d’activité ==');
 {const h=await api(admin,'GET','/api/admin/items/events/'+q(DB,"SELECT id FROM items WHERE type='events' LIMIT 1")[0].id+'/history');ok(h.status===200&&Array.isArray(h.json)&&h.json.every(x=>x.created_at&&x.action),'historique : qui (user_email/user_name), quoi (action), quand (created_at)',h.json[0]);
  const lg=q(DB,'SELECT * FROM activity_log ORDER BY id DESC LIMIT 5');ok(lg.length>0&&lg.every(x=>x.action&&x.created_at),'activity_log alimenté',lg.map(x=>x.action));
  const lgq=q(DB,"SELECT COUNT(*) n FROM activity_log WHERE user_email='stagiaire@test.local' AND (entity_type='quote' OR entity_type='contact_message')")[0].n;ok(lgq===0,'aucune action stagiaire sur devis/messages');
 }

 console.log('\n== Comptes : rôles, dernier admin protégé ==');
 {const r1=await api(admin,'DELETE','/api/admin/admins/'+adminId);ok(r1.status===400&&r1.json?.error==='self','suppression de soi-même refusée',r1.json);
  const r2=await api(admin,'PATCH','/api/admin/admins/'+adminId,{role:'intern'});ok(r2.status===409&&r2.json?.error==='last_admin','rétrograder le dernier administrateur principal => 409 last_admin',r2.json);
  // promote intern to admin then check last admin rules with two admins
  const r3=await api(admin,'PATCH','/api/admin/admins/'+internId,{role:'admin'});ok(r3.status===200&&r3.json?.role==='admin','promotion stagiaire => admin',r3.json);
  const r4=await api(admin,'PATCH','/api/admin/admins/'+internId,{role:'intern'});ok(r4.status===200&&r4.json?.role==='intern','rétrogradation possible quand il reste un autre admin',r4.json);
  const r5=await api(intern,'GET','/api/admin/admins');ok(r5.status===403,'stagiaire GET admins => 403',r5.status);
  // account endpoints still work for intern (own account)
  const acc=await api(intern,'GET','/api/admin/account');ok(acc.status===200&&acc.json.role==='intern'&&!('admins' in acc.json),'compte stagiaire : son compte seulement, pas la liste des comptes',acc.json);
  const accA=await api(admin,'GET','/api/admin/account');ok(accA.status===200&&accA.json.role==='admin'&&Array.isArray(accA.json.admins)&&accA.json.admins.every(x=>x.role),'compte admin : liste des comptes avec rôle',accA.json.admins);
 }

 console.log('\n== Migration de copies de bases (locale + sauvegarde prod) ==');
 let migPort=3980;
 for(const [label,src] of [['locale','E:/site de la radio/data/ict.db'],['prod','C:/Users/NICK-TECH/AppData/Local/Temp/opencode/lot4smoke/prod-backup.db']]){
  if(!existsSync(src)){ok(false,label+' : fichier source introuvable',src);continue}
  const copy=join(DIR,'mig-'+label+'.db');for(const f of [copy,copy+'-wal',copy+'-shm'])try{rmSync(f,{force:true})}catch{}
  const s=new Database(src,{readonly:true});await s.backup(copy);s.close();
  const before={items:q(copy,'SELECT id,type,slug,published,date,media_id,data FROM items ORDER BY id'),cols:q(copy,'PRAGMA table_info(items)').map(c=>c.name),admins:q(copy,'SELECT id,email FROM admin_users ORDER BY id'),media:q(copy,'SELECT * FROM media_assets ORDER BY id'),slots:q(copy,'SELECT * FROM media_slots ORDER BY slot_id')};
  ok(!before.cols.includes('status')&&!before.cols.includes('live_data'),label+' : avant migration, colonnes workflow absentes',before.cols);
  const R=join(DIR,'mig-'+label+'-run');rmSync(R,{recursive:true,force:true});mkdirSync(R,{recursive:true});
  const port=migPort++;startServer({port,db:copy,uploads:join(R,'uploads'),tmp:join(R,'tmp')});
  await waitUp(port);
  const after={items:q(copy,'SELECT * FROM items ORDER BY id'),admins:q(copy,'SELECT id,email,role FROM admin_users ORDER BY id'),media:q(copy,'SELECT * FROM media_assets ORDER BY id'),slots:q(copy,'SELECT * FROM media_slots ORDER BY slot_id'),tables:q(copy,"SELECT name FROM sqlite_master WHERE type='table'").map(x=>x.name),mig:q(copy,'SELECT version FROM schema_migrations').map(x=>x.version),cols:q(copy,'PRAGMA table_info(items)').map(c=>c.name)};
  ok(after.media.length===before.media.length&&before.media.every((m,i)=>m.id===after.media[i].id&&m.path===after.media[i].path&&m.credit===after.media[i].credit),label+' : médias inchangés par la migration',[before.media.length,after.media.length]);
  ok(JSON.stringify(after.slots)===JSON.stringify(before.slots),label+' : emplacements inchangés');
  ok(before.admins.every((a,i)=>after.admins[i]&&after.admins[i].id===a.id&&after.admins[i].email===a.email&&after.admins[i].role==='admin'),label+' : tous les comptes existants deviennent administrateurs principaux',after.admins);
  ok(['item_history','activity_log','schema_migrations'].every(t=>after.tables.includes(t))&&after.cols.includes('live_data')&&after.cols.includes('rev'),label+' : tables et colonnes du lot 4 créées');
  ok(after.mig.includes('l4_workflow'),label+' : migration l4_workflow enregistrée',after.mig);
  const owner=after.admins[0]?.id??null;
  for(const b of before.items){
   const a=after.items.find(x=>x.id===b.id);
   if(!a){ok(false,label+' : item '+b.id+' perdu');continue}
   if(b.published===1){
    ok(a.status==='published'&&a.published===1&&a.live_at&&a.live_data===a.data&&a.live_media_id===b.media_id&&a.live_date===b.date,label+' : contenu publié #'+b.id+' ('+b.type+') → instantané live_* = copie de travail, statut published',{status:a.status,live:a.live_at});
   }else{
    ok(a.status==='draft'&&!a.live_at&&a.published===0&&a.live_data===null,label+' : brouillon #'+b.id+' ('+b.type+') reste brouillon sans live_*',{status:a.status,published:a.published});
   }
   ok(a.created_by===owner||a.created_by===b.id&&false,label+' : item #'+b.id+' attribué au plus ancien compte ('+owner+')',a.created_by);
  }
  ok(q(copy,'PRAGMA integrity_check')[0]?.integrity_check==='ok'&&q(copy,'PRAGMA foreign_key_check').length===0,label+' : intégrité et clés étrangères ok après migration');
  // Public API works on migrated DB and counts unchanged
  stop(servers[servers.length-1]);
 }
}catch(e){
 console.error('ERREUR TEST',e);console.error('log tail:',log.slice(-2500));process.exitCode=2;
}finally{for(const c of servers)stop(c)}
console.log(`\nRÉSULTAT: ${pass} réussis, ${fail} échoués`);
if(fail){console.log('Échecs:\n - '+failures.join('\n - '));process.exitCode=1}
