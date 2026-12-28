/* Photo cropper for the admin (Dec 2026): opens as soon as a photo is chosen in « Photos et vidéos du site » or in a
   content item, BEFORE anything is uploaded. The frame has the exact shape the site displays (16:9, 4:5, 3:2, 1:1):
   drag the photo to move it, zoom with the slider or the mouse wheel; the frame shows exactly what will be sent.
   On « Utiliser ce cadrage » the crop is drawn on a canvas (at most 2400 px wide, JPEG 90 %) and the cropped File
   continues through the normal upload flow in place of the original. « Sans recadrage » keeps the original file.
   variant="logo" (partner logos): same tool, landscape 3:1 frame, transparency kept (PNG, no fill, at most 1200 px wide).
   No library, no network. Portaled to <body>; Escape or the backdrop cancels; the page behind does not scroll. */
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {PointerEvent as RPointerEvent} from 'react';
import {createPortal} from 'react-dom';

export type CropDone={file:File;width:number;height:number};
const MAXW=2400,MAXW_LOGO=1200;

export default function Cropper({file,ratio,label,variant='photo',minW,minH,requireAspect,onCancel,onDone}:{file:File;ratio:string;label?:string;variant?:'photo'|'logo';minW?:number;minH?:number;requireAspect?:boolean;onCancel:()=>void;onDone:(r:CropDone)=>void}){
 const logo=variant==='logo',maxW=logo?MAXW_LOGO:MAXW;
 const [rw,rh]=ratio.split('/').map(Number),ar=rw>0&&rh>0?rw/rh:3/2;
 const [src,setSrc]=useState(''),[nat,setNat]=useState({w:0,h:0}),[fr,setFr]=useState({w:0,h:0}),[ready,setReady]=useState(false),[loadErr,setLoadErr]=useState(false);
 const [z,setZ]=useState(1),[off,setOff]=useState({x:0,y:0}),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const stageRef=useRef<HTMLDivElement>(null),frameRef=useRef<HTMLDivElement>(null),imgRef=useRef<HTMLImageElement>(null);
 const drag=useRef<{id:number;x:number;y:number;ox:number;oy:number}|null>(null);
 const zr=useRef(1),orr=useRef({x:0,y:0}),live=useRef({fr,nat,ready});
 live.current={fr,nat,ready};
 useEffect(()=>{zr.current=z;orr.current=off},[z,off]);

 /* local preview of the chosen file */
 useEffect(()=>{const u=URL.createObjectURL(file);setSrc(u);setReady(false);setNat({w:0,h:0});setLoadErr(false);return()=>URL.revokeObjectURL(u)},[file]);

 /* frame size: fits the dialog's width and a share of the window's height, keeping the slot's exact ratio.
    Measured before first paint (useLayoutEffect) so the frame never flashes at the wrong size. */
 useLayoutEffect(()=>{const el=stageRef.current;if(!el)return;
  const m=()=>{const avail=el.clientWidth;if(avail<40)return;const cap=window.innerWidth<560?window.innerHeight*.36:Math.min(window.innerHeight*.52,460);
   const w=Math.round(Math.min(avail,cap*ar)),h=Math.round(w/ar);setFr(p=>Math.abs(p.w-w)<.5&&Math.abs(p.h-h)<.5?p:{w,h})};
  m();const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(m):null;ro?.observe(el);window.addEventListener('resize',m);return()=>{ro?.disconnect();window.removeEventListener('resize',m)}},[ar]);

 /* keep the image inside the frame: |offset| <= overflow / 2. Photos must always cover the frame (max scale);
    logos start contained (min scale, transparent margins) and cover it once zoomed in. */
 const clampOff=useCallback((x:number,y:number,zz:number)=>{const {fr:F,nat:N}=live.current;if(!N.w||!F.w)return {x:0,y:0};
  const s=(logo?Math.min(F.w/N.w,F.h/N.h):Math.max(F.w/N.w,F.h/N.h))*zz,mx=Math.max(0,(N.w*s-F.w)/2),my=Math.max(0,(N.h*s-F.h)/2);
  return {x:Math.max(-mx,Math.min(mx,x)),y:Math.max(-my,Math.min(my,y))}},[logo]);
 const zoomBy=useCallback((nz:number)=>{const zz=Math.min(4,Math.max(1,nz)),c=clampOff(orr.current.x,orr.current.y,zz);zr.current=zz;orr.current=c;setZ(zz);setOff(c)},[clampOff]);
 useEffect(()=>{const c=clampOff(orr.current.x,orr.current.y,zr.current);if(Math.abs(c.x-orr.current.x)>.01||Math.abs(c.y-orr.current.y)>.01){orr.current=c;setOff(c)}},[fr,clampOff]);

 /* mouse wheel = zoom (non-passive so the page behind does not scroll) */
 useEffect(()=>{const el=frameRef.current;if(!el)return;const w=(e:WheelEvent)=>{if(!live.current.ready)return;e.preventDefault();zoomBy(zr.current*Math.exp(-e.deltaY*.0015))};
  el.addEventListener('wheel',w,{passive:false});return()=>el.removeEventListener('wheel',w)},[zoomBy]);

 /* Escape cancels, the page behind is locked while the dialog is open */
 useEffect(()=>{const k=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!busy)onCancel()};window.addEventListener('keydown',k);const o=document.body.style.overflow;document.body.style.overflow='hidden';
  return()=>{window.removeEventListener('keydown',k);document.body.style.overflow=o}},[busy,onCancel]);

 const down=(e:RPointerEvent<HTMLDivElement>)=>{if(!ready||busy)return;try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,ox:orr.current.x,oy:orr.current.y}};
 const move=(e:RPointerEvent<HTMLDivElement>)=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;const c=clampOff(d.ox+e.clientX-d.x,d.oy+e.clientY-d.y,zr.current);orr.current=c;setOff(c)};
 const up=(e:RPointerEvent<HTMLDivElement>)=>{const d=drag.current;if(d&&d.id===e.pointerId){drag.current=null;try{e.currentTarget.releasePointerCapture(e.pointerId)}catch{}}};

 /* displayed geometry + output pixel size (capped at MAXW) */
 const sAbs=fr.w&&nat.w?(logo?Math.min(fr.w/nat.w,fr.h/nat.h):Math.max(fr.w/nat.w,fr.h/nat.h))*z:0;
 const dw=nat.w*sAbs,dh=nat.h*sAbs,left=(fr.w-dw)/2+off.x,top=(fr.h-dh)/2+off.y;
 const cw=sAbs?fr.w/sAbs:0,ch=sAbs?fr.h/sAbs:0;
 const ow=cw?Math.max(1,Math.round(Math.min(cw,maxW))):0,oh=ow?Math.max(1,Math.round(ow/ar)):0;
 const tooSmall=!!(minW&&minH)&&ready&&(ow<minW||oh<minH);
 const minLabel=minW&&minH?`${minW} × ${minH} px minimum (sans agrandir l’image)`:'';
 const wholeOk=ready&&nat.w>0&&(!(minW&&minH)||(nat.w>=minW&&nat.h>=minH))&&(!requireAspect||Math.abs(nat.w/nat.h-ar)<=ar*0.02);

 const confirm=async()=>{const img=imgRef.current;if(!img||!sAbs||busy||tooSmall)return;setBusy(true);setErr('');
  try{const cv=document.createElement('canvas');cv.width=ow;cv.height=oh;const ctx=cv.getContext('2d');if(!ctx)throw new Error('ctx');
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   if(!logo){ctx.fillStyle='#0c0c0e';ctx.fillRect(0,0,ow,oh);}/* JPEG: no alpha, Night behind any transparent area; logo: PNG keeps transparency */
   const ix=(nat.w-cw)/2-off.x/sAbs,iy=(nat.h-ch)/2-off.y/sAbs;
   if(logo){/* visible part of the logo, centred in the frame with transparent margins when it does not fill the canvas */
    const x0=Math.max(0,ix),y0=Math.max(0,iy),x1=Math.min(nat.w,ix+cw),y1=Math.min(nat.h,iy+ch);
    if(x1>x0&&y1>y0)ctx.drawImage(img,x0,y0,x1-x0,y1-y0,(x0-ix)*(ow/cw),(y0-iy)*(oh/ch),(x1-x0)*(ow/cw),(y1-y0)*(oh/ch));
   }else{const sx=Math.max(0,Math.min(nat.w-cw,ix)),sy=Math.max(0,Math.min(nat.h-ch,iy));
    ctx.drawImage(img,sx,sy,cw,ch,0,0,ow,oh);}
   const blob=await new Promise<Blob|null>(res=>cv.toBlob(res,logo?'image/png':'image/jpeg',logo?undefined:.9));if(!blob)throw new Error('blob');
   const base=file.name.replace(/\.[^.]+$/,'').replace(/[^\w-]+/g,'-').slice(0,50)||(logo?'logo':'photo');
   onDone({file:new File([blob],base+(logo?'-logo.png':'-recadre.jpg'),{type:logo?'image/png':'image/jpeg'}),width:ow,height:oh});
  }catch{setErr('Recadrage impossible. Essayez « Sans recadrage » ou une autre '+(logo?'image.':'photo.'));setBusy(false)}};
 const whole=()=>{if(ready&&nat.w)onDone({file,width:nat.w,height:nat.h})};

 return createPortal(<div className="cr-ov" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onCancel()}}>
  <div className="cr" role="dialog" aria-modal="true" aria-labelledby="cr-t">
   <header><p className="label">Recadrage{label?' · '+label:''}</p><h3 id="cr-t">{logo?'Cadrez le logo avant l’envoi':'Cadrez la photo avant l’envoi'}</h3></header>
   <p className="note">{logo?<>Le logo entier tient dans le cadre au départ : glissez-le pour le positionner, zoomez avec la barre ou la molette pour le recadrer. Le cadre montre exactement ce qui sera envoyé au site (format {ratio.replace('/',':')}, fond transparent conservé). Rien n’est envoyé avant votre confirmation.</>:<>Glissez la photo pour choisir la partie visible, zoomez avec la barre ou la molette de la souris. Le cadre montre exactement ce qui sera envoyé au site (format {ratio.replace('/',':')}). Rien n’est envoyé avant votre confirmation.</>}</p>
   <div className="cr-stage" ref={stageRef}>
    <div className={'cr-frame'+(logo?' is-logo':'')} ref={frameRef} style={{width:fr.w||undefined,height:fr.h||undefined,aspectRatio:ar}} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
     {src&&<img ref={imgRef} src={src} alt={logo?'Logo à recadrer':'Photo à recadrer'} draggable={false} onLoad={e=>{setNat({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight});setReady(true)}}
      onError={()=>{setLoadErr(true);setErr('Lecture de cette image impossible. Choisissez une autre '+(logo?'image.':'photo.'))}} style={{width:dw||undefined,height:dh||undefined,transform:`translate3d(${left}px,${top}px,0)`,opacity:ready?1:0}}/>}
     {!ready&&!loadErr&&<p className="cr-wait label" aria-hidden="true">{logo?'Chargement du logo…':'Chargement de la photo…'}</p>}
    </div>
   </div>
   <div className="cr-zoom"><label htmlFor="cr-z" className="label">Zoom · {Math.round(z*100)} %</label>
    <button type="button" className="btn line" aria-label="Zoom arrière" disabled={!ready||z<=1} onClick={()=>zoomBy(z-.25)}>−</button>
    <input id="cr-z" type="range" min={1} max={4} step={.01} value={z} disabled={!ready} onChange={e=>zoomBy(Number(e.target.value))}/>
    <button type="button" className="btn line" aria-label="Zoom avant" disabled={!ready||z>=4} onClick={()=>zoomBy(z+.25)}>+</button>
    <button type="button" className="btn line" disabled={!ready||(z===1&&off.x===0&&off.y===0)} onClick={()=>zoomBy(1)}>Recentrer</button>
    {ready&&<span className="note cr-out">{ow} × {oh} px</span>}</div>
   {tooSmall&&<p className="err" role="alert">Image trop petite : {minLabel}. Choisissez une image plus grande (elle ne sera pas agrandie).</p>}
   {err&&<p className="err" role="alert">{err}</p>}
   <div className="cr-acts"><button type="button" className="btn" disabled={!ready||busy||tooSmall} onClick={confirm} autoFocus>{busy?'Préparation…':'Utiliser ce cadrage'}</button>
    <button type="button" className="btn line" disabled={!wholeOk||busy} onClick={whole}>{logo?'Sans recadrage (logo entier)':'Sans recadrage (photo entière)'}</button>
    <button type="button" className="btn line" disabled={busy} onClick={onCancel}>Annuler</button></div>
  </div>
 </div>,document.body);
}
