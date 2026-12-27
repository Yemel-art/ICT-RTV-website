import {useEffect,useState} from 'react';
export type Slot={path:string;thumb?:string|null;credit?:string;kind?:'image'|'video';w?:number;h?:number;tw?:number;th?:number};
type Init={slots?:Record<string,Slot>};
let cached:Record<string,Slot>|null|undefined;
export function initSlots(){if(cached!==undefined)return cached;try{const el=document.getElementById('ict-init');
 const j=el?JSON.parse(el.textContent||'{}'):null;const s=j&&j.slots&&typeof j.slots==='object'&&!Array.isArray(j.slots)?j.slots as Record<string,Slot>:null;cached=s;return s}catch{cached=null;return null}}
export function useSlots(){const [s,setS]=useState<Record<string,Slot>>(()=>initSlots()||{});
useEffect(()=>{if(initSlots())return;fetch('/api/slots').then(r=>r.json()).then(setS).catch(()=>setS({}))},[]);return s}
export const SlotImg=({s,cls}:{s?:Slot;cls?:string})=>s?<figure className={cls}><img src={s.thumb||s.path} alt="" loading="lazy"/>{s.credit&&<figcaption className="label">{s.credit}</figcaption>}</figure>:null;

/* Responsive picture: phones (<=700 px) get the light 800 px WebP thumb, larger screens the original.
   `picture{display:contents}` in tokens.css keeps the image in place of the old direct <img>. */
export function Pic({path,thumb,alt='',cls,width,height,loading,decoding='async',fetchpriority,dataHero,dataMorph}:{
 path:string;thumb?:string|null;alt?:string;cls?:string;width?:number;height?:number;loading?:'lazy'|'eager';decoding?:'async'|'sync'|'auto';
 fetchpriority?:'high'|'low'|'auto';dataHero?:boolean;dataMorph?:boolean}){
 const srcset=thumb&&thumb!==path?thumb:undefined;
 return <picture>{srcset&&<source media="(max-width: 700px)" srcSet={srcset}/>}
  <img src={path} alt={alt} className={cls} width={width} height={height} loading={loading} decoding={decoding} fetchPriority={fetchpriority}
   data-hero={dataHero? '' : undefined} data-morph={dataMorph? '' : undefined}/>
 </picture>}
