/* Light preview copy of an uploaded image: at most 800 px on the longest side, WebP ~80 % (or JPEG when the browser
   cannot encode WebP). It is sent with the original as the optional "thumb" field of POST /api/admin/media; the admin
   screens and the site's small thumbnails use it, while the original stays available for full-size views.
   Returns null when the file is already light enough or cannot be read (the server then simply has no thumbnail). */
const MAX=800,MIN_SIZE=160*1024;
export async function makeThumb(file:File,alpha=false):Promise<Blob|null>{
 if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size<=MIN_SIZE)return null;
 const url=URL.createObjectURL(file);
 try{
  const img=await new Promise<HTMLImageElement>((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('img'));i.src=url});
  const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;if(!w||!h)return null;
  const k=Math.min(1,MAX/Math.max(w,h)),cw=Math.max(1,Math.round(w*k)),ch=Math.max(1,Math.round(h*k));
  const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;
  const ctx=cv.getContext('2d');if(!ctx)return null;
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,cw,ch);
  let b=await new Promise<Blob|null>(r=>cv.toBlob(r,'image/webp',.8));
  if(b&&b.type!=='image/webp'&&!alpha){/* browser without WebP encoding falls back to PNG: photos can use the lighter JPEG, logos keep transparency */
   const j=await new Promise<Blob|null>(r=>cv.toBlob(r,'image/jpeg',.84));if(j&&j.size<b.size)b=j;
  }
  return b&&b.size<file.size?b:null;
 }catch{return null}finally{URL.revokeObjectURL(url)}
}
/* Multipart body for POST /api/admin/media: credit, original file and optional thumbnail.
   alpha=true (partner logos): if the browser cannot encode WebP, keep PNG so transparency is preserved. */
export async function mediaForm(credit:string,file:File,alpha=false):Promise<FormData>{
 const fd=new FormData();fd.append('credit',credit);fd.append('file',file);
 const t=await makeThumb(file,alpha).catch(()=>null);
 if(t)fd.append('thumb',t,'thumb.'+(t.type==='image/webp'?'webp':t.type==='image/png'?'png':'jpg'));
 return fd;
}
