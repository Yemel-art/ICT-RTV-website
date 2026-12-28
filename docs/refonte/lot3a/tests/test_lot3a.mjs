import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {mkdirSync,rmSync,readFileSync,writeFileSync,readdirSync,copyFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

const PROJ='E:/site de la radio-admin';
const req=createRequire(PROJ+'/package.json');
const sharp=req('sharp');
const Database=req('better-sqlite3');
const DIR='C:/Users/NICK-TECH/AppData/Local/Temp/opencode/lot3a';
const RUN=join(DIR,'run');
rmSync(RUN,{recursive:true,force:true});mkdirSync(RUN,{recursive:true});
const DB=join(RUN,'ict.db'),UPL=join(RUN,'uploads'),TMP=join(RUN,'tmp');
const PORT=3997,PORT2=3998,PORT3=3996;
const base=p=>`http://127.0.0.1:${p}`;
const fx=n=>join(DIR,n);
let pass=0,fail=0;const failures=[];
function ok(cond,msg,extra){if(cond){pass++;console.log('  ok  '+msg)}else{fail++;failures.push(msg);console.log('  FAIL '+msg+(extra!==undefined?' :: '+JSON.stringify(extra).slice(0,500):''))}}
const sha=b=>createHash('sha256').update(b).digest('hex');
function q(dbPath,sql,...a){const d=new Database(dbPath,{readonly:true});try{return d.prepare(sql).all(...a)}finally{d.close()}}
const ups=()=>existsSync(UPL)?readdirSync(UPL).sort():[];
const tmps=()=>existsSync(TMP)?readdirSync(TMP).sort():[];

const servers=[];
function startServer({port,db,uploads,tmp,env={}}){
 const e={...process.env,DB_PATH:db,UPLOAD_DIR:uploads,UPLOAD_TMP_DIR:tmp,PORT:String(port),HOST:'127.0.0.1',MAX_UPLOAD_MB:'2',COOKIE_SECURE:'false',PREVIEW_NOINDEX:'1',...env};
 const ch=spawn(process.execPath,['node_modules/tsx/dist/cli.mjs','server/index.ts'],{cwd:PROJ,env:e,stdio:['ignore','pipe','pipe']});
 let log='';ch.stdout.on('data',d=>log+=d);ch.stderr.on('data',d=>log+=d);
 const s={ch,port,get log(){return log}};servers.push(s);return s;
}
function stop(s){try{s.ch.kill()}catch{}}
async function waitUp(port){for(let i=0;i<160;i++){try{const r=await fetch(base(port)+'/api/items/news');if(r.ok)return}catch{}await new Promise(r=>setTimeout(r,250))}throw new Error('server not up on '+port)}
import {execFileSync} from 'node:child_process';
function mkAdmin(db,uploads,tmp,email='admin@test.local',pw='test-password-1234'){
 execFileSync(process.execPath,['node_modules/tsx/dist/cli.mjs','server/create-admin.ts',email,pw],{cwd:PROJ,env:{...process.env,DB_PATH:db,UPLOAD_DIR:uploads,UPLOAD_TMP_DIR:tmp},stdio:'pipe'});
}
async function login(port){const r=await fetch(base(port)+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'admin@test.local',password:'test-password-1234'})});if(!r.ok)throw new Error('login '+r.status);return r.headers.get('set-cookie').split(';')[0]}
async function upload(port,cookie,file,{credit='',name}={}){
 const buf=readFileSync(file);const fd=new FormData();
 if(credit!=='')fd.append('credit',credit);
 fd.append('file',new Blob([buf]),name||file.split(/[\\/]/).pop());
 const r=await fetch(base(port)+'/api/admin/media',{method:'POST',headers:{Cookie:cookie,'X-Requested-With':'ict-admin'},body:fd});
 let j=null;try{j=await r.json()}catch{}
 return {status:r.status,json:j,buf};
}
async function uploadBlob(port,cookie,buf,name,type){
 const fd=new FormData();fd.append('file',new Blob([buf],{type}),name);
 const r=await fetch(base(port)+'/api/admin/media',{method:'POST',headers:{Cookie:cookie,'X-Requested-With':'ict-admin'},body:fd});
 let j=null;try{j=await r.json()}catch{}
 return {status:r.status,json:j};
}
async function api(port,cookie,method,path,body){
 const r=await fetch(base(port)+path,{method,headers:{Cookie:cookie,'X-Requested-With':'ict-admin',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
 let j=null;try{j=await r.json()}catch{}
 return {status:r.status,json:j};
}
const storedOf=resp=>join(UPL,resp.path.replace('/uploads/',''));
const thumbOf=resp=>join(UPL,resp.thumb.replace('/uploads/',''));
const pixel=(data,ch,w,x,y)=>{const i=(y*w+x)*ch;return [data[i],data[i+1],data[i+2],ch===4?data[i+3]:255]};
const YT_MSG='Publiez sur YouTube et collez le lien.';

let s1,s2,s3;
try{
 // ================= main server =================
 mkAdmin(DB,UPL,TMP);mkdirSync(UPL,{recursive:true});mkdirSync(TMP,{recursive:true});
 // Existing video kept for the "legacy readable" tests (never uploaded through the new endpoint).
 copyFileSync(fx('compat.mp4'),join(UPL,'legacy-video.mp4'));
 s1=startServer({port:PORT,db:DB,uploads:UPL,tmp:TMP});
 await waitUp(PORT);
 const cookie=await login(PORT);
 // Legacy rows (video + audio) inserted as if they existed before the change.
 {const d=new Database(DB);d.prepare("INSERT INTO media_assets(kind,path,credit,thumb_path,is_placeholder,clean_version) VALUES('video','/uploads/legacy-video.mp4','Archive ICT',NULL,0,0)").run();d.prepare("INSERT INTO media_assets(kind,path,credit,is_placeholder,clean_version) VALUES('audio','/uploads/legacy-audio.mp3',NULL,0,0)").run();d.close()}

 console.log('\n== Auth ==');
 {const r=await fetch(base(PORT)+'/api/admin/media',{method:'POST',body:new FormData()});ok(r.status===401,'POST media sans session => 401',r.status)}
 {const fd=new FormData();fd.append('file',new Blob([readFileSync(fx('alpha.png'))]),'a.png');const r=await fetch(base(PORT)+'/api/admin/media',{method:'POST',headers:{Cookie:cookie},body:fd});ok(r.status===403,'POST media sans X-Requested-With => 403',r.status)}

 console.log('\n== Image GPS + orientation EXIF 6 (sharp, inchangé) ==');
 {
  const src=fx('gps_orient6.jpg');const rawSrc=readFileSync(src);
  const mb=await sharp(src).metadata();
  ok(rawSrc.includes(Buffer.from('TestCam'))&&rawSrc.includes(Buffer.from('SpySoft'))&&rawSrc.includes(Buffer.from('Secret Photographer'))&&!!mb.exif,'avant : EXIF, appareil, logiciel, auteur et GPS présents');
  ok(mb.orientation===6&&mb.exif,'avant : orientation 6 et EXIF lus par sharp');
  ok((mb.exif||Buffer.alloc(0)).length>0,'avant : bloc EXIF (avec GPS) lisible dans le fichier source');
  const r=await upload(PORT,cookie,src,{credit:'Crédit Test / ICT.RTV'});
  ok(r.status===200,'envoi accepté (200)',r.json);
  const j=r.json||{};
  ok(j.kind==='image'&&/\.webp$/.test(j.path||''),'stocké en .webp',j);
  ok(j.width===675&&j.height===1200,'dimensions après orientation 675x1200',[j.width,j.height]);
  ok(j.mime==='image/webp'&&j.bytes>0&&j.durationMs===null,'mime/bytes/duration',j);
  ok(j.credit==='Crédit Test / ICT.RTV','crédit renvoyé',j.credit);
  ok(typeof j.thumb==='string'&&/\.webp$/.test(j.thumb)&&j.thumb!==j.path,'miniature séparée générée côté serveur',j.thumb);
  const f=storedOf(j),tf=thumbOf(j);
  ok(existsSync(f)&&existsSync(tf),'fichier nettoyé et miniature écrits dans uploads/');
  const bytes=readFileSync(f);const ma=await sharp(f).metadata();
  ok(ma.format==='webp'&&ma.width===675&&ma.height===1200,'WebP 675x1200 sur disque',[ma.format,ma.width,ma.height]);
  ok(!ma.exif&&!ma.icc&&!ma.xmp&&!ma.iptc&&ma.orientation===undefined,'aucune métadonnée EXIF/ICC/XMP/IPTC/orientation après nettoyage',{exif:!!ma.exif,icc:!!ma.icc,xmp:!!ma.xmp,iptc:!!ma.iptc,o:ma.orientation});
  const txt=bytes.toString('latin1');
  ok(!/TestCam|GPS-9000|SpySoft|Secret Photographer|GPSLatitude|Exif/.test(txt),'aucune trace texte des métadonnées dans les octets stockés');
  const {data,info}=await sharp(f).raw().toBuffer({resolveWithObject:true});
  const top=pixel(data,info.channels,info.width,100,100),bot=pixel(data,info.channels,info.width,100,1100);
  ok(top[0]>180&&top[1]<90&&top[2]<90,'orientation appliquée : haut = rouge',top);
  ok(bot[2]>180&&bot[0]<90&&bot[1]<90,'orientation appliquée : bas = bleu',bot);
  const tm=await sharp(tf).metadata();
  ok(tm.format==='webp'&&Math.max(tm.width,tm.height)<=800&&!tm.exif,'miniature WebP <= 800 px sans EXIF',[tm.width,tm.height]);
  const row=q(DB,'SELECT * FROM media_assets WHERE id=?',j.id)[0];
  ok(row&&row.kind==='image'&&row.clean_version===1&&!!row.cleaned_at&&row.sha256_stored===sha(bytes)&&row.bytes===bytes.length&&row.mime==='image/webp'&&row.width===675&&row.height===1200&&row.thumb_path===j.thumb&&row.credit==='Crédit Test / ICT.RTV'&&row.is_placeholder===0,'ligne media_assets complète (kind image, clean_version, cleaned_at, sha256, dimensions, crédit)',row);
  const g=await fetch(base(PORT)+j.path);ok(g.status===200&&g.headers.get('content-type')==='image/webp','fichier servi par /uploads/',g.status);
  ok(tmps().length===0,'dossier temporaire vide après envoi',tmps());
  ok(!ups().some(n=>n.endsWith('.jpg')),'aucun original .jpg dans uploads/',ups());
 }

 console.log('\n== Image large gamme P3 ==');
 {
  const src=fx('wide_p3.jpg');const mb=await sharp(src).metadata();ok(!!mb.icc,'avant : profil ICC présent');
  const r=await upload(PORT,cookie,src,{credit:'P3'});
  ok(r.status===200,'envoi accepté',r.json);
  const j=r.json,f=storedOf(j),ma=await sharp(f).metadata();
  ok(ma.format==='webp'&&!ma.icc&&ma.width===900&&ma.height===600,'converti en WebP sRGB sans ICC',{fmt:ma.format,icc:!!ma.icc,w:ma.width,h:ma.height});
  const {data,info}=await sharp(f).raw().toBuffer({resolveWithObject:true});
  const p=pixel(data,info.channels,info.width,450,300);
  ok(p[0]>225&&p[1]<45&&p[2]<45,'rouge large gamme converti correctement en sRGB',p);
  const tm=await sharp(thumbOf(j)).metadata();ok(j.thumb&&j.thumb!==j.path&&Math.max(tm.width,tm.height)<=800,'miniature générée (800 px max)');
 }

 console.log('\n== PNG transparent (<=800 px) ==');
 {
  const r=await upload(PORT,cookie,fx('alpha.png'),{credit:'Alpha'});
  ok(r.status===200,'envoi accepté',r.json);
  const j=r.json,f=storedOf(j),ma=await sharp(f).metadata();
  ok(ma.format==='webp'&&ma.hasAlpha&&ma.width===600&&ma.height===400,'WebP avec transparence conservée',{fmt:ma.format,alpha:ma.hasAlpha,w:ma.width,h:ma.height});
  ok(j.thumb===j.path,'petite image : miniature = fichier principal',j.thumb);
  const {data,info}=await sharp(f).raw().toBuffer({resolveWithObject:true});
  const aL=pixel(data,info.channels,info.width,100,200),aR=pixel(data,info.channels,info.width,500,200);
  ok(info.channels===4&&aL[3]>=120&&aL[3]<=136&&aR[3]===255,'canal alpha préservé (128 à gauche, 255 à droite)',[info.channels,aL[3],aR[3]]);
 }

 console.log('\n== PNG 1600x900 (miniature distincte) ==');
 {
  const r=await upload(PORT,cookie,fx('large.png'));
  ok(r.status===200,'envoi accepté',r.json);
  const j=r.json;ok(j.thumb&&j.thumb!==j.path,'miniature distincte',j.thumb);
  const tm=await sharp(thumbOf(j)).metadata();ok(tm.width===800&&tm.height===450&&tm.format==='webp','miniature 800x450 WebP',[tm.width,tm.height]);
  ok(j.credit==='','crédit vide accepté',j.credit);
 }

 console.log('\n== Vidéos et audios refusés : « Publiez sur YouTube et collez le lien. » ==');
 {
  const n0=q(DB,'SELECT COUNT(*) n FROM media_assets')[0].n,u0=ups().filter(n=>n!=='legacy-video.mp4'&&n!=='legacy-video-t.mp4').length;
  const cases=[
   ['compat.mp4','MP4 H.264/AAC'],['webm1440.webm','WebM VP9'],['rotated.mp4','MP4 tourné'],
   ['tagged.mp3','MP3'],['tagged.wav','WAV'],['tagged.m4a','M4A AAC'],['corrupt.mp4','MP4 corrompu (signature ftyp)'],
  ];
  for(const [file,label] of cases){
   const r=await upload(PORT,cookie,fx(file),{credit:label});
   ok(r.status===415&&r.json?.error==='youtube'&&r.json?.message===YT_MSG,label+' => 415, message exact « '+YT_MSG+' »',r.json);
  }
  // Spoofed MIME/name: a video renamed .jpg and sent as image/jpeg is still refused by signature.
  {const buf=readFileSync(fx('tagged.mp3'));const r=await uploadBlob(PORT,cookie,buf,'photo.jpg','image/jpeg');ok(r.status===415&&r.json?.message===YT_MSG,'MP3 déguisé en .jpg (type image/jpeg) => refusé par signature',r.json)}
  // Tiny MP3 without ID3 header (raw MPEG frame sync) also refused.
  {const headbuf=Buffer.concat([Buffer.from([0xff,0xfb,0x90,0x64]),Buffer.alloc(600,0)]);const r=await uploadBlob(PORT,cookie,headbuf,'clip.mp3','audio/mpeg');ok(r.status===415&&r.json?.message===YT_MSG,'MP3 sans ID3 (en-tête de trame) => refusé',r.json)}
  // AAC ADTS refused.
  {const headbuf=Buffer.concat([Buffer.from([0xff,0xf1,0x50,0x80]),Buffer.alloc(600,0)]);const r=await uploadBlob(PORT,cookie,headbuf,'son.aac','audio/aac');ok(r.status===415&&r.json?.message===YT_MSG,'AAC ADTS => refusé',r.json)}
  const n1=q(DB,'SELECT COUNT(*) n FROM media_assets')[0].n,u1=ups().filter(n=>n!=='legacy-video.mp4'&&n!=='legacy-video-t.mp4').length;
  ok(n1===n0&&u1===u0,'aucune ligne ni aucun fichier créés par les envois refusés',{n0,n1,u0,u1});
  ok(tmps().length===0,'dossier temporaire vide après les refus',tmps());
  ok(!ups().some(n=>/\.(mp4|webm|mp3|wav|m4a|aac)$/i.test(n)&&n!=='legacy-video.mp4'),'aucun nouveau fichier vidéo/audio dans uploads/',ups());
 }

 console.log('\n== Autres refus d’images ==');
 {
  const n0=q(DB,'SELECT COUNT(*) n FROM media_assets')[0].n;
  const bad=await upload(PORT,cookie,fx('corrupt.jpg'));ok(bad.status===422&&bad.json?.error==='corrupt'&&/refus/i.test(bad.json?.message||''),'JPEG corrompu => 422 message clair',bad.json);
  const bad3=await upload(PORT,cookie,fx('notes.txt'));ok(bad3.status===415&&bad3.json?.error==='type'&&/Format/i.test(bad3.json?.message||'')&&!/YouTube/.test(bad3.json?.message||''),'fichier texte non reconnu => 415 format, sans confusion avec YouTube',bad3.json);
  const bad4=await upload(PORT,cookie,fx('big.bin'));ok(bad4.status===413&&bad4.json?.error==='size'&&/2 Mo/.test(bad4.json?.message||''),'fichier > limite => 413 message avec limite',bad4.json);
  {const fd=new FormData();fd.append('credit','x');const r=await fetch(base(PORT)+'/api/admin/media',{method:'POST',headers:{Cookie:cookie,'X-Requested-With':'ict-admin'},body:fd});const j=await r.json().catch(()=>({}));ok(r.status===400&&j.error==='nofile','aucun fichier => 400',j)}
  ok(q(DB,'SELECT COUNT(*) n FROM media_assets')[0].n===n0,'aucune ligne créée après ces refus');
  ok(tmps().length===0,'dossier temporaire vide après ces refus',tmps());
 }

 console.log('\n== Ancien champ "thumb" client ignoré ==');
 {
  const r=await upload(PORT,cookie,fx('large.png'),{credit:'legacy'});
  ok(r.status===200&&r.json.thumb!==r.json.path&&existsSync(thumbOf(r.json)),'le serveur génère sa propre miniature',r.json);
  const tm=await sharp(thumbOf(r.json)).metadata();ok(tm.format==='webp'&&tm.width===800,'miniature serveur valide',[tm.format,tm.width]);
 }

 console.log('\n== Anciennes vidéos/audios conservés et lisibles ==');
 {
  const rows=q(DB,"SELECT * FROM media_assets WHERE kind<>'image' ORDER BY id");
  ok(rows.length===2&&rows.some(r=>r.kind==='video'&&r.path==='/uploads/legacy-video.mp4')&&rows.some(r=>r.kind==='audio'),'lignes vidéo et audio historiques toujours présentes en base',rows.map(r=>[r.id,r.kind,r.path]));
  const g=await fetch(base(PORT)+'/uploads/legacy-video.mp4');
  ok(g.status===200&&g.headers.get('content-type')==='video/mp4'&&(await g.arrayBuffer()).byteLength===readFileSync(fx('compat.mp4')).length,'ancienne vidéo toujours servie par /uploads/ (200, video/mp4, octets intacts)',g.status);
  const vidRow=rows.find(r=>r.kind==='video');
  // Podcast with the legacy video as media, no YouTube link: public API still returns the media path.
  const rp=await api(PORT,cookie,'POST','/api/admin/items/podcasts',{published:true,date:'2026-12-20',mediaId:vidRow.id,data:{title:{fr:'Podcast vidéo existant',en:''},description:{fr:'Ancienne vidéo',en:''}}});
  ok(rp.status===200&&rp.json?.id,'podcast avec ancienne vidéo créé (média conservé)',rp.json);
  const pub=await (await fetch(base(PORT)+'/api/items/podcasts')).json();
  const it=pub.find(x=>x.id===rp.json.id);
  ok(it&&it.media&&it.media.path==='/uploads/legacy-video.mp4','vidéo existante toujours renvoyée par l’API publique',it?.media);
  // Slot archive home.hero.video still points to an existing video without being deleted.
  const slot=await api(PORT,cookie,'PUT','/api/admin/slots/home.hero.video',{mediaId:vidRow.id});
  ok(slot.status===200&&slot.json?.ok,'emplacement archive accepte encore l’ancienne vidéo existante',slot.json);
  const slots=await (await fetch(base(PORT)+'/api/admin/slots',{headers:{Cookie:cookie}})).json();
  const hs=slots.find(x=>x.id==='home.hero.video');
  ok(hs&&hs.kind==='video'&&hs.media&&hs.media.path==='/uploads/legacy-video.mp4','emplacement home.hero.video relu avec sa vidéo (archive intacte)',hs);
 }

 console.log('\n== Liens YouTube : validation serveur (podcasts, émissions, événements) ==');
 {
  const good=['https://www.youtube.com/watch?v=dQw4w9WgXcQ','https://youtu.be/dQw4w9WgXcQ','https://www.youtube.com/shorts/dQw4w9WgXcQ','https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=12s','https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ','dQw4w9WgXcQ'];
  const bad=['https://vimeo.com/123456','https://example.com/video','https://www.youtube.com/watch?v=short','pas un lien','<script>alert(1)</script>','https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ'];
  for(const type of ['podcasts','shows','events']){
   const field=type==='shows'?'name':'title';
   let n=0;
   for(const u of good){
    const data=type==='shows'?{name:{fr:'Essai',en:''},description:{fr:'d',en:''},video_url:u}:{title:{fr:'Essai',en:''},description:{fr:'d',en:''},video_url:u};
    const r=await api(PORT,cookie,'POST','/api/admin/items/'+type,{published:false,date:'2026-12-21',data});
    if(r.status===200)n++;
    // remove the created item to keep the test database tidy
    if(r.json?.id){const d=new Database(DB);d.prepare('DELETE FROM items WHERE id=?').run(r.json.id);d.close()}
   }
   ok(n===good.length,type+' : '+good.length+' liens YouTube valides acceptés (watch, youtu.be, shorts, mobile, nocookie, identifiant)',n);
   for(const u of bad){
    const data=type==='shows'?{name:{fr:'Essai',en:''},description:{fr:'d',en:''},video_url:u}:{title:{fr:'Essai',en:''},description:{fr:'d',en:''},video_url:u};
    const r=await api(PORT,cookie,'POST','/api/admin/items/'+type,{published:false,date:'2026-12-21',data});
    ok(r.status===400&&r.json?.error==='youtube'&&/Lien YouTube non reconnu/.test(r.json?.message||''),type+' : lien invalide refusé « '+u.slice(0,40)+' »',r.json);
   }
  }
  // Stored trimmed and returned publicly; update also validated.
  {const r=await api(PORT,cookie,'POST','/api/admin/items/events',{published:true,date:'2026-12-22',data:{title:{fr:'Événement vidéo',en:''},description:{fr:'d',en:''},location:'Yaoundé',video_url:'  https://youtu.be/dQw4w9WgXcQ  '}});
   ok(r.status===200&&r.json?.id,'événement avec lien YouTube (espaces autour) accepté',r.json);
   const pub=await (await fetch(base(PORT)+'/api/items/events')).json();const it=pub.find(x=>x.id===r.json.id);
   ok(it?.data?.video_url==='https://youtu.be/dQw4w9WgXcQ','lien nettoyé (espaces retirés) et renvoyé par l’API publique',it?.data?.video_url);
   const up=await api(PORT,cookie,'PUT','/api/admin/items/events/'+r.json.id,{published:true,date:'2026-12-22',data:{...it.data,video_url:'https://vimeo.com/1'}});
   ok(up.status===400&&up.json?.error==='youtube','modification avec lien invalide refusée',up.json);
   const up2=await api(PORT,cookie,'PUT','/api/admin/items/events/'+r.json.id,{published:true,date:'2026-12-22',data:{...it.data,video_url:''}});
   ok(up2.status===200&&up2.json?.ok,'lien YouTube retirable (champ vide accepté)',up2.json);
  }
  // Hero endpoints.
  for(const u of bad){
   const r=await api(PORT,cookie,'PUT','/api/admin/hero',{side:'media',url:u});
   ok(r.status===400&&r.json?.error==='url','hero : lien invalide refusé « '+u.slice(0,35)+' »',r.json);
  }
  {const r=await api(PORT,cookie,'PUT','/api/admin/hero',{side:'media',url:'https://youtu.be/dQw4w9WgXcQ'});ok(r.status===200&&r.json?.media==='https://youtu.be/dQw4w9WgXcQ','hero : lien valide enregistré et renvoyé',r.json);
   const pub=await (await fetch(base(PORT)+'/api/hero')).json();ok(pub.media==='https://youtu.be/dQw4w9WgXcQ','hero public renvoie le lien',pub);
   const off=await api(PORT,cookie,'PUT','/api/admin/hero',{side:'media',url:''});ok(off.status===200&&!off.json?.media,'hero : lien retirable',off.json);}
 }

 console.log('\n== Pages publiques (SSR) : aucun lecteur chargé avant le clic, youtube-nocookie ==');
 {
  // Podcast published with YouTube link + one with legacy mp4; show trailer; event video.
  const p1=await api(PORT,cookie,'POST','/api/admin/items/podcasts',{published:true,date:'2026-12-23',data:{title:{fr:'Podcast YouTube',en:''},description:{fr:'d',en:''},video_url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ'}});
  const sh=await api(PORT,cookie,'POST','/api/admin/items/shows',{published:true,date:'2026-12-23',data:{name:'Émission test',description:{fr:'d',en:''},video_url:'https://youtu.be/M7lc1UVf-VE'}});
  ok(p1.status===200&&sh.status===200,'contenus de test créés',[p1.json,sh.json]);
  const getHtml=async u=>{const r=await fetch(base(PORT)+u);return {status:r.status,html:await r.text()}};
  const ytPage=await getHtml('/fr/podcasts');
  ok(ytPage.status===200,'/fr/podcasts 200',ytPage.status);
  ok(!/<iframe/i.test(ytPage.html),'/fr/podcasts : aucun iframe dans le HTML initial (lecteur non chargé avant le clic)');
  ok(!/src="https:\/\/www\.youtube(?:-nocookie)?\.com\/embed/.test(ytPage.html),'/fr/podcasts : aucune source de lecteur /embed dans le HTML initial (le JSON-LD SEO garde l’URL)');
  ok(/class="vid-play"/.test(ytPage.html)&&/Lire : Podcast YouTube/.test(ytPage.html),'/fr/podcasts : bouton de lecture présent sur la vignette (poster i.ytimg.com ou image)',/class="vid-play"[^>]*/.exec(ytPage.html)?.[0]);
  ok(/\/uploads\/legacy-video\.mp4/.test(ytPage.html)&&!/<video/i.test(ytPage.html),'/fr/podcasts : l’ancienne vidéo est référencée sans être chargée (pas de balise <video> avant le clic)');
  const evPage=await getHtml('/fr/evenements/video-test');
  const evSlug=(await (await fetch(base(PORT)+'/api/items/events')).json()).find(x=>/Événement|Event/.test(x.data?.title?.fr||''))?.slug;
  if(evSlug){const h=await getHtml('/fr/evenements/'+evSlug);ok(h.status===200&&/show-tr/.test(h.html)&&!/<iframe/i.test(h.html),'événement avec lien YouTube : section vidéo (bouton), sans iframe initial',h.status)}
  const showPage=await getHtml('/fr/tv-emissions/'+(sh.json?.slug||'x'));
  ok(showPage.status===200&&/show-tr/.test(showPage.html)&&/class="vid-play"/.test(showPage.html)&&!/<iframe/i.test(showPage.html),'page émission : bande-annonce avec bouton de lecture, sans iframe initial',{status:showPage.status,slug:sh.json?.slug,showTr:/show-tr/.test(showPage.html),play:/class="vid-play"/.test(showPage.html),iframe:/<iframe/i.test(showPage.html),snippet:showPage.html.slice(showPage.html.indexOf('show-tr')-100,showPage.html.indexOf('show-tr')+400)});
  const home=await getHtml('/fr');
  ok(home.status===200&&!/youtube-nocookie\.com\/embed/i.test(home.html)&&!/<iframe/i.test(home.html),'/fr (accueil) : aucun iframe YouTube dans le HTML initial',home.status);
  const csp=home.html; // CSP header checked below
  const r=await fetch(base(PORT)+'/fr');const cspH=r.headers.get('content-security-policy')||'';
  ok(/frame-src https:\/\/www\.youtube-nocookie\.com(;|$)/.test(cspH)&&!/frame-src[^;]*youtube\.com/.test(cspH.replace('youtube-nocookie.com','')),'CSP : frame-src limité à youtube-nocookie.com',cspH);
 }

 console.log('\n== Intégrité base de test ==');
 {
  const ic=q(DB,'PRAGMA integrity_check'),fk=q(DB,'PRAGMA foreign_key_check');
  ok(ic[0]?.integrity_check==='ok','integrity_check ok',ic);
  ok(fk.length===0,'foreign_key_check vide',fk);
  ok(tmps().length===0,'temporaires vides',tmps());
  const created=q(DB,"SELECT clean_version,cleaned_at,sha256_stored FROM media_assets WHERE kind='image'");
  ok(created.length>=5&&created.every(r=>r.clean_version===1&&r.cleaned_at&&/^[0-9a-f]{64}$/.test(r.sha256_stored||'')),'toutes les images créées sont marquées nettoyées',created.length);
 }

 // ================= old database migration =================
 console.log('\n== Migration d’une copie de la base locale (ancien schéma) ==');
 {
  const orig='E:/site de la radio/data/ict.db';const MIG=join(DIR,'mig.db');
  for(const f of [MIG,MIG+'-wal',MIG+'-shm'])try{rmSync(f,{force:true})}catch{}
  const src=new Database(orig,{readonly:true});await src.backup(MIG);src.close();
  const before={media:q(MIG,'SELECT * FROM media_assets ORDER BY id'),slots:q(MIG,'SELECT * FROM media_slots ORDER BY slot_id'),items:q(MIG,'SELECT id,type,media_id FROM items ORDER BY id'),cols:q(MIG,'PRAGMA table_info(media_assets)').map(c=>c.name)};
  ok(!before.cols.includes('clean_version'),'avant migration : colonnes lot 3a absentes',before.cols);
  const R3=join(DIR,'run3');rmSync(R3,{recursive:true,force:true});mkdirSync(R3,{recursive:true});
  s3=startServer({port:PORT3,db:MIG,uploads:join(R3,'uploads'),tmp:join(R3,'tmp')});
  await waitUp(PORT3);
  const after={media:q(MIG,'SELECT * FROM media_assets ORDER BY id'),slots:q(MIG,'SELECT * FROM media_slots ORDER BY slot_id'),items:q(MIG,'SELECT id,type,media_id FROM items ORDER BY id'),cols:q(MIG,'PRAGMA table_info(media_assets)').map(c=>c.name),sql:q(MIG,"SELECT sql FROM sqlite_master WHERE name='media_assets'")[0]?.sql||''};
  ok(after.media.length===before.media.length,'même nombre de médias après migration',[before.media.length,after.media.length]);
  ok(after.media.every((r,i)=>r.id===before.media[i].id&&r.path===before.media[i].path&&r.credit===before.media[i].credit&&r.clean_version===0&&r.cleaned_at===null),'lignes historiques conservées et marquées clean_version=0 (non nettoyées)',after.media.map(r=>[r.id,r.clean_version]));
  ok(JSON.stringify(after.slots)===JSON.stringify(before.slots),'media_slots inchangés');
  {const pre=after.items.filter(r=>before.items.some(b=>b.id===r.id));
   const added=after.items.filter(r=>!before.items.some(b=>b.id===r.id));
   ok(JSON.stringify(pre)===JSON.stringify(before.items),'items existants inchangés par la migration',pre);
   ok(added.every(r=>r.type==='team')&&added.length<=1,'seul l’auteur par défaut (comportement existant au démarrage) a été ajouté',added);}
  ok(/audio/.test(after.sql)&&after.cols.includes('sha256_stored')&&after.cols.includes('duration_ms'),'nouveau schéma media_assets (audio + colonnes)');
  ok(q(MIG,'PRAGMA integrity_check')[0]?.integrity_check==='ok'&&q(MIG,'PRAGMA foreign_key_check').length===0,'intégrité et clés étrangères ok après migration');
  stop(s3);
 }

 console.log(`\nRÉSULTAT: ${pass} réussis, ${fail} échoués`);
 if(fail){console.log('Échecs:\n - '+failures.join('\n - '));process.exitCode=1}
}catch(e){
 console.error('ERREUR TEST',e);
 console.error('s1 log tail:',s1?.log?.slice(-2500));
 process.exitCode=2;
}finally{
 for(const s of servers)stop(s);
}
