import {useEffect,useState} from 'react';import type {Lang} from '../i18n/routes';import {getBoot} from '../boot';
/* GA4 consent banner (FR/EN). No Google script is injected before an explicit "Accept"; nothing loads without a
   valid measurement ID provided by the server environment (GA4_MEASUREMENT_ID). */
const KEY='ict-consent',GA_RE=/^G-[A-Z0-9]{4,20}$/i;
const T={
 fr:{label:'Consentement à la mesure d’audience',text:'Nous utilisons Google Analytics 4 pour mesurer l’audience du site. Aucune donnée n’est collectée sans votre accord.',accept:'Accepter',refuse:'Refuser'},
 en:{label:'Analytics consent',text:'We use Google Analytics 4 to measure site traffic. No data is collected without your consent.',accept:'Accept',refuse:'Decline'}};
let loaded='';
function loadGa(id:string){
 if(loaded===id)return;loaded=id;
 const w=window as any;w.dataLayer=w.dataLayer||[];
 const gtag=function(...args:unknown[]){w.dataLayer.push(args)};w.gtag=gtag;
 gtag('js',new Date());gtag('config',id,{anonymize_ip:true});
 const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id);s.setAttribute('data-ga4','');document.head.appendChild(s);
}
export default function Consent({lang}:{lang:Lang}){
 const raw=String(getBoot()?.ga||'').trim(),id=GA_RE.test(raw)?raw:'',t=T[lang];
 const [choice,setChoice]=useState<'loading'|'granted'|'denied'|'none'>('loading');
 useEffect(()=>{
  if(!id){setChoice('none');return}
  let stored:string|null=null;try{stored=localStorage.getItem(KEY)}catch{}
  if(stored==='granted'){loadGa(id);setChoice('granted')}
  else if(stored==='denied')setChoice('denied');
  else setChoice('none');
 },[id]);
 const pick=(v:'granted'|'denied')=>{try{localStorage.setItem(KEY,v)}catch{}setChoice(v);if(v==='granted')loadGa(id)};
 if(!id||choice!=='none')return null;
 return(<aside className="consent" role="region" aria-label={t.label}>
  <p className="consent-t">{t.text}</p>
  <div className="consent-a">
   <button type="button" className="consent-btn" onClick={()=>pick('denied')}>{t.refuse}</button>
   <button type="button" className="consent-btn" onClick={()=>pick('granted')}>{t.accept}</button>
  </div>
 </aside>);
}
