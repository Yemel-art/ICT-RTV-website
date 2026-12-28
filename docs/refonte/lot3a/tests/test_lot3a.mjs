import {createRequire} from 'node:module';
import {spawn,execFileSync} from 'node:child_process';
import {mkdirSync,rmSync,readFileSync,writeFileSync,readdirSync,statSync,copyFileSync,existsSync} from 'node:fs';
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
const probe=f=>JSON.parse(execFileSync('ffprobe',['-v','error','-print_format','json','-show_format','-show_streams',f],{encoding:'utf8'}));
const streamHash=(f,sel)=>execFileSync('ffmpeg',['-v','error','-i',f,'-map',sel,'-c','copy','-f','streamhash','-hash','sha256','-'],{encoding:'utf8'}).trim();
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
function createAdmin(db,uploads,tmp,email='admin@test.local',pw='test-password-1234'){
 execFileSync(process.execPath,['node_modules/tsx/dist/cli.mjs','server/create-admin.ts',email,pw],{cwd:PROJ,env:{...process.env,DB_PATH:db,UPLOAD_DIR:uploads,UPLOAD_TMP_DIR:tmp},stdio:'pipe'});
}
async function login(port){const r=await fetch(base(port)+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'admin@test.local',password:'test-password-1234'})});if(!r.ok)throw new Error('login '+r.status);return r.headers.get('set-cookie').split(';')[0]}
async function upload(port,cookie,file,{credit='',extra}={}){
 const buf=readFileSync(file);const fd=new FormData();
 if(credit!=='')fd.append('credit',credit);
 if(extra)for(const [k,v] of Object.entries(extra))fd.append(k,v instanceof Blob?v:new Blob([String(v)]));
 fd.append('file',new Blob([buf]),file.split(/[\\/]/).pop());
 const r=await fetch(base(port)+'/api/admin/media',{method:'POST',headers:{Cookie:cookie,'X-Requested-With':'ict-admin'},body:fd});
 let j=null;try{j=await r.json()}catch{}
 return {status:r.status,json:j,buf};
}
const storedOf=resp=>join(UPL,resp.path.replace('/uploads/',''));
const thumbOf=resp=>join(UPL,resp.thumb.replace('/uploads/',''));
const pixel=(data,ch,w,x,y)=>{const i=(y*w+x)*ch;return [data[i],data[i+1],data[i+2],ch===4?data[i+3]:255]};

let s1,s2,s3;
try{
 // ================= main server =================
 createAdmin(DB,UPL,TMP);
 s1=startServer({port:PORT,db:DB,uploads:UPL,tmp:TMP});
 await waitUp(PORT);
 const cookie=await login(PORT);

 console.log('\n== Auth ==');
 {const r=await fetch(base(PORT)+'/api/admin/media',{method:'POST',body:new FormData()});ok(r.status===401,'POST media sans session => 401',r.status)}
 {const fd=new FormData();fd.append('file',new Blob([readFileSync(fx('alpha.png'))]),'a.png');const r=await fetch(base(PORT)+'/api/admin/media',{method:'POST',headers:{Cookie:cookie},body:fd});ok(r.status===403,'POST media sans X-Requested-With => 403',r.status)}

 console.log('\n== Image GPS + orientation EXIF 6 ==');
 {
  const src=fx('gps_orient6.jpg');const rawSrc=readFileSync(src);
  ok(rawSrc.includes(Buffer.from('GPSLatitude'))||rawSrc.includes(Buffer.from('TestCam')),'avant : EXIF/GPS présents dans le fichier source');
  ok(rawSrc.includes(Buffer.from('TestCam'))&&rawSrc.includes(Buffer.from('SpySoft'))&&rawSrc.includes(Buffer.from('Secret Photographer')),'avant : appareil, logiciel et auteur présents');
  const mb=await sharp(src).metadata();ok(mb.orientation===6&&mb.exif,'avant : orientation 6 et EXIF lus par sharp');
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
  ok(row&&row.clean_version===1&&!!row.cleaned_at&&row.sha256_stored===sha(bytes)&&row.bytes===bytes.length&&row.mime==='image/webp'&&row.width===675&&row.height===1200&&row.thumb_path===j.thumb&&row.credit==='Crédit Test / ICT.RTV'&&row.is_placeholder===0,'ligne media_assets complète (clean_version, cleaned_at, sha256, dimensions, crédit)',row);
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
  ok(j.thumb&&j.thumb!==j.path&&Math.max((await sharp(thumbOf(j)).metadata()).width,(await sharp(thumbOf(j)).metadata()).height)<=800,'miniature générée (800 px max)');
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

 console.log('\n== Refus : corrompu, non reconnu, trop gros, vide ==');
 {
  const n0=q(DB,'SELECT COUNT(*) n FROM media_assets')[0].n,u0=ups().length;
  const bad=await upload(PORT,cookie,fx('corrupt.jpg'));ok(bad.status===422&&bad.json?.error==='corrupt'&&/refus/i.test(bad.json?.message||''),'JPEG corrompu => 422 message clair',bad.json);
  const bad2=await upload(PORT,cookie,fx('corrupt.mp4'));ok(bad2.status===422&&bad2.json?.error==='corrupt'&&/refus/i.test(bad2.json?.message||''),'MP4 corrompu => 422 message clair',bad2.json);
  const bad3=await upload(PORT,cookie,fx('notes.txt'));ok(bad3.status===415&&bad3.json?.error==='type'&&/Format/i.test(bad3.json?.message||''),'format non reconnu => 415 message clair',bad3.json);
  const bad4=await upload(PORT,cookie,fx('big.bin'));ok(bad4.status===413&&bad4.json?.error==='size'&&/2 Mo/.test(bad4.json?.message||''),'fichier > limite => 413 message avec limite',bad4.json);
  {const fd=new FormData();fd.append('credit','x');const r=await fetch(base(PORT)+'/api/admin/media',{method:'POST',headers:{Cookie:cookie,'X-Requested-With':'ict-admin'},body:fd});const j=await r.json().catch(()=>({}));ok(r.status===400&&j.error==='nofile','aucun fichier => 400',j)}
  ok(q(DB,'SELECT COUNT(*) n FROM media_assets')[0].n===n0&&ups().length===u0,'aucun fichier ni ligne créés après les refus',{n:q(DB,'SELECT COUNT(*) n FROM media_assets')[0].n,u:ups().length});
  ok(tmps().length===0,'dossier temporaire vide après les refus',tmps());
 }

 console.log('\n== Vidéo compatible MP4 H.264/AAC (copie sans réencodage) ==');
 {
  const src=fx('compat.mp4');const pb=probe(src);
  const hasSecret=JSON.stringify(pb.format.tags||{})+'|'+JSON.stringify(pb.streams.map(s=>s.tags||{}));
  ok(/Secret Title/.test(hasSecret)&&/Secret Artist/.test(hasSecret)&&/location/.test(hasSecret)&&/2020-01-02/.test(hasSecret),'avant : titre, auteur, lieu, date de création présents',hasSecret.slice(0,200));
  const hv=streamHash(src,'0:v:0'),ha=streamHash(src,'0:a:0');
  const r=await upload(PORT,cookie,src,{credit:'Caméra ICT'});
  ok(r.status===200,'envoi accepté',r.json);
  const j=r.json;ok(j.kind==='video'&&/\.mp4$/.test(j.path)&&j.mime==='video/mp4','vidéo MP4 nettoyée',j);
  ok(j.width===1280&&j.height===720&&j.durationMs>=1500&&j.durationMs<=2600,'dimensions et durée conservées',[j.width,j.height,j.durationMs]);
  ok(j.thumb&&/\.webp$/.test(j.thumb)&&existsSync(thumbOf(j)),'miniature vidéo WebP générée',j.thumb);
  ok(j.credit==='Caméra ICT','crédit conservé',j.credit);
  const f=storedOf(j),pa=probe(f);
  const tags=JSON.stringify(pa.format.tags||{})+JSON.stringify(pa.streams.map(s=>s.tags||{}));
  ok(pa.format.format_name.includes('mp4'),'conteneur MP4',pa.format.format_name);
  const v=pa.streams.find(s=>s.codec_type==='video'),a=pa.streams.find(s=>s.codec_type==='audio');
  ok(v?.codec_name==='h264'&&a?.codec_name==='aac','flux H.264 + AAC',[v?.codec_name,a?.codec_name]);
  ok(!/Secret|location|2020-01-02|creation_time/.test(tags),'toutes les métadonnées vidéo supprimées',tags);
  const txt=readFileSync(f).toString('latin1');
  ok(!/Secret Title|Secret Artist|Secret Comment|2020-01-02|\+03\.8667/.test(txt),'aucune trace texte des métadonnées dans le fichier');
  ok(streamHash(f,'0:v:0')===hv&&streamHash(f,'0:a:0')===ha,'flux copiés sans réencodage (empreintes identiques)',{hv,ha,ov:streamHash(f,'0:v:0'),oa:streamHash(f,'0:a:0')});
  const tm=await sharp(thumbOf(j)).metadata();ok(tm.format==='webp'&&!tm.exif&&tm.width<=800&&tm.height<=800,'miniature vidéo WebP sans métadonnées',[tm.width,tm.height]);
  console.log('  info tags après:',tags);
 }

 console.log('\n== Vidéo non compatible WebM VP9/Opus 2560x1440 (réencodage + réduction) ==');
 {
  const src=fx('webm1440.webm');
  const r=await upload(PORT,cookie,src,{credit:'WebM'});
  ok(r.status===200,'envoi accepté',r.json);
  const j=r.json;ok(j.kind==='video'&&/\.mp4$/.test(j.path)&&j.mime==='video/mp4','convertie en MP4',j);
  ok(j.width===1920&&j.height===1080,'réduite à 1920x1080 (dimensions paires)',[j.width,j.height]);
  const pa=probe(storedOf(j));const v=pa.streams.find(s=>s.codec_type==='video'),a=pa.streams.find(s=>s.codec_type==='audio');
  ok(v?.codec_name==='h264'&&v?.pix_fmt==='yuv420p'&&a?.codec_name==='aac','H.264 yuv420p + AAC',[v?.codec_name,v?.pix_fmt,a?.codec_name]);
  const tags=JSON.stringify(pa.format.tags||{})+JSON.stringify(pa.streams.map(s=>s.tags||{}));
  ok(!/Secret|location|creation_time|Lavf|Lavc/i.test(tags),'métadonnées supprimées après réencodage',tags);
  ok(j.thumb&&existsSync(thumbOf(j)),'miniature générée pour la vidéo réencodée');
  ok(tmps().length===0,'temporaires nettoyés',tmps());
 }

 console.log('\n== Vidéo tournée (matrice d’affichage 90°) ==');
 {
  const src=fx('rotated.mp4');const pb=probe(src);const v0=pb.streams.find(s=>s.codec_type==='video');
  ok(Array.isArray(v0.side_data_list)&&v0.side_data_list.some(x=>x.rotation===90),'avant : rotation 90 dans la matrice d’affichage',v0.side_data_list);
  const r=await upload(PORT,cookie,src,{credit:'Rotated'});
  ok(r.status===200,'envoi accepté',r.json);
  const j=r.json;ok(j.width===720&&j.height===1280,'rotation appliquée : 720x1280',[j.width,j.height]);
  const pa=probe(storedOf(j));const v=pa.streams.find(s=>s.codec_type==='video');
  ok(!v.side_data_list?.some(x=>x.rotation)&&!v.tags?.rotate,'plus de rotation résiduelle dans le fichier nettoyé',{sd:v.side_data_list,tags:v.tags});
  const tags=JSON.stringify(pa.format.tags||{})+JSON.stringify(pa.streams.map(s=>s.tags||{}));
  ok(!/Secret|creation_time/.test(tags),'métadonnées supprimées',tags);
 }

 console.log('\n== Audio MP3 avec ID3 (copie sans réencodage) ==');
 {
  const src=fx('tagged.mp3');const raw=readFileSync(src);
  ok(raw.subarray(0,3).toString()==='ID3'&&raw.includes(Buffer.from('Secret Song'))&&raw.includes(Buffer.from('Secret Artist')),'avant : ID3, titre et artiste présents');
  const h=streamHash(src,'0:a:0');
  const r=await upload(PORT,cookie,src,{credit:'Voix off'});
  ok(r.status===200,'envoi accepté',r.json);
  const j=r.json;ok(j.kind==='audio'&&/\.mp3$/.test(j.path)&&j.mime==='audio/mpeg'&&j.thumb===null,'audio MP3 nettoyé, sans miniature',j);
  ok(j.width===null&&j.height===null&&j.durationMs>=1800&&j.durationMs<=2400,'durée audio conservée',[j.durationMs]);
  const f=storedOf(j),bytes=readFileSync(f),pa=probe(f);
  ok(bytes.subarray(0,3).toString()!=='ID3'&&!bytes.includes(Buffer.from('Secret Song'))&&!bytes.includes(Buffer.from('Secret Artist'))&&!bytes.includes(Buffer.from('GPS')),'ID3 et métadonnées supprimés du fichier');
  const tags=JSON.stringify(pa.format.tags||{})+JSON.stringify(pa.streams.map(s=>s.tags||{}));
  ok(!/Secret|GPS|encoder|LAME/i.test(tags),'ffprobe : aucun tag restant',tags);
  ok(streamHash(f,'0:a:0')===h,'audio copié sans réencodage (empreinte identique)',{h,o:streamHash(f,'0:a:0')});
  ok(j.credit==='Voix off','crédit conservé',j.credit);
 }

 console.log('\n== Audio WAV avec métadonnées (réencodage MP3) ==');
 {
  const src=fx('tagged.wav');ok(readFileSync(src).includes(Buffer.from('Secret Wav')),'avant : titre dans le WAV');
  const r=await upload(PORT,cookie,src,{credit:''});
  ok(r.status===200,'envoi accepté',r.json);
  const j=r.json;ok(j.kind==='audio'&&/\.mp3$/.test(j.path)&&j.mime==='audio/mpeg'&&j.durationMs>=1300&&j.durationMs<=1800,'WAV converti en MP3',j);
  const f=storedOf(j),bytes=readFileSync(f),pa=probe(f);
  const tags=JSON.stringify(pa.format.tags||{})+JSON.stringify(pa.streams.map(s=>s.tags||{}));
  ok(!bytes.includes(Buffer.from('Secret'))&&!/Secret|GPS|encoder|LAME/i.test(tags),'métadonnées WAV absentes après réencodage',tags);
  ok(pa.streams[0]?.codec_name==='mp3','codec MP3',pa.streams[0]?.codec_name);
 }

 console.log('\n== Audio M4A AAC (copie) ==');
 {
  const src=fx('tagged.m4a');
  const pb=probe(src);ok(/Secret/.test(JSON.stringify(pb.format.tags||{})),'avant : métadonnées M4A présentes');
  const h=streamHash(src,'0:a:0');
  const r=await upload(PORT,cookie,src,{credit:''});
  ok(r.status===200,'envoi accepté',r.json);
  const j=r.json;ok(j.kind==='audio'&&/\.m4a$/.test(j.path)&&j.mime==='audio/mp4','M4A AAC conservé',j);
  const f=storedOf(j),pa=probe(f);
  const tags=JSON.stringify(pa.format.tags||{})+JSON.stringify(pa.streams.map(s=>s.tags||{}));
  ok(!/Secret|GPS|encoder|creation_time|Lavf/i.test(tags),'métadonnées M4A supprimées',tags);
  ok(!readFileSync(f).includes(Buffer.from('Secret')),'aucune trace texte dans le M4A');
  ok(streamHash(f,'0:a:0')===h,'audio M4A copié sans réencodage',{h,o:streamHash(f,'0:a:0')});
 }

 console.log('\n== Ancien champ "thumb" client ignoré ==');
 {
  const r=await upload(PORT,cookie,fx('large.png'),{credit:'legacy',extra:{thumb:new Blob([Buffer.from('not-a-real-thumb')],{type:'image/webp'})}});
  ok(r.status===200&&r.json.thumb!==r.json.path&&existsSync(thumbOf(r.json)),'le serveur génère sa propre miniature et ignore le thumb client',r.json);
  const tm=await sharp(thumbOf(r.json)).metadata();ok(tm.format==='webp'&&tm.width===800,'miniature serveur valide (pas les octets client)',[tm.format,tm.width]);
 }

 console.log('\n== Intégrité base de test ==');
 {
  const ic=q(DB,'PRAGMA integrity_check'),fk=q(DB,'PRAGMA foreign_key_check');
  ok(ic[0]?.integrity_check==='ok','integrity_check ok',ic);
  ok(fk.length===0,'foreign_key_check vide',fk);
  ok(tmps().length===0,'temporaires vides',tmps());
  const rows=q(DB,'SELECT clean_version,cleaned_at,sha256_stored FROM media_assets');
  ok(rows.length>=9&&rows.every(r=>r.clean_version===1&&r.cleaned_at&&/^[0-9a-f]{64}$/.test(r.sha256_stored||'')),'toutes les lignes créées sont marquées nettoyées',rows.length);
 }

 // ================= ffmpeg missing server =================
 console.log('\n== ffmpeg/ffprobe absents (simulation) ==');
 {
  const R2=join(DIR,'run2');rmSync(R2,{recursive:true,force:true});mkdirSync(R2,{recursive:true});
  const DB2=join(R2,'ict.db'),U2=join(R2,'uploads'),T2=join(R2,'tmp');
  createAdmin(DB2,U2,T2);
  s2=startServer({port:PORT2,db:DB2,uploads:U2,tmp:T2,env:{FFMPEG_PATH:'C:/nonexistent/ffmpeg.exe',FFPROBE_PATH:'C:/nonexistent/ffprobe.exe'}});
  await waitUp(PORT2);const c2=await login(PORT2);
  const img=await upload(PORT2,c2,fx('alpha.png'));
  ok(img.status===200&&img.json.kind==='image','image acceptée sans ffmpeg',img.json);
  const v=await upload(PORT2,c2,fx('compat.mp4'));
  ok(v.status===503&&v.json?.error==='ffmpeg_unavailable'&&/ffmpeg/.test(v.json?.message||'')&&/refus/i.test(v.json?.message||''),'vidéo refusée 503 avec message clair',v.json);
  const a=await upload(PORT2,c2,fx('tagged.mp3'));
  ok(a.status===503&&a.json?.error==='ffmpeg_unavailable','audio refusé 503 avec message clair',a.json);
  ok(readdirSync(U2).every(n=>!/\.mp4$|\.mp3$/.test(n))&&q(DB2,'SELECT COUNT(*) n FROM media_assets')[0].n===1&&readdirSync(T2).length===0,'aucun fichier vidéo/audio conservé, temporaires vides',readdirSync(U2));
  stop(s2);
 }

 // ================= migration old database =================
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
 console.error('s2 log tail:',s2?.log?.slice(-1500));
 process.exitCode=2;
}finally{
 for(const s of servers)stop(s);
}
