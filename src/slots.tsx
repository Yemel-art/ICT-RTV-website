import {useEffect,useState} from 'react';
export type Slot={path:string;thumb?:string|null;credit?:string;kind?:'image'|'video'};
export function useSlots(){const [s,setS]=useState<Record<string,Slot>>({});useEffect(()=>{fetch('/api/slots').then(r=>r.json()).then(setS).catch(()=>setS({}))},[]);return s}
export const SlotImg=({s,cls}:{s?:Slot;cls?:string})=>s?<figure className={cls}><img src={s.thumb||s.path} alt="" loading="lazy"/>{s.credit&&<figcaption className="label">{s.credit}</figcaption>}</figure>:null;
