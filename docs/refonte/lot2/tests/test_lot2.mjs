import {createRequire} from 'node:module';
import {spawn,execFileSync} from 'node:child_process';
import {mkdirSync,rmSync,existsSync,readdirSync,copyFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const PROJ='E:/site de la radio-admin';
const req=createRequire(PROJ+'/package.json');
const sharp=req('sharp');
const Database=req('better-sqlite3');
const DIR='C:/Users/NICK-TECH/AppData/Local/Temp/opencode/lot2';
const RUN=join(DIR,'run');
rmSync(RUN,{recursive:true,force:true});mkdirSync(RUN,{recursive:true});
const DB=join(RUN,'ict.db'),UPL=join(RUN,'uploads'),TMP=join(RUN,'tmp');mkdirSync(UPL,{recursive:true});mkdirSync(TMP,{recursive:true});
const PORT=3947,BASE=`http://127.0.0.1:${PORT}`;
let pass=0,fail=0;const failures=[];
function ok(cond,msg,extra){if(cond){pass++;console.log('  ok  '+msg)}else{fail++;failures.push(msg);console.log('  FAIL '+msg+(extra!==undefined?' :: '+JSON.stringify(extra).slice(0,700):''))}}
const q=(dbPath,sql,...a)=>{const d=new Database(dbPath,{readonly:true});try{return d.prepare(sql).all(...a)}finally{d.close()}};
let ch,log='';
function envFor(extra={}){return {...process.env,DB_PATH:DB,UPLOAD_DIR:UPL,UPLOAD_TMP_DIR:TMP,PORT:String(PORT),HOST:'127.0.0.1',MAX_UPLOAD_MB:'8',COOKIE_SECURE:'false',PREVIEW_NOINDEX:'1',...extra}}
function start(){ch=spawn(process.execPath,['node_modules/tsx/dist/cli.mjs','server/index.ts'],{cwd:PROJ,env:envFor(),stdio:['ignore','pipe','pipe']});ch.stdout.on('data',d=>log+=d);ch.stderr.on('data',d=>log+=d)}
async function waitUp(){for(let i=0;i<200;i++){try{const r=await fetch(BASE+'/api/items/news');if(r.ok)return}catch{}await new Promise(r=>setTimeout(r,250))}throw new Error('server not up')}
const mkAdmin=()=>execFileSync(process.execPath,['node_modules/tsx/dist/cli.mjs','server/create-admin.ts','admin@test.local','admin-password-1234'],{cwd:PROJ,env:envFor(),stdio:'pipe'});
async function login(email,pw){const r=await fetch(BASE+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:pw})});if(!r.ok)throw new Error('login '+r.status);return r.headers.get('set-cookie').split(';')[0]}
async function api(cookie,method,path,body){const r=await fetch(BASE+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),'X-Requested-With':'ict-admin',...(body!==undefined?{'Content-Type':'application/json'}:{})},body:body!==undefined?JSON.stringify(body):undefined});let j=null;try{j=await r.json()}catch{}return {status:r.status,json:j}}
let seq=0;
async function makeJpeg(w=1280,h=720){seq++;const c=[(seq*53)%255,(seq*97)%255,(seq*31)%255];return sharp({create:{width:w,height:h,channels:3,background:{r:c[0],g:c[1],b:c[2]}}}).jpeg({quality:90}).toBuffer()}
async function upload(cookie,buf,name='photo.jpg',credit=''){const fd=new FormData();fd.append('credit',credit);fd.append('file',new Blob([buf],{type:'image/jpeg'}),name);const r=await fetch(BASE+'/api/admin/media',{method:'POST',headers:{Cookie:cookie,'X-Requested-With':'ict-admin'},body:fd});let j=null;try{j=await r.json()}catch{}return {status:r.status,json:j}}
const newsData=(title,extra={})=>({title:{fr:title,en:''},excerpt:{fr:'Extrait',en:''},body:{fr:'Corps',en:''},category:{fr:'Campus',en:''},author:'redaction-ictrtv',sources:[{name:'ICT.RTV',title:'Reportage',url:'',date:''}],image_alt:{fr:'Alt',en:''},...extra});
const findFolder=(folders,slug)=>folders.find(f=>f.slug===slug);
try{
 mkAdmin();start();await waitUp();
 const admin=await login('admin@test.local','admin-password-1234');
 await api(admin,'POST','/api/admin/admins',{email:'stagiaire@test.local',password:'intern-password-123',role:'intern',displayName:'Awa Stagiaire',current:'admin-password-1234'});
 const intern=await login('stagiaire@test.local','intern-password-123');
 const bufA=await makeJpeg(),bufB=await makeJpeg(1100,800),bufC=await makeJpeg(1600,900),bufD=await makeJpeg(900,600);
 const a=(await upload(admin,bufA,'equipe.jpg','Photo A')).json;
 const b=(await upload(admin,bufB,'portrait.jpg','Photo B')).json;
 const c=(await upload(intern,bufC,'banniere.jpg','Photo C')).json;
 const d=(await upload(intern,bufD,'libre.jpg','Photo libre')).json;
 ok(a?.id&&b?.id&&c?.id&&d?.id&&new Set([a.id,b.id,c.id,d.id]).size===4,'4 images distinctes envoyées (ids distincts)',[a?.id,b?.id,c?.id,d?.id]);
 {const r=q(DB,'SELECT folder_id,sha256_original,original_name,sha256_stored FROM media_assets WHERE id=?',a.id)[0];ok(r.sha256_original&&/^[0-9a-f]{64}$/.test(r.sha256_original)&&r.sha256_stored&&r.original_name==='equipe.jpg'&&r.folder_id===null,'empreinte originale, empreinte stockée et nom d’origine enregistrés (non classé)',r)}

 console.log('\n== Doublons : même fichier réutilisé, aucun nouvel envoi ==');
 {const n0=q(DB,'SELECT COUNT(*) n FROM media_assets')[0].n,f0=readdirSync(UPL).length;
  const dup=await upload(intern,bufA,'copie-equipe.jpg','Autre crédit');
  ok(dup.status===200&&dup.json?.duplicate===true&&dup.json?.id===a.id,'même fichier (octets identiques) => doublon réutilisé, même id',dup.json);
  const n1=q(DB,'SELECT COUNT(*) n FROM media_assets')[0].n,f1=readdirSync(UPL).length;
  ok(n1===n0&&f1===f0,'aucune ligne ni fichier créés pour le doublon',{n0,n1,f0,f1});
  const row=q(DB,'SELECT credit FROM media_assets WHERE id=?',a.id)[0];ok(row.credit==='Photo A','le crédit du fichier existant n’est pas écrasé par l’envoi en doublon',row.credit);
  const a2=await upload(admin,bufA,'encore.jpg');ok(a2.json?.duplicate===true&&a2.json?.id===a.id,'admin : même comportement de doublon');
  const fresh=await upload(admin,await makeJpeg(1000,700),'nouveau.jpg');ok(fresh.json?.duplicate===false&&fresh.json?.id!==a.id,'fichier différent => nouvel envoi normal',fresh.json);
  ok(readdirSync(TMP).length===0,'dossier temporaire vide après les doublons',readdirSync(TMP));
 }

 console.log('\n== Dossiers, tags : migration et API ==');
 let folders,tags;
 {const r=await api(admin,'GET','/api/admin/media/folders');folders=r.json;ok(r.status===200&&Array.isArray(folders)&&folders.length>=24,'dossiers créés à la migration (pages + types + partenaires)',folders.length);
  const slugs=folders.map(f=>f.slug);ok(slugs.includes('page-home')&&slugs.includes('page-media')&&slugs.includes('page-menu')&&slugs.includes('type-news')&&slugs.includes('type-events')&&slugs.includes('partenaires'),'dossiers page-home/media/menu, type-news/events, partenaires présents',slugs.slice(0,10));
  const ri=await api(intern,'GET','/api/admin/media/folders');ok(ri.status===200&&ri.json.length===folders.length,'stagiaire : lecture des dossiers autorisée');
  for(const [m,p,b] of [['POST','/api/admin/media/folders',{name:'Interdit'}],['PATCH','/api/admin/media/folders/'+findFolder(folders,'partenaires').id,{name:'Hack'}],['DELETE','/api/admin/media/folders/'+findFolder(folders,'partenaires').id]]){const x=await api(intern,m,p,b);ok(x.status===403,'stagiaire '+m+' '+p+' => 403',x.status)}
  const nf=await api(admin,'POST','/api/admin/media/folders',{name:'Reportage campus'});ok(nf.status===200&&nf.json?.slug==='folder-reportage-campus'&&nf.json?.name==='Reportage campus','admin crée un dossier libre',nf.json);
  const rf=await api(admin,'PATCH','/api/admin/media/folders/'+nf.json.id,{name:'Reportage campus 2026'});ok(rf.status===200&&rf.json?.name==='Reportage campus 2026','admin renomme un dossier',rf.json);
  const assign=await api(intern,'PATCH','/api/admin/media/'+c.id,{folderId:nf.json.id});ok(assign.status===200&&assign.json?.folderId===nf.json.id&&assign.json?.folderName==='Reportage campus 2026','stagiaire classe son propre fichier dans un dossier existant',assign.json?.folderName);
  const lst=await api(admin,'GET','/api/admin/media/folders');const f2=lst.json.find(f=>f.id===nf.json.id);ok(f2.count===1,'compteur du dossier = 1 fichier',f2);
  const delFolder=await api(admin,'DELETE','/api/admin/media/folders/'+nf.json.id);ok(delFolder.status===200&&delFolder.json?.ok,'admin supprime le dossier'); 
  const after=await api(admin,'GET','/api/admin/media/'+c.id);ok(after.json?.folderId===null,'les fichiers du dossier supprimé redeviennent « Non classés » (fichier conservé)',after.json?.folderId);
  const badFolder=await api(admin,'PATCH','/api/admin/media/'+c.id,{folderId:999999});ok(badFolder.status===400&&badFolder.json?.error==='folder','dossier inexistant refusé (400 folder)',badFolder.json);
 }

 console.log('\n== Liste paginée, recherche, filtres, tri ==');
 {const r=await api(admin,'GET','/api/admin/media?pageSize=2&page=1&sort=recent');ok(r.status===200&&Array.isArray(r.json.items)&&r.json.items.length===2&&r.json.total===5&&r.json.pages===3&&r.json.page===1,'liste paginée : 5 fichiers, 2 par page, 3 pages',{t:r.json.total,n:r.json.items?.length,p:r.json.pages});
  ok(Array.isArray(r.json.folders)&&Array.isArray(r.json.tags)&&r.json.counts?.total===5&&r.json.counts?.unclassified===5,'réponse : items + folders + tags + counts',r.json.counts);
  const p2=await api(admin,'GET','/api/admin/media?pageSize=2&page=2');ok(p2.json.page===2&&p2.json.items[0].id!==r.json.items[0].id,'page 2 distincte');
  const p9=await api(admin,'GET','/api/admin/media?pageSize=2&page=9');ok(p9.json.page===3&&p9.json.items.length===1,'page hors limite ramenée à la dernière');
 }
 {const r=await api(admin,'GET','/api/admin/media?q=equipe');ok(r.json.total===1&&r.json.items[0].id===a.id,'recherche q sur le nom d’origine (equipe)',r.json.items.map(x=>x.id));}
 {const r=await api(admin,'GET','/api/admin/media?q=libre');ok(r.json.total===1&&r.json.items[0].id===d.id,'recherche q sur le crédit (libre)',r.json.items.map(x=>x.id));}
 {const patch=await api(admin,'PATCH','/api/admin/media/'+a.id,{title:'Équipe en réunion',altFr:'Étudiants en réunion',altEn:'Students meeting',tags:['Campus','Portrait','campus','  Reportage  ']});ok(patch.status===200&&patch.json?.title==='Équipe en réunion'&&patch.json?.altFr==='Étudiants en réunion'&&patch.json?.altEn==='Students meeting'&&patch.json.tags.map(t=>t.slug).join(',')==='campus,portrait,reportage','métadonnées et tags enregistrés (doublons de tags fusionnés)',patch.json?.tags);
  tags=patch.json.tags;
  const byTag=await api(admin,'GET','/api/admin/media?tag=campus');ok(byTag.json.total===1&&byTag.json.items[0].id===a.id,'filtre par tag (campus)',byTag.json.total);
  const byAlt=await api(admin,'GET','/api/admin/media?q=students');ok(byAlt.json.total===1&&byAlt.json.items[0].id===a.id,'recherche dans le texte alternatif EN',byAlt.json.total);
  const tagList=(await api(admin,'GET','/api/admin/media/tags')).json;ok(tagList.some(t=>t.slug==='campus'&&t.count===1)&&tagList.length===3,'liste des tags avec compteurs',tagList);
  const byTitle=await api(admin,'GET','/api/admin/media?sort=title');const keys=byTitle.json.items.map(x=>String(x.title||x.credit||x.path).toLowerCase());ok(JSON.stringify(keys)===JSON.stringify([...keys].sort((a,b)=>a.localeCompare(b,'fr'))),'tri titre A→Z (titre, sinon crédit, sinon chemin)',keys);
  const bySize=await api(admin,'GET','/api/admin/media?sort=size');const sizes=bySize.json.items.map(x=>x.bytes||0);ok(JSON.stringify(sizes)===JSON.stringify([...sizes].sort((x,y)=>y-x)),'tri par poids décroissant',sizes);
  const typeFilter=await api(admin,'GET','/api/admin/media?type=image');ok(typeFilter.json.total===5,'filtre type=image : 5 fichiers',typeFilter.json.total);
  const none=await api(admin,'GET','/api/admin/media?type=video');ok(none.json.total===0,'filtre type=video : 0 fichier',none.json.total);
 }
 {const r=await api(intern,'GET','/api/admin/media?pageSize=50');const it=r.json.items.find(m=>m.id===a.id);ok(r.status===200&&it.canEdit===false&&it.canDelete===false&&r.json.items.find(m=>m.id===c.id).canEdit===true,'stagiaire : liste complète, canEdit seulement sur ses fichiers', {a:it.canEdit,c:r.json.items.find(m=>m.id===c.id).canEdit});}

 console.log('\n== Usages « Utilisé dans » et suppression protégée ==');
 // slot usage on image A (about.main)
 {const s=await api(admin,'PUT','/api/admin/slots/about.main',{mediaId:a.id});ok(s.status===200,'image A associée à l’emplacement about.main',s.json);}
 // published news cover on A (admin)
 const pubNews=await api(admin,'POST','/api/admin/items/news',{published:true,date:'2026-12-10',mediaId:a.id,data:newsData('Article avec image A')});
 ok(pubNews.status===200,'article publié avec couverture image A',pubNews.json);
 // admin draft cover on B (private)
 const adminDraft=await api(admin,'POST','/api/admin/items/news',{date:'2026-12-11',mediaId:b.id,data:newsData('Brouillon admin avec image B')});
 // draft body referencing C (uploaded_by intern) in data via data-media-id and path
 const bodyC=`<p>Texte</p><figure data-media-id="${c.id}"><img src="${c.path}" alt=""></figure>`;
 const bodyDraft=await api(admin,'POST','/api/admin/items/news',{date:'2026-12-12',mediaId:null,data:newsData('Brouillon corps image C',{body:{fr:bodyC,en:''}})});
 // partner using A? use image D for partner
 const patchedD=await api(admin,'PATCH','/api/admin/media/'+d.id,{folderId:(await api(admin,'GET','/api/admin/media/folders')).json.find(f=>f.slug==='partenaires').id});
 const partnerPut=await api(admin,'PUT','/api/admin/partners',{partners:[{name:'Partenaire D',mediaId:d.id}]});
 ok(partnerPut.status===200,'partenaire associé à l’image D',partnerPut.json);
 const prod=await api(admin,'PUT','/api/admin/production-content',{['hero.gallery.test']:`<img src="${b.path}">`});
 ok(prod.status===200,'contenu Créatifs référençant l’image B',prod.json);
 {const det=await api(admin,'GET','/api/admin/media/'+a.id);const us=det.json.usages||[];ok(det.status===200&&us.some(u=>u.ref_type==='slot'&&u.ref_key==='about.main')&&us.some(u=>u.ref_type==='item'&&u.label==='Article avec image A'),'fiche image A : usages emplacement about.main + contenu publié',us);
  ok(det.json.usageCount===2,'compteur usageCount image A = 2',det.json.usageCount);}
 {const det=await api(admin,'GET','/api/admin/media/'+b.id);const us=det.json.usages||[];ok(us.some(u=>u.ref_type==='item'&&u.label==='Brouillon admin avec image B')&&us.some(u=>u.ref_type==='setting'&&u.ref_key==='production_content'),'fiche image B : couverture brouillon + réglage production_content',us);
  const di=await api(intern,'GET','/api/admin/media/'+b.id);ok(di.status===200&&!di.json.usages.some(u=>u.ref_type==='item'),'stagiaire : usage brouillon d’autrui masqué sur la fiche image B',di.json.usages);}
 {const det=await api(admin,'GET','/api/admin/media/'+c.id);const us=det.json.usages||[];ok(us.some(u=>u.ref_type==='item'&&u.ref_key===String(bodyDraft.json.id)),'fiche image C : usage dans le corps HTML (data-media-id) du brouillon',us);
  const di=await api(intern,'GET','/api/admin/media/'+c.id);ok(di.json.usages.length===0,'stagiaire : brouillon corps d’autrui masqué sur la fiche image C',di.json.usages);}
 {const det=await api(admin,'GET','/api/admin/media/'+d.id);const us=det.json.usages||[];ok(us.some(u=>u.ref_type==='setting'&&u.ref_key==='partners'&&/Partenaire D/.test(u.label||'')),'fiche image D : usage partenaire (réglage partners)',us);}
 // delete protections
 {const delA=await api(admin,'DELETE','/api/admin/media/'+a.id);ok(delA.status===409&&delA.json?.error==='in_use'&&Array.isArray(delA.json.usages)&&delA.json.usages.length>=2,'suppression image A utilisée bloquée (409 in_use + liste des usages)',delA.json);
  ok(existsSync(join(UPL,a.path.replace('/uploads/',''))),'fichier A toujours présent après refus');
  const delI=await api(intern,'DELETE','/api/admin/media/'+c.id);ok(delI.status===403,'stagiaire ne supprime aucun fichier => 403',delI.status);
  const delFree=await api(admin,'DELETE','/api/admin/media/'+d.id);ok(delFree.status===409&&delFree.json?.error==='in_use','image D utilisée par un partenaire : suppression bloquée',delFree.json?.error);
 }
 // free image: upload fresh E unused, admin deletes OK
 {const e=(await upload(admin,await makeJpeg(640,480),'vraiment-libre.jpg')).json;
  const pathE=join(UPL,e.path.replace('/uploads/','')),thumbE=e.thumb?join(UPL,e.thumb.replace('/uploads/','')):null;
  ok(existsSync(pathE),'fichier libre E présent avant suppression');
  const del=await api(admin,'DELETE','/api/admin/media/'+e.id);ok(del.status===200&&del.json?.ok,'image libre supprimée par l’admin',del.json);
  ok(!existsSync(pathE)&&(!thumbE||!existsSync(thumbE)),'fichier et miniature supprimés du disque');
  ok(q(DB,'SELECT 1 FROM media_assets WHERE id=?',e.id).length===0,'ligne supprimée de media_assets');
 }
 // archived video never deleted
 {const d1=new Database(DB);d1.prepare("INSERT INTO media_assets(kind,path,credit,is_placeholder,clean_version) VALUES('video','/uploads/legacy.mp4','Archive',0,0)").run();d1.close();
  const v=q(DB,"SELECT id FROM media_assets WHERE kind='video'")[0].id;const del=await api(admin,'DELETE','/api/admin/media/'+v);ok(del.status===409&&del.json?.error==='archived_media','ancienne vidéo : suppression refusée (archived_media)',del.json);}

 console.log('\n== Réutilisation : réglage d’un emplacement avec une image existante ==');
 {const f=(await upload(intern,await makeJpeg(1300,731),'candidat.jpg')).json;
  const det=await fetch(BASE+'/api/admin/media/'+f.id,{headers:{Cookie:intern,'X-Requested-With':'ict-admin'}}).then(r=>r.json());
  ok(det.id===f.id&&det.canEdit===true,'stagiaire propriétaire : fiche accessible avec canEdit',det.canEdit);
  const set=await api(admin,'PUT','/api/admin/slots/hidden.test',{mediaId:f.id});
  // hidden.test n'est pas un emplacement valide : 404 attendu ; on utilise un vrai emplacement
  const set2=await api(admin,'PUT','/api/admin/slots/about.main',{mediaId:f.id});ok(set2.status===200,'remplacement de about.main par un fichier existant sans nouvel envoi');
  const detA=await api(admin,'GET','/api/admin/media/'+a.id);ok(!(detA.json.usages||[]).some(u=>u.ref_type==='slot'&&u.ref_key==='about.main')&&(detA.json.usages||[]).some(u=>u.ref_type==='item'),'image A n’est plus liée à about.main (autres usages conservés)',detA.json.usages);
  const detF=await api(admin,'GET','/api/admin/media/'+f.id);ok((detF.json.usages||[]).some(u=>u.ref_type==='slot'&&u.ref_key==='about.main'),'nouvelle image f liée à about.main');
 }

 console.log('\n== Migration de copies + classement des fichiers existants ==');
 let migPort=3920;
 for(const [label,src] of [['locale','E:/site de la radio/data/ict.db'],['prod','C:/Users/NICK-TECH/AppData/Local/Temp/opencode/lot4smoke/prod-backup.db']]){
  if(!existsSync(src)){ok(false,label+' : source introuvable',src);continue}
  const copy=join(DIR,'mig-'+label+'.db');for(const f of [copy,copy+'-wal',copy+'-shm'])try{rmSync(f,{force:true})}catch{}
  const s=new Database(src,{readonly:true});await s.backup(copy);s.close();
  const before={media:q(copy,'SELECT id,kind,path,thumb_path,credit FROM media_assets ORDER BY id'),slots:q(copy,'SELECT * FROM media_slots ORDER BY slot_id'),items:q(copy,'SELECT id,type,media_id FROM items ORDER BY id')};
  // apply migrations by importing db.ts on the copy
  execFileSync(process.execPath,['node_modules/tsx/dist/cli.mjs','-e',"import('./server/db.ts').then(()=>process.exit(0))"],{cwd:PROJ,env:envFor({DB_PATH:copy,UPLOAD_DIR:join(DIR,'mig-uploads')}),stdio:'pipe'});
  const after={media:q(copy,'SELECT * FROM media_assets ORDER BY id'),slots:q(copy,'SELECT * FROM media_slots ORDER BY slot_id'),folders:q(copy,'SELECT * FROM media_folders'),tables:q(copy,"SELECT name FROM sqlite_master WHERE type='table'").map(x=>x.name),mig:q(copy,'SELECT version FROM schema_migrations').map(x=>x.version),cols:q(copy,'PRAGMA table_info(media_assets)').map(x=>x.name)};
  ok(after.media.length===before.media.length&&before.media.every((m,i)=>m.id===after.media[i].id&&m.path===after.media[i].path&&m.credit===after.media[i].credit),label+' : médias inchangés par la migration (chemins et crédits)',[before.media.length,after.media.length]);
  ok(JSON.stringify(after.slots)===JSON.stringify(before.slots),label+' : emplacements inchangés');
  ok(after.cols.includes('folder_id')&&after.cols.includes('sha256_original')&&after.cols.includes('original_name')&&['media_folders','media_tags','media_asset_tags','media_usages'].every(t=>after.tables.includes(t)),label+' : colonnes et tables médiathèque créées');
  ok(after.mig.includes('l2_media')&&after.folders.length>=24&&after.folders.every(f=>f.slug),label+' : migration l2_media enregistrée, dossiers initialisés',{mig:after.mig,folders:after.folders.length});
  ok(q(copy,'PRAGMA integrity_check')[0]?.integrity_check==='ok'&&q(copy,'PRAGMA foreign_key_check').length===0,label+' : intégrité et clés étrangères ok');
  // classification script on this migrated copy (dry-run then apply)
  const runScript=(args)=>execFileSync(process.execPath,['node_modules/tsx/dist/cli.mjs','server/classify-media.ts',...args],{cwd:PROJ,env:envFor({DB_PATH:copy,UPLOAD_DIR:join(DIR,'mig-uploads')}),encoding:'utf8'});
  const dry=runScript([]);
  ok(/DRY-RUN/.test(dry)&&/→/.test(dry),label+' : classement dry-run produit un rapport',dry.slice(0,160));
  const midFolders=q(copy,'SELECT id,folder_id FROM media_assets ORDER BY id');
  ok(midFolders.every((r,i)=>r.folder_id===after.media[i].folder_id),label+' : dry-run ne modifie rien');
  const applied=runScript(['--apply']);
  const post=q(copy,'SELECT id,path,folder_id FROM media_assets ORDER BY id');
  const slotsNow=q(copy,'SELECT asset_id FROM media_slots');
  const slotIds=new Set(slotsNow.map(s=>s.asset_id));
  const homeFolder=after.folders.find(f=>f.page_key==='home');
  for(const m of post){
   const slotAsset=slotIds.has(m.id);
   if(slotAsset&&m.folder_id!=null){const f=after.folders.find(x=>x.id===m.folder_id);ok(f&&f.id===homeFolder.id,label+' : fichier d’emplacement #'+m.id+' classé dans la page (Accueil)',f?.name);break}
  }
  ok(post.every((m,i)=>m.path===after.media[i].path),label+' : --apply ne change aucun chemin de fichier');
  ok(post.some(m=>m.folder_id!=null),label+' : --apply classe au moins un fichier existant',post.map(m=>m.folder_id));
  const again=runScript([]);ok(/classable\(s\)/.test(again),label+' : script idempotent (nouveau dry-run sans réécriture)');
 }
 console.log(`\nRÉSULTAT: ${pass} réussis, ${fail} échoués`);
 if(fail){console.log('Échecs:\n - '+failures.join('\n - '));process.exitCode=1}
}catch(e){console.error('ERREUR TEST',e);console.error('log tail:',log.slice(-2500));process.exitCode=2}
finally{try{ch.kill()}catch{}}
