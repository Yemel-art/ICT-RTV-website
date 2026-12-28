import {createRequire} from 'node:module';
import {spawn,execFileSync} from 'node:child_process';
import {mkdirSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';

const PROJ='E:/site de la radio-admin';
const req=createRequire(PROJ+'/package.json');
const sharp=req('sharp');
const Database=req('better-sqlite3');
const DIR='C:/Users/NICK-TECH/AppData/Local/Temp/opencode/lot1';
const RUN=join(DIR,'run');
rmSync(RUN,{recursive:true,force:true});mkdirSync(RUN,{recursive:true});
const DB=join(RUN,'ict.db'),UPL=join(RUN,'uploads'),TMP=join(RUN,'tmp');mkdirSync(UPL,{recursive:true});mkdirSync(TMP,{recursive:true});
const PORT=3967,BASE=`http://127.0.0.1:${PORT}`;
let pass=0,fail=0;const failures=[];
function ok(cond,msg,extra){if(cond){pass++;console.log('  ok  '+msg)}else{fail++;failures.push(msg);console.log('  FAIL '+msg+(extra!==undefined?' :: '+JSON.stringify(extra).slice(0,600):''))}}
const q=(dbPath,sql,...a)=>{const d=new Database(dbPath,{readonly:true});try{return d.prepare(sql).all(...a)}finally{d.close()}};
let ch,log='';
function start(){const e={...process.env,DB_PATH:DB,UPLOAD_DIR:UPL,UPLOAD_TMP_DIR:TMP,PORT:String(PORT),HOST:'127.0.0.1',MAX_UPLOAD_MB:'5',COOKIE_SECURE:'false',PREVIEW_NOINDEX:'1'};ch=spawn(process.execPath,['node_modules/tsx/dist/cli.mjs','server/index.ts'],{cwd:PROJ,env:e,stdio:['ignore','pipe','pipe']});ch.stdout.on('data',d=>log+=d);ch.stderr.on('data',d=>log+=d)}
async function waitUp(){for(let i=0;i<200;i++){try{const r=await fetch(BASE+'/api/items/news');if(r.ok)return}catch{}await new Promise(r=>setTimeout(r,250))}throw new Error('server not up')}
const mkAdmin=()=>execFileSync(process.execPath,['node_modules/tsx/dist/cli.mjs','server/create-admin.ts','admin@test.local','admin-password-1234'],{cwd:PROJ,env:{...process.env,DB_PATH:DB,UPLOAD_DIR:UPL,UPLOAD_TMP_DIR:TMP},stdio:'pipe'});
async function login(email,pw){const r=await fetch(BASE+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:pw})});if(!r.ok)throw new Error('login '+r.status);return r.headers.get('set-cookie').split(';')[0]}
async function api(cookie,method,path,body){const r=await fetch(BASE+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),'X-Requested-With':'ict-admin',...(body!==undefined?{'Content-Type':'application/json'}:{})},body:body!==undefined?JSON.stringify(body):undefined});let j=null;try{j=await r.json()}catch{}return {status:r.status,json:j}}
async function upload(cookie){const buf=await sharp({create:{width:1280,height:720,channels:3,background:{r:110,g:50,b:190}}}).jpeg({quality:90}).toBuffer();const fd=new FormData();fd.append('credit','Photo test');fd.append('file',new Blob([buf],{type:'image/jpeg'}),'photo.jpg');const r=await fetch(BASE+'/api/admin/media',{method:'POST',headers:{Cookie:cookie,'X-Requested-With':'ict-admin'},body:fd});return r.json()}
const news=(title,extra={})=>({title:{fr:title,en:''},excerpt:{fr:'Extrait '+title,en:''},body:{fr:'Corps de l’article '+title,en:''},category:{fr:extra.category||'Campus',en:''},author:extra.author||'redaction-ictrtv',sources:[{name:'ICT.RTV',title:'Reportage',url:'',date:''}],image_alt:{fr:'Alt',en:''}});
try{
 mkAdmin();start();await waitUp();
 const admin=await login('admin@test.local','admin-password-1234');
 await api(admin,'POST','/api/admin/admins',{email:'stagiaire@test.local',password:'intern-password-123',role:'intern',displayName:'Awa Stagiaire',current:'admin-password-1234'});
 const intern=await login('stagiaire@test.local','intern-password-123');
 const img=await upload(admin);
 // Authors + 12 published news with varied categories/dates/authors
 const team=await api(admin,'POST','/api/admin/items/team',{published:true,data:{name:'Awa Test',role:{fr:'Journaliste',en:''},bio:{fr:'',en:''}}});
 ok(team.status===200,'auteur de test créé',team.json);
 const authorSlug=team.json?.slug||'awa-test';
 const cats=['Campus','Culture','Sport'],expected=[];
 for(let i=1;i<=12;i++){
  const title=`Article numéro ${String(i).padStart(2,'0')} ${['Alpha','Bêta','Gamma'][i%3]}`;
  const r=await api(admin,'POST','/api/admin/items/news',{published:true,date:`2026-12-${String(i).padStart(2,'0')}`,mediaId:img.id,data:news(title,{category:cats[i%3],author:i%2?authorSlug:'redaction-ictrtv',id:`n${i}`})});
  if(r.status!==200)console.log('seed fail',r.json);expected.push({id:r.json.id,slug:r.json.slug,title,cat:cats[i%3],author:i%2?authorSlug:'redaction-ictrtv',date:`2026-12-${String(i).padStart(2,'0')}`});
 }
 const slotSet=await api(admin,'PUT','/api/admin/slots/about.main',{mediaId:img.id});
 ok(slotSet.status===200&&slotSet.json?.ok,'emplacement about.main rempli pour le test',slotSet.json);
 const adminDraft=await api(admin,'POST','/api/admin/items/news',{date:'2026-12-20',data:news('Brouillon secret admin',{category:'Campus'})});
 const internDraft=await api(intern,'POST','/api/admin/items/news',{date:'2026-12-21',data:news('Brouillon stagiaire',{category:'Campus'})});
 const internPending=await api(intern,'POST','/api/admin/items/news',{date:'2026-12-22',mediaId:img.id,data:news('Contenu stagiaire en attente',{category:'Sport'})});
 await api(intern,'POST',`/api/admin/items/news/${internPending.json.id}/submit`,{rev:0});
 // quotes + message
 {const d=new Database(DB);d.prepare("INSERT INTO quotes(full_name,phone,email,event_type,event_date,location,services,message,service,status) VALUES('Client Alpha','690000000','alpha@test.local','weddings','2027-01-10','Yaoundé','[]','Photo mariage alpha','Mariages','pending')").run();d.prepare("INSERT INTO contact_messages(name,email,subject,message,created_at) VALUES('Beta Contact','beta@test.local','Demande de partenariat','Message beta partenariat',?)").run(new Date().toISOString());d.close()}

 console.log('\n== GET /api/admin/items/:type : rétrocompatible + filtres/tri/pagination ==');
 {const r=await api(admin,'GET','/api/admin/items/news');ok(r.status===200&&Array.isArray(r.json)&&r.json.length===15,'sans paramètres : tableau complet rétrocompatible (15 contenus)',Array.isArray(r.json)?r.json.length:r.json)}
 {const r=await api(admin,'GET','/api/admin/items/news?page=1&pageSize=5&sort=date_desc');ok(r.status===200&&!Array.isArray(r.json)&&r.json.items.length===5&&r.json.total===15&&r.json.pages===3&&r.json.page===1,'pagination : 5 par page, total 15, 3 pages',{t:r.json.total,p:r.json.pages,n:r.json.items?.length});
  ok(r.json.items[0].date==='2026-12-22'&&r.json.items.map(x=>x.date).join()==='2026-12-22,2026-12-21,2026-12-20,2026-12-12,2026-12-11','tri date décroissante (contenus récents d’abord)',r.json.items.map(x=>x.date));
  const p2=await api(admin,'GET','/api/admin/items/news?page=2&pageSize=5&sort=date_desc');ok(p2.json.items.length===5&&p2.json.page===2&&p2.json.items[0].id!==r.json.items[0].id,'page 2 distincte',p2.json.items.map(x=>x.id));
  const p9=await api(admin,'GET','/api/admin/items/news?page=9&pageSize=5');ok(p9.json.page===3&&p9.json.items.length===5,'page hors limite ramenée à la dernière page',{page:p9.json.page,n:p9.json.items.length});
  const big=await api(admin,'GET','/api/admin/items/news?pageSize=999');ok(big.json.pageSize===50,'pageSize plafonné à 50',big.json.pageSize);
 }
 {const r=await api(admin,'GET','/api/admin/items/news?q=gamma&page=1&pageSize=20');ok(r.json.total===4&&r.json.items.every(x=>x.data.title.fr.includes('Gamma')),'recherche q (titre/texte) : 4 résultats Gamma',r.json.total)}
 {const r=await api(admin,'GET','/api/admin/items/news?q='+encodeURIComponent('Corps de l’article Article numéro 05')+'&page=1');ok(r.json.total===1&&r.json.items[0].data.title.fr.startsWith('Article numéro 05'),'recherche plein texte dans le corps',r.json.total)}
 {const r=await api(admin,'GET','/api/admin/items/news?status=draft&page=1&pageSize=20');ok(r.json.total===2&&r.json.items.every(x=>x.status==='draft'),'filtre statut draft : 2 brouillons (admin + stagiaire)',r.json.total)}
 {const r=await api(admin,'GET','/api/admin/items/news?status=pending&page=1');ok(r.json.total===1&&r.json.items[0].data.title.fr==='Contenu stagiaire en attente','filtre statut pending : 1 contenu',r.json.total)}
 {const r=await api(admin,'GET','/api/admin/items/news?category=Sport&page=1&pageSize=20');ok(r.json.total===5&&r.json.items.every(x=>(x.data.category.fr||'')==='Sport'),'filtre rubrique Sport : 5 contenus',r.json.total)}
 {const r=await api(admin,'GET','/api/admin/items/news?category=sp&page=1&pageSize=20');ok(r.json.total===5,'filtre rubrique insensible à la casse',r.json.total)}
 {const r=await api(admin,'GET','/api/admin/items/news?author='+encodeURIComponent(authorSlug)+'&page=1&pageSize=20');ok(r.json.total===6&&r.json.items.every(x=>x.data.author===authorSlug),'filtre auteur : 6 contenus de '+authorSlug,r.json.total)}
 {const r=await api(admin,'GET','/api/admin/items/news?from=2026-12-05&to=2026-12-08&page=1&pageSize=20');ok(r.json.total===4&&r.json.items.every(x=>x.date>='2026-12-05'&&x.date<='2026-12-08'),'filtre date du/au : 4 contenus',r.json.total)}
 {const r=await api(admin,'GET','/api/admin/items/news?sort=title_asc&page=1&pageSize=20');const titles=r.json.items.map(x=>x.data.title.fr);const sorted=[...titles].sort((a,b)=>a.localeCompare(b,'fr'));ok(JSON.stringify(titles)===JSON.stringify(sorted),'tri titre A→Z',titles.slice(0,3));}
 {const r=await api(admin,'GET','/api/admin/items/news?sort=updated_desc&page=1&pageSize=5');const ups=r.json.items.map(x=>x.updated_at||'');ok(JSON.stringify(ups)===JSON.stringify([...ups].sort().reverse()),'tri dernière modification',ups);}
 {const r=await api(admin,'GET','/api/admin/items/events?page=1&pageSize=10');ok(r.status===200&&r.json.total===0&&r.json.pages===1&&r.json.items.length===0,'type sans contenu : pagination vide valide');}

 console.log('\n== Droits dans les listes et la recherche ==');
 {const li=await api(intern,'GET','/api/admin/items/news?page=1&pageSize=50');const titles=li.json.items.map(x=>x.data.title.fr);ok(li.json.total===14&&!titles.includes('Brouillon secret admin'),'liste stagiaire : 14 contenus, jamais le brouillon admin',{total:li.json.total,hasSecret:titles.includes('Brouillon secret admin')});
  ok(li.json.items.some(x=>x.data.title.fr==='Article numéro 03 Alpha'&&x.readOnly===true),'publié d’autrui marqué readOnly pour le stagiaire');
  const q1=await api(intern,'GET','/api/admin/items/news?q=secret&page=1');ok(q1.json.total===0,'recherche stagiaire : le brouillon secret admin ne remonte pas',q1.json);
  const q2=await api(admin,'GET','/api/admin/items/news?q=secret&page=1');ok(q2.json.total===1&&q2.json.items[0].data.title.fr==='Brouillon secret admin','recherche admin : brouillon accessible',q2.json.total);
 }

 console.log('\n== Recherche globale /api/admin/search ==');
 {const r=await api(admin,'GET','/api/admin/search?q=gamma');ok(r.status===200&&r.json.items.length===4&&r.json.items.every(x=>x.type==='news'&&x.label.includes('Gamma')),'recherche globale contenus (4 Gamma)',r.json.items.map(x=>x.label));
  const r2=await api(admin,'GET','/api/admin/search?q=Article%20num%C3%A9ro%2001');ok(r2.json.items.length>=1&&r2.json.items[0].type==='news'&&r2.json.items[0].status==='published'&&r2.json.items[0].live===true,'résultat contenu : type, statut, live',r2.json.items[0]);
 }
 {const r=await api(admin,'GET','/api/admin/search?q=M%C3%A9dia');ok(r.json.pages.some(p=>p.key==='media')&&r.json.slots.length>0,'recherche admin : pages (Média) et emplacements',{pages:r.json.pages.map(p=>p.label),slots:r.json.slots.length});
  const r2=await api(admin,'GET','/api/admin/search?q=Alpha');ok(r2.json.requests.some(x=>x.kind==='quote'&&x.label.includes('Client Alpha')),'recherche admin : demandes (devis Client Alpha)',r2.json.requests);}
 {const r=await api(admin,'GET','/api/admin/search?q=Photo');ok(r.json.media.length>=1&&r.json.media[0].kind==='image'&&r.json.media[0].path.startsWith('/uploads/'),'recherche médias (crédit Photo)',r.json.media.map(m=>m.credit));}
 {const r=await api(intern,'GET','/api/admin/search?q=alpha');ok(r.status===200&&r.json.requests.length===0&&r.json.pages.length===0&&r.json.slots.length===0,'recherche stagiaire : ni demandes, ni pages, ni emplacements',{req:r.json.requests.length,pages:r.json.pages.length,slots:r.json.slots.length});
  const r2=await api(intern,'GET','/api/admin/search?q=secret');ok(r2.json.items.length===0&&r2.json.media.length===0,'recherche stagiaire : brouillon admin absent',r2.json.items);}
 {const r=await api(admin,'GET','/api/admin/search?q=');ok(r.status===200&&r.json.items.length===0&&r.json.media.length===0&&r.json.pages.length===0&&r.json.requests.length===0&&r.json.slots.length===0,'recherche vide : groupes vides');}
 {const r=await api(null,'GET','/api/admin/search?q=test');ok(r.status===401,'recherche sans session => 401',r.status);}

 console.log('\n== Pages du site /api/admin/pages ==');
 {const r=await api(admin,'GET','/api/admin/pages');ok(r.status===200&&Array.isArray(r.json.pages)&&r.json.pages.length===16,'16 pages : 15 pages publiques + Menu du site',r.json.pages?.length);
  const keys=r.json.pages.map(p=>p.key);ok(JSON.stringify(keys)===JSON.stringify(['home','production','services','media','about','news','events','podcasts','team','radio','tv','contact','quote','policy','music','menu']),'ordre et clés des pages',keys);
  ok(r.json.pages[0].label==='Accueil'&&r.json.pages.at(-1).label==='Menu du site','libellés Accueil … Menu du site');
  ok(r.json.totalSlots===58&&r.json.pages.reduce((a,p)=>a+p.slotsTotal,0)===58,'58 emplacements publics comptés une seule fois',{total:r.json.totalSlots,sum:r.json.pages.reduce((a,p)=>a+p.slotsTotal,0)});
  const cnt=k=>r.json.pages.find(p=>p.key===k).slotsTotal;
  ok(cnt('home')===2&&cnt('production')===21&&cnt('media')===18&&cnt('menu')===11&&cnt('services')===5&&cnt('about')===1&&cnt('news')===0,'répartition : Accueil 2, Créatifs 21, Média 18, Menu 11, Services 5, À propos 1, Actualités 0',{home:cnt('home'),production:cnt('production'),media:cnt('media'),menu:cnt('menu'),services:cnt('services'),about:cnt('about')});
  const ids=r.json.pages.flatMap(p=>[...p.slots,...p.sharedSlots].map(s=>s.id));ok(!ids.includes('home.hero.video')&&!ids.includes('home.hero.still'),'emplacements masqués (vidéo/image fixe d’ouverture) exclus');
  const media=r.json.pages.find(p=>p.key==='media');ok(media.sharedSlots.some(s=>s.id==='split.media'),'Média : photo partagée split.media signalée à part',media.sharedSlots.map(s=>s.id));
  const home=r.json.pages.find(p=>p.key==='home');ok(home.slots.some(s=>s.id==='split.media')&&home.slots.some(s=>s.id==='split.production'),'Accueil : les 2 emplacements partagés');
  ok(r.json.filledSlots===1&&r.json.pages.find(p=>p.key==='about').slotsFilled===1,'compteur global des emplacements remplis (1 sur about.main)',{filled:r.json.filledSlots});
  const prod=r.json.pages.find(p=>p.key==='production');ok(prod.urlFr==='/fr/production'&&prod.urlEn==='/en/production'&&prod.texts.groups.some(g=>g.tab==='cr'),'Créatifs : URL FR/EN et groupe de textes vers l’onglet Créatifs',prod.urlFr);
  const newsP=r.json.pages.find(p=>p.key==='news');ok(newsP.urlFr==='/fr/actualites'&&newsP.texts.groups[0].detail.includes('12 publié(s) / 15 fiche(s)'),'Actualités : URLs et compteur réel des contenus',newsP.texts.groups[0]);
  const menu=r.json.pages.find(p=>p.key==='menu');ok(menu.slotsTotal===11&&menu.urlFr==='/fr'&&menu.urlEn==='/en','Menu du site : 11 aperçus, URLs FR/EN',{t:menu.slotsTotal});
 }
 {const r=await api(intern,'GET','/api/admin/pages');ok(r.status===403,'Pages du site : stagiaire => 403',r.status);
  const r2=await api(null,'GET','/api/admin/pages');ok(r2.status===401,'Pages du site sans session => 401',r2.status);}

 console.log('\n== Tableau de bord /api/admin/overview (champs lot 1) ==');
 {const r=await api(admin,'GET','/api/admin/overview');const o=r.json;
  ok(r.status===200&&Array.isArray(o.drafts)&&Array.isArray(o.slotsByPage)&&o.media&&typeof o.media.total==='number','overview admin : drafts, slotsByPage, media ajoutés',Object.keys(o));
  ok(o.drafts.length>=2&&o.drafts.some(x=>x.label==='Brouillon secret admin')&&o.drafts.some(x=>x.label==='Brouillon stagiaire'),'overview admin : brouillons récents',o.drafts.map(d=>d.label));
  ok(o.slotsByPage.length===16&&o.slotsByPage.reduce((a,x)=>a+x.total,0)===58&&o.slotsByPage.find(x=>x.key==='production').total===21&&o.slotsByPage.find(x=>x.key==='menu').total===11,'slotsByPage : 15 pages + Menu, total 58, répartition réelle',{n:o.slotsByPage.length,t:o.slotsByPage.reduce((a,x)=>a+x.total,0)});
  ok(o.media.total===1&&o.media.missingAlt===1&&o.media.uncleaned===0,'media : total, sans titre/alt, non nettoyées',o.media);
  ok(Array.isArray(o.pending)&&o.pending.length===1&&o.pending[0].label==='Contenu stagiaire en attente','overview admin : à valider',o.pending);
  ok(o.quotes.pending===1&&o.messages.unhandled===1,'overview admin : devis en attente et messages à traiter',{q:o.quotes.pending,m:o.messages.unhandled});
  const ri=await api(intern,'GET','/api/admin/overview');const oi=ri.json;
  ok(oi.drafts.length===1&&oi.drafts[0].label==='Brouillon stagiaire'&&!oi.drafts.some(x=>x.label==='Brouillon secret admin'),'overview stagiaire : ses brouillons seulement',oi.drafts.map(d=>d.label));
  ok(oi.quotes.total===0&&oi.messages.total===0&&oi.pending.every(p=>p.author==='Awa Stagiaire'),'overview stagiaire : ni demandes ni brouillons d’autrui',{q:oi.quotes.total,m:oi.messages.total});
 }

 console.log('\n== Non-régression publique ==');
 {const r=await fetch(BASE+'/api/items/news');const arr=await r.json();ok(r.status===200&&arr.length===12&&arr.every(x=>x.status===undefined&&x.live_at===undefined&&x.rev===undefined&&x.data.title.fr.startsWith('Article numéro')),'API publique inchangée : 12 articles publiés, sans champs de workflow',arr.length);
  const page=await fetch(BASE+'/fr/actualites/'+expected[0].slug);ok(page.status===200,'page publique article 200',page.status);
  const sm=await fetch(BASE+'/sitemap.xml').then(x=>x.text());ok(sm.includes('/fr/actualites/'+expected[0].slug),'sitemap public toujours généré');}
 console.log(`\nRÉSULTAT: ${pass} réussis, ${fail} échoués`);
 if(fail){console.log('Échecs:\n - '+failures.join('\n - '));process.exitCode=1}
}catch(e){console.error('ERREUR TEST',e);console.error('log tail:',log.slice(-2500));process.exitCode=2}
finally{try{ch.kill()}catch{}}
