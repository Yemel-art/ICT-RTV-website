import {useEffect} from 'react';import {ADS_CLIENT,AD_SLOTS} from '../ads';import type {Lang} from '../i18n/routes';
/* Manual AdSense unit. Renders nothing while its slot ID is empty. The push runs once per mount, on the client
   only (the SSR HTML stays static), so client-side navigation to another article requests a fresh ad. */
export default function AdSlot({name,lang}:{name:keyof typeof AD_SLOTS;lang:Lang}){
 const u=AD_SLOTS[name];
 useEffect(()=>{
  if(!u.slot)return;
  try{const w=window as any;w.adsbygoogle=w.adsbygoogle||[];w.adsbygoogle.push({})}catch{}
 },[u.slot]);
 if(!u.slot)return null;
 return(<aside className="ad-slot" aria-label={lang==='fr'?'Publicité':'Advertisement'}>
  <span className="ad-label" aria-hidden="true">{lang==='fr'?'Publicité':'Advertisement'}</span>
  <ins className="adsbygoogle" data-ad-client={ADS_CLIENT} data-ad-slot={u.slot} data-ad-format={u.format||'auto'} data-full-width-responsive="true" {...(u.layout?{'data-ad-layout':u.layout}:{})}/>
 </aside>);
}
