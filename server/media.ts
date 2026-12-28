/* ICT.RTV — pipeline unique de nettoyage des médias envoyés dans l'administration (lot 3a).
   Tout nouvel envoi passe par processUpload() :
   - images : sharp (orientation EXIF appliquée avant suppression, conversion sRGB, WebP sans aucune métadonnée,
     transparence conservée, miniature générée côté serveur) ;
   - vidéos : ffmpeg/ffprobe (copie sans réencodage si déjà compatible MP4/MOV H.264 + AAC sans rotation, sinon
     réencodage H.264/AAC en MP4 faststart ; métadonnées et chapitres supprimés ; miniature extraite du fichier nettoyé) ;
   - audios : ffmpeg/ffprobe (copie sans réencodage si MP3 ou AAC/M4A compatible, sinon réencodage MP3 192 kbit/s ;
     métadonnées supprimées).
   Les originaux arrivent dans un dossier temporaire privé (TMP, hors de uploads/) et n'en sortent jamais : seuls les
   fichiers nettoyés sont déplacés dans uploads/. En cas d'échec, l'envoi est refusé (UploadError) et aucun fichier n'est
   conservé. Le crédit saisi par l'admin est enregistré uniquement en base (media_assets.credit), jamais dans le fichier. */
import {spawn,spawnSync,type ChildProcess} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import {closeSync,createReadStream,createWriteStream,existsSync,mkdirSync,openSync,readFileSync,readSync,renameSync,rmSync,statSync,unlinkSync,writeFileSync} from 'node:fs';
import {copyFileSync} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {join,resolve as rp} from 'node:path';
import sharp,{type Metadata,type OutputInfo} from 'sharp';
import {db} from './db';

export const CLEAN_VERSION=1;
export const UP=rp(process.env.UPLOAD_DIR||'uploads');
/* Private staging directory: never served, emptied of each upload in a finally block. */
export const TMP=rp(process.env.UPLOAD_TMP_DIR||join(UP,'..','.upload-tmp'));
mkdirSync(UP,{recursive:true});mkdirSync(TMP,{recursive:true});

export const MAX_UPLOAD_MB=Math.min(500,Math.max(1,Number(process.env.MAX_UPLOAD_MB)||100));
const FF=process.env.FFMPEG_PATH||'ffmpeg',FP=process.env.FFPROBE_PATH||'ffprobe';
const FF_TIMEOUT=Math.max(10_000,Number(process.env.FFMPEG_TIMEOUT_MS)||600_000);
const MAX_DURATION_S=Math.max(1,Number(process.env.MAX_MEDIA_DURATION_S)||3600);
const MAX_IMAGE_PIXELS=Math.max(1_000_000,Number(process.env.MAX_IMAGE_PIXELS)||50_000_000);
const MAX_IMAGE_EDGE=12_000;
const MAX_VIDEO_IN_EDGE=7680;
const VIDEO_MAX_EDGE=1920;
const WEBP_QUALITY=82,WEBP_ALPHA_QUALITY=90,THUMB_MAX=800,THUMB_QUALITY=78;

export type MediaKind='image'|'video'|'audio';
export class UploadError extends Error{
 constructor(public status:number,public code:string,message:string){super(message);this.name='UploadError'}
}
export const sizeMessage=()=>`Fichier trop volumineux (limite : ${MAX_UPLOAD_MB} Mo).`;
const NOFILE='Aucun fichier reçu.';
const UNSUPPORTED='Format non reconnu ou non accepté. Formats acceptés : images JPEG, PNG, WebP ; vidéos MP4, MOV, WebM, MKV, AVI ; audios MP3, M4A/AAC, WAV, OGG, FLAC.';
const CORRUPT='Fichier illisible ou corrompu : l’envoi a été refusé.';
const FF_MISSING='Le traitement des vidéos et des audios est indisponible sur le serveur (ffmpeg/ffprobe manquant). L’envoi a été refusé.';

export type UploadResult={id:number;kind:MediaKind;path:string;thumb:string|null;credit:string;width:number|null;height:number|null;durationMs:number|null;bytes:number;mime:string};

type Sig={type:'image';format:'jpeg'|'png'|'webp'}|{type:'av';hint:'isobmff'|'matroska'|'avi'|'mp3'|'wav'|'ogg'|'flac'|'aac'};
type Cleaned={kind:MediaKind;mime:string;tmpMain:string;tmpThumb:string|null;thumbReuseMain:boolean;width:number|null;height:number|null;durationMs:number|null};
type Probe={format?:{format_name?:string;duration?:string;size?:string;tags?:Record<string,string>};streams?:any[]};

/* ---- Temp input: the multipart stream is written straight to TMP, never to uploads/. ---- */
export async function receiveUploadPart(part:any):Promise<string>{
 const p=join(TMP,randomBytes(12).toString('hex')+'.in');
 try{
  await pipeline(part.file,createWriteStream(p));
  if(part.file?.truncated)throw new UploadError(413,'size',sizeMessage());
  return p;
 }catch(e){
  try{unlinkSync(p)}catch{}
  if(e instanceof UploadError)throw e;
  const anyE=e as any;
  if(anyE?.code==='FST_REQ_FILE_TOO_LARGE'||anyE?.statusCode===413)throw new UploadError(413,'size',sizeMessage());
  throw e;
 }
}

/* ---- Signature detection (never trust the client MIME type or file name). ---- */
function head(p:string,n=4096):Buffer{
 const fd=openSync(p,'r');
 try{const b=Buffer.alloc(n);const r=readSync(fd,b,0,n,0);return b.subarray(0,r)}finally{closeSync(fd)}
}
function sniff(b:Buffer):Sig|null{
 if(b.length<12)return null;
 if(b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return {type:'image',format:'jpeg'};
 if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return {type:'image',format:'png'};
 if(b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,12)==='WEBP')return {type:'image',format:'webp'};
 if(b.toString('latin1',4,8)==='ftyp')return {type:'av',hint:'isobmff'};
 if(b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3)return {type:'av',hint:'matroska'};
 if(b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,12)==='AVI ')return {type:'av',hint:'avi'};
 if(b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,12)==='WAVE')return {type:'av',hint:'wav'};
 if(b.toString('latin1',0,4)==='OggS')return {type:'av',hint:'ogg'};
 if(b.toString('latin1',0,4)==='fLaC')return {type:'av',hint:'flac'};
 if(b.toString('latin1',0,3)==='ID3')return {type:'av',hint:'mp3'};
 if(b[0]===0xff&&(b[1]&0xf6)===0xf0)return {type:'av',hint:'aac'};
 if(b[0]===0xff&&(b[1]&0xe0)===0xe0&&((b[1]>>1)&3)!==0)return {type:'av',hint:'mp3'};
 return null;
}

/* ---- Images (sharp) ---- */
async function cleanImage(src:string):Promise<Cleaned>{
 let meta:Metadata;
 try{meta=await sharp(src,{failOn:'error',limitInputPixels:MAX_IMAGE_PIXELS,sequentialRead:true}).metadata()}
 catch{throw new UploadError(422,'corrupt',CORRUPT)}
 if(!meta.format||!['jpeg','png','webp'].includes(meta.format))throw new UploadError(415,'type',UNSUPPORTED);
 if(!meta.width||!meta.height)throw new UploadError(422,'corrupt',CORRUPT);
 if(meta.width>MAX_IMAGE_EDGE||meta.height>MAX_IMAGE_EDGE)throw new UploadError(422,'too_large','Image trop grande (maximum 12 000 px de côté) : l’envoi a été refusé.');
 const base=randomBytes(12).toString('hex');
 const tmpMain=join(TMP,base+'.webp');
 let tmpThumb:string|null=null;
 try{
  let info:OutputInfo,outBuf:Buffer;
  try{
   /* .rotate() applies the EXIF orientation first; .toColourspace('srgb') converts wide-gamut/CMYK inputs to sRGB;
      sharp copies no metadata (EXIF, GPS, XMP, IPTC, ICC are dropped) unless explicitly asked; alpha is preserved.
      Buffers are encoded in memory then written with writeFileSync: no sharp file handle lingers on Windows. */
   ({data:outBuf,info}=await sharp(src,{failOn:'error',limitInputPixels:MAX_IMAGE_PIXELS,sequentialRead:true})
    .rotate().toColourspace('srgb')
    .webp({quality:WEBP_QUALITY,alphaQuality:WEBP_ALPHA_QUALITY,effort:4}).toBuffer({resolveWithObject:true}));
  }catch{throw new UploadError(422,'corrupt',CORRUPT)}
  if(info.format!=='webp'||!info.width||!info.height||!outBuf?.length)throw new UploadError(422,'corrupt',CORRUPT);
  writeFileSync(tmpMain,outBuf);
  let thumbReuseMain=false;
  if(info.width<=THUMB_MAX&&info.height<=THUMB_MAX){thumbReuseMain=true}
  else{
   tmpThumb=join(TMP,base+'-t.webp');
   try{
    const thBuf=await sharp(outBuf).resize({width:THUMB_MAX,height:THUMB_MAX,fit:'inside',withoutEnlargement:true})
     .webp({quality:THUMB_QUALITY,effort:4}).toBuffer();
    writeFileSync(tmpThumb,thBuf);
   }catch{throw new UploadError(422,'processing','La miniature n’a pas pu être générée : l’envoi a été refusé.')}
  }
  return {kind:'image',mime:'image/webp',tmpMain,tmpThumb,thumbReuseMain,width:info.width,height:info.height,durationMs:null};
 }catch(e){
  for(const f of [tmpMain,tmpThumb])if(f)try{unlinkSync(f)}catch{}
  throw e;
 }
}

/* ---- ffmpeg / ffprobe ---- */
let toolsOkCache:boolean|null=null;
function toolOk(bin:string):boolean{
 try{const r=spawnSync(bin,['-version'],{stdio:'ignore',timeout:5000,windowsHide:true});return r.status===0}catch{return false}
}
function toolsOk():boolean{
 if(toolsOkCache===null)toolsOkCache=toolOk(FF)&&toolOk(FP);
 return toolsOkCache;
}
type Run={code:number|null;stdout:string;stderr:string;timedOut:boolean};
function run(bin:string,args:string[],timeoutMs=FF_TIMEOUT):Promise<Run>{
 return new Promise(resolve=>{
  let stdout='',stderr='',timedOut=false,done=false,ch:ChildProcess;
  try{ch=spawn(bin,args,{windowsHide:true,stdio:['ignore','pipe','pipe']})}
  catch{return resolve({code:-1,stdout:'',stderr:'spawn',timedOut:false})}
  const finish=(code:number|null)=>{
   if(done)return;done=true;clearTimeout(timer);
   resolve({code,stdout,stderr:stderr.slice(-8000),timedOut});
  };
  const timer=setTimeout(()=>{timedOut=true;try{ch.kill('SIGKILL')}catch{};try{ch.kill()}catch{}},timeoutMs);
  ch.stdout?.on('data',(d:Buffer)=>{if(stdout.length<131072)stdout+=d.toString('utf8')});
  ch.stderr?.on('data',(d:Buffer)=>{if(stderr.length<32768)stderr+=d.toString('utf8')});
  ch.on('error',()=>finish(-1));
  ch.on('close',(code)=>finish(code));
 });
}
async function probe(path:string):Promise<Probe>{
 const r=await run(FP,['-v','error','-print_format','json','-show_format','-show_streams',path],30_000);
 if(r.timedOut)throw new UploadError(422,'processing','Analyse du fichier impossible (délai dépassé) : l’envoi a été refusé.');
 if(r.code!==0)throw new UploadError(422,'corrupt',CORRUPT);
 try{
  const j=JSON.parse(r.stdout) as Probe;
  if(!j||!Array.isArray(j.streams)||!j.streams.length||!j.format)throw new Error('shape');
  return j;
 }catch{throw new UploadError(422,'corrupt',CORRUPT)}
}
function rotationOf(s:any):number{
 const sd=Array.isArray(s?.side_data_list)?s.side_data_list.find((x:any)=>x&&x.rotation!==undefined):null;
 const raw=sd?Number(sd.rotation):Number(s?.tags?.rotate||0);
 if(!Number.isFinite(raw))return 0;
 return ((Math.round(raw)%360)+360)%360;
}
function durationMs(p:Probe,s?:any):number|null{
 const d=Number(p.format?.duration??s?.duration);
 return Number.isFinite(d)&&d>0?Math.round(d*1000):null;
}
const even=(n:number)=>Math.max(2,Math.round(n/2)*2);

async function ffmpegClean(args:string[],out:string):Promise<void>{
 let r:Run;
 try{r=await run(FF,args)}
 catch{throw new UploadError(422,'processing','Le traitement du fichier a échoué : l’envoi a été refusé.')}
 if(r.timedOut){
  try{unlinkSync(out)}catch{}
  throw new UploadError(422,'timeout','Le traitement du fichier a dépassé le temps imparti : l’envoi a été refusé.');
 }
 if(r.code!==0||!existsSync(out)||statSync(out).size===0){
  try{unlinkSync(out)}catch{}
  throw new UploadError(422,'processing','Le traitement du fichier a échoué (fichier illisible ou format non pris en charge) : l’envoi a été refusé.');
 }
}
const COMMON=['-hide_banner','-loglevel','error','-y'];
const STRIP=['-sn','-dn','-map_metadata','-1','-map_chapters','-1'];

async function cleanVideo(src:string,p:Probe,v:any,a:any,ms:number|null):Promise<Cleaned>{
 const rawW=Number(v.width)||0,rawH=Number(v.height)||0;
 if(!rawW||!rawH)throw new UploadError(422,'corrupt',CORRUPT);
 const rot=rotationOf(v);
 const dispW=rot%180?rawH:rawW,dispH=rot%180?rawW:rawH;
 if(dispW>MAX_VIDEO_IN_EDGE||dispH>MAX_VIDEO_IN_EDGE)throw new UploadError(422,'too_large','Vidéo trop grande (maximum 7680 px de côté) : l’envoi a été refusé.');
 const fmts=String(p.format?.format_name||'').split(',');
 const isIso=fmts.includes('mp4')||fmts.includes('mov');
 const vcodec=String(v.codec_name||''),acodec=a?String(a.codec_name||''):'';
 const pix=String(v.pix_fmt||'');
 const copyable=isIso&&vcodec==='h264'&&(!a||acodec==='aac')&&rot===0&&(pix==='yuv420p'||pix==='yuvj420p')&&dispW<=3840&&dispH<=2160;
 const base=randomBytes(12).toString('hex');
 const out=join(TMP,base+'.mp4');
 const tmpJpg=join(TMP,base+'-f.jpg');
 let tmpThumb:string|null=null;
 try{
  if(copyable){
   /* Already compatible: remux only (no re-encoding), strip all metadata/chapters, move the index to the start. */
   await ffmpegClean([...COMMON,'-i',src,'-map','0:v:0','-map','0:a:0?',...STRIP,'-c','copy','-movflags','+faststart','-fflags','+bitexact',out],out);
  }else{
   /* Re-encode to browser-safe MP4 H.264/AAC; ffmpeg auto-rotates from the display matrix before encoding, the
      rotation metadata is not copied; large videos are scaled down to 1920 px on the longest side (even dimensions). */
   const k=Math.min(1,VIDEO_MAX_EDGE/Math.max(dispW,dispH));
   const tw=even(dispW*k),th=even(dispH*k);
   const vf=`scale=${tw}:${th}:flags=lanczos,setsar=1`;
   /* The encoder/encoder-version stream tags are blanked explicitly (some ffmpeg builds still write them). */
   await ffmpegClean([...COMMON,'-i',src,'-map','0:v:0','-map','0:a:0?',...STRIP,'-vf',vf,'-c:v','libx264','-preset','medium','-crf','23','-pix_fmt','yuv420p','-metadata:s:v:0','encoder=','-metadata:s:v:0','encoder-version=','-c:a','aac','-b:a','160k','-metadata:s:a:0','encoder=','-movflags','+faststart','-fflags','+bitexact',out],out);
  }
  const cp=await probe(out);
  const cv=(cp.streams||[]).find((s:any)=>s.codec_type==='video'&&!(s.disposition&&s.disposition.attached_pic===1))||(cp.streams||[]).find((s:any)=>s.codec_type==='video');
  const outW=Number(cv?.width)||null,outH=Number(cv?.height)||null,outMs=durationMs(cp,cv)??ms;
  if(!outW||!outH)throw new UploadError(422,'processing','Le fichier nettoyé est invalide : l’envoi a été refusé.');
  /* Thumbnail extracted from the cleaned file, then converted/resized by sharp (no metadata). */
  try{
   const ts=outMs&&outMs>2000?Math.min(1,Math.round(outMs/1000*0.1)):0;
   const rot2=Number(cv?.rotation||0);
   const ctW=rot2%180?outH:outW,ctH=rot2%180?outW:outH;
   const tk=Math.min(1,THUMB_MAX/Math.max(ctW,ctH));
   const thW=even(ctW*tk),thH=even(ctH*tk);
   const tr=await run(FF,[...COMMON,'-ss',String(ts),'-i',out,'-map','0:v:0','-frames:v','1','-vf',`scale=${thW}:${thH}`,'-c:v','mjpeg','-q:v','3','-f','image2',tmpJpg],60_000);
   if(tr.code===0&&!tr.timedOut&&existsSync(tmpJpg)){
    const candidate=join(TMP,base+'-t.webp');
    try{
     const jpg=readFileSync(tmpJpg);
     const thBuf=await sharp(jpg).resize({width:THUMB_MAX,height:THUMB_MAX,fit:'inside',withoutEnlargement:true}).webp({quality:THUMB_QUALITY,effort:4}).toBuffer();
     writeFileSync(candidate,thBuf);
     tmpThumb=candidate;
    }catch{try{unlinkSync(candidate)}catch{}}
   }
  }catch{tmpThumb=null}
  try{unlinkSync(tmpJpg)}catch{}
  return {kind:'video',mime:'video/mp4',tmpMain:out,tmpThumb,thumbReuseMain:false,width:outW,height:outH,durationMs:outMs};
 }catch(e){
  for(const f of [out,tmpJpg,tmpThumb])if(f)try{unlinkSync(f)}catch{}
  throw e;
 }
}

async function cleanAudio(src:string,p:Probe,a:any,ms:number|null):Promise<Cleaned>{
 const fmts=String(p.format?.format_name||'').split(',');
 const acodec=String(a.codec_name||'');
 const base=randomBytes(12).toString('hex');
 const isMp3=fmts.includes('mp3')&&acodec==='mp3';
 const isM4a=(fmts.includes('mp4')||fmts.includes('mov')||fmts.includes('m4a'))&&acodec==='aac';
 const ext=isMp3?'mp3':isM4a?'m4a':'mp3';
 const mime=ext==='mp3'?'audio/mpeg':'audio/mp4';
 const out=join(TMP,base+'.'+ext);
 try{
  if(isMp3){
   /* Already MP3: stream copy, no ID3 tag, no Xing/LAME header, no ID3v1. */
   await ffmpegClean([...COMMON,'-i',src,'-map','0:a:0','-vn',...STRIP,'-c:a','copy','-id3v2_version','0','-write_id3v1','0','-write_xing','0','-fflags','+bitexact',out],out);
  }else if(isM4a){
   /* Already AAC in an MP4/M4A container: stream copy into a clean M4A. */
   await ffmpegClean([...COMMON,'-i',src,'-map','0:a:0','-vn',...STRIP,'-c:a','copy','-movflags','+faststart','-fflags','+bitexact',out],out);
  }else{
   /* Other audio (WAV, OGG, FLAC, Opus, PCM…): transcode to MP3 192 kbit/s, no tags. */
   await ffmpegClean([...COMMON,'-i',src,'-map','0:a:0','-vn',...STRIP,'-c:a','libmp3lame','-b:a','192k','-id3v2_version','0','-write_id3v1','0','-write_xing','0','-fflags','+bitexact',out],out);
  }
  const cp=await probe(out);
  const outMs=durationMs(cp,a)??ms;
  return {kind:'audio',mime,tmpMain:out,tmpThumb:null,thumbReuseMain:false,width:null,height:null,durationMs:outMs};
 }catch(e){
  try{unlinkSync(out)}catch{}
  throw e;
 }
}

async function cleanAV(src:string):Promise<Cleaned>{
 if(!toolsOk())throw new UploadError(503,'ffmpeg_unavailable',FF_MISSING);
 const p=await probe(src);
 const streams=Array.isArray(p.streams)?p.streams:[];
 const vids=streams.filter((s:any)=>s.codec_type==='video'&&!(s.disposition&&s.disposition.attached_pic===1));
 const auds=streams.filter((s:any)=>s.codec_type==='audio');
 if(!vids.length&&!auds.length)throw new UploadError(422,'corrupt','Aucune piste image, vidéo ou audio exploitable : l’envoi a été refusé.');
 const ms=durationMs(p);
 if(ms&&ms>MAX_DURATION_S*1000){
  const maxMin=Math.round(MAX_DURATION_S/60);
  throw new UploadError(422,'too_long',`Durée trop longue (maximum ${maxMin} minute${maxMin>1?'s':''}) : l’envoi a été refusé.`);
 }
 return vids.length?cleanVideo(src,p,vids[0],auds[0],ms):cleanAudio(src,p,auds[0],ms);
}

/* ---- Stored file helpers ---- */
const wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
async function moveFile(from:string,to:string):Promise<void>{
 /* rename on the same volume; retries for transient Windows locks (indexer/antivirus), copy+unlink across volumes. */
 let last:any=null;
 for(let i=0;i<6;i++){
  try{renameSync(from,to);return}catch(e:any){
   last=e;
   if(e?.code==='EXDEV'){
    copyFileSync(from,to);
    try{unlinkSync(from)}catch{}
    return;
   }
   if(!['EBUSY','EPERM','EACCES'].includes(String(e?.code)))throw e;
   await wait(40*(i+1));
  }
 }
 throw last;
}
async function sha256File(p:string):Promise<string>{
 const h=createHash('sha256');
 for await(const chunk of createReadStream(p))h.update(chunk as Buffer);
 return h.digest('hex');
}
const baseOf=(p:string)=>p.split(/[\\/]/).pop() as string;

export async function processUpload(inputPath:string,creditRaw:string):Promise<UploadResult>{
 const credit=String(creditRaw??'').trim().slice(0,200);
 const sig=sniff(head(inputPath,4096));
 if(!sig)throw new UploadError(415,'type',UNSUPPORTED);
 let c:Cleaned;
 try{
  c=sig.type==='image'?await cleanImage(inputPath):await cleanAV(inputPath);
 }catch(e){
  throw e instanceof UploadError?e:new UploadError(422,'corrupt',CORRUPT);
 }
 const mainName=baseOf(c.tmpMain);
 const finalMain=join(UP,mainName);
 const moved:string[]=[];
 try{
  await moveFile(c.tmpMain,finalMain);moved.push(finalMain);
  let finalThumb:string|null=null;
  if(c.tmpThumb){finalThumb=join(UP,baseOf(c.tmpThumb));await moveFile(c.tmpThumb,finalThumb);moved.push(finalThumb)}
  const st=statSync(finalMain);
  const sha=await sha256File(finalMain);
  const path='/uploads/'+mainName;
  const thumb=finalThumb?'/uploads/'+baseOf(finalThumb):(c.thumbReuseMain?path:null);
  const r=db.prepare('INSERT INTO media_assets(kind,path,credit,thumb_path,is_placeholder,bytes,width,height,duration_ms,mime,sha256_stored,clean_version,cleaned_at) VALUES(?,?,?,?,0,?,?,?,?,?,?,?,?)')
   .run(c.kind,path,credit||null,thumb,st.size,c.width,c.height,c.durationMs,c.mime,sha,CLEAN_VERSION,new Date().toISOString());
  return {id:Number(r.lastInsertRowid),kind:c.kind,path,thumb,credit,width:c.width,height:c.height,durationMs:c.durationMs,bytes:st.size,mime:c.mime};
 }catch(e){
  for(const f of moved)try{unlinkSync(f)}catch{}
  throw e;
 }finally{
  for(const f of [c.tmpMain,c.tmpThumb])if(f)try{rmSync(f,{force:true})}catch{}
 }
}

/* Remove a temp input file (called by the route in a finally block). */
export function removeTemp(p:string|null|undefined):void{
 if(p)try{rmSync(p,{force:true})}catch{}
}
