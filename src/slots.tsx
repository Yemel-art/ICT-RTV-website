import {useEffect,useState} from 'react';import {bootHere,getBoot} from './boot';
export type Slot={path:string;thumb?:string|null;credit?:string;kind?:'image'|'video';w?:number;h?:number;tw?:number;th?:number;srcset?:string};
let cached:Record<string,Slot>|null|undefined;
export function initSlots(){if(typeof document==='undefined')return getBoot()?.slots||null;if(cached!==undefined)return cached;
 const s=bootHere()?.slots;if(s){cached=s;return s}return null}
export function useSlots(){const [s,setS]=useState<Record<string,Slot>>(()=>initSlots()||{});
useEffect(()=>{if(initSlots())return;fetch('/api/slots').then(r=>r.json()).then((j:Record<string,Slot>)=>{cached=j;setS(j)}).catch(()=>setS({}))},[]);return s}
export const SlotImg=({s,cls,alt=''}:{s?:Slot;cls?:string;alt?:string})=>s?<figure className={cls}><img src={s.thumb||s.path} alt={alt} loading="lazy"/>{s.credit&&<figcaption className="label">{s.credit}</figcaption>}</figure>:null;

/* Responsive picture: phones (<=700 px) get the light 800 px WebP thumb; larger screens pick the best file from
   the server's srcset (800 / 1280 / capped 1920 px main) with `sizes`. Without a srcset it falls back to the thumb
   on phones and the original on desktop. `picture{display:contents}` in tokens.css keeps the image in place of the
   old direct <img>. */
export function Pic({path,thumb,alt='',cls,width,height,loading,decoding='async',fetchpriority,dataHero,dataMorph,srcset,sizes}:{
 path:string;thumb?:string|null;alt?:string;cls?:string;width?:number;height?:number;loading?:'lazy'|'eager';decoding?:'async'|'sync'|'auto';
 fetchpriority?:'high'|'low'|'auto';dataHero?:boolean;dataMorph?:boolean;srcset?:string;sizes?:string}){
 const mobile=thumb&&thumb!==path?thumb:undefined,desktop=srcset&&srcset.trim()?srcset:undefined;
 return <picture>{mobile&&<source media="(max-width: 700px)" srcSet={mobile}/>}
  <img src={path} srcSet={desktop} sizes={desktop?(sizes||'100vw'):undefined} alt={alt} className={cls} width={width} height={height} loading={loading} decoding={decoding} {...{fetchpriority}}
   data-hero={dataHero? '' : undefined} data-morph={dataMorph? '' : undefined}/>
 </picture>}
