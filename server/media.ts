/* ICT.RTV — pipeline unique de nettoyage des images envoyées dans l'administration (lot 3a).
   Le serveur n'héberge plus de vidéos ni d'audios (décision du 28/12/2026) : ils sont refusés avec le message
   « Publiez sur YouTube et collez le lien. » et les vidéos existantes restent servies depuis uploads/.
   Tout nouvel envoi d'image passe par processUpload() :
   - sharp : orientation EXIF appliquée avant suppression, conversion sRGB, WebP sans aucune métadonnée
     (EXIF, GPS, XMP, IPTC, ICC), transparence conservée, miniature générée côté serveur ;
   - l'original arrive dans un dossier temporaire privé (TMP, hors de uploads/) et n'en sort jamais : seuls les
     fichiers nettoyés sont déplacés dans uploads/ ; en cas d'échec, l'envoi est refusé (UploadError) et aucun fichier
     n'est conservé. Le crédit saisi par l'admin est enregistré uniquement en base (media_assets.credit). */
import {createHash,randomBytes} from 'node:crypto';
import {closeSync,createReadStream,createWriteStream,existsSync,mkdirSync,openSync,readFileSync,readSync,renameSync,rmSync,statSync,unlinkSync,writeFileSync,copyFileSync} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {join,resolve as rp} from 'node:path';
import sharp,{type Metadata,type OutputInfo} from 'sharp';
import {db} from './db';
import {fileDim} from './img';

export const CLEAN_VERSION=1;
export const UP=rp(process.env.UPLOAD_DIR||'uploads');
/* Private staging directory: never served, emptied of each upload in a finally block. */
export const TMP=rp(process.env.UPLOAD_TMP_DIR||join(UP,'..','.upload-tmp'));
mkdirSync(UP,{recursive:true});mkdirSync(TMP,{recursive:true});

export const MAX_UPLOAD_MB=Math.min(500,Math.max(1,Number(process.env.MAX_UPLOAD_MB)||100));
const MAX_IMAGE_PIXELS=Math.max(1_000_000,Number(process.env.MAX_IMAGE_PIXELS)||50_000_000);
const MAX_IMAGE_EDGE=12_000;
/* Stored image sizes: the cleaned main file is capped at 1920 px (largest edge), the 1280 px variant and the
   800 px thumbnail feed the responsive <picture> elements; the original is never kept, so a 50 MP upload can no
   longer turn into a 6 MB WebP displayed on the site. */
export const MAIN_MAX=1920,MAIN_QUALITY=80,WEBP_ALPHA_QUALITY=90;
export const VARIANT_WIDTHS=[1280] as const,VARIANT_QUALITY=78;
export const THUMB_MAX=800,THUMB_QUALITY=78;

export type MediaKind='image';
export class UploadError extends Error{
 constructor(public status:number,public code:string,message:string){super(message);this.name='UploadError'}
}
export const sizeMessage=()=>`Fichier trop volumineux (limite : ${MAX_UPLOAD_MB} Mo).`;
export const YOUTUBE_ONLY='Publiez sur YouTube et collez le lien.';
const UNSUPPORTED='Format non reconnu ou non accepté. Envoyez une image JPEG, PNG ou WebP.';
const CORRUPT='Fichier illisible ou corrompu : l’envoi a été refusé.';

export type UploadResult={id:number;kind:MediaKind;path:string;thumb:string|null;credit:string;width:number|null;height:number|null;durationMs:number|null;bytes:number;mime:string;duplicate:boolean};
const rowResult=(r:any,duplicate:boolean):UploadResult=>({id:r.id,kind:'image',path:r.path,thumb:r.thumb_path||null,credit:r.credit||'',width:r.width??null,height:r.height??null,durationMs:r.duration_ms??null,bytes:r.bytes??0,mime:r.mime||'image/webp',duplicate});

type Sig={type:'image';format:'jpeg'|'png'|'webp'}|{type:'av'};
type Cleaned={kind:MediaKind;mime:string;tmpMain:string;tmpThumb:string|null;tmpVariants:string[];thumbReuseMain:boolean;width:number;height:number};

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
 /* Video and audio containers/codecs: refused with the YouTube message. */
 if(b.toString('latin1',4,8)==='ftyp')return {type:'av'};                        /* MP4, MOV, M4A, 3GP */
 if(b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3)return {type:'av'};      /* WebM, MKV */
 if(b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,12)==='AVI ')return {type:'av'};
 if(b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,12)==='WAVE')return {type:'av'};
 if(b.toString('latin1',0,4)==='OggS')return {type:'av'};                       /* OGG, Opus */
 if(b.toString('latin1',0,4)==='fLaC')return {type:'av'};                       /* FLAC */
 if(b.toString('latin1',0,3)==='ID3')return {type:'av'};                        /* MP3 avec ID3 */
 if(b[0]===0xff&&(b[1]&0xf6)===0xf0)return {type:'av'};                         /* AAC ADTS */
 if(b[0]===0xff&&(b[1]&0xe0)===0xe0&&((b[1]>>1)&3)!==0)return {type:'av'};       /* MP3 sans ID3 */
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
 let tmpThumb:string|null=null,tmpVariants:string[]=[];
 try{
  let info:OutputInfo,outBuf:Buffer;
  try{
   /* .rotate() applies the EXIF orientation first; .toColourspace('srgb') converts wide-gamut/CMYK inputs to sRGB;
      sharp copies no metadata (EXIF, GPS, XMP, IPTC, ICC are dropped) unless explicitly asked; alpha is preserved.
      Buffers are encoded in memory then written with writeFileSync: no sharp file handle lingers on Windows. */
   ({data:outBuf,info}=await sharp(src,{failOn:'error',limitInputPixels:MAX_IMAGE_PIXELS,sequentialRead:true})
    .rotate().toColourspace('srgb').resize({width:MAIN_MAX,height:MAIN_MAX,fit:'inside',withoutEnlargement:true})
    .webp({quality:MAIN_QUALITY,alphaQuality:WEBP_ALPHA_QUALITY,effort:4}).toBuffer({resolveWithObject:true}));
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
  for(const w of VARIANT_WIDTHS){
   if(info.width<=w)continue;
   const vp=join(TMP,base+`-${w}.webp`);
   try{
    const vBuf=await sharp(outBuf).resize({width:w,withoutEnlargement:true})
     .webp({quality:VARIANT_QUALITY,alphaQuality:WEBP_ALPHA_QUALITY,effort:4}).toBuffer();
    writeFileSync(vp,vBuf);tmpVariants.push(vp);
   }catch{throw new UploadError(422,'processing','La version responsive n’a pas pu être générée : l’envoi a été refusé.')}
  }
  return {kind:'image',mime:'image/webp',tmpMain,tmpThumb,tmpVariants,thumbReuseMain,width:info.width,height:info.height};
 }catch(e){
  for(const f of [tmpMain,tmpThumb,...tmpVariants])if(f)try{unlinkSync(f)}catch{}
  throw e;
 }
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

export async function processUpload(inputPath:string,creditRaw:string,userId:number|null=null,meta?:{originalName?:string}):Promise<UploadResult>{
 const credit=String(creditRaw??'').trim().slice(0,200);
 const sig=sniff(head(inputPath,4096));
 if(!sig)throw new UploadError(415,'type',UNSUPPORTED);
 /* The server no longer hosts videos or audios: refuse them with the exact message (no file kept). */
 if(sig.type==='av')throw new UploadError(415,'youtube',YOUTUBE_ONLY);
 /* Duplicates (lot 2): same original (sha256_original) or same cleaned file (sha256_stored) → reuse the existing
    asset instead of creating a second one; no new file is written. */
 const origSha=await sha256File(inputPath);
 const dupOrig=db.prepare("SELECT * FROM media_assets WHERE kind='image' AND (sha256_original=? OR sha256_stored=?) ORDER BY id LIMIT 1").get(origSha,origSha) as any;
 if(dupOrig)return rowResult(dupOrig,true);
 let c:Cleaned;
 try{
  c=await cleanImage(inputPath);
 }catch(e){
  throw e instanceof UploadError?e:new UploadError(422,'corrupt',CORRUPT);
 }
 const mainName=baseOf(c.tmpMain);
 const finalMain=join(UP,mainName);
 const moved:string[]=[];
 try{
  const cleanSha=await sha256File(c.tmpMain);
  const dupClean=db.prepare("SELECT * FROM media_assets WHERE kind='image' AND (sha256_stored=? OR sha256_original=?) ORDER BY id LIMIT 1").get(cleanSha,cleanSha) as any;
  if(dupClean){for(const f of [c.tmpMain,c.tmpThumb,...c.tmpVariants])if(f)try{unlinkSync(f)}catch{};return rowResult(dupClean,true)}
  await moveFile(c.tmpMain,finalMain);moved.push(finalMain);
  let finalThumb:string|null=null;
  if(c.tmpThumb){finalThumb=join(UP,baseOf(c.tmpThumb));await moveFile(c.tmpThumb,finalThumb);moved.push(finalThumb)}
  for(const v of c.tmpVariants){const finalVar=join(UP,baseOf(v));await moveFile(v,finalVar);moved.push(finalVar)}
  const st=statSync(finalMain);
  const sha=await sha256File(finalMain);
  const path='/uploads/'+mainName;
  const thumb=finalThumb?'/uploads/'+baseOf(finalThumb):(c.thumbReuseMain?path:null);
  const r=db.prepare('INSERT INTO media_assets(kind,path,credit,thumb_path,is_placeholder,bytes,width,height,duration_ms,mime,sha256_stored,clean_version,cleaned_at,uploaded_by,created_at,sha256_original,original_name) VALUES(?,?,?,?,0,?,?,?,NULL,?,?,?,?,?,?,?,?)')
   .run('image',path,credit||null,thumb,st.size,c.width,c.height,c.mime,sha,CLEAN_VERSION,new Date().toISOString(),userId,new Date().toISOString(),origSha,String(meta?.originalName||'').trim().slice(0,200)||null);
  return {id:Number(r.lastInsertRowid),kind:'image',path,thumb,credit,width:c.width,height:c.height,durationMs:null,bytes:st.size,mime:c.mime,duplicate:false};
 }catch(e){
  for(const f of moved)try{unlinkSync(f)}catch{}
  throw e;
 }finally{
  for(const f of [c.tmpMain,c.tmpThumb,...c.tmpVariants])if(f)try{rmSync(f,{force:true})}catch{}
 }
}

/* Responsive srcset of an uploaded WebP: 800 px thumb, 1280 px variant (when the file exists), capped main file.
   Only files that really exist are listed, so an older upload without variants simply keeps its single URL. */
export function imageSrcset(path:string,thumb?:string|null,width?:number|null):string{
 if(!/^\/uploads\/[A-Za-z0-9._-]+\.webp$/i.test(path))return '';
 const cands=new Map<number,string>();
 const add=(u:string)=>{if(!u.startsWith('/uploads/'))return;const d=fileDim(join(UP,u.slice('/uploads/'.length)));if(d&&d.w>0)cands.set(d.w,u)};
 if(thumb&&thumb!==path)add(thumb);
 const base=path.replace(/\.webp$/i,'');
 for(const w of VARIANT_WIDTHS){const vp=`${base}-${w}.webp`;if(existsSync(join(UP,vp.slice('/uploads/'.length))))add(vp)}
 if(width&&width>0)cands.set(width,path);else add(path);
 if(cands.size<2)return '';
 return [...cands.entries()].sort((a,b)=>a[0]-b[0]).map(([w,u])=>`${u} ${w}w`).join(', ');
}

/* Remove a temp input file (called by the route in a finally block). */
export function removeTemp(p:string|null|undefined):void{
 if(p)try{rmSync(p,{force:true})}catch{}
}
