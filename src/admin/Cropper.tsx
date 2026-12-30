/* Photo cropper for the admin (Dec 2026): opens as soon as a photo is chosen in « Photos et vidéos du site » or in a
   content item, BEFORE anything is uploaded. The frame has the exact shape the site displays (16:9, 4:5, 3:2, 1:1,
   or ratio="source" to keep the photo's own shape, e.g. article body images):
   drag the photo to move it, zoom with the slider or the mouse wheel, rotate freely with the angle slider (e.g. 13°),
   in 90° steps, or type the exact angle, mirror horizontally or vertically; the frame shows exactly what will be sent.
   On « Utiliser ce cadrage » the crop is drawn on a canvas (at most 2400 px wide, JPEG 90 %) and the cropped File
   continues through the normal upload flow in place of the original. « Sans recadrage » keeps the original file (or
   the whole rotated/mirrored image).
   variant="logo" (partner logos): same tool, landscape 3:1 frame, transparency kept (PNG, no fill, at most 1200 px wide).
   No library, no network. Portaled to <body>; Escape or the backdrop cancels; the page behind does not scroll. */
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {PointerEvent as RPointerEvent} from 'react';
import {createPortal} from 'react-dom';

export type CropDone={file:File;width:number;height:number};
const MAXW=2400,MAXW_LOGO=1200;
/* SEO formats: fixed output sizes (standard 16:9 landscape and 9:16 vertical, both kept intact by the server cap of
   1920 px on the largest edge). Natural crop must keep a minimum resolution so a tiny image is never stretched. */
export const SEO_FORMATS={
 '16x9':{w:1600,h:900,minW:1200,minH:675,label:'16:9',name:'-16x9.jpg'},
 '9x16':{w:1080,h:1920,minW:720,minH:1280,label:'9:16',name:'-9x16.jpg'},
} as const;
type Fmt='slot'|'16x9'|'9x16';
/* Bounding box of a w×h image rotated by r degrees (used for the frame, the cover/contain scale and clamping). */
const bbox=(w:number,h:number,r:number)=>{const a=r*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));return {w:w*c+h*s,h:w*s+h*c}};
const degLabel=(r:number)=>`${Math.round(r)}°`;

export default function Cropper({file,ratio,label,variant='photo',minW,minH,requireAspect,allowFormats,onCancel,onDone}:{file:File;ratio:string;label?:string;variant?:'photo'|'logo';minW?:number;minH?:number;requireAspect?:boolean;allowFormats?:boolean;onCancel:()=>void;onDone:(r:CropDone)=>void}){
 const logo=variant==='logo',maxW=logo?MAXW_LOGO:MAXW;
 const source=ratio==='source';
 const fixedAr=(()=>{const [rw,rh]=ratio.split('/').map(Number);return rw>0&&rh>0?rw/rh:3/2})();
 const [src,setSrc]=useState(''),[nat,setNat]=useState({w:0,h:0}),[fr,setFr]=useState({w:0,h:0}),[ready,setReady]=useState(false),[loadErr,setLoadErr]=useState(false);
 const [fmt,setFmt]=useState<Fmt>(ratio==='16/9'?'16x9':ratio==='9/16'?'9x16':'slot');
 const autoFmt=useRef(false);
 const seo=!logo&&fmt!=='slot'?SEO_FORMATS[fmt]:null;
 const [z,setZ]=useState(1),[off,setOff]=useState({x:0,y:0}),[rot,setRot]=useState(0),[angTxt,setAngTxt]=useState('0'),[flipH,setFlipH]=useState(false),[flipV,setFlipV]=useState(false),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const stageRef=useRef<HTMLDivElement>(null),frameRef=useRef<HTMLDivElement>(null),imgRef=useRef<HTMLImageElement>(null);
 const drag=useRef<{id:number;x:number;y:number;ox:number;oy:number}|null>(null);
 const zr=useRef(1),orr=useRef({x:0,y:0}),rotr=useRef(0),live=useRef({fr,nat,ready});
 live.current={fr,nat,ready};
 useEffect(()=>{zr.current=z;orr.current=off;rotr.current=rot},[z,off,rot]);
 useEffect(()=>{setAngTxt(String(Math.round(rot)))},[rot]);

 /* local preview of the chosen file */
 useEffect(()=>{const u=URL.createObjectURL(file);setSrc(u);setReady(false);setNat({w:0,h:0});setLoadErr(false);setRot(0);setAngTxt('0');setFlipH(false);setFlipV(false);setZ(1);setOff({x:0,y:0});setFmt(ratio==='16/9'?'16x9':ratio==='9/16'?'9x16':'slot');autoFmt.current=false;return()=>URL.revokeObjectURL(u)},[file,ratio]);

 /* oriented shape: bounding box of the photo at any angle (90°/270° swap width and height);
    "source" follows the photo's own shape unless a SEO format is chosen. */
 const oriented=bbox(nat.w,nat.h,rot);
 const ar=seo?seo.w/seo.h:source?(oriented.w>0&&oriented.h>0?oriented.w/oriented.h:4/3):fixedAr;
 /* For a free-format photo (article body), preselect 16:9 (landscape) or 9:16 (portrait) as soon as its natural shape
    is known, so the crop is directly in one of the two SEO formats. « Format d’origine » stays one click away. */
 useEffect(()=>{if(!allowFormats||logo||!source||!ready||autoFmt.current)return;autoFmt.current=true;setFmt(nat.w>=nat.h?'16x9':'9x16')},[allowFormats,logo,source,ready,nat.w,nat.h]);
 const pickFmt=(f:Fmt)=>{if(!ready||busy||f===fmt)return;zr.current=1;orr.current={x:0,y:0};setZ(1);setOff({x:0,y:0});setFmt(f)};

 /* frame size: fits the dialog's width and a share of the window's height, keeping the exact ratio.
    Measured before first paint (useLayoutEffect) so the frame never flashes at the wrong size. */
 useLayoutEffect(()=>{const el=stageRef.current;if(!el)return;
  const m=()=>{const avail=el.clientWidth;if(avail<40)return;const cap=window.innerWidth<560?window.innerHeight*.36:Math.min(window.innerHeight*.52,460);
   const w=Math.round(Math.min(avail,cap*ar)),h=Math.round(w/ar);setFr(p=>Math.abs(p.w-w)<.5&&Math.abs(p.h-h)<.5?p:{w,h})};
  m();const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(m):null;ro?.observe(el);window.addEventListener('resize',m);return()=>{ro?.disconnect();window.removeEventListener('resize',m)}},[ar]);

 /* keep the image inside the frame: |offset| <= overflow / 2. Photos must always cover the frame (max scale);
    logos start contained (min scale, transparent margins) and cover it once zoomed in. */
 const clampOff=useCallback((x:number,y:number,zz:number,r:number)=>{const {fr:F,nat:N}=live.current;if(!N.w||!F.w)return {x:0,y:0};
  const b=bbox(N.w,N.h,r);
  const s=(logo?Math.min(F.w/b.w,F.h/b.h):Math.max(F.w/b.w,F.h/b.h))*zz,mx=Math.max(0,(b.w*s-F.w)/2),my=Math.max(0,(b.h*s-F.h)/2);
  return {x:Math.max(-mx,Math.min(mx,x)),y:Math.max(-my,Math.min(my,y))}},[logo]);
 const zoomBy=useCallback((nz:number)=>{const zz=Math.min(4,Math.max(1,nz)),c=clampOff(orr.current.x,orr.current.y,zz,rot);zr.current=zz;orr.current=c;setZ(zz);setOff(c)},[clampOff,rot]);
 useEffect(()=>{const c=clampOff(orr.current.x,orr.current.y,zr.current,rot);if(Math.abs(c.x-orr.current.x)>.01||Math.abs(c.y-orr.current.y)>.01){orr.current=c;setOff(c)}},[fr,rot,clampOff]);

 /* mouse wheel = zoom (non-passive so the page behind does not scroll) */
 useEffect(()=>{const el=frameRef.current;if(!el)return;const w=(e:WheelEvent)=>{if(!live.current.ready)return;e.preventDefault();zoomBy(zr.current*Math.exp(-e.deltaY*.0015))};
  el.addEventListener('wheel',w,{passive:false});return()=>el.removeEventListener('wheel',w)},[zoomBy]);

 /* Escape cancels, the page behind is locked while the dialog is open */
 useEffect(()=>{const k=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!busy)onCancel()};window.addEventListener('keydown',k);const o=document.body.style.overflow;document.body.style.overflow='hidden';
  return()=>{window.removeEventListener('keydown',k);document.body.style.overflow=o}},[busy,onCancel]);

 const down=(e:RPointerEvent<HTMLDivElement>)=>{if(!ready||busy)return;try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,ox:orr.current.x,oy:orr.current.y}};
 const move=(e:RPointerEvent<HTMLDivElement>)=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;const c=clampOff(d.ox+e.clientX-d.x,d.oy+e.clientY-d.y,zr.current,rot);orr.current=c;setOff(c)};
 const up=(e:RPointerEvent<HTMLDivElement>)=>{const d=drag.current;if(d&&d.id===e.pointerId){drag.current=null;try{e.currentTarget.releasePointerCapture(e.pointerId)}catch{}}};

 /* rotation (slider, exact angle or 90° buttons): the offset turns with the image so the part being looked at
    stays in the frame. The angle is kept between -180° and 180°. */
 const rotateTo=(nr:number)=>{if(!ready||busy)return;const n=Math.max(-180,Math.min(180,Math.round(nr))),d=(n-rotr.current)*Math.PI/180,o=orr.current;
  const nx=o.x*Math.cos(d)-o.y*Math.sin(d),ny=o.x*Math.sin(d)+o.y*Math.cos(d),c=clampOff(nx,ny,zr.current,n);
  orr.current=c;rotr.current=n;setOff(c);setRot(n)};
 const rotateBy=(d:number)=>{if(!ready||busy)return;let n=rotr.current+d;while(n>180)n-=360;while(n<=-180)n+=360;rotateTo(n)};
 /* mirror: the offset flips on the same axis so the chosen part is mirrored in place. */
 const flipBy=(axis:'h'|'v')=>{if(!ready||busy)return;const o=orr.current,nx=axis==='h'?-o.x:o.x,ny=axis==='v'?-o.y:o.y,c=clampOff(nx,ny,zr.current,rot);orr.current=c;setOff(c);if(axis==='h')setFlipH(v=>!v);else setFlipV(v=>!v)};
 const recenter=()=>{if(!ready||busy)return;zr.current=1;orr.current={x:0,y:0};setZ(1);setOff({x:0,y:0})};
 const resetAll=()=>{if(!ready||busy)return;zr.current=1;orr.current={x:0,y:0};rotr.current=0;setZ(1);setOff({x:0,y:0});setRot(0);setAngTxt('0');setFlipH(false);setFlipV(false)};

 /* displayed geometry + output pixel size (capped at MAXW) */
 const sAbs=fr.w&&oriented.w?(logo?Math.min(fr.w/oriented.w,fr.h/oriented.h):Math.max(fr.w/oriented.w,fr.h/oriented.h))*z:0;
 const dw=nat.w*sAbs,dh=nat.h*sAbs;
 const tx=fr.w/2+off.x-dw/2,ty=fr.h/2+off.y-dh/2;
 const fx=flipH?-1:1,fy=flipV?-1:1;
 const cw=sAbs?fr.w/sAbs:0,ch=sAbs?fr.h/sAbs:0;
 const ow=cw?Math.max(1,Math.round(Math.min(cw,maxW))):0,oh=ow?Math.max(1,Math.round(ow/ar)):0;
 /* SEO formats: the output is always the exact standard size (1600×900 or 1080×1920); the natural crop must be at
    least the minimum resolution so the source is never stretched from a tiny crop. */
 const natW=Math.round(cw),natH=Math.round(ch);
 const reqW=seo?Math.max(seo.minW,minW||0):(minW||0),reqH=seo?Math.max(seo.minH,minH||0):(minH||0);
 const tooSmall=!!(reqW&&reqH)&&ready&&(natW<reqW||natH<reqH);
 const minLabel=reqW&&reqH?`${reqW} × ${reqH} px minimum (sans agrandir l’image)`:'';
 const wholeOk=ready&&oriented.w>0&&(!(reqW&&reqH)||(oriented.w>=reqW&&oriented.h>=reqH))&&(!(requireAspect||seo)||Math.abs(oriented.w/oriented.h-ar)<=ar*0.02);
 const transformed=rot!==0||flipH||flipV;
 const resetNeeded=transformed||z!==1||off.x!==0||off.y!==0;
 const outName=(base:string)=>base+(logo?'-logo.png':seo?seo.name:'-recadre.jpg');

 /* draw the visible frame on a canvas at output size. The transform matches the on-screen preview:
    translate(center + offset), scale(mirror), rotate, then draw the image centred. */
 const drawCrop=(ctx:CanvasRenderingContext2D,w:number,h:number,img:HTMLImageElement,scale:number,r:number,fh:boolean,fv:boolean)=>{
  ctx.setTransform(w/fr.w,0,0,w/fr.w,0,0);
  ctx.translate(fr.w/2+off.x,fr.h/2+off.y);
  ctx.scale(fh?-1:1,fv?-1:1);
  ctx.rotate(r*Math.PI/180);
  ctx.drawImage(img,-nat.w*scale/2,-nat.h*scale/2,nat.w*scale,nat.h*scale);
 };
 const confirm=async()=>{const img=imgRef.current;if(!img||!sAbs||busy||tooSmall)return;setBusy(true);setErr('');
  try{const W=seo?seo.w:ow,H=seo?seo.h:oh;
   const cv=document.createElement('canvas');cv.width=W;cv.height=H;const ctx=cv.getContext('2d');if(!ctx)throw new Error('ctx');
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   if(!logo){ctx.fillStyle='#000000';ctx.fillRect(0,0,W,H);}/* JPEG: no alpha, black behind any transparent area; logo: PNG keeps transparency */
   drawCrop(ctx,W,H,img,sAbs,rot,flipH,flipV);
   const blob=await new Promise<Blob|null>(res=>cv.toBlob(res,logo?'image/png':'image/jpeg',logo?undefined:.9));if(!blob)throw new Error('blob');
   const base=file.name.replace(/\.[^.]+$/,'').replace(/[^\w-]+/g,'-').slice(0,50)||(logo?'logo':'photo');
   onDone({file:new File([blob],outName(base),{type:logo?'image/png':'image/jpeg'}),width:W,height:H});
  }catch{setErr('Recadrage impossible. Essayez « Sans recadrage » ou une autre '+(logo?'image.':'photo.'));setBusy(false)}};
 const whole=async()=>{if(!ready||!nat.w||busy||!wholeOk)return;
  if(!transformed&&!seo){onDone({file,width:nat.w,height:nat.h});return}
  const img=imgRef.current;if(!img)return;setBusy(true);setErr('');
  try{const k=seo?seo.w/oriented.w:Math.min(1,maxW/Math.max(oriented.w,oriented.h)),w=seo?seo.w:Math.max(1,Math.round(oriented.w*k)),h=seo?seo.h:Math.max(1,Math.round(oriented.h*k));
   const cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d');if(!ctx)throw new Error('ctx');
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   if(!logo){ctx.fillStyle='#000000';ctx.fillRect(0,0,w,h);}
   ctx.setTransform(k,0,0,k,0,0);ctx.translate(oriented.w/2,oriented.h/2);ctx.scale(fx,fy);ctx.rotate(rot*Math.PI/180);
   ctx.drawImage(img,-nat.w/2,-nat.h/2,nat.w,nat.h);
   const blob=await new Promise<Blob|null>(res=>cv.toBlob(res,logo?'image/png':'image/jpeg',logo?undefined:.9));if(!blob)throw new Error('blob');
   const base=file.name.replace(/\.[^.]+$/,'').replace(/[^\w-]+/g,'-').slice(0,50)||(logo?'logo':'photo');
   onDone({file:new File([blob],outName(base),{type:logo?'image/png':'image/jpeg'}),width:w,height:h});
  }catch{setErr('Préparation impossible. Réessayez ou utilisez « Utiliser ce cadrage ».');setBusy(false)}};

 return createPortal(<div className="cr-ov" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onCancel()}}>
  <div className="cr" role="dialog" aria-modal="true" aria-labelledby="cr-t">
   <header><p className="label">Recadrage{label?' · '+label:''}</p><h3 id="cr-t">{logo?'Cadrez le logo avant l’envoi':'Cadrez la photo avant l’envoi'}</h3></header>
   <p className="note">{logo?<>Le logo entier tient dans le cadre au départ : glissez-le pour le positionner, zoomez avec la barre ou la molette pour le recadrer, pivotez-le librement avec le curseur de rotation (par exemple 13°), par pas de 90°, ou inversez-le avec les outils ci-dessous. Le cadre montre exactement ce qui sera envoyé au site (format {ratio.replace('/',':')}, fond transparent conservé). Rien n’est envoyé avant votre confirmation.</>:<>Glissez la photo pour choisir la partie visible, zoomez avec la barre ou la molette de la souris, pivotez-la librement avec le curseur de rotation (par exemple 13°), par pas de 90°, ou inversez-la avec les outils ci-dessous.{allowFormats&&<> Choisissez le format : <strong>16:9 paysage (1600 × 900 px)</strong> ou <strong>9:16 portrait (1080 × 1920 px)</strong>, les dimensions recommandées pour le référencement ; « Sans recadrage » garde la photo entière.</>} Le cadre montre exactement ce qui sera envoyé au site (format {seo?seo.label:source?'libre, celui de la photo':ratio.replace('/',':')}). Rien n’est envoyé avant votre confirmation.</>}</p>
   {allowFormats&&!logo&&<div className="cr-fmt" role="group" aria-label="Format de l’image">
    <span className="label">Format de l’image</span>
    {ratio!=='16/9'&&ratio!=='9/16'&&<button type="button" className="btn line" aria-pressed={fmt==='slot'} disabled={!ready||busy} onClick={()=>pickFmt('slot')}>{source?'Format d’origine':'Format '+ratio.replace('/',':')}</button>}
    <button type="button" className="btn line" aria-pressed={fmt==='16x9'} disabled={!ready||busy} onClick={()=>pickFmt('16x9')}>Paysage 16:9 · 1600 × 900 px</button>
    <button type="button" className="btn line" aria-pressed={fmt==='9x16'} disabled={!ready||busy} onClick={()=>pickFmt('9x16')}>Portrait 9:16 · 1080 × 1920 px</button>
   </div>}
   <div className="cr-stage" ref={stageRef}>
    <div className={'cr-frame'+(logo?' is-logo':'')} ref={frameRef} style={{width:fr.w||undefined,height:fr.h||undefined,aspectRatio:ar}} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
     {src&&<img ref={imgRef} src={src} alt={logo?'Logo à recadrer':'Photo à recadrer'} draggable={false} onLoad={e=>{setNat({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight});setReady(true)}}
      onError={()=>{setLoadErr(true);setErr('Lecture de cette image impossible. Choisissez une autre '+(logo?'image.':'photo.'))}} style={{width:dw||undefined,height:dh||undefined,transformOrigin:'50% 50%',transform:`translate(${tx}px,${ty}px) scale(${fx},${fy}) rotate(${rot}deg)`,opacity:ready?1:0}}/>}
     {!ready&&!loadErr&&<p className="cr-wait label" aria-hidden="true">{logo?'Chargement du logo…':'Chargement de la photo…'}</p>}
    </div>
   </div>
   <div className="cr-zoom"><label htmlFor="cr-z" className="label">Zoom · {Math.round(z*100)} %</label>
    <button type="button" className="btn line" aria-label="Zoom arrière" disabled={!ready||z<=1} onClick={()=>zoomBy(z-.25)}>−</button>
    <input id="cr-z" type="range" min={1} max={4} step={.01} value={z} disabled={!ready} onChange={e=>zoomBy(Number(e.target.value))}/>
    <button type="button" className="btn line" aria-label="Zoom avant" disabled={!ready||z>=4} onClick={()=>zoomBy(z+.25)}>+</button>
    <button type="button" className="btn line" disabled={!ready||busy||(z===1&&off.x===0&&off.y===0)} onClick={recenter}>Recentrer</button>
    {ready&&<span className="note cr-out">{seo?seo.w:ow} × {seo?seo.h:oh} px</span>}</div>
   <div className="cr-rot"><label htmlFor="cr-r" className="label">Rotation · {degLabel(rot)}</label>
    <input id="cr-r" type="range" min={-180} max={180} step={1} value={Math.round(rot)} disabled={!ready||busy} aria-valuetext={degLabel(rot)} onChange={e=>rotateTo(Number(e.target.value))}/>
    <span className="cr-angle"><input type="number" min={-180} max={180} step={1} value={angTxt} disabled={!ready||busy} aria-label="Angle exact en degrés" inputMode="numeric"
     onChange={e=>{const raw=e.target.value;if(!/^-?\d{0,3}$/.test(raw))return;setAngTxt(raw);const v=Number(raw);if(raw!==''&&raw!=='-'&&Number.isFinite(v)&&v>=-180&&v<=180)rotateTo(v)}}
     onBlur={()=>setAngTxt(String(Math.round(rotr.current)))}/><span aria-hidden="true">°</span></span>
   </div>
   <div className="cr-tools" role="group" aria-label="Rotation et miroir">
    <span className="label">Rotation et miroir</span>
    <button type="button" className="btn line" disabled={!ready||busy} onClick={()=>rotateBy(-90)} title="Pivoter de 90° vers la gauche">↺ Pivoter à gauche</button>
    <button type="button" className="btn line" disabled={!ready||busy} onClick={()=>rotateBy(90)} title="Pivoter de 90° vers la droite">↻ Pivoter à droite</button>
    <button type="button" className="btn line" aria-pressed={flipH} disabled={!ready||busy} onClick={()=>flipBy('h')} title="Inverser gauche ↔ droite">⇋ Miroir horizontal</button>
    <button type="button" className="btn line" aria-pressed={flipV} disabled={!ready||busy} onClick={()=>flipBy('v')} title="Inverser haut ↕ bas">⇅ Miroir vertical</button>
    <button type="button" className="btn line" disabled={!ready||busy||!resetNeeded} onClick={resetAll}>Réinitialiser</button>
   </div>
   {tooSmall&&<p className="err" role="alert">Image trop petite : {minLabel}. Choisissez une image plus grande (elle ne sera pas agrandie).</p>}
   {err&&<p className="err" role="alert">{err}</p>}
   <div className="cr-acts"><button type="button" className="btn" disabled={!ready||busy||tooSmall} onClick={confirm} autoFocus>{busy?'Préparation…':'Utiliser ce cadrage'}</button>
    <button type="button" className="btn line" disabled={!wholeOk||busy} onClick={whole}>{logo?'Sans recadrage (logo entier)':'Sans recadrage (photo entière)'}</button>
    <button type="button" className="btn line" disabled={busy} onClick={onCancel}>Annuler</button></div>
  </div>
 </div>,document.body);
}
