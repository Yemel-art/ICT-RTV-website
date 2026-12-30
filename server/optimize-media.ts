/* Maintenance / one-off media optimizer (Dec 2026, performance pass):
   - re-encodes stored WebP images whose largest edge is above MAIN_MAX (1920 px) down to MAIN_MAX, quality 80,
     metadata stripped (the old pipeline kept the full camera resolution, up to 8160 px / 6.7 MB per file);
   - creates the -1280.webp responsive variant when missing (the 800 px thumb already exists);
   - updates media_assets.bytes / width / height / sha256_stored for re-encoded files.
   The original files are replaced in place (same URL), so no database path changes are needed.
   Usage: npx tsx server/optimize-media.ts          (dry run: lists what would change)
          npx tsx server/optimize-media.ts --apply  (writes files + database)
   ALWAYS back up data/ict.db* and uploads/ before --apply. */
import {existsSync,readFileSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {db} from './db';
import {UP,MAIN_MAX,MAIN_QUALITY,VARIANT_WIDTHS,VARIANT_QUALITY,WEBP_ALPHA_QUALITY} from './media';

const apply=process.argv.includes('--apply');
const sha256=(p:string)=>{const h=createHash('sha256');h.update(readFileSync(p));return h.digest('hex')};
const fileOf=(u:string)=>join(UP,u.replace(/^\/uploads\//,''));
const tmpFor=(p:string)=>`${p}.opt-${process.pid}.tmp`;
const replaceFile=(dest:string,data:Buffer)=>{const tmp=tmpFor(dest);try{writeFileSync(tmp,data);try{renameSync(tmp,dest)}catch{try{rmSync(dest,{force:true})}catch{}try{renameSync(tmp,dest)}catch{writeFileSync(dest,data)}}}finally{try{rmSync(tmp,{force:true})}catch{}}};

const rows=db.prepare("SELECT id,path,thumb_path,bytes,width,height FROM media_assets WHERE kind='image' ORDER BY id").all() as any[];
const upd=db.prepare('UPDATE media_assets SET bytes=?,width=?,height=?,sha256_stored=? WHERE id=?');
let before=0,after=0,reencoded=0,variants=0,skipped=0;
console.log(`${apply?'APPLY':'DRY RUN'} · ${rows.length} image(s) · main max ${MAIN_MAX}px · variants ${VARIANT_WIDTHS.join('/')}px`);
for(const r of rows){
 const path=String(r.path||'');
 if(!path.startsWith('/uploads/')||!/\.webp$/i.test(path)){skipped++;continue}
 const f=fileOf(path);
 if(!existsSync(f)){skipped++;continue}
 const st0=statSync(f);before+=st0.size;
 /* Read the file once into memory: libvips caches open descriptors on Windows and would lock the file during
    the in-place replacement below. */
 let buf0:Buffer;try{buf0=readFileSync(f)}catch{console.log(`  skip (unreadable) ${path}`);skipped++;after+=st0.size;continue}
 let meta;try{meta=await sharp(buf0,{failOn:'error'}).metadata()}catch{console.log(`  skip (unreadable) ${path}`);skipped++;after+=st0.size;continue}
 let w=meta.width||0,h=meta.height||0,bytes=st0.size;
 let srcBuf:Buffer|null=null;
 const needMain=w>MAIN_MAX||h>MAIN_MAX;
 if(needMain){
  try{
   const out=await sharp(buf0,{failOn:'error',limitInputPixels:50_000_000}).rotate().toColourspace('srgb')
    .resize({width:MAIN_MAX,height:MAIN_MAX,fit:'inside',withoutEnlargement:true})
    .webp({quality:MAIN_QUALITY,alphaQuality:WEBP_ALPHA_QUALITY,effort:4}).toBuffer({resolveWithObject:true});
   const nw=out.info.width,nh=out.info.height,nb=out.data.length;
   if(nb>=st0.size&&!apply){/* report anyway: resolution is the goal even when bytes barely drop */}
   console.log(`  ${apply?'resize':'would resize'} ${path} ${w}x${h} ${Math.round(st0.size/1024)}KB -> ${nw}x${nh} ${Math.round(nb/1024)}KB`);
   if(apply){
    replaceFile(f,out.data);srcBuf=out.data;
    const sha=sha256(f);
    upd.run(nb,nw,nh,sha,r.id);
   }
   w=nw;h=nh;bytes=nb;reencoded++;
  }catch(e){console.log(`  skip (resize failed) ${path}: ${(e as Error).message}`);after+=st0.size;skipped++;continue}
 }else{
  if(apply)srcBuf=buf0;
 }
 after+=bytes;
 for(const target of VARIANT_WIDTHS){
  if(w<=target)continue;
  const vp=f.replace(/\.webp$/i,`-${target}.webp`);
  if(existsSync(vp))continue;
  try{
   if(apply){
    const buf=srcBuf?await sharp(srcBuf).resize({width:target,withoutEnlargement:true})
      .webp({quality:VARIANT_QUALITY,alphaQuality:WEBP_ALPHA_QUALITY,effort:4}).toBuffer()
     :await sharp(buf0).resize({width:target,withoutEnlargement:true})
      .webp({quality:VARIANT_QUALITY,alphaQuality:WEBP_ALPHA_QUALITY,effort:4}).toBuffer();
    replaceFile(vp,buf);after+=buf.length;
    console.log(`  ${apply?'variant':'would add'} /uploads/${vp.slice(UP.length).replace(/\\/g,'/')} ${Math.round(buf.length/1024)}KB`);
   }else console.log(`  would add ${path.replace(/\.webp$/i,`-${target}.webp`)} (${target}px)`);
   variants++;
  }catch(e){console.log(`  variant failed ${path} @${target}: ${(e as Error).message}`)}
 }
}
console.log(`${apply?'DONE':'DRY RUN OK'} · re-encoded ${reencoded} · variants +${variants} · skipped ${skipped} · main files ${(before/1048576).toFixed(1)} MB -> ${(after/1048576).toFixed(1)} MB`);
