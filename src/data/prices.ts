import {useEffect,useState} from 'react';import {bootHere} from '../boot';
/* Event prices (admin > Tarifs): served with the page's initial data when the page is server-rendered,
   otherwise fetched on mount. */
export function usePrices(){const [p,setP]=useState<Record<string,number[]>>(()=>bootHere()?.prices||{});
useEffect(()=>{if(bootHere()?.prices)return;fetch('/api/prices').then(r=>r.json()).then(setP).catch(()=>setP({}))},[]);return p}
